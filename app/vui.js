/* genretube Video, motion (vui.css has the look). From the approved Music board:
   - rows rise into place the first time they scroll in (whatever is on screen at load just shows);
   - Watch settles in when a video opens, and the video's picture glows behind it;
   - Home's hero glows with the colours of the pick on screen.
   Transform and opacity only. With reduced motion nothing moves (the glow stays, it is colour). */
(function () {
  if (window.__pv) return; window.__pv = 1;
  const page = document.documentElement.dataset.pv || '';
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const urlOf = s => s ? `url("${String(s).replace(/"/g, '%22')}")` : '';

  /* ---------- what rises, per page: an item, and the parts of it that move (one after another) ---------- */
  const firstKids = (el, n) => el ? [...el.children].slice(0, n) : [];
  const ITEMS = {
    home: ['.h6 > .sec', s => { const sh = s.querySelector(':scope > .sh'), r = s.querySelector('.row, .plg, .picks, .grid, .gts, .tvg, .chips'); const p = (sh ? [sh] : []).concat(firstKids(r, 3)); return p.length ? p : [s]; }],
    feed: ['.fd > *', s => [s]],
    following: ['#feed > *', s => [s]],
    watch: ['.unl > .ur, .rv-al, .chs', s => [s]]
  };
  const extra = page === 'home' ? '.feed7g > *' : '';

  function wireReveal() {
    const cfg = ITEMS[page]; if (!cfg || still || !('IntersectionObserver' in window)) return;
    const sel = cfg[0] + (extra ? ', ' + extra : '');
    let batch = 0, bt = 0;
    const io = new IntersectionObserver(es => {
      for (const e of es) {
        if (!e.isIntersecting) continue;
        io.unobserve(e.target);
        const parts = e.target.__pvParts || [e.target];
        const base = batch++; clearTimeout(bt); bt = setTimeout(() => { batch = 0; }, 120);
        parts.forEach((p, i) => { p.style.setProperty('--pv-i', Math.min(6, base + i)); p.classList.add('pv-in'); });
        setTimeout(() => parts.forEach(p => { p.classList.remove('pv-rv', 'pv-in'); p.style.removeProperty('--pv-i'); }), 1100 + Math.min(6, base + parts.length) * 70);
      }
    }, { rootMargin: '0px 0px -6% 0px', threshold: 0.01 });
    const scan = () => {
      const H = innerHeight;
      for (const el of document.querySelectorAll(sel)) {
        if (el.__pv) continue; el.__pv = 1;
        if (el.closest('#gtsnap')) continue;   // Home's instant picture of itself: never hidden
        const r = el.getBoundingClientRect();
        if (r.top < H || r.height === 0) continue;   // on screen (or not laid out): it just shows
        const parts = (page === 'home' && el.matches('.sec')) ? cfg[1](el) : [el];
        el.__pvParts = parts;
        parts.forEach(p => p.classList.add('pv-rv'));
        io.observe(el);
      }
    };
    let q = 0;
    const later = () => { if (q) return; q = requestAnimationFrame(() => { q = 0; scan(); }); };
    new MutationObserver(later).observe(document.body, { childList: true, subtree: true });
    scan();
  }

  /* ---------- Home: the hero glows with the pick on screen ---------- */
  function wireHero() {
    const ht = document.getElementById('ht'); if (!ht || ht.__pv) return; ht.__pv = 1;
    const hero = ht.closest('.hero'); if (!hero || !('IntersectionObserver' in window)) return;
    const io = new IntersectionObserver(es => {
      for (const e of es) {
        if (!e.isIntersecting) continue;
        const img = e.target.querySelector('.art'); if (!img) continue;
        hero.style.setProperty('--pv-amb', urlOf(img.currentSrc || img.src)); hero.classList.add('pv-lit');
      }
    }, { root: ht, threshold: 0.6 });
    ht.querySelectorAll('.hs').forEach(s => io.observe(s));
  }

  /* ---------- Watch: the picture's glow, and the page settling in when a video opens ---------- */
  let ambEl = null, ambMo = null, lastInfo = null;
  function wireWatch() {
    const amb = document.getElementById('amb'), wg = document.querySelector('.wg');
    if (amb && wg && amb !== ambEl) {
      ambEl = amb; if (ambMo) ambMo.disconnect();
      const sync = () => { const b = amb.style.backgroundImage; if (b && b !== 'none' && wg.style.getPropertyValue('--pv-amb') !== b) { wg.style.setProperty('--pv-amb', b); wg.classList.add('pv-lit'); } };
      ambMo = new MutationObserver(sync); ambMo.observe(amb, { attributes: true, attributeFilter: ['style'] }); sync();
    }
    const info = document.querySelector('.wg > .info');
    if (info && info !== lastInfo) {
      lastInfo = info;
      if (!still) {
        const un = document.querySelector('.unl');
        [info, un].forEach(x => x && x.classList.add('pv-arrive'));
        setTimeout(() => [info, un].forEach(x => x && x.classList.remove('pv-arrive')), 1300);
      }
    }
  }

  function start() {
    wireReveal();
    if (page === 'home' || page === 'watch') {
      const f = page === 'home' ? wireHero : wireWatch;
      let q = 0;
      new MutationObserver(() => { if (q) return; q = requestAnimationFrame(() => { q = 0; f(); }); }).observe(document.body, { childList: true, subtree: true });
      f();
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
