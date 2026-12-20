'use strict';
/* Watch, round 7: a playlist plays in its order (or reversed, or shuffled) with Up next following it,
   bookmarks, resume at the exact second, watch-time stats, the "Made with AI" label, stable volume.
   Loaded after watch-app.js, whose functions it wraps. */
(function () {
  const buzz = ms => { try { if (navigator.vibrate) navigator.vibrate(ms); } catch (e) { /* not allowed */ } };

  /* ---------- the playlist you started ---------- */
  const q = window.GT_Q;
  const qLine = () => q && q.tv ? `<p class="gq">${I('list')}<span>Coming up on <a href="${q.href}">${esc(q.name)}</a> · it keeps going</span></p>` : q ? `<p class="gq">${I('list')}<span>Playing from <a href="${q.href}">${esc(q.name)}</a> · ${q.at + 1} of ${q.ids.length}${q.order === 'rev' ? ' · reversed' : q.order === 'shuf' ? ' · shuffled' : ''}</span></p>` : '';
  if (q) {
    const _u = upNextHTML;
    upNextHTML = function () { return _u().replace('</div>', '</div>' + qLine()); };   // eslint-disable-line no-global-assign
    ST.chip = q.key;
    $$('#unc .chip').forEach(c => c.setAttribute('aria-pressed', c.dataset.chip === ST.chip));
    const l = $('#unl'); if (l) l.innerHTML = unList();
    const h = $('#un .unh'); if (h && !$('#un .gq')) h.insertAdjacentHTML('afterend', qLine());
  }
  /* ---------- Genre TV: the channel bar over the title, Next, and the other channels ---------- */
  if (q && q.tv && window.GT_TV) {
    const fol = SH.gfol || [], chs = GT_TV.channels().sort((a, b) => (fol.includes(b.id) - fol.includes(a.id)));
    const bar = () => `<div class="tvb" style="--tv:${q.color || 'var(--text)'}"><div class="tvh"><span class="tvl"><i></i>Genre TV</span><b>${esc(q.name.replace(/ TV$/, ''))}</b><span class="sp"></span><button class="btn tvn" type="button" data-tvnext>Next${I('chevR')}</button></div>`
      + `<nav class="tvc" aria-label="Channels">${chs.map(c => `<a class="chip" href="watch.html?list=tv-${c.id}" aria-pressed="${c.id === q.tv}"${c.id === q.tv ? ' aria-current="true"' : ''}><i style="background:${c.c}"></i>${esc(c.n)}</a>`).join('')}</nav></div>`;
    const _i = infoHTML;
    infoHTML = function () { return bar() + _i(); };   // eslint-disable-line no-global-assign
    const info = $('.info'); if (info && !$('.tvb')) { info.insertAdjacentHTML('afterbegin', bar()); const cur = $('.tvc [aria-current]'); if (cur) cur.scrollIntoView({ block: 'nearest', inline: 'center' }); }
    // on Genre TV, autoplay and Next always go on along the channel, whatever filter Up next shows (switching the filter,
    // here or in the full-screen panel, used to make autoplay take that filter's video and leave the channel)
    const _nx = nextId;
    nextId = function () { return ST.qnext || q.ids.slice(q.at + 1).find(id => id !== W.id && !ST.hid.has(id)) || _nx(); };   // eslint-disable-line no-global-assign
    const frac = () => { const t = E ? E.t : ST.t; return D ? t / D : 0; };
    document.addEventListener('click', e => {
      if (!e.target.closest('[data-tvnext]')) return;
      e.preventDefault(); buzz(7);
      if (frac() < .3) GT_TV.skipped(W.cid);
      openVideo(nextId());
    });
    addEventListener('pagehide', () => { if (frac() >= .9) GT_TV.finished(W.cid); });
  }

  // the next video keeps the playlist (and Watch together) with it
  openVideo = function (id) {   // eslint-disable-line no-global-assign
    if (!id) return; window.__gtNav = true; saveProg();
    const inQ = q && q.ids.includes(id);
    const url = 'watch.html?v=' + id + (inQ ? '&list=' + encodeURIComponent(q.list) + (q.order ? '&order=' + q.order : '') : '') + (WT.code ? '&room=' + WT.code + (WT.host ? '&host=1' : '') : '');
    const go = () => { location.replace(url); };
    if (WT.host && WT.conns.length) { WT.conns.forEach(c => c.open && c.send({ k: 'st', id, t: 0, p: true, r: ST.rate, sent: Date.now() })); setTimeout(go, 250); } else go();
  };

  /* ---------- bookmarks: one tap keeps the moment, marked on the seek bar, listed in Notes ---------- */
  const BM = '<path d="M7 4h10v16l-5-3.5L7 20z"/>';
  const lineAt = t => { let c = null; for (const x of CUES) { if (x[0] <= t + .3) c = x; else break; } const said = c && !/^\s*[\[(][^\])]*[\])]\s*$/.test(c[2]) ? c[2] : ''; return said || (W.hasCh ? W.chapters[chAt(t)][1] : ''); };
  function marks() {
    const tr = $('#trk'); if (!tr) return;
    tr.querySelectorAll('.gbm').forEach(e => e.remove());
    ST.notes.filter(n => n.kind === 'bm').forEach(n => tr.insertAdjacentHTML('beforeend', `<i class="gbm" style="left:${Math.min(100, n.t / (D || 1) * 100)}%"></i>`));
  }
  function bookmark() {
    const t = Math.floor(E ? E.t : ST.t);
    if (ST.notes.some(n => n.kind === 'bm' && Math.abs(n.t - t) < 3)) { ptoast('Already bookmarked here'); return; }
    const said = lineAt(t).replace(/\s+/g, ' ').trim();
    const n = { t, x: said ? `Bookmark · “${said.slice(0, 140)}${said.length > 140 ? '…' : ''}”` : 'Bookmark', kind: 'bm' };
    ST.notes.push(n); syncAll(); marks(); buzz(10);
    const cnt = $('#ncnt'); if (cnt) cnt.textContent = ST.notes.length || '';
    if (ST.panel === 'notes') mountPanel('notes');
    ptoast('Bookmarked ' + clock(t), () => { ST.notes = ST.notes.filter(x => x !== n); syncAll(); marks(); if (ST.panel === 'notes') mountPanel('notes'); });
  }
  PL.querySelectorAll('[data-k=cc]').forEach(b => b.insertAdjacentHTML('beforebegin', `<button class="${b.className}" data-gbm aria-label="Bookmark this moment${b.classList.contains('dk') ? ' (b)' : ''}" title="Bookmark this moment (b)"><svg class="i" viewBox="0 0 24 24" aria-hidden="true">${BM}</svg></button>`));
  document.addEventListener('click', e => { if (e.target.closest('[data-gbm]')) { e.preventDefault(); e.stopPropagation(); bookmark(); showCtl(); } }, true);
  addEventListener('keydown', e => { if (e.key === 'b' && !e.target.closest('input,textarea') && !e.ctrlKey && !e.metaKey && !e.altKey && !ST.mini) { e.preventDefault(); bookmark(); } });
  marks();
  const _late = window.gtLate;
  window.gtLate = function (x) { if (_late) _late(x); setTimeout(marks, 0); };
  const _ndel = typeof notesSave === 'function' ? notesSave : null;
  if (_ndel) notesSave = function () { _ndel(); setTimeout(marks, 0); };   // eslint-disable-line no-global-assign

  /* ---------- resume at the exact second: save on pause, after a seek, and when you leave ---------- */
  let svT = null;
  const soon = () => { clearTimeout(svT); svT = setTimeout(saveProg, 700); };
  const _seek = seek;
  seek = function (t) { _seek(t); soon(); };   // eslint-disable-line no-global-assign
  const _sp = setPlaying;
  setPlaying = function (on) { _sp(on); if (!on) saveProg(); };   // eslint-disable-line no-global-assign

  /* ---------- your stats: watch time per day and video, and a view after 30 seconds ---------- */
  SH.wlog = SH.wlog || {}; SH.vc = SH.vc || {};
  const day = () => { const d = new Date(), p = x => String(x).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`; };
  let last = performance.now(), played = 0, counted = false, dirty = 0;
  setInterval(() => {
    const now = performance.now(), dt = Math.min(2, (now - last) / 1000); last = now;
    if (!ST.playing || ST.ended || SH.hpause) return;
    const d = day(), m = SH.wlog[d] = SH.wlog[d] || {};
    m[W.id] = Math.round(((m[W.id] || 0) + dt) * 10) / 10; played += dt; dirty += dt;
    if (!counted && (played >= 30 || played >= (D || 60) * .5)) { counted = true; SH.vc[W.id] = (SH.vc[W.id] || 0) + 1; shSave(); }
    if (dirty >= 15) { dirty = 0; const ks = Object.keys(SH.wlog).sort(); while (ks.length > 400) delete SH.wlog[ks.shift()]; shSave(); }
  }, 1000);
  addEventListener('pagehide', () => { if (dirty) shSave(); });

  /* ---------- "Made with AI": said plainly under the title ---------- */
  if (W.ai) { const h = $('h1.wt'); if (h) h.insertAdjacentHTML('afterend', `<p class="gai"><svg class="i" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8.5"/><path d="M12 11v5.5M12 7.8v.3"/></svg><span>Altered or synthetic content · ${esc(W.ai)}</span></p>`); }

  /* ---------- stable volume: on unless you turned it off ---------- */
  if (SH.wset.level === undefined) { ST.level = true; EP.level = true; try { if (E && E.fx) E.fx(); } catch (e) { /* needs the sound to pass through */ } }
})();
