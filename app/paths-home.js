'use strict';
/* Paths in Home's Continue watching: a video you finished turns into its path about a day later.
   One card per subject, newest first; it shows the next step and how far along you are, and goes away
   when every step is watched or you remove it (×). History keeps the single videos. Needs paths.js. */
(function () {
  const P = window.GT_PATHS; if (!P) return;
  const HIDE = 'gt.paths.hide', AGE = 0;   // a finished video becomes its path's next step at once (it waited 20 hours)
  const css = document.createElement('style');
  css.textContent = `
.vc.pathc .th{overflow:visible;margin-top:9px}
.vc.pathc .th>a{display:block;position:absolute;inset:0;border-radius:inherit;overflow:hidden}
.vc.pathc .th>a img{width:100%;height:100%;object-fit:cover}
.vc.pathc .th:before{content:"";position:absolute;left:9px;right:9px;top:-5px;height:5px;border-radius:7px 7px 0 0;background:#3b3b3b}
.vc.pathc .th:after{content:"";position:absolute;left:18px;right:18px;top:-9px;height:4px;border-radius:6px 6px 0 0;background:#262626}
.vc.pathc .vm.ya{grid-template-columns:minmax(0,1fr)!important}
.vc.pathc .pk{display:block;font-size:11.5px;font-weight:600;color:var(--mute,#aaa);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;margin-bottom:1px}
.vc.pathc .pk i{display:inline-block;width:6px;height:6px;border-radius:50%;background:#ff3b3b;margin-right:5px;vertical-align:1px}
.vc.pathc .pgp{position:absolute;left:0;right:0;bottom:0;height:3px;background:rgba(255,255,255,.3);z-index:1;border-radius:0 0 10px 10px;overflow:hidden}
.vc.pathc .pgp b{display:block;height:100%;background:#ff3b3b}
.pkg .rmx.padd{opacity:1}
`;
  document.head.appendChild(css);
  const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const fd = s => { s = Math.round(+s || 0); const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = s % 60, z = n => String(n).padStart(2, '0'); return h ? `${h}:${z(m)}:${z(x)}` : `${m}:${z(x)}`; };
  const hidden = () => { try { return JSON.parse(localStorage.getItem(HIDE) || '[]'); } catch (e) { return []; } };
  const keyOf = p => p.main.toLowerCase();
  // the steps in the order the path page plays them
  const order = p => { const seen = new Set(), out = []; [...P.line(p), ...(p.axis === 'time' ? p.deep : [])].forEach(e => { if (!seen.has(e.v.id)) { seen.add(e.v.id); out.push(e); } }); return out; };

  // hist: [[id, at]] newest first; prog: {id: 0..1}. Returns [{at, html}] to mix into the row by time.
  window.GT_PATHCARDS = function (hist, prog) {
    const at = new Map(); (hist || []).forEach(([id, t]) => { if (!at.has(id)) at.set(id, +t || 0); });
    const done = id => (prog[id] || 0) >= .9, hid = new Set(hidden()), seen = new Set(), out = [], now = Date.now();
    P.all().filter(p => at.has(p.id)).sort((a, b) => at.get(b.id) - at.get(a.id)).forEach(p => {
      const t = at.get(p.id), k = keyOf(p);
      if (!done(p.id) || now - t < AGE || seen.has(k) || hid.has(k)) return;
      const all = order(p), n = all.filter(e => done(e.v.id)).length;
      if (n >= all.length) return;
      // the next step: after the furthest step you've watched on the line, else the first one left
      const last = all.reduce((m, e, i) => done(e.v.id) ? i : m, -1), nx = all.slice(last + 1).find(e => !done(e.v.id)) || all.find(e => !done(e.v.id));
      seen.add(k);
      const w = P.where(p, nx), href = 'path.html?v=' + encodeURIComponent(p.id);
      out.push({ at: t, html: `<article class="vc pathc" data-path="${esc(p.id)}"><div class="th"><a href="${href}" aria-label="${esc('Path: ' + p.main)}"><img src="https://i.ytimg.com/vi/${nx.v.id}/mqdefault.jpg" alt="" loading="lazy"></a>`
        + `<span class="du">${fd(nx.v.dur)}</span><i class="pgp"><b style="width:${Math.round(n / all.length * 100)}%"></b></i>`
        + `<button class="rmx" data-prm="${esc(k)}" aria-label="${esc('Remove the path ' + p.main + ' from Continue watching')}">${typeof I === 'function' ? I('x') : '×'}</button></div>`
        + `<div class="vm ya"><div class="vt"><span class="pk"><i></i>Path · ${esc(p.main)}</span><h3><a class="cv" href="${href}">Next: ${esc(nx.v.t)}</a></h3>`
        + `<p class="st num">${n} of ${all.length} done${w ? ' · ' + esc(w) : ''}</p></div></div></article>` });
    });
    return out.slice(0, 6);
  };
  /* ---------- a playlist page: what comes next on the paths of the videos in it ---------- */
  window.GT_KEEPGOING = function (ids, n) {
    const have = new Set(ids), lists = [];
    P.all().forEach(p => {
      const all = order(p);
      if (!all.some(e => have.has(e.v.id))) return;
      // after the furthest step the playlist has, then the deeper side
      const last = all.reduce((m, e, i) => have.has(e.v.id) ? i : m, -1);
      lists.push([...all.slice(last + 1), ...p.deep, ...all.slice(0, last)].filter(e => !have.has(e.v.id)).map(e => ({ e, p })));
    });
    const out = [], seen = new Set();
    for (let r = 0; out.length < n && lists.some(l => l.length); r++) lists.forEach(l => { const x = l.shift(); if (x && !seen.has(x.e.v.id) && out.length < n) { seen.add(x.e.v.id); out.push(x); } });
    return out;
  };
  if (typeof playlistPage === 'function' && typeof extVideo === 'function') {
    const _pp = playlistPage;
    playlistPage = function (key) {   // eslint-disable-line no-global-assign
      const html = _pp(key), L = (typeof COLLECTIONS !== 'undefined' && COLLECTIONS[key]) || (typeof PLAYLISTS !== 'undefined' && PLAYLISTS[key]);
      if (!L || typeof L.ids !== 'function' || L.sys) return html;
      const sug = window.GT_KEEPGOING(L.ids(), 6); if (!sug.length) return html;
      const cards = sug.map(({ e, p }) => {
        const v = extVideo({ id: e.v.id, t: e.v.t, ch: e.v.ch, cid: e.v.cid, dur: e.v.dur, views: e.v.views, g: p.g });
        return card(v, { noGenre: true, why: true, reason: `${e.topic} · on the ${p.main} path`, len: false })
          .replace('<div class="th">', `<div class="th"><button class="rmx padd" data-padd="${esc(v.id)}" data-pl="${esc(key)}" aria-label="${esc('Add ' + v.t + ' to this playlist')}">${I('plus')}</button>`);
      }).join('');
      const sec = `<section class="sec col pkg">${sh('Keep this playlist going', { sub: 'What comes next on the paths of the videos in it' })}<div class="row five">${cards}</div></section>`;
      const i = html.lastIndexOf('<footer');
      return i < 0 ? html + sec : html.slice(0, i) + sec + html.slice(i);
    };
    document.addEventListener('click', e => {
      const b = e.target.closest('[data-padd]'); if (!b) return;
      e.preventDefault(); e.stopImmediatePropagation();
      const L = S.p.lists && S.p.lists[b.dataset.pl], id = b.dataset.padd; if (!L) return;
      if (!L.ids.includes(id)) L.ids.push(id);
      const v = vid(id); if (v && typeof keepExt === 'function') keepExt(v);
      save(); if (typeof snack === 'function') snack(`Added to ${esc(L.name)}`); if (typeof rerender === 'function') rerender();
    }, true);
  }
  // × on a path card: it leaves Continue watching (the path page still works)
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-prm]'); if (!b) return;
    e.preventDefault(); e.stopImmediatePropagation();
    const h = hidden(); h.push(b.dataset.prm);
    try { localStorage.setItem(HIDE, JSON.stringify(h.slice(-200))); } catch (x) { /* full */ }
    const c = b.closest('.vc'); if (c) c.remove();
  }, true);
})();
