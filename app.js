document.addEventListener('DOMContentLoaded', () => {
  const TOTAL_FRAMES = 240;
  const canvas = document.getElementById('bg-canvas');
  const ctx = canvas.getContext('2d', { alpha: false }); // opaque = faster compositing

  const loader = document.getElementById('loader');
  const loaderText = document.getElementById('loaderText');
  const loaderBar = document.getElementById('loaderBar');
  const progressBar = document.getElementById('progressBar');
  const stageFrameVal = document.getElementById('stageFrameVal'); // may be null in portfolio mode
  const scrollCue = document.querySelector('.scroll-cue');

  const navLinks = document.querySelectorAll('.nav-links a');
  const sections = document.querySelectorAll('.content-section');

  const images = new Array(TOTAL_FRAMES);
  let loadedCount = 0;
  let currentFrame = 0;       // smooth float value (0 → 239)
  let targetFrame = 0;        // where scroll says we should be
  let isLoaded = false;

  // Cached canvas dimensions to avoid layout thrashing
  let canvasW = 0;
  let canvasH = 0;
  let dpr = 1;

  // ═══════════════════════════════════════════
  // FRAME URL HELPER
  // ═══════════════════════════════════════════
  function getFrameUrl(i) {
    return `assets/image_sequence/ezgif-frame-${String(i + 1).padStart(3, '0')}.png`;
  }

  // ═══════════════════════════════════════════
  // CANVAS RESIZE — HIGH-DPI SAFE
  // ═══════════════════════════════════════════
  function resizeCanvas() {
    dpr = window.devicePixelRatio || 1;
    canvasW = window.innerWidth;
    canvasH = window.innerHeight;
    canvas.width = canvasW * dpr;
    canvas.height = canvasH * dpr;
    // Reset transform cleanly (no stacking scale calls)
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    drawFrame(Math.round(currentFrame));
  }

  // ═══════════════════════════════════════════
  // DRAW A SINGLE FRAME — COVER-FIT
  // ═══════════════════════════════════════════
  function drawFrame(idx) {
    idx = Math.max(0, Math.min(TOTAL_FRAMES - 1, idx));
    const img = images[idx];
    if (!img || !img.complete || img.naturalWidth === 0) {
      // Fallback: find nearest loaded frame
      const fallback = findNearestLoadedFrame(idx);
      if (fallback) drawImageCover(fallback);
      return;
    }
    drawImageCover(img);
  }

  function findNearestLoadedFrame(idx) {
    // Search outward from idx for the closest loaded image
    for (let offset = 0; offset < TOTAL_FRAMES; offset++) {
      const lo = idx - offset;
      const hi = idx + offset;
      if (lo >= 0 && images[lo] && images[lo].complete) return images[lo];
      if (hi < TOTAL_FRAMES && images[hi] && images[hi].complete) return images[hi];
    }
    return null;
  }

  function drawImageCover(img) {
    const iw = img.naturalWidth;
    const ih = img.naturalHeight;
    const canvasRatio = canvasW / canvasH;
    const imageRatio = iw / ih;

    let dw, dh, dx, dy;
    if (canvasRatio > imageRatio) {
      dw = canvasW;
      dh = canvasW / imageRatio;
      dx = 0;
      dy = (canvasH - dh) * 0.5;
    } else {
      dw = canvasH * imageRatio;
      dh = canvasH;
      dx = (canvasW - dw) * 0.5;
      dy = 0;
    }

    ctx.drawImage(img, dx, dy, dw, dh);
  }

  // ═══════════════════════════════════════════
  // TELEMETRY UI
  // ═══════════════════════════════════════════
  function updateTelemetryUI(frameIdx) {
    if (stageFrameVal) {
      stageFrameVal.innerText = `FRAME ${String(frameIdx + 1).padStart(3, '0')} / ${TOTAL_FRAMES}`;
    }
  }

  // ═══════════════════════════════════════════
  // PRELOAD — FRAME 0 INSTANT, REST ASYNC
  // ═══════════════════════════════════════════
  function preloadImages() {
    // Priority: load frame 0 immediately so canvas isn't blank
    const firstImg = new Image();
    firstImg.src = getFrameUrl(0);
    firstImg.onload = () => {
      images[0] = firstImg;
      drawFrame(0);
    };

    // Preload all frames
    for (let i = 0; i < TOTAL_FRAMES; i++) {
      const img = new Image();
      img.src = getFrameUrl(i);

      img.onload = () => {
        images[i] = img;
        loadedCount++;

        const pct = Math.min(100, Math.floor((loadedCount / TOTAL_FRAMES) * 100));
        if (loaderText) loaderText.innerText = `LOADING ASSETS ${pct}%`;
        if (loaderBar) loaderBar.style.width = `${pct}%`;

        if (!isLoaded && (loadedCount >= TOTAL_FRAMES || loadedCount >= 20)) {
          isLoaded = true;
          setTimeout(() => {
            if (loader) loader.classList.add('loaded');
            setTimeout(() => {
              const heroSection = document.getElementById('hero');
              if (heroSection) heroSection.classList.add('in-view');
            }, 200);
          }, 200);
        }
      };

      img.onerror = () => { loadedCount++; };
    }
  }

  // ═══════════════════════════════════════════
  // INTERSECTION OBSERVER — SECTION REVEALS
  // ═══════════════════════════════════════════
  function setupSectionObserver() {
    const sectionObserver = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('in-view');
        }
      });
    }, { root: null, rootMargin: '-10% 0px -10% 0px', threshold: 0.15 });

    sections.forEach((sec) => {
      if (sec.id !== 'hero') sectionObserver.observe(sec);
    });
  }

  // ═══════════════════════════════════════════
  // SCROLL → TARGET FRAME CALCULATION
  // ═══════════════════════════════════════════
  function updateScrollTarget() {
    const scrollTop = window.scrollY;
    const maxScroll = document.documentElement.scrollHeight - window.innerHeight;
    const fraction = maxScroll > 0 ? Math.min(1, Math.max(0, scrollTop / maxScroll)) : 0;

    targetFrame = fraction * (TOTAL_FRAMES - 1);

    if (progressBar) progressBar.style.width = `${fraction * 100}%`;

    // Scroll cue fade
    if (scrollCue) {
      scrollCue.classList.toggle('hide', scrollTop > 100);
    }

    // Active nav highlight
    updateActiveNav(scrollTop);
  }

  // ═══════════════════════════════════════════
  // NAV LINK HIGHLIGHT
  // ═══════════════════════════════════════════
  function updateActiveNav(scrollTop) {
    let activeId = 'hero';
    for (let i = sections.length - 1; i >= 0; i--) {
      if (scrollTop >= sections[i].offsetTop - 200) {
        activeId = sections[i].id;
        break;
      }
    }
    navLinks.forEach((link) => {
      link.classList.toggle('active', link.getAttribute('href') === `#${activeId}`);
    });
  }

  // ═══════════════════════════════════════════
  // 60fps LERP ANIMATION LOOP
  // Delta-time normalized for consistent speed
  // ═══════════════════════════════════════════
  let lastTime = 0;

  function animate(timestamp) {
    // Delta time in seconds, capped at 50ms to avoid jumps on tab-switch
    const dt = lastTime ? Math.min((timestamp - lastTime) / 1000, 0.05) : 0.016;
    lastTime = timestamp;

    const diff = targetFrame - currentFrame;

    if (Math.abs(diff) > 0.05) {
      // Dt-normalized exponential ease: ~12x per second catch-up rate
      // This means the frame chases the target at a consistent speed
      // regardless of actual FPS (30fps, 60fps, 120fps all look the same)
      const speed = 1 - Math.pow(0.0001, dt);  // ≈ 0.85 at 60fps
      currentFrame += diff * speed;

      const frameIdx = Math.round(currentFrame);
      drawFrame(frameIdx);
      updateTelemetryUI(frameIdx);
    } else if (Math.abs(diff) > 0.001) {
      // Snap when very close to avoid infinite chase
      currentFrame = targetFrame;
      const frameIdx = Math.round(currentFrame);
      drawFrame(frameIdx);
      updateTelemetryUI(frameIdx);
    }

    requestAnimationFrame(animate);
  }

  // ═══════════════════════════════════════════
  // SMOOTH NAV CLICK HANDLING
  // ═══════════════════════════════════════════
  navLinks.forEach((link) => {
    link.addEventListener('click', (e) => {
      e.preventDefault();
      const el = document.querySelector(link.getAttribute('href'));
      if (el) el.scrollIntoView({ behavior: 'smooth' });
    });
  });

  // ═══════════════════════════════════════════
  // EVENT LISTENERS
  // ═══════════════════════════════════════════
  window.addEventListener('resize', resizeCanvas);
  window.addEventListener('scroll', updateScrollTarget, { passive: true });

  // ═══════════════════════════════════════════
  // INIT
  // ═══════════════════════════════════════════
  resizeCanvas();
  preloadImages();
  updateScrollTarget();
  setupSectionObserver();
  requestAnimationFrame(animate);
});
