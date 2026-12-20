/* The selected chip's pill slides to the chip you tap, stretching on the way like Apple's segmented controls:
   the leading edge moves first, the trailing edge catches up, and it settles with a small spring.
   Works for every chip row on every page, also rows that re-render after the tap (Home genres, sub-genres, filters). */
(function () {
  const SEL = '.chip[aria-pressed="true"],.chip[aria-current="true"],.chip[aria-current="page"],.chip[aria-selected="true"]';
  const rowOf = c => c.closest('.chips,.gn-chips,.fchips,[role=group],[role=tablist]') || c.parentElement;
  const keyOf = g => g.id ? '#' + g.id : g.getAttribute('aria-label') ? `[aria-label="${g.getAttribute('aria-label')}"]` : '.' + [...g.classList].join('.');
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  let seq = 0, live = null;

  // a damped spring: 0 -> 1 with a ~4% overshoot, settled by the end
  const spring = x => x >= 1 ? 1 : 1 - Math.exp(-6.2 * x) * Math.cos(7.4 * x);

  function slide(row, to, r0, holdFrom) {
    if (live) live();
    const pill = document.createElement('div');
    const cs = getComputedStyle(to);
    pill.style.cssText = 'position:fixed;z-index:2147483000;pointer-events:none;background:#fff;mix-blend-mode:difference;'
      + `border-radius:${cs.borderRadius};left:${r0.left}px;top:${r0.top}px;width:${r0.width}px;height:${r0.height}px`;
    document.body.appendChild(pill);
    // while the pill travels, the new chip wears the plain look; the inverting pill paints the selected look over it
    const plain = holdFrom ? getComputedStyle(holdFrom) : null;
    to.style.transition = 'none'; to.style.backgroundColor = plain ? plain.backgroundColor : 'rgba(255,255,255,.1)'; to.style.color = plain ? plain.color : '#f1f1f1';
    const D = window.PILL_D || 430, t0 = performance.now();
    let raf = 0;
    const done = () => { cancelAnimationFrame(raf); pill.remove(); to.style.backgroundColor = ''; to.style.color = ''; to.style.transition = ''; live = null; };
    live = done;
    const frame = now => {
      if (!to.isConnected) return done();
      const r1 = to.getBoundingClientRect(), x = (now - t0) / D;
      const right = r1.left + r1.width / 2 > r0.left + r0.width / 2;
      // the edge in the direction of travel leads, the other trails: the pill stretches, then snaps to size
      const lead = spring(Math.min(1, x * 1.18)), trail = spring(Math.max(0, x * 1.04 - .05));
      const pl = right ? trail : lead, pr = right ? lead : trail;
      const L = r0.left + (r1.left - r0.left) * pl, R = r0.right + (r1.right - r0.right) * pr;
      const p = spring(x), T = r0.top + (r1.top - r0.top) * p, H = r0.height + (r1.height - r0.height) * p;
      pill.style.left = L + 'px'; pill.style.width = Math.max(8, R - L) + 'px'; pill.style.top = T + 'px'; pill.style.height = H + 'px';
      if (x * 1.04 - .05 >= 1) return done();
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
  }

  addEventListener('click', e => {
    const c = e.target.closest && e.target.closest('.chip');
    if (!c || still.matches || c.matches(SEL)) return;
    const row = rowOf(c), old = row && row.querySelector(SEL);
    if (!old) return;
    const r0 = old.getBoundingClientRect(), key = keyOf(row), me = ++seq;
    let tries = 0;
    // wait for the page to move the selection: in place (same frame) or by re-rendering the row (a few frames)
    const look = () => {
      if (me !== seq) return;
      const row2 = row.isConnected ? row : document.querySelector(key);
      const to = row2 && row2.querySelector(SEL);
      if (!to || (to === old && old.isConnected)) { if (++tries < 45) requestAnimationFrame(look); return; }
      // copy the plain look from a chip that is not fading out of the selected look right now
      const chips = [...row2.querySelectorAll('.chip')].filter(x => x !== to && !x.matches(SEL));
      const plainChip = chips.find(x => x !== old && !x.isSameNode(old) && x.textContent !== old.textContent) || null;
      slide(row2, to, r0, plainChip);
    };
    requestAnimationFrame(look);
  }, true);
})();
