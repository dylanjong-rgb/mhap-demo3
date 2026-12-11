/* MHAP · Demo 1 · design system page navigation (2026-12-11).
   One section at a time (user: "Colour only shows Colour"). The contents sidebar (from 1200px) or the sticky
   row of section buttons (below 1200px) is in the HTML; each button opens its section. This script opens the
   section named in the address (#colour, or any item inside a section), adds previous / next buttons at the
   end of each section, sets where anchored headings stop, and scales the full-width previews to the content
   column. Sections that are not open carry the hidden attribute; ds.js shows them for a moment while it
   measures, so every value on the page is still read. Strings come from ds-i18n.js through window.t. */
(() => {
  const T = s => (window.t ? window.t(s) : s);
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const mk = (tag, cls, txt) => { const n = document.createElement(tag); if (cls) n.className = cls; if (txt != null) n.textContent = txt; return n; };
  const side = $('#ds-side');
  if (!side) return;
  const list = $('.ds-side__list', side);
  const links = $$('.ds-side__a', list);
  const secs = $$('.ds-body .ds-sec[id]');
  const hd = $('.dsp__hd');
  const wide = matchMedia('(min-width: 1200px)');
  const arrow = flip => {
    const s = mk('span', 'btn__arrow');
    s.setAttribute('aria-hidden', 'true');
    s.innerHTML = '<svg class="icon"><use href="icons.svg#arrow-right"/></svg><svg class="icon"><use href="icons.svg#arrow-right"/></svg>';
    if (flip) s.classList.add('ds-flip');
    return s;
  };

  // Previous / next section at the end of each section.
  const names = secs.map(sec => `${$('.sh__eyebrow', sec).textContent.trim()}  ${$('.sh__title', sec).textContent.trim()}`);
  secs.forEach((sec, i) => {
    const nav = mk('nav', 'ds-pager');
    nav.setAttribute('aria-label', T('章節'));
    const add = (j, label, cls, flip) => {
      const a = mk('a', `btn ${cls}`);
      a.href = `#${secs[j].id}`;
      const txt = mk('span', 'btn__txt');
      txt.append(mk('span', 'ds-pager__k', label), mk('span', 'ds-pager__n', names[j]));
      a.append(txt, arrow(flip));
      nav.append(a);
    };
    if (i > 0) add(i - 1, T('上一節'), 'ds-pager__prev', true);
    if (i < secs.length - 1) add(i + 1, T('下一節'), 'btn--filled ds-pager__next', false);
    $('.wrap', sec).append(nav);
  });

  // Header height, and where anchored headings stop (under the header and, below 1200px, the button row).
  const sizes = () => {
    const h = hd ? hd.offsetHeight : 88;
    document.documentElement.style.setProperty('--ds-hd', `${h}px`);
    const bar = wide.matches ? 0 : side.offsetHeight;
    document.documentElement.style.scrollPaddingTop = `${h + bar + 16}px`;
  };
  // Full-width previews (header, mega menu, footer): from 1200px they keep the real page width inside and are
  // scaled down to the content column, so they look as on the site without running under the sidebar.
  // The open section gives the column width; the same scale is set on the previews of closed sections.
  const fitBleeds = () => {
    const bls = $$('.ds-body .ds-bleed');
    const ref = $('.ds-body .ds-sec:not([hidden]) .wrap');
    if (!wide.matches || !ref) { bls.forEach(bl => { bl.style.zoom = bl.style.width = bl.style.marginLeft = bl.style.marginRight = ''; }); return; }
    const pad = parseFloat(getComputedStyle(ref).paddingLeft) || 0;
    const vw = document.documentElement.clientWidth;
    const z = ref.clientWidth / vw;
    bls.forEach(bl => {
      bl.style.zoom = z.toFixed(4);
      bl.style.width = `${vw}px`;
      bl.style.marginLeft = `${-pad / z}px`;
      bl.style.marginRight = '0px';
    });
  };

  // Open one section. The language links keep it, so switching language stays on the same section.
  let cur = null;
  const open = sec => {
    if (sec === cur) return;
    cur = sec;
    secs.forEach(s => { s.hidden = s !== sec; });
    links.forEach(a => {
      const on = a.hash === `#${sec.id}`;
      a.parentElement.classList.toggle('is-current', on);
      if (on) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current');
    });
    $$('[data-set-lang]').forEach(a => { a.href = `${a.href.split('#')[0]}#${sec.id}`; });
    fitBleeds();
    // keep the open section's button in view (the row below 1200px scrolls sideways)
    const a = $('[aria-current]', list);
    if (a && !wide.matches) {
      const b = list.getBoundingClientRect(), r = a.getBoundingClientRect();
      if (r.left < b.left + 8 || r.right > b.right - 8) list.scrollLeft += (r.left + r.width / 2) - (b.left + b.width / 2);
    }
  };
  const toTop = () => window.scrollTo({ top: 0, behavior: 'instant' });
  // The section an address points to: the section itself or the section holding the element.
  const target = hash => {
    let el = null;
    try { el = hash && hash.length > 1 ? document.getElementById(decodeURIComponent(hash.slice(1))) : null; } catch (e) { el = null; }
    const sec = el && el.closest('.ds-body .ds-sec[id]');
    return sec ? { el, sec } : null;
  };
  const go = (hash, how) => {
    const t = target(hash) || { el: secs[0], sec: secs[0] };
    open(t.sec);
    if (t.el === t.sec) toTop(); else requestAnimationFrame(() => t.el.scrollIntoView({ block: 'start', behavior: how || 'instant' }));
    return t;
  };

  // Links to a section or to anything inside one: open it without leaving the page.
  document.addEventListener('click', e => {
    const a = e.target.closest('a[href^="#"]');
    if (!a || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const t = target(a.hash);
    if (!t) return;
    e.preventDefault();
    const same = t.sec === cur;
    if (location.hash !== a.hash) history.pushState(null, '', a.hash);
    go(a.hash, same ? 'smooth' : 'instant');
    // from previous / next the button goes away with its section, so the new section's title takes the focus
    if (a.closest('.ds-pager')) {
      const h = $('.sh__title', t.sec);
      h.setAttribute('tabindex', '-1');
      h.focus({ preventScroll: true });
    }
  });
  addEventListener('popstate', () => go(location.hash));

  // Opening and closing sections must not drag the reading position along.
  document.documentElement.style.overflowAnchor = 'none';
  sizes();
  go(location.hash);
  // the browser's own jump to an address can land before the other sections close: place it again once loaded
  addEventListener('load', () => { const t = target(location.hash); if (t && t.el !== t.sec) t.el.scrollIntoView({ block: 'start', behavior: 'instant' }); }, { once: true });
  addEventListener('resize', () => { sizes(); fitBleeds(); });
  wide.addEventListener('change', () => { sizes(); fitBleeds(); });
  if (document.fonts) document.fonts.ready.then(sizes);
})();
