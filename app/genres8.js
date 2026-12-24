/* genretube genre page, phone: looks only. The top bar is see-through while a genre's picture is under it
   (html.g8-top), and the picture starts under the bar (--g8bar = the bar's height). No behaviour changes. */
(function () {
  const H = document.documentElement;
  function upd() {
    const b = document.getElementById('gtbar');
    if (b && b.offsetHeight) H.style.setProperty('--g8bar', b.offsetHeight + 'px');
    H.classList.toggle('g8-top', !!document.querySelector('#app>.gn-hero') && scrollY < 40);
  }
  addEventListener('scroll', upd, { passive: true });
  addEventListener('hashchange', () => setTimeout(upd, 0));
  addEventListener('resize', upd);
  addEventListener('load', upd);
  new MutationObserver(upd).observe(document.getElementById('app') || document.body, { childList: true });
  upd();
})();
