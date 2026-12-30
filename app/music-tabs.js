'use strict';
/* genretube Music: the tab bar's liquid glass (phone). One glass bubble sits under the open tab and glides to the next
   one, stretching on the way and settling with a small give. Drag along the bar and the bubble follows your finger;
   let go and the tab under it opens. Looks only: the tabs, their links and music.js's chrome() are unchanged. */
(function () {
  const bar = document.getElementById('tabs'); if (!bar) return;
  const desk = () => document.documentElement.classList.contains('desk') || matchMedia('(min-width:900px)').matches;
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  let last = null, anim = null, drag = null;

  const box = a => { const b = bar.getBoundingClientRect(), r = a.getBoundingClientRect(); return { x: r.left - b.left + 3, w: r.width - 6 }; };
  // the bubble keeps one width (W) and is sized by scaleX from its left edge: moving it never lays the bar out again
  let W = 0;
  const tf = (x, w, sy) => `translateX(${x}px) scale(${(w / W).toFixed(4)},${sy == null ? 1 : sy})`;
  const put = (el, p) => { el.style.transform = tf(p.x, p.w); };

  function paint() {
    if (desk()) return;
    const on = bar.querySelector('a.on');
    let el = bar.querySelector('.lqi');
    if (!on) { if (el) el.remove(); return; }
    if (!el) { el = document.createElement('i'); el.className = 'lqi'; el.setAttribute('aria-hidden', 'true'); bar.prepend(el); }
    bar.classList.add('lq');
    const to = box(on);
    if (!W || Math.abs(W - to.w) > .5) { W = to.w; el.style.width = W + 'px'; last = null; }
    if (last && Math.abs(last.x - to.x) <= .5 && Math.abs(last.w - to.w) <= .5 && el.style.transform) return;   // there already, or on its way
    if (anim) anim.cancel();
    if (last && Math.abs(last.x - to.x) > 2 && !still.matches) {
      // glide: stretch over the gap, squash a little, then land with a small overshoot
      const l = Math.min(last.x, to.x), r = Math.max(last.x + last.w, to.x + to.w), dir = to.x > last.x ? 1 : -1, mid = (r - l) * .78;
      put(el, to);
      anim = el.animate([
        { transform: tf(last.x, last.w) },
        { transform: tf(l + (r - l - mid) / 2, mid, .84), offset: .42 },
        { transform: tf(to.x + dir * 3 - to.w * .02, to.w * 1.04, .96), offset: .78 },
        { transform: tf(to.x, to.w) }
      ], { duration: 460, easing: 'cubic-bezier(.3,.7,.2,1)' });
      el.classList.add('lq-mv'); anim.onfinish = anim.oncancel = () => el.classList.remove('lq-mv');
    } else put(el, to);
    last = to;
  }

  // chrome() lights another tab (or draws the bar the first time): the bubble glides there from where it was
  let queued = false;
  new MutationObserver(ms => {
    if (drag || queued || !ms.some(m => m.type === 'childList' || (m.target.tagName === 'A' && m.target.classList.contains('on') !== (m.oldValue || '').split(' ').includes('on')))) return;
    queued = true; requestAnimationFrame(() => { queued = false; paint(); });
  }).observe(bar, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'], attributeOldValue: true });
  addEventListener('hashchange', () => requestAnimationFrame(paint));
  addEventListener('load', () => requestAnimationFrame(paint));
  addEventListener('resize', () => { last = null; paint(); });

  // drag the bubble along the bar
  bar.addEventListener('pointerdown', e => {
    if (desk() || e.button > 0) return;
    const el = bar.querySelector('.lqi'); if (!el || !last) return;
    drag = { x0: e.clientX, moved: false, id: e.pointerId, el, w: last.w };
  });
  bar.addEventListener('pointermove', e => {
    if (!drag || e.pointerId !== drag.id) return;
    const dx = e.clientX - drag.x0;
    if (!drag.moved && Math.abs(dx) < 8) return;
    if (!drag.moved) { drag.moved = true; bar.setPointerCapture(e.pointerId); if (anim) anim.cancel(); drag.el.classList.add('held'); }
    const b = bar.getBoundingClientRect(), x = Math.max(3, Math.min(b.width - drag.w - 3, e.clientX - b.left - drag.w / 2));
    const v = Math.min(1, Math.abs(e.movementX || 0) / 18);   // faster finger, longer bubble
    drag.el.style.transform = tf(x - drag.w * v * .09, drag.w * (1 + v * .18), 1 - v * .1);
    drag.hit = [...bar.querySelectorAll('a')].reduce((best, a) => { const r = a.getBoundingClientRect(), d = Math.abs(r.left + r.width / 2 - e.clientX); return !best || d < best.d ? { a, d } : best; }, null);
    bar.querySelectorAll('a').forEach(a => a.classList.toggle('hov', drag.hit && a === drag.hit.a));
  });
  const end = e => {
    if (!drag || (e && e.pointerId !== drag.id)) return;
    const d = drag; drag = null;
    if (!d.moved) return;
    d.el.classList.remove('held');
    bar.querySelectorAll('a.hov').forEach(a => a.classList.remove('hov'));
    // land on the tab under the finger
    const cur = d.el.getBoundingClientRect(), b = bar.getBoundingClientRect();
    last = { x: cur.left - b.left, w: cur.width };
    const a = d.hit && d.hit.a;
    if (a && !a.classList.contains('on')) { a.click(); }
    else requestAnimationFrame(paint);
    // the finger's own tap that ends a drag must not open a second tab
    const eat = ev => { if (ev.isTrusted) { ev.preventDefault(); ev.stopPropagation(); } bar.removeEventListener('click', eat, true); };
    bar.addEventListener('click', eat, true); setTimeout(() => bar.removeEventListener('click', eat, true), 400);
  };
  bar.addEventListener('pointerup', end); bar.addEventListener('pointercancel', end);

  requestAnimationFrame(paint);
})();
