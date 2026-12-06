// 제작공 — 퀄리티·렌더링 태그 사전 (data/tags.json: { total, groups:[{n, d, t:[[태그, 그림수, 평균가중치, 설명, 종류, 뺀그림수]]}] })
(function () {
  "use strict";
  const $ = (id) => document.getElementById(id);
  const KIND = { dan: "태그", nl: "문장", typo: "오타" };
  const state = { g: -1, q: "", onlyDan: false, showTypo: false };
  let D = null;

  // ── 테마 (index.html 과 같은 저장값) ──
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

  // ── 위쪽 막대 높이 → 묶음 제목이 막대 바로 아래에 붙게 ──
  const bar = $("bar");
  const setBarH = () => document.documentElement.style.setProperty("--bar-h", bar.offsetHeight + "px");
  setBarH();
  if (window.ResizeObserver) new ResizeObserver(setBarH).observe(bar);
  else addEventListener("resize", setBarH);

  // ── 알림 · 복사 ──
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
      const ta = document.createElement("textarea");
      ta.value = text; ta.readOnly = true;
      ta.style.cssText = "position:fixed;top:0;left:0;opacity:0;font-size:16px;";
      document.body.appendChild(ta);
      ta.focus({ preventScroll: true }); ta.select(); ta.setSelectionRange(0, text.length);
      try { ok = document.execCommand("copy"); } catch (e) { ok = false; }
      ta.remove();
    }
    if (ok) say("복사했어요 · " + text);
    else {
      if (fallbackEl) {
        const r = document.createRange(); r.selectNodeContents(fallbackEl);
        const s = getSelection(); s.removeAllRanges(); s.addRange(r);
      }
      say("자동 복사가 막혔어요 — 글자를 길게 눌러 복사해 주세요");
    }
  }

  function el(tag, cls, text) {
    const x = document.createElement(tag);
    if (cls) x.className = cls;
    if (text != null) x.textContent = text;
    return x;
  }

  // ── 그리기 ──
  function row(t) {
    const [tag, n, w, d, k, neg = 0] = t;
    const b = el("button", "trow");
    b.type = "button";
    const head = el("span", "thead");
    const name = el("span", "tname");
    const code = el("code", "ttag", tag);
    name.append(code, el("span", "kind " + k, KIND[k] || k));
    if (neg * 2 > n) {
      const nb = el("span", "kind neg", "주로 빼는 용");
      nb.title = n + "장 중 " + neg + "장이 음수 가중치(예: -2::" + tag + "::)로 넣어 이 느낌을 없애는 데 썼어요";
      name.append(nb);
    }
    const meta = el("span", "tmeta", n.toLocaleString() + "장" + (neg ? " (뺌 " + neg + ")" : "") + " · ×" + w.toFixed(2).replace("-", "−"));
    head.append(name, meta);
    b.append(head, el("span", "tdesc", d));
    b.addEventListener("click", () => copy(tag, code));
    return b;
  }
  function match(t, q) {
    return !q || t[0].toLowerCase().includes(q) || t[3].toLowerCase().includes(q);
  }
  function paint() {
    const list = $("list");
    list.textContent = "";
    const q = state.q.trim().toLowerCase();
    let total = 0;
    D.groups.forEach((g, gi) => {
      if (state.g >= 0 && gi !== state.g) return;
      const rows = g.t.filter((t) =>
        match(t, q) && (state.showTypo || t[4] !== "typo") && (!state.onlyDan || t[4] === "dan"));
      if (!rows.length) return;
      total += rows.length;
      const sec = el("section", "tsec");
      const h = el("h2", "tsec-h", g.n);
      h.append(el("span", "", " " + rows.length + "종"));
      sec.append(h);
      if (g.d) sec.append(el("p", "desc", g.d));
      rows.forEach((t) => sec.append(row(t)));
      list.append(sec);
    });
    $("count").textContent = total ? total + "종" : "맞는 태그가 없어요";
  }
  function chips() {
    const box = $("groups");
    const all = [{ n: "전체" }].concat(D.groups);
    all.forEach((g, i) => {
      const c = el("button", "chip", g.n);
      c.type = "button";
      c.setAttribute("aria-pressed", String(i - 1 === state.g));
      c.addEventListener("click", () => {
        state.g = i - 1;
        box.querySelectorAll(".chip").forEach((x, j) => x.setAttribute("aria-pressed", String(j === i)));
        paint();
        scrollTo(0, 0);
      });
      box.append(c);
    });
  }

  let qTimer;
  $("q").addEventListener("input", (e) => { clearTimeout(qTimer); qTimer = setTimeout(() => { state.q = e.target.value; paint(); }, 120); });
  $("onlyDan").addEventListener("change", (e) => { state.onlyDan = e.target.checked; paint(); });
  $("showTypo").addEventListener("change", (e) => { state.showTypo = e.target.checked; paint(); });

  fetch("data/tags.json", { cache: "no-cache" })
    .then((r) => r.json())
    .then((d) => { D = d; $("total").textContent = d.total.toLocaleString(); chips(); paint(); })
    .catch(() => { $("count").textContent = "태그 목록을 불러오지 못했어요"; });
})();
