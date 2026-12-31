/* Video pages, phone layout:
   - the top bar slips away while you scroll down and comes back as soon as you stop or scroll up;
   - the strip behind the status bar is black on every page but Home (Home sends its pick's colour, vui.js);
   - the tab bar has one glass pill that flows to the tab you tap: the leading edge runs ahead,
     the trailing edge catches up, and it squeezes a little on the way, like a drop of water. */
(function () {
  // runs in the page behind the mini player too (watch.html #bf): after any video that is the page you see, and
  // skipping it there left the top bar fixed on Feed (#47.8) and Home's colour in the status bar strip (#47.9)
  if (window.__liq) return; window.__liq = 1;
  const PV = document.documentElement.dataset.pv || '';
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const phone = matchMedia('(max-width: 720px)');
  const st = document.createElement('style');
  st.textContent = `@media (max-width:720px){
  header.bar,html #gtbar.bar{transition:transform .38s cubic-bezier(.16,1,.3,1)}
  html.liq-scr header.bar,html.liq-scr #gtbar.bar{transform:translate3d(0,calc(-1 * var(--liq-hide,110%)),0);pointer-events:none}
  html :is(#chips,.cbar,.cr-tabs,.yc-tabs,.sr-bar,.gn-chips,.hm-bar,.my-bar,.yw-j){transition:top .38s cubic-bezier(.16,1,.3,1),transform .38s cubic-bezier(.16,1,.3,1),box-shadow .2s}
  html.liq-scr :is(#chips,.cbar,.cr-tabs,.yc-tabs,.sr-bar,.gn-chips,.hm-bar,.my-bar,.yw-j):not(.liq-with){top:0}
  html.liq-scr .liq-with{transform:translate3d(0,calc(-1 * var(--liq-hide)),0)!important;pointer-events:none}
  .liq a::before{display:none!important}
  .liq .liq-p{position:absolute;left:0;top:6px;bottom:6px;width:0;border-radius:22px;pointer-events:none;z-index:0;
    background:rgba(255,255,255,.11);box-shadow:inset 0 1px 0 rgba(255,255,255,.14),inset 0 0 0 1px rgba(255,255,255,.05);
    will-change:transform,width;transform-origin:50% 50%}
  .liq a{position:relative;z-index:1}}`;
  document.head.appendChild(st);

  /* ---------- top bar: away while you scroll down, back when you stop or scroll up ---------- */
  // the top bar and the chip bar stuck right under it (the Feed's filters, a channel's tabs...) move as one piece:
  // the same distance, the same timing (#47.8). A chip bar further down the page isn't touched.
  const BARS = '#chips,.cbar,.cr-tabs,.yc-tabs,.sr-bar,.gn-chips,.hm-bar,.my-bar,.yw-j';
  const vis = e => !e.hidden && e.getClientRects().length > 0;
  let idle = 0, lastY = scrollY, withEl = null;
  function pair() {
    const H = document.documentElement, bar = [...document.querySelectorAll('#gtbar.bar,header.bar')].find(vis);
    if (!bar) return;
    const bb = bar.getBoundingClientRect();
    let ch = null;
    for (const e of document.querySelectorAll(BARS)) {
      if (!vis(e) || getComputedStyle(e).position !== 'sticky') continue;
      if (Math.abs(e.getBoundingClientRect().top - bb.bottom) <= 3) { ch = e; break; }
    }
    if (withEl && withEl !== ch) withEl.classList.remove('liq-with');
    withEl = ch; if (ch) ch.classList.add('liq-with');
    H.style.setProperty('--liq-hide', Math.ceil(bb.height + (ch ? ch.getBoundingClientRect().height : 0) + 2) + 'px');
  }
  addEventListener('scroll', () => {
    if (!phone.matches) return;
    const H = document.documentElement, y = scrollY, d = y - lastY; lastY = y;
    const on = H.classList.contains('liq-scr');
    if (y <= 64 || d < -4) { if (on) H.classList.remove('liq-scr'); }
    else if (d > 0 && !on) { pair(); H.classList.add('liq-scr'); }
    clearTimeout(idle); idle = setTimeout(() => H.classList.remove('liq-scr'), 260);
  }, { passive: true });

  /* ---------- the strip behind the status bar ---------- */
  // the app keeps the last colour it was sent, so every page but Home asks for black when it shows; a page in a
  // hidden frame (behind a full-size video) stays quiet. On the Watch page the page behind the mini player speaks
  // while it is the one you see.
  // hidden means hidden any way: the hidden attribute, display or visibility, or Music's Video frame while Music shows
  const hiddenFrame = () => { try { for (let w = window; w.frameElement; w = w.parent) { const f = w.frameElement, d = f.ownerDocument; if (f.closest('[hidden]')) return true; if (f.id === 'vframe') { if (!d.body.classList.contains('vmode')) return true; continue; } const cs = d.defaultView.getComputedStyle(f); if (cs.display === 'none' || cs.visibility === 'hidden') return true; } } catch (e) { /* not ours */ } return false; };
  window.gtHidden = hiddenFrame;   // You's wall stands still while its page is out of sight (gt.js)
  const blackTop = () => { if (hiddenFrame()) return; try { if (window.GTNative && GTNative.topTint) GTNative.topTint('#000000'); } catch (e) { /* older app */ } };
  if (PV !== 'home') {
    window.gtTopTint = () => {
      const b = document.getElementById('behind'), f = document.getElementById('bf');
      if (b && !b.hidden && f) { try { if (f.contentWindow && f.contentWindow.gtTopTint) return f.contentWindow.gtTopTint(); } catch (e) { /* not ours */ } }
      blackTop();
    };
    window.gtTopTint();
    addEventListener('pageshow', () => window.gtTopTint());
    document.addEventListener('visibilitychange', () => { if (!document.hidden && !window.frameElement) window.gtTopTint(); });
  }

  /* ---------- the flowing tab pill ---------- */
  const shown = e => !e.hidden && e.getClientRects().length > 0 && getComputedStyle(e).display !== 'none';
  const inTabs = (() => { try { return window.parent !== window && !!parent.GT_TABS; } catch (e) { return false; } })();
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
      if (inTabs) return;   // Video's tab frames (tabs.html): the tab shows at once, and its own pill slides over there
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
