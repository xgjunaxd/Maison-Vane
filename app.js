(() => {
  const FRAME_COUNT = 240;
  const REDUCED_MOTION_FRAME = 239;

  // 5-beat room-assembly sequence calibrated to the 240-frame Omni kitchen video:
  // 0 (0.00..0.21): Empty Georgian shell ("Scroll to fit the kitchen")
  // 1 (0.21..0.48): Forest-green shaker wall joinery ("Scribed to the wall")
  // 2 (0.48..0.73): Book-matched marble slab & island ("One slab, folded")
  // 3 (0.73..0.88): Hand-blown glass pendants drop & dim on ("Warmed by degrees")
  // 4 (0.88..1.00): Evening tungsten glow ("Supper at eight" + sage CTA)
  const BEATS = [
    { start: 0, end: 0.21, intro: true },
    { start: 0.21, end: 0.48, intro: false },
    { start: 0.48, end: 0.73, intro: false },
    { start: 0.73, end: 0.88, intro: false },
    { start: 0.88, end: 1.01, intro: false },
  ];

  const header = document.getElementById("siteHeader");
  const heroSequence = document.getElementById("heroSequence");
  const heroStage = document.getElementById("heroStage");
  const heroPoster = document.getElementById("heroPoster");
  const canvas = document.getElementById("heroCanvas");
  const ctx = canvas.getContext("2d", { alpha: false });
  const scrollCue = document.getElementById("scrollCue");
  const beatEls = [...document.querySelectorAll(".stage-beat")];
  const navLinks = [...document.querySelectorAll(".main-nav a")];

  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const frameCache = new Array(FRAME_COUNT);
  let targetProgress = 0;
  let currentProgress = 0;
  let lastDrawnFrame = -1;
  let rafId = 0;

  function framePath(index) {
    const num = String(index + 1).padStart(4, "0");
    return `assets/frames/frame_${num}.webp`;
  }

  function loadFrame(index) {
    if (index < 0 || index >= FRAME_COUNT || frameCache[index]) return;
    const img = new Image();
    img.decoding = "async";
    img.src = framePath(index);
    img.onload = () => {
      if (index === 0 || Math.abs(index - Math.round(currentProgress * (FRAME_COUNT - 1))) <= 2) {
        canvas.classList.add("is-ready");
        drawFrame(Math.round(currentProgress * (FRAME_COUNT - 1)));
      }
    };
    frameCache[index] = img;
  }

  function preloadPriorityFrames() {
    loadFrame(0);
    loadFrame(REDUCED_MOTION_FRAME);
    for (let i = 0; i < FRAME_COUNT; i += 8) {
      loadFrame(i);
    }
    let next = 1;
    const batchLoad = () => {
      const limit = Math.min(FRAME_COUNT, next + 16);
      for (; next < limit; next++) {
        loadFrame(next);
      }
      if (next < FRAME_COUNT) {
        if ("requestIdleCallback" in window) {
          window.requestIdleCallback(batchLoad, { timeout: 250 });
        } else {
          setTimeout(batchLoad, 32);
        }
      }
    };
    setTimeout(batchLoad, 60);
  }

  function resizeCanvas() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const width = Math.max(1, Math.floor(heroStage.clientWidth * dpr));
    const height = Math.max(1, Math.floor(heroStage.clientHeight * dpr));
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
      lastDrawnFrame = -1;
      drawFrame(Math.round(currentProgress * (FRAME_COUNT - 1)));
    }
  }

  function findNearestLoadedFrame(targetIndex) {
    const exact = frameCache[targetIndex];
    if (exact && exact.complete && exact.naturalWidth > 0) return exact;

    for (let offset = 1; offset < FRAME_COUNT; offset++) {
      const forward = targetIndex + offset;
      if (forward < FRAME_COUNT) {
        const imgF = frameCache[forward];
        if (imgF && imgF.complete && imgF.naturalWidth > 0) return imgF;
      }
      const backward = targetIndex - offset;
      if (backward >= 0) {
        const imgB = frameCache[backward];
        if (imgB && imgB.complete && imgB.naturalWidth > 0) return imgB;
      }
    }
    return heroPoster.complete && heroPoster.naturalWidth > 0 ? heroPoster : null;
  }

  function drawCover(img) {
    const cw = canvas.width;
    const ch = canvas.height;
    const iw = img.naturalWidth;
    const ih = img.naturalHeight;
    if (!cw || !ch || !iw || !ih) return;

    const scale = Math.max(cw / iw, ch / ih);
    const dw = iw * scale;
    const dh = ih * scale;
    const dx = (cw - dw) * 0.5;
    const dy = (ch - dh) * 0.5;
    ctx.drawImage(img, dx, dy, dw, dh);
  }

  function drawFrame(frameIndex) {
    const clamped = Math.max(0, Math.min(FRAME_COUNT - 1, frameIndex));
    const img = findNearestLoadedFrame(clamped);
    if (!img) return;
    if (clamped === lastDrawnFrame && img === frameCache[clamped]) return;
    drawCover(img);
    if (img === frameCache[clamped]) {
      lastDrawnFrame = clamped;
    }
  }

  function updateActiveNav() {
    const sections = ["#craft", "#process", "#work"];
    const scrollMid = window.scrollY + window.innerHeight * 0.35;
    let activeHash = "";
    sections.forEach((id) => {
      const el = document.querySelector(id);
      if (el && scrollMid >= el.offsetTop) {
        activeHash = id;
      }
    });
    navLinks.forEach((a) => {
      a.classList.toggle("is-current", a.getAttribute("href") === activeHash);
    });
  }

  function updateUI(progress) {
    let activeIndex = 0;
    for (let i = 0; i < BEATS.length; i++) {
      if (progress >= BEATS[i].start && progress < BEATS[i].end) {
        activeIndex = i;
        break;
      }
    }
    if (progress >= BEATS[BEATS.length - 1].start) {
      activeIndex = BEATS.length - 1;
    }

    heroStage.classList.toggle("is-intro", BEATS[activeIndex].intro);
    if (scrollCue) {
      scrollCue.classList.toggle("is-hidden", progress > 0.04);
    }

    const rect = heroSequence.getBoundingClientRect();
    header.classList.toggle("is-scrolled", rect.bottom <= header.offsetHeight + 16);

    beatEls.forEach((el, idx) => el.classList.toggle("is-active", idx === activeIndex));
    updateActiveNav();
  }

  function computeScrollProgress() {
    if (reducedMotion) return 1;
    const rect = heroSequence.getBoundingClientRect();
    const distance = Math.max(1, heroSequence.offsetHeight - window.innerHeight);
    return Math.min(1, Math.max(0, -rect.top / distance));
  }

  function tick() {
    rafId = 0;
    const diff = targetProgress - currentProgress;
    if (Math.abs(diff) < 0.0005) {
      currentProgress = targetProgress;
    } else {
      currentProgress += diff * 0.24;
      rafId = window.requestAnimationFrame(tick);
    }

    const frameIndex = reducedMotion
      ? REDUCED_MOTION_FRAME
      : Math.round(currentProgress * (FRAME_COUNT - 1));
    drawFrame(frameIndex);
    updateUI(currentProgress);
  }

  function requestRender() {
    targetProgress = computeScrollProgress();
    if (!rafId) {
      rafId = window.requestAnimationFrame(tick);
    }
  }

  function scrollToHeroProgress(p) {
    const top = heroSequence.offsetTop + p * Math.max(1, heroSequence.offsetHeight - window.innerHeight);
    window.scrollTo({ top, behavior: reducedMotion ? "auto" : "smooth" });
  }

  document.querySelectorAll("[data-jump]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const target = Number(btn.dataset.jump || 0);
      if (!filmModal.hidden) closeFilm();
      scrollToHeroProgress(target);
    });
  });

  const replayBtn = document.getElementById("replayScrollBtn");
  if (replayBtn) {
    replayBtn.addEventListener("click", (e) => {
      e.preventDefault();
      scrollToHeroProgress(0);
    });
  }

  // Mobile Menu
  const mobileMenuBtn = document.getElementById("mobileMenuBtn");
  const mobileNav = document.getElementById("mobileNav");
  if (mobileMenuBtn && mobileNav) {
    mobileMenuBtn.addEventListener("click", () => {
      const open = mobileNav.hidden;
      mobileNav.hidden = !open;
      mobileMenuBtn.setAttribute("aria-expanded", String(open));
    });
    mobileNav.querySelectorAll("a").forEach((link) => {
      link.addEventListener("click", () => {
        mobileNav.hidden = true;
        mobileMenuBtn.setAttribute("aria-expanded", "false");
      });
    });
  }

  // Film Modal
  const filmModal = document.getElementById("filmModal");
  const openFilmBtn = document.getElementById("openFilmBtn");
  const closeFilmBtn = document.getElementById("closeFilmBtn");
  const buildFilmVideo = document.getElementById("buildFilmVideo");

  function openFilm() {
    filmModal.hidden = false;
    buildFilmVideo.currentTime = 0;
    buildFilmVideo.play().catch(() => {});
  }
  function closeFilm() {
    buildFilmVideo.pause();
    filmModal.hidden = true;
  }
  openFilmBtn.addEventListener("click", openFilm);
  closeFilmBtn.addEventListener("click", closeFilm);
  filmModal.addEventListener("click", (e) => {
    if (e.target === filmModal) closeFilm();
  });

  // Quote Modal
  const quoteModal = document.getElementById("quoteModal");
  const openQuoteBtn = document.getElementById("openQuoteBtn");
  const workQuoteBtn = document.getElementById("workQuoteBtn");
  const heroStartBtn = document.getElementById("heroStartBtn");
  const closeQuoteBtn = document.getElementById("closeQuoteBtn");
  const modalQuoteForm = document.getElementById("modalQuoteForm");
  const modalFormStatus = document.getElementById("modalFormStatus");

  function openQuote() {
    if (mobileNav && !mobileNav.hidden) {
      mobileNav.hidden = true;
      mobileMenuBtn.setAttribute("aria-expanded", "false");
    }
    quoteModal.hidden = false;
    document.getElementById("modalName").focus();
  }
  function closeQuote() {
    quoteModal.hidden = true;
  }

  openQuoteBtn.addEventListener("click", openQuote);
  if (workQuoteBtn) workQuoteBtn.addEventListener("click", openQuote);
  if (heroStartBtn) heroStartBtn.addEventListener("click", openQuote);
  document.querySelectorAll(".mobile-quote-trigger").forEach((btn) => btn.addEventListener("click", openQuote));
  closeQuoteBtn.addEventListener("click", closeQuote);
  quoteModal.addEventListener("click", (e) => {
    if (e.target === quoteModal) closeQuote();
  });

  modalQuoteForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const name = document.getElementById("modalName").value.trim();
    const email = document.getElementById("modalEmail").value.trim();
    if (!name || !email) return;
    modalFormStatus.textContent = `Thank you, ${name}. Our senior joiner will write to ${email} within two working days.`;
    modalQuoteForm.reset();
  });

  const inlineQuoteForm = document.getElementById("inlineQuoteForm");
  const inlineFormStatus = document.getElementById("inlineFormStatus");
  inlineQuoteForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const name = document.getElementById("inlineName").value.trim();
    const email = document.getElementById("inlineEmail").value.trim();
    const finish = document.getElementById("inlineFinish").value;
    if (!name || !email) return;
    inlineFormStatus.textContent = `Sample pack (${finish}) queued for ${name} — confirmation sent to ${email}.`;
    inlineQuoteForm.reset();
  });

  window.addEventListener("keydown", (e) => {
    if (e.key !== "Escape") return;
    if (!filmModal.hidden) closeFilm();
    if (!quoteModal.hidden) closeQuote();
  });

  window.addEventListener("scroll", requestRender, { passive: true });
  window.addEventListener("resize", () => {
    resizeCanvas();
    requestRender();
  });

  resizeCanvas();
  if (reducedMotion) {
    loadFrame(REDUCED_MOTION_FRAME);
    currentProgress = 1;
    targetProgress = 1;
    drawFrame(REDUCED_MOTION_FRAME);
    updateUI(1);
  } else {
    preloadPriorityFrames();
    currentProgress = computeScrollProgress();
    targetProgress = currentProgress;
    drawFrame(Math.round(currentProgress * (FRAME_COUNT - 1)));
    updateUI(currentProgress);
  }
})();
