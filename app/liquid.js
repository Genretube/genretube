/* Video pages, phone layout:
   - the top bar slips away while you scroll and comes back as soon as you stop;
   - the tab bar has one glass pill that flows to the tab you tap: the leading edge runs ahead,
     the trailing edge catches up, and it squeezes a little on the way, like a drop of water. */
(function () {
  if (window.__liq || window.parent !== window) return; window.__liq = 1;
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const phone = matchMedia('(max-width: 720px)');
  const st = document.createElement('style');
  st.textContent = `@media (max-width:720px){
  header.bar{transition:transform .38s cubic-bezier(.16,1,.3,1),opacity .28s ease}
  html.liq-scr header.bar{transform:translate3d(0,-110%,0);opacity:0;pointer-events:none}
  .liq a::before{display:none!important}
  .liq .liq-p{position:absolute;left:0;top:6px;bottom:6px;width:0;border-radius:22px;pointer-events:none;z-index:0;
    background:rgba(255,255,255,.11);box-shadow:inset 0 1px 0 rgba(255,255,255,.14),inset 0 0 0 1px rgba(255,255,255,.05);
    will-change:transform,width;transform-origin:50% 50%}
  .liq a{position:relative;z-index:1}}`;
  document.head.appendChild(st);

  /* ---------- top bar: away while scrolling, back when you stop ---------- */
  let idle = 0;
  addEventListener('scroll', () => {
    if (!phone.matches) return;
    const H = document.documentElement;
    if (scrollY > 64) H.classList.add('liq-scr'); else H.classList.remove('liq-scr');
    clearTimeout(idle); idle = setTimeout(() => H.classList.remove('liq-scr'), 260);
  }, { passive: true });

  /* ---------- the flowing tab pill ---------- */
  const shown = e => !e.hidden && e.getClientRects().length > 0 && getComputedStyle(e).display !== 'none';
  function wire() {
    const bar = [...document.querySelectorAll('#gttb, nav.tb')].find(shown);
    if (!bar || bar.__liq) return; bar.__liq = 1;
    bar.classList.add('liq');
    const p = document.createElement('i'); p.className = 'liq-p'; bar.prepend(p);
    const cur = () => bar.querySelector('a[aria-current="page"]');
    const box = a => ({ l: a.offsetLeft + 4, w: a.offsetWidth - 8 });
    let moving = false;
    const place = () => {
      if (moving) return; const a = cur();
      if (!a) { p.style.opacity = 0; return; }
      const b = box(a); p.style.opacity = 1; p.style.transform = `translate3d(${b.l}px,0,0)`; p.style.width = b.w + 'px';
    };
    place();
    new ResizeObserver(place).observe(bar);
    new MutationObserver(place).observe(bar, { subtree: true, attributes: true, attributeFilter: ['aria-current'] });

    bar.addEventListener('click', e => {
      const a = e.target.closest && e.target.closest('a[href]'), c = cur();
      if (!a || !c || a === c || !phone.matches || still || e.ctrlKey || e.metaKey) return;
      e.preventDefault(); e.stopPropagation();
      const b0 = box(c), b1 = box(a), right = b1.l > b0.l;
      c.removeAttribute('aria-current'); a.setAttribute('aria-current', 'page');
      moving = true;
      const out = t => 1 - Math.pow(1 - t, 3);                                  // the leading edge: off fast
      const io = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; // the trailing edge: a beat later
      const back = t => { const s = 1.4; t -= 1; return t * t * ((s + 1) * t + s) + 1; };
      const K = [];
      for (let i = 0; i <= 24; i++) {
        const t = i / 24;
        const lead = back(Math.min(1, t / .72)), trail = io(Math.max(0, Math.min(1, (t - .12) / .88)));
        let L, R;
        if (right) { R = (b0.l + b0.w) + ((b1.l + b1.w) - (b0.l + b0.w)) * lead; L = b0.l + (b1.l - b0.l) * trail; }
        else { L = b0.l + (b1.l - b0.l) * lead; R = (b0.l + b0.w) + ((b1.l + b1.w) - (b0.l + b0.w)) * trail; }
        const sq = 1 - .14 * Math.sin(Math.PI * Math.min(1, t / .85));       // it thins as it stretches
        K.push({ transform: `translate3d(${L.toFixed(1)}px,0,0) scaleY(${sq.toFixed(3)})`, width: Math.max(10, R - L).toFixed(1) + 'px' });
      }
      const an = p.animate(K, { duration: 460, easing: 'linear', fill: 'forwards' });
      const go = () => { location.href = a.href; };
      setTimeout(go, 330);                  // the next page starts loading while the drop settles
      an.onfinish = () => { moving = false; };
    }, true);
  }
  let q = 0;
  const later = () => { if (q) return; q = requestAnimationFrame(() => { q = 0; wire(); }); };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', wire); else wire();
  addEventListener('load', wire);
  new MutationObserver(later).observe(document.documentElement, { childList: true, subtree: true });
})();
