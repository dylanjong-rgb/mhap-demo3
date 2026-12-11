/* MHAP · Demo 3 inner pages: ribbons draw in when seen, and simple list filters. No libraries. */
(() => {
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => [...c.querySelectorAll(s)];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- Ribbons draw once they come into view ---------- */
  const ribs = $$('.rib');
  if (reduce || !('IntersectionObserver' in window)) ribs.forEach(r => r.classList.add('is-in'));
  else {
    const io = new IntersectionObserver(es => es.forEach(e => {
      if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); }
    }), { rootMargin: '0px 0px -10% 0px' });
    ribs.forEach(r => io.observe(r));
  }

  /* ---------- Filters ----------
     Each item lists its tags in data-tags. Each role="group" of toggle buttons (one pressed at a time
     per group) and/or checkboxes decide which items show; the count line reads out the result.
     Selects (data-select) add their chosen tag; an empty value means all.
   A link can preset the filters: ?f=family or ?f=move,dl presses the matching buttons. */
  const setupFilter = root => {
    const items = $$('[data-tags]', root);
    const btns = $$('[data-filter]', root);
    const groupOf = b => b.closest('[role="group"]') || root;
    const groups = [...new Set(btns.map(groupOf))];
    const checks = $$('input[data-check]', root);
    const selects = $$('select[data-select]', root); // empty value = all
    const count = $('[data-count-label]', root);
    const empty = $('[data-empty]', root);
    const more = $('[data-more-btn]', root);
    let showAll = !more;
    const apply = () => {
      const tags = groups.map(g => { const p = btns.find(b => groupOf(b) === g && b.getAttribute('aria-pressed') === 'true'); return p ? p.dataset.filter : 'all'; }).filter(t => t !== 'all');
      const roles = checks.filter(c => c.checked).map(c => c.value);
      selects.forEach(s => { if (s.value) tags.push(s.value); });
      let n = 0;
      items.forEach(it => {
        const own = it.dataset.tags.split(' ');
        const ok = tags.every(t => own.includes(t)) && (!roles.length || roles.some(r => own.includes(r)));
        const extra = it.hasAttribute('data-more') && !showAll && !tags.length && !roles.length;
        it.hidden = !ok || extra;
        if (!it.hidden) n++;
      });
      if (count) count.textContent = count.dataset.countLabel.replace('N', n);
      if (empty) empty.hidden = n > 0;
      if (more) more.hidden = showAll || tags.length > 0 || roles.length > 0;
    };
    const press = b => btns.filter(x => groupOf(x) === groupOf(b)).forEach(x => x.setAttribute('aria-pressed', String(x === b)));
    btns.forEach(b => b.addEventListener('click', () => { press(b); apply(); }));
    (new URLSearchParams(location.search).get('f') || '').split(',').forEach(v => {
      const b = btns.find(x => x.dataset.filter === v);
      if (b) press(b);
      const c = checks.find(x => x.value === v);
      if (c) c.checked = true;
      const s = selects.find(x => [...x.options].some(o => o.value === v));
      if (s && v) s.value = v;
    });
    selects.forEach(s => s.addEventListener('change', apply));
    checks.forEach(c => c.addEventListener('change', apply));
    if (more) more.addEventListener('click', () => {
      showAll = true;
      apply();
      // move focus to the first newly shown item so keyboard users land on it
      const first = items.find(it => it.hasAttribute('data-more') && !it.hidden);
      const link = first && $('a', first);
      if (link) link.focus();
    });
    apply();
  };
  $$('[data-filter-root]').forEach(setupFilter);

  /* ---------- Partners photo reel: moves up on its own; the button pauses and plays it ---------- */
  const reel = $('.reel:not(.reel--static)');
  if (reel) {
    const btn = $('.reel__pause', reel);
    const setPaused = v => {
      reel.classList.toggle('is-paused', v);
      btn.setAttribute('aria-pressed', String(v));
      btn.setAttribute('aria-label', t(v ? '播放相片輪播' : '暫停相片輪播'));
      $('use', btn).setAttribute('href', v ? 'icons.svg#play-circle' : '#i-pause');
    };
    btn.addEventListener('click', () => setPaused(!reel.classList.contains('is-paused')));
    if (reduce) { setPaused(true); btn.hidden = true; }
  }

  /* search forms are for show in the demo */
  $$('form.search').forEach(f => f.addEventListener('submit', e => e.preventDefault()));

  /* contact form: nothing is sent in the demo; say so, or point to the empty question box */
  $$('form[data-demo-form]').forEach(f => f.addEventListener('submit', e => {
    e.preventDefault();
    const msg = $('textarea', f), status = $('[data-form-status]', f);
    const missing = !msg.value.trim();
    msg.setAttribute('aria-invalid', String(missing));
    status.classList.toggle('is-error', missing);
    status.textContent = t(missing ? '請填寫「你的問題」。' : '示範版本：表格不會送出。');
    if (missing) msg.focus();
  }));

  /* detail pages: print button; download is for show in the demo */
  $$('[data-print]').forEach(b => b.addEventListener('click', () => window.print()));
  $$('[data-demo-dl]').forEach(b => b.addEventListener('click', () => {
    const s = $('[data-dl-status]');
    if (s) s.textContent = t('示範版本：暫時未有檔案下載。');
  }));
})();
