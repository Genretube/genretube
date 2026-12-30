'use strict';
/* genretube Music: Replay. Your listening for a week, a month, a year or all time, and a story of it to share.
   Music's own Replay page (pStats in music.js) stays there as the fallback; this file draws it when loaded, with the same
   parts plus weeks and years, top albums, your busiest day, and an eight-slide story. Each slide can be shared as a
   picture (1080 x 1920), and the last one is a poster of the whole period.

   Routes: #stats (this month), #stats/2026-11 (a month), #stats/w (this week), #stats/w2026-12-21 (the week of that
   Monday), #stats/y (this year), #stats/y2025 (a year), #stats/all. Counted from ST.log (one entry per counted play:
   { id, t, a, ai, at, g }), ST.days (minutes per day) and ST.plays (all-time counts with the song). */
(function () {
  const M = window.GTMusic; if (!M || !M.rk) return;
  const { ST, esc, ic, an, dayKey, MON, row, keep, toast } = M;
  const K = () => M.rk();
  const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const hr = h => (h % 12 || 12) + (h < 12 ? ' am' : ' pm');
  const nOf = (n, w) => `${n.toLocaleString('en-US')} ${w}${n === 1 ? '' : 's'}`;
  const fromKey = k => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };
  const addD = (d, n) => { const x = new Date(d.getFullYear(), d.getMonth(), d.getDate()); x.setDate(x.getDate() + n); return x; };
  const monday = d => addD(d, -((d.getDay() + 6) % 7));
  const short = d => d.getDate() + ' ' + MON[d.getMonth()].slice(0, 3);
  const DESK = !!window.GT_DESKTOP;

  // the first day anything was counted: no going back past it
  function firstDay() {
    let f = dayKey();
    for (const d of Object.keys(ST.days)) if (d < f) f = d;
    if (ST.log.length) { const d = dayKey(new Date(ST.log[0].at)); if (d < f) f = d; }
    return f;
  }

  /* ---------- the period a route asks for ---------- */
  function period(arg) {
    const now = new Date(), today = dayKey(now), f = firstDay();
    arg = arg || '';
    let P;
    if (arg === 'all') P = { k: 'all', id: 'all', from: '0000-00-00', to: '9999-99-99', label: 'All time', name: 'All your listening', word: '' };
    else if (arg[0] === 'w') {
      const cur = monday(now), want = /^w\d{4}-\d{2}-\d{2}$/.test(arg) ? monday(fromKey(arg.slice(1))) : cur, m = want > cur ? cur : want, end = addD(m, 6), isCur = +m === +cur;
      P = { k: 'w', id: 'w' + dayKey(m), from: dayKey(m), to: dayKey(end), label: isCur ? 'This week' : `${short(m)} – ${short(end)}`, name: isCur ? 'Your week' : `Your week of ${short(m)}`, word: 'week', prevId: 'w' + dayKey(addD(m, -7)), nextId: isCur ? '' : 'w' + dayKey(addD(m, 7)), start: m, cur: isCur };
    } else if (arg[0] === 'y') {
      const y = Math.min(now.getFullYear(), +arg.slice(1) || now.getFullYear()), isCur = y === now.getFullYear();
      P = { k: 'y', id: 'y' + y, from: `${y}-01-01`, to: `${y}-12-31`, label: String(y), name: `Your ${y}`, word: 'year', prevId: 'y' + (y - 1), nextId: isCur ? '' : 'y' + (y + 1), y, cur: isCur };
    } else {
      const curM = today.slice(0, 7), mm = /^\d{4}-\d{2}$/.test(arg) && arg <= curM ? arg : curM;
      const [y, m] = mm.split('-').map(Number), nd = new Date(y, m, 0).getDate();
      P = { k: 'm', id: mm, from: mm + '-01', to: `${mm}-${String(nd).padStart(2, '0')}`, label: `${MON[m - 1]} ${y}`, name: `Your ${MON[m - 1]}`, word: 'month', prevId: dayKey(new Date(y, m - 2, 15)).slice(0, 7), nextId: mm === curM ? '' : dayKey(new Date(y, m, 15)).slice(0, 7), mon: MON[m - 1], cur: mm === curM };
    }
    if (P.k !== 'all') { P.prevRaw = P.prevId; if (P.from <= f) P.prevId = ''; }
    P.short = P.k === 'all' ? 'your listening' : P.k === 'w' ? 'your week' : P.k === 'm' ? 'your ' + P.mon : 'your ' + P.y;
    P.share = P.k === 'all' ? 'My listening on genretube' : P.k === 'w' ? 'My week on genretube' : P.k === 'm' ? `My ${P.mon} on genretube` : `My ${P.y} on genretube`;
    return P;
  }

  /* ---------- the numbers ---------- */
  function statsFor(P) {
    const inP = d => d >= P.from && d <= P.to;
    const L = P.k === 'all' ? ST.log : ST.log.filter(l => inP(dayKey(new Date(l.at))));
    const dayE = Object.entries(ST.days).filter(([d]) => inP(d));
    const mins = dayE.reduce((s, [, v]) => s + v, 0);
    const count = (key, list) => { const o = {}; for (const l of list) { const k = l[key]; if (k) o[k] = (o[k] || 0) + 1; } return Object.entries(o).sort((a, b) => b[1] - a[1]); };
    const trs = {}; Object.values(ST.plays).forEach(p => { if (p && p.tr) trs[p.tr.id] = p.tr; });
    let arts, songs;
    if (P.k === 'all') {
      const byA = {}, P2 = Object.values(ST.plays).filter(p => p && p.tr).sort((a, b) => b.n - a.n);
      for (const p2 of P2) { const a = (p2.tr.a || [])[0]; if (a && a.n) { byA[a.n] = byA[a.n] || { n: 0, id: a.id }; byA[a.n].n += p2.n; } }
      arts = Object.entries(byA).sort((a, b) => b[1].n - a[1].n).map(([n, o]) => ({ n, id: o.id || '', c: o.n }));
      songs = P2.map(p2 => ({ tr: p2.tr, c: p2.n }));
    } else {
      const ids = {}; L.forEach(l => { if (l.ai) ids[l.a] = l.ai; });
      arts = count('a', L).map(([n, c]) => ({ n, id: ids[n] || '', c }));
      songs = count('id', L).map(([id, c]) => ({ tr: trs[id] || { id, t: (L.find(l => l.id === id) || {}).t || '', a: [] }, c }));
    }
    // albums, from the albums the songs are on (a single, named after its song, is the song: it's left out)
    const byAl = {};
    for (const x of songs) {
      const al = x.tr && x.tr.al; if (!al || !al.n || al.n.toLowerCase() === String(x.tr.t || '').toLowerCase()) continue;
      const key = al.id || al.n + '|' + an(x.tr), o = byAl[key] || (byAl[key] = { n: al.n, id: al.id || '', a: an(x.tr), c: 0, tr: x.tr, best: 0 });
      o.c += x.c; if (x.c > o.best) { o.best = x.c; o.tr = x.tr; }
    }
    const albs = Object.values(byAl).sort((a, b) => b.c - a.c);
    const plays = songs.reduce((n, x) => n + x.c, 0);
    const first = {}, firstS = {};
    for (const l of ST.log) { if (l.a && !(l.a in first)) first[l.a] = l.at; if (!(l.id in firstS)) firstS[l.id] = l.at; }
    const newA = P.k === 'all' ? [] : Object.entries(first).filter(([, at]) => inP(dayKey(new Date(at)))).map(([n]) => n);
    const newS = P.k === 'all' ? 0 : Object.values(firstS).filter(at => inP(dayKey(new Date(at)))).length;
    const hours = Array(24).fill(0); L.forEach(l => { hours[new Date(l.at).getHours()]++; });
    const wk = Array(7).fill(0); dayE.forEach(([d, v]) => { wk[fromKey(d).getDay()] += v; });
    const best = dayE.slice().sort((a, b) => b[1] - a[1])[0];
    const on = new Set(dayE.filter(([, v]) => v >= 1).map(([d]) => d));
    let streak = 0, run = 0; [...on].sort().forEach((d, i, a) => { const prev = i && (fromKey(d) - fromKey(a[i - 1])) / 864e5 < 1.5; run = prev ? run + 1 : 1; streak = Math.max(streak, run); });
    const top5 = arts.slice(0, 5).reduce((n, a) => n + a.c, 0), next20 = arts.slice(5, 25).reduce((n, a) => n + a.c, 0);
    const night = L.filter(l => { const h = new Date(l.at).getHours(); return h >= 22 || h < 4; }).length;
    const peak = hours.some(Boolean) ? hours.indexOf(Math.max(...hours)) : -1;
    const wday = wk.some(v => v >= 1) ? wk.indexOf(Math.max(...wk)) : -1;
    return { P, M: P.k === 'all' ? 'all' : P.id, L, mins, arts, songs, albs, plays, newA, newS, hours, wk, best, streak, days: on.size, top5, next20, night, gen: count('g', L), peak, wday };
  }
  // minutes in the period before, for "up 20% on last week"
  function prevMins(P) {
    if (P.k === 'all' || !P.prevRaw) return 0;
    const Q = period(P.prevRaw);
    return Object.entries(ST.days).filter(([d]) => d >= Q.from && d <= Q.to).reduce((n, [, v]) => n + v, 0);
  }
  const prevName = P => P.k === 'w' ? 'last week' : P.k === 'y' ? String(P.y - 1) : P.k === 'm' ? MON[(MON.indexOf(P.mon) + 11) % 12] : '';

  // your listening type, from rules you can check (the same rules as the month's)
  function typeFor(S) {
    const P = S.P, p = S.plays || 1, top = S.songs[0], w = P.word ? 'your ' + P.word : 'your listening';
    if (S.plays < 12) return ['Just getting started', P.word ? `Play more this ${P.word} and your listening type shows up here.` : 'Play more and your listening type shows up here.'];
    if (P.k !== 'all' && S.arts.length >= 5 && S.newA.length / S.arts.length >= .4) return ['The Explorer', `${S.newA.length} of the ${S.arts.length} artists you played were new to you.`];
    if (S.night / p >= .4) return ['The Night Owl', `${Math.round(S.night / p * 100)}% of your plays were between 10 pm and 4 am.`];
    if (top && top.c / p >= .12) return ['The Repeat Listener', `You played ${top.tr.t} ${top.c} times.`];
    if (S.top5 / p >= .6) return ['The Loyalist', `Your top five artists made up ${Math.round(S.top5 / p * 100)}% of everything you played.`];
    return ['The All-Rounder', `No one artist ran ${w}: your favourite had ${Math.round((S.arts[0] ? S.arts[0].c : 0) / p * 100)}% of your plays.`];
  }

  /* ---------- the page ---------- */
  function page(tok, main, arg) {
    const P = period(arg), S = statsFor(P), k = K(), mins = Math.round(S.mins);
    const pm = prevMins(P), pn = prevName(P);
    const vs = pm >= 10 ? (mins >= pm * 3 ? ` · ${Math.floor(mins / pm)}× more than ${pn}` : ` · ${mins >= pm ? 'up' : 'down'} ${Math.abs(Math.round((mins - pm) / pm * 100))}% on ${pn}`) : '';
    // the calendar: the week's days, the month's days, the year's weeks, or the last 15 weeks
    let cells = [], cellW = 'day';
    if (P.k === 'all') { for (let i = 104; i >= 0; i--) { const d = dayKey(new Date(Date.now() - i * 864e5)); cells.push([d, ST.days[d] || 0]); } }
    else if (P.k === 'y') {
      cellW = 'week';
      for (let m = monday(fromKey(P.from)); dayKey(m) <= P.to; m = addD(m, 7)) { let v = 0; for (let i = 0; i < 7; i++) v += ST.days[dayKey(addD(m, i))] || 0; cells.push([`Week of ${short(m)}`, v]); }
    } else { for (let d = fromKey(P.from); dayKey(d) <= P.to; d = addD(d, 1)) { const dk = dayKey(d); cells.push([dk, ST.days[dk] || 0]); } }
    const mx = Math.max(1, ...cells.map(c => c[1]));
    const hmax = Math.max(1, ...S.hours), peak = S.peak;
    const p = S.plays || 1, sh = [S.top5 / p, S.next20 / p, Math.max(0, 1 - (S.top5 + S.next20) / p)];
    const spread = sh[0] >= .6 ? 'You stay close to your favourites.' : sh[0] <= .35 ? 'You spread out widely.' : 'A mix of favourites and new names.';
    const kk = keep(S.songs.slice(0, 25).map(x => x.tr).filter(x => x.id), 'Your most played');
    const months = [...new Set(ST.log.map(l => dayKey(new Date(l.at)).slice(0, 7)).concat(Object.keys(ST.days).map(d => d.slice(0, 7))))].sort().reverse();
    const curM = dayKey().slice(0, 7); if (!months.includes(curM)) months.unshift(curM);
    const years = [...new Set(months.map(m => m.slice(0, 4)))];
    const seg = [['w', 'Week'], ['m', 'Month'], ['y', 'Year'], ['all', 'All time']].map(([v, n]) => `<button data-go="stats${v === 'm' ? '' : '/' + v}" class="${P.k === v ? 'on' : ''}">${n}</button>`).join('');
    const nav = P.k === 'all' ? `<div class="eyb">${esc(P.label)}</div>` : `<div class="rpn">${P.prevId ? `<a class="rpa press" href="#stats/${esc(P.prevId)}" aria-label="Earlier">${ic('chevL')}</a>` : `<span class="rpa off">${ic('chevL')}</span>`}<div class="eyb">${esc(P.label)}</div>${P.nextId ? `<a class="rpa press" href="#stats/${esc(P.nextId)}" aria-label="Later">${ic('chevR')}</a>` : `<span class="rpa off">${ic('chevR')}</span>`}</div>`;
    const daysOf = P.k === 'all' ? 'days with music' : P.k === 'y' ? `days of ${new Date(P.y, 1, 29).getDate() === 29 ? 366 : 365}` : `days of ${cells.length}`;
    const dur = m => m >= 60 ? Math.floor(m / 60) + 'h ' + Math.round(m % 60) + 'm' : Math.round(m) + 'm';
    const recs = [
      S.best ? `<div><small>Best day</small><b>${dur(S.best[1])}</b><span>${fromKey(S.best[0]).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })}</span></div>` : '',
      `<div><small>Longest streak</small><b>${S.streak} day${S.streak === 1 ? '' : 's'}</b><span>in a row with music</span></div>`,
      S.songs[0] ? `<div><small>Most played</small><b>${S.songs[0].c}×</b><span class="one">${esc(S.songs[0].tr.t)}</span></div>` : '',
      P.k !== 'all' ? `<div><small>New to you</small><b>${S.newA.length}</b><span>artist${S.newA.length === 1 ? '' : 's'}, ${S.newS} song${S.newS === 1 ? '' : 's'}</span></div>` : '',
      peak >= 0 ? `<div><small>Peak hour</small><b>${hr(peak)}</b><span>when most of your plays start</span></div>` : '',
      P.k !== 'w' && S.wday >= 0 ? `<div><small>Busiest day</small><b>${DAYS[S.wday]}</b><span>${dur(S.wk[S.wday])} in all</span></div>` : ''
    ].filter(Boolean);
    const empty = { w: 'this week yet', m: 'this month yet', y: 'this year yet', all: 'yet' }[P.k];
    main.innerHTML = `<div class="replay rp2"><div class="ph" style="padding-bottom:0"><a class="bkc" href="#library" aria-label="Back">${ic('chevL')}</a></div>
      <div class="ttlrow"><div>${nav}<h1 class="display" data-big>Replay</h1></div></div>
      <div class="seg stseg rpseg">${seg}</div>
      <div style="margin-top:22px"><div class="big" data-count="${mins}">0</div><div class="bigs">minutes · ${Math.round(mins / 60)} hour${Math.round(mins / 60) === 1 ? '' : 's'}${vs}</div></div>
      <div class="tiles3" style="margin-top:16px"><div><b data-count="${S.plays}">0</b><span>plays</span></div><div><b data-count="${S.arts.length}">0</b><span>artists</span></div><div><b data-count="${S.days}">0</b><span>${daysOf}</span></div></div>
      ${S.plays ? `<button class="storyb press" data-a="story" data-m="${esc(P.id)}"><span>${esc(P.name)}, as a story</span>${ic('play', 1)}</button>` : ''}
      <div class="sh"><h2>${cellW === 'week' ? 'Listening weeks' : 'Listening days'}</h2><span class="sp"></span><span class="shs">${S.streak > 1 ? `Longest streak ${S.streak}` : P.k === 'all' ? 'Last 15 weeks' : ''}</span></div>
      <div class="heat${P.k === 'w' ? ' rpw' : ''}">${cells.map(([d, v], i) => `<i title="${esc(d)}" style="--i:${i};${v >= 1 ? `background:rgba(255,159,10,${(.18 + .82 * Math.min(1, v / mx)).toFixed(2)})` : ''}"></i>`).join('')}</div>
      ${P.k === 'w' ? `<div class="rhl rpwd">${cells.map(([d]) => `<span>${DAYS[fromKey(d).getDay()].slice(0, 3)}</span>`).join('')}</div>` : ''}
      ${S.plays ? `<div class="sh"><h2>Your rhythm</h2><span class="sp"></span><span class="shs">Most around ${hr(peak)}</span></div>
      <div class="rhythm">${S.hours.map((n, h) => `<i style="--h:${(n / hmax).toFixed(3)};--i:${h}"></i>`).join('')}</div>
      <div class="rhl"><span>12 am</span><span>6 am</span><span>12 pm</span><span>6 pm</span><span>11 pm</span></div>` : ''}
      ${S.arts.length ? `<div class="sh"><h2>Top artists</h2></div><div class="rail">${S.arts.slice(0, 8).map((a, i) => `<a class="ci press" ${a.id ? `href="#artist/${esc(a.id)}"` : ''}><img data-aimg="${esc(a.id)}" src="icons/icon-192.png" alt="" loading="lazy"><b class="one">${i + 1} · ${esc(a.n)}</b><span>${a.c} play${a.c === 1 ? '' : 's'}</span></a>`).join('')}</div>` : ''}
      ${S.songs.length ? `<div class="sh"><h2>Top songs</h2></div>${S.songs.slice(0, 10).map((x, i) => row(x.tr, kk, i, ` · ${x.c} play${x.c === 1 ? '' : 's'}`)).join('')}` : `<div class="empty"><b>No plays counted ${empty}</b>A song counts once you have heard half of it, or four minutes.</div>`}
      ${S.albs.length ? `<div class="sh"><h2>Top albums</h2></div><div class="rpal">${S.albs.slice(0, 5).map((a, i) => `<a class="row press rprk"${a.id ? ` href="#album/${esc(a.id)}"` : ''}><span class="rkn">${i + 1}</span><img src="${esc(k.artS(a.tr))}" alt="" loading="lazy"><div class="tx"><div class="hl one">${esc(a.n)}</div><div class="sub one">${esc(a.a)} · ${a.c} play${a.c === 1 ? '' : 's'}</div></div></a>`).join('')}</div>` : ''}
      ${S.arts.length >= 3 ? `<div class="sh"><h2>How spread out</h2></div><div class="donut"><svg viewBox="0 0 42 42">${(() => { let o = 25; return sh.map((v, i) => { const c = `<circle cx="21" cy="21" r="15.915" stroke="${['#ff375f', '#ff9f0a', '#5e5ce6'][i]}" stroke-dasharray="${(v * 100).toFixed(1)} ${(100 - v * 100).toFixed(1)}" stroke-dashoffset="${o.toFixed(1)}"/>`; o -= v * 100; return c; }).join(''); })()}</svg><div class="legend"><div><i style="background:#ff375f"></i>Top 5 artists · ${Math.round(sh[0] * 100)}%</div><div><i style="background:#ff9f0a"></i>Next 20 · ${Math.round(sh[1] * 100)}%</div><div><i style="background:#5e5ce6"></i>Everyone else · ${Math.round(sh[2] * 100)}%</div><div class="lg2">${spread}</div></div></div>` : ''}
      ${S.plays ? `<div class="sh"><h2>Records</h2></div><div class="rec2">${recs.join('')}</div>` : ''}
      ${S.newA.length ? `<div class="sh"><h2>New to you</h2></div><div class="chips" style="margin-top:0;flex-wrap:wrap">${S.newA.slice(0, 24).map(n => `<button>${esc(n)}</button>`).join('')}</div>` : ''}
      ${S.gen.length ? `<div class="sh"><h2>Genres you played from</h2></div><div class="chips" style="margin-top:0;flex-wrap:wrap">${S.gen.slice(0, 12).map(([n, c]) => `<button>${esc(n)} · ${c}</button>`).join('')}</div><p class="foot" style="margin-top:10px">YouTube Music doesn't tag songs with a genre, so this counts the genre and mood pages you played from.</p>` : ''}
      ${P.k === 'm' && months.length > 1 ? `<div class="sh"><h2>Other months</h2></div>${years.map(y => `<div class="yr">${y}</div><div class="chips wrap">${months.filter(m => m.startsWith(y)).map(m => `<button data-go="stats/${m}" class="${P.id === m ? 'on' : ''}">${MON[+m.slice(5) - 1].slice(0, 3)}</button>`).join('')}</div>`).join('')}` : ''}
      ${P.k === 'y' && years.length > 1 ? `<div class="sh"><h2>Other years</h2></div><div class="chips wrap">${years.map(y => `<button data-go="stats/y${y}" class="${String(P.y) === y ? 'on' : ''}">${y}</button>`).join('')}</div>` : ''}
      <div style="margin-top:26px"><a class="lrow press" href="#taste">${ic('person').replace('class="i"', 'class="i g"')}<div class="tx">Your taste<em></em>${ic('chevR')}</div></a><a class="lrow press" href="#genres">${ic('grid').replace('class="i"', 'class="i g"')}<div class="tx">Genres<em>${ST.genres.length || ''}</em>${ic('chevR')}</div></a></div>
      <p class="foot" style="margin-top:22px">Counted on ${k.HERE} only.</p></div>`;
    k.sync();
    k.countUp(main);
    requestAnimationFrame(() => requestAnimationFrame(() => { const r = main.querySelector('.replay'); if (r) r.classList.add('in'); }));
    main.querySelectorAll('[data-aimg]').forEach(im => { if (im.dataset.aimg) k.artistOf(im.dataset.aimg).then(A => { if (A.hero && M.live(tok)) im.src = A.hero; }).catch(() => { }); });
  }

  /* ---------- the story: eight slides, 9:16. Tap the right to go on, the left to go back, hold to pause, pull down to
     close. Each slide shares as a picture; the last is a poster of the whole period ---------- */
  let SS = null;
  const BG = {
    mins: 'radial-gradient(80% 60% at 20% 20%,#ff375f,transparent 60%),radial-gradient(80% 60% at 80% 80%,#5e5ce6,transparent 60%),#0a0012',
    arts: 'radial-gradient(90% 50% at 85% 10%,#bf5af2,transparent 65%),radial-gradient(70% 50% at 0% 100%,#5e5ce6,transparent 70%),#07000f',
    song: 'radial-gradient(80% 60% at 50% 20%,#ff9f0a,transparent 60%),#140800',
    songs: 'radial-gradient(90% 55% at 10% 0%,#ff453a,transparent 65%),radial-gradient(70% 50% at 100% 100%,#ff9f0a,transparent 70%),#120200',
    habits: 'radial-gradient(90% 60% at 80% 15%,#0a84ff,transparent 65%),radial-gradient(70% 50% at 10% 95%,#64d2ff,transparent 70%),#000814',
    type: 'radial-gradient(70% 50% at 50% 30%,#30d158,transparent 70%),radial-gradient(60% 60% at 50% 100%,#0a84ff,transparent 70%),#00100a',
    poster: 'linear-gradient(160deg,#1c1c1e,#000)'
  };
  async function story(arg) {
    const P = period(arg), S = statsFor(P), k = K();
    if (!S.plays) { toast('Nothing counted yet'); return; }
    const [ty, why] = typeFor(S), mins = Math.round(S.mins), top = S.arts[0], song = S.songs[0];
    const d = mins / 1440, ann = d >= 1 ? `That's ${d >= 2 ? 'more than ' + Math.floor(d) + ' whole days' : 'more than a whole day'}.` : `That's ${Math.round(mins / 60)} hour${Math.round(mins / 60) === 1 ? '' : 's'}.`;
    const bestD = S.best ? fromKey(S.best[0]).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' }) : '';
    const L = [
      { k: 'mins', h: P.name, num: mins, p: `minutes of music. ${ann}` },
      top && { k: 'artist', h: 'Your top artist', name: top.n, id: top.id, p: `${nOf(top.c, 'play')}, more than anyone else${P.word ? ' this ' + P.word : ''}.` },
      S.arts.length >= 2 && { k: 'arts', h: 'Your top artists', list: S.arts.slice(0, 5).map(a => ({ t: a.n, s: nOf(a.c, 'play'), id: a.id })) },
      song && { k: 'song', h: P.word ? `Your song of the ${P.word}` : 'Your most played song', tr: song.tr, p: song.tr.t, s: `${an(song.tr)} · played ${nOf(song.c, 'time')}` },
      S.songs.length >= 2 && { k: 'songs', h: 'Your top songs', list: S.songs.slice(0, 5).map(x => ({ t: x.tr.t, s: `${an(x.tr)} · ${nOf(x.c, 'play')}`, tr: x.tr })) },
      S.peak >= 0 && { k: 'habits', h: 'Your rhythm', big: hr(S.peak), p: 'is when you listen most.', p2: P.k !== 'w' && S.wday >= 0 ? `${DAYS[S.wday]}s are your biggest day.` : bestD ? `Your biggest day was ${bestD}.` : '', hours: S.hours },
      { k: 'type', h: 'Your listening type', name: ty, p: why },
      { k: 'poster', h: 'Share ' + P.short }
    ].filter(Boolean);
    const slides = L.map((s, i) => Object.assign(s, { i, dur: s.list ? 6800 : 5200 }));
    let el = document.getElementById('rstory'); if (!el) { el = document.createElement('div'); el.id = 'rstory'; document.body.appendChild(el); }
    const shareB = DESK ? 'Save image' : 'Share';
    el.innerHTML = `<div class="rsf"><div class="bars">${slides.map(() => '<i><b></b></i>').join('')}</div><button class="sx" data-rs="x" aria-label="Close">${ic('x')}</button>${slides.map(s => slideHTML(s, k, shareB)).join('')}</div>`;
    el.className = 'story rpst';
    requestAnimationFrame(() => el.classList.add('on'));
    SS = { P, S, ty, slides, n: slides.length, i: 0, acc: 0, last: performance.now(), paused: false, el, imgs: {} };
    go(0);
    requestAnimationFrame(loop);
    // pictures, as they arrive: the top artist's photo, the top five's faces
    const ids = [...new Set(slides.flatMap(s => s.id ? [s.id] : s.list ? s.list.map(x => x.id).filter(Boolean) : []))];
    ids.forEach(id => k.artistOf(id).then(A => {
      if (!A || !A.hero || !SS || SS.el !== el) return; SS.imgs[id] = A.hero;
      el.querySelectorAll(`[data-aid="${CSS.escape(id)}"]`).forEach(x => { if (x.tagName === 'IMG') x.src = A.hero; else x.style.backgroundImage = `url("${A.hero}")`; });
    }).catch(() => { }));
    // the poster, drawn now so the last slide shows the real picture
    poster().then(c => { const im = el.querySelector('.rspv img'); if (c && im && SS && SS.el === el) { SS.posterC = c; im.src = c.toDataURL('image/png'); im.parentNode.classList.add('ok'); } }).catch(() => { });
  }
  function slideHTML(s, k, shareB) {
    const sb = `<button class="rsb press" data-rs="share">${ic('share')}${shareB}</button>`;
    const head = `<h5>${esc(s.h)}</h5>`;
    if (s.k === 'mins') return `<div class="slide" data-k="mins"><div class="bgm" style="background:${BG.mins}"></div>${head}<div class="num" data-count="${s.num}">0</div><p>${esc(s.p)}</p>${sb}</div>`;
    if (s.k === 'artist') return `<div class="slide" data-k="artist"><div class="bgm rsph"${s.id ? ` data-aid="${esc(s.id)}"` : ''}></div><div class="bgm" style="background:linear-gradient(180deg,rgba(0,0,0,.25),rgba(0,0,0,.1) 35%,rgba(0,0,0,.88))"></div>${head}<p class="bigname">${esc(s.name)}</p><p class="sm">${esc(s.p)}</p>${sb}</div>`;
    if (s.k === 'arts' || s.k === 'songs') return `<div class="slide" data-k="${s.k}"><div class="bgm" style="background:${BG[s.k]}"></div>${head}<ol class="rs5">${s.list.map((x, i) => `<li style="--i:${i}"><b>${i + 1}</b>${s.k === 'arts' ? `<img class="rsc" src="icons/icon-192.png"${x.id ? ` data-aid="${esc(x.id)}"` : ''} alt="">` : `<img src="${esc(k.artS(x.tr))}" alt="">`}<div><span>${esc(x.t)}</span><small>${esc(x.s)}</small></div></li>`).join('')}</ol>${sb}</div>`;
    if (s.k === 'song') return `<div class="slide" data-k="song"><div class="bgm" style="background:${BG.song}"></div>${head}<img class="scov" src="${esc(k.hiArt(s.tr))}" alt=""><p>${esc(s.p)}</p><p class="sm">${esc(s.s)}</p>${sb}</div>`;
    if (s.k === 'habits') { const mx = Math.max(1, ...s.hours); return `<div class="slide" data-k="habits"><div class="bgm" style="background:${BG.habits}"></div>${head}<div class="num rshr">${esc(s.big)}</div><p>${esc(s.p)}</p><div class="rsbars">${s.hours.map((n, h) => `<i style="--h:${(n / mx).toFixed(3)};--i:${h}"${h === SS_peak(s) ? ' class="pk"' : ''}></i>`).join('')}</div><div class="rhl"><span>12 am</span><span>6 am</span><span>12 pm</span><span>6 pm</span><span>11 pm</span></div>${s.p2 ? `<p class="sm">${esc(s.p2)}</p>` : ''}${sb}</div>`; }
    if (s.k === 'type') return `<div class="slide" data-k="type"><div class="bgm" style="background:${BG.type}"></div>${head}<p class="bigname" style="margin-top:30px">${esc(s.name)}</p><p>${esc(s.p)}</p>${sb}</div>`;
    return `<div class="slide" data-k="poster"><div class="bgm" style="background:${BG.poster}"></div>${head}<div class="rspv"><img alt=""></div><div class="btns"><button class="pill press" data-rs="poster">${ic('share')}${DESK ? 'Save poster' : 'Share poster'}</button></div></div>`;
  }
  const SS_peak = s => s.hours.indexOf(Math.max(...s.hours));
  function go(i) {
    if (!SS) return; i = Math.max(0, Math.min(SS.n - 1, i)); SS.i = i; SS.acc = 0;
    SS.el.querySelectorAll('.slide').forEach((x, n) => x.classList.toggle('on', n === i));
    SS.el.querySelectorAll('.bars b').forEach((b, n) => { b.style.width = n < i ? '100%' : '0%'; });
    K().countUp(SS.el.querySelectorAll('.slide')[i]);
  }
  function loop(now) {
    if (!SS || !SS.el.isConnected || !SS.el.classList.contains('on') && SS.closing) return;
    const dt = Math.min(100, now - SS.last); SS.last = now;
    if (!SS.paused && !document.hidden) SS.acc += dt;
    const s = SS.slides[SS.i], x = SS.acc / s.dur;
    if (x >= 1 && SS.i < SS.n - 1) go(SS.i + 1);
    else { const b = SS.el.querySelectorAll('.bars b')[SS.i]; if (b) b.style.width = (Math.min(1, x) * 100).toFixed(1) + '%'; }
    requestAnimationFrame(loop);
  }
  function close() {
    if (!SS) return; const el = SS.el; SS.closing = true; SS = null;
    el.classList.remove('on', 'held'); setTimeout(() => el.remove(), 420);
  }
  // Back closes the story first
  const back0 = window.GT_BACK;
  if (back0) window.GT_BACK = () => { if (SS) { close(); return true; } return back0(); };

  // tap, hold, pull down
  let PD = null, holdT = 0;
  document.addEventListener('pointerdown', e => {
    if (!SS || !e.target.closest || !e.target.closest('#rstory') || e.target.closest('button')) return;
    PD = { x: e.clientX, y: e.clientY, id: e.pointerId, held: false, drag: false };
    clearTimeout(holdT); holdT = setTimeout(() => { if (PD && SS) { PD.held = true; SS.paused = true; SS.el.classList.add('held'); } }, 220);
  });
  document.addEventListener('pointermove', e => {
    if (!PD || !SS || e.pointerId !== PD.id) return;
    const dy = e.clientY - PD.y, dx = e.clientX - PD.x;
    if (!PD.drag && dy > 12 && dy > Math.abs(dx)) { PD.drag = true; clearTimeout(holdT); SS.paused = true; }
    if (PD.drag) { const f = SS.el.querySelector('.rsf'); f.style.transition = 'none'; f.style.translate = `0 ${Math.max(0, dy)}px`; f.style.scale = String(Math.max(.9, 1 - Math.max(0, dy) / 2400)); SS.el.style.background = `rgba(0,0,0,${Math.max(.3, 1 - dy / 500)})`; }
  });
  const up = (e, cancel) => {
    if (!PD || !SS || e.pointerId !== PD.id) return;
    const d = PD; PD = null; clearTimeout(holdT);
    const f = SS.el.querySelector('.rsf'), dy = e.clientY - d.y;
    if (d.drag && dy > 90 && !cancel) { close(); return; }
    f.style.transition = ''; f.style.translate = ''; f.style.scale = ''; SS.el.style.background = '';
    SS.el.classList.remove('held');
    if (d.held || d.drag || cancel) { SS.paused = false; return; }
    const r = f.getBoundingClientRect();
    go(SS.i + (e.clientX - r.left < r.width * .33 ? -1 : 1));
  };
  document.addEventListener('pointerup', e => up(e));
  document.addEventListener('pointercancel', e => up(e, true));
  document.addEventListener('click', e => {
    const b = SS && e.target.closest && e.target.closest('#rstory [data-rs]'); if (!b) return;
    e.preventDefault(); e.stopPropagation();
    const a = b.dataset.rs;
    if (a === 'x') close();
    else if (a === 'share') shareSlide(SS.i);
    else if (a === 'poster') sharePoster();
  }, true);
  // keys while the story is open are the story's (Space doesn't also play or pause the music)
  document.addEventListener('keydown', e => {
    if (!SS) return;
    if (e.key === 'Escape') close();
    else if (e.key === 'ArrowRight') go(SS.i + 1);
    else if (e.key === 'ArrowLeft') go(SS.i - 1);
    else if (e.key === ' ') SS.paused = !SS.paused;
    else return;
    e.preventDefault(); e.stopPropagation();
  }, true);

  /* ---------- pictures: every slide at 1080 x 1920, and the poster ---------- */
  const W = 1080, H = 1920, PADX = 96;
  const rad = (x, cx, cy, r, col, a = 1) => { const g = x.createRadialGradient(cx, cy, 0, cx, cy, r); g.addColorStop(0, col); g.addColorStop(1, 'rgba(0,0,0,0)'); x.globalAlpha = a; x.fillStyle = g; x.fillRect(0, 0, W, H); x.globalAlpha = 1; };
  function paintBg(x, kind) {
    const base = { mins: '#0a0012', arts: '#07000f', song: '#140800', songs: '#120200', habits: '#000814', type: '#00100a', artist: '#111', poster: '#000' }[kind] || '#000';
    x.fillStyle = base; x.fillRect(0, 0, W, H);
    if (kind === 'mins') { rad(x, W * .2, H * .2, W * .95, '#ff375f'); rad(x, W * .8, H * .8, W * .95, '#5e5ce6'); }
    if (kind === 'arts') { rad(x, W * .85, H * .1, W * 1, '#bf5af2'); rad(x, 0, H, W * .9, '#5e5ce6'); }
    if (kind === 'song') { rad(x, W * .5, H * .2, W * .95, '#ff9f0a'); }
    if (kind === 'songs') { rad(x, W * .1, 0, W * 1, '#ff453a'); rad(x, W, H, W * .9, '#ff9f0a'); }
    if (kind === 'habits') { rad(x, W * .8, H * .15, W * 1, '#0a84ff'); rad(x, W * .1, H * .95, W * .9, '#64d2ff'); }
    if (kind === 'type') { rad(x, W * .5, H * .3, W * .85, '#30d158'); rad(x, W * .5, H, W * .9, '#0a84ff'); }
    if (kind === 'poster') { rad(x, W * .1, H * .05, W * .9, '#ff375f', .85); rad(x, W * .95, H * .3, W * .8, '#5e5ce6', .8); }
  }
  // text that fits: the size comes down to fit, then it wraps, never cut mid-word
  function fitText(x, t, maxW, big, min, wt, maxLines) {
    const k = K(); let f = big;
    for (; f > min; f -= 2) { x.font = `${wt} ${f}px Inter, sans-serif`; const ls = k.wrapText(x, t, maxW); if (ls.length <= maxLines && ls.every(l => x.measureText(l).width <= maxW)) return { f, ls }; }
    x.font = `${wt} ${min}px Inter, sans-serif`;
    let ls = k.wrapText(x, t, maxW);
    if (ls.length > maxLines) { ls = ls.slice(0, maxLines); let l = ls[maxLines - 1]; while (l.length > 1 && x.measureText(l + '…').width > maxW) l = l.slice(0, -1); ls[maxLines - 1] = l.trim() + '…'; }
    return { f: min, ls };
  }
  const oneLine = (x, t, maxW) => { if (x.measureText(t).width <= maxW) return t; let l = t; while (l.length > 1 && x.measureText(l + '…').width > maxW) l = l.slice(0, -1); return l.trim() + '…'; };
  function foot(x, P) {
    x.globalAlpha = .85; x.fillStyle = '#fff'; x.font = '700 38px Inter, sans-serif'; x.textAlign = 'left'; x.fillText('genretube', PADX, H - 96);
    x.globalAlpha = .6; x.font = '600 34px Inter, sans-serif'; x.textAlign = 'right'; x.fillText(P.label, W - PADX, H - 96); x.textAlign = 'left'; x.globalAlpha = 1;
  }
  function heading(x, t) { x.fillStyle = '#fff'; x.globalAlpha = .82; x.font = '700 46px Inter, sans-serif'; x.fillText(t, PADX, 270); x.globalAlpha = 1; }
  async function drawSlide(s, P) {
    const k = K(), c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d');
    x.textBaseline = 'alphabetic';
    if (s.k === 'artist') {
      paintBg(x, 'artist');
      const u = SS && SS.imgs[s.id] || (s.id ? await k.artistOf(s.id).then(A => A.hero, () => '') : ''), im = await k.bitmap(u);
      if (im) k.cover(x, im, 0, 0, W, H); else rad(x, W * .5, H * .3, W, '#5e5ce6');
      const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, 'rgba(0,0,0,.3)'); g.addColorStop(.35, 'rgba(0,0,0,.08)'); g.addColorStop(1, 'rgba(0,0,0,.9)'); x.fillStyle = g; x.fillRect(0, 0, W, H);
      heading(x, s.h);
      const n = fitText(x, s.name, W - PADX * 2, 150, 84, 800, 3); x.fillStyle = '#fff';
      n.ls.forEach((l, i) => { x.font = `800 ${n.f}px Inter, sans-serif`; x.fillText(l, PADX, H - 380 - (n.ls.length - 1 - i) * n.f * 1.02); });
      x.globalAlpha = .85; x.font = '600 48px Inter, sans-serif'; k.wrapText(x, s.p, W - PADX * 2).slice(0, 2).forEach((l, i) => x.fillText(l, PADX, H - 290 + i * 60)); x.globalAlpha = 1;
    } else {
      paintBg(x, s.k); heading(x, s.h); x.fillStyle = '#fff';
      if (s.k === 'mins') {
        x.font = '800 300px Inter, sans-serif'; x.fillText(s.num.toLocaleString('en-US'), PADX - 12, 720);
        x.font = '700 64px Inter, sans-serif'; k.wrapText(x, s.p, W - PADX * 2).slice(0, 4).forEach((l, i) => x.fillText(l, PADX, 860 + i * 80));
      } else if (s.k === 'arts' || s.k === 'songs') {
        const ims = await Promise.all(s.list.map(async it => k.bitmap(s.k === 'arts' ? (SS && SS.imgs[it.id]) || (it.id ? await k.artistOf(it.id).then(A => A.hero, () => '') : '') : k.hiArt(it.tr))));
        s.list.forEach((it, i) => {
          const y = 430 + i * 250;
          x.font = '800 88px Inter, sans-serif'; x.globalAlpha = .9; x.fillText(String(i + 1), PADX, y + 118); x.globalAlpha = 1;
          const X = PADX + 100, S2 = 176;
          x.save(); if (s.k === 'arts') { x.beginPath(); x.arc(X + S2 / 2, y + S2 / 2, S2 / 2, 0, Math.PI * 2); x.clip(); } else { k.rrect(x, X, y, S2, S2, 22); x.clip(); }
          if (ims[i]) k.cover(x, ims[i], X, y, S2, S2); else { x.fillStyle = 'rgba(255,255,255,.12)'; x.fillRect(X, y, S2, S2); }
          x.restore(); x.fillStyle = '#fff';
          const tx = X + S2 + 40, tw = W - PADX - tx;
          x.font = '750 58px Inter, sans-serif'; x.fillText(oneLine(x, it.t, tw), tx, y + 82);
          x.globalAlpha = .7; x.font = '500 40px Inter, sans-serif'; x.fillText(oneLine(x, it.s, tw), tx, y + 140); x.globalAlpha = 1;
        });
      } else if (s.k === 'song') {
        const im = await k.bitmap(k.hiArt(s.tr)), S2 = 800, X = (W - S2) / 2, Y = 380;
        x.save(); x.shadowColor = 'rgba(0,0,0,.6)'; x.shadowBlur = 80; x.shadowOffsetY = 40; k.rrect(x, X, Y, S2, S2, 40); x.fillStyle = '#222'; x.fill(); x.restore();
        if (im) { x.save(); k.rrect(x, X, Y, S2, S2, 40); x.clip(); k.cover(x, im, X, Y, S2, S2); x.restore(); }
        const t = fitText(x, s.p, W - PADX * 2, 78, 52, 800, 2); x.fillStyle = '#fff';
        t.ls.forEach((l, i) => { x.font = `800 ${t.f}px Inter, sans-serif`; x.fillText(l, PADX, Y + S2 + 150 + i * t.f * 1.1); });
        x.globalAlpha = .8; x.font = '600 46px Inter, sans-serif'; x.fillText(oneLine(x, s.s, W - PADX * 2), PADX, Y + S2 + 150 + t.ls.length * t.f * 1.1 + 20); x.globalAlpha = 1;
      } else if (s.k === 'habits') {
        x.font = '800 260px Inter, sans-serif'; x.fillText(s.big, PADX - 10, 700);
        x.font = '700 64px Inter, sans-serif'; x.fillText(s.p, PADX, 820);
        const mx = Math.max(1, ...s.hours), pk = SS_peak(s), bw = (W - PADX * 2) / 24, base = 1380, top = 1000;
        s.hours.forEach((n, h) => { const bh = Math.max(8, (n / mx) * (base - top)); x.fillStyle = h === pk ? '#fff' : 'rgba(255,255,255,.38)'; k.rrect(x, PADX + h * bw + 3, base - bh, bw - 6, bh, 6); x.fill(); });
        x.fillStyle = '#fff'; x.globalAlpha = .6; x.font = '600 34px Inter, sans-serif';
        [['12 am', 0], ['6 am', 6], ['12 pm', 12], ['6 pm', 18]].forEach(([l, h]) => x.fillText(l, PADX + h * bw, base + 56)); x.globalAlpha = 1;
        if (s.p2) { x.font = '700 56px Inter, sans-serif'; k.wrapText(x, s.p2, W - PADX * 2).slice(0, 3).forEach((l, i) => x.fillText(l, PADX, 1580 + i * 70)); }
      } else if (s.k === 'type') {
        const n = fitText(x, s.name, W - PADX * 2, 140, 90, 800, 2);
        n.ls.forEach((l, i) => { x.font = `800 ${n.f}px Inter, sans-serif`; x.fillText(l, PADX, 760 + i * n.f * 1.02); });
        x.font = '700 58px Inter, sans-serif'; k.wrapText(x, s.p, W - PADX * 2).slice(0, 6).forEach((l, i) => x.fillText(l, PADX, 760 + n.ls.length * n.f * 1.02 + 70 + i * 74));
      }
    }
    foot(x, P);
    return c;
  }
  // the poster: the whole period on one picture
  async function poster() {
    if (!SS) return null;
    const { P, S, ty } = SS, k = K(), c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d');
    paintBg(x, 'poster'); x.fillStyle = '#fff';
    x.globalAlpha = .9; x.font = '700 44px Inter, sans-serif'; x.fillText(P.k === 'all' ? 'genretube · All time' : 'genretube · ' + P.label, PADX, 230); x.globalAlpha = 1;
    x.font = '800 250px Inter, sans-serif'; x.fillText(Math.round(S.mins).toLocaleString('en-US'), PADX - 10, 500);
    x.font = '650 56px Inter, sans-serif'; x.fillText('minutes of music', PADX, 590);
    // the top three artists' faces
    const top3 = S.arts.slice(0, 3), ims = await Promise.all(top3.map(async a => k.bitmap((SS && SS.imgs[a.id]) || (a.id ? await k.artistOf(a.id).then(A => A.hero, () => '') : ''))));
    top3.forEach((a, i) => { const X = PADX + i * 200, Y = 680, D = 220; x.save(); x.beginPath(); x.arc(X + D / 2, Y + D / 2, D / 2, 0, Math.PI * 2); x.closePath(); x.lineWidth = 12; x.strokeStyle = '#000'; x.stroke(); x.clip(); if (ims[i]) k.cover(x, ims[i], X, Y, D, D); else { x.fillStyle = '#2c2c2e'; x.fillRect(X, Y, D, D); } x.restore(); });
    const col = (label, items, X, Y, w) => {
      x.fillStyle = '#fff'; x.globalAlpha = .55; x.font = '700 32px Inter, sans-serif'; x.fillText(label.toUpperCase(), X, Y); x.globalAlpha = 1;
      items.forEach((t, i) => { x.font = '650 46px Inter, sans-serif'; x.fillText(oneLine(x, `${i + 1}  ${t}`, w), X, Y + 76 + i * 66); });
    };
    const half = (W - PADX * 2 - 50) / 2;
    col('Top artists', S.arts.slice(0, 5).map(a => a.n), PADX, 1050, half);
    col('Top songs', S.songs.slice(0, 5).map(s => s.tr.t), PADX + half + 50, 1050, half);
    x.fillStyle = '#fff'; x.globalAlpha = .55; x.font = '700 32px Inter, sans-serif'; x.fillText('LISTENING TYPE', PADX, 1520); x.globalAlpha = 1;
    const n = fitText(x, ty, W - PADX * 2, 96, 64, 800, 1); x.font = `800 ${n.f}px Inter, sans-serif`; x.fillText(n.ls[0], PADX, 1620);
    x.globalAlpha = .7; x.font = '600 40px Inter, sans-serif';
    x.fillText(`${S.plays.toLocaleString('en-US')} plays · ${S.arts.length.toLocaleString('en-US')} artists · ${S.days} days with music`, PADX, 1700); x.globalAlpha = 1;
    x.globalAlpha = .85; x.font = '700 38px Inter, sans-serif'; x.fillText('genretube', PADX, H - 96); x.globalAlpha = 1;
    return c;
  }
  let busy = false;
  async function shareSlide(i) {
    if (!SS || busy) return; const s = SS.slides[i]; if (s.k === 'poster') return sharePoster();
    busy = true; SS.paused = true; toast('Making your image');
    try { const c = await drawSlide(s, SS.P); K().shareCanvas(c, SS.P.share); } catch (e) { toast('The image could not be made'); }
    busy = false; if (SS) SS.paused = false;
  }
  async function sharePoster() {
    if (!SS || busy) return; busy = true; SS.paused = true;
    try { const c = SS.posterC || await poster(); if (c) K().shareCanvas(c, SS.P.share); } catch (e) { toast('The image could not be made'); }
    busy = false; if (SS) SS.paused = false;
  }

  window.GTReplay = { page, story, period, statsFor, drawSlide, poster, go, cur: () => SS, close };
})();
