/* Header dropdowns: text size and language.
   Each is a button that shows or hides a short list (disclosure pattern, no hover needed).
   Escape closes and returns focus to the button; so do a click elsewhere and tabbing away.
   Runs after i18n.js, which marks the current language with aria-current. */
(() => {
  const picks = [...document.querySelectorAll('.pick')];
  if (!picks.length) return;
  const T = window.t || (s => s);
  const btnOf = p => p.querySelector('.pick__btn');
  const listOf = p => p.querySelector('.pick__list');
  const isOpen = p => btnOf(p).getAttribute('aria-expanded') === 'true';

  const set = (p, open) => {
    btnOf(p).setAttribute('aria-expanded', String(open));
    listOf(p).hidden = !open;
    // keeps the header on screen while a list is open
    document.body.classList.toggle('is-pick-open', picks.some(isOpen));
  };
  const close = (p, focus) => {
    if (!isOpen(p)) return;
    set(p, false);
    if (focus) btnOf(p).focus();
  };

  picks.forEach(p => {
    btnOf(p).addEventListener('click', () => {
      const open = !isOpen(p);
      picks.forEach(x => x !== p && close(x));
      set(p, open);
    });
    p.addEventListener('keydown', e => {
      if (e.key === 'Escape' && isOpen(p)) { e.stopPropagation(); close(p, true); }
    });
    // Tab out of the list closes it. A click (relatedTarget null) is left to the click handlers,
    // because Safari does not focus buttons on click and would close the list before the choice lands.
    p.addEventListener('focusout', e => {
      if (e.relatedTarget && !p.contains(e.relatedTarget)) close(p);
    });
    // choosing a text size closes the list; main.js applies the size
    listOf(p).addEventListener('click', e => { if (e.target.closest('button')) close(p, true); });
  });
  document.addEventListener('click', e => picks.forEach(p => { if (!p.contains(e.target)) close(p); }));

  // The language button shows the current language
  const SHORT = { hant: '繁', hans: '简', en: 'EN' };
  document.querySelectorAll('.pick--lang').forEach(p => {
    const cur = p.querySelector('[data-set-lang][aria-current]');
    const val = p.querySelector('.pick__value');
    if (!cur || !val) return;
    val.textContent = SHORT[cur.dataset.setLang];
    val.lang = cur.lang;
    btnOf(p).setAttribute('aria-label', `${T('語言')}: ${cur.textContent.trim()}`);
  });
})();
