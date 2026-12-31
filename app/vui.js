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
      const H = innerHeight, below = [];
      // all measured first, then changed: one after the other made the browser lay the page out again for every card
      for (const el of document.querySelectorAll(sel)) {
        if (el.__pv) continue; el.__pv = 1;
        if (el.closest('#gtsnap')) continue;   // Home's instant picture of itself: never hidden
        const r = el.getBoundingClientRect();
        if (r.top < H || r.height === 0) continue;   // on screen (or not laid out): it just shows
        below.push(el);
      }
      for (const el of below) {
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

  /* ---------- Home: the pick's colour runs from the very top of the screen down into the carousel ---------- */
  // one colour per picture (its strongest hue, kept dark enough for white text), the strip behind the status bar
  // takes the same colour natively, and the bar over it stays clear until you scroll (then a light blur)
  const TINT = {};
  function tintOf(src) {
    if (TINT[src]) return Promise.resolve(TINT[src]);
    return new Promise(res => {
      const im = new Image(); im.crossOrigin = 'anonymous';
      im.onload = () => {
        let out = '#17171a';
        try {
          const c = document.createElement('canvas'); c.width = 16; c.height = 9;
          const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0, 16, 9);
          const d = x.getImageData(0, 0, 16, 9).data, bins = {};
          for (let i = 0; i < d.length; i += 4) {
            const r = d[i] / 255, g = d[i + 1] / 255, b = d[i + 2] / 255, mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2;
            const sat = mx === mn ? 0 : (mx - mn) / (1 - Math.abs(2 * l - 1));
            if (l < .08 || l > .94) continue;
            let h = 0; if (mx !== mn) { h = mx === r ? ((g - b) / (mx - mn)) % 6 : mx === g ? (b - r) / (mx - mn) + 2 : (r - g) / (mx - mn) + 4; h = (h * 60 + 360) % 360; }
            const w = .15 + sat * sat, k = Math.round(h / 20) % 18, bin = bins[k] || (bins[k] = { w: 0, h: 0, s: 0 });
            bin.w += w; bin.h += h * w; bin.s += sat * w;
          }
          const top = Object.values(bins).sort((p2, q2) => q2.w - p2.w)[0];
          if (top) {
            const h = top.h / top.w, sat = Math.min(.7, top.s / top.w + .08), L = .27 + .07 * (1 - sat);
            const f = n => { const k = (n + h / 30) % 12, a = sat * Math.min(L, 1 - L); return Math.round(255 * (L - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)))).toString(16).padStart(2, '0'); };
            out = sat < .08 ? '#1b1b1e' : '#' + f(0) + f(8) + f(4);
          }
        } catch (e) { /* a picture we may not read: the neutral colour */ }
        res(TINT[src] = out);
      };
      im.onerror = () => res(TINT[src] = '#17171a');
      im.src = src;
    });
  }
  let curTint = '', sentTint = '';
  // the strip takes the pick's colour only while the page is at the very top, where the bar is clear and the colour
  // runs on unbroken; once you scroll the bar turns solid black and so does the strip, so the two never show a seam
  // (#47.2). A Home in a frame you can't see (behind a full-size video, or Music's Video while Music shows) stays quiet.
  const frameQuiet = () => { try { for (let w = window; w.frameElement; w = w.parent) { const f = w.frameElement, d = f.ownerDocument; if (f.closest('[hidden]')) return true; if (f.id === 'vframe') { if (!d.body.classList.contains('vmode')) return true; continue; } const cs = d.defaultView.getComputedStyle(f); if (cs.display === 'none' || cs.visibility === 'hidden') return true; } } catch (e) { /* not ours */ } return false; };
  function sendTint() {
    if (frameQuiet()) return;
    const hero = document.querySelector('.h6 .hero'), H = document.documentElement;
    H.classList.toggle('gt-top', scrollY < 8);
    const want = hero && hero.isConnected && scrollY < 8 && curTint ? curTint : '#000000';
    if (want === sentTint) return; sentTint = want;
    try { if (window.GTNative && GTNative.topTint) GTNative.topTint(want); } catch (e) { /* older app: the strip stays black */ }
  }
  if (page === 'home') {
    window.gtTopTint = () => { sentTint = ''; sendTint(); };
    let sq = 0; addEventListener('scroll', () => { if (sq) return; sq = requestAnimationFrame(() => { sq = 0; sendTint(); }); }, { passive: true });
    addEventListener('hashchange', () => setTimeout(sendTint, 60));
    addEventListener('pageshow', () => { sentTint = ''; sendTint(); });
    document.addEventListener('visibilitychange', () => { if (!document.hidden) { sentTint = ''; sendTint(); } });
  }
  function wireHero() {
    sendTint();
    const ht = document.getElementById('ht'); if (!ht || ht.__pv) return; ht.__pv = 1;
    const hero = ht.closest('.hero'); if (!hero || !('IntersectionObserver' in window)) return;
    const io = new IntersectionObserver(es => {
      for (const e of es) {
        if (!e.isIntersecting) continue;
        const img = e.target.querySelector('.art'); if (!img) continue;
        const src = (img.currentSrc || img.src || '').replace(/\/(maxres|sd|hq)default\./, '/mqdefault.');
        tintOf(src).then(c => { if (!hero.isConnected) return; curTint = c; hero.style.setProperty('--gtt', c); hero.classList.add('pv-lit'); sendTint(); });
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
// phones that drop frames while you scroll lose the live blur, nothing else (smooth.js), on every Video page
(function () { if (document.querySelector('script[src="smooth.js"]')) return; const s = document.createElement('script'); s.src = 'smooth.js'; document.head.appendChild(s); })();
// a tap whose finger wobbled a little is still a tap (tap-slop.js), on every Video page
(function () { if (document.querySelector('script[src="tap-slop.js"]')) return; const s = document.createElement('script'); s.src = 'tap-slop.js'; s.defer = true; document.head.appendChild(s); })();
// messages sit above Music's player bar, and it steps aside for a bottom sheet (under-mini.js), on every Video page
(function () { if (document.querySelector('script[src="under-mini.js"]')) return; const s = document.createElement('script'); s.src = 'under-mini.js'; s.defer = true; document.head.appendChild(s); })();
// pull a bottom sheet down to close it (sheet-pull.js), on every Video page
(function () { if (document.querySelector('script[src="sheet-pull.js"]')) return; const s = document.createElement('script'); s.src = 'sheet-pull.js'; s.defer = true; document.head.appendChild(s); })();
