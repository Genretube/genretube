/* Start a video's stream lookup the moment a finger or pointer lands on it (or hovers it), so Watch opens with the
   streams already found and YouTube's video server already connected. Works on Home, the genretube pages and Following. */
(function () {
  const done = new Set(), hosts = new Set();
  const idOf = el => {
    const a = el.closest('[data-play],[data-a="play"][data-id],[data-a="playat"][data-id],a[href*="watch.html?v="],a[href^="#watch/"]');
    if (!a) return null;
    const v = a.dataset.play || (a.dataset.id || '').split('|')[0] || (a.getAttribute('href') || '').replace(/^.*(?:[?&]v=|#watch\/)([\w-]{11}).*$/, '$1');
    return /^[\w-]{11}$/.test(v) ? v : null;
  };
  const connect = url => { try { const o = new URL(url).origin; if (hosts.has(o)) return; hosts.add(o); const l = document.createElement('link'); l.rel = 'preconnect'; l.href = o; document.head.appendChild(l); } catch (e) {} };
  let hov = 0;
  const warm = (v, hover) => {
    if (done.has(v) || done.size > 40) return;
    if (hover && ++hov > 8) return;   // a mouse sweeping the page must not queue dozens of lookups
    done.add(v);
    fetch('/api/play/' + v).then(r => r.json()).then(d => { const q = (d.qualities || [])[0]; if (q && q.url) connect(q.url); }).catch(() => done.delete(v));
  };
  let t = 0;
  addEventListener('pointerdown', e => { const v = idOf(e.target); if (v) warm(v); }, { capture: true, passive: true });
  addEventListener('touchstart', e => { const v = idOf(e.target); if (v) warm(v); }, { capture: true, passive: true });
  addEventListener('pointerover', e => { if (e.pointerType !== 'mouse') return; clearTimeout(t); const v = idOf(e.target); if (v) t = setTimeout(() => warm(v, 1), 200); }, { capture: true, passive: true });
})();
/* Searches: start the YouTube search while the person types (and the moment they press Enter), on every page, so the
   search page finds it already done on the server even when it still has to load (Home -> search). */
(function () {
  let t = 0, last = '';
  const box = el => el && el.matches && el.matches('input[type=search],#q,#sq');
  const pre = (q, sure) => {
    q = (q || '').trim(); if (q.length < 3 || q === last) return; last = q;
    const e = encodeURIComponent(q);
    fetch('/api/vsearch?q=' + e + '&sort=&date=&len=', { keepalive: true }).catch(() => {});
    if (sure) fetch('/api/csearch?q=' + e, { keepalive: true }).catch(() => {});
  };
  addEventListener('input', e => { if (!box(e.target)) return; clearTimeout(t); const v = e.target.value; t = setTimeout(() => pre(v), 700); }, true);
  addEventListener('keydown', e => { if (e.key === 'Enter' && box(e.target)) pre(e.target.value, 1); }, true);
})();
