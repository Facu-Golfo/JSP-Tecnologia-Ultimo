/* ============================================================
   JSP — Interaction Layer
   GSAP + ScrollTrigger + Lenis
   ============================================================ */

gsap.registerPlugin(ScrollTrigger);

const qs = (s, c = document) => c.querySelector(s);
const qsa = (s, c = document) => Array.from(c.querySelectorAll(s));
const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const isTouch = window.matchMedia("(hover: none)").matches;

/* ------------------------------------------------------------
   TEXT SPLIT UTILITIES
------------------------------------------------------------ */
function splitWords(el) {
  const words = [];
  const walk = (node) => {
    Array.from(node.childNodes).forEach((child) => {
      if (child.nodeType === 3) {
        const parts = child.textContent.split(/(\s+)/);
        const frag = document.createDocumentFragment();
        parts.forEach((part) => {
          if (part.trim() === "") {
            frag.appendChild(document.createTextNode(part));
          } else {
            const outer = document.createElement("span");
            outer.className = "word";
            const inner = document.createElement("span");
            inner.className = "word-inner";
            inner.textContent = part;
            outer.appendChild(inner);
            frag.appendChild(outer);
            words.push(inner);
          }
        });
        node.replaceChild(frag, child);
      } else if (child.nodeType === 1) {
        if (child.tagName === "BR") return;
        walk(child);
      }
    });
  };
  walk(el);
  return words;
}

function wrapHeroLines() {
  qsa("[data-hero-line]").forEach((line) => {
    const inner = document.createElement("span");
    inner.className = "line-inner";
    while (line.firstChild) inner.appendChild(line.firstChild);
    line.appendChild(inner);
    splitWords(inner);
  });
}

/* ------------------------------------------------------------
   LENIS SMOOTH SCROLL
------------------------------------------------------------ */
const lenis = typeof Lenis !== "undefined" ? new Lenis({ lerp: 0.085, wheelMultiplier: 1, smoothWheel: true, smoothTouch: false }) : null;

if (lenis) {
  lenis.on("scroll", ScrollTrigger.update);
  gsap.ticker.add((time) => lenis.raf(time * 1000));
  gsap.ticker.lagSmoothing(0);
}

if (lenis) {
  lenis.on("scroll", ({ direction }) => {
    toggleHeader(direction);
  });
} else {
  let lastY = 0;
  window.addEventListener("scroll", () => {
    const direction = window.scrollY > lastY ? 1 : -1;
    lastY = window.scrollY;
    toggleHeader(direction);
  });
}

const headerEl = qs("#header");
const isMobile = () => window.innerWidth <= 768;
const headerOffset = () => (headerEl ? headerEl.offsetHeight : 0) + 10;

function toggleHeader(direction) {
  if (!headerEl) return;
  const hidden =
    direction === 1 &&
    window.scrollY > 140 &&
    !isMobile() &&
    !document.body.classList.contains("menu-open");
  headerEl.classList.toggle("is-hidden", hidden);
}

function scrollToTarget(target, immediate = false) {
  const el = typeof target === "string" ? qs(target) : target;
  if (!el) return;
  const top = Math.max(0, el.getBoundingClientRect().top + window.scrollY - headerOffset());
  if (lenis) {
    lenis.resize();
    const opts = { force: true };
    if (immediate) opts.immediate = true;
    else opts.duration = reduced ? 0 : 1.1;
    lenis.scrollTo(top, opts);
  } else {
    window.scrollTo({ top, behavior: immediate || reduced ? "auto" : "smooth" });
  }
}
qsa('a[href^="#"]').forEach((a) => {
  a.addEventListener("click", (e) => {
    const id = a.getAttribute("href");
    if (id.length < 2) return;
    const el = qs(id);
    if (!el) return;
    e.preventDefault();
    if (document.body.classList.contains("menu-open")) closeMenu();
    scrollToTarget(el);
    try {
      history.replaceState(null, "", id);
    } catch (_) {}
  });
});

/* ------------------------------------------------------------
   MAGNETIC ELEMENTS
------------------------------------------------------------ */
function initMagnetic() {
  if (isTouch || isMobile()) return;
  qsa("[data-magnetic]").forEach((el) => {
    const xTo = gsap.quickTo(el, "x", { duration: 0.6, ease: "power3" });
    const yTo = gsap.quickTo(el, "y", { duration: 0.6, ease: "power3" });
    el.addEventListener("mousemove", (e) => {
      const r = el.getBoundingClientRect();
      xTo((e.clientX - (r.left + r.width / 2)) * 0.35);
      yTo((e.clientY - (r.top + r.height / 2)) * 0.35);
    });
    el.addEventListener("mouseleave", () => {
      xTo(0);
      yTo(0);
    });
  });
}

/* ------------------------------------------------------------
   MARQUEES
------------------------------------------------------------ */
const marqueeTweens = [];
function initMarquees() {
  qsa("[data-marquee]").forEach((track) => {
    track.innerHTML += track.innerHTML;
    const speed = parseFloat(track.dataset.speed || "1") || 1;
    const reverse = track.dataset.direction === "reverse";
    const start = reverse ? -50 : 0;
    const end = reverse ? 0 : -50;
    const tween = gsap.fromTo(
      track,
      { xPercent: start },
      { xPercent: end, duration: 34 / speed, ease: "none", repeat: -1 }
    );
    marqueeTweens.push(tween);
  });

  if (reduced) return;
  let resetTimer;
  ScrollTrigger.create({
    start: 0,
    end: "max",
    onUpdate: (self) => {
      const boost = 1 + Math.min(Math.abs(self.getVelocity()) / 2200, 3);
      marqueeTweens.forEach((t) => t.timeScale(boost));
      clearTimeout(resetTimer);
      resetTimer = setTimeout(() => marqueeTweens.forEach((t) => t.timeScale(1)), 120);
    },
  });
}

/* ------------------------------------------------------------
   PARALLAX
------------------------------------------------------------ */
function initParallax() {
  if (reduced || isMobile()) return;
  qsa("[data-parallax]").forEach((el) => {
    const v = parseFloat(el.dataset.parallax) || 0;
    gsap.fromTo(
      el,
      { yPercent: v * 50 },
      {
        yPercent: -v * 50,
        ease: "none",
        scrollTrigger: {
          trigger: el.closest("section") || el,
          start: "top bottom",
          end: "bottom top",
          scrub: true,
        },
      }
    );
  });
}

/* ------------------------------------------------------------
   ROTATING BLOCK FOCUS
------------------------------------------------------------ */
function initRotateFocus() {
  if (isMobile()) return;
  const items = qsa(".rotate__item");
  if (items.length < 2) return;
  let current = null;

  gsap.ticker.add(() => {
    const center = window.innerWidth / 2;
    let closest = items[0];
    let min = Infinity;
    items.forEach((el) => {
      const r = el.getBoundingClientRect();
      const dist = Math.abs(r.left + r.width / 2 - center);
      if (dist < min) {
        min = dist;
        closest = el;
      }
    });
    if (closest !== current) {
      if (current) current.classList.remove("is-current");
      closest.classList.add("is-current");
      current = closest;
    }
  });
}

/* ------------------------------------------------------------
   SCROLL REVEALS
------------------------------------------------------------ */
function initReveals() {
  if (reduced) return;

  qsa("[data-title-reveal]").forEach((el) => {
    const words = splitWords(el);
    gsap.set(words, { yPercent: 115, rotate: 3 });
    gsap.to(words, {
      yPercent: 0,
      rotate: 0,
      duration: 1.1,
      ease: "power4.out",
      stagger: 0.06,
      scrollTrigger: { trigger: el, start: "top 85%" },
    });
  });

  qsa("[data-statement]").forEach((el) => {
    const words = splitWords(el);
    gsap.set(words, { yPercent: 115 });
    gsap.to(words, {
      yPercent: 0,
      duration: 1,
      ease: "power4.out",
      stagger: 0.045,
      scrollTrigger: { trigger: el, start: "top 82%" },
    });
  });

  qsa("[data-reveal-text]").forEach((el) => {
    const words = splitWords(el);
    gsap.set(words, { yPercent: 120, opacity: 0 });
    gsap.to(words, {
      yPercent: 0,
      opacity: 1,
      duration: 0.9,
      ease: "power3.out",
      stagger: 0.02,
      scrollTrigger: { trigger: el, start: "top 88%" },
    });
  });

  qsa(".project:not(.is-extra) .project__media").forEach((m) => {
    const img = m.querySelector("img");
    gsap.fromTo(
      m,
      { clipPath: "inset(100% 0% 0% 0%)" },
      {
        clipPath: "inset(0% 0% 0% 0%)",
        duration: 1.2,
        ease: "power4.inOut",
        scrollTrigger: { trigger: m, start: "top 92%" },
      }
    );
    if (img && !reduced) {
      gsap.fromTo(
        img,
        { scale: 1.4 },
        { scale: 1, duration: 1.6, ease: "power3.out", scrollTrigger: { trigger: m, start: "top 92%" } }
      );
    }
  });

  qsa("[data-count]").forEach((el) => {
    const target = parseFloat(el.dataset.count) || 0;
      const suffix = el.dataset.suffix || "";
      const prefix = el.dataset.prefix || "";
      const obj = { v: 0 };
      ScrollTrigger.create({
        trigger: el,
        start: "top 88%",
        once: true,
        onEnter: () => {
          gsap.to(obj, {
            v: target,
            duration: 1.8,
            ease: "power2.out",
            onUpdate: () => (el.textContent = prefix + Math.round(obj.v) + suffix),
          });
        },
      });
  });
}

/* ------------------------------------------------------------
   PROJECTS — EXPAND ADDITIONAL CARDS
------------------------------------------------------------ */
function initProjects() {
  const btn = qs("[data-show-all]");
  if (!btn) return;
  const label = qs("[data-toggle-label]", btn);
  const extras = qsa(".project.is-extra");
  let expanded = false;

  btn.addEventListener("click", () => {
    expanded = !expanded;
    btn.classList.toggle("is-expanded", expanded);
    if (label) label.textContent = expanded ? "Ver menos" : "Ver todos los trabajos";
    if (!reduced) {
      gsap.fromTo(btn, { scale: 0.92, y: 8 }, { scale: 1, y: 0, duration: 0.6, ease: "back.out(2.4)" });
    }
    if (expanded) {
      extras.forEach((card) => {
        card.hidden = false;
        const media = card.querySelector(".project__media");
        if (media) gsap.set(media, { clearProps: "clipPath" });
      });
      if (!reduced) {
        gsap.from(extras, {
          y: 32,
          autoAlpha: 0,
          duration: 0.75,
          stagger: 0.08,
          ease: "power3.out",
        });
      }
    } else {
      gsap.killTweensOf(extras);
      extras.forEach((card) => (card.hidden = true));
    }
    ScrollTrigger.refresh();
  });
}

/* ------------------------------------------------------------
   BACKGROUND IMAGE FROM PROJECTS ONWARD
------------------------------------------------------------ */
function initBackdrop() {
  const projects = qs(".projects");
  if (!projects) return;
  ScrollTrigger.create({
    trigger: projects,
    start: "top 70%",
    onEnter: () => document.body.classList.add("bg-on"),
    onLeaveBack: () => document.body.classList.remove("bg-on"),
  });
}

/* ------------------------------------------------------------
   HEADER — COLOR OVER DARK SECTIONS
------------------------------------------------------------ */
function initDarkTracking() {
  const darkSel = ".hero, .rotate, .projects, .cta, .footer";
  const probeTop = 78;
  const probeH = 26;
  const update = () => {
    let dark = false;
    qsa(darkSel + ", .contact").forEach((sec) => {
      if (sec.classList.contains("contact") && !sec.classList.contains("is-inview")) return;
      const r = sec.getBoundingClientRect();
      if (r.bottom > probeTop && r.top < probeTop + probeH) dark = true;
    });
    document.body.classList.toggle("on-dark", dark);
  };
  window.addEventListener("scroll", update, { passive: true });
  if (lenis) lenis.on("scroll", update);
  ScrollTrigger.create({ start: 0, end: "max", onUpdate: update });
  update();
}

/* ------------------------------------------------------------
   MOBILE MENU
------------------------------------------------------------ */
function openMenu() {
  const menu = qs("#menu");
  const burger = qs("#burger");
  if (!menu || !burger) return;
  gsap.killTweensOf(menu);
  document.body.classList.add("menu-open");
  menu.setAttribute("aria-hidden", "false");
  menu.style.pointerEvents = "auto";
  burger.setAttribute("aria-expanded", "true");
  burger.setAttribute("aria-label", "Cerrar menú");
  gsap.to(menu, { clipPath: "inset(0% 0% 0% 0%)", duration: reduced ? 0 : 0.6, ease: "power4.inOut" });
  gsap.fromTo(
    ".menu__nav a span",
    { yPercent: 120 },
    { yPercent: 0, duration: reduced ? 0 : 0.6, stagger: 0.06, ease: "power3.out", delay: reduced ? 0 : 0.12 }
  );
  gsap.fromTo(".menu__foot", { autoAlpha: 0 }, { autoAlpha: 1, duration: reduced ? 0 : 0.4, delay: reduced ? 0 : 0.3 });
  if (lenis) lenis.stop();
}
function closeMenu() {
  const menu = qs("#menu");
  const burger = qs("#burger");
  if (!menu || !burger) return;
  gsap.killTweensOf(menu);
  document.body.classList.remove("menu-open");
  menu.setAttribute("aria-hidden", "true");
  menu.style.pointerEvents = "none";
  burger.setAttribute("aria-expanded", "false");
  burger.setAttribute("aria-label", "Abrir menú");
  gsap.to(menu, { clipPath: "inset(0% 0% 100% 0%)", duration: reduced ? 0 : 0.5, ease: "power4.inOut" });
  if (lenis) lenis.start();
}
function initMenu() {
  const burger = qs("#burger");
  if (!burger) return;
  burger.addEventListener("click", () => {
    document.body.classList.contains("menu-open") ? closeMenu() : openMenu();
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && document.body.classList.contains("menu-open")) closeMenu();
  });
  window.addEventListener("resize", () => {
    if (window.innerWidth > 768) {
      if (document.body.classList.contains("menu-open")) closeMenu();
      if (headerEl) headerEl.classList.remove("is-hidden");
    }
  });
}

/* ------------------------------------------------------------
   PROGRESS BAR
------------------------------------------------------------ */
function initProgress() {
  if (!qs("#progressBar")) return;
  gsap.to("#progressBar", {
    scaleX: 1,
    ease: "none",
    scrollTrigger: { start: 0, end: "max", scrub: 0.3 },
  });
}

/* ------------------------------------------------------------
   HERO INTRO
------------------------------------------------------------ */
function heroIntro() {
  if (!qs(".hero")) return gsap.timeline();
  const lines = qsa(".hero__title .line");
  const tl = gsap.timeline({ defaults: { ease: "power4.out" } });

  lines.forEach((line, i) => {
    const words = qsa(".word-inner", line);
    tl.from(
      words,
      {
        yPercent: 125,
        x: -22,
        rotation: -3,
        scale: 0.9,
        autoAlpha: 0,
        filter: "blur(6px)",
        duration: 1.15,
        stagger: 0.09,
      },
      i * 0.25
    );
  });

  tl.from("[data-hero-fade]", { y: 22, autoAlpha: 0, duration: 1, stagger: 0.12 }, 0.45)
    .fromTo(
      ".hero__media",
      { clipPath: "inset(100% 0% 0% 0%)" },
      { clipPath: "inset(0% 0% 0% 0%)", duration: 1.4, ease: "power4.inOut" },
      0.15
    )
    .from(".hero__media video", { scale: 1.18, duration: 1.7, ease: "power3.out" }, 0.15);

  if (reduced) tl.progress(1);
  return tl;
}

/* ------------------------------------------------------------
   BOOT
------------------------------------------------------------ */
function initVideoModal() {
  const trigger = qs("[data-video-open]");
  const modal = qs("#videoModal");
  const player = modal ? qs(".video-modal__player", modal) : null;
  const heroVideo = qs(".hero__media video");
  if (!trigger || !modal || !player) return;
  const closeBtn = qs("[data-video-close]", modal);

  const open = () => {
    gsap.killTweensOf(modal);
    document.body.classList.add("video-open");
    modal.setAttribute("aria-hidden", "false");
    modal.style.pointerEvents = "auto";
    if (heroVideo) heroVideo.pause();
    player.currentTime = 0;
    player.play().catch(() => {});
    gsap.to(modal, { autoAlpha: 1, duration: reduced ? 0 : 0.35, ease: "power2.out" });
    gsap.fromTo(
      ".video-modal__frame",
      { scale: 0.94, y: 18 },
      { scale: 1, y: 0, duration: reduced ? 0 : 0.45, ease: "power3.out" }
    );
    if (lenis) lenis.stop();
    if (closeBtn) closeBtn.focus();
  };

  const close = () => {
    gsap.killTweensOf(modal);
    document.body.classList.remove("video-open");
    modal.setAttribute("aria-hidden", "true");
    modal.style.pointerEvents = "none";
    player.pause();
    if (heroVideo) heroVideo.play().catch(() => {});
    gsap.to(modal, { autoAlpha: 0, duration: reduced ? 0 : 0.3, ease: "power2.in" });
    if (lenis) lenis.start();
    trigger.focus();
  };

  trigger.addEventListener("click", open);
  trigger.addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      open();
    }
  });
  if (closeBtn) closeBtn.addEventListener("click", close);
  modal.addEventListener("click", (e) => { if (e.target === modal) close(); });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && document.body.classList.contains("video-open")) close();
  });
}

function initHash() {
  const go = (immediate) => {
    if (!location.hash) return;
    const el = qs(location.hash);
    if (el) scrollToTarget(el, immediate);
  };
  window.addEventListener("hashchange", () => go(false));
  if (location.hash) requestAnimationFrame(() => setTimeout(() => go(true), 60));
}

function initBrochures() {
  const root = qs("[data-brochures]");
  if (!root) return;
  const stage = qs("[data-brochure-stage]", root);
  const slides = qsa("[data-brochure-slide]", root);
  const prevBtn = qs("[data-brochure-prev]", root);
  const nextBtn = qs("[data-brochure-next]", root);
  const dotsWrap = qs("[data-brochure-dots]");
  if (!stage || !slides.length) return;

  const total = slides.length;
  let active = 0;
  let timer = null;
  let inView = true;
  let hovered = false;
  let focused = false;
  let boosted = false;
  const intervalMs = 3600;

  const dots = slides.map((_, i) => {
    if (!dotsWrap) return null;
    const dot = document.createElement("button");
    dot.type = "button";
    dot.className = "brochures__dot";
    dot.setAttribute("aria-label", `Ver brochure ${i + 1}`);
    dot.addEventListener("click", () => goTo(i));
    dotsWrap.appendChild(dot);
    return dot;
  });

  const canAuto = () => !reduced && inView && !hovered && !focused && !document.hidden;

  const schedule = () => {
    if (timer) {
      clearTimeout(timer);
      timer = null;
    }
    if (canAuto()) {
      timer = setTimeout(() => goTo(active + 1), intervalMs);
    }
  };

  const layout = () => {
    const w = stage.clientWidth || window.innerWidth;
    const compact = w < 768;
    const gap = compact ? Math.min(w * 0.58, 250) : Math.min(w * 0.27, 380);
    const visibleLimit = compact ? 1 : 2;
    const boost = boosted ? (compact ? 1.14 : 1.2) : 1;

    slides.forEach((slide, i) => {
      let rel = (((i - active) % total) + total) % total;
      if (rel > total / 2) rel -= total;
      const abs = Math.abs(rel);
      const scale = (abs === 0 ? 1.06 : abs === 1 ? 0.82 : 0.68) * boost;
      const opacity = abs > visibleLimit ? 0 : abs === 0 ? 1 : abs === 1 ? 0.78 : 0.45;

      slide.style.setProperty("--x", `${rel * gap * boost}px`);
      slide.style.setProperty("--scale", String(scale));
      slide.style.setProperty("--opacity", String(opacity));
      slide.style.zIndex = String(20 - abs);
      slide.style.pointerEvents = abs > visibleLimit ? "none" : "auto";
      slide.classList.toggle("is-active", abs === 0);
      slide.setAttribute("aria-hidden", abs === 0 ? "false" : "true");

      const dot = dots[i];
      if (dot) {
        dot.classList.toggle("is-active", i === active);
        dot.setAttribute("aria-current", i === active ? "true" : "false");
      }
    });
  };

  function goTo(index) {
    active = ((index % total) + total) % total;
    layout();
    schedule();
  }

  if (prevBtn) prevBtn.addEventListener("click", () => goTo(active - 1));
  if (nextBtn) nextBtn.addEventListener("click", () => goTo(active + 1));

  slides.forEach((slide, i) => {
    slide.addEventListener("click", () => {
      if (i !== active) goTo(i);
    });
  });

  root.addEventListener("keydown", (e) => {
    if (e.key === "ArrowLeft") {
      e.preventDefault();
      goTo(active - 1);
    } else if (e.key === "ArrowRight") {
      e.preventDefault();
      goTo(active + 1);
    }
  });

  root.addEventListener("mouseenter", () => {
    hovered = true;
    schedule();
  });
  root.addEventListener("mouseleave", () => {
    hovered = false;
    schedule();
  });
  root.addEventListener("focusin", () => {
    focused = true;
    schedule();
  });
  root.addEventListener("focusout", (e) => {
    if (!root.contains(e.relatedTarget)) {
      focused = false;
      schedule();
    }
  });

  document.addEventListener("visibilitychange", schedule);
  window.addEventListener("resize", layout);

  let touchStartX = null;
  stage.addEventListener("touchstart", (e) => {
    touchStartX = e.touches[0].clientX;
  }, { passive: true });
  stage.addEventListener("touchend", (e) => {
    if (touchStartX === null) return;
    const dx = e.changedTouches[0].clientX - touchStartX;
    touchStartX = null;
    if (Math.abs(dx) > 45) goTo(active + (dx < 0 ? 1 : -1));
  }, { passive: true });

  if (typeof IntersectionObserver !== "undefined") {
    const io = new IntersectionObserver((entries) => {
      inView = entries[0].isIntersecting;
      schedule();
    }, { threshold: 0.2 });
    io.observe(root);
  }

  const section = root.closest(".contact") || root;
  const setBoosted = (value) => {
    value = Boolean(value);
    if (boosted === value) return;
    boosted = value;
    section.classList.toggle("is-inview", Boolean(boosted));
    layout();
    window.dispatchEvent(new Event("scroll"));
  };

  if (typeof ScrollTrigger !== "undefined") {
    const st = ScrollTrigger.create({
      trigger: root,
      start: "top 40%",
      end: "max",
      onEnter: () => setBoosted(true),
      onEnterBack: () => setBoosted(true),
      onLeaveBack: () => setBoosted(false),
    });
    boosted = st.progress > 0 && st.progress < 1;
    section.classList.toggle("is-inview", Boolean(boosted));
  } else {
    const checkScroll = () => {
      const r = root.getBoundingClientRect();
      setBoosted(r.top < window.innerHeight * 0.4);
    };
    window.addEventListener("scroll", checkScroll, { passive: true });
    checkScroll();
  }

  layout();
  schedule();
}

function boot() {
  wrapHeroLines();
  initMagnetic();
  initMarquees();
  initRotateFocus();
  initParallax();
  initReveals();
  initProjects();
  initBackdrop();
  initBrochures();
  initDarkTracking();
  initMenu();
  initVideoModal();
  initProgress();
  initHash();
  qs("#year").textContent = new Date().getFullYear();
}

boot();
heroIntro();
ScrollTrigger.refresh();
window.addEventListener("load", () => ScrollTrigger.refresh());
