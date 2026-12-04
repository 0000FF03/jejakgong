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
    themeBtn.textContent = t === "dark" ? "☀" : "☾";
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
    b.addEventListener("click", () => copy("artist:" + e[0]));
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

  fetch("data/artists.json")
    .then((r) => r.json())
    .then((d) => {
      D = d;
      D.a.forEach((e) => { e._k = norm(e[0]); });
      fillParents(); fillGroups(); compute();
    })
    .catch(() => { $("grid").innerHTML = '<p class="empty">목록을 불러오지 못했어요</p>'; });
})();
