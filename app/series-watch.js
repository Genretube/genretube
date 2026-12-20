'use strict';
/* Series on the Watch page: a "Series" chip in Up next when the creator made the same kind of video on other subjects,
   or this one in parts (series.js finds it). Offered, never chosen for you; picked, autoplay goes along it, and a video
   opened from it keeps the series chip on. Any genre. Loaded after paths-watch.js. */
(function () {
  if (!window.GT_SERIES || typeof W === 'undefined' || !W || !W.id || !W.cid) return;
  if (window.GT_Q) return;   // a playlist or Genre TV you started keeps Up next
  const S = GT_SERIES, KEY = 'Series', sp = new URLSearchParams(location.search), cameAlong = sp.get('series') === '1';
  let s = null, seg = 'line';
  const css = document.createElement('style');
  // the same list look as Path (paths-watch.js only loads it for learning videos)
  css.textContent = `
.gs-h{display:flex;align-items:flex-end;gap:10px;margin:2px 0 6px}
.gs-h>div{flex:1;min-width:0}.gs-h small{display:block;color:var(--mute);font-size:11px;font-weight:600}
.gs-h b{display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;font:700 15px/20px var(--font);letter-spacing:-.01em;overflow:hidden;overflow-wrap:anywhere}
.gs-seg{display:flex;gap:18px;border-bottom:1px solid var(--line,#272727);margin-bottom:10px;overflow-x:auto;scrollbar-width:none}
.gs-seg button{background:none;border:0;color:var(--mute);font:600 13px var(--font);padding:9px 0;border-bottom:2px solid transparent;white-space:nowrap;cursor:pointer}
.gs-seg [aria-selected=true]{color:var(--text,#fff);border-bottom-color:currentColor}
.gs-l{display:block}
.gs-r{display:flex;align-items:flex-start;position:relative;padding:5px 0}
.gs-r:before{content:"";position:absolute;left:var(--gx,6.5px);top:0;bottom:0;width:1px;background:var(--line,#333)}
.gs-k{flex:0 0 46px;font:700 11px/16px var(--font);text-align:right;padding-right:6px;margin-top:2px;white-space:nowrap}
.gs-l.nt .gs-k{display:none}.gs-l:not(.nt){--gx:58.5px}
.gs-d{flex:0 0 7px;height:7px;border-radius:50%;background:var(--text,#fff);margin:6px 7px 0 3.5px;position:relative;z-index:1}
.gs-w{flex:1;min-width:0}
.gs-r.here{background:rgba(255,255,255,.05);border-radius:10px}.gs-r.here .gs-k{color:#ff3b30}.gs-r.here .gs-d{background:#ff3b30;box-shadow:0 0 0 4px rgba(255,59,48,.25)}
.gs-r.dn .gs-t:after{content:" · watched";color:var(--mute)}
.gs-t{display:block;color:var(--mute);font-size:11px;font-weight:600;margin-bottom:1px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.gs-w .ur{grid-template-columns:118px minmax(0,1fr) 24px}`;
  document.head.appendChild(css);
  const fd = x => { x = Math.round(+x || 0); const h = Math.floor(x / 3600), m = Math.floor(x % 3600 / 60), z = n => String(n).padStart(2, '0'); return h ? `${h}:${z(m)}:${z(x % 60)}` : `${m}:${z(x % 60)}`; };
  const pubOf = a => { const m = /(\d+)\s*(second|minute|hour|day|week|month|year)/i.exec(a || ''); if (!m) return ''; const d = +m[1] * ({ second: 0, minute: 0, hour: 0, day: 1, week: 7, month: 30, year: 365 })[m[2].toLowerCase()]; return new Date(Date.now() - d * 864e5).toISOString().slice(0, 10); };
  const reg = v => { if (VD[v.id]) return; VD[v.id] = { t: v.t, ch: v.ch || W.ch, cid: v.cid || W.cid, dur: typeof v.dur === 'number' ? fd(v.dur) : (v.dur || ''), pub: v.pub || pubOf(v.ago), views: v.views || 0, g: W.g, s: W.s || '', why: '', kind: '' }; };
  const noun = () => s.kind === 'parts' ? (s.noun || 'Parts') : 'Series';
  const all = () => s ? [...s.items, ...(s.more || [])] : [];
  const done = () => { const d = new Set(((typeof SH !== 'undefined' && SH && SH.hist) || []).filter(h => (h.p || 0) >= .9).map(h => h.id)); d.add(W.id); return d; };
  // after the video you're on: the rest of the line, then (a series, not parts: the latest episode never goes back to
  // the oldest) what came before it, then the "more like this" side
  const ids = () => { const l = s.items.map(v => v.id), i = Math.max(0, l.indexOf(W.id)); return [...l.slice(i + 1), ...(s.kind === 'parts' ? [] : l.slice(0, i)), ...(s.more || []).map(v => v.id)].filter((x, k, a) => x !== W.id && a.indexOf(x) === k); };

  function rows(list, tags) {
    const dn = done();
    return list.map(v => {
      const me = v.id === W.id, top = me ? 'You’re watching' : '';
      const row = (VD[v.id] ? urow(v.id) : '').replace('<h3>', top ? `<small class="gs-t">${top}</small><h3>` : '<h3>');
      return `<div class="gs-r${me ? ' here' : ''}${dn.has(v.id) && !me ? ' dn' : ''}"><span class="gs-k">${tags ? esc(v.tag || '') : ''}</span><i class="gs-d"></i><div class="gs-w">${row}</div></div>`;
    }).join('');
  }
  function list() {
    if (!s) return `<p class="emp">Looking for this creator's series…</p>`;
    const segs = [['line', s.kind === 'parts' ? noun() : 'In order'], ...((s.more || []).length ? [['more', 'More like this']] : [])];
    if (!segs.some(x => x[0] === seg)) seg = 'line';
    const n = s.items.length, at = s.items.findIndex(v => v.id === W.id) + 1;
    const body = seg === 'line' ? rows(s.items, s.items.some(v => v.tag)) : rows(s.more, false);
    return `<div class="gs-h"><div><small>${s.kind === 'parts' ? (noun() === 'Parts' ? 'In parts' : noun()) : 'Series'} · ${esc(W.ch)}${at && !s.gaps ? ` · ${at} of ${n}` : s.gaps ? ` · ${n} found` : ` · ${n} videos`}</small><b>${esc(seg === 'more' && s.moreLabel ? s.moreLabel : s.label)}</b></div></div>`
      + (segs.length > 1 ? `<div class="gs-seg" role="tablist">${segs.map(([k, l]) => `<button role="tab" aria-selected="${seg === k}" data-sseg="${k}">${esc(l)}</button>`).join('')}</div>` : '')
      + `<div class="gs-l${seg === 'line' && s.items.some(v => v.tag) ? '' : ' nt'}">${body}</div>`;
  }
  const _ul = unList;
  unList = function () { return ST.chip === KEY ? list() : _ul(); };   // eslint-disable-line no-global-assign
  function addChip(select) {
    // after Path when there is one, else first
    if (!GT_CHIPS.some(c => c[0] === KEY)) { const pi = GT_CHIPS.findIndex(c => c[0] === 'Path'); GT_CHIPS.splice(pi >= 0 ? pi + 1 : 0, 0, [KEY, noun()]); }
    NX[KEY] = ids();
    if (select) ST.chip = KEY;
    const c = $('#unc');
    if (c) c.innerHTML = GT_CHIPS.map(([k, l]) => `<button class="chip" data-chip="${esc(k)}" aria-pressed="${ST.chip === k}">${esc(l)}</button>`).join('');
    const l = $('#unl'); if (l && ST.chip === KEY) l.innerHTML = list();
  }
  document.addEventListener('click', e => {
    const x = e.target.closest('[data-sseg]');
    if (x) { e.preventDefault(); seg = x.dataset.sseg; const l = $('#unl'); if (l) l.innerHTML = list(); }
  }, true);

  // autoplay along the series while its chip is on: the next one you haven't finished
  const snext = () => { if (!s || ST.chip !== KEY) return null; const dn = done(); return ids().find(x => !dn.has(x)) || null; };
  const _n = nextId;
  nextId = () => ST.qnext || snext() || _n();   // eslint-disable-line no-global-assign
  const _ov = openVideo;
  openVideo = function (id) {   // eslint-disable-line no-global-assign
    if (s && ST.chip === KEY && id && id !== W.id && all().some(v => v.id === id)) { window.__gtNav = true; saveProg(); location.replace('watch.html?v=' + id + '&series=1'); return; }
    return _ov(id);
  };

  function ready(x) {
    if (!x || !x.items || x.items.length < 2) return;
    s = x; all().forEach(reg);
    addChip(cameAlong && !(new URLSearchParams(location.search).get('path')));
  }
  const have = S.get(W.id);
  if (have !== undefined) { ready(have); return; }
  // looked up after a little watching (3 small lookups), at once when you came along a series
  const me = { id: W.id, t: W.t, ch: W.ch, cid: W.cid, dur: typeof D === 'number' ? D : 0 };
  const go = () => {
    if (!cameAlong && !(ST.started && (ST.t >= 15 || (D && ST.t >= D * .3)))) return setTimeout(go, 3000);
    S.build(me).then(ready).catch(() => { /* offline: no chip */ });
  };
  setTimeout(go, cameAlong ? 0 : 3000);
})();
