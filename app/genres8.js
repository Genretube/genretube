/* genretube genre page, phone: looks only. The top bar is see-through while a genre's picture (or You's wall) is under it
   (html.g8-top), and the picture starts under the bar (--g8bar = the bar's height). No behaviour changes. */
(function () {
  const H = document.documentElement;
  let bar = 0, was = null;
  function upd() {
    const b = document.getElementById('gtbar'), h = b ? b.offsetHeight : 0;
    if (h && h !== bar) { bar = h; H.style.setProperty('--g8bar', h + 'px'); }
    // a genre's picture shows behind the bar for a while; on You the title would slide under its words, so it closes at once
    const y = scrollY, on = y < 40 && !!document.querySelector('#app>.gn-hero') || y < 8 && !!document.querySelector('#app>.yw-h');
    if (on !== was) { was = on; H.classList.toggle('g8-top', on); }
  }
  addEventListener('scroll', upd, { passive: true });
  addEventListener('hashchange', () => setTimeout(upd, 0));
  addEventListener('resize', upd);
  addEventListener('load', upd);
  new MutationObserver(upd).observe(document.getElementById('app') || document.body, { childList: true });
  upd();
})();
