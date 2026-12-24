'use strict';
/* genretube Watch, phone: small looks-only helpers for the approved Read board (design-lab/read). Phone width only.
   - Read in detail: the glass top bar tucks away while you read down and comes back when you scroll up (.is-up).
   - A logo or diagram that is not an .svg file (a white or see-through picture) is shown whole on white: the article
     head gets .is-flat (tile beside the title) and a cover gets .is-diag, the same classes the app gives .svg pictures.
   - Text size slider: the part left of the knob is white (CSS reads --v). */
(function () {
  const phone = () => matchMedia('(max-width:720px)').matches;
  let lastY = 0;
  document.addEventListener('scroll', e => {
    const sc = e.target; if (!sc || sc.id !== 'rvscr' || !phone()) return;
    const top = document.querySelector('.rv-top'); if (!top) return;
    const y = sc.scrollTop, dy = y - lastY; lastY = y;
    if (y < 60 || dy < -6) top.classList.remove('is-up'); else if (dy > 6) top.classList.add('is-up');
  }, true);
  const flat = im => {   // share of white or see-through pixels, as the board's covers were sorted
    try {
      const c = document.createElement('canvas'); c.width = c.height = 24; const x = c.getContext('2d', { willReadFrequently: true });
      x.drawImage(im, 0, 0, 24, 24); const d = x.getImageData(0, 0, 24, 24).data; let w = 0;
      for (let i = 0; i < d.length; i += 4) if (d[i + 3] < 24 || (d[i] > 232 && d[i + 1] > 232 && d[i + 2] > 232)) w++;
      return w / (d.length / 4) > .35;
    } catch (e) { return false; }   // a picture from another site without CORS: keep it as a photo
  };
  document.addEventListener('load', e => {
    const im = e.target; if (!im || im.tagName !== 'IMG' || !phone()) return;
    const hd = im.closest('.rv-hd'), cv = im.closest('.rv-cv');
    if (hd && !hd.classList.contains('is-flat') && im.closest('.rv-lead') && flat(im)) hd.classList.add('is-flat');
    else if (cv && !cv.classList.contains('is-diag') && !cv.classList.contains('is-type') && flat(im)) cv.classList.add('is-diag');
  }, true);
  const fill = () => { const r = document.getElementById('rvsize'); if (r) r.style.setProperty('--v', ((r.value - r.min) / (r.max - r.min) * 100) + '%'); };
  document.addEventListener('input', e => { if (e.target && e.target.id === 'rvsize') fill(); }, true);
  const hook = () => { const s = document.getElementById('sheet'); if (!s) return false; new MutationObserver(fill).observe(s, { childList: true }); return true; };
  if (!hook()) addEventListener('DOMContentLoaded', hook);
})();
