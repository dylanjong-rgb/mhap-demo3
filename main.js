/* MHAP · Demo 3 homepage motion and interaction. No libraries.
   Intro timeline follows the reference site's timings (seconds):
   0.99 wipe starts · 1.49 photos fade in · 1.92 curtain removed · 2.06 ribbons draw · 2.73 copy fades in. */
(() => {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => [...c.querySelectorAll(s)];
  const body = document.body;
  const ease = {
    none: 'linear',
    quadOut: 'cubic-bezier(0.25, 0.46, 0.45, 0.94)',
    power2Out: 'cubic-bezier(0.215, 0.61, 0.355, 1)',
  };
  const anim = (el, frames, o) => el && el.animate(frames, { fill: 'both', ...o });

  /* ---------- Intro ---------- */
  const intro = $('.intro');
  const staff = $('.hero__staff');
  const figs = staff ? $$('figure', staff) : [];
  const copy = [$('.hero__copy'), $('.hero__slogan')];
  const lines = {
    yellow: { el: $('.l-yellow'), delay: .0, dur: .41, from: 1 },
    sky1: { el: $('.l-sky1'), delay: .04, dur: 1.67, from: -1 },
    sky2: { el: $('.l-sky2'), delay: .43, dur: .6, from: 1 },
  };

  function finishIntro() {
    intro && intro.remove();
    figs.forEach(f => (f.style.opacity = 1));
    Object.values(lines).forEach(l => (l.el.style.strokeDashoffset = 0));
    copy.forEach(c => { c.style.opacity = 1; c.style.transform = 'none'; });
    body.classList.remove('is-intro');
  }

  function playIntro() {
    if (reduce) return finishIntro();
    try { sessionStorage.setItem('mhap-intro-seen', '1'); } catch (e) {}
    body.classList.add('is-intro');
    const ms = s => s * 1000;
    const wipe = $('.intro__wipe');
    // brush draws across the curtain, then widens until the whole screen is open
    anim(wipe, [{ strokeDashoffset: 1, strokeWidth: 188 }, { strokeDashoffset: 0, strokeWidth: 543 }], { duration: ms(.67), delay: ms(.99), easing: ease.none });
    anim(wipe, [{ strokeWidth: 543 }, { strokeWidth: 1100 }], { duration: ms(.26), delay: ms(.99 + .67), easing: ease.none, fill: 'forwards' });
    anim($('.intro__logo'), [{ opacity: 1 }, { opacity: 0 }], { duration: ms(.23), delay: ms(.99 + .28), easing: ease.none });
    setTimeout(() => { intro.remove(); body.classList.remove('is-intro'); }, ms(1.92 + .2));
    // photos fade in, 0.1s apart
    figs.forEach((f, i) => anim(f, [{ opacity: 0 }, { opacity: 1 }], { duration: ms(.6), delay: ms(1.49 + (i % 8) * .1), easing: ease.none }));
    // ribbons draw, then thicken slightly
    Object.values(lines).forEach(l => {
      const w = parseFloat(l.el.getAttribute('stroke-width'));
      anim(l.el, [{ strokeDashoffset: l.from }, { strokeDashoffset: 0 }], { duration: ms(l.dur), delay: ms(2.06 + l.delay), easing: ease.power2Out });
      anim(l.el, [{ strokeWidth: w * .85 }, { strokeWidth: w }], { duration: ms(.3), delay: ms(2.06 + l.delay), easing: ease.none });
    });
    // headline and slogan
    copy.forEach(c => anim(c, [{ opacity: 0, transform: 'translateY(9px)' }, { opacity: 1, transform: 'none' }], { duration: ms(.47), delay: ms(2.73), easing: ease.none }));
    setTimeout(startMarquee, ms(2.1));
  }

  // photo strip drifts left forever (120s a loop), cloned so it never runs out
  function startMarquee() {
    if (reduce || !staff) return;
    const set = figs.length;
    figs.forEach(f => { const c = f.cloneNode(true); c.style.opacity = 1; staff.appendChild(c); });
    const step = () => $$('figure', staff)[set].offsetLeft - figs[0].offsetLeft;
    let width = step();
    let x = 0, last = performance.now();
    const tick = now => {
      x -= (now - last) * (width / 120000);
      last = now;
      if (-x >= width) x += width;
      staff.style.transform = `translate3d(${x}px,0,0)`;
      requestAnimationFrame(tick);
    };
    addEventListener('resize', () => { width = step(); });
    requestAnimationFrame(tick);
  }

  /* ---------- Hero fits the window (2026-12-11) ---------- */
  // From 641px the hero is one window tall with the headline, buttons and slogan at its foot (style.css).
  // The photos take the height that is left (150–360px, and at most 30% of the window width), so the whole hero shows without scrolling.
  const hero = $('.hero');
  const fitHero = () => {
    if (!hero || !staff || !copy[0] || !copy[1]) return;
    if (innerWidth <= 640) { hero.style.removeProperty('--ph'); return; }
    const px = (el, p) => parseFloat(getComputedStyle(el)[p]) || 0;
    const used = px(hero, 'paddingTop') + px(hero, 'paddingBottom') + px(staff, 'paddingTop') + px(staff, 'marginBottom')
      + copy[0].offsetHeight + copy[1].offsetHeight + px(copy[1], 'marginTop');
    const ph = Math.max(150, Math.min(360, innerWidth * 0.3, (innerHeight - used) / 1.39)); // photo + the lower row's offset (0.385 of it), rounded up
    hero.style.setProperty('--ph', `${Math.floor(ph)}px`);
  };
  fitHero();
  addEventListener('resize', fitHero);
  if ('ResizeObserver' in window && copy[0]) { const ro = new ResizeObserver(fitHero); copy.forEach(c => c && ro.observe(c)); }
  if (document.fonts) document.fonts.ready.then(fitHero);

  // The intro plays once per visit (tab session). Later loads, such as a language switch, open on the finished hero.
  const whenLoaded = fn => (document.readyState === 'complete' ? fn() : addEventListener('load', fn, { once: true }));
  // inner pages have no intro and no photo strip
  if (!staff) {}
  else if (document.documentElement.classList.contains('intro-seen')) {
    finishIntro();
    whenLoaded(startMarquee);
  } else whenLoaded(playIntro);

  /* ---------- Language switch keeps the reader's place ---------- */
  // Each language is its own URL (?lang=), so switching reloads the page. Before leaving, remember which
  // section is at the top of the screen and how far into it; the new page scrolls back to the same spot.
  const blocks = () => $$('main > section, footer');
  $$('[data-set-lang]').forEach(a => a.addEventListener('click', () => {
    const y = scrollY + innerHeight * 0.25;
    const list = blocks();
    const i = Math.max(0, list.findIndex(b => b.offsetTop + b.offsetHeight > y));
    const r = (y - list[i].offsetTop) / list[i].offsetHeight;
    try { sessionStorage.setItem('mhap-lang-place', JSON.stringify({ i, r: Math.min(Math.max(r, 0), 1) })); } catch (e) {}
  }));
  let place = null;
  try { place = JSON.parse(sessionStorage.getItem('mhap-lang-place')); sessionStorage.removeItem('mhap-lang-place'); } catch (e) {}
  if (place) {
    if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
    const restore = () => {
      const b = blocks()[place.i];
      if (b) scrollTo({ top: Math.max(0, b.offsetTop + place.r * b.offsetHeight - innerHeight * 0.25), behavior: 'instant' });
    };
    restore();
    whenLoaded(restore); // again once images and fonts have settled the layout
  }

  /* ---------- Header: hide on scroll down, show on scroll up. Back-to-top button after the first screen ---------- */
  const showTop = () => body.classList.toggle('show-top', scrollY > innerHeight * 0.8);
  showTop();
  let lastY = 0, ticking = false;
  addEventListener('scroll', () => {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => {
      const y = scrollY;
      body.classList.toggle('is-scrolled', y > 300);
      showTop();
      if (y <= 0) body.classList.remove('scrollDown', 'scrollUp');
      else if (y > lastY && y >= innerHeight / 2) { body.classList.add('scrollDown'); body.classList.remove('scrollUp'); }
      else if (y < lastY) { body.classList.remove('scrollDown'); body.classList.add('scrollUp'); }
      lastY = y;
      ticking = false;
    });
  }, { passive: true });

  /* ---------- Mega menu ----------
     A top item is a button: it opens its panel (mouse hover, click/tap, or Enter/Space) and never
     leaves the page. The pages themselves are the links inside the panel. */
  const hd = $('.hd');
  const triggers = $$('[data-mega]', $('.hd__nav'));
  const panels = $$('.mega__panel');
  const panelOf = t => panels.find(p => p.dataset.mega === t.dataset.mega);
  let openedAt = 0;
  const closeMega = () => {
    triggers.forEach(t => { t.classList.remove('is-active'); t.setAttribute('aria-expanded', 'false'); });
    panels.forEach(p => { p.classList.remove('is-active'); p.setAttribute('aria-hidden', 'true'); });
    body.classList.remove('is-mega-open');
  };
  const openMega = t => {
    const p = panelOf(t);
    if (t.getAttribute('aria-expanded') !== 'true') openedAt = performance.now();
    triggers.forEach(x => { x.classList.toggle('is-active', x === t); x.setAttribute('aria-expanded', String(x === t)); });
    panels.forEach(x => { const on = x === p; x.classList.toggle('is-active', on); x.setAttribute('aria-hidden', on ? 'false' : 'true'); });
    body.classList.add('is-mega-open');
  };
  const canHover = matchMedia('(hover: hover)').matches;
  triggers.forEach((t, i) => {
    if (canHover) t.addEventListener('mouseenter', () => openMega(t));
    t.addEventListener('click', e => {
      const open = t.getAttribute('aria-expanded') === 'true';
      // a click right after hover-open keeps the panel open instead of closing it again
      if (open && performance.now() - openedAt > 400) return closeMega();
      openMega(t);
      // opened from the keyboard: move into the panel so its links come next
      // (after a short delay: the panel is not focusable until its fade-in has started)
      if (e.detail === 0) { const first = $('a', panelOf(t)); if (first) setTimeout(() => first.focus(), 40); }
    });
    // inside a panel, Tab past the last link goes on to the next menu button, Shift+Tab from the first goes back
    const links = $$('a', panelOf(t));
    panelOf(t).addEventListener('keydown', e => {
      if (e.key !== 'Tab') return;
      if (!e.shiftKey && document.activeElement === links[links.length - 1]) {
        e.preventDefault(); closeMega(); (triggers[i + 1] || t).focus();
      } else if (e.shiftKey && document.activeElement === links[0]) {
        e.preventDefault(); t.focus();
      }
    });
  });
  hd.addEventListener('mouseleave', () => { if (canHover) closeMega(); });
  $$('.hd__logo, .hd__tools').forEach(el => el.addEventListener('mouseenter', closeMega));
  hd.addEventListener('focusout', e => { if (e.relatedTarget && !hd.contains(e.relatedTarget)) closeMega(); });
  document.addEventListener('click', e => { if (!hd.contains(e.target)) closeMega(); });
  addEventListener('keydown', e => {
    if (e.key !== 'Escape') return;
    const t = triggers.find(x => x.getAttribute('aria-expanded') === 'true');
    closeMega(); closeNav();
    if (t && hd.contains(document.activeElement)) t.focus();
  });

  /* ---------- Mobile menu ---------- */
  const menuBtn = $('.hd__menu');
  const closeNav = () => { body.classList.remove('is-nav-open'); menuBtn.setAttribute('aria-expanded', 'false'); menuBtn.setAttribute('aria-label', t('開啟選單')); };
  menuBtn.addEventListener('click', () => {
    const open = !body.classList.contains('is-nav-open');
    body.classList.toggle('is-nav-open', open);
    menuBtn.setAttribute('aria-expanded', String(open));
    menuBtn.setAttribute('aria-label', t(open ? '關閉選單' : '開啟選單'));
  });

  /* ---------- Text size ---------- */
  // remembered between visits and across languages
  const setSize = v => {
    document.documentElement.dataset.size = v;
    $$('button[data-size]').forEach(x => x.setAttribute('aria-pressed', String(x.dataset.size === v)));
    try { localStorage.setItem('mhap-size', v); } catch (e) {}
  };
  $$('button[data-size]').forEach(b => b.addEventListener('click', () => setSize(b.dataset.size)));
  try { const saved = localStorage.getItem('mhap-size'); if (saved) setSize(saved); } catch (e) {}

  /* ---------- Links: showcase only. Click gives feedback but does not leave the page ---------- */
  document.addEventListener('click', e => {
    const a = e.target.closest('a, button.btn');
    if (!a) return;
    const r = a.getBoundingClientRect();
    if (a.matches('.btn, .tile, .expert, .row, .mega__item, .story, .topic, .hd__nav a, .icon-btn')) {
      const s = Math.max(r.width, r.height) * 2.2;
      const dot = document.createElement('span');
      dot.className = 'ripple';
      dot.style.cssText = `width:${s}px;height:${s}px;left:${e.clientX - r.left - s / 2}px;top:${e.clientY - r.top - s / 2}px`;
      if (getComputedStyle(a).position === 'static') a.style.position = 'relative';
      a.style.overflow = 'hidden';
      a.appendChild(dot);
      setTimeout(() => dot.remove(), 650);
    }
    if (a.tagName === 'A' && a.getAttribute('href') === '#') e.preventDefault();
    if (a.closest('.mnav')) closeNav();
  });

  /* ---------- Reveal system (one set of rules for every section) ---------- */
  $$('[data-stagger]').forEach(g => [...g.children].forEach((c, i) => c.style.setProperty('--i', i)));
  const reveal = $$('.sh, [data-stagger], [data-fade], [data-img], .report__vertical');
  if (reduce || !('IntersectionObserver' in window)) reveal.forEach(el => el.classList.add('is-in'));
  else {
    const io = new IntersectionObserver(entries => entries.forEach(en => {
      if (!en.isIntersecting) return;
      en.target.classList.add('is-in');
      io.unobserve(en.target);
    }), { rootMargin: '0px 0px -12% 0px' });
    reveal.forEach(el => io.observe(el));
  }

  // vertical title: characters fall in, second column after the first
  $$('.report__vertical p').forEach(p => {
    const col = +p.dataset.col;
    // Chinese falls in character by character; English word by word so words never break
    const parts = MHAP_LANG === 'en' ? p.textContent.split(/(\s+)/) : [...p.textContent];
    let i = 0;
    p.innerHTML = parts.map(ch => /^\s+$/.test(ch) ? ' ' : `<span style="--c:${i++};--col:${col * .35}s">${ch}</span>`).join('');
  });

  /* ---------- Scroll-scrubbed statement: characters go from 40% to full ---------- */
  const scrubs = $$('.type-scrub').map(el => {
    el.setAttribute('aria-label', el.textContent);
    el.innerHTML = [...el.textContent].map(ch => `<span aria-hidden="true">${ch}</span>`).join('');
    return { el, chars: $$('span', el) };
  });
  const reportImg = $('.report__bg img');

  const onScroll = () => {
    const vh = innerHeight;
    scrubs.forEach(({ el, chars }) => {
      const r = el.getBoundingClientRect();
      // fully clear by the time the title's top reaches the middle of the screen
      const p = Math.min(1, Math.max(0, (vh * .95 - r.top) / (vh * .4)));
      const n = Math.round(p * chars.length);
      chars.forEach((c, i) => c.classList.toggle('on', i < n));
    });
    if (reportImg) {
      const r = reportImg.closest('.report').getBoundingClientRect();
      const p = Math.min(1, Math.max(0, (vh - r.top) / (vh + r.height)));
      reportImg.style.setProperty('--s', (1.12 - p * .12).toFixed(4));
    }
  };
  if (reduce) scrubs.forEach(s => s.chars.forEach(c => c.classList.add('on')));
  else { addEventListener('scroll', onScroll, { passive: true }); onScroll(); }

  /* ---------- Numbers count up once ---------- */
  const counters = $$('[data-count]');
  if (!reduce && 'IntersectionObserver' in window) {
    counters.forEach(c => (c.textContent = '0'));
    const cio = new IntersectionObserver(entries => entries.forEach(en => {
      if (!en.isIntersecting) return;
      const el = en.target, to = +el.dataset.count, t0 = performance.now();
      const run = now => {
        const p = Math.min(1, (now - t0) / 800);
        el.textContent = Math.round(to * (1 - Math.pow(1 - p, 3)));
        if (p < 1) requestAnimationFrame(run);
      };
      requestAnimationFrame(run);
      cio.unobserve(el);
    }), { rootMargin: '0px 0px -15% 0px' });
    counters.forEach(c => cio.observe(c));
  }

  /* ---------- Stories: full-width row that moves on its own every few seconds,
     pops the photo coming in, and can be dragged. Pauses on hover, focus or the pause button. ---------- */
  const track = $('.carousel__track');
  if (track) {
    const originals = [...track.children];
    const total = originals.length;
    // copies before and after so the row is always full from edge to edge
    const copy = () => originals.map(li => {
      const c = li.cloneNode(true);
      c.setAttribute('aria-hidden', 'true');
      $$('a', c).forEach(a => (a.tabIndex = -1));
      return c;
    });
    for (let k = 0; k < 2; k++) copy().reverse().forEach(c => track.prepend(c));
    for (let k = 0; k < 3; k++) copy().forEach(c => track.appendChild(c));
    const items = () => [...track.children];
    const base = total * 2;                 // first original
    let index = base;
    let dragX = 0;
    const cur = $('[data-current]');
    const stepW = () => items()[1].offsetLeft - items()[0].offsetLeft;
    const place = (animate = true) => {
      track.style.transition = animate ? '' : 'none';
      track.style.transform = `translate3d(${-index * stepW() + dragX}px,0,0)`;
      if (!animate) track.offsetWidth;
      cur.textContent = ((index - base) % total + total) % total + 1;
    };
    const pop = () => {
      if (reduce) return;
      const visible = Math.ceil(track.parentElement.clientWidth / stepW());
      const li = items()[index + visible - 1];
      const media = li && $('.story__media', li);
      if (!media) return;
      anim($('.story__photo', media), [{ opacity: 0, transform: 'translateY(24px) scale(.9)' }, { opacity: 1, transform: 'translateY(-4px) scale(1.02)', offset: .7 }, { opacity: 1, transform: 'none' }], { duration: 800, easing: 'cubic-bezier(.175,.885,.32,1.275)', fill: 'none' });
      anim($('.story__blob', media), [{ transform: 'scale(.4)' }, { transform: 'scale(1.1)', offset: .7 }, { transform: 'scale(1)' }], { duration: 800, delay: 120, easing: 'cubic-bezier(.175,.885,.32,1.275)', fill: 'backwards' });
    };
    const go = dir => { index += dir; place(); if (dir > 0) setTimeout(pop, 250); };
    track.addEventListener('transitionend', e => {
      if (e.target !== track) return;
      if (index >= base + total) { index -= total; place(false); }
      if (index < base) { index += total; place(false); }
    });
    $$('.arrows [data-dir]').forEach(b => b.addEventListener('click', () => { go(+b.dataset.dir); restart(); }));
    addEventListener('resize', () => place(false));
    place(false);

    // autoplay every 4 seconds, only while the stories are on screen.
    // It walks 1 → 2 → 3, then back 3 → 2 → 1, instead of running on forever.
    const pauseBtn = $('.carousel__pause');
    let timer = null, userPaused = reduce, hover = false, inView = false, seen = false, dir = 1;
    const pos = () => ((index - base) % total + total) % total;
    const tick = () => {
      if (pos() === total - 1) dir = -1;
      if (pos() === 0) dir = 1;
      go(dir);
    };
    const restart = () => {
      clearInterval(timer);
      if (!userPaused && !hover && inView) timer = setInterval(tick, 4000);
    };
    new IntersectionObserver(([e]) => {
      inView = e.isIntersecting;
      // the first time the reader reaches the stories, start from story 1
      if (inView && !seen) { seen = true; index = base; dir = 1; place(false); }
      restart();
    }, { threshold: .35 }).observe(track.parentElement);
    const setPaused = v => {
      userPaused = v;
      pauseBtn.setAttribute('aria-pressed', String(v));
      pauseBtn.setAttribute('aria-label', t(v ? '播放故事輪播' : '暫停故事輪播'));
      $('use', pauseBtn).setAttribute('href', v ? 'icons.svg#play-circle' : '#i-pause');
      restart();
    };
    pauseBtn.addEventListener('click', () => setPaused(!userPaused));
    const area = $('.carousel');
    area.addEventListener('mouseenter', () => { hover = true; restart(); });
    area.addEventListener('mouseleave', () => { hover = false; restart(); });
    area.addEventListener('focusin', () => { hover = true; restart(); });
    area.addEventListener('focusout', () => { hover = false; restart(); });
    setPaused(userPaused);

    // drag with mouse or finger
    let startX = 0, dragging = false, moved = false;
    track.addEventListener('pointerdown', e => {
      if (e.button !== 0) return;
      dragging = true; moved = false; startX = e.clientX;
      track.setPointerCapture(e.pointerId);
      track.classList.add('is-dragging');
      clearInterval(timer);
    });
    track.addEventListener('pointermove', e => {
      if (!dragging) return;
      dragX = e.clientX - startX;
      if (Math.abs(dragX) > 6) moved = true;
      place(false);
    });
    const end = () => {
      if (!dragging) return;
      dragging = false;
      track.classList.remove('is-dragging');
      const n = Math.round(-dragX / stepW());
      dragX = 0;
      index += n;
      place();
      if (n === 0) track.dispatchEvent(new Event('transitionend'));
      restart();
    };
    track.addEventListener('pointerup', end);
    track.addEventListener('pointercancel', end);
    // a drag should not open the card
    track.addEventListener('click', e => { if (moved) { e.preventDefault(); e.stopPropagation(); moved = false; } }, true);
    track.addEventListener('dragstart', e => e.preventDefault());
  }

  /* ---------- Mouse stalker: a blue "查看" circle follows the cursor over story cards ---------- */
  const stalker = $('.stalker');
  if (stalker && matchMedia('(hover: hover)').matches && !reduce) {
    let tx = -200, ty = -200, x = tx, y = ty;
    addEventListener('mousemove', e => { tx = e.clientX; ty = e.clientY; }, { passive: true });
    const loop = () => {
      x += (tx - x) * .18; y += (ty - y) * .18;
      stalker.style.transform = `translate3d(${x}px,${y}px,0)`;
      requestAnimationFrame(loop);
    };
    loop();
    document.addEventListener('mouseover', e => stalker.classList.toggle('is-show', !!e.target.closest('[data-stalker]')));
  }
})();
