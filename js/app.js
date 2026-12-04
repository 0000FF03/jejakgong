// 제작공 — 작가 그림체 도감 (빌드 없음, 정적 파일)
// data/artists.json 형태: { parents:[{n,d}], groups:[{n,d,p,c,x}], a:[[이름, 소분류, 단독예시, 조합등장, 수집등장, [별칭]?, 그림?]] }
(function () {
  "use strict";
  const $ = (id) => document.getElementById(id);
  const PAGE = 60;
  const state = { parent: -1, group: -1, q: "", sort: "combo", high: false, semi: false };
  let D, list = [], shown = 0;

  // ── 테마 ─────────────────────────────
  const themeBtn = $("theme");
  function paintTheme() {
    const t = document.documentElement.dataset.theme;
    // 글자(☀☾)는 글꼴마다 위치가 달라 가운데가 안 맞음 → SVG 아이콘
    themeBtn.innerHTML = t === "dark"
      ? '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="4.2"/><path d="M12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2M5.3 5.3l1.6 1.6M17.1 17.1l1.6 1.6M5.3 18.7l1.6-1.6M17.1 6.9l1.6-1.6"/></svg>'
      : '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/></svg>';
    themeBtn.title = t === "dark" ? "화이트 모드로" : "다크 모드로";
  }
  themeBtn.addEventListener("click", () => {
    const t = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
    document.documentElement.dataset.theme = t;
    localStorage.setItem("jjg.theme", t);
    paintTheme();
  });
  paintTheme();

  // ── 복사 ─────────────────────────────
  const toast = $("toast");
  let toastTimer;
  function say(msg) {
    toast.textContent = msg;
    toast.classList.add("on");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove("on"), 1400);
  }
  async function copy(text) {
    try {
      await navigator.clipboard.writeText(text);
    } catch (e) {
      const ta = document.createElement("textarea");
      ta.value = text; ta.style.position = "fixed"; ta.style.opacity = "0";
      document.body.appendChild(ta); ta.select();
      document.execCommand("copy"); ta.remove();
    }
    say("복사했어요 · " + text);
  }

  // ── 필터 ─────────────────────────────
  const norm = (s) => s.toLowerCase().replace(/[\s_]+/g, " ").trim();

  function compute() {
    const q = norm(state.q);
    const G = D.groups;
    list = D.a.filter((e) => {
      const g = G[e[1]];
      if (!state.semi && g.x) return false;
      if (state.high && g.c !== "높음") return false;
      if (state.parent >= 0 && g.p !== state.parent) return false;
      if (state.group >= 0 && e[1] !== state.group) return false;
      if (q) {
        if (e._k.includes(q)) return true;
        return !!(e[5] && e[5].some((x) => norm(x).includes(q)));
      }
      return true;
    });
    const by = {
      combo: (a, b) => b[3] - a[3] || b[2] - a[2] || a._k.localeCompare(b._k),
      samples: (a, b) => b[2] - a[2] || b[3] - a[3] || a._k.localeCompare(b._k),
      name: (a, b) => a._k.localeCompare(b._k),
    }[state.sort];
    list.sort(by);
    $("grid").innerHTML = "";
    shown = 0;
    $("count").textContent = list.length.toLocaleString() + "명";
    if (!list.length) $("grid").innerHTML = '<p class="empty">맞는 작가가 없어요</p>';
    more();
  }

  function card(e) {
    const g = D.groups[e[1]];
    const b = document.createElement("button");
    b.type = "button";
    b.className = "card";
    const th = document.createElement("div");
    th.className = "thumb";
    if (e[6]) {
      const im = document.createElement("img");
      im.loading = "lazy"; im.alt = e[0]; im.src = "img/" + e[6];
      th.appendChild(im);
    } else {
      th.textContent = "그림 준비 중";
    }
    const m = document.createElement("div");
    m.className = "meta";
    const nm = document.createElement("div");
    nm.className = "name"; nm.textContent = e[0];
    const sb = document.createElement("div");
    sb.className = "sub"; sb.textContent = g.n;
    m.append(nm, sb);
    if (e[3]) {
      const t = document.createElement("span");
      t.className = "tag"; t.textContent = "조합 " + e[3];
      m.appendChild(t);
    }
    b.append(th, m);
    b.addEventListener("click", () => openSheet(e));
    return b;
  }

  function more() {
    const frag = document.createDocumentFragment();
    const end = Math.min(list.length, shown + PAGE);
    for (; shown < end; shown++) frag.appendChild(card(list[shown]));
    $("grid").appendChild(frag);
  }

  new IntersectionObserver((es) => {
    if (es[0].isIntersecting && D && shown < list.length) more();
  }, { rootMargin: "600px" }).observe($("more"));

  // ── 컨트롤 ───────────────────────────
  function fillGroups() {
    const sel = $("group");
    sel.innerHTML = "";
    const all = document.createElement("option");
    all.value = "-1"; all.textContent = "소분류 전체";
    sel.appendChild(all);
    D.groups.forEach((g, i) => {
      if (state.parent >= 0 && g.p !== state.parent) return;
      if (!state.semi && g.x) return;
      const o = document.createElement("option");
      o.value = i; o.textContent = g.n + (g.c === "높음" ? "" : " (" + g.c + ")");
      sel.appendChild(o);
    });
    sel.value = String(state.group);
    if (sel.value !== String(state.group)) { state.group = -1; sel.value = "-1"; }
  }

  function paintDesc() {
    const d = state.group >= 0 ? D.groups[state.group].d : state.parent >= 0 ? D.parents[state.parent].d : "";
    $("groupDesc").textContent = d;
  }

  function fillParents() {
    const box = $("parents");
    const mk = (i, label) => {
      const c = document.createElement("button");
      c.type = "button"; c.className = "chip"; c.role = "tab";
      c.textContent = label;
      c.setAttribute("aria-selected", String(state.parent === i));
      c.addEventListener("click", () => {
        state.parent = i; state.group = -1;
        box.querySelectorAll(".chip").forEach((x) => x.setAttribute("aria-selected", "false"));
        c.setAttribute("aria-selected", "true");
        fillGroups(); paintDesc(); compute();
      });
      box.appendChild(c);
    };
    mk(-1, "전체");
    D.parents.forEach((p, i) => mk(i, p.n));
  }

  let qTimer;
  $("q").addEventListener("input", (ev) => {
    clearTimeout(qTimer);
    qTimer = setTimeout(() => { state.q = ev.target.value; compute(); }, 150);
  });
  $("group").addEventListener("change", (ev) => { state.group = +ev.target.value; paintDesc(); compute(); });
  $("sort").addEventListener("change", (ev) => { state.sort = ev.target.value; compute(); });
  $("high").addEventListener("change", (ev) => { state.high = ev.target.checked; compute(); });
  $("semi").addEventListener("change", (ev) => { state.semi = ev.target.checked; fillGroups(); compute(); });

  // ── 그림체 보기 (소분류 칸) ───────────
  // 소분류 그림은 data/artists.json 의 groups[i].img 에 img/ 아래 파일명을 넣으면 뜸
  function el(tag, cls, text) {
    const x = document.createElement(tag);
    if (cls) x.className = cls;
    if (text != null) x.textContent = text;
    return x;
  }

  function renderStyles() {
    const box = $("styles");
    box.innerHTML = "";
    const cnt = D.groups.map(() => 0);
    const top = D.groups.map(() => []);
    D.a.forEach((e) => { cnt[e[1]]++; top[e[1]].push(e); });
    top.forEach((t) => t.sort((a, b) => b[3] - a[3] || b[2] - a[2]));

    const head = el("div", "styles-head");
    const shownGroups = D.groups.filter((g) => state.semi || !g.x);
    head.append(el("span", "count", shownGroups.length + "개 그림체"));
    const lab = el("label");
    const cb = el("input");
    cb.type = "checkbox"; cb.checked = state.semi;
    cb.addEventListener("change", () => { state.semi = cb.checked; $("semi").checked = cb.checked; fillGroups(); renderStyles(); compute(); });
    lab.append(cb, " 반실사 포함");
    head.append(lab);
    box.append(head);

    D.parents.forEach((p, pi) => {
      const gs = D.groups.map((g, i) => [g, i]).filter(([g]) => g.p === pi && (state.semi || !g.x));
      if (!gs.length) return;
      const sec = el("section", "family");
      const h = el("h2", null, p.n);
      const total = gs.reduce((s, [, i]) => s + cnt[i], 0);
      h.append(el("small", null, " " + total.toLocaleString() + "명"));
      sec.append(h, el("p", "desc", p.d));
      const grid = el("div", "sgrid");
      gs.forEach(([g, i]) => {
        const c = el("button", "scard");
        c.type = "button";
        const th = el("div", "thumb");
        if (g.img) {
          const im = el("img");
          im.loading = "lazy"; im.alt = g.n; im.src = "img/" + g.img;
          th.append(im);
        } else {
          th.textContent = "대표 그림 준비 중";
        }
        const m = el("div", "meta");
        const nm = el("div", "name", g.n);
        if (g.c !== "높음") nm.append(el("span", "conf", "신뢰도 " + g.c));
        if (g.x) nm.append(el("span", "conf", "반실사"));
        m.append(nm, el("div", "sub", g.d));
        m.append(el("div", "who", top[i].slice(0, 3).map((e) => e[0]).join(" · ")));
        m.append(el("span", "tag", cnt[i].toLocaleString() + "명 보기 →"));
        c.append(th, m);
        c.addEventListener("click", () => openGroup(pi, i));
        grid.append(c);
      });
      sec.append(grid);
      box.append(sec);
    });
  }

  function setView(v) {
    const styles = v === "styles";
    $("vStyles").setAttribute("aria-selected", String(styles));
    $("vArtists").setAttribute("aria-selected", String(!styles));
    $("styles").hidden = !styles;
    document.querySelector(".controls").hidden = styles;
    $("grid").hidden = styles;
    $("more").hidden = styles;
    scrollTo(0, 0);
  }

  function openGroup(pi, gi) {
    state.parent = pi; state.group = gi; state.q = ""; $("q").value = "";
    $("parents").querySelectorAll(".chip").forEach((x, k) => x.setAttribute("aria-selected", String(k - 1 === pi)));
    fillGroups(); $("group").value = String(gi); paintDesc(); compute();
    setView("artists");
  }

  // ── 복사창 ───────────────────────────
  const sheet = $("sheet");
  let cur = null, weight = 1;
  const fmtW = (w) => (Math.round(w * 10) / 10).toFixed(1);
  function paintSheet() {
    const e = cur, g = D.groups[e[1]];
    $("shName").textContent = e[0];
    $("shGroup").textContent = D.parents[g.p].n + " › " + g.n;
    const st = [];
    if (e[3]) st.push("조합 " + e[3] + "회");
    if (e[2]) st.push("단독 예시 " + e[2] + "장");
    $("shStat").textContent = st.join(" · ");
    $("shAlias").textContent = e[5] && e[5].length ? "같은 작가: " + e[5].join(", ") : "";
    const im = $("shImg");
    if (e[6]) { im.src = "img/" + e[6]; im.alt = e[0]; im.hidden = false; $("shNoImg").hidden = true; }
    else { im.hidden = true; im.removeAttribute("src"); $("shNoImg").hidden = false; }
    $("shPlain").textContent = "artist:" + e[0];
    $("shW").textContent = fmtW(weight);
    $("shWeighted").textContent = fmtW(weight) + "::artist:" + e[0] + "::";
  }
  function openSheet(e, random) {
    cur = e; weight = 1;
    $("shReroll").hidden = !random;
    paintSheet();
    sheet.hidden = false;
    document.body.classList.add("noscroll");
    if (!history.state || !history.state.sheet) history.pushState({ sheet: 1 }, "");
  }
  function closeSheet(fromPop) {
    if (sheet.hidden) return;
    sheet.hidden = true;
    document.body.classList.remove("noscroll");
    if (!fromPop && history.state && history.state.sheet) history.back();
  }
  window.addEventListener("popstate", () => closeSheet(true));
  document.addEventListener("keydown", (ev) => { if (ev.key === "Escape") closeSheet(); });
  $("shBg").addEventListener("click", () => closeSheet());
  $("shClose").addEventListener("click", () => closeSheet());
  $("shCopyPlain").addEventListener("click", () => copy($("shPlain").textContent));
  $("shCopyWeighted").addEventListener("click", () => copy($("shWeighted").textContent));
  $("shCopyName").addEventListener("click", () => copy(cur[0]));
  sheet.querySelectorAll("[data-dw]").forEach((b) => b.addEventListener("click", () => {
    weight = Math.max(-3, Math.min(3, weight + parseFloat(b.dataset.dw)));
    paintSheet();
  }));
  // 랜덤: 작가 탭이면 지금 걸린 필터 안에서, 아니면 전체에서. 그림 있는 작가를 우선
  function randomArtist() {
    const artistsView = $("styles").hidden;
    let pool = artistsView && list.length ? list : D.a.filter((e) => state.semi || !D.groups[e[1]].x);
    const withImg = pool.filter((e) => e[6]);
    if (withImg.length) pool = withImg;
    let e = pool[Math.floor(Math.random() * pool.length)];
    if (pool.length > 1 && cur && e === cur) e = pool[(pool.indexOf(e) + 1) % pool.length];
    openSheet(e, true);
  }
  $("dice").addEventListener("click", () => { if (D) randomArtist(); });
  $("shReroll").addEventListener("click", randomArtist);

  $("shGroupBtn").addEventListener("click", () => {
    const g = D.groups[cur[1]], gi = cur[1];
    closeSheet();
    openGroup(g.p, gi);
  });

  $("vStyles").addEventListener("click", () => setView("styles"));
  $("vArtists").addEventListener("click", () => setView("artists"));
  $("semi").addEventListener("change", () => renderStyles());

  fetch("data/artists.json")
    .then((r) => r.json())
    .then((d) => {
      D = d;
      D.a.forEach((e) => { e._k = norm(e[0]); });
      fillParents(); fillGroups(); compute(); renderStyles();
    })
    .catch(() => { $("grid").innerHTML = '<p class="empty">목록을 불러오지 못했어요</p>'; });
})();
