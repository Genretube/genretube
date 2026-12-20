/* Bottom sheets on a phone: drag down to close (like YouTube), and the page behind a sheet doesn't scroll.
   Works for every page's sheets (Home's #menu, gt.js .sheet, Following and Watch sheets) without knowing their code:
   a bottom sheet is any fixed, full-width box resting on the bottom edge; closing taps its backdrop (or presses Escape). */
(function () {
  if (window.__sheetDrag) return; window.__sheetDrag = 1;
  const isSheet = el => {
    if (!el || el === document.body) return false;
    const cs = getComputedStyle(el); if (cs.position !== 'fixed') return false;
    const r = el.getBoundingClientRect();
    return r.width >= innerWidth - 2 && r.bottom >= innerHeight - 2 && r.top > 40 && r.height < innerHeight * .97;
  };
  const sheetOf = t => { for (let e = t; e && e !== document.body; e = e.parentElement) if (isSheet(e)) return e; return null; };
  const isBackdrop = el => { if (!el || el === document.body || el === document.documentElement) return false; const cs = getComputedStyle(el); if (cs.position !== 'fixed') return false;
    const r = el.getBoundingClientRect(); return r.width >= innerWidth - 2 && r.height >= innerHeight * .9; };
  let S = null, HOLD = false;   // S: {el, y0, t0, dy, scroller}; HOLD: this touch began on an open sheet's backdrop
  const scrollerIn = (t, el) => { for (let e = t; e && e !== el.parentElement; e = e.parentElement) { if (e.scrollHeight > e.clientHeight + 2 && /(auto|scroll)/.test(getComputedStyle(e).overflowY)) return e; } return null; };
  // A blocking touchmove listener makes every scroll on the page wait for script, so it is only attached
  // while a sheet is open: a backdrop under the top of the screen, or a tall panel resting on the bottom edge.
  const up = (x, y, f) => { for (let e = document.elementFromPoint(x, y); e && e !== document.body; e = e.parentElement) if (f(e)) return true; return false; };
  const anyOpen = () => up(innerWidth / 2, 24, isBackdrop) || up(innerWidth / 2, innerHeight - 6, e => isSheet(e) && e.getBoundingClientRect().height > innerHeight * .25);
  let open = false, chkT = 0;
  const check = () => { const o = anyOpen(); if (o === open) return; open = o; o ? addEventListener('touchmove', onMove, { passive: false }) : removeEventListener('touchmove', onMove); };
  const soon = () => { clearTimeout(chkT); chkT = setTimeout(check, 350); };
  ['click', 'keydown', 'popstate', 'hashchange', 'touchend'].forEach(t => addEventListener(t, soon, { passive: true, capture: true }));
  addEventListener('touchstart', e => {
    if (e.touches.length !== 1 || !matchMedia('(max-width: 720px)').matches) return;
    HOLD = false;
    if (!open) check();
    if (!open) return;
    HOLD = isBackdrop(e.target) && !sheetOf(e.target);
    const el = sheetOf(e.target); if (!el) return;
    const sc = scrollerIn(e.target, el);
    if (sc && sc.scrollTop > 0) return;   // scrolled list inside the sheet: the finger scrolls it first
    if (e.target.closest('input[type=range], textarea, [data-nodrag]')) return;
    S = { el, y0: e.touches[0].clientY, x0: e.touches[0].clientX, t0: performance.now(), dy: 0, on: false };
  }, { passive: true });
  function onMove(e) {
    if (S) {
      const dy = e.touches[0].clientY - S.y0, dx = e.touches[0].clientX - S.x0;
      if (!S.on) { if (dy > 8 && dy > Math.abs(dx)) { S.on = true; S.el.style.transition = 'none'; } else if (dy < -4 || Math.abs(dx) > 10) { S = null; return; } else return; }
      S.dy = Math.max(0, dy); S.el.style.transform = `translateY(${S.dy}px)`; e.preventDefault(); return;
    }
    // the page behind an open sheet stays put (decided once at touchstart: it read the style of every element on the
    // page on every move of the finger)
    if (HOLD) e.preventDefault();
  }
  addEventListener('touchend', () => {
    if (!S) return; const s = S; S = null; if (!s.on) return;
    const v = s.dy / Math.max(1, performance.now() - s.t0), el = s.el;
    if (s.dy > Math.min(120, el.offsetHeight * .3) || v > .6) {
      el.style.transition = 'transform .22s cubic-bezier(.3,0,.6,1)'; el.style.transform = `translateY(${el.offsetHeight + 20}px)`;
      setTimeout(() => {
        // close it the page's own way: tap the backdrop above the sheet, else Escape
        el.style.visibility = 'hidden';
        const hit = document.elementFromPoint(innerWidth / 2, 24);
        el.style.visibility = '';
        if (hit && !el.contains(hit) && isBackdrop(hit)) hit.click();
        else document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
        setTimeout(() => { el.style.transition = ''; el.style.transform = ''; }, 60);
      }, 200);
    } else {
      el.style.transition = 'transform .25s cubic-bezier(.2,.8,.2,1)'; el.style.transform = '';
      setTimeout(() => { el.style.transition = ''; }, 260);
    }
  }, { passive: true });
})();
