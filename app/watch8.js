'use strict';
/* genretube Watch, phone: two small helpers for the approved Watch board (design-lab/watch).
   - Bookmark in ⋯ uses the player's own bookmark button handler (data-gbm); this only closes the sheet after it.
   - The end-of-video card shows the next video's picture, blurred, behind it (CSS reads --bgi). */
(function () {
  document.addEventListener('click', e => {
    if (e.target.closest('#sheet [data-gbm]') && typeof closeSheet === 'function') setTimeout(() => closeSheet(), 0);
  }, true);
  const pend = () => document.getElementById('pend');
  const paint = () => { const p = pend(); if (!p) return; const im = p.querySelector('.th img, img'); p.style.setProperty('--bgi', im ? `url("${im.getAttribute('src')}")` : 'none'); };
  const watch = () => { const p = pend(); if (!p) return false; new MutationObserver(paint).observe(p, { childList: true, subtree: true }); paint(); return true; };
  if (!watch()) { const mo = new MutationObserver(() => { if (watch()) mo.disconnect(); }); mo.observe(document.documentElement, { childList: true, subtree: true }); }
})();
