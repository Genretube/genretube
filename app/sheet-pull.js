/* Every bottom sheet (Video pages and Music): when it is at its top, pulling down drags it with the finger; let go past a
   quarter of its height, or with a quick flick, and it closes, otherwise it springs back. A list inside the sheet
   that is scrolled down scrolls first; anchored menus and centred dialogs are left alone. (GitHub #46, item 55) */
(function () {
  if (window.__gtPull) return; window.__gtPull = 1;
  const open = () => document.querySelector('#sheet.on, #fs.on, #menu.sheet:not([hidden]), #dlg.sheet:not([hidden]), body.sh-on > #sheet.sheet');
  const scrolled = (t, sh) => { for (let e = t; e; e = e.parentElement) { if (e.scrollTop > 0) return true; if (e === sh) return false; } return false; };
  let d = null, on = false, t = 0;
  // A blocking touchmove listener makes every scroll on the page wait for our code, so it is only there while a sheet is open
  const check = () => { const o = !!open(); if (o === on) return; on = o; o ? addEventListener('touchmove', pull, { passive: false, capture: true }) : removeEventListener('touchmove', pull, { capture: true }); };
  ['click', 'keydown', 'popstate', 'hashchange', 'touchend'].forEach(k => addEventListener(k, () => { clearTimeout(t); t = setTimeout(() => { check(); setTimeout(check, 400); }, 60); }, { passive: true, capture: true }));
  addEventListener('touchstart', e => {
    d = null; if (e.touches.length !== 1) return;
    if (!on) check();
    if (!on) return;
    const sh = open(); if (!sh || !sh.contains(e.target) || sh.classList.contains('pop')) return;
    const r = sh.getBoundingClientRect(); if (r.bottom < innerHeight - 4 || r.top < 0) return;
    if (scrolled(e.target, sh) || e.target.closest('input, textarea, select, [type=range], .scroll-x, [data-nopull]')) return;
    const y = e.touches[0].clientY;
    d = { sh, x0: e.touches[0].clientX, y0: y, y: 0, ly: y, lt: performance.now(), v: 0, on: false, h: r.height };
  }, { passive: true, capture: true });
  function pull(e) {
    if (!d) return; const y = e.touches[0].clientY, dy = y - d.y0, now = performance.now();
    if (!d.on) {
      if (dy < -4 || Math.abs(e.touches[0].clientX - d.x0) > Math.max(10, dy)) { d = null; return; }
      if (dy < 8) return;
      d.on = true; d.tr = d.sh.style.transition; d.sh.style.transition = 'none'; d.sh.style.willChange = 'translate';
    }
    d.v = (y - d.ly) / Math.max(1, now - d.lt); d.ly = y; d.lt = now;
    d.y = Math.max(0, dy - 8); d.sh.style.translate = `0 ${d.y}px`;
    if (e.cancelable) e.preventDefault();
  }
  const end = () => {
    if (!d) return; const x = d; d = null; if (!x.on) return;
    x.sh.style.transition = 'translate .26s cubic-bezier(.2,.8,.2,1)';
    const tidy = ms => setTimeout(() => { x.sh.style.transition = x.tr || ''; x.sh.style.translate = ''; x.sh.style.willChange = ''; }, ms);
    // Music's sheets: past a third of the height, or a flick faster than .8 px/ms; elsewhere a quarter, or .5 px/ms
    const mu = x.sh.id === 'sheet' && document.body.classList.contains('sh-on');
    if (x.y > x.h * (mu ? 1 / 3 : .25) || (x.v > (mu ? .8 : .5) && x.y > 24)) {
      x.sh.style.translate = `0 ${x.h + 24}px`;
      setTimeout(() => { const s = document.getElementById('scrim'); if (s) s.click(); tidy(380); }, 220);
    } else { x.sh.style.translate = '0 0'; tidy(280); }
  };
  addEventListener('touchend', end, { passive: true, capture: true });
  addEventListener('touchcancel', end, { passive: true, capture: true });
})();
