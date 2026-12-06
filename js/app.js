// 제작공 — 작가 그림체 도감 (빌드 없음, 정적 파일)
// data/artists.json: { parents:[{n,d}], groups:[{k,n,d,p,c,x,img?}], a:[[이름, 소분류, 단독예시, 조합등장, 수집등장, [별칭]?, 그림?]] }
(function () {
  "use strict";
  const $ = (id) => document.getElementById(id);
  const PAGE = 60;
  const coll = new Intl.Collator("en", { sensitivity: "base", numeric: true });
  const norm = (s) => s.toLowerCase().replace(/[\s_]+/g, " ").trim();
  const fmtW = (w) => (Math.round(w * 10) / 10).toFixed(1);
  const clampW = (w) => Math.max(-3, Math.min(3, Math.round(w * 10) / 10));

  const state = { view: "styles", parent: -1, group: -1, q: "", sort: "rec", high: false, semi: false, img: true };
  let D = null, ORD = {}, byName = new Map(), list = [], shown = 0, lastKey = "";
  const scrollPos = { styles: 0, artists: 0 };
  if ("scrollRestoration" in history) history.scrollRestoration = "manual";

  function el(tag, cls, text) {
    const x = document.createElement(tag);
    if (cls) x.className = cls;
    if (text != null) x.textContent = text;
    return x;
  }

  // ── 고정 바 높이 → CSS 변수 (바로가기 스크롤 위치용) ──
  const bar = $("bar");
  const setBarH = () => document.documentElement.style.setProperty("--bar-h", bar.offsetHeight + "px");
  new ResizeObserver(setBarH).observe(bar);

  // ── 테마 ─────────────────────────────
  const themeBtn = $("theme");
  function paintTheme() {
    const t = document.documentElement.dataset.theme;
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

  // ── 알림 · 복사 ───────────────────────
  const toast = $("toast");
  let toastTimer;
  function say(msg) {
    toast.textContent = msg;
    toast.classList.add("on");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove("on"), 1800);
  }
  async function copy(text, fallbackEl) {
    let ok = false;
    try {
      if (navigator.clipboard && window.isSecureContext) { await navigator.clipboard.writeText(text); ok = true; }
    } catch (e) { ok = false; }
    if (!ok) {
      // iOS·인앱 브라우저용: 읽기 전용 textarea를 열린 창 안에 넣고 선택 범위를 직접 잡음
      const prev = document.activeElement;
      const ta = document.createElement("textarea");
      ta.value = text; ta.readOnly = true;
      ta.style.cssText = "position:fixed;top:0;left:0;opacity:0;font-size:16px;";
      (document.querySelector("dialog[open]") || document.body).appendChild(ta);
      ta.focus({ preventScroll: true }); ta.select(); ta.setSelectionRange(0, text.length);
      try { ok = document.execCommand("copy"); } catch (e) { ok = false; }
      ta.remove();
      if (prev && prev.focus) prev.focus({ preventScroll: true });
    }
    if (ok) {
      say("복사했어요 · " + (text.length > 48 ? text.slice(0, 48) + "…" : text));
    } else {
      if (fallbackEl) {
        const r = document.createRange(); r.selectNodeContents(fallbackEl);
        const s = getSelection(); s.removeAllRanges(); s.addRange(r);
      }
      say("자동 복사가 막혔어요 — 글자를 길게 눌러 복사해 주세요");
    }
  }

  // ── 주소(해시) ↔ 상태 ────────────────
  function toHash() {
    if (state.view === "styles") return "#";
    const u = new URLSearchParams();
    if (state.parent >= 0) u.set("p", state.parent);
    if (state.group >= 0) u.set("g", state.group);
    if (state.q) u.set("q", state.q);
    if (state.sort !== "rec") u.set("s", state.sort);
    if (state.high) u.set("h", 1);
    if (state.semi) u.set("r", 1);
    if (!state.img) u.set("i", 0);
    const s = u.toString();
    return "#a" + (s ? "?" + s : "");
  }
  const curHash = () => location.hash || "#";
  function nav(mode) { // "push" | "replace"
    const h = toHash();
    if (h === curHash() && mode !== "replace") return;
    const url = h === "#" ? location.pathname + location.search : h;
    if (mode === "push") history.pushState({ v: 1 }, "", url);
    else history.replaceState({ v: 1 }, "", url);
  }
  function readHash() {
    const h = curHash();
    if (!h.startsWith("#a")) { state.view = "styles"; return; }
    const u = new URLSearchParams(h.split("?")[1] || "");
    state.view = "artists";
    state.parent = u.has("p") ? +u.get("p") : -1;
    state.group = u.has("g") ? +u.get("g") : -1;
    state.q = u.get("q") || "";
    state.sort = u.get("s") === "name" ? "name" : "rec";
    state.high = u.get("h") === "1";
    state.semi = u.get("r") === "1";
    state.img = u.get("i") !== "0";
  }

  // ── 작가 목록 ─────────────────────────
  function key() { return JSON.stringify([state.parent, state.group, state.q, state.sort, state.high, state.semi, state.img]); }
  function matches(e, q) {
    if (q) return e._k.includes(q) || e._al.some((x) => x.includes(q)); // 검색은 모든 분류에서
    const g = D.groups[e[1]];
    if (!state.semi && g.x) return false;
    if (state.high && g.c !== "높음") return false;
    if (state.parent >= 0 && g.p !== state.parent) return false;
    if (state.group >= 0 && e[1] !== state.group) return false;
    if (state.img && !e[6]) return false;
    return true;
  }
  const grid = $("grid"), more = $("more");
  const io = new IntersectionObserver((es) => {
    if (es[0].isIntersecting && D && shown < list.length) renderMore();
  }, { rootMargin: "800px" });

  function compute() {
    const q = norm(state.q);
    list = ORD[state.sort].filter((e) => matches(e, q));
    lastKey = key();
    grid.innerHTML = "";
    shown = 0;
    $("count").textContent = q
      ? `검색 결과 ${list.length.toLocaleString()}명 · 모든 분류에서 찾았어요`
      : `${list.length.toLocaleString()}명` + (state.img ? " · 그림 있는 작가만" : "");
    if (!list.length) {
      const p = el("p", "empty", q ? "이 이름의 작가가 없어요" : "지금 조건에 맞는 작가가 없어요");
      if (!q && (state.img || state.high)) {
        const b = el("button", "act", "조건 풀고 다시 보기");
        b.type = "button";
        b.addEventListener("click", () => { state.img = false; state.high = false; syncControls(); fillGroups(); compute(); nav("replace"); });
        p.append(el("br"), b);
      }
      grid.append(p);
    }
    renderMore();
    // 목록이 짧아져 아래쪽에 머물러 있으면 목록 맨 위로
    const top = grid.getBoundingClientRect().top + scrollY - bar.offsetHeight - 70;
    if (scrollY > top) scrollTo(0, Math.max(0, top));
    io.unobserve(more); io.observe(more); // 다시 걸면 보이는 상태를 즉시 다시 알려 줌
  }

  function card(e) {
    const g = D.groups[e[1]];
    const wrap = el("div", "card" + (e[6] ? "" : " noimg"));
    const main = el("button", "card-main");
    main.type = "button";
    if (e[6]) {
      const th = el("div", "thumb");
      const im = el("img");
      im.loading = "lazy"; im.decoding = "async"; im.alt = ""; im.src = "img/" + e[6];
      th.append(im);
      main.append(th);
    }
    const m = el("div", "meta");
    m.append(el("div", "name", e[0]), el("div", "sub", g.n));
    if (e[3]) m.append(el("span", "tag", "조합 " + e[3]));
    main.append(m);
    main.addEventListener("click", () => openSheet(e));
    const add = el("button", "add");
    add.type = "button";
    add.dataset.i = e._i;
    paintAdd(add, e);
    add.addEventListener("click", () => toggleBasket(e[0]));
    wrap.append(main, add);
    return wrap;
  }
  function paintAdd(btn, e) {
    const on = bIndex(e[0]) >= 0;
    btn.textContent = on ? "✓" : "＋";
    btn.classList.toggle("on", on);
    btn.setAttribute("aria-pressed", String(on));
    btn.setAttribute("aria-label", (on ? "바구니에서 빼기: " : "바구니에 담기: ") + e[0]);
  }

  function renderMore() {
    const frag = document.createDocumentFragment();
    const end = Math.min(list.length, shown + PAGE);
    for (; shown < end; shown++) frag.append(card(list[shown]));
    grid.append(frag);
  }

  // ── 컨트롤 ───────────────────────────
  function fillGroups() {
    const sel = $("group");
    sel.innerHTML = "";
    const all = el("option", null, "소분류 전체");
    all.value = "-1";
    sel.append(all);
    D.groups.forEach((g, i) => {
      if (state.parent >= 0 && g.p !== state.parent) return;
      if (!state.semi && g.x) return;
      if (state.high && g.c !== "높음") return;
      const o = el("option", null, g.n + (g.c === "높음" ? "" : " (신뢰도 " + g.c + ")"));
      o.value = i;
      sel.append(o);
    });
    sel.value = String(state.group);
    if (sel.value !== String(state.group)) { state.group = -1; sel.value = "-1"; }
    paintDesc();
  }
  function paintDesc() {
    const d = state.group >= 0 ? D.groups[state.group].n + " — " + D.groups[state.group].d
      : state.parent >= 0 ? D.parents[state.parent].n + " — " + D.parents[state.parent].d : "";
    $("groupDesc").textContent = state.q ? "" : d;
  }
  function paintChips() {
    const box = $("parents");
    box.querySelectorAll(".chip").forEach((c) => {
      const on = +c.dataset.p === state.parent;
      c.setAttribute("aria-pressed", String(on));
      if (on && !$("artistBar").hidden) c.scrollIntoView({ inline: "center", block: "nearest" });
    });
  }
  function paintFilterN() {
    const n = (state.group >= 0) + (state.sort !== "rec") + (!state.img) + state.high + state.semi;
    $("filterN").textContent = n ? " · " + n : "";
  }
  function syncControls() {
    $("q").value = state.q;
    $("sort").value = state.sort;
    $("img").checked = state.img;
    $("high").checked = state.high;
    $("semi").checked = state.semi;
    $("semi2").checked = state.semi;
    paintChips(); paintFilterN();
  }
  function fillParents() {
    const box = $("parents");
    const mk = (i, label) => {
      const c = el("button", "chip", label);
      c.type = "button"; c.dataset.p = i;
      c.addEventListener("click", () => {
        state.parent = i; state.group = -1;
        paintChips(); fillGroups(); paintFilterN(); compute(); nav("replace");
      });
      box.append(c);
    };
    mk(-1, "전체");
    D.parents.forEach((p, i) => mk(i, p.n));
  }

  let qTimer;
  $("q").addEventListener("input", (ev) => {
    clearTimeout(qTimer);
    qTimer = setTimeout(() => { state.q = ev.target.value.trim(); paintDesc(); compute(); nav("replace"); }, 180);
  });
  $("group").addEventListener("change", (ev) => { state.group = +ev.target.value; paintDesc(); paintFilterN(); compute(); nav("replace"); });
  $("sort").addEventListener("change", (ev) => { state.sort = ev.target.value; paintFilterN(); compute(); nav("replace"); });
  $("img").addEventListener("change", (ev) => { state.img = ev.target.checked; paintFilterN(); compute(); nav("replace"); });
  $("high").addEventListener("change", (ev) => { state.high = ev.target.checked; fillGroups(); paintFilterN(); compute(); nav("replace"); });
  $("semi").addEventListener("change", (ev) => { setSemi(ev.target.checked); nav("replace"); });
  $("semi2").addEventListener("change", (ev) => setSemi(ev.target.checked));
  function setSemi(v) {
    state.semi = v;
    $("semi").checked = v; $("semi2").checked = v;
    fillGroups(); paintFilterN(); renderStyles();
    if (state.view === "artists") compute(); else lastKey = "";
  }
  $("filterBtn").addEventListener("click", () => {
    const f = $("filters");
    f.hidden = !f.hidden;
    $("filterBtn").setAttribute("aria-expanded", String(!f.hidden));
  });

  // ── 그림체 보기 ───────────────────────
  function renderStyles() {
    const box = $("styleList");
    box.innerHTML = "";
    const cnt = D.groups.map(() => 0), withImg = D.groups.map(() => 0);
    const top = D.groups.map(() => []);
    ORD.rec.forEach((e) => { cnt[e[1]]++; if (e[6]) withImg[e[1]]++; if (top[e[1]].length < 3) top[e[1]].push(e[0]); });
    const shownGroups = D.groups.filter((g) => state.semi || !g.x);
    $("styleCount").textContent = shownGroups.length + "개 그림체";
    const jump = $("jump");
    jump.innerHTML = "";

    D.parents.forEach((p, pi) => {
      const gs = D.groups.map((g, i) => [g, i]).filter(([g]) => g.p === pi && (state.semi || !g.x));
      if (!gs.length) return;
      const sec = el("section", "family");
      sec.id = "fam" + pi;
      const h = el("h2", null, p.n);
      h.append(el("small", null, " " + gs.reduce((s, [, i]) => s + cnt[i], 0).toLocaleString() + "명"));
      sec.append(h, el("p", "desc", p.d));
      const sg = el("div", "sgrid");
      gs.forEach(([g, i]) => {
        const c = el("button", "scard");
        c.type = "button";
        const th = el("div", "thumb");
        if (g.img) {
          const im = el("img");
          im.loading = "lazy"; im.decoding = "async"; im.alt = ""; im.src = "img/" + g.img;
          th.append(im);
        } else th.textContent = "대표 그림 준비 중";
        const m = el("div", "meta");
        const nm = el("div", "name", g.n);
        if (g.c !== "높음") nm.append(el("span", "conf", "신뢰도 " + g.c));
        if (g.x) nm.append(el("span", "conf", "반실사"));
        m.append(nm, el("div", "sub clamp2", g.d), el("div", "who", top[i].join(" · ")));
        m.append(el("span", "tag", `${cnt[i].toLocaleString()}명 · 그림 ${withImg[i].toLocaleString()} →`));
        c.append(th, m);
        c.addEventListener("click", () => openGroup(pi, i));
        sg.append(c);
      });
      sec.append(sg);
      box.append(sec);
      const j = el("button", "chip", p.n);
      j.type = "button";
      j.addEventListener("click", () => sec.scrollIntoView({ block: "start" }));
      jump.append(j);
    });
  }

  function setView(v, opt) {
    opt = opt || {};
    if (state.view !== v) scrollPos[state.view] = scrollY;
    state.view = v;
    const styles = v === "styles";
    $("vStyles").setAttribute("aria-pressed", String(styles));
    $("vArtists").setAttribute("aria-pressed", String(!styles));
    $("styles").hidden = !styles;
    $("jump").hidden = !styles;
    $("artistBar").hidden = styles;
    $("listHead").hidden = styles;
    grid.hidden = styles;
    more.hidden = styles;
    if (!styles && (opt.recompute || key() !== lastKey)) { compute(); }
    if (!styles) paintChips();
    scrollTo(0, opt.top ? 0 : scrollPos[v]);
  }

  function openGroup(pi, gi, opt) {
    const g = D.groups[gi];
    state.parent = pi; state.group = gi; state.q = "";
    if (state.high && g.c !== "높음") state.high = false; // 고른 그림체가 걸러져 0명이 되지 않게
    if (g.x) state.semi = true;
    syncControls(); fillGroups();
    $("group").value = String(gi);
    paintDesc(); paintFilterN();
    scrollPos.artists = 0;
    setView("artists", { recompute: true, top: true });
    nav(opt && opt.replace ? "replace" : "push");
  }

  $("vStyles").addEventListener("click", () => { if (state.view !== "styles") { setView("styles"); nav("push"); } });
  $("vArtists").addEventListener("click", () => { if (state.view !== "artists") { setView("artists"); nav("push"); } });

  // ── 복사창 ───────────────────────────
  const sheet = $("sheet");
  let cur = null, weight = 1, opener = null;
  function paintSheet() {
    const e = cur, g = D.groups[e[1]];
    $("shName").textContent = e[0];
    $("shGroup").textContent = D.parents[g.p].n + " › " + g.n + (g.c !== "높음" ? " (분류 신뢰도 " + g.c + ")" : "");
    $("shStat").textContent = e[3] ? "커뮤니티 조합 " + e[3] + "개에 들어감" : "";
    $("shAlias").textContent = e[5] && e[5].length ? "다른 표기: " + e[5].join(", ") : "";
    const im = $("shImg");
    im.removeAttribute("src"); // 이전 작가 그림이 남아 보이지 않게
    if (e[6]) { im.src = "img/" + e[6]; im.hidden = false; $("shNoImg").hidden = true; $("shImgBtn").disabled = false; }
    else { im.hidden = true; $("shNoImg").hidden = false; $("shImgBtn").disabled = true; }
    $("shPlain").textContent = "artist:" + e[0];
    paintWeight();
    paintSheetBasket();
  }
  function paintWeight() {
    $("shW").textContent = fmtW(weight);
    $("shWeighted").textContent = fmtW(weight) + "::artist:" + cur[0] + "::";
    sheet.querySelectorAll("[data-w]").forEach((b) => b.classList.toggle("on", Math.abs(+b.dataset.w - weight) < 0.001));
  }
  function paintSheetBasket() {
    const on = bIndex(cur[0]) >= 0;
    $("shBasket").textContent = on ? "✓ 바구니에 있음 (빼기)" : "＋ 바구니에 담기";
    $("shBasket").classList.toggle("on", on);
  }
  function openSheet(e, random) {
    cur = e; weight = 1;
    $("shReroll").hidden = !random;
    paintSheet();
    sheet.querySelector(".sheet-box").scrollTop = 0; // 다시 뽑을 때 새 그림이 위에서부터 보이게
    if (!sheet.open) {
      opener = document.activeElement;
      sheet.showModal();
      history.pushState({ v: 1, sheet: 1 }, "", location.href);
    }
    $("shClose").focus({ preventScroll: true });
  }
  function closeSheet(fromPop) {
    if (!sheet.open) return;
    sheet.close();
    if (opener && opener.focus) opener.focus({ preventScroll: true });
    if (!fromPop && history.state && history.state.sheet) history.back();
  }
  sheet.addEventListener("cancel", (ev) => { ev.preventDefault(); closeSheet(); });
  sheet.addEventListener("click", (ev) => { if (ev.target === sheet) closeSheet(); });
  $("shClose").addEventListener("click", () => closeSheet());
  $("shCopyPlain").addEventListener("click", () => copy($("shPlain").textContent, $("shPlain")));
  $("shCopyWeighted").addEventListener("click", () => copy($("shWeighted").textContent, $("shWeighted")));
  $("shCopyName").addEventListener("click", () => copy(cur[0]));
  sheet.querySelectorAll("[data-dw]").forEach((b) => b.addEventListener("click", () => { weight = clampW(weight + +b.dataset.dw); paintWeight(); }));
  sheet.querySelectorAll("[data-w]").forEach((b) => b.addEventListener("click", () => { weight = +b.dataset.w; paintWeight(); }));
  $("shBasket").addEventListener("click", () => { toggleBasket(cur[0], weight); paintSheetBasket(); });
  $("shGroupBtn").addEventListener("click", () => {
    const gi = cur[1], pi = D.groups[gi].p;
    // 복사창 기록 칸을 그대로 작가 목록으로 바꿔 씀 (history.back과 엇갈리지 않게)
    sheet.close();
    openGroup(pi, gi, { replace: history.state && history.state.sheet });
  });

  // 그림 크게 보기
  const viewer = $("viewer");
  $("shImgBtn").addEventListener("click", () => {
    if (!cur || !cur[6]) return;
    $("vImg").src = "img/" + cur[6];
    $("vImg").alt = cur[0];
    viewer.showModal();
    history.pushState({ v: 1, sheet: 1, viewer: 1 }, "", location.href);
  });
  const closeViewer = () => { if (viewer.open) { viewer.close(); if (history.state && history.state.viewer) history.back(); } };
  viewer.addEventListener("click", closeViewer);
  viewer.addEventListener("cancel", (ev) => { ev.preventDefault(); closeViewer(); });

  // ── 랜덤 ─────────────────────────────
  function randomArtist() {
    let pool;
    if (state.view === "artists") {
      if (key() !== lastKey) compute();
      pool = list;
      if (!pool.length) { say("지금 조건에 맞는 작가가 없어요"); return; }
    } else {
      pool = D.a.filter((e) => state.semi || !D.groups[e[1]].x);
    }
    const withImg = pool.filter((e) => e[6]);
    if (withImg.length) pool = withImg;
    let e = pool[Math.floor(Math.random() * pool.length)];
    if (pool.length > 1 && cur && e === cur) e = pool[(pool.indexOf(e) + 1) % pool.length];
    openSheet(e, true);
  }
  $("dice").addEventListener("click", () => { if (D) randomArtist(); });
  $("shReroll").addEventListener("click", randomArtist);

  // ── 바구니 ───────────────────────────
  let basket = [];
  try { basket = JSON.parse(localStorage.getItem("jjg.basket") || "[]").filter((b) => b && typeof b.n === "string"); } catch (e) { basket = []; }
  const bIndex = (n) => basket.findIndex((b) => b.n === n);
  const bLine = (plain) => basket.map((b) => plain ? "artist:" + b.n : fmtW(b.w) + "::artist:" + b.n + "::").join(", ");
  function saveBasket() {
    localStorage.setItem("jjg.basket", JSON.stringify(basket));
    paintTray();
    grid.querySelectorAll(".add").forEach((b) => paintAdd(b, D.a[+b.dataset.i]));
    if ($("basket").open) paintBasket();
  }
  function toggleBasket(name, w) {
    const i = bIndex(name);
    if (i >= 0) { basket.splice(i, 1); say("바구니에서 뺐어요 · " + name); }
    else { basket.push({ n: name, w: clampW(w == null ? 1 : w) }); say(`바구니에 담았어요 (${basket.length}명)`); }
    saveBasket();
  }
  function paintTray() {
    $("tray").hidden = !basket.length;
    document.body.classList.toggle("has-tray", basket.length > 0);
    $("trayN").textContent = basket.length;
  }
  function paintBasket() {
    const ol = $("bList");
    ol.innerHTML = "";
    if (!basket.length) ol.append(el("li", "empty", "비어 있어요. 작가 카드의 ＋를 눌러 담아 보세요."));
    basket.forEach((b, i) => {
      const e = byName.get(b.n);
      const li = el("li", "bitem");
      const th = el("div", "bthumb");
      if (e && e[6]) { const im = el("img"); im.alt = ""; im.loading = "lazy"; im.src = "img/" + e[6]; th.append(im); }
      const info = el("div", "binfo");
      info.append(el("div", "name", b.n), el("div", "sub", e ? D.groups[e[1]].n : ""));
      const ctl = el("div", "bctl");
      const btn = (t, lab, fn, cls) => { const x = el("button", cls || "mini", t); x.type = "button"; x.setAttribute("aria-label", lab); x.addEventListener("click", fn); return x; };
      ctl.append(
        btn("−", b.n + " 가중치 내리기", () => { b.w = clampW(b.w - 0.1); saveBasket(); }),
        el("b", "bw", fmtW(b.w)),
        btn("+", b.n + " 가중치 올리기", () => { b.w = clampW(b.w + 0.1); saveBasket(); }),
        btn("↑", b.n + " 위로", () => { if (i > 0) { basket.splice(i - 1, 0, basket.splice(i, 1)[0]); saveBasket(); } }),
        btn("↓", b.n + " 아래로", () => { if (i < basket.length - 1) { basket.splice(i + 1, 0, basket.splice(i, 1)[0]); saveBasket(); } }),
        btn("✕", b.n + " 빼기", () => { basket.splice(i, 1); saveBasket(); }, "mini danger"),
      );
      li.append(th, info, ctl);
      ol.append(li);
    });
    $("bLine").textContent = basket.length ? bLine(false) : "—";
    const sum = basket.reduce((s, b) => s + b.w, 0);
    $("bTitle").textContent = `🧺 바구니 ${basket.length}명` + (basket.length ? ` · 가중치 합 ${fmtW(sum)}` : "");
  }
  const bdlg = $("basket");
  function openBasket() {
    paintBasket();
    bdlg.showModal();
    history.pushState({ v: 1, basket: 1 }, "", location.href);
  }
  function closeBasket(fromPop) {
    if (!bdlg.open) return;
    bdlg.close();
    if (!fromPop && history.state && history.state.basket) history.back();
  }
  $("trayOpen").addEventListener("click", openBasket);
  $("trayCopy").addEventListener("click", () => copy(bLine(false)));
  $("bClose").addEventListener("click", () => closeBasket());
  bdlg.addEventListener("cancel", (ev) => { ev.preventDefault(); closeBasket(); });
  bdlg.addEventListener("click", (ev) => { if (ev.target === bdlg) closeBasket(); });
  $("bCopy").addEventListener("click", () => basket.length && copy(bLine(false), $("bLine")));
  $("bCopyPlain").addEventListener("click", () => basket.length && copy(bLine(true)));
  $("bShare").addEventListener("click", () => {
    if (!basket.length) return;
    const s = basket.map((b) => b.n + "~" + fmtW(b.w)).join("|");
    copy(location.origin + location.pathname + "#b=" + encodeURIComponent(s));
  });
  $("bClear").addEventListener("click", () => {
    if (!basket.length) return;
    if (confirm("바구니를 비울까요?")) { basket = []; saveBasket(); }
  });
  // ── 바구니 작가 나란히 보기 ──
  const cdlg = $("compare");
  function paintCompare() {
    const g = $("cGrid");
    g.textContent = "";
    g.style.setProperty("--n", Math.min(basket.length, 4));
    basket.forEach((b) => {
      const e = byName.get(b.n);
      const cell = el("figure", "cmp-cell");
      const pic = el("button", "cmp-img");
      pic.type = "button";
      if (e && e[6]) {
        const im = el("img"); im.alt = b.n; im.src = "img/" + e[6]; im.loading = "lazy";
        pic.append(im);
        pic.setAttribute("aria-label", b.n + " 그림 크게 보기");
        pic.addEventListener("click", () => {
          $("vImg").src = "img/" + e[6]; $("vImg").alt = b.n;
          viewer.showModal();
          history.pushState({ v: 1, basket: 1, compare: 1, viewer: 1 }, "", location.href);
        });
      } else {
        pic.disabled = true; pic.append(el("span", "", "그림 없음"));
      }
      const cap = el("figcaption");
      const nm = el("button", "cmp-name", b.n);
      nm.type = "button"; nm.title = "artist:" + b.n + " 복사";
      nm.addEventListener("click", () => copy("artist:" + b.n));
      cap.append(nm, el("div", "sub", (e ? D.groups[e[1]].n : "") + " · " + fmtW(b.w)));
      cell.append(pic, cap);
      g.append(cell);
    });
    $("cTitle").textContent = `나란히 보기 · ${basket.length}명`;
  }
  function openCompare() {
    if (basket.length < 2) { say("작가를 2명 이상 담으면 나란히 볼 수 있어요"); return; }
    paintCompare();
    cdlg.showModal();
    history.pushState({ v: 1, basket: 1, compare: 1 }, "", location.href);
  }
  function closeCompare() {
    if (!cdlg.open) return;
    cdlg.close();
    if (history.state && history.state.compare) history.back();
  }
  $("bCompare").addEventListener("click", openCompare);
  $("cClose").addEventListener("click", closeCompare);
  cdlg.addEventListener("cancel", (ev) => { ev.preventDefault(); closeCompare(); });

  function importBasketFromHash() {
    const h = location.hash;
    if (!h.startsWith("#b=")) return false;
    let n = 0;
    decodeURIComponent(h.slice(3)).split("|").forEach((part) => {
      const [name, w] = part.split("~");
      if (name && byName.has(name) && bIndex(name) < 0) { basket.push({ n: name, w: clampW(parseFloat(w) || 1) }); n++; }
    });
    history.replaceState({ v: 1 }, "", location.pathname + location.search);
    saveBasket();
    if (n) say(`공유받은 작가 ${n}명을 바구니에 담았어요`);
    return true;
  }

  // ── 뒤로가기 ─────────────────────────
  window.addEventListener("popstate", (ev) => {
    const st = ev.state || {};
    if (viewer.open && !st.viewer) viewer.close();
    if (sheet.open && !st.sheet) { sheet.close(); if (opener && opener.focus) opener.focus({ preventScroll: true }); }
    if (cdlg.open && !st.compare) cdlg.close();
    if (bdlg.open && !st.basket) bdlg.close();
    if (!D) return;
    const before = state.view + key();
    readHash();
    if (state.view + key() !== before) {
      syncControls(); fillGroups();
      setView(state.view);
    }
  });

  // ── 시작 ─────────────────────────────
  paintTray();
  fetch("data/artists.json", { cache: "no-cache" })
    .then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); })
    .then((d) => {
      D = d;
      D.a.forEach((e, i) => { e._i = i; e._k = norm(e[0]); e._al = (e[5] || []).map(norm); byName.set(e[0], e); });
      ORD.rec = D.a.slice().sort((a, b) => b[3] - a[3] || (!!b[6] - !!a[6]) || coll.compare(a[0], b[0]));
      ORD.name = D.a.slice().sort((a, b) => coll.compare(a[0], b[0]));
      basket = basket.filter((b) => byName.has(b.n));
      importBasketFromHash();
      readHash();
      fillParents(); syncControls(); fillGroups(); renderStyles();
      setView(state.view, { recompute: true, top: true });
      history.replaceState({ v: 1 }, "", location.href);
    })
    .catch(() => {
      const msg = "목록을 불러오지 못했어요. 잠시 뒤 새로고침해 주세요.";
      $("styleList").innerHTML = "";
      $("styleList").append(el("p", "empty", msg));
      grid.innerHTML = "";
      grid.append(el("p", "empty", msg));
    });
})();
