'use strict';
/* genretube Music: Replay. Your listening for a week, a month, a year or all time, and a story of it to share.
   Music's own Replay page (pStats in music.js) stays there as the fallback; this file draws it when loaded: every day is the
   cover of the song you played most that day, your 24 hours are a clock, and an eight-slide story (board: design-lab/replay). Each slide can be shared as a
   picture (1080 x 1920), and the last one is a poster of the whole period.

   Routes: #stats (this month), #stats/2026-11 (a month), #stats/w (this week), #stats/w2026-12-21 (the week of that
   Monday), #stats/y (this year), #stats/y2025 (a year), #stats/all. Counted from ST.log (one entry per counted play:
   { id, t, a, ai, at, g }), ST.days (minutes per day) and ST.plays (all-time counts with the song). */
(function () {
  const M = window.GTMusic; if (!M || !M.rk) return;
  const { ST, esc, ic, an, dayKey, MON, row, keep, toast } = M;
  const K = () => M.rk();
  const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const wd = i => new Date(2024, 0, 7 + i).toLocaleDateString('en-GB', { weekday: 'short' });   // Sun, Mon…, in the app's language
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
    const aid = {}; for (const l of ST.log) if (l.ai) aid[l.a] = l.ai;
    return { trs, aid, P, M: P.k === 'all' ? 'all' : P.id, L, mins, arts, songs, albs, plays, newA, newS, hours, wk, best, streak, days: on.size, top5, next20, night, gen: count('g', L), peak, wday };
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

  /* ---------- what the page and the story are drawn with ---------- */
  const dkOf = l => dayKey(new Date(l.at));
  // the song played most in each day (or month): { '2026-12-31': the song }
  function tops(L, trs, key) {
    const c = {}, out = {};
    for (const l of L) { if (!trs[l.id]) continue; const k = key(l), o = c[k] || (c[k] = {}); o[l.id] = (o[l.id] || 0) + 1; }
    for (const k in c) { let b = ''; for (const id in c[k]) if (!b || c[k][id] > c[k][b]) b = id; out[k] = trs[b]; }
    return out;
  }
  // n covers for the story: the last days', then the top songs', then round again
  function covers(S, n) {
    const D = tops(S.L, S.trs, dkOf), L = Object.keys(D).sort().slice(-n).map(d => D[d]);
    if (L.length < n) L.push(...S.songs.slice(0, n - L.length).map(x => x.tr).filter(t => t.id));
    return L.length ? Array.from({ length: n }, (_, i) => L[i % L.length]) : [];
  }
  // the clock: night is cool, midday is warm. A bar for each hour, as long as you play in it
  const mix = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t));
  const hue = h => { const t = (1 - Math.cos(h / 12 * Math.PI)) / 2; return 'rgb(' + (t < .5 ? mix([124, 140, 255], [255, 140, 122], t * 2) : mix([255, 140, 122], [255, 208, 110], t * 2 - 1)) + ')'; };
  const arm = (h, v, mx) => { const t = h / 12 * Math.PI - Math.PI / 2, a = 112, b = 114 + v / mx * 52; return [Math.cos(t) * a, Math.sin(t) * a, Math.cos(t) * b, Math.sin(t) * b]; };
  const dial = (hours, mid, marks) => {
    const mx = Math.max(1, ...hours);
    return `<div class="rp-dial"><svg viewBox="-175 -175 350 350" aria-hidden="true">${hours.map((v, h) => { const [x1, y1, x2, y2] = arm(h, v, mx).map(n => n.toFixed(1)); return `<line data-h="${h}" style="--i:${h}" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${hue(h)}"/>`; }).join('')}</svg>${marks ? '<span class="a">12 am</span><span class="b">6 am</span><span class="c">12 pm</span><span class="d">6 pm</span>' : ''}<div class="mid">${mid}</div></div>`;
  };
  const dur = m => m >= 60 ? Math.floor(m / 60) + 'h ' + Math.round(m % 60) + 'm' : Math.round(m) + 'm';
  const bigger = q => Math.pow(q, 1.25);   // a song you played more is written bigger

  /* ---------- the page ---------- */
  function page(tok, main, arg) {
    const P = period(arg), S = statsFor(P), k = K(), mins = Math.round(S.mins), today = dayKey(), wide = M.wide();
    const pm = prevMins(P), pn = prevName(P);
    const vs = pm >= 10 ? (mins >= pm * 3 ? `${Math.floor(mins / pm)}× more than ${pn}` : `${mins >= pm ? 'up' : 'down'} ${Math.abs(Math.round((mins - pm) / pm * 100))}% on ${pn}`) : '';
    // the circles: the week's days, the month's days, the year's weeks, or the last 15 weeks
    const cells = [], week = P.k === 'y';
    if (P.k === 'all') { for (let i = 104; i >= 0; i--) { const d = dayKey(addD(new Date(), -i)); cells.push([d, ST.days[d] || 0]); } }
    else if (week) { for (let m = monday(fromKey(P.from)); dayKey(m) <= P.to; m = addD(m, 7)) { let v = 0; for (let i = 0; i < 7; i++) v += ST.days[dayKey(addD(m, i))] || 0; cells.push([dayKey(m), v]); } }
    else for (let d = fromKey(P.from); dayKey(d) <= P.to; d = addD(d, 1)) { const dk = dayKey(d); cells.push([dk, ST.days[dk] || 0]); }
    const mx = Math.max(1, ...cells.map(c => c[1])), best = cells.reduce((b, c) => (c[1] > (b ? b[1] : 0) ? c : b), null);
    let sel = best ? best[0] : '';
    // the day's cover, and the line that says what the day you point at was
    const DT = tops(S.L, S.trs, dkOf), dl = Object.keys(DT).sort().map(d => DT[d]).filter((t, i, a) => a.indexOf(t) === i), kd = keep(dl, P.name);
    const kk = keep(S.songs.slice(0, 25).map(x => x.tr).filter(x => x.id), 'Your most played');
    const line = d => {
      if (!d) return '';
      const v = ST.days[d] || 0;
      if (week) return `<div><b>Week of ${short(fromKey(d))}</b><small>${dur((cells.find(c => c[0] === d) || [0, 0])[1])}</small></div><a class="press" href="#stats/w${esc(d)}" aria-label="Week">${ic('chevR')}</a>`;
      const t = DT[d], nm = fromKey(d).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });
      return `${t ? `<img src="${esc(k.artS(t))}" alt="">` : '<i></i>'}<div><b>${nm}</b><small>${v >= 1 ? (t ? `${dur(v)}, mostly ${esc(t.t)}` : dur(v)) : 'No music'}</small></div>${t ? `<button class="press" data-play data-id="${esc(t.id)}" data-k="${kd}" data-i="${dl.indexOf(t)}" aria-label="Play">${ic('play', 1)}</button>` : ''}`;
    };
    const dayLine = () => sel ? `<div class="rp-day">${line(sel)}</div>` : '';
    const past = d => d <= today, on = d => (d === sel ? ' on' : '');
    const cov = (t, at = '') => `<img src="${esc(k.artS(t))}" alt="" decoding="async"${at}>`;

    // the days as covers: a month as a calendar, a week as seven lines, a year or all time as its months
    const months = [...new Set(ST.log.map(l => dkOf(l).slice(0, 7)).concat(Object.keys(ST.days).map(d => d.slice(0, 7))))].sort(), curM = today.slice(0, 7);
    if (!months.includes(curM)) months.push(curM);
    const years = [...new Set(months.map(m => m.slice(0, 4)))].reverse();
    const MT = P.k === 'w' ? {} : tops(P.k === 'm' ? ST.log : S.L, S.trs, l => dkOf(l).slice(0, 7)), MM = {}; for (const d in ST.days) MM[d.slice(0, 7)] = (MM[d.slice(0, 7)] || 0) + ST.days[d];
    const month = m => { const v = MM[m] || 0, t = MT[m]; return v >= 1 || t ? `<button class="press${P.id === m ? ' on' : ''}" data-go="stats/${m}">${t ? cov(t, ' loading="lazy"') : '<i></i>'}<b>${MON[+m.slice(5) - 1].slice(0, 3)}</b><small>${v >= 60 ? Math.round(v / 60) + 'h' : Math.round(v) + 'm'}</small></button>` : `<span><i></i><b>${MON[+m.slice(5) - 1].slice(0, 3)}</b></span>`; };
    let vis;
    if (P.k === 'w') vis = `<div class="rp-wk" data-rps>${cells.map(([d, v]) => `<button${past(d) ? ` data-d="${d}"` : ' disabled'} class="${on(d)}"><span>${wd(fromKey(d).getDay())}</span>${DT[d] ? cov(DT[d]) : '<u></u>'}<i style="--h:${(v / mx).toFixed(3)}"></i><em>${v >= 1 ? dur(v) : ''}</em></button>`).join('')}</div>${dayLine()}`;
    else if (P.k === 'm') vis = `<div class="rp-cal"><div class="hd">${[1, 2, 3, 4, 5, 6, 0].map(i => `<span>${wd(i)}</span>`).join('')}</div><div class="gr" data-rps>${'<s></s>'.repeat((fromKey(P.from).getDay() + 6) % 7)}${cells.map(([d, v], i) => `<button${past(d) ? ` data-d="${d}"` : ' disabled'} class="${DT[d] ? '' : 'no'}${on(d)}" style="--i:${i}" aria-label="${short(fromKey(d))}">${DT[d] ? cov(DT[d]) : +d.slice(8)}</button>`).join('')}</div></div>${dayLine()}`;
    else vis = `<div class="rp-mg">${(week ? Array.from({ length: 12 }, (_, i) => P.y + '-' + String(i + 1).padStart(2, '0')) : months.slice(-24)).map(month).join('')}</div>`;

    const sh = (t, r = '') => `<div class="sh"><h2>${t}</h2><span class="sp"></span>${r ? `<span class="shs">${r}</span>` : ''}</div>`;
    const seg = [['w', 'Week'], ['m', 'Month'], ['y', 'Year'], ['all', 'All time']].map(([v, n]) => `<button data-go="stats${v === 'm' ? '' : '/' + v}" class="${P.k === v ? 'on' : ''}">${n}</button>`).join('');
    const step = (id, i, n) => id ? `<a class="rpa press" href="#stats/${esc(id)}" aria-label="${n}">${ic(i)}</a>` : `<span class="rpa off">${ic(i)}</span>`;
    const name = P.k === 'm' && !(window.GTLang && GTLang.on) ? P.label.replace(/ (\d{4})$/, ' <em>$1</em>') : esc(P.label);
    const range = P.k === 'w' && P.cur ? `<small>${short(P.start)} – ${short(addD(P.start, 6))}</small>` : '';
    const hrs = Math.round(mins / 60), of = P.k === 'all' ? '' : P.k === 'y' ? (new Date(P.y, 1, 29).getDate() === 29 ? 366 : 365) : cells.length;
    const hero = `<div class="rp-hero"><div class="rp-hd"><div class="rp-bar"><a class="bkc" href="#library" aria-label="Back">${ic('chevL')}</a><b>Replay</b>${S.plays ? `<button class="bkc press" data-rpa="poster" data-per="${esc(P.id)}" aria-label="Share">${ic('share')}</button>` : '<span></span>'}</div>
      <div class="seg stseg rpseg">${seg}</div>
      <div class="rp-t"><h1 data-big>${name}${range}</h1>${P.k === 'all' ? '' : `<span>${step(P.prevId, 'chevL', 'Earlier')}${step(P.nextId, 'chevR', 'Later')}</span>`}</div></div>
      <div class="rp-vis">${vis}</div>
      ${mins || S.plays ? `<div class="rp-txt"><div class="rp-num${mins > 9999 ? ' s' : ''}"><b data-count="${mins}">0</b><span>minutes</span></div>
      ${mins >= 60 || vs ? `<p class="rp-f">${[mins >= 60 && nOf(hrs, 'hour'), vs].filter(Boolean).map(x => `<span>${x}</span>`).join(', ')}</p>` : ''}<p class="rp-f2"><span>${nOf(S.plays, 'play')}</span>, <span>${nOf(S.arts.length, 'artist')}</span>, ${of ? `<span>${S.days}</span> <span>days of ${of}</span>` : `<span>${S.days} days with music</span>`}</p>
      ${S.plays ? `<button class="pill press rp-story" data-rpa="story" data-per="${esc(P.id)}">${ic('play', 1)}<span>${esc(P.name)}, as a story</span></button>` : ''}</div>` : ''}</div>`;

    const T1 = S.songs[0], [ty, why] = typeFor(S), p = S.plays || 1, spl = [S.top5 / p, S.next20 / p, Math.max(0, 1 - (S.top5 + S.next20) / p)];
    const empty = { w: 'this week yet', m: 'this month yet', y: 'this year yet', all: 'yet' }[P.k];
    const songs = T1 ? `${sh('Top songs')}<div class="rp-one press" data-play data-id="${esc(T1.tr.id)}" data-k="${kk}" data-i="0"><img src="${esc(M.art(T1.tr))}" alt="" decoding="async"><div><b>${esc(T1.tr.t)}</b><span>${esc(an(T1.tr))}</span><small>${nOf(T1.c, 'play')}</small></div><button class="mo" data-a="more" data-k="${kk}" data-i="0" aria-label="More">${ic('more', 0, ' style="stroke-width:3"')}</button></div><div class="rp-songs">${S.songs.slice(1, 10).map((x, i) => row(x.tr, kk, i + 1, ` · ${nOf(x.c, 'play')}`)).join('')}</div>` : `<div class="empty"><b>No plays counted ${empty}</b>A song counts once you have heard half of it, or four minutes.</div>`;
    const arts = S.arts.length ? `${sh('Top artists')}<div class="rail rp-ar">${S.arts.slice(0, 8).map((a, i) => `<a class="ci press" ${a.id ? `href="#artist/${esc(a.id)}"` : ''}>${k.aImg(a.id, '', 'loading="lazy"')}<b class="one">${i + 1}. ${esc(a.n)}</b><span>${nOf(a.c, 'play')}</span></a>`).join('')}</div>` : '';
    const type = S.plays ? `<div class="rp-ty"><p>Your listening type</p><h3>${ty}</h3><span>${esc(why)}</span></div>` : '';
    const peakMid = `<b>${hr(Math.max(0, S.peak))}</b><span>${nOf(S.hours[S.peak] || 0, 'play')}</span>`;
    const rhythm = S.plays ? `${sh('Your rhythm', `Most around ${hr(S.peak)}`)}${dial(S.hours, peakMid, 1)}` : '';
    const days = mins ? `${sh(week ? 'Listening weeks' : 'Listening days', S.streak > 1 ? `Longest streak ${S.streak}` : P.k === 'all' ? 'Last 15 weeks' : '')}<div class="rp-dot ${P.k}" data-rps>${P.k === 'm' || P.k === 'w' ? [1, 2, 3, 4, 5, 6, 0].map(i => `<em>${wd(i)}</em>`).join('') : ''}${P.k === 'm' ? '<u></u>'.repeat((fromKey(P.from).getDay() + 6) % 7) : ''}${cells.map(([d, v]) => `<i${past(d) ? ` data-d="${d}"` : ''} class="${on(d)}"><s style="--z:${Math.sqrt(v / mx).toFixed(3)}"></s></i>`).join('')}</div>${dayLine()}` : '';
    const albs = S.albs.length ? `${sh('Top albums')}<div class="rail rp-al">${S.albs.slice(0, 5).map((a, i) => `<a class="press"${a.id ? ` href="#album/${esc(a.id)}"` : ''}><img src="${esc(M.art(a.tr))}" alt="" loading="lazy" decoding="async"><b class="one">${i + 1}. ${esc(a.n)}</b><span class="one">${esc(a.a)} · ${nOf(a.c, 'play')}</span></a>`).join('')}</div>` : '';
    const fresh = S.newA.length ? `${sh('New to you', nOf(S.newA.length, 'artist'))}<div class="rail rp-new">${S.newA.slice(0, 24).map(n => `<a class="ci press" ${S.aid[n] ? `href="#artist/${esc(S.aid[n])}"` : ''}>${k.aImg(S.aid[n] || '', '', 'loading="lazy"')}<b>${esc(n)}</b></a>`).join('')}</div>` : '';
    const rec = (a, b, c) => `<div><dt>${a}<small class="one">${c}</small></dt><dd>${b}</dd></div>`;
    const recs = S.plays ? `${sh('Records')}<dl class="rp-rec">${[
      S.best ? rec('Best day', dur(S.best[1]), fromKey(S.best[0]).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })) : '',
      rec('Longest streak', nOf(S.streak, 'day'), 'in a row with music'), T1 ? rec('Most played', T1.c + '×', esc(T1.tr.t)) : '',
      P.k !== 'all' ? rec('New to you', nOf(S.newA.length, 'artist'), nOf(S.newS, 'song')) : '',
      S.peak >= 0 ? rec('Peak hour', hr(S.peak), 'when most of your plays start') : '',
      P.k !== 'w' && S.wday >= 0 ? rec('Busiest day', DAYS[S.wday], `${dur(S.wk[S.wday])} in all`) : ''].join('')}</dl>` : '';
    const spread = S.arts.length >= 3 ? `${sh('How spread out')}<p class="rp-say">${spl[0] >= .6 ? 'You stay close to your favourites.' : spl[0] <= .35 ? 'You spread out widely.' : 'A mix of favourites and new names.'}</p><div class="rp-sp">${spl.map(v => `<i style="flex:${Math.max(.012, v).toFixed(3)}"></i>`).join('')}</div><div class="rp-spl">${['Top 5 artists', 'Next 20', 'Everyone else'].map((n, i) => `<span><b>${Math.round(spl[i] * 100)}%</b><span>${n}</span></span>`).join('')}</div>` : '';
    const gens = S.gen.length ? `${sh('Genres you played from')}<div class="rp-gen">${S.gen.slice(0, 12).map(([n, c]) => `<div><b>${esc(n)}</b><i style="--h:${(c / S.gen[0][1]).toFixed(3)}"></i><em>${c}</em></div>`).join('')}</div><p class="foot" style="margin-top:10px">YouTube Music doesn't tag songs with a genre, so this counts the genre and mood pages you played from.</p>` : '';
    const other = P.k === 'm' && months.length > 1 ? sh('Other months') + years.map(y => `${years.length > 1 ? `<div class="yr">${y}</div>` : ''}<div class="rail rp-mo">${months.filter(m => m.startsWith(y)).reverse().map(month).join('')}</div>`).join('')
      : week && years.length > 1 ? `${sh('Other years')}<div class="rp-yr">${years.map(y => `<button data-go="stats/y${y}" class="${String(P.y) === y ? 'on' : ''}">${y}</button>`).join('')}</div>` : '';
    const links = `<div class="rp-ln"><a class="lrow press" href="#taste">${ic('person').replace('class="i"', 'class="i g"')}<div class="tx">Your taste<em></em>${ic('chevR')}</div></a><a class="lrow press" href="#genres">${ic('grid').replace('class="i"', 'class="i g"')}<div class="tx">Genres<em>${ST.genres.length || ''}</em>${ic('chevR')}</div></a></div>`, foot = `<p class="foot" style="margin-top:22px">Counted on ${k.HERE} only.</p>`;
    main.innerHTML = `<div class="replay rp3">${hero}${wide
      ? `${arts}<div class="rp-2"><div>${songs}${recs}</div><div>${rhythm}${days}${type}</div></div>${albs}${fresh}<div class="rp-2"><div>${spread}</div><div>${gens}</div></div>${other}${links}${foot}`
      : songs + arts + type + rhythm + days + albs + fresh + recs + spread + gens + other + links + foot}</div>`;
    k.sync();
    k.countUp(main);
    wire(main.querySelector('.rp3'), S, peakMid, d => { sel = d; return line(d); });
    requestAnimationFrame(() => requestAnimationFrame(() => { const r = main.querySelector('.replay'); if (r) r.classList.add('in'); }));
  }
  // tap a day, or slide along the days and round the clock. A swipe up or down still scrolls the page
  function wire(root, S, rest, line) {
    if (!root) return;
    let now = '', back = 0;
    const day = c => { const d = c.dataset.d; if (d === now) return; now = d; root.querySelectorAll('[data-d]').forEach(x => x.classList.toggle('on', x.dataset.d === d)); const h = line(d); root.querySelectorAll('.rp-day').forEach(x => { x.innerHTML = h; }); };
    root.addEventListener('click', e => { const c = !e.detail && e.target.closest('[data-rps] [data-d]'); if (c) day(c); });   // Enter on a keyboard, a screen reader
    root.addEventListener('pointerdown', e => {
      const box = e.target.closest('[data-rps]'), dl = !box && e.target.closest('.rp-dial'); if (!box && !dl) return;
      const id = e.pointerId, x0 = e.clientX, y0 = e.clientY; let live = false;
      const at = ev => {
        if (box) { const q = document.elementFromPoint(ev.clientX, ev.clientY), c = q && q.closest('[data-d]'); if (c && box.contains(c)) day(c); return; }
        const r = dl.getBoundingClientRect(), t = Math.atan2(ev.clientY - r.top - r.height / 2, ev.clientX - r.left - r.width / 2) + Math.PI / 2, h = (Math.round(t / Math.PI * 12) + 24) % 24;
        clearTimeout(back); dl.classList.add('hv'); dl.querySelectorAll('line').forEach(x => x.classList.toggle('on', +x.dataset.h === h)); dl.querySelector('.mid').innerHTML = `<b>${hr(h)}</b><span>${nOf(S.hours[h], 'play')}</span>`;
      };
      const mv = ev => { if (ev.pointerId !== id) return; if (!live) { if (Math.hypot(ev.clientX - x0, ev.clientY - y0) < 7) return; live = true; if (box) box.classList.add('sc'); } at(ev); };
      const end = ev => {
        if (ev.pointerId !== id) return; removeEventListener('pointermove', mv); removeEventListener('pointerup', end); removeEventListener('pointercancel', end);
        if (!live && ev.type === 'pointerup') at(ev);
        if (box) box.classList.remove('sc'); else if (dl.classList.contains('hv')) { clearTimeout(back); back = setTimeout(() => { dl.classList.remove('hv'); dl.querySelector('.mid').innerHTML = rest; }, 2200); }
      };
      addEventListener('pointermove', mv); addEventListener('pointerup', end); addEventListener('pointercancel', end);
    });
  }
  // the story, and the share button at the top: the story's last slide, the poster (not data-m: that is Music's ··· menu)
  document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('[data-rpa]'); if (b) story(b.dataset.per, b.dataset.rpa === 'poster'); });

  /* ---------- the story: eight slides, 9:16. Tap the right to go on, the left to go back, hold to pause, pull down to
     close. Each slide shares as a picture; the last is a poster of the whole period ---------- */
  let SS = null;
  async function story(arg, last) {
    const P = period(arg), S = statsFor(P), k = K();
    if (!S.plays) { toast('Nothing counted yet'); return; }
    const [ty, why] = typeFor(S), mins = Math.round(S.mins), top = S.arts[0], song = S.songs[0];
    const d = mins / 1440, ann = d >= 1 ? `That's ${d >= 2 ? 'more than ' + Math.floor(d) + ' whole days' : 'more than a whole day'}.` : `That's ${Math.round(mins / 60)} hour${Math.round(mins / 60) === 1 ? '' : 's'}.`;
    const bestD = S.best ? fromKey(S.best[0]).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' }) : '';
    const L = [
      { k: 'mins', h: P.name, num: mins, p: `minutes of music. ${ann}`, wall: covers(S, 28) },
      top && { k: 'artist', h: 'Your top artist', name: top.n, id: top.id, p: `${nOf(top.c, 'play')}, more than anyone else${P.word ? ' this ' + P.word : ''}.` },
      S.arts.length >= 2 && { k: 'arts', h: 'Your top artists', list: S.arts.slice(0, 5).map(a => ({ t: a.n, s: nOf(a.c, 'play'), id: a.id, q: 1 })) },
      song && { k: 'song', h: P.word ? `Your song of the ${P.word}` : 'Your most played song', tr: song.tr, p: song.tr.t, s: `${an(song.tr)} · played ${nOf(song.c, 'time')}` },
      S.songs.length >= 2 && { k: 'songs', h: 'Your top songs', list: S.songs.slice(0, 5).map(x => ({ t: x.tr.t, s: `${an(x.tr)} · ${nOf(x.c, 'play')}`, tr: x.tr, q: bigger(x.c / song.c) })) },
      S.peak >= 0 && { k: 'habits', h: 'Your rhythm', big: hr(S.peak), p: 'is when you listen most.', p2: P.k !== 'w' && S.wday >= 0 ? `${DAYS[S.wday]}s are your biggest day.` : bestD ? `Your biggest day was ${bestD}.` : '', hours: S.hours },
      { k: 'type', h: 'Your listening type', name: ty, p: why, id: top && top.id },
      { k: 'poster', h: 'Share ' + P.short }
    ].filter(Boolean);
    const slides = L.map((s, i) => Object.assign(s, { i, dur: s.list ? 6800 : 5200 }));
    let el = document.getElementById('rstory'); if (!el) { el = document.createElement('div'); el.id = 'rstory'; document.body.appendChild(el); }
    const shareB = DESK ? 'Save image' : 'Share';
    el.innerHTML = `<div class="rsf"><div class="bars">${slides.map(() => '<i><b></b></i>').join('')}</div><button class="sx" data-rs="x" aria-label="Close">${ic('x')}</button>${slides.map(s => slideHTML(s, k, shareB)).join('')}</div>`;
    el.className = 'story rpst';
    requestAnimationFrame(() => el.classList.add('on'));
    SS = { P, S, ty, slides, n: slides.length, i: 0, acc: 0, last: performance.now(), paused: false, el, imgs: {} };
    go(last ? slides.length - 1 : 0);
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
    const head = `<h5>${esc(s.h)}</h5>`, NO = 'data:image/gif;base64,R0lGODlhAQABAAAAACwAAAAAAQABAAA=';
    if (s.k === 'mins') return `<div class="slide rq" data-k="mins"><div class="rq-wall">${s.wall.map(t => `<img src="${esc(k.artS(t))}" alt="">`).join('')}</div>${head}<div class="rq-b"><div class="rq-n${s.num > 9999 ? ' s' : ''}" data-count="${s.num}">0</div><p>${esc(s.p)}</p></div>${sb}</div>`;
    if (s.k === 'artist') return `<div class="slide rq" data-k="artist"><div class="bgm rsph"${s.id ? ` data-aid="${esc(s.id)}"` : ''}></div><div class="bgm rq-sh"></div>${head}<div class="rq-b"><b class="rq-t" translate="no">${esc(s.name)}</b><p>${esc(s.p)}</p></div>${sb}</div>`;
    if (s.k === 'arts') return `<div class="slide rq" data-k="arts">${head}<div class="rq-l c">${s.list.map((x, i) => `<div style="--i:${i}"><img src="${NO}"${x.id ? ` data-aid="${esc(x.id)}"` : ''} alt=""><span><b translate="no">${esc(x.t)}</b><small>${esc(x.s)}</small></span></div>`).join('')}</div>${sb}</div>`;
    if (s.k === 'songs') return `<div class="slide rq" data-k="songs">${head}<div class="rq-l">${s.list.map((x, i) => `<div style="--i:${i};--q:${x.q.toFixed(3)}"><img src="${esc(k.artS(x.tr))}" alt=""><span><b translate="no">${esc(x.t)}</b><small>${esc(x.s)}</small></span></div>`).join('')}</div>${sb}</div>`;
    if (s.k === 'song') return `<div class="slide rq" data-k="song"><div class="bgm rq-bl" style="background-image:url(&quot;${esc(k.artS(s.tr))}&quot;)"></div>${head}<img class="rq-cv" src="${esc(k.hiArt(s.tr))}" alt=""><div class="rq-b"><b class="rq-t" translate="no">${esc(s.p)}</b><p>${esc(s.s)}</p></div>${sb}</div>`;
    if (s.k === 'habits') return `<div class="slide rq" data-k="habits">${head}${dial(s.hours, `<b>${esc(s.big)}</b>`)}<div class="rq-b"><p class="rq-s">${esc(s.p)}</p>${s.p2 ? `<p>${esc(s.p2)}</p>` : ''}</div>${sb}</div>`;
    if (s.k === 'type') return `<div class="slide rq" data-k="type"><div class="bgm rq-bl"${s.id ? ` data-aid="${esc(s.id)}"` : ''}></div>${head}<div class="rq-b m"><b class="rq-t xl">${esc(s.name)}</b><p>${esc(s.p)}</p></div>${sb}</div>`;
    return `<div class="slide rq" data-k="poster">${head}<div class="rspv"><img alt=""></div><div class="btns"><button class="pill press" data-rs="poster">${ic('share')}${DESK ? 'Save poster' : 'Share poster'}</button></div></div>`;
  }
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
  const shade = (x, ...st) => { const g = x.createLinearGradient(0, 0, 0, H); for (const [at, a] of st) g.addColorStop(at, `rgba(0,0,0,${a})`); x.fillStyle = g; x.fillRect(0, 0, W, H); };
  // a picture, very soft, behind the words: drawn tiny, then stretched in steps
  function soft(x, im, dark) {
    x.fillStyle = '#111'; x.fillRect(0, 0, W, H); if (!im) return;
    let c = null;
    for (const n of [1, 4, 16]) { const d = document.createElement('canvas'); d.width = 18 * n; d.height = 32 * n; const y = d.getContext('2d'); y.imageSmoothingQuality = 'high'; if (c) y.drawImage(c, 0, 0, d.width, d.height); else K().cover(y, im, -3, -5, 24, 42); c = d; }
    x.imageSmoothingQuality = 'high'; x.drawImage(c, 0, 0, W, H); x.fillStyle = `rgba(0,0,0,${dark})`; x.fillRect(0, 0, W, H);
  }
  const black = x => { x.fillStyle = '#000'; x.fillRect(0, 0, W, H); };
  function tile(x, im, X, Y, D, R, round) {
    x.save(); if (round) { x.beginPath(); x.arc(X + D / 2, Y + D / 2, D / 2, 0, Math.PI * 2); x.closePath(); } else K().rrect(x, X, Y, D, D, R);
    x.clip(); if (im) K().cover(x, im, X, Y, D, D); else { x.fillStyle = '#1d1d20'; x.fillRect(X, Y, D, D); } x.restore();
  }
  // each cover is asked for once, however often it shows
  async function pics(L) { const m = new Map(); for (const t of L) { const u = K().artS(t); if (!m.has(u)) m.set(u, K().bitmap(u)); } return Promise.all(L.map(t => m.get(K().artS(t)))); }
  const faceOf = async id => K().bitmap((SS && SS.imgs[id]) || (id ? await K().artistOf(id).then(A => A.hero, () => '') : ''));
  const lines = (x, L, X, Y, step) => L.forEach((l, i) => x.fillText(l, X, Y + i * step));
  // text that fits: the size comes down to fit, then it wraps, never cut mid-word
  function fitText(x, t, maxW, big, min, wt, maxLines) {
    const k = K(); let f = big;
    for (; f > min; f -= 2) { x.font = `${wt} ${f}px Inter, sans-serif`; const ls = k.wrapText(x, t, maxW); if (ls.length <= maxLines && ls.every(l => x.measureText(l).width <= maxW)) return { f, ls }; }
    x.font = `${wt} ${min}px Inter, sans-serif`;
    let ls = k.wrapText(x, t, maxW);
    if (ls.length > maxLines) { ls = ls.slice(0, maxLines); let l = ls[maxLines - 1]; while (l.length > 1 && x.measureText(l + '…').width > maxW) l = l.slice(0, -1); ls[maxLines - 1] = l.trim() + '…'; }
    return { f: min, ls };
  }
  const T = s => window.GTLang ? GTLang.t(s) : s;   // pictures are drawn, not written into the page: their words are translated here
  const oneLine = (x, t, maxW) => { if (x.measureText(t).width <= maxW) return t; let l = t; while (l.length > 1 && x.measureText(l + '…').width > maxW) l = l.slice(0, -1); return l.trim() + '…'; };
  function foot(x, P) {
    x.globalAlpha = .85; x.fillStyle = '#fff'; x.font = '700 38px Inter, sans-serif'; x.textAlign = 'left'; x.fillText('genretube', PADX, H - 96);
    x.globalAlpha = .6; x.font = '600 34px Inter, sans-serif'; x.textAlign = 'right'; x.fillText(T(P.label), W - PADX, H - 96); x.textAlign = 'left'; x.globalAlpha = 1;
  }
  function heading(x, t) { x.fillStyle = '#fff'; x.globalAlpha = .82; x.font = '700 46px Inter, sans-serif'; x.fillText(oneLine(x, T(t), W - PADX * 2), PADX, 270); x.globalAlpha = 1; }
  async function drawSlide(s, P) {
    const k = K(), c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d');
    x.textBaseline = 'alphabetic';
    const w = W - PADX * 2, ink = (f, a = 1) => { x.fillStyle = '#fff'; x.globalAlpha = a; x.font = f + 'px Inter, sans-serif'; };
    // a big name with a line or two under it, standing on the bottom of the picture
    const stand = (name, sub, big, min) => {
      ink('600 48', .85); const L = k.wrapText(x, sub, w).slice(0, 3), y = H - 210 - L.length * 62; lines(x, L, PADX, y + 62, 62);
      const t = fitText(x, name, w, big, min, 800, 3); ink('800 ' + t.f); lines(x, t.ls, PADX - 4, y - (t.ls.length - 1) * t.f * 1.02 - 26, t.f * 1.02); x.globalAlpha = 1;
    };
    const tail = t => t.replace(/ · ([^·]+)$/, (m, a) => ' · ' + T(a));
    black(x);
    if (s.k === 'mins') {
      const D = 276, G = 20, ims = await pics(s.wall);
      ims.forEach((im, i) => tile(x, im, -42 + i % 4 * (D + G), -60 + Math.floor(i / 4) * (D + G), D, 26));
      shade(x, [0, .5], [.2, .05], [.42, .3], [.7, 1], [1, 1]); heading(x, s.h);
      ink('600 54', .85); const L = k.wrapText(x, T(s.p), w).slice(0, 3), y = H - 210 - L.length * 68; lines(x, L, PADX, y + 68, 68);
      const t = fitText(x, s.num.toLocaleString('en-US'), w, 350, 180, 800, 1); ink('800 ' + t.f); x.fillText(t.ls[0], PADX - 16, y - 34);
    } else if (s.k === 'artist') {
      const im = await faceOf(s.id); if (im) k.cover(x, im, 0, 0, W, H);
      shade(x, [0, .45], [.3, .02], [.5, .05], [1, .92]); heading(x, s.h); stand(s.name, T(s.p), 170, 84);
    } else if (s.k === 'song') {
      const im = await k.bitmap(k.hiArt(s.tr)), S2 = W - PADX * 2; soft(x, im, .42); heading(x, s.h);
      x.save(); x.shadowColor = 'rgba(0,0,0,.55)'; x.shadowBlur = 90; x.shadowOffsetY = 40; k.rrect(x, PADX, 350, S2, S2, 44); x.fillStyle = '#222'; x.fill(); x.restore();
      tile(x, im, PADX, 350, S2, 44); stand(s.p, tail(s.s), 120, 64);
    } else if (s.k === 'arts' || s.k === 'songs') {
      const A = s.k === 'arts', ims = await Promise.all(s.list.map(it => A ? faceOf(it.id) : k.bitmap(k.hiArt(it.tr)))), D = s.list.map((it, i) => A ? 310 - i * 34 : Math.round(160 + 150 * it.q)), F = s.list.map((it, i) => A ? 86 - i * 7 : Math.round(56 + 34 * it.q));
      heading(x, s.h); const sum = D.reduce((n, d) => n + d, 0), gap = Math.min(56, (1330 - sum) / Math.max(1, D.length - 1)); let y = 360 + Math.max(0, (1330 - sum - gap * (D.length - 1)) / 2);
      s.list.forEach((it, i) => {
        tile(x, ims[i], PADX, y, D[i], 28, A); const X = PADX + D[i] + 46, tw = W - PADX - X, t = fitText(x, it.t, tw, F[i], 44, 800, 2), h = t.ls.length * t.f * 1.06 + 56, y1 = y + D[i] / 2 - h / 2 + t.f * .82;
        ink('800 ' + t.f); lines(x, t.ls, X, y1, t.f * 1.06); ink('500 40', .66); x.fillText(oneLine(x, A ? T(it.s) : tail(it.s), tw), X, y1 + (t.ls.length - 1) * t.f * 1.06 + 58); x.globalAlpha = 1; y += D[i] + gap;
      });
    } else if (s.k === 'habits') {
      heading(x, s.h); const Z = 2.62, cx = W / 2, cy = 830, mx = Math.max(1, ...s.hours); x.save(); x.lineCap = 'round'; x.lineWidth = 14 * Z;
      s.hours.forEach((v, h) => { const a = arm(h, v, mx); x.strokeStyle = hue(h); x.beginPath(); x.moveTo(cx + a[0] * Z, cy + a[1] * Z); x.lineTo(cx + a[2] * Z, cy + a[3] * Z); x.stroke(); }); x.restore();
      const t = fitText(x, T(s.big), 430, 150, 70, 800, 1); ink('800 ' + t.f); x.textAlign = 'center'; x.fillText(t.ls[0], cx, cy + t.f * .35); x.textAlign = 'left';
      ink('750 66'); const L = k.wrapText(x, T(s.p), w).slice(0, 2); lines(x, L, PADX, 1470, 76); if (s.p2) { ink('600 48', .8); lines(x, k.wrapText(x, T(s.p2), w).slice(0, 2), PADX, 1470 + L.length * 76 + 14, 60); x.globalAlpha = 1; }
    } else if (s.k === 'type') {
      soft(x, s.id ? await faceOf(s.id) : null, .45); heading(x, s.h); const t = fitText(x, T(s.name), w, 190, 100, 800, 3), y = 880 - t.ls.length * t.f * .5; ink('800 ' + t.f); lines(x, t.ls, PADX - 6, y, t.f);
      ink('600 54', .88); lines(x, k.wrapText(x, T(s.p), w).slice(0, 6), PADX, y + (t.ls.length - 1) * t.f + 110, 72); x.globalAlpha = 1;
    }
    foot(x, P);
    return c;
  }
  // the poster: the whole period on one picture
  async function poster() {
    if (!SS) return null;
    const { P, S, ty } = SS, k = K(), c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d');
    black(x);
    const D = 137, G = 12, ims = await pics(covers(S, 35)), A5 = S.arts.slice(0, 5), S5 = S.songs.slice(0, 5), [af, sf] = await Promise.all([Promise.all(A5.map(a => faceOf(a.id))), pics(S5.map(s => s.tr))]);
    ims.forEach((im, i) => tile(x, im, 24 + i % 7 * (D + G), 24 + Math.floor(i / 7) * (D + G), D, 16));
    x.fillStyle = '#fff'; const num = fitText(x, Math.round(S.mins).toLocaleString('en-US'), W - PADX * 2, 240, 140, 800, 1); x.font = `800 ${num.f}px Inter, sans-serif`; x.fillText(num.ls[0], PADX - 10, 1000);
    x.font = '650 54px Inter, sans-serif'; x.fillText(T('minutes of music'), PADX, 1078);
    const half = (W - PADX * 2 - 50) / 2, col = (label, L, pic, round, X) => {
      x.fillStyle = '#fff'; x.globalAlpha = .6; x.font = '650 34px Inter, sans-serif'; x.fillText(T(label), X, 1186); x.globalAlpha = 1;
      L.forEach((t, i) => { const Y = 1212 + i * 66; tile(x, pic[i], X, Y, 52, 9, round); x.fillStyle = '#fff'; x.font = '650 38px Inter, sans-serif'; x.fillText(oneLine(x, t, half - 70), X + 68, Y + 40); });
    };
    col('Top artists', A5.map(a => a.n), af, true, PADX); col('Top songs', S5.map(s => s.tr.t), sf, false, PADX + half + 50);
    x.fillStyle = '#fff'; x.globalAlpha = .6; x.font = '650 34px Inter, sans-serif'; x.fillText(T('Listening type'), PADX, 1608); x.globalAlpha = 1;
    const n = fitText(x, T(ty), W - PADX * 2, 84, 56, 800, 1); x.font = `800 ${n.f}px Inter, sans-serif`; x.fillText(n.ls[0], PADX - 2, 1690);
    x.globalAlpha = .7; x.font = '600 36px Inter, sans-serif';
    x.fillText(oneLine(x, T(`${S.plays.toLocaleString('en-US')} plays · ${S.arts.length.toLocaleString('en-US')} artists · ${S.days} days with music`), W - PADX * 2), PADX, 1744); x.globalAlpha = 1;
    foot(x, P);
    return c;
  }
  let busy = false;
  async function shareSlide(i) {
    if (!SS || busy) return; const s = SS.slides[i]; if (s.k === 'poster') return sharePoster();
    busy = true; SS.paused = true; toast('Making your image');
    try { const c = await drawSlide(s, SS.P); K().shareCanvas(c, T(SS.P.share)); } catch (e) { toast('The image could not be made'); }
    busy = false; if (SS) SS.paused = false;
  }
  async function sharePoster() {
    if (!SS || busy) return; busy = true; SS.paused = true;
    try { const c = SS.posterC || await poster(); if (c) K().shareCanvas(c, T(SS.P.share)); } catch (e) { toast('The image could not be made'); }
    busy = false; if (SS) SS.paused = false;
  }

  window.GTReplay = { page, story, period, statsFor, drawSlide, poster, go, cur: () => SS, close };
})();
