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
    if (toggle) toggle.setAttribute("aria-label", nav.classList.contains("is-open") ? t("close") : t("menu"));
    document.querySelectorAll(".msg-user .msg-who").forEach((el) => (el.textContent = t("you")));
    if (!busy) status.textContent = status.classList.contains("is-error") ? t("offline") : t("online");
    document.title = l === "en" ? "Sara Alharbi — AI Engineer" : arTitle;
    syncThemeBtn();
    store.set("sa-lang", l);
    fitWords();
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

  /* ---------------- Footer year ---------------- */
  const yearEl = document.getElementById("year");
  if (yearEl) yearEl.textContent = new Date().getFullYear();

  /* ---------------- Header & mobile nav ---------------- */
  const toggle = document.getElementById("menu-toggle"); // shown on small screens only
  const isMobileNav = () => window.matchMedia("(max-width: 900px)").matches;
  const nav = document.getElementById("site-nav");

  /* ---------------- Hero: one thing moves ----------------
     The name rises from behind the dune on load (CSS) and sinks back as the visitor scrolls. */
  const heroEl = document.getElementById("top");
  const word = document.getElementById("hero-word");
  const syncHero = () => {
    const vh = window.innerHeight;
    if (!reduceMotion && window.scrollY <= heroEl.offsetHeight) word.style.setProperty("--sink", `${Math.round(window.scrollY * 0.55)}px`);
    let top = false, bottom = false; // is a dark photograph behind the header / the assistant button?
    [heroEl, ...document.querySelectorAll("main .band, .site-end")].forEach((el) => {
      const r = el.getBoundingClientRect();
      if (r.top < 48 && r.bottom > 48 && !el.classList.contains("light")) top = true;
      if (r.top < vh - 50 && r.bottom > vh - 50) bottom = true;
      if (!reduceMotion && el.classList.contains("band") && r.bottom > 0 && r.top < vh) liftWord(el, r, vh);
    });
    document.querySelectorAll(".site-end .band").forEach((el) => { const r = el.getBoundingClientRect(); if (!reduceMotion && r.top < vh && r.bottom > 0) liftWord(el, r, vh); });
    root.classList.toggle("on-hero", top);
    root.classList.toggle("fab-dark", bottom && document.getElementById("work-page").hidden);
  };
  // Each section's word rises from behind its dune as the photograph arrives, and sinks back as it leaves.
  function liftWord(el, r, vh) {
    const arrive = clamp(r.top / (vh * 0.8)), leave = clamp(-r.top / r.height);
    el.querySelector(".band-word").style.setProperty("--sink", `${Math.round((arrive * 0.28 + leave * 0.45) * r.height)}px`);
  }
  window.addEventListener("scroll", syncHero, { passive: true });

  /* One word, as large as its frame allows. Long titles wrap on small screens instead of shrinking. */
  const ruler = document.createElement("canvas").getContext("2d");
  function fitWords() {
    ruler.font = '600 100px "Alexandria", "IBM Plex Sans Arabic", sans-serif';
    const em = (s) => (ruler.measureText(s).width / 100) * (lang === "en" ? 0.95 : 1);
    document.querySelectorAll(".band-word").forEach((el) => {
      const w = root.clientWidth, h = el.closest(".band").offsetHeight, text = el.textContent.trim();
      let size = Math.min((w * (w <= 900 ? 0.92 : Number(el.closest(".band").dataset.fit || 0.86))) / em(text), h * 0.44);
      const by = parseFloat(getComputedStyle(el.closest(".band")).getPropertyValue("--by"));
      if (w > 900) size = Math.min(size, (h - 96 - by * el.closest(".band-stage").offsetHeight) / 0.95); // stay clear of the header
      const wrap = size < 52 && /\s/.test(text);
      if (wrap) size = Math.min((w * 0.86) / Math.max(...text.split(/\s+/).map(em)), w * 0.145);
      el.style.fontSize = `${size.toFixed(1)}px`;
      el.style.whiteSpace = wrap ? "normal" : "";
      el.style.lineHeight = wrap ? "1.2" : "";
    });
  }
  window.addEventListener("resize", () => { fitWords(); syncHero(); });
  document.fonts?.load('600 100px "Alexandria"', "سارةSara").then(fitWords);
  fitWords();
  syncHero();

  const setMenu = (open) => {
    nav.classList.toggle("is-open", open);
    toggle.setAttribute("aria-expanded", String(open));
    toggle.setAttribute("aria-label", open ? t("close") : t("menu"));
    root.style.overflow = open ? "hidden" : "";
  };
  toggle?.addEventListener("click", () => setMenu(!nav.classList.contains("is-open")));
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
  document.querySelectorAll(".profile").forEach((s) => spy.observe(s)); // no nav link: clears the highlight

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

  /* ---------- Hero hotspots: three projects pinned to the photograph, one card ---------- */
  const spots = [...document.querySelectorAll(".spot")];
  const spotCard = document.getElementById("spot-card");
  const spotPath = document.querySelector("#spot-line path");
  const isWide = () => window.matchMedia("(min-width: 901px)").matches;
  let spotOn = isWide() ? "baseera" : null;
  function drawSpotLine() {
    const btn = spots.find((s) => s.dataset.id === spotOn);
    if (!btn || spotCard.hidden) return spotPath.setAttribute("d", "");
    const o = spotCard.parentElement.getBoundingClientRect(), a = btn.querySelector("i").getBoundingClientRect(), b = spotCard.getBoundingClientRect();
    const ax = a.left + a.width / 2 - o.left, ay = a.top + a.height / 2 - o.top;
    // Level with the card: one straight line to its side. Above it: a soft elbow down to its top.
    if (a.bottom > b.top - 8) return spotPath.setAttribute("d", a.left > b.right ? `M${ax - 16} ${ay}H${b.right - o.left}` : a.right < b.left ? `M${ax + 16} ${ay}H${b.left - o.left}` : "");
    const bx = clamp(ax, b.left + 40, b.right - 40) - o.left, by = b.top - o.top;
    const r = Math.min(18, Math.abs(bx - ax) / 2), s = Math.sign(bx - ax);
    const y = ay + 16, mid = (y + by) / 2;
    spotPath.setAttribute("d", r < 2 ? `M${ax} ${y}V${by}`
      : `M${ax} ${y}V${mid - r}Q${ax} ${mid} ${ax + s * r} ${mid}H${bx - s * r}Q${bx} ${mid} ${bx} ${mid + r}V${by}`);
  }
  function renderSpot() {
    const p = items.find((x) => x.id === spotOn);
    spots.forEach((s) => s.setAttribute("aria-expanded", String(s.dataset.id === spotOn)));
    spotCard.hidden = !p;
    if (p) {
      spotCard.href = `#work/${p.id}`;
      spotCard.innerHTML = `<p><strong lang="en" dir="ltr">${escHtml(p.title)}</strong><small>${pick(p, "kind")}</small></p><span>${t("view")}</span><span class="pill-dot" aria-hidden="true">→</span>`;
    }
    drawSpotLine();
  }
  spots.forEach((s) => s.addEventListener("click", () => { spotOn = spotOn === s.dataset.id ? null : s.dataset.id; renderSpot(); }));
  window.addEventListener("resize", drawSpotLine);
  document.fonts?.ready.then(drawSpotLine);

  function renderShowcase() {
    renderSpot();
    track.setAttribute("aria-label", lang === "en" ? "Projects" : "المشاريع");
    showcase.setAttribute("aria-label", lang === "en" ? "Projects" : "المشاريع");
    const list = shown();
    track.innerHTML = list.map((p, i) => {
      let side = "";
      if (p.image) {
        side = `<a class="slide-shot" href="#work/${escHtml(p.id)}" tabindex="-1" aria-hidden="true"><img src="${escHtml(p.image)}" alt="" loading="lazy" decoding="async" /></a>`;
      } else if (p.flow) {
        side = `<ol class="work-flow">${p.flow.map((f, k) => `<li><span class="meta muted">${pad(k + 1)}</span><p dir="auto">${escHtml(f)}</p></li>`).join("")}</ol>`;
      } else if (p.metric) {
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
        <div class="slide-side${p.image ? " has-shot" : ""}">${side}</div>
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
    return `<figure class="${extra}">${inner}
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

    document.getElementById("work-band").innerHTML = `<header class="band band-page" style="--by:.50;--fx:.5;--r:.52">
        <div class="band-stage">
          <img class="band-img" src="img/hero/wide-sky.webp" alt="" />
          <h1 class="band-name" id="work-title" lang="en" dir="ltr"><span class="band-word">${escHtml(p.title)}</span></h1>
          <img class="band-img" src="img/hero/wide-front.webp" alt="" />
        </div>
        <div class="band-shade" aria-hidden="true"></div>
        <div class="band-front"><div class="band-copy">
          <p class="meta" lang="en" dir="ltr">${pad(i + 1)} / ${pad(items.length)}</p>
          <p class="band-lead">${pick(p, "problem")}</p>
        </div></div>
      </header>`;
    body.innerHTML = `<div class="work-grid">
        <header class="work-info">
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
          ${(p.showImages && p.gallery ? p.gallery : []).map((g) => figure(++n, t("ui"), escHtml(lang === "en" ? g.en : g.ar), `<img src="${escHtml(g.src)}" alt="${escHtml(p.title + " · " + (lang === "en" ? g.en : g.ar))}" loading="lazy" decoding="async" />`)).join("")}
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
    fitWords();
    syncHero();
    page.scrollTop = 0;
    root.style.overflow = "hidden";
    body.focus({ preventScroll: true });
  }
  function closeWork() {
    if (page.hidden) return;
    page.hidden = true;
    syncHero();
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
    renderShowcase();
    if (!page.hidden) route();
  }

  (async () => {
    try {
      const res = await fetch("data/projects.json", { cache: "no-cache" });
      if (!res.ok) return;
      items = (await res.json()).map((p) => (p.showImages ? p : { ...p, image: null })); // screenshots only where opted in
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


  /* ---------------- Certificate viewer ---------------- */
  const certDialog = document.getElementById("cert-dialog");
  const certImg = document.getElementById("cert-dialog-img");
  document.addEventListener("click", (e) => {
    const b = e.target.closest(".cert-view");
    if (!b || !certDialog?.showModal) return;
    certImg.src = b.dataset.cert;
    certImg.alt = b.dataset.title;
    document.getElementById("cert-dialog-title").textContent = b.dataset.title;
    certDialog.showModal();
    root.style.overflow = "hidden";
  });
  certDialog?.addEventListener("click", (e) => { if (e.target === certDialog || e.target.closest(".cert-close")) certDialog.close(); });
  certDialog?.addEventListener("close", () => { root.style.overflow = ""; });

  /* A carousel is only as tall as the slide on screen, so short slides leave no blank space. */
  document.querySelectorAll(".track").forEach((tr) => {
    const fit = () => {
      const s = tr.querySelector(":scope > .is-current");
      if (s && s.offsetHeight) tr.style.height = `${s.offsetHeight}px`;
    };
    const ro = new ResizeObserver(fit);
    const watch = () => { ro.disconnect(); [...tr.children].forEach((s) => ro.observe(s)); fit(); };
    new MutationObserver(fit).observe(tr, { subtree: true, attributes: true, attributeFilter: ["class"] });
    new MutationObserver(watch).observe(tr, { childList: true });
    watch();
  });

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
  const setChat = (open) => { chatPanel?.classList.toggle("is-open", open); chatFab?.setAttribute("aria-expanded", String(open)); if (open) document.getElementById("chat-input")?.focus({ preventScroll: true }); };
  chatFab?.addEventListener("click", () => setChat(!chatPanel.classList.contains("is-open")));
  document.querySelectorAll('a[href="#ask"]').forEach((a) => a.addEventListener("click", (e) => { e.preventDefault(); setChat(true); }));
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && chatPanel?.classList.contains("is-open")) { setChat(false); chatFab?.focus(); } });

  if (lang === "en") applyLang("en");
  else { buildRolls(); if (langBtn) setRoll(langBtn, "EN");  }
})();
