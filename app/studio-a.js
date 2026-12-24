'use strict';
/* genretube Music, Studio (studio-a): Your day (the top card), On this day, Mix recipes, Smart playlists, Discography runs
   and the Song diary. Approved board: design-lab/music/makers.html (look and wording). Plugs into music-studio.js.
   Everything is made on this device from your own listening (ST.plays, ST.log, ST.liked, ST.artists) and YouTube
   Music's catalogue (/api/m/...). Saved data lives in ST.studio (day, recipes, smart, runs, diary, years). */
(function () {
  const M = window.GTMusic, S = window.GTStudio;
  if (!M || !S || !M.page) return;
  const { ST, esc, j, art, an, keep, toast } = M;
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const enc = encodeURIComponent;
  const DAY = 864e5;

  /* ---------------- icons (the board's) ---------------- */
  const P = {
    back: 'M15 18l-6-6 6-6', play: 'M8 5.5v13l11-6.5z', plus: 'M12 5v14M5 12h14',
    shuf: 'M16 3h5v5M4 20L21 3M21 16v5h-5M15 15l6 6M4 4l5 5', check: 'M5 12.5l4.5 4.5L19 7.5', x: 'M6 6l12 12M18 6L6 18',
    chevR: 'M9 6l6 6-6 6', clock: 'M12 7v5l3 2M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z', sliders: 'M4 7h10M18 7h2M4 17h4M12 17h8M16 5v4M10 15v4',
    rules: 'M4 6h16M4 12h10M4 18h6M18 15v6M15 18h6', pen: 'M4 20h4L19 9l-4-4L4 16z', search: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM20 20l-4-4'
  };
  const I = (n, f) => `<svg class="i sa-i${f ? ' f' : ''}" viewBox="0 0 24 24" aria-hidden="true"><path d="${P[n]}"/></svg>`;

  /* ---------------- small helpers ---------------- */
  const pad2 = n => String(n).padStart(2, '0');
  const dayKey = (d = new Date()) => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
  // a recipe's batch belongs to the morning it was made: a new one from 6 am
  const batchKey = () => dayKey(new Date(Date.now() - 6 * 36e5));
  const hsh = x => { let h = 2166136261; for (const c of String(x)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };
  const rnd = seed => { let a = seed >>> 0 || 1; return () => { a = a + 0x6D2B79F5 >>> 0; let t = a; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };
  const smix = (l, seed) => { l = l.slice(); const r = rnd(seed); for (let i = l.length - 1; i > 0; i--) { const k = Math.floor(r() * (i + 1)); [l[i], l[k]] = [l[k], l[i]]; } return l; };
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const slim = tr => tr && { id: tr.id, t: tr.t, a: (tr.a || []).slice(0, 3), al: tr.al || null, d: tr.d || 0, th: tr.th || '', kind: tr.kind || 'song', y: tr.y || 0 };
  const playable = x => x && x.id && /^(song|video|ugc)$/.test(x.kind || 'song');
  const lead = tr => (tr && tr.a || [])[0] || {};
  const mmss = d => d ? `${Math.floor(d / 60)}:${pad2(Math.round(d % 60))}` : '';
  const lenTxt = mins => mins >= 60 ? `${Math.floor(mins / 60)} h ${pad2(mins % 60)} min` : `${mins} min`;
  const timeNow = (d = new Date()) => d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
  const longDate = ds => { const [y, m, d] = ds.split('-').map(Number); return new Date(y, m - 1, d).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }); };
  const plays = () => ST.plays || {};
  const logs = () => Array.isArray(ST.log) ? ST.log : [];
  const nPlays = id => (plays()[id] && plays()[id].n) || 0;
  let LASTP = null;
  function lastPlayed() {   // id: the last time it played
    const L = logs(); if (LASTP && LASTP.n === L.length) return LASTP.m;
    const m = {}; for (const l of L) if (!m[l.id] || l.at > m[l.id]) m[l.id] = l.at;
    LASTP = { n: L.length, m }; return m;
  }
  const liked = () => (ST.liked || []).filter(playable);
  const isKnown = id => !!plays()[id] || (ST.liked || []).some(x => x.id === id);
  function topArtists(n) {
    const c = {}, nm = {};
    for (const l of logs()) if (l.ai) { c[l.ai] = (c[l.ai] || 0) + 1; nm[l.ai] = l.a; }
    if (!Object.keys(c).length) for (const p of Object.values(plays())) { const a = lead(p.tr); if (a.id) { c[a.id] = (c[a.id] || 0) + p.n; nm[a.id] = a.n; } }
    return Object.keys(c).sort((a, b) => c[b] - c[a]).slice(0, n).map(id => ({ id, n: nm[id], c: c[id] }));
  }
  const listenDays = () => { const s = new Set(); for (const l of logs()) s.add(dayKey(new Date(l.at))); return s.size; };

  // the catalogue, asked once per visit
  const AC = {}, ALC = {};
  const artist = id => AC[id] || (AC[id] = j('/api/m/artist/' + id).catch(e => { delete AC[id]; throw e; }));
  const album = id => ALC[id] || (ALC[id] = j('/api/m/album/' + id).catch(e => { delete ALC[id]; throw e; }));
  const fansOf = A => { const s = A && (A.shelves || []).find(x => /fans might also like|similar/i.test(x.title)); return s ? s.items.filter(x => x.bid && /^UC/.test(x.bid)) : []; };
  const thumbOf = A => (A && (A.th || A.hero || '')) || '';

  // song years: a song carries its year only sometimes, its album always does; kept so each album is asked once
  const YRS = () => S.data('years');
  const yearOf = tr => tr.y || (tr.al && tr.al.id && YRS()[tr.al.id]) || 0;
  let yBusy = false;
  async function fillYears(list, n, done) {
    if (yBusy) return; const Y = YRS();
    const ids = [...new Set(list.filter(x => !x.y && x.al && x.al.id && /^MPRE/.test(x.al.id) && !(x.al.id in Y)).map(x => x.al.id))].slice(0, n);
    if (!ids.length) return; yBusy = true;
    try {
      for (let i = 0; i < ids.length; i += 4) await Promise.all(ids.slice(i, i + 4).map(id => album(id).then(B => { Y[id] = B.y || 0; }).catch(() => { Y[id] = 0; })));
      S.save();
    } finally { yBusy = false; }
    if (done) done();
  }

  // how calm or loud a song is, 0 to 1: measured if the Energy arc has measured it, else read from its title and length
  const CALM = /\b(acoustic|unplugged|piano|lo-?fi|slowed|sleep|lullaby|ambient|reprise|stripped|soft|calm|chill|lullabies|instrumental|reverb)\b/i;
  const LOUD = /\b(remix|party|club|dance|edm|bass|rock|metal|workout|mashup|dj|phonk|drill|hardstyle|banger|anthem|rave|punk|trap)\b/i;
  function energy(tr) {
    const E = (ST.studio && ST.studio.arc && ST.studio.arc.e) || {}, m = E[tr.id];   // studio-b keeps [energy, measured]
    if (Array.isArray(m) && typeof m[0] === 'number') return m[0];
    let e = .5; const s = (tr.t || '') + ' ' + ((tr.al && tr.al.n) || '');
    if (CALM.test(s)) e -= .3; if (LOUD.test(s)) e += .32;
    if (tr.d > 330) e -= .06; if (tr.d && tr.d < 170) e += .06;
    return Math.max(0, Math.min(1, e + ((hsh(tr.id) % 100) / 100 - .5) * .36));
  }

  // song rows, the board's look; they play in order through Music's own lists
  function rows(list, name, extra, sub) {
    const k = keep(list, name, { seq: true });
    return list.map((x, i) => `<div class="sa-r" data-play data-id="${esc(x.id)}" data-k="${k}" data-i="${i}"><img src="${esc(art(x))}" alt="" loading="lazy"><div class="sa-t"><b>${esc(x.t)}</b><span>${esc(sub ? sub(x, i) : an(x))}</span></div>${extra ? extra(x, i) : ''}</div>`).join('');
  }
  const skelRows = n => Array.from({ length: n }, () => '<div class="sa-r sa-sk"><i></i><div class="sa-t"><b></b><span></span></div></div>').join('');
  const tb = (title, go, ghost) => `<div class="sa-mtb"><button class="sa-bk" data-a="back" aria-label="Back">${I('back')}</button><h5>${esc(title)}</h5>${go ? `<button class="sa-go${ghost ? ' ghost' : ''}" data-sa="go">${esc(go)}</button>` : '<span style="width:36px"></span>'}</div>`;
  const dock = (a, b, ia = 'play', ib = 'shuf') => `<div class="sa-dock"><button class="w" data-sa="dock1">${I(ia, ia === 'play')}<span>${esc(a)}</span></button>${b ? `<button data-sa="dock2">${I(ib)}<span>${esc(b)}</span></button>` : ''}</div>`;
  const ring = (p, sz = 112, w = 8) => { const r = (sz - w) / 2, c = 2 * Math.PI * r; return `<svg viewBox="0 0 ${sz} ${sz}" width="${sz}" height="${sz}"><circle cx="${sz / 2}" cy="${sz / 2}" r="${r}" fill="none" stroke="rgba(255,255,255,.14)" stroke-width="${w}"/><circle cx="${sz / 2}" cy="${sz / 2}" r="${r}" fill="none" stroke="#fff" stroke-width="${w}" stroke-linecap="round" stroke-dasharray="${c * p} ${c}"/></svg>`; };
  const sw = (k, on) => `<i class="sa-sw${on ? ' on' : ''}" data-sw="${k}" role="switch" aria-checked="${!!on}"></i>`;
  const setRange = r => r.style.setProperty('--p', ((r.value - r.min) / (r.max - r.min) * 100) + '%');
  const shelfLink = (el, text, go) => { const h = el.closest('.st-shelf') && el.closest('.st-shelf').querySelector('.sh'); if (h && !h.querySelector('.sa-shl')) h.insertAdjacentHTML('beforeend', `<a class="sa-shl" href="#${go}">${esc(text)}</a>`); };
  const sheet = html => M.sheet(`<div class="sa-sh">${html}</div>`);
  const play = (list, name, shuffle) => { list = (list || []).filter(playable); if (!list.length) { toast('Nothing to play yet'); return; } M.playList(list, 0, name, !!shuffle); };

  /* ================= data ================= */
  const RC = () => { const d = S.data('recipes'); d.list = d.list || []; return d.list; };
  const SM = () => { const d = S.data('smart'); d.list = d.list || []; return d.list; };
  const RN = () => { const d = S.data('runs'); d.list = d.list || []; return d.list; };
  const DI = () => { const d = S.data('diary'); d.list = d.list || []; return d.list; };
  const RU = () => { const d = S.data('day'); d.rules = d.rules || []; return d.rules; };

  /* ================= 1 · Mix recipes ================= */
  const newRecipe = seeds => ({ id: uid(), n: '', seeds: seeds || [], nw: 60, yr: 1970, en: 50, len: 1, week: true, daily: true });
  const recipeName = r => r.n || (r.seeds[0] ? r.seeds.length > 1 ? `${r.seeds[0].n} and more` : r.seeds[0].n : 'New recipe');
  const POOL = {};
  // what a recipe cooks from: each seed's own songs, the artists its fans also play, YouTube Music's radio after a song
  function poolOf(seeds) {
    const key = seeds.map(s => s.k + s.id).sort().join('|');
    if (POOL[key]) return POOL[key];
    POOL[key] = (async () => {
      const out = [], near = new Set();
      await Promise.all(seeds.map(async s => {
        try {
          if (s.k === 'a') {
            near.add(s.id);
            const A = await artist(s.id); (A.top || []).filter(playable).forEach(x => out.push(x));
            const fans = fansOf(A).slice(0, 3);
            await Promise.all(fans.map(f => { near.add(f.bid); return artist(f.bid).then(F => (F.top || []).filter(playable).slice(0, 8).forEach(x => out.push(x))).catch(() => { }); }));
          } else {
            const N = await j('/api/m/next/' + s.id); (N.tracks || []).filter(playable).forEach(x => { out.push(x); if (lead(x).id) near.add(lead(x).id); });
          }
        } catch (e) { /* that seed is skipped */ }
      }));
      // songs you know from the same artists
      for (const p of Object.values(plays())) if (near.has(lead(p.tr).id)) out.push(p.tr);
      for (const x of liked()) if (near.has(lead(x).id)) out.push(x);
      const seen = new Set();
      return out.filter(x => x && x.id && !seen.has(x.id) && seen.add(x.id)).map(slim);
    })();
    POOL[key].catch(() => delete POOL[key]);
    return POOL[key];
  }
  function cook(r, pool, k) {
    const want = [30, 60, 120][r.len] * 60, week = Date.now() - 7 * DAY, LP = lastPlayed();
    const rr = rnd(hsh(k + r.id + r.nw + r.en + r.yr));
    let l = pool.filter(x => !(r.week && (LP[x.id] || 0) > week)).filter(x => { const y = yearOf(x); return !y || y >= r.yr; });
    const no = new Set((ST.no || []).map(String)); l = l.filter(x => !no.has(x.id));
    const tgt = r.en / 100;
    const score = x => rr() * .55 + (1 - Math.abs(energy(x) - tgt)) * .45;
    const known = l.filter(x => isKnown(x.id)).map(x => [x, score(x)]).sort((a, b) => b[1] - a[1]).map(a => a[0]);
    const fresh = l.filter(x => !isKnown(x.id)).map(x => [x, score(x)]).sort((a, b) => b[1] - a[1]).map(a => a[0]);
    const out = []; let t = 0, nk = 0, nf = 0; const per = {};
    while (t < want && (known.length || fresh.length)) {
      const wantNew = (nf + 1) / (nk + nf + 1) <= r.nw / 100 + .001;
      const src = (wantNew && fresh.length) || !known.length ? fresh : known;
      const x = src.shift(); const a = lead(x).id || x.id;
      if ((per[a] || 0) >= 3 && (known.length + fresh.length) > 6) continue;   // no one artist runs the batch
      per[a] = (per[a] || 0) + 1; out.push(x); t += x.d || 210; if (src === fresh) nf++; else nk++;
    }
    // the order: songs you know open, new ones between them
    return smix(out, hsh(k + r.id + 'o'));
  }
  async function batch(r, force) {
    const k = r.daily ? batchKey() : (r.batch && r.batch.k) || batchKey();
    if (!force && r.batch && r.batch.k === k && r.batch.v === r.v && r.batch.list.length) return r.batch.list;
    if (!r.seeds.length) return [];
    const pool = await poolOf(r.seeds);
    const list = cook(r, pool, k);
    r.batch = { k, v: r.v, list }; S.save();
    return list;
  }
  const batchSub = r => { const l = (r.batch && r.batch.list) || []; if (!l.length) return 'Slide to taste'; return `${r.daily && r.batch.k === batchKey() ? 'Fresh today · ' : ''}${l.length} songs`; };

  /* ================= 2 · Smart playlists ================= */
  const CH = [['liked', 'played 10 times or more', 'saved to my Library'], ['not played in 60 days', 'not played in 30 days', 'not played in a year', 'played this week'], ['under 4 minutes', 'under 3 minutes', 'of any length', 'over 5 minutes'], ['the 2010s', 'the 2000s', 'the 90s', 'any year']];
  const TOD = [['morning', 'in the morning', 5, 12], ['afternoon', 'in the afternoon', 12, 17], ['evening', 'in the evening', 17, 22], ['night', 'at night', 22, 29]];
  const SORTS = ['Longest unplayed first', 'Most played first', 'Most recently liked first'];
  const newSmart = () => ({ id: uid(), n: 'Rediscover', c: [0, 0, 0, 0], x: {}, so: 0 });
  function smartList(p) {
    const LP = lastPlayed(), now = Date.now(), c = p.c;
    let base = c[0] === 0 ? liked() : c[0] === 1 ? Object.values(plays()).filter(q => q.n >= 10).map(q => q.tr) : liked().concat(...(ST.pls || []).map(q => q.tracks || []));
    const seen = new Set(); base = base.filter(x => playable(x) && !seen.has(x.id) && seen.add(x.id));
    const lp = x => LP[x.id] || 0;
    const f1 = [x => lp(x) < now - 60 * DAY, x => lp(x) < now - 30 * DAY, x => lp(x) < now - 365 * DAY, x => lp(x) >= now - 7 * DAY][c[1]];
    const f2 = [x => x.d && x.d < 240, x => x.d && x.d < 180, () => true, x => x.d > 300][c[2]];
    const f3 = [x => { const y = yearOf(x); return y >= 2010 && y < 2020; }, x => { const y = yearOf(x); return y >= 2000 && y < 2010; }, x => { const y = yearOf(x); return y >= 1990 && y < 2000; }, () => true][c[3]];
    let l = base.filter(f1).filter(f2).filter(f3);
    if (p.x && p.x.a) l = l.filter(x => (x.a || []).some(a => a.id === p.x.a));
    if (p.x && p.x.tod) {
      const T = TOD.find(t => t[0] === p.x.tod), inT = h => { h = h < 5 ? h + 24 : h; return h >= T[2] && h < T[3]; }, n = {}, m = {};
      for (const g of logs()) { n[g.id] = (n[g.id] || 0) + 1; if (inT(new Date(g.at).getHours())) m[g.id] = (m[g.id] || 0) + 1; }
      l = l.filter(x => n[x.id] && (m[x.id] || 0) / n[x.id] >= .5);
    }
    if (p.so === 0) l.sort((a, b) => lp(a) - lp(b));
    else if (p.so === 1) l.sort((a, b) => nPlays(b.id) - nPlays(a.id));
    return l;
  }
  const smartSentence = p => {
    const x = p.x || {};
    return `Songs I’ve <span class="sa-ch" data-c="0">${esc(CH[0][p.c[0]])}</span>, <span class="sa-ch" data-c="1">${esc(CH[1][p.c[1]])}</span>, <span class="sa-ch" data-c="2">${esc(CH[2][p.c[2]])}</span>, from <span class="sa-ch" data-c="3">${esc(CH[3][p.c[3]])}</span>`
      + (x.a ? `, by <span class="sa-ch" data-c="a">${esc(x.an || 'an artist')}</span>` : '') + (x.tod ? `, that I play <span class="sa-ch" data-c="tod">${esc(TOD.find(t => t[0] === x.tod)[1])}</span>` : '') + '.';
  };
  const agoTxt = at => { if (!at) return 'never played'; const d = Math.floor((Date.now() - at) / DAY); return d < 1 ? 'played today' : `last played ${d} day${d === 1 ? '' : 's'} ago`; };

  /* ================= 10 · Your day, your rules ================= */
  const DAYS = [['all', 'Every day'], ['wd', 'Weekdays'], ['we', 'Weekends'], ['sat', 'Saturdays'], ['sun', 'Sundays']];
  const dayOk = (dy, d) => { const w = d.getDay(); return dy === 'all' || (dy === 'wd' && w > 0 && w < 6) || (dy === 'we' && (w === 0 || w === 6)) || (dy === 'sat' && w === 6) || (dy === 'sun' && w === 0); };
  const mins = t => { const [h, m] = String(t || '0:0').split(':').map(Number); return h * 60 + (m || 0); };
  const allDay = r => !r.f || !r.t;
  const inTime = (r, d) => { if (allDay(r)) return true; const n = d.getHours() * 60 + d.getMinutes(), f = mins(r.f), t = mins(r.t); return t > f ? n >= f && n < t : n >= f || n < t; };
  const h12 = t => { let [h, m] = String(t).split(':').map(Number); h = h % 12 || 12; return m ? `${h}:${pad2(m)}` : String(h); };
  const ruleWhen = r => `${DAYS.find(d => d[0] === r.dy)[1]}, ${allDay(r) ? 'all day' : `${h12(r.f)} to ${h12(r.t)}`}`;
  const span = r => allDay(r) ? 1440 : ((mins(r.t) - mins(r.f)) + 1440) % 1440 || 1440;
  function ruleNow(d = new Date()) {
    // the most particular rule wins: a Sunday rule over an every-day one, a short window over a long one
    const spec = r => (r.dy === 'all' ? 0 : r.dy === 'wd' || r.dy === 'we' ? 1 : 2) * 2000 - span(r);
    return RU().filter(r => dayOk(r.dy, d) && inTime(r, d)).sort((a, b) => spec(b) - spec(a))[0] || null;
  }
  function nextRule(d = new Date()) {
    for (let m = 15; m < 24 * 60; m += 15) { const t = new Date(d.getTime() + m * 6e4), r = ruleNow(t); if (r && !allDay(r)) return [r, t]; }
    return null;
  }
  // what a rule can play
  const SRC_K = { hour: 'Mix of the hour', forgot: 'Forgotten favourites', liked: 'Liked songs', repeat: 'On repeat' };
  function srcOpts() {
    return [...RC().map(r => ({ k: 'recipe', id: r.id, n: recipeName(r), kind: 'Recipe' })), ...SM().map(p => ({ k: 'smart', id: p.id, n: p.n, kind: 'Smart playlist' })),
      ...Object.entries(SRC_K).map(([k, n]) => ({ k, id: '', n, kind: n }))];
  }
  const srcOf = src => srcOpts().find(o => o.k === src.k && (o.id || '') === (src.id || '')) || { k: 'hour', id: '', n: SRC_K.hour, kind: SRC_K.hour };
  function hourList() {
    const c = ST.mixc && ST.mixc.hour; if (c && c.list && c.list.length) return c.list;
    const h = new Date().getHours(), cut = Date.now() - 120 * DAY, n = {};
    for (const l of logs()) { if (l.at < cut) continue; const lh = new Date(l.at).getHours(); if (Math.min(Math.abs(lh - h), 24 - Math.abs(lh - h)) <= 2) n[l.id] = (n[l.id] || 0) + 1; }
    let ids = Object.keys(n).sort((a, b) => n[b] - n[a]);
    if (ids.length < 10) ids = ids.concat(Object.keys(plays()).sort((a, b) => nPlays(b) - nPlays(a)).filter(id => !n[id]));
    const l = ids.map(id => plays()[id] && plays()[id].tr).filter(Boolean).slice(0, 50);
    return l.length ? smix(l, hsh(dayKey() + h)) : smix(liked(), hsh(dayKey())).slice(0, 50);
  }
  function forgotten() {
    const LP = lastPlayed(), cut = Date.now() - 42 * DAY;
    return Object.values(plays()).filter(p => p.n >= 3 && (LP[p.tr.id] || 0) < cut).sort((a, b) => b.n - a.n).map(p => p.tr).slice(0, 40);
  }
  function onRepeat() {
    const cut = Date.now() - 7 * DAY, n = {};
    for (const l of logs()) if (l.at >= cut) n[l.id] = (n[l.id] || 0) + 1;
    return Object.keys(n).filter(id => n[id] >= 2 && plays()[id]).sort((a, b) => n[b] - n[a]).map(id => plays()[id].tr).slice(0, 40);
  }
  async function resolve(src) {
    if (src.k === 'recipe') { const r = RC().find(x => x.id === src.id); return r ? batch(r) : []; }
    if (src.k === 'smart') { const p = SM().find(x => x.id === src.id); return p ? smartList(p) : []; }
    if (src.k === 'forgot') return forgotten();
    if (src.k === 'liked') return smix(liked(), hsh(dayKey()));
    if (src.k === 'repeat') return onRepeat();
    return hourList();
  }
  // rules to suggest: from the hours you usually listen, or before there are any, a wake-up, a focus hour, a wind-down
  const PRESET = [['Slow start', 5, 11, 7, 10, 'hour'], ['Focus', 11, 17, 13, 17, 'hour'], ['Drive home', 17, 21, 18, 20, 'hour'], ['Wind down', 21, 29, 22, 26, 'liked']];
  function suggestions() {
    const have = new Set(RU().map(r => r.n)), cut = Date.now() - 45 * DAY, by = Array(24).fill(0), wd = Array(24).fill(0);
    let tot = 0, we = 0;
    for (const l of logs()) { if (l.at < cut) continue; const d = new Date(l.at), h = d.getHours(); by[h]++; tot++; if (d.getDay() > 0 && d.getDay() < 6) wd[h]++; else we++; }
    const hhmm = h => `${pad2(h % 24)}:00`;
    let out;
    if (tot < 20) out = [];
    else {
      out = [];
      for (const [n, a, b, , , k] of PRESET) {
        let c = 0, w = 0, f = a, fv = -1;
        for (let h = a; h < b; h++) { c += by[h % 24]; w += wd[h % 24]; }
        if (c < Math.max(5, tot * .1)) continue;
        // the busiest three hours of that part of the day, starting on an hour you do listen
        for (let h = a; h <= b - 3; h++) { const v = by[h % 24] + by[(h + 1) % 24] + by[(h + 2) % 24] + (by[h % 24] ? .5 : 0); if (v > fv) { fv = v; f = h; } }
        out.push({ n, dy: w / c >= .75 ? 'wd' : 'all', f: hhmm(f), t: hhmm(f + 3), src: { k, id: '' } });
      }
      if (we / tot >= .22 && forgotten().length >= 8) out.push({ n: 'Old favourites', dy: 'sun', f: '', t: '', src: { k: 'forgot', id: '' } });
    }
    return out.filter(s => !have.has(s.n));
  }

  /* ================= 8 · Discography runs ================= */
  const RORD = [['old', 'oldest first'], ['new', 'newest first'], ['loved', 'most loved first']];
  const tkey = (t, a) => String(t || '').toLowerCase().replace(/\(.*?\)|\[.*?\]|feat\..*$/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim() + '|' + String(a || '').toLowerCase();
  async function runData(run, tok) {
    const A = await artist(run.id);
    if (!run.th) run.th = thumbOf(A) || run.th;
    const sh = (A.shelves || []), al = (sh.find(x => /^albums$/i.test(x.title)) || { items: [] }).items.slice();
    if (run.sg) al.push(...(sh.find(x => /singles/i.test(x.title)) || { items: [] }).items);
    let L = al.filter(x => x.bid && /^MPRE/.test(x.bid));
    if (run.live !== false) L = L.filter(x => !/\blive\b/i.test(x.t));
    const heardT = new Set(); for (const p of Object.values(plays())) heardT.add(tkey(p.tr.t, lead(p.tr).n));
    const out = [];
    for (let i = 0; i < L.length; i += 3) {
      if (tok && !M.live(tok)) return null;
      const got = await Promise.all(L.slice(i, i + 3).map(x => album(x.bid).then(B => ({ x, B })).catch(() => null)));
      for (const g of got) if (g) {
        const tracks = (g.B.tracks || []).filter(playable);
        const heard = tracks.filter(t => plays()[t.id] || heardT.has(tkey(t.t, lead(t).n || run.n)));
        out.push({ bid: g.x.bid, t: g.B.t || g.x.t, y: g.B.y || g.x.y || 0, th: g.B.th || g.x.th, tracks, heard: new Set(heard.map(t => t.id)), loved: heard.reduce((s, t) => s + nPlays(t.id), 0) });
      }
    }
    const o = run.o || 'old';
    out.sort((a, b) => o === 'new' ? b.y - a.y : o === 'loved' ? b.loved - a.loved || a.y - b.y : a.y - b.y);
    const tot = out.reduce((s, a) => s + a.tracks.length, 0), hd = out.reduce((s, a) => s + a.heard.size, 0);
    run.st = { p: tot ? hd / tot : 0, fin: out.filter(a => a.tracks.length && a.heard.size >= a.tracks.length).length, al: out.length, tot, hd, t: Date.now() };
    S.save();
    return out;
  }
  const startRun = a => { let r = RN().find(x => x.id === a.id); if (!r) { r = { id: a.id, n: a.n, th: a.th || '', at: Date.now(), o: 'old', sg: false, live: true }; RN().unshift(r); S.save(); } location.hash = 'st-run/' + a.id; };

  /* ================= 9 · Song diary ================= */
  const onThisDay = () => { const t = dayKey(), md = t.slice(5), y = t.slice(0, 4); return DI().filter(e => e.back !== false && e.d.slice(5) === md && e.d.slice(0, 4) < y).sort((a, b) => b.d.localeCompare(a.d)); };

  /* ================= starter content: made once per device, for someone with any history ================= */
  const hasHistory = () => logs().length > 0 || Object.keys(plays()).length > 0 || liked().length > 0 || (ST.artists || []).some(a => a && a.id);
  const ST0 = () => { const d = S.data('starter'); d.gone = d.gone || []; d.runs = d.runs || {}; return d; };
  const seedArtists = n => { const out = []; for (const a of topArtists(n).concat((ST.artists || []).filter(a => a && a.id))) if (!out.some(o => o.id === a.id)) out.push({ k: 'a', id: a.id, n: a.n, th: a.th || '' }); return out.slice(0, n); };
  // everything here comes from this person's own listening: names, seeds and rules. What their data can't support is left out
  const andNames = l => l.length > 1 ? `${l.slice(0, -1).join(', ')} and ${l[l.length - 1]}` : l[0] || '';
  function mainBand() {   // the part of the day they play most, if there's a clear one
    const c = {}; let tot = 0;
    for (const l of logs()) { let h = new Date(l.at).getHours(); h = h < 5 ? h + 24 : h; const T = TOD.find(t => h >= t[2] && h < t[3]); if (T) { c[T[0]] = (c[T[0]] || 0) + 1; tot++; } }
    const k = Object.keys(c).sort((a, b) => c[b] - c[a])[0];
    return k && tot >= 10 && c[k] / tot >= .3 ? k : null;
  }
  function starter() {
    const d = ST0(); if (d.done || !hasHistory()) return;
    d.done = Date.now();
    const A = seedArtists(4), songs = liked().concat((ST.recent || []).filter(playable)), sl = [];
    for (const x of songs) if (!sl.some(o => o.id === x.id)) sl.push(x);
    const sSeed = x => ({ k: 's', id: x.id, n: x.t, th: art(x) });
    const add = (n, seeds, nw) => { if (!seeds.length || !n) return; RC().push(Object.assign(newRecipe(seeds), { n, nw, starter: 1, week: false })); };
    if (A.length >= 2) add(`${A[0].n}, ${A[1].n} and more`, A.slice(0, 3), 35);
    else if (A.length) add(`More ${A[0].n}`, A.slice(0, 1), 35);
    if (sl.length) add(`Songs like ${sl[0].t}`, sl.slice(0, 3).map(sSeed), 60);
    if (A.length >= 3) add(`New to you, near ${A[2].n}`, [A[2]].concat(A[3] ? [A[3]] : []), 90);
    // smart playlists: a rule set to their own top artist, and to the part of the day they really listen; kept only if it gives songs
    const tryRules = (n, x, so) => {
      for (const c0 of [0, 1, 2]) for (const c1 of [3, 1, 0, 2]) {
        const p = Object.assign(newSmart(), { n, c: [c0, c1, 2, 3], x, starter: 1, so });
        if (smartList(p).length >= 3) { SM().push(p); return; }
      }
    };
    const ta = topArtists(1)[0];
    if (ta && logs().length) tryRules(`${ta.n}, your way`, { a: ta.id, an: ta.n }, 1);
    const band = mainBand();
    if (band) tryRules(`Your ${band} songs`, { tod: band }, 0);
    S.save();
    RC().forEach(r => r.seeds.forEach(sd => { if (sd.k === 'a' && !sd.th) artist(sd.id).then(X => { sd.th = thumbOf(X); S.save(); }).catch(() => { }); }));
  }

  /* ================= Studio page: the parts ================= */
  // the top card: what your rules say fits right now
  S.add('a-day', { shelf: 'top', order: 10, render(el, tok) {
    const r = ruleNow(), rules = RU().length, fresh = logs().length < 20;
    if (!rules && fresh && !hasHistory()) {
      // a cover to colour the card: a song you like or played, the first mix, or an artist you picked
      const tr = (ST.liked || [])[0] || (ST.recent || [])[0] || (ST.mixc && ST.mixc.hour && ST.mixc.hour.list || [])[0], pic = tr ? art(tr) : ((ST.artists || []).find(a => a && a.th) || {}).th;
      el.innerHTML = `<div class="sa-ln"><div class="sa-hero" data-go="st-day"><div class="sa-bgc"${pic ? ` style="background-image:url('${esc(pic)}')"` : ''}></div>
        <div><small>YOUR DAY</small><h1>Music that follows your day</h1></div>
        <div class="sa-bt"><span>Set a wake-up, a focus hour, a wind-down.<br>This card plays whichever fits the time.</span><span class="sa-pb">${I('plus')}</span></div></div></div>`;
      return;
    }
    const src = r ? r.src : { k: 'hour', id: '' }, nx = !r && rules ? nextRule() : null;
    const title = r ? r.n : (ST.hname && ST.hname.t) || SRC_K.hour;
    const sg = !rules ? suggestions()[0] : null;
    const chip = r ? `Your rule: ${ruleWhen(r).replace(/^\w/, c => c.toLowerCase())}` : nx ? `Next: ${nx[0].n} at ${timeNow(nx[1])}` : sg ? `Try a rule: ${sg.n}, ${ruleWhen(sg).replace(/^\w/, c => c.toLowerCase())}` : SRC_K.hour;
    el.innerHTML = `<div class="sa-ln"><div class="sa-hero" data-go="st-day"><div class="sa-bgc"></div>
      <div><small>RIGHT NOW · ${esc(timeNow())}</small><h1>${esc(title)}</h1><span class="sa-rl">${I('clock')}${esc(chip)}</span></div>
      <div class="sa-bt"><span class="sa-who">&nbsp;</span><button class="sa-pb" data-sa="heroplay" aria-label="Play ${esc(title)}">${I('play', 1)}</button></div></div></div>`;
    resolve(src).then(L => {
      if (!M.live(tok)) return;
      L = (L || []).filter(playable);
      if (!L.length && src.k !== 'hour') L = hourList().filter(playable);   // a rule whose list is empty today: the mix of the hour, under its name
      el._list = L; el._name = title;
      const f = L[0], names = [...new Set(L.map(x => lead(x).n).filter(Boolean))];
      if (f) $('.sa-bgc', el).style.backgroundImage = `url('${art(f)}')`;
      $('.sa-who', el).innerHTML = f ? `${esc(names.slice(0, 2).join(', '))}${names.length > 2 ? `<br>and ${names.length - 2} more` : ''} · starts with <b>${esc(f.t)}</b>` : 'Play a few songs and this fills in';
    }).catch(() => { });
  } });

  // On this day: a diary line from a year ago (or more), with its song
  S.add('a-otd', { shelf: 'top', order: 20, render(el) {
    const L = onThisDay(); if (!L.length) return;
    el.innerHTML = `<div class="sa-otdw">${S.shelf('On this day').replace('</div>', `<a class="sa-shl" href="#st-diary">Diary</a></div>`)}<div class="sa-ln">${L.slice(0, 3).map(e => { const k = keep([e.tr], 'Song diary', { seq: true }); return `<div class="sa-otd2" data-play data-id="${esc(e.tr.id)}" data-k="${k}" data-i="0"><img src="${esc(art(e.tr))}" alt=""><div><small>${esc(longDate(e.d).toUpperCase())}</small><q>${esc(e.line)}</q></div></div>`; }).join('')}</div></div>`;
  } });

  // Your recipes: your recipes and smart playlists, each with today's batch
  S.add('a-recipes', { shelf: 'recipes', order: 10, render(el, tok) {
    starter();
    const R = RC(), Sm = SM();
    if (!R.length && !Sm.length) {
      const picks = (ST.artists || []).filter(a => a && a.id).slice(0, 3), from = picks.length ? picks : topArtists(3).map(a => ({ id: a.id, n: a.n }));
      const nm = from.map(a => a.n);
      const who = nm.length > 1 ? `${nm.slice(0, -1).join(', ')} and ${nm[nm.length - 1]}` : nm[0];
      el.innerHTML = `<div class="sa-ln"><div class="sa-empty"><b>Make your first recipe</b><span>${who ? `Start from ${esc(who)}, ${picks.length ? 'the artists you picked' : 'the artists you play most'}. Then slide to taste.` : 'Start from two or three songs or artists. Then slide to taste.'}</span><button data-sa="firstrecipe">Make a recipe</button></div></div>`;
      el._from = from; return;
    }
    shelfLink(el, 'New', 'st-recipe/new');
    const cv = urls => `${urls.slice(0, 4).map(u => `<img src="${esc(u)}" alt="" loading="lazy">`).join('')}`;
    const covR = r => { const l = (r.batch && r.batch.list) || []; const u = [...new Set(l.map(art))]; return u.length >= 4 ? u : u.concat(r.seeds.map(s => s.th).filter(Boolean)).slice(0, 4); };
    const card = r => `<div class="sa-rc" data-go="st-recipe/${esc(r.id)}" data-rc="${esc(r.id)}"><div class="sa-cv${covR(r).length < 4 ? ' one' : ''}">${cv(covR(r))}<div class="sa-ov">${esc(recipeName(r))}</div></div><h4>${esc(recipeName(r))}</h4><p>${esc(batchSub(r))}</p></div>`;
    const scard = p => { const l = smartList(p), u = [...new Set(l.map(art))]; return `<div class="sa-rc" data-go="st-smart/${esc(p.id)}"><div class="sa-cv${u.length < 4 ? ' one' : ''}">${cv(u)}<div class="sa-ov">${esc(p.n)}</div></div><h4>${esc(p.n)}</h4><p>Smart · ${l.length} songs</p></div>`; };
    el.innerHTML = `<div class="sa-ln"><div class="sa-row">${R.map(card).join('')}${Sm.map(scard).join('')}<div class="sa-rc new" data-go="st-recipe/new"><div class="sa-cv">${I('plus')}</div><h4>New recipe</h4><p>Slide to taste</p></div></div></div>`;
    // the morning's batches, one recipe at a time
    (async () => {
      for (const r of R) {
        if (!M.live(tok)) return;
        if (r.batch && r.batch.k === (r.daily ? batchKey() : r.batch.k) && r.batch.v === r.v) continue;
        try { await batch(r); } catch (e) { continue; }
        if (!M.live(tok)) return;
        const c = el.querySelector(`[data-rc="${CSS.escape(r.id)}"]`); if (c) c.outerHTML = card(r);
      }
    })();
  } });

  // Make something: the two tools here (the rest are studio-b's)
  const toolRow = (i, b, s, go) => `<div class="sa-ln"><div class="sa-tools"><div class="sa-tool" data-go="${go}"><span class="ic">${I(i)}</span><span class="t"><b>${esc(b)}</b><span>${esc(s)}</span></span><span class="cv">${I('chevR')}</span></div></div></div>`;
  S.add('a-mk-recipe', { shelf: 'make', order: 10, render(el) { el.innerHTML = toolRow('sliders', 'Recipe', 'A mix you build with sliders', 'st-recipe/new'); } });
  S.add('a-mk-smart', { shelf: 'make', order: 20, render(el) { el.innerHTML = toolRow('rules', 'Smart playlist', 'A playlist that updates itself', 'st-smart/new'); } });

  // Your runs: artists you're working through, a ring each
  S.add('a-runs', { shelf: 'runs', order: 10, render(el, tok) {
    const R = RN();
    const sug = !R.length ? seedArtists(3).filter(a => !ST0().gone.includes('run:' + a.id)) : [];
    if (!R.length && sug.length) {
      const C = ST0().runs;
      const tile = a => { const c = C[a.id] || {}; return `<div class="sa-rn" data-sa="runstart" data-id="${esc(a.id)}" data-n="${esc(a.n)}" data-th="${esc(c.th || a.th || '')}" data-sr="${esc(a.id)}"><div class="pic">${ring(c.p || 0, 120, 5)}${c.th || a.th ? `<img src="${esc(c.th || a.th)}" alt="" loading="lazy">` : '<i></i>'}</div><b>${esc(a.n)}</b><span>${c.t ? Math.round(c.p * 100) + '% heard' : '&nbsp;'}</span></div>`; };
      el.innerHTML = `<div class="sa-ln"><div class="sa-runrow">${sug.map(tile).join('')}<div class="sa-rn new" data-sa="runpick"><div class="pic"><span>${I('plus')}</span></div><b>New run</b><span>&nbsp;</span></div></div></div>`;
      (async () => {
        for (const a of sug) {
          if (!M.live(tok)) return;
          if (C[a.id] && Date.now() - C[a.id].t < 12 * 36e5) continue;
          const tmp = { id: a.id, n: a.n, th: a.th, o: 'old', sg: false, live: true };
          try { await runData(tmp, tok); } catch (e) { continue; }
          if (!M.live(tok) || !tmp.st) return;
          C[a.id] = { p: tmp.st.p, th: tmp.th || '', t: Date.now() }; S.save();
          const t = el.querySelector(`[data-sr="${CSS.escape(a.id)}"]`); if (t) t.outerHTML = tile(a);
        }
      })();
      return;
    }
    if (!R.length) {
      const top = logs().length >= 20 ? topArtists(1)[0] : null;
      el.innerHTML = `<div class="sa-ln"><div class="sa-empty"><b>Pick an artist to work through</b><span>genretube plays their albums in order and keeps your place.</span><button data-sa="${top ? 'runtop' : 'runpick'}">${top ? `Start a run: ${esc(top.n)}` : 'Start a run'}</button></div></div>`;
      el._top = top; return;
    }
    shelfLink(el, 'See all', 'st-runs');
    const rn = r => `<div class="sa-rn" data-go="st-run/${esc(r.id)}" data-rn="${esc(r.id)}"><div class="pic">${ring((r.st && r.st.p) || 0, 120, 5)}${r.th ? `<img src="${esc(r.th)}" alt="" loading="lazy">` : '<i></i>'}</div><b>${esc(r.n)}</b><span>${r.st ? Math.round(r.st.p * 100) + '% heard' : '&nbsp;'}</span></div>`;
    el.innerHTML = `<div class="sa-ln"><div class="sa-runrow">${R.map(rn).join('')}<div class="sa-rn new" data-sa="runpick"><div class="pic"><span>${I('plus')}</span></div><b>New run</b><span>&nbsp;</span></div></div></div>`;
    (async () => {
      for (const r of R.slice(0, 6)) {
        if (!M.live(tok)) return;
        if (r.st && Date.now() - r.st.t < 6 * 36e5 && r.th) continue;
        try { await runData(r, tok); } catch (e) { continue; }
        if (!M.live(tok)) return;
        const c = el.querySelector(`[data-rn="${CSS.escape(r.id)}"]`); if (c) c.outerHTML = rn(r);
      }
    })();
  } });

  /* ================= pages ================= */
  // Your day: the rules, and which one is the top of Studio at a time
  S.page('day', 'Your day', (tok, main) => {
    const pg = document.createElement('div'); pg.className = 'sa-pg'; main.appendChild(pg);
    const draw = sel => {
      const R = RU().slice().sort((a, b) => (allDay(a) - allDay(b)) || mins(a.f) - mins(b.f)), cur = ruleNow(), sug = suggestions();
      if (sel == null) sel = cur ? cur.id : R[0] ? R[0].id : null;
      const slot = (r, i, sg) => { const s = srcOf(r.src), tags = [s.kind].concat(s.k === 'recipe' || s.k === 'smart' ? [s.n] : []); return `<div class="sa-slot${sg ? ' sg' : r.id === sel ? ' on' : ''}" data-slot="${sg ? 's' + i : esc(r.id)}"><span class="h">${allDay(r) ? esc(DAYS.find(d => d[0] === r.dy)[1].slice(0, 3)) : esc(r.f)}</span><div class="rl"><b>${esc(r.n)}</b><span>${esc(ruleWhen(r))}</span>${tags.map(t => `<em>${esc(t)}</em>`).join('')}${sg ? '<em class="w">Add</em>' : r.id === sel ? '<em class="w">Edit</em>' : ''}</div></div>`; };
      pg.innerHTML = `<div class="sa-mk">${tb('Your day', 'Done')}
        ${R.length ? `<div class="sa-now" data-o="now"><div class="sa-bgc"></div><small></small><b></b><span>Top of Studio at this time</span></div><div class="sa-hl" style="margin-top:12px"></div>
        <div class="sa-day">${R.map((r, i) => slot(r, i)).join('')}</div>` : `<div class="sa-ttl"><small>YOUR DAY</small><h4>Music that follows your day</h4><p>Set a wake-up, a focus hour, a wind-down. The top of Studio plays whichever fits the time.</p></div><div class="sa-hl"></div>`}
        <div class="sa-tg sa-add" data-sa="addrule"><span>+ Add a rule</span></div>
        ${sug.length ? `<div class="sa-hl"></div><div class="sa-lab">${logs().length >= 20 ? 'Suggested from when you listen' : 'Suggested'}</div><div class="sa-day">${sug.map((s, i) => slot(s, i, 1)).join('')}</div>` : ''}</div>`;
      pg._sug = sug;
      const r = R.find(x => x.id === sel), n = $('[data-o=now]', pg);
      if (r && n) {
        const on = cur && cur.id === r.id;
        $('small', n).textContent = on ? `RIGHT NOW · ${timeNow()}` : `${DAYS.find(d => d[0] === r.dy)[1].toUpperCase()} · ${allDay(r) ? 'ALL DAY' : timeNow(new Date(2000, 0, 1, ...r.f.split(':').map(Number))).toUpperCase()}`;
        $('b', n).textContent = r.n;
        resolve(r.src).then(L => { if (!M.live(tok) || !L || !L[0]) return; const b = $('[data-o=now] .sa-bgc', pg); if (b) b.style.backgroundImage = `url('${art(L[0])}')`; }).catch(() => { });
      }
      pg._sel = sel;
    };
    pg._draw = draw; draw();
  });

  // a recipe: seeds, sliders, today's batch
  S.page('recipe', 'Recipe', (tok, main, args) => {
    const id = args[0] || 'new', saved = RC().find(r => r.id === id);
    const r = saved ? JSON.parse(JSON.stringify(saved)) : newRecipe(id === 'new' && main._seeds ? main._seeds : (S._seeds || []));
    S._seeds = null;
    const pg = document.createElement('div'); pg.className = 'sa-pg'; main.appendChild(pg); pg._r = r; pg._saved = !!saved;
    pg.innerHTML = `<div class="sa-mk">${tb(saved ? 'Recipe' : 'New recipe', 'Save')}
      <div class="sa-ttl"><small>RECIPE</small><input class="sa-nm" data-o="nm" value="${esc(r.n)}" placeholder="${esc(recipeName(r))}" maxlength="60" aria-label="Recipe name"><p data-o="dl">${r.daily ? 'A fresh batch every morning, ready by 6.' : 'Keeps this batch until you change it.'}</p></div>
      <div class="sa-hl"></div>
      <div class="sa-lab">Start from</div>
      <div class="sa-seeds" data-o="seeds"></div>
      <div class="sa-hl"></div>
      <div class="sa-sl"><div class="sa-top">How new<em data-o="new"></em></div><input type="range" min="0" max="100" value="${r.nw}" data-k="nw" aria-label="How new"><div class="ends"><span>Songs I know</span><span>All new</span></div></div>
      <div class="sa-sl"><div class="sa-top">Years<em data-o="yr"></em></div><input type="range" min="1970" max="${new Date().getFullYear()}" value="${r.yr}" data-k="yr" aria-label="Years"><div class="ends"><span>1970</span><span>Now</span></div></div>
      <div class="sa-sl"><div class="sa-top">Energy<em data-o="en"></em></div><input type="range" min="0" max="100" value="${r.en}" data-k="en" aria-label="Energy"><div class="ends"><span>Calm</span><span>Loud</span></div></div>
      <div class="sa-lab" style="margin-top:6px">Length</div>
      <div class="sa-segs" data-seg="len">${['30 min', '1 hour', '2 hours'].map((t, i) => `<button class="${i === r.len ? 'on' : ''}" data-i="${i}">${t}</button>`).join('')}</div>
      <div class="sa-tg" style="margin-top:8px"><span>Nothing I played this week</span>${sw('week', r.week)}</div>
      <div class="sa-tg"><span>New batch every morning<small>Ready by 6 am</small></span>${sw('daily', r.daily)}</div>
      <div class="sa-hl"></div>
      <div class="sa-lab">Today’s batch <b data-o="cnt"></b></div>
      <div class="sa-rows" data-o="rows">${skelRows(5)}</div>
      ${saved ? '<button class="sa-del" data-sa="delrecipe">Delete recipe</button>' : ''}</div>${dock('Play', 'Shuffle')}`;
    $$('input[type=range]', pg).forEach(setRange);
    pg._draw = () => recipeDraw(pg, tok);
    recipeSeeds(pg); pg._draw();
  });
  function recipeSeeds(pg) {
    const r = pg._r;
    $('[data-o=seeds]', pg).innerHTML = r.seeds.map((s, i) => `<div class="sa-seed" data-sa="seedx" data-i="${i}">${s.th ? `<img src="${esc(s.th)}" alt=""${s.k === 's' ? ' class="sa-sq"' : ''}>` : '<span class="add"></span>'}<span>${esc(s.n)}</span></div>`).join('')
      + (r.seeds.length < 5 ? `<div class="sa-seed" data-sa="seedadd"><span class="add">${I('plus')}</span><span>Add</span></div>` : '');
    const nm = $('[data-o=nm]', pg); if (nm) nm.placeholder = recipeName(Object.assign({}, r, { n: '' }));
  }
  function recipeLabels(pg) {
    const r = pg._r;
    $('[data-o=new]', pg).textContent = r.nw < 10 ? 'Songs I know' : r.nw > 90 ? 'All new to you' : `${r.nw}% new to you`;
    $('[data-o=yr]', pg).textContent = r.yr <= 1970 ? 'Any year' : `${r.yr} to now`;
    $('[data-o=en]', pg).textContent = r.en < 34 ? 'Calm' : r.en < 67 ? 'In between' : 'Loud';
  }
  async function recipeDraw(pg, tok) {
    const r = pg._r; recipeLabels(pg);
    const box = $('[data-o=rows]', pg), cnt = $('[data-o=cnt]', pg);
    if (!r.seeds.length) { box.innerHTML = '<p class="sa-hint">Add a song or an artist to start from, and a batch appears here.</p>'; cnt.textContent = ''; pg._list = []; return; }
    const my = (pg._n = (pg._n || 0) + 1);
    box.classList.add('fade');
    let pool; try { pool = await poolOf(r.seeds); } catch (e) { pool = []; }
    if (!M.live(tok) || my !== pg._n) return;
    const list = cook(r, pool, r.daily ? batchKey() : (r.batch && r.batch.k) || batchKey());
    pg._list = list;
    const secs = list.reduce((s, x) => s + (x.d || 210), 0);
    cnt.textContent = list.length ? `${list.length} songs · ${lenTxt(Math.round(secs / 60))}` : '';
    setTimeout(() => {
      if (my !== pg._n) return;
      box.innerHTML = list.length ? rows(list, recipeName(r), x => isKnown(x.id) ? `<span class="d">${mmss(x.d)}</span>` : '<span class="tag w">New</span>') : '<p class="sa-hint">Nothing fits these sliders yet. Try a wider range of years or more seeds.</p>';
      box.classList.remove('fade');
    }, 180);
    // years for the slider, once
    if (r.yr > 1970) fillYears(pool, 40, () => { if (M.live(tok) && my === pg._n) pg._draw(); });
  }

  // a smart playlist: a sentence with words you tap
  S.page('smart', 'Smart playlist', (tok, main, args) => {
    const id = args[0] || 'new', saved = SM().find(p => p.id === id);
    const p = saved ? JSON.parse(JSON.stringify(saved)) : newSmart();
    const pg = document.createElement('div'); pg.className = 'sa-pg'; main.appendChild(pg); pg._p = p; pg._saved = !!saved;
    pg.innerHTML = `<div class="sa-mk">${tb('Smart playlist', 'Save')}
      <div class="sa-ttl"><small>SMART PLAYLIST</small><input class="sa-nm" data-o="nm" value="${esc(p.n)}" placeholder="Rediscover" maxlength="60" aria-label="Playlist name"></div>
      <div class="sa-hl"></div>
      <div class="sa-sent" data-o="sent"></div>
      <div class="sa-cnt"><b data-o="n">0</b><span>songs · updates as you listen</span></div>
      <div class="sa-hl"></div>
      <div class="sa-lab">Sorted by <b data-sa="sort" data-o="so" style="cursor:pointer">${SORTS[p.so]}</b></div>
      <div class="sa-rows" data-o="rows"></div>
      ${saved ? '<button class="sa-del" data-sa="delsmart">Delete playlist</button>' : ''}</div>${dock('Play', 'Shuffle')}`;
    pg._draw = () => smartDraw(pg, tok); pg._draw();
    fillYears(smartBase(p), 60, () => { if (M.live(tok)) pg._draw(); });
  });
  const smartBase = p => liked().concat(Object.values(plays()).map(q => q.tr), ...(ST.pls || []).map(q => q.tracks || [])).filter(Boolean);
  function smartDraw(pg) {
    const p = pg._p, l = smartList(p), LP = lastPlayed();
    $('[data-o=sent]', pg).innerHTML = smartSentence(p) + `<br><span class="sa-add" data-sa="smartadd">+ Add a rule</span>`;
    $('[data-o=n]', pg).textContent = l.length; $('[data-o=so]', pg).textContent = SORTS[p.so];
    pg._list = l;
    const box = $('[data-o=rows]', pg); box.classList.add('fade');
    setTimeout(() => {
      box.innerHTML = l.length ? rows(l.slice(0, 200), p.n || 'Smart playlist', x => `<span class="d">${mmss(x.d)}</span>`, x => `${lead(x).n || an(x)} · ${agoTxt(LP[x.id])}`) : `<p class="sa-hint">${liked().length || Object.keys(plays()).length ? 'No songs fit this yet. Tap a grey word to change it.' : 'Like a few songs and play some music, and this fills itself.'}</p>`;
      box.classList.remove('fade');
    }, 160);
  }

  // a run: an artist's albums in order, ticked off as you hear them
  S.page('run', 'Run', async (tok, main, args) => {
    const id = args[0], run = RN().find(r => r.id === id);
    const pg = document.createElement('div'); pg.className = 'sa-pg'; main.appendChild(pg);
    if (!run) { pg.innerHTML = `<div class="sa-mk">${tb('Run')}<p class="sa-hint">This run has ended.</p></div>`; return; }
    const paint = A => {
      const st = run.st || { p: 0, fin: 0, al: 0, tot: 0, hd: 0 };
      const nx = A && A.find(a => a.tracks.length && a.heard.size < a.tracks.length);
      pg._next = nx;
      pg.innerHTML = `<div class="sa-mk">${tb('Run', 'Order', 1)}
        <div class="sa-runh"><div class="sa-ring">${ring(st.p)}<b>${Math.round(st.p * 100)}%</b></div><div class="t"><b>${esc(run.n)}</b><span>${A ? `${st.fin} of ${st.al} albums finished<br>${st.hd} of ${st.tot} songs heard` : '&nbsp;<br>&nbsp;'}</span></div></div>
        <div class="sa-hl"></div>
        <div class="sa-lab">${run.sg ? 'Albums and singles' : 'Albums'}, ${RORD.find(o => o[0] === (run.o || 'old'))[1]}</div>
        ${A ? A.map((a, i) => { const p = a.tracks.length ? a.heard.size / a.tracks.length : 0, done = a.tracks.length && p >= 1; return `<div class="sa-alb" data-sa="alb" data-i="${i}"><img src="${esc(a.th)}" alt="" loading="lazy"><div class="t"><b>${esc(a.t)}</b><span>${a.y ? a.y + ' · ' : ''}${done ? 'Finished' : p ? Math.round(p * 100) + '% heard' : 'Not started'}</span>${p && !done ? `<div class="bar"><i style="width:${p * 100}%"></i></div>` : ''}</div><span class="ck${done ? '' : ' o'}">${done ? I('check') : ''}</span></div>`; }).join('') || '<p class="sa-hint">No albums found for this artist.</p>'
          : Array.from({ length: 4 }, () => '<div class="sa-alb sa-sk"><i></i><div class="t"><b></b><span></span></div></div>').join('')}
      </div>${A ? A.length ? dock(nx ? `Continue: ${nx.t}` : 'Play from the start') : '' : ''}`;
      pg._A = A;
    };
    paint(null);
    try { const A = await runData(run, tok); if (A && M.live(tok)) paint(A); }
    catch (e) { if (M.live(tok)) pg.innerHTML = `<div class="sa-mk">${tb('Run')}<p class="sa-hint">That did not load. Check your connection.</p></div>`; }
    pg._run = run; pg._paint = paint;
  });
  S.page('runs', 'Your runs', (tok, main) => {
    const pg = document.createElement('div'); pg.className = 'sa-pg'; main.appendChild(pg);
    pg.innerHTML = `<div class="sa-mk">${tb('Your runs', 'New', 1)}<div class="sa-rows">${RN().map(r => `<div class="sa-r sa-rr" data-go="st-run/${esc(r.id)}"><div class="sa-mring">${ring((r.st && r.st.p) || 0, 52, 3)}${r.th ? `<img src="${esc(r.th)}" alt="">` : ''}</div><div class="sa-t"><b>${esc(r.n)}</b><span>${r.st ? `${Math.round(r.st.p * 100)}% heard · ${r.st.fin} of ${r.st.al} albums finished` : ''}</span></div><span class="cv">${I('chevR')}</span></div>`).join('') || '<p class="sa-hint">No runs yet.</p>'}</div></div>`;
  });

  // the diary: lines pinned to songs, the one from this day on top
  S.page('diary', 'Song diary', (tok, main) => {
    const pg = document.createElement('div'); pg.className = 'sa-pg'; main.appendChild(pg);
    const otd = onThisDay()[0], rest = DI().filter(e => e !== otd).sort((a, b) => b.d.localeCompare(a.d) || b.at - a.at);
    const top = otd || null;
    pg._top = top || rest[0] || null;
    const ent = e => { const [y, m, d] = e.d.split('-').map(Number), dt = new Date(y, m - 1, d); return `<div class="sa-ent" data-sa="ent" data-id="${esc(e.id)}"><div class="dt"><b>${pad2(d)}</b><span>${dt.toLocaleDateString('en-GB', { month: 'short' }).toUpperCase().slice(0, 3)}${y !== new Date().getFullYear() ? ' ' + y : ''}</span></div><div class="bd"><p>${esc(e.line)}</p><div class="sg"><img src="${esc(art(e.tr))}" alt="" loading="lazy"><span>${esc(e.tr.t)} · ${esc(lead(e.tr).n || '')}</span></div></div></div>`; };
    pg.innerHTML = `<div class="sa-mk">${tb('Song diary', 'Pin a song')}
      ${top ? `<div class="sa-otd" data-sa="ent" data-id="${esc(top.id)}"><img src="${esc(art(top.tr))}" alt=""><div class="tx"><small>ON THIS DAY · ${esc(longDate(top.d).toUpperCase())}</small><q>${esc(top.line)}</q><span>${esc(top.tr.t)} · ${esc(lead(top.tr).n || '')}</span></div></div>` : ''}
      ${rest.length ? `<div class="sa-lab" style="margin-top:${top ? 20 : 4}px">${top ? 'Earlier' : 'Your lines'}</div>${rest.map(ent).join('')}` : top ? '' : '<div class="sa-ttl"><small>SONG DIARY</small><h4>Pin a song to a moment.</h4><p>One line about where you were when a song mattered. A year later, on the same day, it comes back in Studio with the song ready to play.</p></div>'}
      </div>${dock('Play the song', 'Write a line', 'play', 'pen')}`;
  });

  /* ================= sheets ================= */
  function ruleSheet(r, isNew) {
    const o = srcOpts(), cur = srcOf(r.src);
    sheet(`<h3>${isNew ? 'New rule' : 'Edit rule'}</h3>
      <div class="sa-fl"><label>Name</label><input class="sa-in" data-o="rn" value="${esc(r.n)}" placeholder="Slow start" maxlength="40"></div>
      <div class="sa-fl"><label>Days</label><div class="sa-chips" data-o="rd">${DAYS.map(([k, t]) => `<button class="${r.dy === k ? 'on' : ''}" data-v="${k}">${t}</button>`).join('')}</div></div>
      <div class="sa-fl"><label>Time</label><div class="sa-tm"><input type="time" class="sa-in" data-o="rf" value="${esc(r.f || '07:00')}"${allDay(r) ? ' disabled' : ''}><span>to</span><input type="time" class="sa-in" data-o="rt" value="${esc(r.t || '10:00')}"${allDay(r) ? ' disabled' : ''}></div>
        <div class="sa-tg" style="padding:10px 0 0"><span>All day</span>${sw('allday', allDay(r))}</div></div>
      <div class="sa-fl"><label>What plays</label><div class="sa-pick" data-o="rs">${o.map(s => `<button class="${s.k === cur.k && (s.id || '') === (cur.id || '') ? 'on' : ''}" data-k="${s.k}" data-id="${esc(s.id)}"><b>${esc(s.n)}</b>${s.k === 'recipe' || s.k === 'smart' ? `<span>${esc(s.kind)}</span>` : ''}</button>`).join('')}</div></div>
      <div class="sa-btns"><button class="w" data-sa="rulesave" data-id="${esc(r.id || '')}">Save</button>${isNew ? '' : `<button data-sa="ruledel" data-id="${esc(r.id)}">Delete</button>`}</div>`);
  }
  async function seedSheet(pg) {
    const r = pg._r, has = new Set(r.seeds.map(s => s.k + s.id));
    const sug = [];
    const push = (k, id, n, th, sub) => { if (id && !has.has(k + id) && !sug.some(s => s.k + s.id === k + id)) sug.push({ k, id, n, th, sub }); };
    (ST.artists || []).slice(0, 6).forEach(a => push('a', a.id, a.n, a.th, 'Artist'));
    topArtists(6).forEach(a => push('a', a.id, a.n, '', 'Artist'));
    (ST.recent || []).filter(playable).slice(0, 6).forEach(x => push('s', x.id, x.t, art(x), lead(x).n || 'Song'));
    const li = s => `<button class="sa-opt" data-sa="seedpick" data-k="${s.k}" data-id="${esc(s.id)}" data-n="${esc(s.n)}" data-th="${esc(s.th || '')}"><span class="pic${s.k === 's' ? ' sa-sq' : ''}">${s.th ? `<img src="${esc(s.th)}" alt="">` : ''}</span><span class="t"><b>${esc(s.n)}</b><span>${esc(s.sub)}</span></span></button>`;
    sheet(`<h3>Start from</h3><div class="sa-srch">${I('search')}<input class="sa-in" data-o="sq" placeholder="Search songs and artists" autocomplete="off"></div><div data-o="sres">${sug.map(li).join('')}</div>`);
    // artists with no picture yet get theirs from the catalogue
    sug.filter(s => s.k === 'a' && !s.th).forEach(s => artist(s.id).then(A => { const b = document.querySelector(`#sheet [data-sa=seedpick][data-id="${CSS.escape(s.id)}"]`); const t = thumbOf(A); if (b && t) { b.dataset.th = t; $('.pic', b).innerHTML = `<img src="${esc(t)}" alt="">`; } }).catch(() => { }));
    const q = $('#sheet [data-o=sq]'); let qt = 0;
    q.addEventListener('input', () => {
      clearTimeout(qt); qt = setTimeout(async () => {
        const v = q.value.trim(), box = $('#sheet [data-o=sres]'); if (!box) return;
        if (!v) { box.innerHTML = sug.map(li).join(''); return; }
        try {
          const R = await j('/api/m/search?q=' + enc(v)); if (q.value.trim() !== v) return;
          const out = [];
          const top = R.top && R.top.kind === 'artist' ? [R.top] : [];
          top.concat(R.artists || []).slice(0, 4).forEach(a => { if (a.bid && !out.some(o => o.id === a.bid)) out.push({ k: 'a', id: a.bid, n: a.t, th: a.th, sub: 'Artist' }); });
          (R.songs || []).filter(playable).slice(0, 6).forEach(x => out.push({ k: 's', id: x.id, n: x.t, th: art(x), sub: an(x) }));
          box.innerHTML = out.map(li).join('') || '<p class="sa-hint">Nothing found. Try another spelling.</p>';
        } catch (e) { box.innerHTML = '<p class="sa-hint">That did not load. Check your connection.</p>'; }
      }, 280);
    });
  }
  async function runSheet() {
    const has = new Set(RN().map(r => r.id)), sug = [];
    const push = (id, n, th) => { if (id && !has.has(id) && !sug.some(s => s.id === id)) sug.push({ id, n, th }); };
    topArtists(8).forEach(a => push(a.id, a.n, ''));
    (ST.artists || []).slice(0, 8).forEach(a => push(a.id, a.n, a.th));
    const li = s => `<button class="sa-opt" data-sa="runstart" data-id="${esc(s.id)}" data-n="${esc(s.n)}" data-th="${esc(s.th || '')}"><span class="pic">${s.th ? `<img src="${esc(s.th)}" alt="">` : ''}</span><span class="t"><b>${esc(s.n)}</b><span>${nPlaysOf(s.id)}</span></span></button>`;
    sheet(`<h3>Start a run</h3><p>Pick an artist to work through. genretube plays their albums in order and keeps your place.</p><div class="sa-srch">${I('search')}<input class="sa-in" data-o="sq" placeholder="Search artists" autocomplete="off"></div><div data-o="sres">${sug.map(li).join('')}</div>`);
    sug.filter(s => !s.th).forEach(s => artist(s.id).then(A => { const b = document.querySelector(`#sheet [data-sa=runstart][data-id="${CSS.escape(s.id)}"]`); const t = thumbOf(A); if (b && t) { b.dataset.th = t; $('.pic', b).innerHTML = `<img src="${esc(t)}" alt="">`; } }).catch(() => { }));
    const q = $('#sheet [data-o=sq]'); let qt = 0;
    q.addEventListener('input', () => {
      clearTimeout(qt); qt = setTimeout(async () => {
        const v = q.value.trim(), box = $('#sheet [data-o=sres]'); if (!box) return;
        if (!v) { box.innerHTML = sug.map(li).join(''); return; }
        try {
          const R = await j('/api/m/search?q=' + enc(v)); if (q.value.trim() !== v) return;
          const L = (R.top && R.top.kind === 'artist' ? [R.top] : []).concat(R.artists || []).filter((a, i, l) => a.bid && l.findIndex(b => b.bid === a.bid) === i).slice(0, 8);
          box.innerHTML = L.map(a => li({ id: a.bid, n: a.t, th: a.th })).join('') || '<p class="sa-hint">Nothing found. Try another spelling.</p>';
        } catch (e) { box.innerHTML = '<p class="sa-hint">That did not load. Check your connection.</p>'; }
      }, 280);
    });
  }
  const nPlaysOf = id => { let n = 0; for (const l of logs()) if (l.ai === id) n++; return n ? `${n} play${n === 1 ? '' : 's'}` : 'Artist'; };
  function pinSheet(e) {
    const isNew = !e, tr = e ? e.tr : M.cur();
    const pick = (ST.recent || []).filter(playable).slice(0, 12);
    const chosen = tr && playable(tr) ? slim(tr) : null;
    sheet(`<h3>${isNew ? 'Pin a song' : 'Your line'}</h3>
      <div class="sa-fl"><label>Song</label><div data-o="psong">${chosen ? songChip(chosen) : '<p class="sa-hint" style="padding:0">Pick a song below.</p>'}</div>
        ${isNew ? `<div class="sa-pks">${pick.map((x, i) => `<button data-sa="pinpick" data-i="${i}" class="${chosen && chosen.id === x.id ? 'on' : ''}"><img src="${esc(art(x))}" alt=""></button>`).join('')}</div>` : ''}</div>
      <div class="sa-fl"><label>The line</label><input class="sa-in" data-o="pline" value="${esc(e ? e.line : '')}" placeholder="Where you were when it mattered" maxlength="160"></div>
      <div class="sa-fl"><label>Date</label><input type="date" class="sa-in" data-o="pdate" value="${esc(e ? e.d : dayKey())}" max="${dayKey()}"></div>
      <div class="sa-tg" style="padding:6px 0"><span>Comes back on this day<small>In Studio, a year later</small></span>${sw('back', e ? e.back !== false : true)}</div>
      <div class="sa-btns"><button class="w" data-sa="pinsave" data-id="${esc(e ? e.id : '')}">${isNew ? 'Pin it' : 'Save'}</button>${isNew ? '' : `<button data-sa="pinplay" data-id="${esc(e.id)}">Play the song</button><button data-sa="pindel" data-id="${esc(e.id)}">Delete</button>`}</div>`);
    const sh = $('#sheet .sa-sh'); sh._tr = chosen; sh._pick = pick;
  }
  const songChip = x => `<div class="sa-r" style="padding:4px 0"><img src="${esc(art(x))}" alt=""><div class="sa-t"><b>${esc(x.t)}</b><span>${esc(an(x))}</span></div></div>`;
  function smartAddSheet(pg) {
    const p = pg._p, x = p.x || {};
    const opts = [];
    if (!x.a) opts.push(['a', 'By an artist', 'Only songs by one artist']);
    if (!x.tod) opts.push(['tod', 'When I play them', 'Morning, afternoon, evening or night']);
    sheet(`<h3>Add a rule</h3>${opts.length ? opts.map(([k, b, s]) => `<button class="sa-opt" data-sa="smartx" data-k="${k}"><span class="t"><b>${b}</b><span>${s}</span></span></button>`).join('') : '<p>Every rule is in the sentence. Tap a grey word to change it.</p>'}
      ${x.a || x.tod ? `<div class="sa-btns"><button data-sa="smartclr">Remove the extra rules</button></div>` : ''}`);
  }

  /* ================= taps ================= */
  const pgOf = () => $('#main .sa-pg');
  // the top card's play button sits on a card that opens Your day: caught before Music's own taps see it
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-sa=heroplay]'); if (!b) return;
    e.stopPropagation(); e.preventDefault();
    const part = b.closest('.st-part'); if (part && part._list) play(part._list, part._name);
  }, true);
  document.addEventListener('input', e => {
    const t = e.target, pg = t.closest('.sa-pg'); if (!pg) return;
    if (t.matches('input[type=range][data-k]') && pg._r) { pg._r[t.dataset.k] = +t.value; setRange(t); recipeLabels(pg); clearTimeout(pg._t); pg._t = setTimeout(pg._draw, 120); }
    if (t.matches('[data-o=nm]')) { if (pg._r) pg._r.n = t.value.trim(); if (pg._p) pg._p.n = t.value.trim(); }
  });
  document.addEventListener('click', async e => {
    const t = e.target;
    // a switch anywhere in Studio
    const swi = t.closest('.sa-sw');
    if (swi && swi.closest('.sa-pg, .sa-sh')) {
      swi.classList.toggle('on'); swi.setAttribute('aria-checked', swi.classList.contains('on'));
      const pg = swi.closest('.sa-pg'), k = swi.dataset.sw, on = swi.classList.contains('on');
      if (pg && pg._r && (k === 'week' || k === 'daily')) { pg._r[k] = on; if (k === 'daily') $('[data-o=dl]', pg).textContent = on ? 'A fresh batch every morning, ready by 6.' : 'Keeps this batch until you change it.'; pg._draw(); }
      if (k === 'allday') $$('#sheet [data-o=rf], #sheet [data-o=rt]').forEach(i => { i.disabled = on; });
      return;
    }
    // chips and pickers inside a sheet
    const chip = t.closest('#sheet .sa-chips button, #sheet .sa-pick button');
    if (chip) { [...chip.parentElement.children].forEach(b => b.classList.toggle('on', b === chip)); return; }
    // the Studio page
    const a = t.closest('[data-sa]'); if (!a) {
      const slot = t.closest('.sa-slot'); if (slot) slotTap(slot);
      const seg = t.closest('.sa-segs button'); if (seg) segTap(seg);
      const ch = t.closest('.sa-ch'); if (ch) smartTap(ch);
      return;
    }
    const k = a.dataset.sa, pg = a.closest('.sa-pg') || pgOf(), route = (location.hash.slice(1) || '').split('/')[0];
    e.preventDefault();
    if (k === 'firstrecipe') { const part = a.closest('.st-part'), from = (part && part._from) || []; const r = newRecipe(from.map(x => ({ k: 'a', id: x.id, n: x.n, th: x.th || '' }))); S._seeds = r.seeds; location.hash = 'st-recipe/new'; return; }
    if (k === 'runtop') { const part = a.closest('.st-part'); if (part && part._top) { const top = part._top; startRun({ id: top.id, n: top.n }); } return; }
    if (k === 'runpick') { runSheet(); return; }
    if (k === 'runstart') { M.closeSheet(); startRun({ id: a.dataset.id, n: a.dataset.n, th: a.dataset.th }); return; }
    if (k === 'addrule') { ruleSheet({ n: '', dy: 'wd', f: '07:00', t: '10:00', src: { k: 'hour', id: '' } }, true); return; }
    if (k === 'rulesave' || k === 'ruledel') {
      const R = RU(), i = R.findIndex(r => r.id === a.dataset.id);
      if (k === 'ruledel') { if (i >= 0) R.splice(i, 1); S.save(); M.closeSheet(); toast('Rule deleted'); }
      else {
        const sh = $('#sheet'), ad = $('.sa-sw[data-sw=allday]', sh).classList.contains('on'), so = $('[data-o=rs] button.on', sh) || $('[data-o=rs] button', sh);
        const r = { id: a.dataset.id || uid(), n: $('[data-o=rn]', sh).value.trim() || 'My rule', dy: ($('[data-o=rd] button.on', sh) || {}).dataset ? $('[data-o=rd] button.on', sh).dataset.v : 'all', f: ad ? '' : $('[data-o=rf]', sh).value || '07:00', t: ad ? '' : $('[data-o=rt]', sh).value || '10:00', src: { k: so.dataset.k, id: so.dataset.id || '' } };
        if (!ad && r.f === r.t) { toast('Pick an end time after the start'); return; }
        if (i >= 0) R[i] = r; else R.push(r);
        S.save(); M.closeSheet(); toast(i >= 0 ? 'Rule saved' : 'Rule added');
      }
      if (route === 'st-day' && pg && pg._draw) pg._draw(); return;
    }
    if (k === 'go') {
      if (route === 'st-day') { M.back(); return; }
      if (route === 'st-recipe' && pg._r) {
        const r = pg._r; if (!r.seeds.length) { toast('Add a song or an artist first'); return; }
        r.v = (r.v || 0) + 1; r.batch = { k: r.daily ? batchKey() : batchKey(), v: r.v, list: pg._list || [] };
        const L = RC(), i = L.findIndex(x => x.id === r.id); if (i >= 0) L[i] = r; else L.unshift(r);
        S.save(); toast(i >= 0 ? 'Recipe saved' : 'Recipe saved. A fresh batch every morning.'); M.back(); return;
      }
      if (route === 'st-smart' && pg._p) { const p = pg._p; p.n = p.n || 'Rediscover'; const L = SM(), i = L.findIndex(x => x.id === p.id); if (i >= 0) L[i] = p; else L.unshift(p); S.save(); toast('Smart playlist saved'); M.back(); return; }
      if (route === 'st-run') { const run = pg._run; if (!run) return; sheet(`<h3>Order</h3><div class="sa-fl"><div class="sa-chips" data-o="ro">${RORD.map(([k2, t2]) => `<button class="${(run.o || 'old') === k2 ? 'on' : ''}" data-v="${k2}">${t2.replace(/^\w/, c => c.toUpperCase())}</button>`).join('')}</div></div><div class="sa-tg" style="padding:8px 0"><span>Singles and EPs too</span>${sw('sg', run.sg)}</div><div class="sa-tg" style="padding:8px 0"><span>Skip live albums</span>${sw('live', run.live !== false)}</div><div class="sa-btns"><button class="w" data-sa="runset" data-id="${esc(run.id)}">Done</button><button data-sa="runend" data-id="${esc(run.id)}">End this run</button></div>`); return; }
      if (route === 'st-runs') { runSheet(); return; }
      if (route === 'st-diary') { pinSheet(null); return; }
      return;
    }
    if (k === 'runset' || k === 'runend') {
      const R = RN(), i = R.findIndex(r => r.id === a.dataset.id); if (i < 0) return;
      if (k === 'runend') { ST0().gone.push('run:' + R[i].id); R.splice(i, 1); S.save(); M.closeSheet(); toast('Run ended'); M.back(); return; }
      const sh = $('#sheet'), run = R[i];
      run.o = ($('[data-o=ro] button.on', sh) || { dataset: { v: 'old' } }).dataset.v; run.sg = $('.sa-sw[data-sw=sg]', sh).classList.contains('on'); run.live = $('.sa-sw[data-sw=live]', sh).classList.contains('on'); run.st = null;
      S.save(); M.closeSheet(); M.render(); return;
    }
    if (k === 'dock1' || k === 'dock2') {
      if (route === 'st-recipe' || route === 'st-smart') { play(pg._list, (pg._r ? recipeName(pg._r) : pg._p && pg._p.n) || 'Studio', k === 'dock2'); return; }
      if (route === 'st-run') { const A = pg._A || [], nx = pg._next || A[0]; if (!nx) return; const i = Math.max(0, nx.tracks.findIndex(t => !nx.heard.has(t.id))); M.playList(nx.tracks, i, nx.t); return; }
      if (route === 'st-diary') { if (k === 'dock2') { pinSheet(null); return; } const tp = pg._top; if (tp) M.playOne(tp.tr, 'Song diary'); else toast('Pin a song first'); return; }
      return;
    }
    if (k === 'alb') { const A = pg._A || [], al = A[+a.dataset.i]; if (al) M.playList(al.tracks, Math.max(0, al.tracks.findIndex(x => !al.heard.has(x.id))), al.t); return; }
    if (k === 'seedadd') { seedSheet(pg); return; }
    if (k === 'seedx') { const r = pg._r; r.seeds.splice(+a.dataset.i, 1); recipeSeeds(pg); pg._draw(); return; }
    if (k === 'seedpick') { const p2 = pgOf(); if (!p2 || !p2._r) return; p2._r.seeds.push({ k: a.dataset.k, id: a.dataset.id, n: a.dataset.n, th: a.dataset.th }); M.closeSheet(); recipeSeeds(p2); p2._draw(); return; }
    if (k === 'delrecipe' || k === 'delsmart') {
      const L = k === 'delrecipe' ? RC() : SM(), o = pg._r || pg._p, i = L.findIndex(x => x.id === o.id);
      if (i >= 0) L.splice(i, 1);
      if (o.starter) ST0().gone.push(o.id);
      RU().forEach(r => { if (r.src.id === o.id) r.src = { k: 'hour', id: '' }; });
      S.save(); toast(k === 'delrecipe' ? 'Recipe deleted' : 'Smart playlist deleted'); M.back(); return;
    }
    if (k === 'sort') { pg._p.so = (pg._p.so + 1) % SORTS.length; pg._draw(); return; }
    if (k === 'smartadd') { smartAddSheet(pg); return; }
    if (k === 'smartx' || k === 'smartclr') {
      const p2 = pgOf(); if (!p2 || !p2._p) return; const p = p2._p; p.x = p.x || {};
      if (k === 'smartclr') p.x = {};
      else if (a.dataset.k === 'a') { const t1 = topArtists(1)[0] || (ST.artists || [])[0]; if (!t1) { toast('Play some music first'); return; } p.x.a = t1.id; p.x.an = t1.n; }
      else p.x.tod = 'night';
      M.closeSheet(); p2._draw(); return;
    }
    if (k === 'ent') { const en = DI().find(x => x.id === a.dataset.id); if (en) pinSheet(en); return; }
    if (k === 'pinpick') { const sh = a.closest('.sa-sh'), x = sh._pick[+a.dataset.i]; sh._tr = slim(x); $$('[data-sa=pinpick]', sh).forEach(b => b.classList.toggle('on', b === a)); $('[data-o=psong]', sh).innerHTML = songChip(x); return; }
    if (k === 'pinsave') {
      const sh = a.closest('.sa-sh'), line = $('[data-o=pline]', sh).value.trim(), d = $('[data-o=pdate]', sh).value || dayKey(), back = $('.sa-sw[data-sw=back]', sh).classList.contains('on');
      const L = DI(), i = L.findIndex(x => x.id === a.dataset.id);
      if (!line) { toast('Write a line first'); return; }
      if (i >= 0) Object.assign(L[i], { line, d, back });
      else { if (!sh._tr) { toast('Pick a song first'); return; } L.push({ id: uid(), tr: sh._tr, line, d, back, at: Date.now() }); }
      S.save(); M.closeSheet(); toast(i >= 0 ? 'Saved' : 'Pinned to your diary'); if (route === 'st-diary') M.render(); return;
    }
    if (k === 'pinplay') { const en = DI().find(x => x.id === a.dataset.id); M.closeSheet(); if (en) M.playOne(en.tr, 'Song diary'); return; }
    if (k === 'pindel') { const L = DI(), i = L.findIndex(x => x.id === a.dataset.id); if (i >= 0) L.splice(i, 1); S.save(); M.closeSheet(); toast('Line deleted'); if (route === 'st-diary') M.render(); return; }
  });
  function slotTap(slot) {
    const pg = slot.closest('.sa-pg'); if (!pg) return;
    const id = slot.dataset.slot;
    if (id[0] === 's' && slot.classList.contains('sg')) { const s = pg._sug[+id.slice(1)]; if (!s) return; const r = Object.assign({ id: uid() }, s); RU().push(r); S.save(); toast('Rule added'); pg._draw(r.id); return; }
    if (pg._sel === id) { const r = RU().find(x => x.id === id); if (r) ruleSheet(r, false); return; }
    pg._draw(id);
  }
  function segTap(b) {
    const pg = b.closest('.sa-pg'); if (!pg || !pg._r) return;
    $$('button', b.parentElement).forEach(x => x.classList.toggle('on', x === b)); pg._r.len = +b.dataset.i; pg._draw();
  }
  function smartTap(c) {
    const pg = c.closest('.sa-pg'); if (!pg || !pg._p) return; const p = pg._p, k = c.dataset.c;
    if (k === 'a') { const T = topArtists(8); if (!T.length) return; const i = T.findIndex(x => x.id === p.x.a); const n = T[(i + 1) % T.length]; p.x.a = n.id; p.x.an = n.n; }
    else if (k === 'tod') { const i = TOD.findIndex(x => x[0] === p.x.tod); p.x.tod = TOD[(i + 1) % TOD.length][0]; }
    else { const i = +k; p.c[i] = (p.c[i] + 1) % CH[i].length; }
    pg._draw();
    const nc = $(`.sa-ch[data-c="${k}"]`, pg); if (nc) { nc.classList.remove('pop'); void nc.offsetWidth; nc.classList.add('pop'); }
    if (k === '3' && p.c[3] < 3) fillYears(smartBase(p), 60, () => { if (pgOf() === pg) pg._draw(); });
  }
})();
