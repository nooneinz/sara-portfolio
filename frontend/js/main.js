(() => {
  "use strict";

  const API_URL = `${(window.APP_CONFIG?.API_BASE_URL || "").replace(/\/$/, "")}/api/ask`;
  const REQUEST_TIMEOUT_MS = 25000;
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const root = document.documentElement;
  root.classList.add("js");

  const store = {
    get(k, s = localStorage) { try { return s.getItem(k); } catch { return null; } },
    set(k, v, s = localStorage) { try { s.setItem(k, v); } catch { /* storage unavailable */ } },
  };
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));

  /* ---------------- Language (AR / EN) ---------------- */
  const STR = {
    ar: { menu: "القائمة", close: "إغلاق", you: "أنت", bot: "المساعد", typing: "يكتب…", online: "متصل", offline: "غير متصل",
      noAnswer: "تعذّر الحصول على إجابة الآن.", none: "لم تصل إجابة.", timeout: "انتهت مهلة الطلب. حاول مرة أخرى.",
      conn: "تعذّر الاتصال بالمساعد حالياً. يمكنك التواصل مع سارة مباشرة عبر Saraalharbi0031@gmail.com",
      thinking: "جارٍ الكتابة", link: "رابط", sw: "التبديل إلى الإنجليزية",
      open: "افتح المشروع", show: "اعرض المشروع", view: "عرض المشروع", discipline: "المجال", stack: "التقنيات",
      cover: "الغلاف", poster: "ملصق المشروع", ui: "الواجهة", screen: "الشاشة الرئيسية", arch: "المعمارية", flow: "تدفق البيانات",
      next: "المشروع التالي", prev: "المشروع السابق", index: "الفهرس", indexTitle: "فهرس المشاريع", priv: "المستودع غير منشور", home: "سارة الحربي — الصفحة الرئيسية" },
    en: { menu: "Menu", close: "Close", you: "You", bot: "Assistant", typing: "Typing…", online: "Online", offline: "Offline",
      noAnswer: "Couldn't get an answer right now.", none: "No answer received.", timeout: "The request timed out. Please try again.",
      conn: "Couldn't reach the assistant right now. You can contact Sara directly at Saraalharbi0031@gmail.com",
      thinking: "Typing", link: "Link", sw: "Switch to Arabic",
      open: "Open project", show: "Show project", view: "View project", discipline: "Discipline", stack: "Stack",
      cover: "Cover", poster: "Project poster", ui: "Interface", screen: "Main screen", arch: "Architecture", flow: "Data flow",
      next: "Next project", prev: "Previous project", index: "Index", indexTitle: "Project index", priv: "Private repository", home: "Sara Alharbi — home" },
  };
  let lang = store.get("sa-lang") === "en" ? "en" : "ar";
  const t = (k) => STR[lang][k];
  const langBtn = document.getElementById("lang-toggle");

  // Remember the Arabic originals once, so we can switch back and forth.
  document.querySelectorAll("[data-en]").forEach((el) => { el.dataset.ar = el.innerHTML; });
  document.querySelectorAll("[data-en-ph]").forEach((el) => { el.dataset.arPh = el.getAttribute("placeholder") || ""; });
  const arTitle = document.title;

  /* ---------------- Letter roll ----------------
     Each letter is stacked twice and slides up on hover, 20ms apart. Arabic letters join,
     so Arabic labels roll as one piece. The visible copy is hidden from screen readers. */
  function setRoll(el, text) {
    el.setAttribute("aria-label", text);
    const parts = /[؀-ۿ]/.test(text) ? [text] : Array.from(text);
    el.innerHTML = `<span class="roll" aria-hidden="true">${parts.map((c, i) => {
      const ch = escHtml(c === " " ? " " : c);
      return `<span class="roll-char"><span class="roll-stack" style="--i:${i}"><span>${ch}</span><span>${ch}</span></span></span>`;
    }).join("")}</span>`;
  }
  const buildRolls = () => document.querySelectorAll("[data-roll]").forEach((el) => setRoll(el, el.querySelector(".roll") ? el.getAttribute("aria-label") : el.textContent.trim()));

  function applyLang(l) {
    lang = l;
    root.lang = l;
    root.dir = l === "en" ? "ltr" : "rtl";
    document.querySelectorAll("[data-en]").forEach((el) => { el.innerHTML = l === "en" ? el.dataset.en : el.dataset.ar; });
    document.querySelectorAll("[data-en-ph]").forEach((el) => el.setAttribute("placeholder", l === "en" ? el.dataset.enPh : el.dataset.arPh));
    document.querySelectorAll("[data-en-label]").forEach((el) => el.setAttribute("aria-label", l === "en" ? el.dataset.enLabel : el.dataset.arLabel));
    buildRolls();
    if (langBtn) { setRoll(langBtn, l === "en" ? "عربي" : "EN"); langBtn.setAttribute("aria-label", t("sw")); }
    document.querySelector(".logo")?.setAttribute("aria-label", t("home"));
    if (toggle) toggle.setAttribute("aria-label", isMobileNav() ? (nav.classList.contains("is-open") ? t("close") : t("menu")) : t("home"));
    document.querySelectorAll(".msg-user .msg-who").forEach((el) => (el.textContent = t("you")));
    if (!busy) status.textContent = status.classList.contains("is-error") ? t("offline") : t("online");
    document.title = l === "en" ? "Sara Alharbi — AI Engineer" : arTitle;
    syncThemeBtn();
    store.set("sa-lang", l);
    renderWorks();
  }
  langBtn?.addEventListener("click", () => applyLang(lang === "en" ? "ar" : "en"));

  /* ---------------- Day / night ----------------
     The head script already applied the saved choice or the device setting.
     The switch grows the new theme as a circle out of the button. */
  const themeBtn = document.getElementById("theme-toggle");
  const syncThemeBtn = () => {
    if (!themeBtn) return;
    const dark = root.dataset.theme === "dark";
    const label = lang === "en" ? (dark ? "Day mode" : "Night mode") : (dark ? themeBtn.dataset.labelLight : themeBtn.dataset.labelDark);
    themeBtn.setAttribute("aria-label", label);
    themeBtn.title = label;
    themeBtn.setAttribute("aria-pressed", String(dark));
  };
  const setTheme = (next, from) => {
    const apply = () => { root.dataset.theme = next; syncThemeBtn(); };
    if (reduceMotion) return apply();
    if (!document.startViewTransition || !from) {
      root.classList.add("theme-fade");
      apply();
      setTimeout(() => root.classList.remove("theme-fade"), 600);
      return;
    }
    const r = from.getBoundingClientRect();
    const x = r.left + r.width / 2, y = r.top + r.height / 2;
    const end = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
    document.startViewTransition(apply).ready.then(() => {
      root.animate(
        { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${end}px at ${x}px ${y}px)`] },
        { duration: 750, easing: "cubic-bezier(0.65, 0, 0.2, 1)", pseudoElement: "::view-transition-new(root)" }
      );
    }).catch(() => {});
  };
  themeBtn?.addEventListener("click", () => {
    const next = root.dataset.theme === "dark" ? "light" : "dark";
    store.set("sa-theme", next);
    setTheme(next, themeBtn);
  });
  // Follow the device while the visitor hasn't picked one.
  window.matchMedia("(prefers-color-scheme: dark)").addEventListener?.("change", (e) => {
    const saved = store.get("sa-theme");
    if (saved !== "light" && saved !== "dark") setTheme(e.matches ? "dark" : "light");
  });
  syncThemeBtn();

  /* ---------------- Desert scenes ----------------
     Each section names a scene (which photographs) and a veil (how much they recede).
     The section crossing the middle of the screen decides. */
  const scenes = { a: 0, b: 1, c: 2, d: 3 };
  const sceneEls = [...document.querySelectorAll(".desert .scene")];
  const setScene = (sec) => {
    const s = scenes[sec.dataset.scene] ?? 0;
    sceneEls.forEach((el, i) => el.classList.toggle("is-on", i === s));
    root.dataset.veil = sec.dataset.veil || "high";
  };
  const sceneIO = new IntersectionObserver(
    (entries) => entries.forEach((e) => e.isIntersecting && setScene(e.target)),
    { rootMargin: "-50% 0px -50% 0px" }
  );
  document.querySelectorAll("[data-scene]").forEach((sec) => sceneIO.observe(sec));
  root.dataset.veil = "low";

  /* ---------------- Footer year ---------------- */
  const yearEl = document.getElementById("year");
  if (yearEl) yearEl.textContent = new Date().getFullYear();

  /* ---------------- Header & mobile nav ---------------- */
  const header = document.querySelector(".site-header");
  const toggle = document.querySelector(".site-header .logo"); // on small screens the logo is the menu button
  const isMobileNav = () => window.matchMedia("(max-width: 900px)").matches;
  const nav = document.getElementById("site-nav");
  // Frosted once scrolled past the hero's top.
  const syncHeader = () => header.classList.toggle("is-solid", window.scrollY > 40);
  window.addEventListener("scroll", syncHeader, { passive: true });
  syncHeader();

  /* ---------------- The logo flies home ----------------
     The big mark in the hero travels and shrinks into the header's logo as the visitor
     scrolls; the name and role fade with it. Reduced motion: the header logo just stays. */
  const heroEl = document.getElementById("top");
  const mark = document.getElementById("hero-mark");
  const heroFade = [...document.querySelectorAll(".lockup-name, .lockup-role, .lockup-est, .hero-meta")];
  const headerLogo = document.querySelector(".site-header .logo");
  if (heroEl && mark && headerLogo && !reduceMotion) {
    let from = null;
    const ease = (k) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);
    const measure = () => {
      mark.style.transform = "";
      const r = mark.getBoundingClientRect();
      from = { x: r.left, y: r.top + window.scrollY, w: r.width };
      flyLogo();
    };
      /* The flight follows a smoothed copy of the scroll progress, so wheel notches and
       momentum jitter become one continuous glide instead of stepping with the scrollbar. */
    let smooth = null, last = 0, loop = 0;
    const target = () => clamp(window.scrollY / Math.max(1, heroEl.offsetHeight * 0.62));
    function tick(now) {
      loop = 0;
      const goal = target();
      if (smooth === null) smooth = goal;
      const dt = Math.min(64, now - (last || now)); last = now;
      smooth += (goal - smooth) * (1 - Math.exp(-dt / 110));
      if (Math.abs(goal - smooth) < 0.0005) smooth = goal;
      flyLogo(smooth);
      if (smooth !== goal) loop = requestAnimationFrame(tick); else last = 0;
    }
    const kick = () => { if (!loop) loop = requestAnimationFrame(tick); };
    function flyLogo(k = smooth ?? target()) {
      if (!from) return;
      const to = [...headerLogo.querySelectorAll(".logo-img")].map((el) => el.getBoundingClientRect()).find((r) => r.width) || headerLogo.getBoundingClientRect();
      const e = ease(k);
      const s = 1 + (to.width / from.w - 1) * (1 - Math.pow(1 - k, 3)); // shrinks a little ahead of the travel
      const x = from.x + (to.left - from.x) * e;
      // Glide on screen from where the mark first stood to the header slot.
      const y = from.y + (to.top - from.y) * e;
      mark.style.transform = `translate(${x - from.x}px, ${y - (from.y - window.scrollY)}px) scale(${s})`;
      mark.style.visibility = k >= 1 ? "hidden" : "";
      root.classList.toggle("flying", k < 1 && !document.body.classList.contains("off-home"));
      const f = clamp(1 - k * 2.2);
      heroFade.forEach((el) => { el.style.opacity = String(f); el.style.transform = `translateY(${(1 - f) * -16}px)`; });
    }
    window.addEventListener("scroll", kick, { passive: true });
    window.addEventListener("resize", measure);
    // Measure right away so an early scroll already flies, then again once the entrance
    // animation (which moves the mark) and the web fonts (which move the lockup) settle.
    root.classList.add("flying");
    measure();
    mark.addEventListener("animationend", measure, { once: true });
    document.fonts?.ready.then(measure);
    window.addEventListener("load", measure, { once: true });
  }

  const setMenu = (open) => {
    nav.classList.toggle("is-open", open);
    toggle.setAttribute("aria-expanded", String(open));
    toggle.setAttribute("aria-label", open ? t("close") : t("menu"));
    root.style.overflow = open ? "hidden" : "";
  };
  toggle?.setAttribute("aria-controls", "site-nav");
  // While the big hero mark is still in the hero it stands in for the logo, so it opens the menu too.
  document.getElementById("hero-mark")?.addEventListener("click", () => { if (isMobileNav()) setMenu(!nav.classList.contains("is-open")); });
  toggle?.addEventListener("click", (e) => {
    if (!isMobileNav()) return;
    e.preventDefault();
    setMenu(!nav.classList.contains("is-open"));
  });
  nav?.querySelectorAll("a").forEach((a) => a.addEventListener("click", () => nav.classList.contains("is-open") && setMenu(false)));
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && nav.classList.contains("is-open")) setMenu(false); });

  /* ---------------- Active nav link on scroll ---------------- */
  const links = [...document.querySelectorAll(".site-nav a")];
  const spy = new IntersectionObserver(
    (entries) => entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      const id = `#${entry.target.id}`;
      links.forEach((a) => a.classList.toggle("is-active", a.getAttribute("href") === id));
    }),
    { rootMargin: "-45% 0px -50% 0px" }
  );
  links.map((a) => document.querySelector(a.getAttribute("href"))).filter(Boolean).forEach((s) => spy.observe(s));
  document.querySelectorAll("#timeline, #profile, #intro").forEach((s) => spy.observe(s)); // sections with no nav link clear the highlight

  /* ---------------- Reveal on scroll ---------------- */
  const revealIO = new IntersectionObserver(
    (entries) => entries.forEach((e) => {
      if (e.isIntersecting) { e.target.classList.add("is-in"); revealIO.unobserve(e.target); }
    }),
    { rootMargin: "0px 0px -8% 0px" }
  );
  const observeReveals = (scope = document) => scope.querySelectorAll(".reveal:not(.is-in)").forEach((el) => revealIO.observe(el));
  document.querySelectorAll(".intro-copy, .intro-chat, .works-head, .section-head, .xp-row, .ent-row, .tl-item, .stat, .step, .degree, .cert-row, .cert-group-title, .end-cta, .end-grid").forEach((el) => {
    el.classList.add("reveal");
    const sibs = [...el.parentElement.children];
    el.style.setProperty("--d", `${Math.min(sibs.indexOf(el), 4) * 70}ms`);
  });
  observeReveals();

  /* ---------------- Chat ---------------- */
  const log = document.getElementById("chat-log");
  const form = document.getElementById("chat-form");
  const input = document.getElementById("chat-input");
  const sendBtn = document.getElementById("chat-send");
  const status = document.getElementById("chat-status");
  const chips = document.querySelectorAll("#chat-suggestions .chip");

  let busy = false;

  const escapeHTML = (s) =>
    s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  // Turn emails and URLs into links (after escaping).
  const linkify = (text) =>
    escapeHTML(text)
      .replace(
        /\b([A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,})\b/g,
        '<a href="mailto:$1">$1</a>'
      )
      .replace(
        /(^|[\s(])((?:https?:\/\/)?(?:www\.)?(?:linkedin\.com|github\.com)\/[^\s)،.]+)/g,
        (_, pre, url) => {
          const href = url.startsWith("http") ? url : `https://${url}`;
          return `${pre}<a href="${href}" target="_blank" rel="noopener">${url}</a>`;
        }
      )
      // Strip light markdown emphasis the model might still emit.
      .replace(/\*\*(.+?)\*\*/g, "$1");

  // RTL if the text contains any Arabic; LTR for purely English answers.
  const setDir = (el, text) => {
    el.setAttribute("dir", /[؀-ۿ]/.test(text) || !text ? "rtl" : "ltr");
  };

  const scrollToBottom = () => { log.scrollTop = log.scrollHeight; };

  function addMessage(role, text = "") {
    const wrap = document.createElement("div");
    wrap.className = `msg msg-${role}`;
    const who = document.createElement("span");
    who.className = "msg-who";
    who.textContent = role === "user" ? t("you") : t("bot");
    const p = document.createElement("p");
    p.className = "msg-text";
    setDir(p, text);
    p.textContent = text;
    wrap.append(who, p);
    log.appendChild(wrap);
    scrollToBottom();
    return { wrap, p };
  }

  function showThinking(p) {
    p.innerHTML = `<span class="thinking" aria-label="${t("thinking")}"><span></span><span></span><span></span></span>`;
  }

  async function typeOut(p, text) {
    setDir(p, text);
    if (reduceMotion) {
      p.innerHTML = linkify(text);
      scrollToBottom();
      return;
    }
    p.textContent = "";
    const caret = document.createElement("span");
    caret.className = "caret";
    const node = document.createTextNode("");
    p.append(node, caret);

    // Type by small chunks for a smooth but quick render.
    const chars = [...text];
    const step = Math.max(1, Math.round(chars.length / 180));
    for (let i = 0; i < chars.length; i += step) {
      node.textContent += chars.slice(i, i + step).join("");
      scrollToBottom();
      await new Promise((r) => setTimeout(r, 14));
    }
    p.innerHTML = linkify(text); // final render with links
    scrollToBottom();
  }

  function setBusy(state) {
    busy = state;
    input.disabled = state;
    sendBtn.disabled = state;
    chips.forEach((c) => (c.disabled = state));
    status.classList.toggle("is-busy", state);
    status.classList.remove("is-error");
    status.textContent = state ? t("typing") : t("online");
  }

  async function ask(question) {
    const q = question.trim();
    if (!q || busy) return;

    addMessage("user", q);
    input.value = "";
    setBusy(true);

    const { wrap, p } = addMessage("bot");
    showThinking(p);

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

    try {
      const res = await fetch(API_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question: q }),
        signal: controller.signal,
      });

      let data = {};
      try { data = await res.json(); } catch { /* non-JSON */ }

      if (!res.ok) {
        const detail = typeof data.detail === "string" ? data.detail : null;
        throw new Error(detail || t("noAnswer"));
      }

      await typeOut(p, data.answer || t("none"));
    } catch (err) {
      wrap.classList.add("msg-error");
      const msg =
        err.name === "AbortError"
          ? t("timeout")
          : err instanceof TypeError
          ? t("conn")
          : err.message;
      p.innerHTML = linkify(msg);
      status.classList.add("is-error");
    } finally {
      clearTimeout(timer);
      const hadError = status.classList.contains("is-error");
      setBusy(false);
      if (hadError) {
        status.classList.add("is-error");
        status.textContent = t("offline");
      }
      input.focus({ preventScroll: true });
    }
  }

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    ask(input.value);
  });

  chips.forEach((chip) => chip.addEventListener("click", () => ask(chip.textContent)));

  /* =========================================================
     Works (data/projects.json: add new entries there)
     ========================================================= */
  function escHtml(v) {
    return String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  }
  const safeUrl = (u) => (/^https?:\/\//.test(u) ? escHtml(u) : "#");
  const pick = (p, k) => escHtml(lang === "en" ? p[k + "_en"] : p[k + "_ar"]);
  const pad = (n, len = 2) => String(n).padStart(len, "0");
  let items = [];
  let showAll = false; // the journey starts with the three strongest projects; the rest sit one tap away
  const TOP = 3;
  const shown = () => (showAll ? items : items.slice(0, TOP));


  /* Illustrative, code-drawn interface sketches for the three lead projects (not screenshots). */
  const bar = '<div class="art-bar"><i></i><i></i><i></i></div>';
  const ART = {
    "document-rag": `<div class="art art-rag" aria-hidden="true">${bar}<div class="art-body">
      <div class="rag-doc"><b></b><s></s><s></s><s class="hl"></s><s></s><s></s><s></s></div>
      <div class="rag-chat"><p class="q"><span></span></p><div class="a"><u></u><u></u><u></u></div><em lang="en" dir="ltr">PDF · p. 12</em></div></div></div>`,
    baseera: `<div class="art art-bas" aria-hidden="true">${bar}<div class="art-body">
      <div class="bas-chart"><i style="--h:46%"></i><i style="--h:70%"></i><i style="--h:38%"></i><i style="--h:84%"></i><i style="--h:58%"></i></div>
      <div class="bas-card"><em lang="en" dir="ltr">Sales · Finance · Inventory</em><u></u><u></u><b lang="en" dir="ltr">Recommendation</b></div></div></div>`,
    retentionai: `<div class="art art-ret" aria-hidden="true">${bar}<div class="art-body">
      <div class="ret-rows"><p><i style="--w:22%"></i></p><p><i style="--w:38%"></i></p><p class="flag"><i style="--w:91%"></i></p><p><i style="--w:30%"></i></p></div>
      <div class="ret-badge" lang="en" dir="ltr">CNN-LSTM · 94.5%</div></div></div>`
  };
  const artNote = () => `<span class="art-note">${lang === "en" ? "Illustration" : "رسم توضيحي"}</span>`;

  /* ---------- Showcase: projects side by side, one at a time ----------
     A horizontal track with snap points: swipe, drag, scroll sideways or use the arrow keys. */
  const track = document.getElementById("track");
  const showcase = document.getElementById("showcase");
  let slide = 0;
  let slideIO = null;

  /* Eased glide: native smooth scrolling is short and abrupt, so a track is animated by hand
     (snap is switched off while gliding and the user can interrupt with a touch or wheel).
     Shared by the projects showcase and the certificates showcase. */
  const ease = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
  const glides = new WeakMap();
  function glideStop(tr) { const g = glides.get(tr); if (g?.raf) cancelAnimationFrame(g.raf); glides.delete(tr); tr.classList.remove("is-gliding"); }
  function glideTo(tr, el, smooth = true) {
    if (!el) return;
    glideStop(tr);
    ["pointerdown", "wheel", "touchstart"].forEach((ev) => tr.addEventListener(ev, () => glideStop(tr), { passive: true, once: true }));
    const tb = tr.getBoundingClientRect(), eb = el.getBoundingClientRect();
    const delta = root.dir === "rtl" ? eb.right - tb.right : eb.left - tb.left;
    const from = tr.scrollLeft, to = from + delta;
    if (!smooth || reduceMotion || Math.abs(delta) < 2) { tr.scrollLeft = to; return; }
    const dur = clamp(650 + Math.abs(delta) / 4, 750, 1500);
    const t0 = performance.now();
    const g = { raf: 0 };
    glides.set(tr, g);
    tr.classList.add("is-gliding");
    const step = (now) => {
      const k = Math.min(1, (now - t0) / dur);
      tr.scrollLeft = from + (to - from) * ease(k);
      if (k < 1) g.raf = requestAnimationFrame(step); else glideStop(tr);
    };
    g.raf = requestAnimationFrame(step);
  }
  const goTo = (i, smooth = true) => glideTo(track, track.children[clamp(i, 0, shown().length - 1)], smooth);
  function markSlide(i) {
    slide = i;
    [...track.children].forEach((s, k) => s.classList.toggle("is-current", k === i));
  }
  const slidesKeys = (tr, getIdx, count, go) => tr.addEventListener("keydown", (e) => {
    if (e.target !== tr) return;
    const rtl = root.dir === "rtl";
    const dir = { ArrowRight: rtl ? -1 : 1, ArrowLeft: rtl ? 1 : -1, Home: -Infinity, End: Infinity }[e.key];
    if (dir === undefined) return;
    e.preventDefault();
    go(Number.isFinite(dir) ? getIdx() + dir : dir < 0 ? 0 : count() - 1);
  });
  /* Mouse drag scrolls a track like a swipe does on touch screens. */
  function enableDrag(tr) {
    let down = null, moved = false;
    tr.addEventListener("pointerdown", (e) => { if (e.pointerType !== "mouse" || e.button !== 0) return; down = { x: e.clientX, left: tr.scrollLeft }; moved = false; });
    window.addEventListener("pointermove", (e) => {
      if (!down) return;
      const dx = e.clientX - down.x;
      if (!moved && Math.abs(dx) > 6) { moved = true; tr.classList.add("is-dragging"); glideStop(tr); }
      if (moved) tr.scrollLeft = down.left - dx;
    });
    window.addEventListener("pointerup", () => {
      if (!down) return;
      down = null;
      tr.classList.remove("is-dragging");
    });
    tr.addEventListener("click", (e) => { if (moved) { e.preventDefault(); e.stopPropagation(); moved = false; } }, true);
  }

  function renderShowcase() {
    track.setAttribute("aria-label", lang === "en" ? "Projects" : "المشاريع");
    showcase.setAttribute("aria-label", lang === "en" ? "Projects" : "المشاريع");
    const list = shown();
    track.innerHTML = list.map((p, i) => {
      let side = "";
      if (p.metric) {
        side = `<div class="slide-metric"><strong lang="en" dir="ltr">${escHtml(p.metric)}</strong><span>${pick(p, "metric")}</span></div>`;
      } else {
        side = `<p class="slide-solution">${pick(p, "solution")}</p>`;
      }
      return `<li class="slide" aria-roledescription="slide" aria-label="${pad(i + 1)} / ${pad(list.length)}">
        <div class="slide-text">
          <p class="slide-n" lang="en" dir="ltr">${pad(i + 1)} / ${pad(list.length)}</p>
          <h3 class="slide-title" lang="en" dir="ltr">${escHtml(p.title)}</h3>
          <p class="slide-kind">${pick(p, "kind")}</p>
          <p class="slide-problem">${pick(p, "problem")}</p>
          <ul class="tags" lang="en" dir="ltr">${(p.tags || []).map((x) => `<li>${escHtml(x)}</li>`).join("")}</ul>
          <a class="pill pill-ink slide-cta" href="#work/${escHtml(p.id)}" aria-label="${t("open")}: ${escHtml(p.title)}"><span data-roll>${t("view")}</span><span class="pill-dot" aria-hidden="true">→</span></a>
        </div>
        <div class="slide-side">${ART[p.id] ? ART[p.id] + artNote() : ""}${side}</div>
      </li>`;
    }).join("");

    slideIO?.disconnect();
    slideIO = new IntersectionObserver((entries) => {
      entries.forEach((e) => { if (e.isIntersecting) markSlide([...track.children].indexOf(e.target)); });
    }, { root: track, threshold: 0.6 });
    [...track.children].forEach((s) => slideIO.observe(s));
    slide = clamp(slide, 0, list.length - 1);
    markSlide(slide);
    const allBtn = document.getElementById("all-toggle");
    if (allBtn) {
      allBtn.hidden = items.length <= TOP;
      allBtn.querySelector("span").textContent = showAll ? (lang === "en" ? "Show top 3 only" : "عرض الأهم فقط") : (lang === "en" ? `All ${items.length} projects` : `كل المشاريع (${items.length})`);
    }
    document.dispatchEvent(new Event("showcase-updated"));
    goTo(slide, false);
    labelCerts();
    buildRolls();
  }

  slidesKeys(track, () => slide, () => shown().length, goTo);
  document.getElementById("all-toggle")?.addEventListener("click", () => { showAll = !showAll; slide = 0; renderShowcase(); goTo(0, false); });
  enableDrag(track);

  /* ---------- Certificates showcase: same behaviour as the projects, one issuer per slide ---------- */
  const certTrack = document.getElementById("cert-track");
  function labelCerts() {
    if (!certTrack) return;
    document.getElementById("cert-showcase").setAttribute("aria-label", lang === "en" ? "Certificates" : "الشهادات");
  }
  if (certTrack) {
    const slides = [...certTrack.children];
    let certIdx = 0;
    const goCert = (i, smooth = true) => glideTo(certTrack, slides[clamp(i, 0, slides.length - 1)], smooth);
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => {
        if (!e.isIntersecting) return;
        certIdx = slides.indexOf(e.target);
        slides.forEach((s, k) => s.classList.toggle("is-current", k === certIdx));
      });
    }, { root: certTrack, threshold: 0.6 });
    slides.forEach((s) => io.observe(s));
    slides[0]?.classList.add("is-current");
    slides.forEach((s) => {
      const name = s.querySelector(".slide-title")?.textContent.trim() || "Certificate";
      s.querySelectorAll("img").forEach((im, k) => { if (!im.alt) im.alt = `${name} certificate ${k + 1}`; });
    });
    slidesKeys(certTrack, () => certIdx, () => slides.length, goCert);
    enableDrag(certTrack);
  }

  /* ---------- Project page (#work/<id>) ---------- */
  const page = document.getElementById("work-page");
  const body = document.getElementById("work-body");
  let openedHere = false;

  function figure(n, label, text, inner, extra = "") {
    return `<figure class="reveal reveal-lg ${extra}">${inner}
      <figcaption class="meta"><span>${pad(n)} / ${label}</span><span class="muted">· ${text}</span></figcaption></figure>`;
  }

  function renderWork(id) {
    const i = items.findIndex((p) => p.id === id);
    if (i < 0) return false;
    const p = items[i];
    const next = items[(i + 1) % items.length];
    let n = 0;
    const metric = p.metric
      ? `<div><dt class="meta muted">${pick(p, "metric")}</dt><dd class="num" lang="en" dir="ltr">${escHtml(p.metric)}</dd></div>` : "";
    const linksHtml = (p.links || []).length
      ? (p.links || []).map((l) => `<a class="pill" href="${safeUrl(l.url)}" target="_blank" rel="noopener">${escHtml((lang === "en" ? l.label_en : l.label_ar) || t("link"))} <span aria-hidden="true">↗</span></a>`).join("")
      : `<p class="meta muted">${t("priv")}</p>`;

    body.innerHTML = `<div class="work-grid">
        <header class="work-info">
          <p class="meta muted" lang="en" dir="ltr">${pad(i + 1)} / ${pad(items.length)}</p>
          <h1 class="display work-title" id="work-title" lang="en" dir="ltr">${escHtml(p.title)}</h1>
          <p class="work-summary">${pick(p, "problem")}</p>
          <dl class="work-meta">
            <div><dt class="meta muted">${t("discipline")}</dt><dd>${pick(p, "kind")}</dd></div>
            <div><dt class="meta muted">${t("stack")}</dt><dd lang="en" dir="ltr">${(p.tags || []).map(escHtml).join(", ")}</dd></div>
            ${metric}
          </dl>
          <p class="work-overview">${pick(p, "solution")}</p>
          <div class="work-links">${linksHtml}</div>
        </header>
        <div class="work-media">
          ${p.image ? figure(++n, t("ui"), t("screen"), `<img src="${escHtml(p.image)}" alt="${escHtml(p.title)}" />`) : ""}
          ${p.flow ? figure(++n, t("arch"), t("flow"), `<ol class="work-flow">${p.flow.map((f, k) => `<li><span class="meta muted">${pad(k + 1)}</span><p>${escHtml(f)}</p></li>`).join("")}</ol>`) : ""}
        </div>
      </div>
      <section class="next-work">
        <p class="meta muted">${t("next")}</p>
        <a class="next-link" href="#work/${escHtml(next.id)}" aria-label="${t("next")}: ${escHtml(next.title)}">
          <div>
            <p class="meta muted">${pick(next, "kind")}</p>
            <p class="display next-title"><span lang="en" dir="ltr">${escHtml(next.title)}</span><span class="arrow" aria-hidden="true">→</span></p>
          </div>
        </a>
      </section>`;
    page.setAttribute("aria-labelledby", "work-title");
    return true;
  }

  function openWork(id) {
    if (!renderWork(id)) return closeWork();
    page.hidden = false;
    page.scrollTop = 0;
    root.style.overflow = "hidden";
    observeReveals(page);
    body.focus({ preventScroll: true });
  }
  function closeWork() {
    if (page.hidden) return;
    page.hidden = true;
    root.style.overflow = "";
    const row = items.findIndex((p) => location.hash === "#work/" + p.id);
    track.querySelectorAll(".slide-cta")[Math.max(row, 0)]?.focus({ preventScroll: true });
  }
  const route = () => {
    const m = location.hash.match(/^#work\/(.+)$/);
    if (m) openWork(decodeURIComponent(m[1])); else closeWork();
  };
  window.addEventListener("hashchange", route);
  document.addEventListener("click", (e) => { if (e.target.closest('a[href^="#work/"]')) openedHere = true; });
  document.getElementById("work-back").addEventListener("click", (e) => {
    e.preventDefault();
    if (openedHere) { openedHere = false; history.back(); return; }
    history.replaceState(null, "", location.pathname + location.search);
    closeWork();
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !page.hidden) document.getElementById("work-back").click();
  });

  /* ---------- Load + render ---------- */
  function renderWorks() {
    if (!items.length) return;
    document.getElementById("works-count").textContent = `[${items.length}]`;
    renderShowcase();
    if (!page.hidden) route();
  }

  (async () => {
    try {
      const res = await fetch("data/projects.json", { cache: "no-cache" });
      if (!res.ok) return;
      items = (await res.json()).map((p) => ({ ...p, image: null })); // no project screenshots
      renderWorks();
      route();
    } catch { /* keep the section empty */ }
  })();

  /* ---------------- Count-up numbers ---------------- */
  const fmt = (el, v) => `${v.toFixed(Number(el.dataset.decimals || 0))}${el.dataset.suffix || ""}`;
  function countUp(el) {
    const target = parseFloat(el.dataset.count);
    if (reduceMotion || !isFinite(target)) return;
    const start = performance.now();
    const tick = (now) => {
      const k = Math.min(1, (now - start) / 1400);
      el.textContent = fmt(el, target * (1 - Math.pow(1 - k, 3)));
      if (k < 1) requestAnimationFrame(tick);
    };
    el.textContent = fmt(el, 0);
    requestAnimationFrame(tick);
  }
  if (!reduceMotion) {
    const co = new IntersectionObserver((entries, obs) => entries.forEach((e) => {
      if (e.isIntersecting) { countUp(e.target); obs.unobserve(e.target); }
    }), { threshold: 0.6 });
    document.querySelectorAll("[data-count]").forEach((el) => co.observe(el));
  }


  /* ---------------- Carousel arrows + position ---------------- */
  document.querySelectorAll(".drag-hint").forEach((hint) => {
    const tr = hint.parentElement.querySelector(".track");
    if (!tr) return;
    const n = hint.querySelector(".hint-n");
    const slidesOf = () => [...tr.children];
    const cur = () => { const s = slidesOf(); const i = s.findIndex((x) => x.classList.contains("is-current")); return i < 0 ? 0 : i; };
    const show = () => { n.textContent = `${String(cur() + 1).padStart(2, "0")} / ${String(slidesOf().length).padStart(2, "0")}`; };
    hint.querySelector(".arrow-prev").addEventListener("click", () => { const s = slidesOf(); glideTo(tr, s[clamp(cur() - 1, 0, s.length - 1)], true); });
    hint.querySelector(".arrow-next").addEventListener("click", () => { const s = slidesOf(); glideTo(tr, s[clamp(cur() + 1, 0, s.length - 1)], true); });
    new MutationObserver(show).observe(tr, { subtree: true, attributes: true, attributeFilter: ["class"], childList: true });
    show();
  });


  /* ---------------- Floating chat ---------------- */
  const chatFab = document.getElementById("chat-fab"), chatPanel = document.getElementById("chat-panel");
  if (chatFab && chatPanel) document.body.append(chatFab, chatPanel); // top level, so no section stacking context can paint over it
  const setChat = (open) => { chatPanel?.classList.toggle("is-open", open); chatFab?.setAttribute("aria-expanded", String(open)); if (open) document.getElementById("chat-input")?.focus({ preventScroll: true }); };
  chatFab?.addEventListener("click", () => setChat(!chatPanel.classList.contains("is-open")));
  document.querySelectorAll('a[href="#ask"]').forEach((a) => a.addEventListener("click", (e) => { e.preventDefault(); setChat(true); }));
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && chatPanel?.classList.contains("is-open")) { setChat(false); chatFab?.focus(); } });


  /* ---------------- Pages: one section group on screen at a time ----------------
     Menu links switch pages instead of scrolling a long document. A page taller than the
     screen still scrolls inside itself; everything else is hidden until asked for. */
  const PAGE_IDS = { home: ["top", "intro"], works: ["projects", "*projects"], experience: ["experience"], credentials: ["achievements"], ventures: ["entrepreneurship", "timeline"], contact: ["contact"] };
  const pageOf = {};
  Object.entries(PAGE_IDS).forEach(([name, ids]) => ids.forEach((id) => {
    const el = id.startsWith("*") ? document.getElementById(id.slice(1))?.nextElementSibling : document.getElementById(id);
    if (el) { el.dataset.page = name; pageOf[name] = true; }
  }));
  let currentPage = null;
  const pageForHash = (hash) => {
    if (!hash || hash === "#" || hash === "#top") return "home";
    let target = null;
    try { target = document.querySelector(hash); } catch (_) { return null; }
    return target?.closest("[data-page]")?.dataset.page || null;
  };
  function showPage(name, hash) {
    const first = currentPage === null;
    document.body.classList.add("paged");
    document.body.dataset.page = name;
    document.body.classList.toggle("off-home", name !== "home");
    document.querySelectorAll("[data-page]").forEach((el) => {
      const on = el.dataset.page === name;
      el.classList.remove("is-page");
      if (on) { void el.offsetWidth; el.classList.add("is-page"); }
    });
    if (name !== "home") root.classList.remove("flying");
    window.scrollTo({ top: 0, behavior: "instant" });
    const target = hash && hash !== "#top" ? document.querySelector(hash) : null;
    if (target && target.dataset.page !== name) target.scrollIntoView({ behavior: "instant" });
    links.forEach((a) => { const p = pageForHash(a.getAttribute("href")); a.classList.toggle("is-active", p === name && p !== "home"); });
    if (name === "home" || first) window.dispatchEvent(new Event("resize"));
    currentPage = name;
  }
  function pageRoute() {
    const h = location.hash;
    if (h.startsWith("#work/")) return;
    showPage(pageForHash(h) || "home", h);
  }
  document.addEventListener("click", (e) => {
    const a = e.target.closest('a[href^="#"]');
    if (!a || e.defaultPrevented) return;
    const h = a.getAttribute("href");
    if (h === "#ask" || h.startsWith("#work/") || h === "#") return;
    const name = pageForHash(h);
    if (!name) return;
    e.preventDefault();
    history.pushState(null, "", h);
    showPage(name, h);
  });
  window.addEventListener("popstate", pageRoute);
  window.addEventListener("hashchange", pageRoute);
  pageRoute();

  if (lang === "en") applyLang("en");
  else { buildRolls(); if (langBtn) setRoll(langBtn, "EN");  }
})();

/* ---------- Drifting sand: wind to the side, gusting on scroll, blown away by the cursor ---------- */
(() => {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const cv = document.createElement("canvas");
  cv.className = "dust";
  cv.setAttribute("aria-hidden", "true");
  document.body.appendChild(cv);
  const ctx = cv.getContext("2d");
  let W = 0, H = 0, dpr = 1;
  const size = () => { dpr = Math.min(window.devicePixelRatio || 1, 1.5); W = cv.width = innerWidth * dpr; H = cv.height = innerHeight * dpr; };
  size();
  window.addEventListener("resize", size);

  const wind = document.documentElement.dir === "rtl" ? -1 : 1; // drift with the reading direction
  const P = Array.from({ length: innerWidth < 700 ? 40 : 80 }, () => ({
    x: Math.random(), y: Math.random(), z: 0.3 + Math.random() * 0.9, s: 0.6 + Math.random() * 1.6,
    a: 0.12 + Math.random() * 0.35, ph: Math.random() * 6.28, vx: 0, vy: 0,
  }));
  const mouse = { x: -999, y: -999, moved: 0 };
  window.addEventListener("pointermove", (e) => {
    mouse.moved = Math.hypot(e.clientX - mouse.x, e.clientY - mouse.y);
    mouse.x = e.clientX; mouse.y = e.clientY;
  }, { passive: true });

  let lastY = scrollY, t0 = performance.now();
  const frame = (t) => {
    const dt = Math.min(50, t - t0) / 16.7; t0 = t; mouse.moved *= 0.9;
    const dy = (scrollY - lastY) / innerHeight; lastY = scrollY;
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = "#ffffff";
    for (const p of P) {
      p.x += wind * (0.0008 * p.z + Math.abs(dy) * 0.05) * dt;
      p.y += Math.sin(t / 1600 + p.ph) * 0.0003 * dt - dy * 0.35 * p.z;
      const ddx = p.x * innerWidth - mouse.x, ddy = p.y * innerHeight - mouse.y, d2 = ddx * ddx + ddy * ddy;
      if (d2 < 22500) { // within ~150px of the cursor
        const d = Math.sqrt(d2) + 1, f = (1 - d / 150) * Math.min(1, 0.25 + mouse.moved / 40) * 0.0045;
        p.vx += (ddx / d) * f; p.vy += (ddy / d) * f;
      }
      p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.96; p.vy *= 0.96;
      if (p.x > 1.02) p.x = -0.02; else if (p.x < -0.02) p.x = 1.02;
      if (p.y > 1.02) p.y = -0.02; else if (p.y < -0.02) p.y = 1.02;
      ctx.globalAlpha = p.a;
      ctx.fillRect(p.x * W, p.y * H, p.s * dpr * p.z * 1.4, p.s * dpr * p.z * 0.9);
    }
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
})();
