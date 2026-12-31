/* Phones whose graphics chip can't keep up get the same pages without live glass. The bars, sheets and buttons blur what
   is behind them on every frame, which a weaker phone can only do by dropping frames: scrolling stutters and taps feel
   late. Nothing is guessed from the model: while you scroll, the time between frames is measured, and after three
   stuttering scrolls the blur goes (the bars turn solid) for a month, then it is measured again. On every page. */
(function () {
  if (window.gtSmooth) return;
  const K = 'gt.lite2', root = document.documentElement, MONTH = 30 * 864e5;
  const read = () => { try { return JSON.parse(localStorage.getItem(K) || '{}') || {}; } catch (e) { return {}; } };
  const write = o => { try { localStorage.setItem(K, JSON.stringify(o)); } catch (e) { /* full: measured again next time */ } };
  const st = document.createElement('style');
  st.textContent = `html.gt-lite *,html.gt-lite *::before,html.gt-lite *::after{-webkit-backdrop-filter:none!important;backdrop-filter:none!important}
  html.gt-lite :is(.tabs,.mini,.navbar,#gttb,nav.tb){background:#151517!important}
  html.gt-lite :is(.snack,.toast){background:#26262a!important}
  html.gt-lite .np .amb img,html.gt-lite .np .bd img{animation:none!important}
  html.gt-lite .np .amb{transform:none!important;transition:none!important}
  html.gt-lite .ln{filter:none!important}`;
  document.head.appendChild(st);
  let on = false;
  const apply = () => { const o = read(); on = !!o.on && Date.now() - o.at < MONTH; root.classList.toggle('gt-lite', on); };
  apply();
  try { localStorage.removeItem('gt.lite'); } catch (e) { /* fine */ }   // measured before Library was made lighter: every phone gets a new look
  addEventListener('storage', e => { if (e.key === K) apply(); });   // another page found out: this one follows
  // the least memory an Android phone reports: not worth making its owner sit through three bad scrolls
  if (!on && navigator.deviceMemory && navigator.deviceMemory <= 2) { write({ on: 1, at: Date.now() }); apply(); }
  const T0 = performance.now();
  let n = 0;
  // one scroll (or a few seconds of the player) was measured: good ones cancel bad ones
  const judge = bad => {
    if (on || performance.now() - T0 < 6000) return;   // the page itself is still starting: that isn't the graphics
    n = Math.max(0, n + (bad ? 1 : -.5)); if (n < 3) return;
    write({ on: 1, at: Date.now() }); apply();
  };
  let run = false, last = 0, all = 0, slow = 0, seen = 0;
  const frame = t => {
    if (last) { const d = t - last; if (d < 400) { all++; if (d > 27) slow++; } }
    last = t;
    if (performance.now() - seen < 180) { requestAnimationFrame(frame); return; }
    run = false; if (all >= 25) judge(slow / all > .3);
  };
  addEventListener('scroll', () => {
    if (on) return; seen = performance.now();
    if (!run) { run = true; last = 0; all = slow = 0; requestAnimationFrame(frame); }
  }, { passive: true, capture: true });
  window.gtSmooth = { judge, lite: () => on };
})();
