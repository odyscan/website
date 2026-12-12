/* ==========================================================================
   Odyssey — landing page interactions (vanilla JS, no dependencies)
   ========================================================================== */
(() => {
  'use strict';

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
  const SVG_NS = 'http://www.w3.org/2000/svg';
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const sleep = (ms) => new Promise((r) => setTimeout(r, reducedMotion ? 0 : ms));

  /* ------------------------------------------------------------------------
     1. HERO — isometric dependency network
     ------------------------------------------------------------------------ */
  const CUBE_R = 88;
  const CORE = 5;
  const cubes = [
    [840, 278], [1062, 405], [1270, 283], [853, 527], [1495, 413], [1287, 535],
    [1719, 543], [1078, 655], [1510, 663], [862, 782], [1302, 785], [1086, 910],
  ];
  const links = [[0, 1], [2, 5], [1, 5], [5, 4], [5, 6], [7, 5], [5, 8], [5, 11], [9, 11], [11, 10]];

  // Each story highlights one partner; `t` is where the alert dot sits on the partner→core line.
  const stories = [
    { partner: 3, t: 0.31 },
    { partner: 6, t: 0.31 },
    { partner: 2, t: 0.42 },
  ];

  const svgEl = (tag, attrs = {}) => {
    const el = document.createElementNS(SVG_NS, tag);
    for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
    return el;
  };

  function buildNetwork() {
    const linkLayer = $('#links');
    const cubeLayer = $('#cubes');
    if (!linkLayer || !cubeLayer) return {};

    const linkEls = links.map(([a, b]) => {
      const [x1, y1] = cubes[a];
      const [x2, y2] = cubes[b];
      const line = svgEl('line', { x1, y1, x2, y2, class: 'link' });
      line.dataset.key = [a, b].sort((m, n) => m - n).join('-');
      linkLayer.appendChild(line);
      return line;
    });

    const h = CUBE_R * Math.sqrt(3) / 2;
    const r = CUBE_R;
    const pt = (x, y) => `${x.toFixed(1)},${y.toFixed(1)}`;

    const order = cubes.map((c, i) => i).sort((a, b) => cubes[a][1] - cubes[b][1]);
    const cubeEls = [];
    order.forEach((i, n) => {
      const [cx, cy] = cubes[i];
      const top = [cx, cy - r], ur = [cx + h, cy - r / 2], lr = [cx + h, cy + r / 2];
      const bot = [cx, cy + r], ll = [cx - h, cy + r / 2], ul = [cx - h, cy - r / 2], c = [cx, cy];

      const wrap = svgEl('g', { class: 'cube-wrap', style: `--d:${(n * 70) + 100}ms` });
      const g = svgEl('g', { class: 'cube' + (i === CORE ? ' cube--core' : '') });
      g.append(
        svgEl('polygon', { class: 'cube__face cube__top', points: [top, ur, c, ul].map((p) => pt(...p)).join(' ') }),
        svgEl('polygon', { class: 'cube__face cube__left', points: [ul, c, bot, ll].map((p) => pt(...p)).join(' ') }),
        svgEl('polygon', { class: 'cube__face cube__right', points: [c, ur, lr, bot].map((p) => pt(...p)).join(' ') }),
      );
      wrap.appendChild(g);
      cubeLayer.appendChild(wrap);
      cubeEls[i] = g;
    });

    return { linkEls, cubeEls };
  }

  function initHero() {
    const { linkEls, cubeEls } = buildNetwork();
    if (!linkEls) return;

    const line = $('#alertLine');
    const dot = $('#alertDot');
    const msgs = $$('.alert-card__msg');
    const dots = $$('.alert-card__dot');
    const card = $('#alertCard');
    const [coreX, coreY] = cubes[CORE];

    let current = -1;
    let dotPos = null;
    let anim = 0;

    const target = (s) => {
      const [px, py] = cubes[s.partner];
      return [px + (coreX - px) * s.t, py + (coreY - py) * s.t];
    };
    const place = ([x, y]) => {
      dot.setAttribute('transform', `translate(${x} ${y})`);
      line.setAttribute('x1', x); line.setAttribute('y1', y);
      line.setAttribute('x2', coreX); line.setAttribute('y2', coreY);
      dotPos = [x, y];
    };

    function show(i) {
      if (i === current) return;
      const s = stories[i];
      current = i;

      msgs.forEach((m, n) => m.classList.toggle('is-active', n === i));
      dots.forEach((d, n) => d.setAttribute('aria-pressed', String(n === i)));
      cubeEls.forEach((c, n) => c.classList.toggle('is-partner', n === s.partner));
      const hideKey = [s.partner, CORE].sort((a, b) => a - b).join('-');
      linkEls.forEach((l) => l.classList.toggle('is-hidden', l.dataset.key === hideKey));

      const to = target(s);
      if (!dotPos || reducedMotion) return place(to);

      // Glide the dot along a curve: retract into the core, then out to the new partner.
      const from = dotPos;
      const start = performance.now();
      const dur = 1100;
      cancelAnimationFrame(anim);
      const step = (now) => {
        const k = Math.min(1, (now - start) / dur);
        const e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
        // Quadratic bezier through a control point near the core.
        const cx = coreX, cy = coreY;
        const x = (1 - e) * (1 - e) * from[0] + 2 * (1 - e) * e * cx + e * e * to[0];
        const y = (1 - e) * (1 - e) * from[1] + 2 * (1 - e) * e * cy + e * e * to[1];
        place([x, y]);
        if (k < 1) anim = requestAnimationFrame(step);
      };
      anim = requestAnimationFrame(step);
    }

    show(0);

    const box = $('.alert-card__box');
    const pauseBtn = $('#storyPause');
    let timer = 0;
    let hovered = false;
    let paused = reducedMotion;
    const schedule = () => {
      clearInterval(timer);
      timer = setInterval(() => {
        if (!paused && !hovered && !document.hidden) change((current + 1) % stories.length, false);
      }, 6000);
    };
    // Screen readers hear a story only when the visitor picked it; the rotation stays silent.
    const change = (i, picked) => {
      box.setAttribute('aria-live', picked ? 'polite' : 'off');
      show(i);
    };
    // Every resume restarts the 6s wait, so a story never changes right after Play or mouse-out.
    const setPaused = (p) => {
      paused = p;
      pauseBtn.textContent = p ? 'Play' : 'Pause';
      schedule();
    };
    pauseBtn.addEventListener('click', () => setPaused(!paused));
    dots.forEach((d, n) => d.addEventListener('click', () => { change(n, true); schedule(); }));
    // Mouse only: a tap also "enters" the card and would never leave it.
    card.addEventListener('pointerenter', (e) => { hovered = e.pointerType === 'mouse'; });
    card.addEventListener('pointerleave', () => { hovered = false; schedule(); });
    setPaused(paused);

    // Draw the hand-drawn annotations once the hero is loaded.
    requestAnimationFrame(() => $('#heroSvg').classList.add('is-drawn'));

    // Crop the viewBox on small screens so the network stays legible.
    const svg = $('#heroSvg');
    const mq = window.matchMedia('(max-width: 820px)');
    const fit = () => svg.setAttribute('viewBox', mq.matches ? '720 170 1150 860' : '120 140 1780 880');
    mq.addEventListener('change', fit);
    fit();
  }

  /* ------------------------------------------------------------------------
     2. Topographic contour background (Perlin noise + marching squares)
     ------------------------------------------------------------------------ */
  function makeNoise(seed = 7) {
    const p = new Uint8Array(512);
    const perm = [...Array(256).keys()];
    let s = seed;
    const rand = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    for (let i = 255; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [perm[i], perm[j]] = [perm[j], perm[i]];
    }
    for (let i = 0; i < 512; i++) p[i] = perm[i & 255];
    const fade = (t) => t * t * t * (t * (t * 6 - 15) + 10);
    const lerp = (a, b, t) => a + t * (b - a);
    const grad = (h, x, y) => {
      switch (h & 3) {
        case 0: return x + y;
        case 1: return -x + y;
        case 2: return x - y;
        default: return -x - y;
      }
    };
    return (x, y) => {
      const X = Math.floor(x) & 255, Y = Math.floor(y) & 255;
      x -= Math.floor(x); y -= Math.floor(y);
      const u = fade(x), v = fade(y);
      const a = p[X] + Y, b = p[X + 1] + Y;
      return lerp(
        lerp(grad(p[a], x, y), grad(p[b], x - 1, y), u),
        lerp(grad(p[a + 1], x, y - 1), grad(p[b + 1], x - 1, y - 1), u),
        v,
      );
    };
  }

  function initContours() {
    const canvas = $('#contours');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const noise = makeNoise(11);

    function draw() {
      const w = canvas.clientWidth;
      const hgt = canvas.clientHeight;
      if (!w || !hgt) return;
      // Stay under 4096 device px tall: larger canvases lose GPU acceleration on many phones
      // and each draw then blocks the page for ~200ms. Faint masked lines hide the lower resolution.
      const dpr = Math.min(window.devicePixelRatio || 1, 2, 4096 / hgt);
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(hgt * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, hgt);

      const step = w < 700 ? 8 : 10;
      const cols = Math.ceil(w / step) + 1;
      const rows = Math.ceil(hgt / step) + 1;
      const field = new Float32Array(cols * rows);

      // A "valley" running down the centre column, roughened by fractal noise.
      const cx = w / 2;
      const sx = Math.max(220, w * 0.2);
      const scale = 1 / 520;
      for (let j = 0; j < rows; j++) {
        for (let i = 0; i < cols; i++) {
          const x = i * step, y = j * step;
          const n = noise(x * scale, y * scale) + 0.5 * noise(x * scale * 2.1 + 9, y * scale * 2.1 + 3)
                  + 0.25 * noise(x * scale * 4.3 + 21, y * scale * 4.3 + 17);
          const dx = (x - cx) / sx;
          const valley = Math.exp(-dx * dx) * (0.55 + 0.25 * Math.sin(y / 260));
          field[j * cols + i] = n - valley;
        }
      }

      // Purple glow focused around the middle of the section, faint grey elsewhere.
      const grad = ctx.createRadialGradient(cx, hgt * 0.42, 0, cx, hgt * 0.42, Math.max(w, hgt) * 0.45);
      grad.addColorStop(0, 'rgba(84, 66, 210, 0.75)');
      grad.addColorStop(0.4, 'rgba(52, 44, 140, 0.35)');
      grad.addColorStop(1, 'rgba(255, 255, 255, 0.028)');
      ctx.strokeStyle = grad;
      ctx.lineWidth = 1.3;
      ctx.lineJoin = 'round';

      const LEVELS = 26;
      const min = -1.6, max = 1.2;
      for (let l = 1; l < LEVELS; l++) {
        const iso = min + (max - min) * (l / LEVELS);
        ctx.beginPath();
        for (let j = 0; j < rows - 1; j++) {
          for (let i = 0; i < cols - 1; i++) {
            const a = field[j * cols + i], b = field[j * cols + i + 1];
            const c = field[(j + 1) * cols + i + 1], d = field[(j + 1) * cols + i];
            const idx = (a > iso) | ((b > iso) << 1) | ((c > iso) << 2) | ((d > iso) << 3);
            if (idx === 0 || idx === 15) continue;
            const x = i * step, y = j * step;
            const top = [x + step * (iso - a) / (b - a), y];
            const right = [x + step, y + step * (iso - b) / (c - b)];
            const bottom = [x + step * (iso - d) / (c - d), y + step];
            const left = [x, y + step * (iso - a) / (d - a)];
            const seg = (p, q) => { ctx.moveTo(p[0], p[1]); ctx.lineTo(q[0], q[1]); };
            switch (idx) {
              case 1: case 14: seg(left, top); break;
              case 2: case 13: seg(top, right); break;
              case 3: case 12: seg(left, right); break;
              case 4: case 11: seg(right, bottom); break;
              case 6: case 9: seg(top, bottom); break;
              case 7: case 8: seg(left, bottom); break;
              case 5: seg(left, top); seg(right, bottom); break;
              case 10: seg(top, right); seg(left, bottom); break;
            }
          }
        }
        ctx.stroke();
      }
    }

    let lastW = 0;
    let raf = 0;
    const redraw = () => {
      // Ignore height-only resizes (mobile URL bar, font swap): CSS stretches the bitmap, which is invisible here.
      if (canvas.clientWidth === lastW) return;
      lastW = canvas.clientWidth;
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(draw);
    };
    // Start after web fonts settle the layout, so the canvas is drawn once instead of twice.
    (document.fonts?.ready ?? Promise.resolve()).then(() => new ResizeObserver(redraw).observe(canvas.parentElement));
  }

  /* ------------------------------------------------------------------------
     3. Install command: OS switch + copy
     ------------------------------------------------------------------------ */
  function initInstall() {
    const cmd = $('#installCmd');
    const copy = $('#installCopy');
    const tabs = $$('.install .switch button');

    const pick = (tab) => {
      tabs.forEach((t) => t.setAttribute('aria-pressed', String(t === tab)));
      cmd.textContent = tab.dataset.cmd;
      cmd.dataset.prompt = tab.dataset.prompt;
    };
    tabs.forEach((t) => t.addEventListener('click', () => pick(t)));
    if (/Windows/.test(navigator.userAgent)) pick(tabs[1]);

    copy.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(cmd.textContent);
        copy.textContent = 'Copied';
        setTimeout(() => { copy.textContent = 'Copy'; }, 2000);
      } catch {
        // No clipboard access (old browser, plain http): select the text so Ctrl+C works.
        getSelection().selectAllChildren(cmd);
      }
    });
  }

  /* ------------------------------------------------------------------------
     4. Terminal demo: replays the captures at the end of index.html
     ------------------------------------------------------------------------ */
  function initDemo() {
    const out = $('#demoOut');
    const tabs = $$('#demoTabs button');
    const next = $('#demoNext');
    if (!out || !tabs.length) return;

    const steps = tabs.map((_, i) => $$(`script[data-tab="${i}"]`));
    const add = (cls, text = '') => {
      const el = document.createElement('div');
      el.className = cls;
      el.textContent = text;
      out.appendChild(el);
      return el;
    };
    let current = 0;
    let run = 0;

    async function play(i) {
      const me = ++run; // a newer play() cancels this one
      autoStart.disconnect(); // a tab the visitor picked wins over the automatic start
      current = i;
      tabs.forEach((t, n) => t.setAttribute('aria-pressed', String(n === i)));
      next.hidden = i === tabs.length - 1;
      if (!next.hidden) next.textContent = `Next: ${tabs[i + 1].textContent}`;
      out.textContent = '';

      for (const step of steps[i]) {
        const cmd = add('term__cmd');
        for (const ch of step.dataset.cmd) {
          cmd.textContent += ch;
          await sleep(28);
          if (me !== run) return;
        }
        await sleep(350);
        if (me !== run) return;

        const body = add('term__out' + ('wrap' in step.dataset ? ' is-wrap' : ''));
        for (const line of step.textContent.replace(/^\n|\n$/g, '').split('\n')) {
          body.append(line + '\n');
          if (!reducedMotion) out.scrollTop = out.scrollHeight;
          await sleep(18);
          if (me !== run) return;
        }
        if (step.dataset.more) {
          const more = document.createElement('span');
          more.className = 'term__more';
          more.textContent = step.dataset.more;
          body.append(more);
        }
      }
      add('term__cursor-line').innerHTML = '<span class="term__cursor"></span>';
      if (!reducedMotion) out.scrollTop = out.scrollHeight;
    }

    tabs.forEach((t, n) => t.addEventListener('click', () => play(n)));
    $('#demoReplay').addEventListener('click', () => play(current));
    next.addEventListener('click', () => play(current + 1));

    const autoStart = new IntersectionObserver(([en]) => {
      if (en.isIntersecting) play(0);
    }, { threshold: 0.4 });
    autoStart.observe(out);
  }

  /* ------------------------------------------------------------------------
     5. Boarding dialog
     ------------------------------------------------------------------------ */
  const dialog = $('#boardDialog');

  // Opening/closing only; the form inside is handled by subscribe.js.
  function initBoarding() {
    if (!dialog) return;
    $('#boardBtn')?.addEventListener('click', () => dialog.showModal());
    $$('[data-close]', dialog).forEach((b) => b.addEventListener('click', () => dialog.close()));
    dialog.addEventListener('click', (e) => { if (e.target === dialog) dialog.close(); });

    // Links to /#design-partner (docs, emails) open the form directly.
    const openFromHash = () => { if (location.hash === '#design-partner' && !dialog.open) dialog.showModal(); };
    openFromHash();
    window.addEventListener('hashchange', openFromHash);
    // Drop the hash on close so the same link opens the dialog again.
    dialog.addEventListener('close', () => {
      if (location.hash === '#design-partner') history.replaceState(null, '', location.pathname + location.search);
    });
  }

  /* ------------------------------------------------------------------------
     6. Scroll effects: reveals, nav state, chart ship
     ------------------------------------------------------------------------ */
  function initScroll() {
    // Reveal on scroll
    const revealIO = new IntersectionObserver((entries) => {
      entries.forEach((en) => {
        if (!en.isIntersecting) return;
        en.target.classList.add('is-visible');
        revealIO.unobserve(en.target);
      });
    }, { threshold: 0.15, rootMargin: '0px 0px -40px 0px' });
    $$('.reveal').forEach((el, i) => {
      if (el.parentElement.classList.contains('features__grid')) el.style.transitionDelay = `${(i % 3) * 120}ms`;
      revealIO.observe(el);
    });

    // Draw signature when visible
    const sig = $('.signature');
    if (sig) {
      const sigIO = new IntersectionObserver(([en]) => {
        if (en.isIntersecting) { sig.classList.add('is-drawn'); sigIO.disconnect(); }
      }, { threshold: 0.6 });
      sigIO.observe(sig);
    }

    // Highlight current nav section
    const navLinks = $$('.nav__links a');
    const sectIO = new IntersectionObserver((entries) => {
      entries.forEach((en) => {
        const link = navLinks.find((a) => a.getAttribute('href') === '#' + en.target.id);
        if (link) link.classList.toggle('is-current', en.isIntersecting);
      });
    }, { rootMargin: '-45% 0px -45% 0px' });
    ['install', 'platform'].forEach((id) => { const s = document.getElementById(id); if (s) sectIO.observe(s); });

    // Footer chart: longitude ticks + ship sailing toward Ithaca as you scroll
    const ruler = $('#ruler');
    const ship = $('#ship');
    const LON_START = 14, LON_END = 20.72;
    const toPct = (lon) => 4 + (lon - LON_START) * (92 / (LON_END - LON_START));
    for (let lon = 14; lon <= 20; lon++) {
      const t = document.createElement('div');
      t.className = 'chart__tick';
      t.style.left = toPct(lon) + '%';
      t.innerHTML = `<span>${lon}°E</span>`;
      ruler.appendChild(t);
    }

    const nav = $('.nav');
    let ticking = false;
    const onScroll = () => {
      ticking = false;
      const max = document.documentElement.scrollHeight - innerHeight;
      const p = max > 0 ? Math.min(1, scrollY / max) : 0;
      ship.style.left = toPct(LON_START + p * (LON_END - LON_START)) + '%';
      nav.classList.toggle('is-scrolled', scrollY > 10);
    };
    addEventListener('scroll', () => {
      if (!ticking) { ticking = true; requestAnimationFrame(onScroll); }
    }, { passive: true });
    onScroll();
  }

  /* ------------------------------------------------------------------------
     7. Scroll-driven dividers (vanilla port of the GSAP ScrollTrigger demo)
        Progress runs 0 → 1 while the divider travels from the bottom of the
        viewport to 30% from the top, then eases toward it like `scrub: 1.1`.
     ------------------------------------------------------------------------ */
  function initDividers() {
    const items = $$('.divider').map((d) => {
      const [left, right] = $$('.divider__cube', d);
      return { d, wrap: $('.divider__cubes', d), line: $('.divider__line', d), left, right, current: 0, target: 0 };
    });
    if (!items.length) return;

    const SCRUB = 1.1; // seconds to catch up with the scroll position
    const clamp01 = (v) => Math.min(1, Math.max(0, v));

    const progressOf = (wrap) => {
      const top = wrap.getBoundingClientRect().top;
      const start = innerHeight;        // 'top bottom'
      // 'top 30%' — but a divider near the end of the page may never get that high,
      // so finish no later than where it sits when the page is fully scrolled.
      const maxScroll = document.documentElement.scrollHeight - innerHeight;
      const topAtMaxScroll = top + scrollY - maxScroll;
      const end = Math.min(start - 1, Math.max(innerHeight * 0.3, topAtMaxScroll + 40));
      return clamp01((start - top) / (start - end));
    };

    function apply(it) {
      const p = it.current;
      const dist = it.wrap.clientWidth / 2 - 40; // edge → just short of centre
      let lx = 0, rx = 0, rot = 0;
      switch (it.d.dataset.variant) {
        case 'inward':
          lx = dist * p; rx = -dist * p; break;
        case 'rotate':
          lx = dist * (1 - p); rx = -dist * (1 - p); rot = 180 * (1 - p); break;
        case 'draw':
          it.line.style.transform = `translateY(-50%) scaleX(${p})`;
          lx = dist * (1 - p); rx = -dist * (1 - p); break;
        default: // 'outward'
          lx = dist * (1 - p); rx = -dist * (1 - p);
      }
      it.left.style.transform = `translateX(${lx}px) rotate(${-rot}deg)`;
      it.right.style.transform = `translateX(${rx}px) rotate(${rot}deg)`;
    }

    let raf = 0;
    let last = 0;
    function tick(now) {
      const dt = last ? (now - last) / 1000 : 0.016;
      last = now;
      // Exponential smoothing; ~95% caught up after SCRUB seconds.
      const k = reducedMotion ? 1 : 1 - Math.exp(-dt * 3 / SCRUB);
      let moving = false;
      items.forEach((it) => {
        it.target = progressOf(it.wrap);
        it.current += (it.target - it.current) * k;
        if (Math.abs(it.target - it.current) < 0.0005) it.current = it.target;
        else moving = true;
        apply(it);
      });
      raf = moving ? requestAnimationFrame(tick) : 0;
      if (!moving) last = 0;
    }
    const kick = () => { if (!raf) raf = requestAnimationFrame(tick); };

    addEventListener('scroll', kick, { passive: true });
    addEventListener('resize', kick);
    // Start in sync with the current scroll position (no catch-up on load).
    items.forEach((it) => { it.current = it.target = progressOf(it.wrap); apply(it); });
  }

  /* ------------------------------------------------------------------------
     Boot
     ------------------------------------------------------------------------ */
  // Each feature boots independently so one missing element can't take down the rest.
  [initHero, initContours, initInstall, initDemo, initBoarding, initScroll, initDividers].forEach((init) => {
    try { init(); } catch (err) { console.error(`[odyssey] ${init.name} failed:`, err); }
  });
})();
