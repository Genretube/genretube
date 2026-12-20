'use strict';
/* Paths on the Watch page: the Path chip first in Up next (the line: years, levels or places, with the video you're on marked),
   autoplay that follows the path, and an end card that says where the path goes next.
   The path is built on this device the first time you watch a video (about a minute, in the background) and kept.
   Loaded after watch-extras.js; needs paths.js. A playlist or Genre TV you started keeps priority over the path. */
(function () {
  if (!window.GT_PATHS || typeof W === 'undefined' || !W || !W.id) return;
  // a path is a line through a subject (years, places, basics to niche): it fits learning, not a vlog, a sketch or a
  // match. Elsewhere it only made nonsense ("I live with GothamChess" got a path); a path you came along still shows
  const LEARN = ['history', 'science', 'ideas', 'docs', 'computing', 'engineering'];
  const cameAlong = new URLSearchParams(location.search).get('path') || window.GT_Q;
  if (W.g === 'comedy' && !cameAlong) return;   // a sketch about fast food names McDonald's and Subway: still a sketch
  if (!LEARN.includes(W.g) && !cameAlong && !window.GT_PATH_OK) {
    // the channel's genre isn't a learning one, but this video may still teach something (fern files under Video
    // Essays and explains set theory): wait for Read's topics and look at what is actually said in it
    const MEDIA = /\b(song|single|album|band|singer|rapper|actor|actress|musician|film|television|tv series|miniseries|video game|youtuber|streamer|footballer|cricketer|wrestler|fictional|character)\b/i;
    const t0 = Date.now();
    const wait = () => {
      if (typeof RT === 'undefined' || !RT.done) { if (Date.now() - t0 < 180000) setTimeout(wait, 1500); return; }
      const said = (RT.topics || []).filter(t => t.src === 'said' && (t.n || 0) >= 2 && !MEDIA.test(t.desc || ''));
      if (said.length < 4) return;   // a vlog, a sketch, a match: no path
      window.GT_PATH_OK = 1;
      const s = document.createElement('script'); s.src = 'paths-watch.js'; document.body.appendChild(s);   // run again, allowed
    };
    wait();
    return;
  }
  const P = GT_PATHS, KEY = 'Path', Q = window.GT_Q;
  const css = document.createElement('style');
  css.textContent = `
.ph{display:flex;align-items:flex-end;gap:10px;margin:2px 0 6px}
.ph>div{flex:1;min-width:0}.ph small{display:block;color:var(--mute);font-size:11px;font-weight:600}
.ph b{display:block;font:700 15px/20px var(--font);letter-spacing:-.01em;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.psa{display:flex;align-items:center;gap:2px;color:#3ea6ff;font-size:12.5px;font-weight:600;text-decoration:none;white-space:nowrap}.psa svg{width:15px;height:15px}
.pseg{display:flex;gap:18px;border-bottom:1px solid var(--line,#272727);margin-bottom:10px;overflow-x:auto;scrollbar-width:none}
.pseg button{background:none;border:0;color:var(--mute);font:600 13px var(--font);padding:9px 0;border-bottom:2px solid transparent;white-space:nowrap;cursor:pointer}
.pseg [aria-selected=true]{color:var(--text,#fff);border-bottom-color:currentColor}
.pl{display:grid;gap:0}
.pr{display:grid;grid-template-columns:46px 14px minmax(0,1fr);align-items:start;position:relative;padding:5px 0}
.pl.on .pr:before{content:"";position:absolute;left:52.5px;top:0;bottom:0;width:1px;background:var(--line,#333)}
.pl:not(.on) .pr{grid-template-columns:minmax(0,1fr)}.pl:not(.on) .pk,.pl:not(.on) .pd{display:none}
.pk{font:700 11px/16px var(--font);text-align:right;padding-right:4px;margin-top:2px;white-space:nowrap}
.pd{width:7px;height:7px;border-radius:50%;background:var(--text,#fff);margin:6px 0 0 3.5px;position:relative;z-index:1}
.pr.here{background:rgba(255,255,255,.05);border-radius:10px}.pr.here .pk{color:#ff3b30}.pr.here .pd{background:#ff3b30;box-shadow:0 0 0 4px rgba(255,59,48,.25)}
.pr.dn .ptp:after{content:" · watched";color:var(--mute)}
.ptp{display:block;color:var(--mute);font-size:11px;font-weight:600;margin-bottom:1px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.pw .ur{grid-template-columns:118px minmax(0,1fr) 24px}
.pe.pth{display:block;position:absolute;inset:0;max-width:none;width:auto;isolation:isolate;overflow:hidden}
.pbd{position:absolute;inset:-24px;z-index:-1;background:#000 center/cover;filter:blur(22px) brightness(.36) saturate(1.2)}
.pein{position:absolute;left:0;right:0;bottom:0;padding:0 14px 12px;max-width:560px}
.pth small{color:rgba(255,255,255,.75)}.pth h3{font-size:16px;line-height:21px;color:#fff}.pth p{color:rgba(255,255,255,.7)}
.pth .bt{margin-top:10px}.pth .btn svg{width:15px;height:15px}
.pring{width:15px;height:15px;border-radius:50%;background:conic-gradient(currentColor calc(var(--k)*360deg),rgba(0,0,0,.18) 0);display:inline-block;margin-right:5px;-webkit-mask:radial-gradient(circle,transparent 45%,#000 47%);mask:radial-gradient(circle,transparent 45%,#000 47%)}
.por{display:flex;gap:16px;margin-top:10px;padding-top:9px;border-top:1px solid rgba(255,255,255,.14);font-size:12px;min-width:0}
.por a{display:flex;gap:5px;min-width:0;flex:1;color:rgba(255,255,255,.72);text-decoration:none}.por b{color:#fff;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
@media (min-width:900px){.pein{padding:0 26px 22px}.pth h3{font-size:22px;line-height:28px}.pth small{font-size:12.5px}.pth p{font-size:13px}.por{font-size:13px}}
`;
  document.head.appendChild(css);

  // which path: the one you came along (?path=, or the path you're playing as a queue), else this video's own
  const sp = new URLSearchParams(location.search), QP = Q && /^path-/.test(Q.list || '') ? Q.list.slice(5) : '';
  const along = id => { const x = id && P.get(id); return x && x.main && (x.id === W.id || [...x.next, ...x.deep, ...x.before].some(e => e.v.id === W.id)) ? x : null; };
  let p = null, seg = 'line', touched = false;
  const fd = s => { s = Math.round(+s || 0); const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = s % 60, z = n => String(n).padStart(2, '0'); return h ? `${h}:${z(m)}:${z(x)}` : `${m}:${z(x)}`; };
  const done = () => { const d = new Set((SH.hist || []).filter(h => (h.p || 0) >= .9).map(h => h.id)); d.add(W.id); return d; };
  const reg = x => {
    if (VD[x.id]) return;
    const r = (typeof PD !== "undefined" && PD) && PD.v.find(z => z[0] === x.id);
    VD[x.id] = { t: x.t, ch: x.ch, cid: x.cid, dur: fd(x.dur), pub: r ? r[5] : '', views: x.views || 0, g: W.g, s: '', why: x.src === 'youtube' ? 'From YouTube' : '', kind: '' };
  };
  // the line with the video you're on marked; a step you came to along a path is `me`, the start stays `here`
  const L = () => P.line(p).map(e => Object.assign({}, e, { me: e.v.id === W.id }));
  const ids = () => { const l = L(), i = Math.max(0, l.findIndex(e => e.me)), seen = new Set([W.id]), out = [];
    [...l.slice(i + 1), ...l.slice(0, i), ...p.deep].forEach(e => { if (!seen.has(e.v.id)) { seen.add(e.v.id); out.push(e.v.id); } }); return out; };

  /* ---------- the chip and its list ---------- */
  function rows(list) {
    const dn = done();
    let last = null;
    return list.map(e => {
      const tag = e.tag != null ? (e.tag !== last ? e.tag : '') : '';
      if (e.tag != null) last = e.tag;
      const top = e.me ? 'You’re watching' : e.here ? 'Where you started' : esc(e.topic);
      const row = (VD[e.v.id] ? urow(e.v.id) : '').replace('<h3>', `<small class="ptp">${top}</small><h3>`);
      return `<div class="pr${e.me ? ' here' : ''}${dn.has(e.v.id) && !e.me ? ' dn' : ''}"><span class="pk">${esc(tag)}</span><i class="pd"></i><div class="pw">${row}</div></div>`;
    }).join('');
  }
  function list() {
    if (!p) return `<p class="emp">Finding where this goes next…</p>`;
    const A = P.AX[p.axis], segs = [['line', A[0]], ...(p.deep.length ? [['deep', 'Go deeper']] : []), ...(p.before.length && p.axis !== 'time' ? [['before', 'Bigger picture']] : p.before.length ? [['before', 'Before this']] : [])];
    if (!segs.some(s => s[0] === seg)) seg = 'line';
    const body = seg === 'line' ? rows(L()) : rows((seg === 'deep' ? p.deep : p.before).map(e => Object.assign({ tag: null }, e)));
    return `<div class="ph"><div><small>Path${p.span ? ' · ' + esc(p.span) : ''}</small><b>${esc(p.main)}</b></div><a class="psa" href="path.html?v=${p.id}">See all${I('chevR')}</a></div>`
      + `<div class="pseg" role="tablist">${segs.map(([k, l]) => `<button role="tab" aria-selected="${seg === k}" data-pseg="${k}">${esc(l)}</button>`).join('')}</div>`
      + `<div class="pl${seg === 'line' ? ' on' : ''}">${body}</div>`;
  }
  const _ul = unList;
  unList = function () { return ST.chip === KEY ? list() : _ul(); };   // eslint-disable-line no-global-assign
  function addChip(select) {
    if (!GT_CHIPS.some(c => c[0] === KEY)) GT_CHIPS.splice(Q ? 1 : 0, 0, [KEY, 'Path']);
    NX[KEY] = p ? ids() : [];
    if (select) ST.chip = KEY;
    const c = $('#unc');
    if (c) c.innerHTML = GT_CHIPS.map(([k, l]) => `<button class="chip" data-chip="${esc(k)}" aria-pressed="${ST.chip === k}">${esc(l)}</button>`).join('');
    const l = $('#unl'); if (l && ST.chip === KEY) l.innerHTML = list();
  }
  document.addEventListener('click', e => {
    const s = e.target.closest('[data-pseg]');
    if (s) { e.preventDefault(); seg = s.dataset.pseg; const l = $('#unl'); if (l) l.innerHTML = list(); return; }
    if (e.target.closest('#unc [data-chip]')) touched = true;
  }, true);

  /* ---------- where autoplay goes ---------- */
  // the next step from the video you're on: later on the line first, then the deeper side, then anything left
  const pnext = () => {
    if (!p || Q || ST.chip !== KEY) return null;
    const dn = done(), id = ids().find(x => !dn.has(x)); if (!id) return null;
    const e = [...p.next, ...p.deep, ...p.before].find(x => x.v.id === id) || (p.v.id === id ? { v: p.v } : null);
    if (!e) return null; reg(e.v); return id;
  };
  // a step opened from here keeps the path with it
  const _ov = openVideo;
  openVideo = function (id) {   // eslint-disable-line no-global-assign
    if (p && !Q && id && id !== W.id && (p.v.id === id || [...p.next, ...p.deep, ...p.before].some(e => e.v.id === id)) && (ST.chip === KEY || along(sp.get('path')))) {
      if (!id) return; window.__gtNav = true; saveProg();
      location.replace('watch.html?v=' + id + '&path=' + p.id); return;
    }
    return _ov(id);
  };
  const _n = nextId;
  nextId = () => ST.qnext || pnext() || _n();   // eslint-disable-line no-global-assign
  window.GTPW = {
    // the end card when the next video is the path's next step; null leaves the usual card
    end(id, n, counting) {
      if (!p || Q || ST.qnext || id !== pnext()) return null;
      const all = [...p.next, ...p.deep, ...p.before, { topic: p.main, year: p.year, approx: p.approx, links: p.links, country: p.country, v: p.v }], e = all.find(x => x.v.id === id); if (!e) return null;
      const dn = done(), deeper = p.deep.find(x => x.v.id !== id && !dn.has(x.v.id)), bef = p.before.find(x => x.v.id !== id && !dn.has(x.v.id));
      [deeper, bef].forEach(x => x && reg(x.v));
      const w = P.where(p, e), ring = counting ? `<i class="pring" style="--k:${Math.max(0, n) / 8}"></i>` : '';
      return `<div class="pe pth"><span class="pbd" style="background-image:url(https://i.ytimg.com/vi/${id}/hqdefault.jpg)"></span><div class="pein">`
        + `<small>Next on your path${w ? ' · ' + esc(w) : ''}</small><h3>${esc(e.v.t)}</h3><p>${esc(e.v.ch)} · ${fd(e.v.dur)}</p>`
        + `<div class="bt"><button class="btn sm w" data-v="${id}">${ring || I('play')}Play now</button>${counting ? `<button class="btn sm" data-endcancel>Cancel</button>` : `<button class="btn sm" data-replay>${I('replay')}Replay</button>`}</div>`
        + (deeper || bef ? `<div class="por">${deeper ? `<a href="#" data-v="${deeper.v.id}"><span>Deeper</span><b>${esc(deeper.topic)}</b></a>` : ''}${bef ? `<a href="#" data-v="${bef.v.id}"><span>${p.axis === 'time' ? 'Before' : 'Bigger'}</span><b>${esc(bef.topic)}</b></a>` : ''}</div>` : '')
        + `</div></div>`;
    }
  };

  /* ---------- the path: kept, or built now in the background ---------- */
  function ready(x, atLoad) {
    p = x; if (!p) return;
    [{ v: p.v }, ...p.next, ...p.deep, ...p.before, ...(p.takes || []).map(v => ({ v }))].forEach(e => reg(e.v));
    // offered, not chosen for you: For you stays first unless you came here along this path
    addChip(!Q && !!along(new URLSearchParams(location.search).get('path')));
  }
  // playing a path from its page: the queue's outside videos need their rows, and its title leads back to the page
  const qp = QP && P.get(QP);
  if (qp && qp.main) {
    [{ v: qp.v }, ...qp.next, ...qp.deep, ...qp.before].forEach(e => reg(e.v));
    NX[Q.key] = Q.ids.slice(Q.at + 1).filter(id => VD[id]);
    Q.href = 'path.html?v=' + QP;
    const qa = $('#un .gq a'); if (qa) qa.href = Q.href;
    p = qp; addChip(false);
    const l = $('#unl'); if (l && ST.chip === Q.key) l.innerHTML = unList();
    return;
  }
  const came = along(sp.get('path'));
  if (came && came.id !== W.id) { ready(came, true); return; }
  const have = P.get(W.id);
  if (have) { if (have.main) ready(have, true); return; }
  if (!(typeof PD !== "undefined" && PD)) return;
  // wait for about a minute of watching: the path is a minute of Wikipedia, Wikidata and YouTube traffic, and it used
  // to compete with the video's own first seconds (and run for videos left after ten seconds)
  const go = () => {
    if (!(ST.started && (ST.t >= 60 || (D && D < 240 && ST.t >= D * .4)))) return setTimeout(go, 3000);
    const idle = window.requestIdleCallback || (f => setTimeout(f, 200));
    idle(() => P.build(W.id, { t: W.t, ch: W.ch, cid: W.cid, g: W.g, s: W.s, views: W.views, dur: D }).then(x => x && ready(x, false)));
  };
  setTimeout(go, 4000);

})();
