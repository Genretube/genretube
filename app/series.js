'use strict';
/* Series: the same kind of video a creator made on different subjects ("Bobby Fischer's Greatest Games", "Magnus Carlsen's
   Greatest Games", ...), or one subject in parts (Part 1, 2, 3). Found from the creator's own titles, nothing written per
   subject or genre:
   - parts: the title has a part/episode number; the other parts are the creator's videos with the same title around it;
   - series: the words this title shares, in order, with the creator's other titles (its "frame") are the series, and the
     words that differ are each video's subject. A frame needs two real words (not "the", "of"), at least two other
     videos, and must not be on most of the channel's videos (then it's the channel's style, not a series);
   - order: by part number; else by a year in the titles when most have one (history goes in time order); else as the
     creator released them (oldest first).
   Reads the creator's uploads, popular videos and a search of the channel for this title (3 lookups), and keeps the
   answer on this device for 3 days (gt.series.v1), for every video in it, so the next one opens with it at once. */
window.GT_SERIES = (function () {
  const KEY = 'gt.series.v2', KEEP = 3 * 864e5, MAXN = 300;
  const rd = () => { try { return JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) { return {}; } };
  const wr = o => {
    const ks = Object.keys(o).sort((a, b) => (o[b].at || 0) - (o[a].at || 0));
    ks.slice(MAXN).forEach(k => delete o[k]);
    try { localStorage.setItem(KEY, JSON.stringify(o)); } catch (e) { /* full */ }
  };
  // kept by video id: { at, s } (s null = this video has no series, so it isn't looked up again for 3 days)
  function get(vid) { const e = rd()[vid]; return e && Date.now() - e.at < KEEP ? e : null; }
  function put(ids, s) { const o = rd(), at = Date.now(); ids.forEach(id => { o[id] = { at, s }; }); wr(o); }

  /* ---------- words ---------- */
  const STOP = new Set(`a an the of and or to in on at for by with is are was were be it its this that what why how who vs v
my your our his her their i we you he she they me us him them do did does not no so but if as from into out up just
than then there here when where which while all any some every new full official video videos ft feat`.split(/\s+/));
  const NUMW = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, first: 1, second: 2, third: 3, fourth: 4, fifth: 5, final: 99, last: 99 };
  const roman = s => { const m = { i: 1, v: 5, x: 10, l: 50 }; let n = 0; for (let k = 0; k < s.length; k++) { const a = m[s[k]], b = m[s[k + 1]] || 0; n += a < b ? -a : a; } return n; };
  const unesc = s => (s || '').replace(/&amp;/g, '&').replace(/&#0?39;|&#x27;/g, "'").replace(/&quot;/g, '"');
  const fold = s => unesc(s).normalize('NFKD').replace(/[\u0300-\u036f]/g, '');
  // a part marker: "Part 2", "Pt. II", "Episode 3", "Ep 3", "#3", "Chapter 4", "Vol. 2", "Day 5", "(2/3)", "Part Two"
  const PART = /(?:\b(?:part|pt|episode|ep|chapter|ch|vol|volume|day|round|lesson|session)\.?\s*[-#:]?\s*(\d{1,3}|[ivxl]{1,5}|one|two|three|four|five|six|seven|eight|nine|ten|final|last)\b|#\s*(\d{1,3})\b|\(\s*(\d{1,2})\s*\/\s*\d{1,2}\s*\)|\b(first|second|third|fourth|fifth|final|last)\s+(?:part|episode|chapter)\b)/i;
  function part(t) {
    const m = PART.exec(fold(t)); if (!m) return null;
    const raw = (m[1] || m[2] || m[3] || m[4] || '').toLowerCase();
    const n = /^\d+$/.test(raw) ? +raw : NUMW[raw] != null ? NUMW[raw] : /^[ivxl]+$/.test(raw) ? roman(raw) : null;
    const kw = (/^[a-z]+/i.exec(m[0].trim()) || [''])[0].toLowerCase();
    return n == null ? null : { n, rest: fold(t).replace(m[0], ' '), w: m[2] ? '#' : KW[kw] || 'Part' };
  }
  // what the creator calls them: "Episode 88" is Ep 88 in Episodes, not Part 88
  const KW = { part: 'Part', pt: 'Part', episode: 'Ep', ep: 'Ep', chapter: 'Ch', ch: 'Ch', vol: 'Vol', volume: 'Vol', day: 'Day', round: 'Round', lesson: 'Lesson', session: 'Session' };
  const NOUN = { Part: 'Parts', Ep: 'Episodes', '#': 'Episodes', Ch: 'Chapters', Vol: 'Volumes', Day: 'Days', Round: 'Rounds', Lesson: 'Lessons', Session: 'Sessions' };
  // dates in a title ("19 December 2026", "Dec 7", "07.12.2026") belong to one video, never to the name of the set
  const MON = 'jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?';
  const DATE = new RegExp(`\\b\\d{1,2}(?:st|nd|rd|th)?\\s+(?:${MON})\\b\\.?,?(?:\\s+\\d{4})?|\\b(?:${MON})\\.?\\s+\\d{1,2}(?:st|nd|rd|th)?\\b,?(?:\\s+\\d{4})?|\\b\\d{1,2}[./-]\\d{1,2}[./-]\\d{2,4}\\b`, 'gi');
  // a "| Channel name" tail goes; any other tail ("| Easter Eggs & Details") is part of the title
  const untail = (t, chw) => t.replace(/\s[|•–—-]\s([^|•–—]*)$/, (m, x) => (x.toLowerCase().match(/[a-z0-9]+/g) || []).some(w => chw.has(w)) ? ' ' : m);
  // a title's words, in order, without the channel's name, emoji and brackets of tags
  function words(t, chw) {
    let s = untail(fold(t), chw).replace(/\[[^\]]*\]/g, ' ');
    return (s.toLowerCase().replace(/['’]s\b/g, '').match(/[a-z0-9]+/g) || []).filter(w => !chw.has(w));
  }
  const real = w => !STOP.has(w) && !/^\d{1,2}$/.test(w);
  // longest common subsequence of two word lists: the words both titles share, in order
  function lcs(a, b) {
    const n = a.length, m = b.length, d = Array.from({ length: n + 1 }, () => new Uint8Array(m + 1));
    for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) d[i][j] = a[i] === b[j] ? d[i + 1][j + 1] + 1 : Math.max(d[i + 1][j], d[i][j + 1]);
    const out = []; let i = 0, j = 0;
    while (i < n && j < m) { if (a[i] === b[j]) { out.push(a[i]); i++; j++; } else if (d[i + 1][j] >= d[i][j + 1]) i++; else j++; }
    return out;
  }
  const inOrder = (ws, frame) => { let k = 0; for (const w of ws) if (w === frame[k]) k++; return k === frame.length; };
  // "3 years ago" -> a date, so videos can be put in the order they came out
  function ageDays(a) {
    const m = /(\d+)\s*(second|minute|hour|day|week|month|year)/i.exec(a || ''); if (!m) return null;
    return +m[1] * ({ second: 0, minute: 0, hour: 0, day: 1, week: 7, month: 30, year: 365 })[m[2].toLowerCase()];
  }
  const yearOf = t => { const m = /\b(1[0-9]{3}|20[0-9]{2})s?\b/.exec(t) || /\b(\d{1,4})\s*(bc|bce)\b/i.exec(t); return m ? (m[2] ? -+m[1] : +m[1]) : null; };

  /* ---------- finding it ---------- */
  // me: { id, t, ch, cid, dur }; pool: the creator's videos { id, t, dur, views, ago }. Pure, so it can be tested alone.
  function find(me, pool) {
    const chw = new Set((fold(me.ch || '').toLowerCase().match(/[a-z0-9]+/g) || []).filter(w => w.length > 2));
    const seen = new Set(), vids = [];
    for (const v of pool) if (v && v.id && v.t && !seen.has(v.id) && !(v.dur && v.dur < 61)) { seen.add(v.id); vids.push(v); }
    const others = vids.filter(v => v.id !== me.id);
    const mine = Object.assign({}, vids.find(v => v.id === me.id) || {}, me);

    // one subject in parts (then the same kind of video on other subjects after them)
    const mp = part(me.t);
    let partsOut = null;
    if (mp) {
      const base = words(mp.rest, chw).filter(real);
      const parts = [{ v: mine, n: mp.n }];
      for (const v of others) {
        const p = part(v.t); if (!p) continue;
        const b = words(p.rest, chw).filter(real), sh = lcs(base, b).length;
        if (base.length && sh / Math.max(base.length, b.length) >= .8 && !parts.some(x => x.n === p.n)) parts.push({ v, n: p.n });
      }
      if (parts.length >= 2) {
        parts.sort((a, b) => a.n - b.n);
        // the name: the pieces of the title the other parts share ("… || 19 December 2026 || finale" is this one's own)
        const segs = untail(fold(mp.rest), chw).replace(DATE, ' ').replace(/\(\s*\)|\[\s*\]/g, ' ').split(/\s*(?:\|+|•|–|—|\s-\s)\s*/).map(x => x.replace(/^[\s:-]+|[\s:-]+$/g, '').replace(/\s+/g, ' ').trim()).filter(x => /[a-z0-9]/i.test(x));
        const tw = parts.filter(x => x.v !== mine).map(x => new Set(words(x.v.t, chw)));   // the others (sorted by now)
        const keep = segs.filter(sg => { const ws = words(sg, chw).filter(real); return ws.length && tw.filter(t => ws.filter(w => t.has(w)).length >= ws.length * .6).length >= Math.max(1, tw.length * .6); });
        const label = (keep.length ? keep : segs.slice(0, 1)).join(' · ');
        const w = mp.w, ns = parts.map(x => x.n).filter(n => n !== 99);
        // numbers with holes (88, 91, 92, 104): only some of them were found, so no "9 of 9"
        const gaps = ns.length > 1 && Math.max(...ns) - Math.min(...ns) + 1 > ns.length;
        partsOut = { kind: 'parts', noun: NOUN[w] || 'Parts', gaps, label, items: parts.map(x => Object.assign({}, x.v, { tag: x.n === 99 ? 'Final' : w === '#' ? '#' + x.n : w + ' ' + x.n })), more: [] };
      }
    }
    const ser = series(me, mine, others, chw);
    if (partsOut) { if (ser) { const have = new Set(partsOut.items.map(v => v.id)); partsOut.more = ser.items.filter(v => !have.has(v.id)); partsOut.moreLabel = ser.label; } return partsOut; }
    return ser;
  }
  function series(me, mine, others, chw) {

    // the same kind of video on different subjects
    const mw = words(me.t, chw);
    // the channel's own subject ("chess" on a chess channel) is in most titles: it makes no frame
    const df = new Map(); [mine, ...others].forEach(v => new Set(words(v.t, chw)).forEach(w => df.set(w, (df.get(w) || 0) + 1)));
    const N = others.length + 1, topic = w => N >= 15 && (df.get(w) || 0) / N >= .35;
    const key = w => real(w) && !topic(w);
    if (mw.filter(real).length < 2) return null;
    // a frame's shape in a title: where its pieces (F) and the subject's gaps (G) sit, little words left out
    // ("Learn the … | 10-Minute Chess Openings" is FGF); null when the frame isn't there in order
    const shape = (ws, frame) => {
      let k = 0; const on = [];
      for (const w of ws) { if (k < frame.length && w === frame[k]) { on.push('F'); k++; } else if (real(w) && !/^\d+$/.test(w)) on.push('G'); }
      if (k < frame.length) return null;
      return on.filter((x, i) => x !== on[i - 1]).join('');
    };
    // at most two pieces and one or two gaps: scattered shared words are chance, not a frame
    const okShape = sh => sh && (sh.match(/F/g) || []).length <= 2 && /G/.test(sh) && (sh.match(/G/g) || []).length <= 2;
    // two words that only open the title, the rest free ("Magnus Carlsen: …") is a subject, not a frame
    const groups = new Map();
    for (const v of others) {
      const vw = words(v.t, chw), fr = lcs(mw.filter(real), vw.filter(real));
      // two real words, one of them not just the channel's subject
      if (fr.length < 2 || !fr.some(key)) continue;
      if (fr.length / mw.filter(real).length < .34) continue;
      const s0 = shape(mw, fr); if (!okShape(s0) || shape(vw, fr) !== s0) continue;
      if (s0 === 'FG' && fr.length <= 2) continue;
      const k = fr.join(' ') + '/' + s0;
      if (!groups.has(k)) groups.set(k, { frame: fr, sh: s0 });
    }
    const gl = [...groups.values()];
    for (const g of gl) {
      const sh = others.map(v => shape(words(v.t, chw), g.frame));
      g.all = others.filter((v, i) => sh[i] === g.sh);
      // a format sits in the same place in every title; a subject (a person, a place, an opening) moves around:
      // "Magnus Carlsen: …", "… Magnus Carlsen Elo Update", "What happened to Magnus Carlsen?" is a subject, not a series
      const any = sh.filter(Boolean).length;
      g.steady = any ? g.all.length / any : 0;
      // the subject is in the frame when the "different" parts keep repeating the same words ("AVENGERS DOOMSDAY …":
      // trailer breakdown, easter eggs, in most of them); a real series' different parts are different subjects
      const fs = new Set(g.frame), cnt = new Map(), mem = [mine, ...g.all];
      mem.forEach(v => new Set(words(v.t, chw).filter(w => real(w) && !fs.has(w) && !topic(w))).forEach(w => cnt.set(w, (cnt.get(w) || 0) + 1)));
      g.repeats = mem.length >= 3 ? [...cnt.values()].filter(n => n >= mem.length * .6).length : 0;
    }
    gl.sort((a, b) => (b.all.length * Math.sqrt(b.frame.length)) - (a.all.length * Math.sqrt(a.frame.length)));
    const best = gl.find(g => {
      if (g.all.length < 2 || g.steady < .75 || g.repeats >= 2) return false;
      // on most of what the channel posts, it's the channel's way of titling, not a series
      return g.all.length / Math.max(1, others.length) <= .5 || others.length < 8;
    });
    if (!best) return null;
    let items = [mine, ...best.all.slice(0, 40)];
    const ys = items.map(v => yearOf(fold(v.t)));
    if (ys.filter(y => y != null).length >= items.length * .7) items = items.map((v, i) => Object.assign({}, v, { _y: ys[i] })).sort((a, b) => (a._y ?? 1e9) - (b._y ?? 1e9)).map(v => Object.assign(v, { tag: v._y == null ? '' : v._y < 0 ? -v._y + ' BC' : String(v._y) }));
    // numbered episodes ("Guess The Elo #22"): in their order
    else if (items.filter(v => part(v.t)).length >= items.length * .6) items = items.map(v => Object.assign({}, v, { _n: (part(v.t) || {}).n })).sort((a, b) => (a._n ?? 1e9) - (b._n ?? 1e9)).map(v => Object.assign(v, { tag: v._n == null ? '' : '#' + v._n }));
    else {
      const d = v => { const x = ageDays(v.ago); return x == null ? (v.pub ? (Date.now() - Date.parse(v.pub)) / 864e5 : 0) : x; };
      items.sort((a, b) => d(b) - d(a));
    }
    // the series' name: this title with "…" where each video's subject goes ("The Most Brilliant Games of …")
    const fs = new Set(best.frame), raw = untail(fold(me.t), chw).replace(/\([^)]*\)|\[[^\]]*\]/g, m => (m.toLowerCase().match(/[a-z0-9]+/g) || []).some(w => fs.has(w)) ? m : ' ').split(/\s+/).filter(Boolean);
    const kind = raw.map(w => { const k = (w.toLowerCase().replace(/['’]s\b/, '').match(/[a-z0-9]+/g) || []).join(''); return !k ? 'p' : fs.has(k) ? 'f' : STOP.has(k) ? 's' : 'g'; });
    // a little word ("the", "of") belongs to the frame when the frame is next to it, else to the subject
    for (let i = 0; i < raw.length; i++) if (kind[i] === 's') { let a = i - 1, b = i + 1; while (a >= 0 && kind[a] === 's') a--; while (b < raw.length && kind[b] === 's') b++; kind[i] = kind[a] === 'f' || kind[b] === 'f' ? 'f' : 'g'; }
    const out = []; raw.forEach((w, i) => { if (kind[i] === 'f' || kind[i] === 'p') out.push(w.replace(/['’]s$/, "'s")); else if (out[out.length - 1] !== '…') out.push('…'); });
    const label = out.join(' ').replace(/\(\s*…\s*\)|\[\s*…\s*\]/g, '').replace(/(…\s*)+/g, '… ').replace(/^[\s:|–—&-]+|[\s:|–—&-]+$/g, '').replace(/\s+/g, ' ').trim();
    return { kind: 'series', label: label || best.frame.join(' '), items };
  }

  // the creator's videos: newest uploads, most popular, and a search of the channel for this title
  async function pool(me) {
    const j = u => fetch(u).then(r => r.ok ? r.json() : null).catch(() => null);
    const q = fold(me.t).replace(/\s[|•]\s.*$/, '').replace(PART, ' ').replace(/\s+/g, ' ').trim().slice(0, 80);
    const [ch, srch] = await Promise.all([j('/api/channel/' + me.cid), j('/api/channel/' + me.cid + '?q=' + encodeURIComponent(q))]);
    const out = [].concat((ch && ch.videos) || [], (srch && srch.videos) || []);
    const pop = ch && ch.sorts && (ch.sorts.popular || ch.sorts['most popular']);
    if (pop) { const p = await j('/api/channel/' + me.cid + '?c=' + encodeURIComponent(pop)); if (p && p.videos) out.push(...p.videos); }
    if (ch && ch.next && out.length < 60) { const m = await j('/api/channel/' + me.cid + '?c=' + encodeURIComponent(ch.next)); if (m && m.videos) out.push(...m.videos); }
    return out;
  }
  async function build(me) {
    if (!me || !me.id || !me.cid || !me.t) return null;
    const have = get(me.id); if (have) return have.s;
    const s = find(me, await pool(me));
    put(s ? s.items.map(v => v.id) : [me.id], s);
    return s;
  }
  return { get: id => { const e = get(id); return e ? e.s : undefined; }, build, find, part };
})();
