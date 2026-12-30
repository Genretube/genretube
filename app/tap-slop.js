/* A tap whose finger wobbled a little is still a tap. Android turns a touch that moves past about 8 px into a scroll and
   drops its click, so taps on a moving bus or a quick thumb felt missed. A touch that moved under 22 px, lifted within
   half a second, on something tappable, and got no click of its own, is given one. A real scroll, a swipe on a row, a
   drag on a slider or text field, and a long press are left alone. Loaded on Music and every Video page. */
(function () {
  if (window.__gtSlop) return; window.__gtSlop = 1;
  const TAP = 'a[href],button,[data-a],[data-play],[data-go],[data-m],[data-scope],[data-rm],[role=button],.press';
  const SKIP = 'input,textarea,select,[type=range],[data-scrub],[contenteditable],.grip,.lyw,[data-noslop]';
  let d = null, clicked = 0;
  addEventListener('touchstart', e => {
    d = null; if (e.touches.length !== 1) return;
    const t = e.target, el = t.closest && t.closest(TAP); if (!el || t.closest(SKIP)) return;
    const p = e.touches[0];
    // the nearest list that scrolls sideways: if it moved, the touch was a swipe of that list
    let hs = null; for (let n = el; n && n !== document.body; n = n.parentElement) { if (n.scrollWidth > n.clientWidth + 2 && /auto|scroll/.test(getComputedStyle(n).overflowX)) { hs = n; break; } }
    d = { el, x: p.clientX, y: p.clientY, mx: 0, my: 0, at: performance.now(), hs, hl: hs ? hs.scrollLeft : 0 };
  }, { passive: true, capture: true });
  addEventListener('touchmove', e => {
    if (!d) return; const p = e.touches[0];
    d.mx = Math.max(d.mx, Math.abs(p.clientX - d.x)); d.my = Math.max(d.my, Math.abs(p.clientY - d.y));
    if (Math.hypot(d.mx, d.my) > 22) d = null;
  }, { passive: true, capture: true });
  addEventListener('touchcancel', () => { d = null; }, { passive: true, capture: true });
  addEventListener('click', () => { clicked = performance.now(); }, true);
  addEventListener('touchend', () => {
    const s = d; d = null; if (!s) return;
    const moved = Math.hypot(s.mx, s.my), dt = performance.now() - s.at;
    if (moved <= 8 || dt > 500) return;   // a plain tap gets its own click; a long hold isn't a tap
    // sideways inside a sideways list is a swipe of that list, not a tap
    if (s.hs && (Math.abs(s.hs.scrollLeft - s.hl) > 2 || s.mx > s.my)) return;
    setTimeout(() => {
      if (clicked > s.at || !s.el.isConnected) return;
      s.el.click();
    }, 70);
  }, { passive: true, capture: true });
})();
