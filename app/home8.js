/* Home, phone (approved Home board): the top bar slides away while you scroll down and comes back as soon as you
   scroll up or reach the top. Looks only: it sets one class on <html>; home8.css does the rest. */
(function () {
  if (!matchMedia('(max-width:720px)').matches) return;
  const H = document.documentElement; let y0 = scrollY, q = 0;
  addEventListener('scroll', () => {
    if (q) return;
    q = requestAnimationFrame(() => {
      q = 0; const y = scrollY, d = y - y0; y0 = y;
      if (y < 300 || d < -4) H.classList.remove('gt-hide');
      else if (d > 4 && !document.querySelector('.sheet.on,.sheet[open],dialog[open],.menu.on')) H.classList.add('gt-hide');
    });
  }, { passive: true });
})();
