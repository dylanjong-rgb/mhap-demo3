/* MHAP · Demo 1 · design system page (design-system.html)
   - Every value the page shows is read from style.css or from the rendered page (getComputedStyle),
     so when the site's styles change, this page changes with them. Rules written only for this page
     (selectors with .ds / .dsp) are left out of every readout.
   - Spec tables: <table data-rows="label|code|kind:prop@target; ..."> (or <dl>) are filled here.
     kinds: bp (declared value at each breakpoint), cs (computed now), raw (declared text),
     rect (rendered size), font (size · weight · line height), rv (declared value of a selector).
   - Runs this page's copy of the site behaviour (reveal, header hide/show, text size, ripple, cursor
     circle, back to top) and the motion demos.
   Runs after i18n.js (window.t, MHAP_LANG) and pick.js. No libraries. */
(() => {
  'use strict';
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => [...c.querySelectorAll(s)];
  const T = window.t || (s => s);
  const LANG = window.MHAP_LANG || 'hant';
  const root = document.documentElement;
  const body = document.body;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const cs = n => getComputedStyle(n);
  const r1 = n => String(Math.round(n * 10) / 10);
  const r2 = n => String(Math.round(n * 100) / 100);
  const px = v => { const n = parseFloat(v); return isNaN(n) ? String(v) : `${r1(n)}px`; };
  const byT = k => (k === ':root' ? root : document.querySelector(`[data-t="${k}"]`));
  const mk = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
  const icon = (id, cls = 'icon') => `<svg class="${cls}" aria-hidden="true" focusable="false"><use href="icons.svg#${id}"/></svg>`;

  /* =========================================================== 1. The site's stylesheet */
  const DS = /\.ds(?:p|_|\b)/; // this page's own rules
  const splitTop = (s, sep) => {
    const out = []; let d = 0, cur = '';
    for (const ch of s) {
      if (ch === '(' || ch === '[') d++;
      else if (ch === ')' || ch === ']') d--;
      const cut = d === 0 && (sep === ',' ? ch === ',' : /\s/.test(ch));
      if (cut) { if (cur.trim()) out.push(cur.trim()); cur = ''; } else cur += ch;
    }
    if (cur.trim()) out.push(cur.trim());
    return out;
  };
  const RULES = [];
  const sheet = [...document.styleSheets].find(s => /style\.css(\?|$)/.test(s.href || ''));
  const walk = (list, media) => {
    for (const r of list) {
      if (r.type === CSSRule.STYLE_RULE) {
        const parts = splitTop(r.selectorText, ',').filter(p => !DS.test(p));
        if (parts.length) RULES.push({ parts, style: r.style, media, ord: RULES.length });
      } else if (r.type === CSSRule.MEDIA_RULE) walk(r.cssRules, media.concat(r.conditionText || r.media.mediaText));
    }
  };
  try { walk(sheet.cssRules, []); } catch (e) { /* stylesheet not readable: readouts show — */ }

  // property → rules that declare it (shorthands are stored as longhands)
  const LONG = { border: 'border-top-width', 'border-top': 'border-top-width', 'border-bottom': 'border-bottom-width', 'border-right': 'border-right-width', padding: 'padding-top', margin: 'margin-top', gap: 'row-gap', 'border-radius': 'border-top-left-radius', transition: 'transition-property', animation: 'animation-name', flex: 'flex-grow', font: 'font-size', background: 'background-color', inset: 'top', outline: 'outline-width' };
  const INDEX = new Map();
  RULES.forEach(r => {
    for (let k = 0; k < r.style.length; k++) {
      const p = r.style[k];
      if (!INDEX.has(p)) INDEX.set(p, []);
      const a = INDEX.get(p);
      if (a[a.length - 1] !== r) a.push(r);
    }
  });
  const rulesFor = prop => INDEX.get(LONG[prop] || prop) || [];

  const mediaOk = (media, w) => media.every(m => m.split(/\band\b/i).every(c => {
    const q = c.trim().replace(/^\(|\)$/g, '').trim(); let x;
    if ((x = q.match(/^max-width:\s*([\d.]+)px$/))) return w <= +x[1];
    if ((x = q.match(/^min-width:\s*([\d.]+)px$/))) return w >= +x[1];
    if (/^hover:\s*hover$/.test(q)) return true;
    return false; // reduced motion, hover: none …
  }));
  const specOf = s => {
    const a = (s.match(/#[\w-]+/g) || []).length;
    const b = (s.match(/\.[\w-]+|\[[^\]]*\]|:(?!:)(?!is\(|where\(|not\()[\w-]+/g) || []).length;
    const c = (s.replace(/\[[^\]]*\]|\([^)]*\)|[.#:][\w-]+/g, ' ').match(/[a-z][\w-]*/gi) || []).length;
    return a * 10000 + b * 100 + c;
  };

  let CACHE = new WeakMap();
  // the value the stylesheet gives `prop` on `el` at window width `w` (null when no rule sets it)
  const declared = (el, prop, w) => {
    let m = CACHE.get(el);
    if (!m) CACHE.set(el, (m = new Map()));
    const key = prop + '@' + w;
    if (m.has(key)) return m.get(key);
    let best = null, bs = -1;
    for (const r of rulesFor(prop)) {
      const v = r.style.getPropertyValue(prop);
      if (!v || !mediaOk(r.media, w)) continue;
      for (const s of r.parts) {
        let ok = false;
        try { ok = el.matches(s); } catch (e) { /* pseudo-elements */ }
        if (ok) { const sp = specOf(s); if (sp >= bs) { bs = sp; best = v.trim(); } }
      }
    }
    m.set(key, best);
    return best;
  };
  const INHERITED = /^(--|font-size$|font-weight$|line-height$|letter-spacing$|color$|font-family$)/;
  const declaredUp = (el, prop, w) => {
    for (let e = el; e && e.nodeType === 1; e = e.parentElement) {
      const v = declared(e, prop, w);
      if (v && v !== 'inherit') return { v, el: e };
      if (!INHERITED.test(prop) && v !== 'inherit') return null;
    }
    return null;
  };
  // the value of a selector written exactly like that in the stylesheet
  const ruleVal = (sel, prop, w = 1920) => {
    let v = null;
    rulesFor(prop).forEach(r => { if (r.parts.includes(sel) && mediaOk(r.media, w)) v = r.style.getPropertyValue(prop) || v; });
    return v ? v.trim() : null;
  };

  // replaces var() with the value at width w (text size factor fs)
  const resolveVars = (v, w, fs = 1) => {
    let i, guard = 0;
    while ((i = v.indexOf('var(')) > -1 && guard++ < 40) {
      let d = 0, j = i + 3;
      for (; j < v.length; j++) { if (v[j] === '(') d++; else if (v[j] === ')' && --d === 0) break; }
      const [name, ...fb] = splitTop(v.slice(i + 4, j), ',');
      const n = name.trim();
      let val = n === '--fs' ? (fs === 1 ? null : String(fs)) : (declaredUp(root, n, w) || {}).v;
      if (val == null) val = fb.join(', ') || '0';
      v = v.slice(0, i) + val + v.slice(j + 1);
    }
    return v;
  };

  // evaluates clamp / calc / min / max with px, rem, em, vw, % to px
  const evalPx = (str, ctx) => {
    const toks = []; let k = 0;
    while (k < str.length) {
      const ch = str[k], rest = str.slice(k);
      if (/\s/.test(ch)) { k++; continue; }
      let m = rest.match(/^([a-z][a-z-]*)\(/i);
      if (m) { toks.push({ f: m[1].toLowerCase() }); k += m[0].length; continue; }
      const prev = toks[toks.length - 1];
      const signOk = !prev || prev.op || prev.f || prev.p === '(' || prev.p === ',';
      m = rest.match(/^(-?(?:\d+\.?\d*|\.\d+)(?:e-?\d+)?)([a-z%]*)/i);
      if (m && (ch !== '-' || signOk)) { toks.push({ n: +m[1], u: m[2].toLowerCase() }); k += m[0].length; continue; }
      if ('(),'.includes(ch)) { toks.push({ p: ch }); k++; continue; }
      if ('*/+-'.includes(ch)) { toks.push({ op: ch }); k++; continue; }
      return null;
    }
    let p = 0;
    const unit = t => {
      switch (t.u) {
        case '': case 'px': return t.n;
        case 'rem': return t.n * ctx.rem;
        case 'em': return t.n * ctx.em();
        case 'vw': return t.n * ctx.w / 100;
        case 'svh': case 'vh': return t.n * 8;
        case '%': return ctx.pct ? t.n * ctx.pct() / 100 : NaN;
        default: return NaN;
      }
    };
    const factor = () => {
      const t = toks[p++];
      if (!t) throw 0;
      if (t.n !== undefined) return unit(t);
      if (t.p === '(') { const v = expr(); p++; return v; }
      if (t.f) {
        const a = [expr()];
        while (toks[p] && toks[p].p === ',') { p++; a.push(expr()); }
        if (!toks[p] || toks[p].p !== ')') throw 0;
        p++;
        if (t.f === 'calc') return a[0];
        if (t.f === 'min') return Math.min(...a);
        if (t.f === 'max') return Math.max(...a);
        if (t.f === 'clamp') return Math.max(a[0], Math.min(a[1], a[2]));
        throw 0;
      }
      throw 0;
    };
    const term = () => { let v = factor(); while (toks[p] && (toks[p].op === '*' || toks[p].op === '/')) { const o = toks[p++].op; const r = factor(); v = o === '*' ? v * r : v / r; } return v; };
    const expr = () => { let v = term(); while (toks[p] && (toks[p].op === '+' || toks[p].op === '-')) { const o = toks[p++].op; const r = term(); v = o === '+' ? v + r : v - r; } return v; };
    try { const v = expr(); return p === toks.length && isFinite(v) ? v : null; } catch (e) { return null; }
  };

  const gridFmt = s => {
    const m = s.match(/^repeat\((\d+)/);
    if (m) return m[1];
    const parts = splitTop(s, ' ');
    const fr = parts.map(x => (x.match(/([\d.]+)fr/) || [])[1]);
    return fr.every(Boolean) && new Set(fr).size > 1 ? `${parts.length} (${fr.join(' : ')})` : String(parts.length);
  };
  // the declared value of prop on el at width w, with every length worked out in px
  const atStr = (el, prop, w, fs = 1) => {
    const d = declaredUp(el, prop, w);
    if (!d) return null;
    const s = resolveVars(d.v, w, fs);
    if (prop === 'grid-template-columns') return gridFmt(s);
    const rem = 16 * fs;
    let emv = null;
    const parentSize = () => (d.el.parentElement ? atPx(d.el.parentElement, 'font-size', w, fs) : rem);
    const ctx = {
      w, rem,
      em: () => (emv != null ? emv : (emv = prop === 'font-size' ? parentSize() : atPx(d.el, 'font-size', w, fs))),
      pct: prop === 'font-size' ? parentSize : null,
    };
    return splitTop(s, ' ').map(part => {
      if (/^-?[\d.]+$/.test(part) || /^[a-z-]+$/i.test(part) || part === '/') return part;
      const n = evalPx(part, ctx);
      return n == null || isNaN(n) ? part : `${r1(n)}px`;
    }).join(' ');
  };
  const atPx = (el, prop, w, fs = 1) => {
    if (el === root && prop === 'font-size') return 16 * fs;
    const v = parseFloat(atStr(el, prop, w, fs));
    return isNaN(v) ? 16 * fs : v;
  };

  const BPS = (() => {
    const s = new Set();
    RULES.forEach(r => r.media.forEach(m => { const x = m.match(/max-width:\s*(\d+)px/); if (x) s.add(+x[1]); }));
    return [...s].sort((a, b) => b - a);
  })();
  const isFluid = (el, prop) => [1920, ...BPS].some(w => { const d = declaredUp(el, prop, w); return d && /\d(vw|svh|vh)\b/.test(resolveVars(d.v, w)); });
  // "56px · ≤640: 48px" or, for sizes that follow the window, "1440: 44px · 390: 30px"
  const bpText = (el, prop) => {
    const top = atStr(el, prop, 1920);
    if (top == null) return '—';
    if (isFluid(el, prop)) {
      const a = atStr(el, prop, 1440), b = atStr(el, prop, 390);
      return a === b ? a : `1440: ${a} · 390: ${b}`;
    }
    const out = [top]; let prev = top;
    BPS.forEach(w => { const v = atStr(el, prop, w); if (v != null && v !== prev) { out.push(`≤${w}: ${v}`); prev = v; } });
    return out.join(' · ').replace(/\b0px\b/g, '0');
  };

  /* =========================================================== 2. Colours */
  const TOKENS = ['--blue', '--harbour', '--blue-tint', '--sky', '--yellow', '--paper', '--white', '--ink', '--muted', '--line', '--blue-soft', '--watermark'];
  const hex2 = n => Math.round(n).toString(16).padStart(2, '0').toUpperCase();
  const parseColor = s => {
    s = String(s || '').trim(); let m;
    if ((m = s.match(/^#([0-9a-f]{3,8})$/i))) {
      let h = m[1];
      if (h.length <= 4) h = [...h].map(c => c + c).join('');
      return { r: parseInt(h.slice(0, 2), 16), g: parseInt(h.slice(2, 4), 16), b: parseInt(h.slice(4, 6), 16), a: h.length === 8 ? parseInt(h.slice(6), 16) / 255 : 1 };
    }
    if ((m = s.match(/^rgba?\(([^)]+)\)$/i))) {
      const p = m[1].split(/[\s,/]+/).filter(Boolean).map(parseFloat);
      return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 };
    }
    return null;
  };
  const toHex = c => `#${hex2(c.r)}${hex2(c.g)}${hex2(c.b)}`;
  const HEX = {};
  const readTokens = () => TOKENS.forEach(k => { const c = parseColor(cs(root).getPropertyValue(k)); HEX[k] = c ? toHex(c) : ''; });
  const tokenOf = h => TOKENS.find(k => HEX[k] === h);
  const colorName = s => {
    const c = parseColor(s);
    if (!c) return String(s);
    if (c.a === 0) return T('透明');
    const h = toHex(c), k = tokenOf(h), a = c.a < 1 ? ` ${Math.round(c.a * 100)}%` : '';
    return k ? (a ? `${k}${a}` : `${k} ${h}`) : `${h}${a}`;
  };
  const COLOR_RE = /rgba?\([^)]*\)|#[0-9a-f]{3,8}\b/gi;
  const tidy = v => String(v)
    .replace(COLOR_RE, c => colorName(c))
    .replace(/var\((--[\w-]+)\)/g, '$1')
    .replace(/(-?\d*\.\d+)px/g, (m, n) => `${r1(+n)}px`)
    .replace(/(^|[\s(,])0px\b/g, '$10');
  const lin = v => { v /= 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
  const lum = c => 0.2126 * lin(c.r) + 0.7152 * lin(c.g) + 0.0722 * lin(c.b);
  const over = (f, b) => (f.a >= 1 ? f : { r: f.r * f.a + b.r * (1 - f.a), g: f.g * f.a + b.g * (1 - f.a), b: f.b * f.a + b.b * (1 - f.a), a: 1 });
  const contrast = (f, b) => { const L1 = lum(over(f, b)), L2 = lum(b); return (Math.max(L1, L2) + 0.05) / (Math.min(L1, L2) + 0.05); };
  const fmtRatio = r => `${(Math.floor(r * 100) / 100).toFixed(2)}:1`;

  /* =========================================================== 3. Formatting computed values */
  const shadowFmt = v => splitTop(v, ',').map(sh => {
    const col = (sh.match(COLOR_RE) || [''])[0];
    const lens = sh.replace(col, '').trim().split(/\s+/).map(x => (x === '0px' ? '0' : px(x))).join(' ');
    return `${lens} ${colorName(col)}`.trim();
  }).join(', ');
  const lineFmt = (w, style, col) => (style === 'none' || parseFloat(w) === 0 ? T('沒有') : `${px(w)} ${style} ${colorName(col)}`);
  const fmtCs = (n, prop) => {
    const st = cs(n);
    switch (prop) {
      case 'border': case 'border-top': return lineFmt(st.borderTopWidth, st.borderTopStyle, st.borderTopColor);
      case 'border-bottom': return lineFmt(st.borderBottomWidth, st.borderBottomStyle, st.borderBottomColor);
      case 'border-right': return lineFmt(st.borderRightWidth, st.borderRightStyle, st.borderRightColor);
      case 'outline': return lineFmt(st.outlineWidth, st.outlineStyle, st.outlineColor) + (st.outlineStyle === 'none' ? '' : ` · ${T('相距')} ${px(st.outlineOffset)}`);
      case 'border-radius': {
        const v = [st.borderTopLeftRadius, st.borderTopRightRadius, st.borderBottomRightRadius, st.borderBottomLeftRadius].map(x => (/%/.test(x) ? x : px(x)));
        return new Set(v).size === 1 ? v[0] : v.join(' ');
      }
      case 'line-height': { const lh = parseFloat(st.lineHeight), fs = parseFloat(st.fontSize); return isNaN(lh) ? st.lineHeight : `${r2(lh / fs)} (${px(lh)})`; }
      case 'letter-spacing': { const ls = parseFloat(st.letterSpacing); return isNaN(ls) || Math.abs(ls) < 0.01 ? '0' : `${r2(ls / parseFloat(st.fontSize))}em`; }
      case 'font-family': return st.fontFamily.split(',')[0].replace(/["']/g, '').trim();
      case 'box-shadow': return st.boxShadow === 'none' ? T('沒有') : shadowFmt(st.boxShadow);
      case 'padding': return tidy(st.padding || `${st.paddingTop} ${st.paddingRight} ${st.paddingBottom} ${st.paddingLeft}`);
      case 'filter': return st.filter;
      default: { const v = st.getPropertyValue(prop); return /color/.test(prop) ? colorName(v) : tidy(v || '—'); }
    }
  };
  const fontLine = n => { const st = cs(n); const lh = parseFloat(st.lineHeight) / parseFloat(st.fontSize); return `${px(st.fontSize)} · ${st.fontWeight} · ${T('行距')} ${isNaN(lh) ? st.lineHeight : r2(lh)}`; };

  /* =========================================================== 4. Spec tables */
  const KIND = {
    bp: (n, p) => bpText(n, p),
    cs: (n, p) => fmtCs(n, p),
    raw: (n, p) => { const d = declaredUp(n, p, 1920); return d ? tidy(d.v) : '—'; },
    rect: n => { const r = n.getBoundingClientRect(); const bl = n.closest('.ds-bleed'); const z = (bl && parseFloat(bl.style.zoom)) || 1; return `${r1(r.width / z)} × ${r1(r.height / z)}px`; },
    font: n => fontLine(n),
  };
  const valueOf = (spec, defKey) => {
    const m = spec.trim().match(/^(\w+)(?::([^@]*))?(?:@(.+))?$/);
    if (!m) return '—';
    const [, kind, prop, target] = m;
    try {
      if (kind === 'rv') { const v = ruleVal(target.trim(), prop.trim()); return v ? tidy(v) : '—'; }
      const n = byT((target || defKey || '').trim());
      if (!n || !KIND[kind]) return '—';
      return KIND[kind](n, (prop || '').trim()) || '—';
    } catch (e) { return '—'; }
  };
  const TYPE_ROWS = '字級||bp:font-size;字重||cs:font-weight;行距||cs:line-height;字距||cs:letter-spacing;顏色||cs:color;字型||cs:font-family';
  const buildSpecs = () => $$('[data-rows]').forEach(box => {
    const isTable = box.tagName === 'TABLE';
    const host = isTable ? (box.tBodies[0] || box.appendChild(document.createElement('tbody'))) : box;
    $$('.ds-live', host).forEach(n => n.remove());
    const frag = document.createDocumentFragment();
    const rows = box.dataset.rows === 'type' ? TYPE_ROWS : box.dataset.rows;
    rows.split(';').map(s => s.trim()).filter(Boolean).forEach(entry => {
      const [label, code, ...specs] = entry.split('|');
      if (isTable) {
        const tr = mk('tr', 'ds-live');
        const th = mk('th', null, T(label.trim()));
        th.scope = 'row';
        if (code && code.trim()) th.append(mk('code', 'ds-code', code.trim()));
        tr.append(th);
        specs.forEach(sp => tr.append(mk('td', null, valueOf(sp, box.dataset.of))));
        frag.append(tr);
      } else {
        const d = mk('div', 'ds-live');
        d.append(mk('dt', null, T(label.trim())), mk('dd', null, valueOf(specs[0] || '', box.dataset.of)));
        frag.append(d);
      }
    });
    host.insertBefore(frag, host.firstChild);
  });
  // phones show wide tables as cards: each cell carries its column name
  const labelCells = () => $$('table.ds-table').forEach(tb => {
    const heads = $$('thead th', tb).map(th => th.textContent.trim());
    $$('tbody tr', tb).forEach(tr => [...tr.cells].forEach((c, i) => c.setAttribute('data-label', heads[i] || '')));
  });
  const fillCells = () => $$('[data-v]').forEach(n => { n.textContent = valueOf(n.dataset.v, n.dataset.of); });

  /* =========================================================== 5. Simulated states (hover, focus, pressed, open) */
  // copies the site's own :hover / :focus-visible / :active rules onto a sample, so the states shown are the real ones
  const STATES = { hover: [':hover'], focus: [':focus-visible', ':focus-within', ':focus'], press: [':active'], open: ['[aria-expanded="true"]'] };
  // declarations as written (a shorthand with var() leaves its longhands empty in CSSOM)
  const decls = r => r.style.cssText.split(/;(?![^(]*\))/).map(d => {
    const i = d.indexOf(':');
    return i < 0 ? null : [d.slice(0, i).trim(), d.slice(i + 1).trim()];
  }).filter(d => d && d[0] && d[1]);
  // the rule that wins `prop` on `el` without the state: { sp, ord }
  const baseWin = (el, prop) => {
    let best = { sp: -1, ord: -1 };
    for (const r of rulesFor(prop)) {
      if (!mediaOk(r.media, innerWidth)) continue;
      if (!(r.style.getPropertyValue(prop) || r.style.getPropertyValue(LONG[prop] || prop))) continue;
      for (const s of r.parts) {
        let ok = false;
        try { ok = el.matches(s); } catch (e) { /* pseudo-elements */ }
        if (!ok) continue;
        const sp = specOf(s);
        if (sp > best.sp || (sp === best.sp && r.ord > best.ord)) best = { sp, ord: r.ord };
      }
    }
    return best;
  };
  const applyState = (host, state) => {
    const keys = STATES[state];
    if (!keys) return;
    const nodes = [host, ...host.querySelectorAll('*')];
    const set = [];
    RULES.forEach(r => {
      if (!mediaOk(r.media, innerWidth)) return;
      r.parts.forEach(s => {
        if (!keys.some(k => s.includes(k))) return;
        const comps = splitTop(s, ' ');
        let idx = -1;
        comps.forEach((c, i) => { if (keys.some(k => c.includes(k))) idx = i; });
        let s2 = s;
        keys.forEach(k => { s2 = s2.split(k).join(''); });
        s2 = s2.replace(/\s+/g, ' ').trim() || '*';
        if (/::/.test(s2)) return;
        const targets = idx === comps.length - 1 ? [host] : nodes;
        targets.forEach(n => {
          let ok = false;
          try { ok = n.matches(s2); } catch (e) { /* skip */ }
          if (!ok) return;
          const sp = specOf(s);
          decls(r).forEach(([p, v]) => {
            if (/^(animation|transition)/.test(p)) return;
            const base = baseWin(n, p);
            if (base.sp > sp || (base.sp === sp && base.ord > r.ord)) return; // the site's own cascade keeps the base value
            n.style.setProperty(p, v.replace(/\s*!important$/, ''));
            set.push([n, p]);
          });
        });
      });
    });
    host._dsSet = (host._dsSet || []).concat(set);
  };
  const clearState = host => { (host._dsSet || []).forEach(([n, p]) => n.style.removeProperty(p)); host._dsSet = []; };
  const applyAllStates = () => $$('[data-state]').forEach(n => { clearState(n); n.dataset.state.split(' ').forEach(s => applyState(n, s)); });

  /* =========================================================== 6. Section builders */
  // 01 Colours
  const PAIRS = [
    ['--ink', '--paper', '正文', 'text'],
    ['--ink', '--white', '卡片上的正文', 'text'],
    ['--muted', '--paper', '日期、說明', 'text'],
    ['--muted', '--white', '卡片上的日期、說明', 'text'],
    ['--blue', '--white', '標題、外框按鈕、連結', 'text'],
    ['--blue', '--paper', '紙色底上的標題', 'text'],
    ['--white', '--blue', '實心按鈕、頁腳文字', 'text'],
    ['--white', '--harbour', '實心按鈕懸停', 'text'],
    ['--blue', '--blue-tint', '下拉選項懸停', 'text'],
    ['--ink', '--yellow', '專家標籤、黃色直條', 'text'],
    ['--ink', '--sky', '天藍直條', 'text'],
    ['--sky', '--blue', '圖片區直排大字', 'text'],
    ['--blue', '--paper', '首頁標語大字', 'text'],
    ['--yellow', '--blue', '焦點框在藍色上', 'ui'],
    ['--yellow', '--white', '焦點框在白色上', 'ui'],
    ['--yellow', '--paper', '焦點框在紙色上', 'ui'],
    ['--blue', '--white', '下拉選項的焦點框', 'ui'],
    [{ t: 'b-out', p: 'border-top-color' }, '--white', '外框按鈕的邊框', 'deco'],
    [{ t: 'c-numicon', p: 'color' }, '--white', '數字圖示', 'deco'],
    ['--watermark', '--blue', '頁腳跑馬燈大字', 'deco'],
  ];
  const colourOf = x => {
    if (typeof x === 'string') return { c: parseColor(HEX[x]), name: x };
    const n = byT(x.t);
    const v = n ? cs(n).getPropertyValue(x.p) : '';
    return { c: parseColor(v), name: colorName(v) };
  };
  const RESULT = {
    ok: ['check-circle', 'ds-res--ok'], warn: ['warning-circle', 'ds-res--warn'], bad: ['warning-circle', 'ds-res--bad'], na: ['info', 'ds-res--na'],
  };
  const judge = (r, kind) => {
    if (kind === 'deco') return ['na', T('不設要求')];
    if (kind === 'ui') return r >= 3 ? ['ok', T('通過：圖形 3:1')] : ['bad', T('未達 3:1')];
    if (r >= 4.5) return ['ok', T('通過：正文 AA')];
    if (r >= 3) return ['warn', T('只適合大字')];
    return ['bad', T('未達 AA')];
  };
  const CONTRAST = [];
  const buildColours = () => {
    $$('[data-hex]').forEach(n => { n.textContent = HEX[n.dataset.hex] || '—'; });

    // hard-coded colour values written straight into style.css
    const tb = $('#ds-hard tbody');
    if (tb) {
      const map = new Map();
      RULES.forEach(r => {
        for (let i = 0; i < r.style.length; i++) {
          const p = r.style[i];
          if (p.startsWith('--')) continue;
          (r.style.getPropertyValue(p).match(COLOR_RE) || []).forEach(c => {
            const col = parseColor(c);
            if (!col || col.a === 0) return;
            const key = `${toHex(col)}|${r2(col.a)}`;
            if (!map.has(key)) map.set(key, { col, sels: new Set() });
            r.parts.forEach(s => map.get(key).sels.add(s));
          });
        }
      });
      tb.textContent = '';
      [...map.values()].sort((a, b) => b.sels.size - a.sels.size).forEach(({ col, sels }) => {
        const tr = mk('tr');
        const c1 = mk('td');
        const chip = mk('span', 'ds-chip');
        chip.style.background = `rgba(${col.r}, ${col.g}, ${col.b}, ${col.a})`;
        c1.append(chip, `${toHex(col)}${col.a < 1 ? ` · ${Math.round(col.a * 100)}%` : ''}`);
        const k = tokenOf(toHex(col));
        const c2 = mk('td', null, k ? `${k}${col.a < 1 ? ` ${Math.round(col.a * 100)}%` : ''}` : T('不是設計變數'));
        const list = [...sels];
        const c3 = mk('td', 'ds-sels');
        list.slice(0, 5).forEach(s => c3.append(mk('code', 'ds-code', s)));
        if (list.length > 5) c3.append(mk('span', 'ds-more', `+${list.length - 5}`));
        tr.append(c1, c2, c3);
        tb.append(tr);
      });
    }

    // contrast pairs, worked out with the WCAG 2.2 formula
    const ct = $('#ds-contrast tbody');
    CONTRAST.length = 0;
    if (ct) {
      ct.textContent = '';
      PAIRS.forEach(([f, b, use, kind]) => {
        const F = colourOf(f), B = colourOf(b);
        if (!F.c || !B.c) return;
        const r = contrast(F.c, B.c);
        const [res, label] = judge(r, kind);
        CONTRAST.push({ res, kind });
        const tr = mk('tr');
        const s = mk('td');
        const sample = mk('span', 'ds-aa', 'Aa');
        sample.style.color = `rgba(${F.c.r}, ${F.c.g}, ${F.c.b}, ${F.c.a})`;
        sample.style.background = toHex(B.c);
        if (kind === 'ui') { sample.textContent = ''; sample.classList.add('ds-aa--ring'); sample.style.setProperty('--ring', `rgba(${F.c.r}, ${F.c.g}, ${F.c.b}, ${F.c.a})`); }
        sample.setAttribute('aria-hidden', 'true');
        s.append(sample);
        const res2 = mk('td');
        const chip = mk('span', `ds-res ${RESULT[res][1]}`);
        chip.innerHTML = icon(RESULT[res][0]);
        chip.append(label);
        res2.append(chip);
        tr.append(s, mk('td', null, `${F.name} / ${B.name}`), mk('td', 'ds-num', fmtRatio(r)), res2, mk('td', null, T(use)));
        ct.append(tr);
      });
    }
  };

  // 02 Typography
  const buildType = () => {
    $$('[data-font-now]').forEach(n => { n.textContent = fmtCs(body, 'font-family'); });
    const h2 = $('#type-title');
    $$('[data-fs]').forEach(li => {
      const fs = +li.dataset.fs;
      const bodyPx = atPx(body, 'font-size', innerWidth, fs);
      const h2Px = h2 ? atPx(h2, 'font-size', innerWidth, fs) : 0;
      const b = $('[data-fs-body]', li), h = $('[data-fs-h2]', li), sample = $('.ds-sizes__sample', li);
      if (b) b.textContent = px(bodyPx);
      if (h) h.textContent = px(h2Px);
      if (sample) sample.style.fontSize = `${bodyPx}px`;
      li.classList.toggle('is-current', (root.dataset.size || 'm') === li.dataset.size);
    });
  };

  // 03 Spacing and layout
  const SPACE = [
    ['pr-navul', 'column-gap', '主選單項目之間（另加左右各 10px 內距）', '.hd__nav ul'],
    ['pr-rowmeta', 'row-gap', '標籤與日期之間', '.row__meta'],
    ['pr-herocta', 'column-gap', '並排的按鈕之間', '.hero__cta · .ft__cta'],
    ['pr-steps', 'column-gap', '步驟卡、資源格之間', '.steps · .tiles'],
    ['pr-ftbar', 'column-gap', '頁腳標誌之間', '.ft__bar'],
    ['pr-experts', 'column-gap', '卡片之間', '.experts · .logos · .topics'],
    ['pr-hdbar', 'column-gap', '頁首各部分之間', '.hd__bar'],
    ['pr-expert', 'padding-top', '白卡內距', '.expert'],
    ['pr-topics', 'row-gap', '主題卡上下之間', '.topics · .carousel__track'],
    ['pr-sh', 'margin-bottom', '區塊標題與內容之間', '.sh · .section-foot'],
    ['pr-newsgrid', 'column-gap', '兩欄內容之間', '.news-grid · .partner-cta__body'],
    ['pr-section', 'padding-top', '區塊上下留白（隨畫面闊度）', '.section'],
  ];
  const RADII = [
    ['pr-tag', '標籤', '.tag'],
    ['pr-thumb', '相片', '.thumb'],
    ['pr-expert', '白卡', '.expert · .step · .tile'],
    ['pr-pickitem', '下拉選項', '.pick__list a'],
    ['pr-picklist', '下拉清單', '.pick__list'],
    ['pr-btn', '膠囊按鈕', '.btn · .icon-btn'],
    ['pr-storyphoto', '故事相片', '.story__photo'],
  ];
  const SHADOWS = [
    ['body.is-scrolled .hd', '捲動後的頁首', 'body.is-scrolled .hd'],
    ['.expert:hover', '卡片懸停', '.expert:hover · .step:hover'],
    ['.pick__list', '下拉清單', '.pick__list'],
    ['.mega__panel', '大型選單', '.mega__panel'],
    ['.to-top', '返回頁頂按鈕', '.to-top'],
  ];
  const BP_NOTES = {
    1679: '英文版：字體大小按鈕只顯示「AA」，文字留給讀屏軟件。',
    1519: '英文版：主選單、兩個下拉按鈕和大型選單收起，改用選單按鈕。',
    1440: '英文版：舊式「字體」小標收起（流動選單內仍然顯示）。',
    1365: '字體大小按鈕只顯示「AA」，文字留給讀屏軟件。',
    1240: '主選單字級由 16px 減至 15px。',
    1200: '主選單、兩個下拉按鈕和大型選單收起，改用選單按鈕。',
    1080: '多欄版面改為兩欄或一欄：數字、主題、問答、步驟、活動及消息、資源、標誌、頁腳。',
    640: '手機：頁首 72px，標誌 36px，主題卡改為相片在左，返回頁頂變成圓形，間距收窄。',
  };
  const buildSpace = () => {
    // live diagram of the page width: side space | content | side space
    const wrap = byT('wrap');
    const lay = $('#ds-layout');
    if (wrap && lay) {
      const st = cs(wrap), W = innerWidth;
      const pad = parseFloat(st.paddingLeft), content = wrap.clientWidth - pad * 2;
      const side = (W - content) / 2;
      $('[data-lay="side"]', lay).style.flexBasis = `${(side / W) * 100}%`;
      $('[data-lay="side2"]', lay).style.flexBasis = `${(side / W) * 100}%`;
      $('[data-lay="content"]', lay).style.flexBasis = `${(content / W) * 100}%`;
      $('[data-lay="w"]', lay).textContent = `${Math.round(W)}px`;
      $('[data-lay="c"]', lay).textContent = `${r1(content)}px`;
      $('[data-lay="s"]', lay).textContent = `${r1(side)}px`;
      $('[data-lay="s2"]', lay).textContent = `${r1(side)}px`;
    }
    const sp = $('#ds-space');
    if (sp) {
      sp.textContent = '';
      SPACE.forEach(([k, prop, use, code]) => {
        const n = byT(k);
        if (!n) return;
        const v = parseFloat(atStr(n, prop, 1440)) || 0;
        const li = mk('li', 'ds-space__row');
        const val = mk('span', 'ds-space__v', `${r1(v)}px`);
        const bar = mk('span', 'ds-space__bar');
        bar.style.width = `${Math.min(v, 160)}px`;
        bar.setAttribute('aria-hidden', 'true');
        const txt = mk('span', 'ds-space__use', T(use));
        txt.append(mk('code', 'ds-code', code));
        li.append(val, bar, txt);
        sp.append(li);
      });
    }
    const rd = $('#ds-radii');
    if (rd) {
      rd.textContent = '';
      RADII.forEach(([k, name, code]) => {
        const n = byT(k);
        const v = n ? (declaredUp(n, 'border-radius', 1920) || {}).v : null;
        if (!v) return;
        const li = mk('li', 'ds-radius');
        const box = mk('span', 'ds-radius__box');
        box.style.borderRadius = v;
        box.setAttribute('aria-hidden', 'true');
        li.append(box, mk('span', 'ds-radius__v', tidy(v)), mk('span', 'ds-radius__name', T(name)), mk('code', 'ds-code', code));
        rd.append(li);
      });
    }
    const sh = $('#ds-shadows');
    if (sh) {
      sh.textContent = '';
      SHADOWS.forEach(([sel, name, code]) => {
        const v = ruleVal(sel, 'box-shadow');
        if (!v) return;
        const li = mk('li', 'ds-shadow');
        const box = mk('span', 'ds-shadow__box');
        box.style.boxShadow = resolveVars(v, 1920);
        box.setAttribute('aria-hidden', 'true');
        li.append(box, mk('span', 'ds-shadow__name', T(name)), mk('span', 'ds-shadow__v', tidy(resolveVars(v, 1920))), mk('code', 'ds-code', code));
        sh.append(li);
      });
    }
    const bp = $('#ds-bps tbody');
    if (bp) {
      bp.textContent = '';
      BPS.forEach(w => {
        const inMedia = RULES.filter(r => r.media.some(m => new RegExp(`max-width:\\s*${w}px`).test(m)));
        const enOnly = inMedia.length && inMedia.every(r => r.parts.every(p => p.startsWith('html[data-lang="en"]')));
        const on = innerWidth <= w && (!enOnly || LANG === 'en');
        const tr = mk('tr', on ? 'is-on' : '');
        const note = BP_NOTES[w] ? T(BP_NOTES[w]) : T('本頁還未有說明，請補上。');
        const st = mk('td');
        if (on) { const c = mk('span', 'ds-res ds-res--ok'); c.innerHTML = icon('check-circle'); c.append(T('生效中')); st.append(c); } else st.textContent = '—';
        tr.append(mk('td', 'ds-num', `≤ ${w}px`), mk('td', null, note), st);
        bp.append(tr);
      });
      const now = $('[data-now-width]');
      if (now) now.textContent = `${innerWidth}px`;
    }
    // the nav spacing rule, from the nav's own values
    const a = byT('pr-nava'), ul = byT('pr-navul'), nav = byT('pr-nav');
    if (a && ul && nav) {
      const padL = parseFloat(atStr(a, 'padding-left', 1920)) || 0;
      const gap = parseFloat(atStr(ul, 'column-gap', 1920)) || 0;
      const set = (k, v) => $$(`[data-nav="${k}"]`).forEach(n => { n.textContent = v; });
      set('pad', `${r1(padL)}px`);
      set('gap', `${r1(gap)}px`);
      set('min', `${r1(padL * 2 + gap)}px`);
      set('basis', ruleVal('.hd__nav', 'flex') ? tidy(ruleVal('.hd__nav', 'flex')).split(' ').pop() : '—');
      set('basis-en', ruleVal('html[data-lang="en"] .hd__nav', 'flex-basis') || '—');
    }
  };

  // 07 Motion
  const MOTION_TOKENS = [
    ['--duration', '懸停、顏色、選單開關'],
    ['--easeTheme', '懸停用的緩動（= --easeOutQuad）'],
    ['--duration-intro', '出場：標題、內容、相片'],
    ['--easeIntro', '出場用的緩動（= --easeOutQuart）'],
    ['--easeOutQuad', '緩動曲線'],
    ['--easeOutQuart', '緩動曲線'],
    ['--easeOutCubic', '緩動曲線'],
  ];
  const MICRO = [
    ['主選單底線', '.hd__nav :is(a, button)::after', 'transition'],
    ['頁腳連結底線', '.ft__map a::after', 'transition'],
    ['下拉箭嘴轉向', '.pick__caret', 'transition'],
    ['大型選單開關', '.mega__panel', 'transition'],
    ['大型選單項目上升', '.mega__panel .mega__item', 'transition'],
    ['流動選單開關', '.mnav', 'transition'],
    ['頁首收起和出現', '.hd', 'transition'],
    ['卡片上升（問答、步驟）', '.expert', 'transition'],
    ['資源格變色', '.tile', 'transition'],
    ['資源格圖示放大轉動', '.tile > .icon', 'transition'],
    ['故事色塊', '.story__blob', 'transition'],
    ['故事輪播滑動', '.carousel__track', 'transition'],
    ['游標圈出現', '.stalker__circle', 'transition'],
    ['直排大字逐字落下', '.js .report__vertical p span', 'transition'],
    ['捲動時文字變深', '.type-scrub span', 'transition'],
    ['返回頁頂出現', '.to-top', 'transition'],
  ];
  const MICRO_JS = [
    ['開場幕布', '0.99 秒開始 · 畫出 0.67 秒 · 1.92 秒移走 · linear'],
    ['首頁相片淡入', '1.49 秒開始 · 每張 0.6 秒 · 相隔 0.1 秒'],
    ['首頁彩帶畫出', '2.06 秒開始 · 0.41–1.67 秒 · easeOutCubic'],
    ['首頁標題淡入', '2.73 秒開始 · 0.47 秒 · 上移 9px'],
    ['首頁相片帶左移', '120 秒一圈 · linear · 不停'],
    ['故事相片彈出', '0.8 秒 · cubic-bezier(.175, .885, .32, 1.275) · 色塊延遲 0.12 秒'],
    ['故事輪播自動播放', '每 4 秒一張'],
    ['圖片區相片縮放', '隨捲動由 1.12 縮至 1'],
    ['游標圈跟隨', '每格移近 18%'],
    ['數字遞增', '0.8 秒 · 三次方 ease-out'],
  ];
  const curve = (bez, label) => {
    const m = String(bez).match(/cubic-bezier\(([^)]+)\)/);
    const [x1, y1, x2, y2] = m ? m[1].split(',').map(parseFloat) : [0, 0, 1, 1];
    const Y = v => 110 - v * 80, X = v => 10 + v * 80;
    const li = mk('li', 'ds-curve');
    li.innerHTML = `<svg viewBox="0 0 100 130" aria-hidden="true" focusable="false"><rect x="10" y="30" width="80" height="80" class="ds-curve__box"/><path class="ds-curve__line" d="M${X(0)} ${Y(0)} C${X(x1)} ${Y(y1)} ${X(x2)} ${Y(y2)} ${X(1)} ${Y(1)}"/></svg>`;
    li.append(mk('span', 'ds-curve__name', label), mk('span', 'ds-curve__v', m ? `cubic-bezier(${[x1, y1, x2, y2].join(', ')})` : 'linear'));
    return li;
  };
  const buildMotion = () => {
    const tt = $('#ds-motion-tokens tbody');
    if (tt) {
      tt.textContent = '';
      MOTION_TOKENS.forEach(([k, use]) => {
        const raw = declared(root, k, 1920) || '';
        const tr = mk('tr');
        const c1 = mk('td'); c1.append(mk('code', 'ds-code', k));
        tr.append(c1, mk('td', null, tidy(cs(root).getPropertyValue(k).trim())), mk('td', null, /var\(/.test(raw) ? `= ${tidy(raw)}` : '—'), mk('td', null, T(use)));
        tt.append(tr);
      });
    }
    const cv = $('#ds-curves');
    if (cv) {
      cv.textContent = '';
      [['--easeOutQuad', 'easeOutQuad (--easeTheme)'], ['--easeOutQuart', 'easeOutQuart (--easeIntro)'], ['--easeOutCubic', 'easeOutCubic']].forEach(([k, l]) => cv.append(curve(cs(root).getPropertyValue(k), l)));
      cv.append(curve('linear', 'linear'), curve('cubic-bezier(.175, .885, .32, 1.275)', 'easeOutBack'));
    }
    const mt = $('#ds-micro tbody');
    if (mt) {
      mt.textContent = '';
      MICRO.forEach(([name, sel, prop]) => {
        const v = ruleVal(sel, prop);
        if (!v) return;
        const tr = mk('tr');
        const c2 = mk('td'); c2.append(mk('code', 'ds-code', sel));
        tr.append(mk('td', null, T(name)), c2, mk('td', null, tidy(v)), mk('td', null, 'CSS'));
        mt.append(tr);
      });
      MICRO_JS.forEach(([name, v]) => {
        const tr = mk('tr');
        tr.append(mk('td', null, T(name)), mk('td', null, 'main.js'), mk('td', null, T(v)), mk('td', null, 'JS'));
        mt.append(tr);
      });
    }
    $$('[data-reduce]').forEach(n => { n.textContent = reduce ? T('已開啟：本頁的動畫會直接顯示最後狀態。') : T('未開啟：動畫按正常速度播放。'); });
  };

  // 09 Accessibility: checks of this page as it is now
  const shown = n => !n.closest('[inert], [aria-hidden="true"], [hidden], .visually-hidden') && n.getClientRects().length > 0 && cs(n).visibility !== 'hidden';
  const a11yScan = () => {
    // smallest text a reader sees
    let minT = Infinity, minTEl = null;
    const tw = document.createTreeWalker(body, NodeFilter.SHOW_TEXT);
    while (tw.nextNode()) {
      const t = tw.currentNode;
      if (!t.nodeValue.trim()) continue;
      const p = t.parentElement;
      if (!p || /^(SCRIPT|STYLE|TITLE)$/.test(p.tagName) || !shown(p)) continue;
      const fs = parseFloat(cs(p).fontSize);
      if (fs < minT) { minT = fs; minTEl = p; }
    }
    // smallest control
    let minW = Infinity, minH = Infinity, small = null;
    $$('a[href], button, input, select, textarea, summary, [tabindex]:not([tabindex="-1"])').forEach(n => {
      if (n.disabled || !shown(n) || n.classList.contains('skip')) return;
      const r = n.getBoundingClientRect();
      if (!r.width || !r.height) return;
      if (r.width * r.height < (small ? small.w * small.h : Infinity)) small = { w: r.width, h: r.height, n };
      minW = Math.min(minW, r.width); minH = Math.min(minH, r.height);
    });
    const set = (k, v, ok) => $$(`[data-a11y="${k}"]`).forEach(n => {
      n.textContent = v;
      const row = n.closest('[data-a11y-row]');
      if (row) row.classList.toggle('is-bad', ok === false);
    });
    const name = n => (n ? (n.className && typeof n.className === 'string' ? `.${n.className.trim().split(/\s+/)[0]}` : n.tagName.toLowerCase()) : '');
    set('text', isFinite(minT) ? `${px(minT)} (${name(minTEl)})` : '—', minT >= 15);
    set('target', small ? `${r1(minW)} × ${r1(minH)}px` : '—', small ? minW >= 44 && minH >= 44 : undefined);
    set('lang', root.lang);
    set('size', T({ m: '標準字體', l: '較大字體', xl: '最大字體' }[root.dataset.size || 'm']));
    set('motion', reduce ? T('已開啟') : T('未開啟'));
    const okN = CONTRAST.filter(c => c.res === 'ok').length, badN = CONTRAST.filter(c => c.res === 'bad').length, naN = CONTRAST.filter(c => c.res === 'na').length;
    set('contrast', `${okN} ${T('組通過')} · ${badN} ${T('組未達')} · ${naN} ${T('組不設要求')}`, badN === 0);
  };

  /* =========================================================== 7. Icons, from icons.svg itself */
  let iconCount = 0;
  const buildIcons = () => fetch('icons.svg').then(r => r.text()).then(txt => {
    const doc = new DOMParser().parseFromString(txt, 'image/svg+xml');
    const ids = [...doc.querySelectorAll('symbol[id]')].map(s => s.id);
    iconCount = ids.length;
    const ul = $('#ds-icons');
    if (ul) {
      ul.textContent = '';
      ids.forEach(id => {
        const li = mk('li', 'ds-icon');
        li.innerHTML = icon(id);
        li.append(mk('code', 'ds-icon__name', id));
        ul.append(li);
      });
    }
    $$('[data-icon-count]').forEach(n => { n.textContent = String(iconCount); });
    setFact('icons', iconCount);
  }).catch(() => { /* list stays empty */ });

  /* =========================================================== 8. Quick facts (the site's own number block) */
  const setFact = (k, v) => $$(`[data-fact="${k}"]`).forEach(n => { n.dataset.count = v; n.textContent = String(v); });
  const countUp = (n, to) => {
    if (reduce) { n.textContent = String(to); return; }
    const t0 = performance.now();
    const run = now => {
      const p = Math.min(1, (now - t0) / 800);
      n.textContent = String(Math.round(to * (1 - Math.pow(1 - p, 3))));
      if (p < 1) requestAnimationFrame(run);
    };
    requestAnimationFrame(run);
  };

  /* =========================================================== 9. Measure everything */
  // ds-nav.js shows one section at a time; closed sections are opened for the moment of measuring (no paint
  // in between), so values and the accessibility checks cover the whole page.
  const allOpen = fn => {
    const shut = $$('.ds-sec[hidden]');
    const y = scrollY;
    shut.forEach(s => { s.hidden = false; });
    try { fn(); } finally {
      shut.forEach(s => { s.hidden = true; });
      if (scrollY !== y) scrollTo({ top: y, behavior: 'instant' });
    }
  };
  const measureAll = () => allOpen(measureNow);
  const measureNow = () => {
    CACHE = new WeakMap();
    readTokens();
    buildColours();
    buildSpecs();
    fillCells();
    buildType();
    buildSpace();
    buildMotion();
    labelCells();
    setFact('tokens', TOKENS.filter(k => HEX[k]).length);
    setFact('fonts', $$('.ds-font').length);
    setFact('bps', BPS.length);
    a11yScan();
  };

  /* =========================================================== 10. Page behaviour (as on the homepage) */
  // reveal on scroll
  $$('[data-stagger]').forEach(g => [...g.children].forEach((c, i) => c.style.setProperty('--i', i)));
  const reveal = $$('.sh, [data-stagger], [data-fade], [data-img]').filter(n => !n.closest('[data-demo]'));
  if (reduce || !('IntersectionObserver' in window)) reveal.forEach(n => n.classList.add('is-in'));
  else {
    const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); } }), { rootMargin: '0px 0px -10% 0px' });
    reveal.forEach(n => io.observe(n));
  }
  // demos start revealed; their Replay buttons play them again
  $$('[data-demo] .sh, [data-demo] [data-stagger], [data-demo] [data-img]').forEach(n => n.classList.add('is-in'));

  // number blocks count up the first time they are seen
  const counted = new WeakSet();
  if ('IntersectionObserver' in window) {
    const cio = new IntersectionObserver(es => es.forEach(e => {
      if (!e.isIntersecting || counted.has(e.target)) return;
      counted.add(e.target);
      countUp(e.target, +e.target.dataset.count || 0);
      cio.unobserve(e.target);
    }), { rootMargin: '0px 0px -10% 0px' });
    setTimeout(() => $$('[data-count]').forEach(n => cio.observe(n)), 0);
  }

  // header hides on scroll down and comes back on scroll up; back-to-top after the first screen
  let lastY = scrollY, ticking = false;
  const onScroll = () => {
    const y = scrollY;
    body.classList.toggle('is-scrolled', y > 300);
    body.classList.toggle('show-top', y > innerHeight * 0.8);
    if (y <= 0) body.classList.remove('scrollDown', 'scrollUp');
    else if (y > lastY && y >= innerHeight / 2) { body.classList.add('scrollDown'); body.classList.remove('scrollUp'); }
    else if (y < lastY) { body.classList.remove('scrollDown'); body.classList.add('scrollUp'); }
    lastY = y;
  };
  addEventListener('scroll', () => { if (ticking) return; ticking = true; requestAnimationFrame(() => { onScroll(); ticking = false; }); }, { passive: true });
  onScroll();

  // text size: remembered between visits and shared with the homepage
  const setSize = v => {
    root.dataset.size = v;
    $$('button[data-size]').forEach(x => x.setAttribute('aria-pressed', String(x.dataset.size === v)));
    try { localStorage.setItem('mhap-size', v); } catch (e) { /* private mode */ }
    setTimeout(() => { applyAllStates(); measureAll(); }, 60);
  };
  $$('button[data-size]').forEach(b => b.addEventListener('click', () => setSize(b.dataset.size)));
  try { const saved = localStorage.getItem('mhap-size'); if (saved && saved !== 'm') { root.dataset.size = saved; $$('button[data-size]').forEach(x => x.setAttribute('aria-pressed', String(x.dataset.size === saved))); } } catch (e) { /* private mode */ }

  // click ripple, and "#" links stay on the page
  const ripple = (a, x, y) => {
    const r = a.getBoundingClientRect();
    const s = Math.max(r.width, r.height) * 2.2;
    const dot = mk('span', 'ripple');
    dot.style.cssText = `width:${s}px;height:${s}px;left:${x - r.left - s / 2}px;top:${y - r.top - s / 2}px`;
    if (cs(a).position === 'static') a.style.position = 'relative';
    a.style.overflow = 'hidden';
    a.appendChild(dot);
    setTimeout(() => dot.remove(), 650);
  };
  document.addEventListener('click', e => {
    const a = e.target.closest('a, button.btn, button.icon-btn');
    if (!a) return;
    if (a.matches('.btn, .tile, .expert, .row, .mega__item, .story, .topic, .icon-btn, .ds-toc__a') && !a.closest('.pick')) ripple(a, e.clientX, e.clientY);
    if (a.tagName === 'A' && a.getAttribute('href') === '#') e.preventDefault();
  });
  $$('form.search').forEach(f => f.addEventListener('submit', e => e.preventDefault()));

  // cursor circle over story cards
  const stalker = $('.stalker:not(.ds-stalker-static)');
  if (stalker && matchMedia('(hover: hover)').matches && !reduce) {
    let tx = -200, ty = -200, x = tx, y = ty;
    addEventListener('mousemove', e => { tx = e.clientX; ty = e.clientY; }, { passive: true });
    const loop = () => { x += (tx - x) * 0.18; y += (ty - y) * 0.18; stalker.style.transform = `translate3d(${x}px,${y}px,0)`; requestAnimationFrame(loop); };
    loop();
    document.addEventListener('mouseover', e => stalker.classList.toggle('is-show', !!e.target.closest('[data-stalker]')));
  }

  // carousel controls sample: arrows change the count, pause toggles
  const count = byT('c-count');
  $$('[data-demo-dir]').forEach(b => b.addEventListener('click', () => {
    if (!count) return;
    const n = ((+count.textContent - 1 + +b.dataset.demoDir) % 3 + 3) % 3 + 1;
    count.textContent = String(n);
  }));
  const pause = byT('c-pause');
  if (pause) pause.addEventListener('click', () => {
    const on = pause.getAttribute('aria-pressed') !== 'true';
    pause.setAttribute('aria-pressed', String(on));
    pause.setAttribute('aria-label', T(on ? '播放故事輪播' : '暫停故事輪播'));
    $('use', pause).setAttribute('href', on ? 'icons.svg#play-circle' : '#i-pause');
  });

  // marquee pause
  $$('[data-marquee-toggle]').forEach(b => b.addEventListener('click', () => {
    const on = b.getAttribute('aria-pressed') !== 'true';
    b.setAttribute('aria-pressed', String(on));
    $$('.marquee', b.closest('.ds-item')).forEach(m => m.classList.toggle('ds-paused', on));
    $('.btn__txt', b).textContent = T(on ? '繼續跑馬燈' : '暫停跑馬燈');
  }));

  // card state toggles: show a card's real hover or focus state without a mouse
  $$('[data-show]').forEach(b => b.addEventListener('click', () => {
    const on = b.getAttribute('aria-pressed') !== 'true';
    $$(`[data-show][data-for="${b.dataset.for}"]`).forEach(x => x.setAttribute('aria-pressed', 'false'));
    const target = byT(b.dataset.for);
    if (!target) return;
    clearState(target);
    if (on) { applyState(target, b.dataset.show); b.setAttribute('aria-pressed', 'true'); }
  }));

  /* =========================================================== 11. Motion demos */
  const replayClass = (n, cls) => {
    n.classList.remove(cls);
    n.classList.add('ds-reset');
    void n.offsetWidth;
    n.classList.remove('ds-reset');
    requestAnimationFrame(() => requestAnimationFrame(() => n.classList.add(cls)));
  };
  const REPLAY = {
    reveal: n => replayClass(n, 'is-in'),
    play: n => replayClass(n, 'ds-play'),
    anim: n => { n.style.animation = 'none'; void n.offsetWidth; n.style.animation = ''; },
    hover: n => { clearState(n); applyState(n, 'hover'); setTimeout(() => clearState(n), 1400); },
    header: n => { n.classList.add('ds-hide'); setTimeout(() => n.classList.remove('ds-hide'), 1100); },
    totop: n => { n.classList.remove('ds-on'); setTimeout(() => n.classList.add('ds-on'), 700); },
    count: n => countUp(n, +n.dataset.to || 128),
    ripple: n => { const r = n.getBoundingClientRect(); ripple(n, r.left + r.width / 2, r.top + r.height / 2); },
    intro: n => {
      const wipe = $('.ds-wipe', n), logo = $('.intro__logo', n);
      if (!wipe || !wipe.animate) return;
      const o = { fill: 'both' };
      wipe.getAnimations().forEach(a => a.cancel());
      logo.getAnimations().forEach(a => a.cancel());
      wipe.animate([{ strokeDashoffset: 1, strokeWidth: 188 }, { strokeDashoffset: 0, strokeWidth: 543 }], { ...o, duration: 670, delay: 990, easing: 'linear' });
      wipe.animate([{ strokeWidth: 543 }, { strokeWidth: 1100 }], { duration: 260, delay: 990 + 670, easing: 'linear', fill: 'forwards' });
      logo.animate([{ opacity: 1 }, { opacity: 0 }], { ...o, duration: 230, delay: 990 + 280, easing: 'linear' });
    },
  };
  $$('[data-replay]').forEach(b => b.addEventListener('click', () => {
    const n = byT(b.dataset.target);
    if (n && REPLAY[b.dataset.replay]) REPLAY[b.dataset.replay](n);
  }));
  // the curtain demo opens once when it first comes into view
  const introStage = byT('m-intro');
  if (introStage && 'IntersectionObserver' in window) {
    const iio = new IntersectionObserver(es => { if (es[0].isIntersecting) { REPLAY.intro(introStage); iio.disconnect(); } }, { threshold: 0.5 });
    iio.observe(introStage);
  }

  /* =========================================================== start */
  applyAllStates();
  measureAll();
  buildIcons();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { measureAll(); });
  addEventListener('load', () => measureAll(), { once: true });
  let rz;
  addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => { applyAllStates(); measureAll(); }, 200); });
})();
