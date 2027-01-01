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
    ar: { menu: "القائمة", close: "إغلاق", you: "أنت", bot: "المساعد", typing: "يكتب…", online: "متصل", offline: "تعذّر الرد",
      none: "رجع المساعد بدون إجابة. أعد صياغة السؤال وأرسله مرة أخرى.",
      empty: "اكتب سؤالك أولاً، ثم اضغط إرسال.",
      noNet: "جهازك غير متصل بالإنترنت. أعد الاتصال ثم أرسل السؤال مرة أخرى.",
      timeout: "تأخر المساعد في الرد فأوقفنا الطلب. سؤالك ما زال في الخانة، أرسله مرة أخرى.",
      many: "وصلت أسئلة كثيرة في وقت قصير. انتظر دقيقة ثم أرسل السؤال مرة أخرى.",
      badQ: "لم يقبل المساعد هذا السؤال. اكتبه في أقل من 600 حرف ثم أرسله.",
      conn: "خدمة المساعد متوقفة الآن، والعطل من الموقع وليس منك. جرّب بعد قليل أو راسل سارة: Saraalharbi0031@gmail.com",
      noWorks: "لم تُحمَّل قائمة المشاريع. تأكد من اتصالك بالإنترنت ثم أعد المحاولة.", retry: "أعد المحاولة",
      noCert: "لم تُحمَّل صورة الشهادة. تأكد من اتصالك بالإنترنت ثم افتحها مرة أخرى.",
      thinking: "جارٍ الكتابة", link: "رابط", sw: "التبديل إلى الإنجليزية",
      open: "افتح المشروع", show: "اعرض المشروع", view: "عرض المشروع", discipline: "المجال", stack: "التقنيات",
      cover: "الغلاف", poster: "ملصق المشروع", ui: "الواجهة", screen: "الشاشة الرئيسية", arch: "المعمارية", flow: "تدفق البيانات",
      next: "المشروع التالي", prev: "المشروع السابق", index: "الفهرس", indexTitle: "فهرس المشاريع", priv: "المستودع غير منشور", home: "سارة الحربي، الصفحة الرئيسية" },
    en: { menu: "Menu", close: "Close", you: "You", bot: "Assistant", typing: "Typing…", online: "Online", offline: "No reply",
      none: "The assistant came back without an answer. Rephrase the question and send it again.",
      empty: "Type your question first, then press Send.",
      noNet: "Your device is offline. Reconnect, then send the question again.",
      timeout: "The assistant took too long, so we stopped. Your question is still in the box: send it again.",
      many: "Too many questions arrived in a short time. Wait a minute, then send it again.",
      badQ: "The assistant didn't accept this question. Keep it under 600 characters and send it again.",
      conn: "The assistant is down right now. The fault is on our side, not yours. Try again soon or write to Sara: Saraalharbi0031@gmail.com",
      noWorks: "The project list didn't load. Check your connection, then try again.", retry: "Try again",
      noCert: "The certificate image didn't load. Check your connection, then open it again.",
      thinking: "Typing", link: "Link", sw: "Switch to Arabic",
      open: "Open project", show: "Show project", view: "View project", discipline: "Discipline", stack: "Stack",
      cover: "Cover", poster: "Project poster", ui: "Interface", screen: "Main screen", arch: "Architecture", flow: "Data flow",
      next: "Next project", prev: "Previous project", index: "Index", indexTitle: "Project index", priv: "Private repository", home: "Sara Alharbi, home" },
  };
  let lang = store.get("sa-lang") === "en" ? "en" : "ar";
  const t = (k) => STR[lang][k];
  const langBtn = document.getElementById("lang-toggle");

  // Remember the Arabic originals once, so we can switch back and forth.
  document.querySelectorAll("[data-en]").forEach((el) => { el.dataset.ar = el.innerHTML; });
  document.querySelectorAll("[data-en-ph]").forEach((el) => { el.dataset.arPh = el.getAttribute("placeholder") || ""; });
  const arTitle = document.title;
  let openWorkTitle = ""; // the tab names the project while its page is open
  const syncTitle = () => {
    const site = lang === "en" ? "Sara Alharbi | AI Engineer" : arTitle;
    document.title = openWorkTitle ? `${openWorkTitle} | ${lang === "en" ? "Sara Alharbi" : "سارة الحربي"}` : site;
  };

  /* ---------------- Label roll ----------------
     The label is stacked twice and slides up on hover as one piece. The visible copy is hidden from screen readers. */
  function setRoll(el, text) {
    el.setAttribute("aria-label", text);
    const label = escHtml(text);
    el.innerHTML = `<span class="roll" aria-hidden="true"><span class="roll-char"><span class="roll-stack"><span>${label}</span><span>${label}</span></span></span></span>`;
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
    syncTitle();
    syncThemeBtn();
    store.set("sa-lang", l);
    fitWords();
    renderWorks();
  }
  langBtn?.addEventListener("click", () => {
    // Text lengths differ between languages: keep the block being read where it is on screen.
    const here = [...document.querySelectorAll(".hero, main .band, main section > *, .site-end")].filter((el) => { const r = el.getBoundingClientRect(); return r.top <= 100 && r.bottom > 100; }).at(-1);
    const was = here?.getBoundingClientRect().top;
    applyLang(lang === "en" ? "ar" : "en");
    if (here?.isConnected) window.scrollBy({ top: here.getBoundingClientRect().top - was, behavior: "instant" });
  });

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

  /* ---------------- Photographs: header colours ---------------- */
  const heroEl = document.getElementById("top");
  const shots = [heroEl, ...document.querySelectorAll("main .band, .site-end")];
  let shotState = "";
  const syncHeader = () => {
    const vh = window.innerHeight;
    let top = false, bottom = false; // is a dark photograph behind the header / the assistant button?
    for (const el of shots) {
      const r = el.getBoundingClientRect();
      if (r.top < 48 && r.bottom > 48 && !el.classList.contains("light")) top = true;
      if (r.top < vh - 50 && r.bottom > vh - 50) bottom = true;
    }
    bottom = bottom && document.getElementById("work-page").hidden;
    if (shotState === `${top}${bottom}`) return;
    shotState = `${top}${bottom}`;
    root.classList.toggle("on-hero", top);
    root.classList.toggle("fab-dark", bottom);
  };
  let ticking = false;
  window.addEventListener("scroll", () => {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => { ticking = false; syncHeader(); });
  }, { passive: true });

  /* ---------------- Names behind the dunes ----------------
     RIDGES holds the skyline of each cut-out: 61 heights, left to right, in thousandths of the frame.
     Every name is placed as low as it can sit while the sand only grazes its foot, so it always reads. */
  const RIDGES = {
    "works": [883,883,883,883,884,883,884,885,884,878,870,861,845,828,817,805,794,782,769,757,745,734,722,711,700,689,677,667,656,644,632,621,609,597,584,572,559,546,533,524,510,506,510,517,527,536,546,556,566,578,588,599,608,617,625,633,641,649,656,663,670],
    "experience": [609,611,608,601,595,592,590,588,585,582,579,576,573,570,568,565,562,559,557,555,553,551,550,549,545,542,549,555,561,568,575,585,595,602,610,618,625,626,616,619,629,638,646,650,651,651,648,644,641,632,621,619,620,621,622,627,638,642,642,647,654],
    "achievements": [630,640,638,632,627,611,599,589,581,577,577,577,583,591,595,599,602,604,600,594,590,587,586,583,580,578,571,564,557,549,541,535,529,529,530,530,529,531,532,528,524,517,515,521,528,535,540,544,544,542,541,541,540,538,533,537,543,552,560,568,574],
    "ventures": [253,248,242,236,234,236,239,246,258,271,284,298,314,329,342,355,367,379,393,406,419,433,446,459,473,487,502,517,531,545,560,573,584,594,604,612,620,629,639,648,659,668,679,693,706,720,733,746,758,769,779,787,795,803,812,822,833,843,853,863,873],
    "community": [896,893,889,886,882,876,866,855,847,842,837,830,824,819,817,814,811,809,806,801,795,790,783,778,771,763,756,749,740,733,724,714,706,699,693,684,673,668,662,651,636,621,606,591,573,557,551,546,538,528,518,509,501,493,486,481,476,472,469,466,463],
    "contact": [744,737,725,720,713,704,699,693,689,682,677,675,675,672,669,668,666,664,662,659,658,654,640,630,620,608,597,585,575,565,556,549,541,539,547,552,558,566,582,591,601,612,619,627,633,642,648,655,669,676,684,693,703,712,720,729,736,745,753,761,768],
    "hero-wide": [447,457,467,469,471,475,482,487,490,498,507,519,526,526,525,524,522,520,517,515,513,512,512,514,516,521,527,534,541,549,558,565,572,579,586,593,597,596,591,589,586,585,585,586,589,592,596,599,603,606,608,609,611,613,616,620,624,629,634,640,646],
    "hero-tall": [391,391,391,391,390,391,391,391,391,389,387,384,381,376,372,368,365,362,359,356,352,349,346,343,341,338,335,332,329,326,322,320,317,313,310,307,303,299,295,294,290,289,290,292,295,297,300,303,305,309,312,314,317,319,321,324,325,328,329,331,333]
  };
  const FONT = '"Alexandria", "IBM Plex Sans Arabic", sans-serif';
  const pen = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
  const PX = 64; // the name is measured at this size, then scaled

  const inks = new Map();
  function inkOf(lines, en) {
    const key = `${lines.join("|")}${document.fonts?.check(`600 20px "Alexandria"`, lines[0])}`;
    if (!inks.has(key)) inks.set(key, measureInk(lines, en));
    return inks.get(key);
  }
  function measureInk(lines, en) {
    pen.font = `600 ${PX}px ${FONT}`;
    const spacing = en ? -0.04 * PX : 0;
    if ("letterSpacing" in pen) pen.letterSpacing = `${spacing}px`;
    const widths = lines.map((l) => pen.measureText(l).width), m = pen.measureText(lines[0]);
    const lh = lines.length > 1 ? 1.2 : 1, W = Math.ceil(Math.max(...widths)) + 4, pad0 = PX, H = Math.ceil(PX * (lh * lines.length + 2));
    const asc = m.fontBoundingBoxAscent ?? PX, desc = m.fontBoundingBoxDescent ?? PX * 0.25;
    const base = (PX * lh - (asc + desc)) / 2 + asc; // first baseline inside the line box
    pen.canvas.width = W; pen.canvas.height = H;
    pen.font = `600 ${PX}px ${FONT}`;
    if ("letterSpacing" in pen) pen.letterSpacing = `${spacing}px`;
    pen.textAlign = "center"; pen.direction = en ? "ltr" : "rtl";
    lines.forEach((l, i) => pen.fillText(l, W / 2, pad0 + base + i * lh * PX));
    const d = pen.getImageData(0, 0, W, H).data, last = base + (lines.length - 1) * lh * PX, cols = [];
    let top = H, bottom = 0;
    for (let x = 0; x < W; x += 2) {
      // under[y] = how many inked samples sit at y or lower
      const under = new Uint16Array((H >> 1) + 2);
      for (let r = (H - 1) >> 1; r >= 0; r--) {
        const on = d[(r * 2 * W + x) * 4 + 3] > 100;
        under[r] = under[r + 1] + (on ? 1 : 0);
        if (on) { const y = r * 2 - pad0; if (y < top) top = y; if (y > bottom) bottom = y; }
      }
      cols.push(under);
    }
    return { W, cols, top, bottom, last };
  }

  /* How much of the name the sand hides with its box at `top`: too much of any letter, dot or tail is a no. */
  function reads(ink, k, left, top, ridgeAt) {
    const N = 14, seen = new Array(N).fill(0), lost = new Array(N).fill(0);
    let tail = 0, tailLost = 0;
    const at = (under, y) => under[clamp(Math.ceil((y + PX) / 2), 0, under.length - 1)];
    ink.cols.forEach((under, i) => {
      const cut = (ridgeAt(left + i * 2 * k) - top) / k, g = Math.min(N - 1, Math.floor((i / ink.cols.length) * N));
      seen[g] += under[0]; lost[g] += at(under, cut);
      tail += at(under, ink.last + 3); tailLost += at(under, Math.max(cut, ink.last + 3));
    });
    return lost.every((l, g) => l <= seen[g] * 0.17) && tailLost <= tail * 0.12;
  }

  function placeName(el) {
    const frame = el.closest(".hero, .band"), stage = el.closest(".hero-stage, .band-stage"), hero = frame === heroEl;
    const w = frame.clientWidth, h = frame.offsetHeight, en = /^[\x00-\x7F]+$/.test(el.textContent.trim());
    if (!w || !h) return;
    const tall = hero && !window.matchMedia("(min-aspect-ratio: 5/8)").matches, ltr = root.dir === "ltr";
    const flip = hero ? (tall ? !ltr : ltr) : getComputedStyle(frame).getPropertyValue("--flip").trim() === "-1";
    const ridge = RIDGES[hero ? (tall ? "hero-tall" : "hero-wide") : frame.dataset.ridge];
    const f = frame.getBoundingClientRect(), s = stage.getBoundingClientRect(), sx = s.left - f.left, sy = s.top - f.top;
    const ridgeAt = (x) => {
      let u = clamp((x - sx) / s.width); if (flip) u = 1 - u;
      const i = u * 60, a = Math.floor(i), b = Math.min(60, a + 1);
      return sy + ((ridge[a] + (ridge[b] - ridge[a]) * (i - a)) / 1000) * s.height;
    };
    const small = w <= 900, room = w * (small ? 0.9 : 0.86), words = el.textContent.trim().split(/\s+/);
    let lines = [words.join(" ")], ink = inkOf(lines, en);
    if (words.length > 1 && (room / ink.W) * PX < 52) { // long titles wrap on phones instead of shrinking
      const max = Math.max(...words.map((x) => inkOf([x], en).W), (room / (w * 0.14)) * PX);
      lines = [];
      for (const x of words) { const l = lines.at(-1); if (l !== undefined && inkOf([`${l} ${x}`], en).W <= max) lines[lines.length - 1] = `${l} ${x}`; else lines.push(x); }
      ink = inkOf(lines, en);
    }
    const ceiling = frame.classList.contains("band-page") ? 36 : 104; // clear of the header
    const below = [...frame.querySelectorAll(".hero-copy, .band-copy, .stats")].filter((x) => x.offsetHeight).map((x) => x.getBoundingClientRect().top - f.top);
    const floor = Math.min(h, ...below) - 18; // and of the text under it
    let size = Math.min((room / ink.W) * PX, h * (hero ? 0.52 : 0.44)), best = null;
    for (let n = 0; n < 16 && !best; n++, size *= 0.94) {
      const k = size / PX, wide = ink.W * k, slack = Math.max(0, (w - wide) / 2 - w * 0.05);
      for (const t of [0, 0.25, -0.25, 0.5, -0.5, 0.75, -0.75, 1, -1]) { // centred if it can be, else toward the open sky
        const left = (w - wide) / 2 + t * slack, lo = ceiling - ink.top * k;
        if (lo + ink.bottom * k > floor || !reads(ink, k, left, lo, ridgeAt)) continue;
        let a = lo, b = Math.max(lo, floor - ink.bottom * k);
        if (reads(ink, k, left, b, ridgeAt)) a = b;
        for (let q = 0; q < 9; q++) { const mid = (a + b) / 2; if (reads(ink, k, left, mid, ridgeAt)) a = mid; else b = mid; }
        best = { size, top: a, cx: left + wide / 2 };
        break;
      }
    }
    best ??= { size, top: ceiling, cx: w / 2 };
    el.textContent = lines.join("\n");
    Object.assign(el.style, { fontSize: `${best.size.toFixed(1)}px`, lineHeight: lines.length > 1 ? "1.2" : "1", left: `${(best.cx - sx).toFixed(1)}px`, top: `${(best.top - sy).toFixed(1)}px`, bottom: "auto" });
  }
  /* What is on screen is placed now; the rest one at a time in between frames, so the page never freezes. */
  let fitRun = 0;
  const fitWords = () => {
    const run = ++fitRun, words = [...document.querySelectorAll(".hero-word, .band-word")].filter((w) => w.offsetParent);
    const near = words.filter((w) => { const r = w.closest(".hero, .band").getBoundingClientRect(); return r.top < window.innerHeight && r.bottom > 0; });
    near.forEach(placeName);
    const rest = words.filter((w) => !near.includes(w));
    const next = () => {
      if (run !== fitRun || !rest.length) return;
      placeName(rest.shift());
      setTimeout(next, 30);
    };
    setTimeout(next, 30);
  };

  /* Each name rises once, when a good part of its photograph is on screen. */
  const rise = new IntersectionObserver((entries) => entries.forEach((e) => {
    if (!e.isIntersecting) return;
    e.target.classList.add("is-in");
    rise.unobserve(e.target);
  }), { threshold: 0.25 });
  const fontReady = Promise.race([
    document.fonts?.load(`600 100px "Alexandria"`, "سارةSara") ?? Promise.resolve(),
    new Promise((r) => setTimeout(r, 1500)),
  ]).catch(() => {});
  fontReady.then(() => { fitWords(); requestAnimationFrame(() => document.querySelectorAll(".hero, .band").forEach((el) => rise.observe(el))); });
  let fitW = window.innerWidth, fitH = window.innerHeight;
  window.addEventListener("resize", () => {
    // Phone browsers resize when their bars slide away; that alone must not move anything.
    if (window.innerWidth === fitW && Math.abs(window.innerHeight - fitH) < 130) return;
    fitW = window.innerWidth; fitH = window.innerHeight;
    fitWords(); syncHeader();
  });
  syncHeader();

  /* Photographs are decoded a screen and a half ahead, so none of them hitches on arrival. */
  const ahead = new IntersectionObserver((es) => es.forEach((e) => {
    if (!e.isIntersecting) return;
    ahead.unobserve(e.target);
    e.target.querySelectorAll("img").forEach((im) => im.decode?.().catch(() => {}));
  }), { rootMargin: "150% 0px" });
  document.querySelectorAll(".band").forEach((b) => ahead.observe(b));
  // Only the photographs around the screen hold live layers; the others cost nothing.
  const live = new IntersectionObserver((es) => es.forEach((e) => e.target.classList.toggle("near", e.isIntersecting)), { rootMargin: "40% 0px" });
  document.querySelectorAll(".hero, .band").forEach((b) => live.observe(b));

  /* ---------------- Depth on scroll, for browsers without scroll timelines ---------------- */
  if (!reduceMotion && !CSS.supports("animation-timeline: view()")) {
    const layers = [...document.querySelectorAll(".hero, .band")].map((el) => ({
      el, on: false,
      far: el.querySelector(".hero-stage .hero-img, .band-stage > .band-img"),
      near: el.matches(".band") ? el.querySelector(".band-stage > .band-img:last-child") : null,
      name: el.querySelector(".hero-name, .band-name"),
    }));
    const vis = new IntersectionObserver((es) => es.forEach((e) => { layers.find((l) => l.el === e.target).on = e.isIntersecting; move(); }));
    let queued = false;
    const move = () => {
      if (queued) return;
      queued = true;
      requestAnimationFrame(() => {
        queued = false;
        const vh = window.innerHeight;
        layers.filter((l) => l.on).map((l) => { const r = l.el.getBoundingClientRect(); return [l, clamp((vh - r.top) / (vh + r.height))]; }).forEach(([l, p]) => {
          const inn = Math.pow(1 - Math.min(1, p * 2), 2), out = Math.pow(Math.max(0, p * 2 - 1), 2);
          l.far.style.translate = `0 ${(p * 14 - 7).toFixed(2)}%`;
          if (l.near) l.near.style.translate = `0 ${(inn * 9).toFixed(2)}%`;
          l.name.style.translate = `0 ${(inn * 6 - out * 7).toFixed(2)}%`;
        });
      });
    };
    layers.forEach((l) => vis.observe(l.el));
    window.addEventListener("scroll", move, { passive: true });
  }

  /* ---------------- Blocks settle in once, as they arrive ---------------- */
  const arrive = new IntersectionObserver((es) => es.forEach((e) => {
    if (!e.isIntersecting && e.boundingClientRect.top > 0) { e.target.style.removeProperty("--d"); return; } // still below; anything already passed is simply shown
    e.target.classList.add("in");
    arrive.unobserve(e.target);
  }), { rootMargin: "0px 0px -7% 0px" });
  if (!reduceMotion) {
    document.querySelectorAll(".band-copy, .spots, .showcase, .all-wrap, .sub-head, .step, .xp-row, .cert-showcase, .ent-row, .ent-sub, .cta-row, .end-grid, .end-bar").forEach((el) => {
      if (el.getBoundingClientRect().top < window.innerHeight) return;
      el.classList.add("rv");
      arrive.observe(el);
    });
  }

  /* ---------------- Page turn (layered slide) ----------------
     `change` swaps the page and returns what to play once the new one is on its way in. */
  const canTurn = !reduceMotion && "startViewTransition" in document;
  let turn = 0;
  function pageTurn(change, kind = "", keepBar = false) {
    const page = document.getElementById("work-page");
    if (!canTurn) { change()(); return; }
    const mine = ++turn;
    root.classList.remove("vt-back", "vt-close", "vt-bar");
    root.classList.add("vt-page", ...[kind, keepBar && "vt-bar"].filter(Boolean));
    page.classList.add("vt-in");
    let play = () => {};
    const vt = document.startViewTransition(() => { play = change(); });
    vt.ready.catch(() => {});
    vt.updateCallbackDone.then(() => setTimeout(play, 260), () => play());
    vt.finished.finally(() => { if (mine === turn) root.classList.remove("vt-page", "vt-back", "vt-close", "vt-bar"); });
  }
  /* The name rises first, then each block follows the one before it. */
  function choreograph(scope, parts) {
    const frame = scope.matches(".hero") ? scope : scope.querySelector(".band") ?? scope;
    const blocks = parts.flatMap((s) => [...scope.querySelectorAll(s)]);
    frame.classList.remove("is-in");
    frame.classList.add("near");
    blocks.forEach((b, i) => { arrive.unobserve(b); b.classList.remove("in"); b.classList.add("rv"); b.style.setProperty("--d", Math.min(i, 7) + 1); });
    return () => {
      frame.classList.add("is-in");
      blocks.forEach((b) => arrive.observe(b));
    };
  }

  /* ---------------- Numbers roll to their value ---------------- */
  function rollNumbers(scope) {
    if (reduceMotion) return;
    scope.querySelectorAll(".stat strong, .slide-metric strong, .work-meta .num").forEach((el) => {
      const text = el.textContent.trim();
      if (el.querySelector(".odo") || !/\d/.test(text)) return;
      let i = 0;
      const strip = Array.from({ length: 20 }, (_, n) => `<span>${n % 10}</span>`).join("");
      const cols = [...text].map((ch) => (/\d/.test(ch)
        ? `<span class="odo-col"><span class="odo-strip" style="--i:${i++};--to:${-(10 + +ch) * 5}%">${strip}</span></span>`
        : `<span>${escHtml(ch)}</span>`)).join("");
      el.innerHTML = `<span class="visually-hidden">${escHtml(text)}</span><span class="odo" aria-hidden="true">${cols}</span>`;
      arrive.observe(el.querySelector(".odo"));
    });
  }
  rollNumbers(document);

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
    document.getElementById("chat-suggestions").hidden = true; // the answer needs the room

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

      if (!res.ok) throw new Error(res.status === 429 ? "many" : res.status === 504 ? "timeout" : [400, 413, 422].includes(res.status) ? "badQ" : "conn");
      const data = await res.json();

      await typeOut(p, data.answer || t("none"));
    } catch (err) {
      wrap.classList.add("msg-error");
      const why = err.name === "AbortError" ? "timeout" : navigator.onLine === false ? "noNet" : ["many", "timeout", "badQ"].includes(err.message) ? err.message : "conn";
      const msg = t(why);
      setDir(p, msg);
      input.value = q; // nothing typed is lost
      p.innerHTML = linkify(msg);
      scrollToBottom();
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

  input.addEventListener("invalid", () => input.setCustomValidity(t("empty")));
  input.addEventListener("input", () => input.setCustomValidity(""));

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
  let spotOn = "baseera";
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
  spots.forEach((s) => s.addEventListener("click", () => {
    if (!isWide()) { openedHere = true; location.hash = `#work/${s.dataset.id}`; return; }
    spotOn = spotOn === s.dataset.id ? null : s.dataset.id; renderSpot();
  }));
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
    rollNumbers(track);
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
  let openedHere = false, closing = 0;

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

    document.getElementById("work-band").innerHTML = `<header class="band band-page" style="--fx:.5" data-ridge="hero-wide">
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
    rollNumbers(body);
    page.setAttribute("aria-labelledby", "work-title");
    return true;
  }

  function showWork(id) {
    openWorkTitle = items.find((p) => p.id === id).title;
    syncTitle();
    clearTimeout(closing);
    page.classList.remove("is-closing");
    page.hidden = false;
    fitWords();
    syncHeader();
    page.scrollTop = 0;
    root.style.overflow = "hidden";
    body.focus({ preventScroll: true });
  }
  function openWork(id, animate) {
    if (!items.some((p) => p.id === id)) return closeWork(animate);
    const swap = () => {
      renderWork(id);
      showWork(id);
      if (!animate) { page.querySelector(".band").classList.add("is-in", "near"); return () => {}; }
      return choreograph(page, [".band-copy", ".work-meta > div", ".work-overview", ".work-links", ".work-media figure", ".next-work"]);
    };
    if (animate) pageTurn(swap); else swap();
  }
  function closeWork(animate) {
    if (page.hidden) return;
    const row = items.findIndex((p) => lastWork === p.id);
    const done = () => {
      page.hidden = true;
      page.classList.remove("is-closing");
      root.style.overflow = "";
      syncHeader();
      track.querySelectorAll(".slide-cta")[Math.max(row, 0)]?.focus({ preventScroll: true });
    };
    openWorkTitle = "";
    syncTitle();
    clearTimeout(closing);
    if (animate && canTurn) return pageTurn(() => { done(); return () => {}; }, "vt-close");
    page.classList.add("is-closing");
    closing = setTimeout(done, reduceMotion ? 0 : 200);
  }
  let lastWork = "";
  const route = (animate) => {
    const m = location.hash.match(/^#work\/(.+)$/);
    if (m) openWork(lastWork = decodeURIComponent(m[1]), animate); else closeWork(animate);
  };
  let swiped = false; // the browser already animated a back swipe
  window.addEventListener("popstate", (e) => { swiped = !!e.hasUAVisualTransition; });
  window.addEventListener("hashchange", () => { route(!swiped); swiped = false; });
  document.addEventListener("click", (e) => {
    const a = e.target.closest('a[href^="#work/"]');
    if (!a || e.metaKey || e.ctrlKey || e.shiftKey) return;
    if (page.contains(a)) { // the next project takes this one's place, so "All work" still leads back to the list
      e.preventDefault();
      history.replaceState(null, "", a.getAttribute("href"));
      route(true);
    } else openedHere = true;
  });
  document.getElementById("work-back").addEventListener("click", (e) => {
    e.preventDefault();
    if (openedHere) { openedHere = false; history.back(); return; }
    history.replaceState(null, "", location.pathname + location.search);
    closeWork(true);
  });

  /* ---------- Sections from the menu: the same page turn ---------- */
  document.addEventListener("click", (e) => {
    const a = e.target.closest('a[href^="#"]');
    if (!a || !canTurn || e.metaKey || e.ctrlKey || e.shiftKey || page.contains(a) || a.matches(".skip-link")) return;
    const id = a.getAttribute("href").slice(1), target = id && document.getElementById(id);
    if (!target || !target.matches(".hero, section, .site-end")) return;
    const dist = target.getBoundingClientRect().top;
    e.preventDefault();
    e.stopPropagation();
    if (location.hash !== `#${id}`) history.pushState(null, "", `#${id}`);
    const menuOpen = nav.classList.contains("is-open");
    if (Math.abs(dist) < 8) { if (menuOpen) setMenu(false); return; }
    pageTurn(() => {
      if (menuOpen) setMenu(false);
      target.scrollIntoView({ block: "start", behavior: "instant" });
      if (!target.hasAttribute("tabindex")) target.tabIndex = -1;
      target.focus({ preventScroll: true });
      syncHeader();
      return choreograph(target, [".band-copy", ".hero-copy", ".hero-bar", ".spots"]);
    }, dist < 0 ? "vt-back" : "", !menuOpen);
  }, true);
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !page.hidden) document.getElementById("work-back").click();
  });

  /* ---------- Load + render ---------- */
  function renderWorks() {
    if (!items.length) return;
    renderShowcase();
    if (!page.hidden) route(false);
  }

  async function loadWorks() {
    try {
      const res = await fetch("data/projects.json", { cache: "no-cache" });
      if (!res.ok) throw new Error(String(res.status));
      items = (await res.json()).map((p) => (p.showImages ? p : { ...p, image: null })); // screenshots only where opted in
      renderWorks();
      route(false);
    } catch {
      track.innerHTML = `<li class="load-error" role="alert"><p>${t("noWorks")}</p><button type="button" class="pill">${t("retry")}</button></li>`;
      track.querySelector("button").addEventListener("click", loadWorks);
    }
  }
  loadWorks();

  /* ---------------- Certificate viewer ---------------- */
  const certDialog = document.getElementById("cert-dialog");
  const certImg = document.getElementById("cert-dialog-img"), certNote = document.getElementById("cert-note");
  certImg?.addEventListener("error", () => { certImg.hidden = true; certNote.textContent = t("noCert"); certNote.hidden = false; });
  document.addEventListener("click", (e) => {
    const b = e.target.closest(".cert-view");
    if (!b || !certDialog?.showModal) return;
    certNote.hidden = true;
    certImg.hidden = false;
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
      // Projects share the tallest slide's height, so the page below never moves. Certificates vary too much for that.
      const s = tr.id === "track" ? [...tr.children] : [...tr.querySelectorAll(":scope > .is-current")];
      const hgt = Math.max(0, ...s.map((x) => x.offsetHeight));
      if (hgt) tr.style.height = `${hgt}px`;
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
