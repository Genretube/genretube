/* genretube in other languages. The first script on every page, phone and laptop. It follows the phone's own language
   unless Settings says otherwise (gt.lang), and does nothing at all in English.
   The code stays written in English: this translates each piece of text as it reaches the page, before it is painted,
   from the dictionaries lang-ko.js, lang-es.js and lang-fr.js. In those, # is a number and {} anything else that changes
   (a name, a title); lang/extract.js lists what they should hold and what is missing. Spot a clumsy translation?
   Fix its line in the dictionary: nothing else needs changing.
   Never translated: titles, channel and artist names, comments, lyrics, captions, articles, notes. */
(function () {
  'use strict';
  if (window.GTLang) return;
  const LANGS = { en: 'English', ko: '한국어', es: 'Español', fr: 'Français' };
  const ls = k => { try { return localStorage.getItem(k) || ''; } catch (e) { return ''; } };
  const sys = (() => { for (const l of navigator.languages || [navigator.language || 'en']) { const c = String(l).slice(0, 2).toLowerCase(); if (LANGS[c]) return c; } return 'en'; })();
  const saved = LANGS[ls('gt.lang')] ? ls('gt.lang') : '', cur = saved || sys;
  // the laptop runs phone pages out of sight (?run=1) and reads their words: those stay English, and its own pages translate them
  const off = cur === 'en' || /[?&]run=1\b/.test(location.search);
  const ROW = '[data-id="lang"],[data-seg="lang"],[data-a="langs"]';   // the Language setting: Video, the laptop, Music
  const L = window.GTLang = {
    cur, sys, saved, all: LANGS, on: !off,
    name: { en: 'English', ko: 'Korean', es: 'Spanish', fr: 'French' }[cur],
    // the first time a language other than English is used, captions start in it: a video in another language is
    // translated, one spoken in it stays as it is. Back in English they are as they were before. s: the settings; true
    // when they changed
    caps(s) {
      if (cur === 'en') { if (!s.ccl) return false; if (s.cc === 'tr') s.cc = s.cc0 || 'off'; delete s.ccl; delete s.cc0; return true; }
      if (s.ccl === cur) return false;
      if (!s.ccl) { s.cc0 = s.cc || 'off'; s.cc = 'tr'; }
      s.ccl = cur; return true;
    },
    // which captions "translated to my language" means for a video: its own in that language, none when it is spoken
    // in it, else a translation. null: as in English, the caller's own choice
    cap(l) { if (cur === 'en') return null; l = l.filter(c => !String(c.key).startsWith('t-')); const is = c => String(c.lang || '').split('-')[0] === cur, own = l.find(c => is(c) && !c.auto); return own ? own.key : l.some(is) ? '' : l.length ? 't-' + cur : ''; },
    t: s => s, src: el => (el ? el.textContent || '' : ''), add() {},
    // a phrase around a name, for the short ones that could be a title themselves: f('From {}', name)
    f: (en, ...v) => en.replace(/\{\}/g, () => v.shift()),
    // '' follows the phone. The pages load again in the new language
    set(c) {
      try { if (LANGS[c]) localStorage.setItem('gt.lang', c); else localStorage.removeItem('gt.lang'); if (document.querySelector(ROW)) sessionStorage.setItem('gt.langAt', location.pathname); } catch (e) { /* storage blocked */ }
      try { window.top.location.reload(); } catch (e) { location.reload(); }
    },
  };
  // copies of pages kept from before the language changed (here, or in the phone's own settings) are not shown again
  try { if (!/[?&]run=1\b/.test(location.search) && (ls('gt.langWas') || 'en') !== cur) { localStorage.removeItem('gt.homeSnap'); sessionStorage.removeItem('gt.feed.s'); localStorage.setItem('gt.langWas', cur); } } catch (e) { /* storage blocked */ }
  // the pages loaded again after a language was picked: back to the Language setting, not the top of the page
  try {
    if (!/[?&]run=1\b/.test(location.search) && sessionStorage.getItem('gt.langAt') === location.pathname) {
      sessionStorage.removeItem('gt.langAt'); let n = 0, open = false;
      const go = () => {
        const r = document.querySelector(ROW);
        if (r) r.scrollIntoView({ block: 'center', behavior: 'instant' });
        else if (window.GTMusic && GTMusic.settings && !open) { open = true; GTMusic.settings(); }
        if (!r && ++n < 40) setTimeout(go, 100);
      };
      addEventListener('load', () => setTimeout(go, 60));
    }
  } catch (e) { /* storage blocked */ }
  // Android's own words (notifications, the lock screen, widgets): it keeps the last it was given, so going back to English clears them
  const native = o => { try { if (window === window.top && window.GTNative && GTNative.words) GTNative.words(JSON.stringify(o)); } catch (e) { /* an older app */ } };
  if (off) { if (cur === 'en') native({}); return; }

  const LOC = (navigator.languages || []).find(l => String(l).slice(0, 2).toLowerCase() === cur) || { ko: 'ko-KR', es: 'es-419', fr: 'fr-FR' }[cur];
  document.documentElement.lang = cur;

  /* ---------- the dictionary ---------- */
  // a page inside another (a tab, the mini player) uses the dictionary that one already has
  let up = null; try { for (let w = window; w !== w.parent && !up;) { w = w.parent; up = w.GTLang && w.GTLang.cur === cur && w.GTLang.dict; } } catch (e) { up = null; }
  const { D, HEAD, TAIL, MID, GENRE } = L.dict = up || { D: new Map(), HEAD: new Map(), TAIL: new Map(), MID: [], GENRE: new Set() };
  const PH = /\{\}|#/g, WEAK = /^(?:of|to|on|is|and|in|by|the|a|h|s|min|am|pm|left|for|with|from|are|x|at|comes)$/i;
  const rxq = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const put = (m, k, v) => { const a = m.get(k); if (a) a.push(v); else m.set(k, [v]); };
  L.add = (code, d, genres) => {
    if (code !== cur) return;
    for (const k0 in d) {
      const k = k0.replace(/#(\{\}|#)/g, '#'); if (k !== k0) d[k] = d[k0].replace(/#(\{\d?\}|#)/g, '#');   // "#1" is read as one number
      D.set(k, d[k]); if (genres) GENRE.add(k);
      if (!k.includes('{}')) continue;
      const lit = k.split(PH), words = lit.join(' ').split(/[^A-Za-z]+/).filter(Boolean);
      const p = { k, v: d[k], n: lit.join('').length, weak: words.every(w => WEAK.test(w)), rx: null };
      if (lit[0].length > 1) put(HEAD, lit[0].slice(0, 2), p); else if (lit[lit.length - 1].length > 1) put(TAIL, lit[lit.length - 1].slice(-2), p); else MID.push(p);
    }
  };
  // numbers in the reader's own way: 1.2M is 120만, 1,204 is 1.204
  const nf = new Intl.NumberFormat(LOC), cf = new Intl.NumberFormat(LOC, { notation: 'compact', maximumFractionDigits: 1 });
  const num = s => {
    const m = /^([\d.,]+)([KMB])$/.exec(s); if (m) return cf.format(parseFloat(m[1].replace(/,/g, '')) * { K: 1e3, M: 1e6, B: 1e9 }[m[2]]);
    return /^\d{1,3}(,\d{3})+$/.test(s) ? nf.format(+s.replace(/,/g, '')) : s;
  };
  const NUM = /(?<![A-Za-z#\d])#?\d[\d.,:]*(?<![.,:])(?:[KMB](?![A-Za-z]))?(?![A-Z\d])/g;
  const M0 = 0xE000, MK = /[\uE000-\uE0FF]/g;
  // Korean: the particle after a name depends on how the name ends ([을/를], [이/가], [으로/로])
  const endsIn = s => {
    const c = s.replace(/["'”’)\]\s]+$/, '').slice(-1), u = c.charCodeAt(0);
    if (u >= 0xAC00 && u <= 0xD7A3) { const b = (u - 0xAC00) % 28; return b === 8 ? 2 : b ? 1 : 0; }
    if (/\d/.test(c)) return '178'.includes(c) ? 2 : '036'.includes(c) ? 1 : 0;
    return /l/i.test(c) ? 2 : /[mn]/i.test(c) || /ng$/i.test(s) ? 1 : 0;
  };
  // months, days and languages: small letters inside a sentence, a capital on their own (Spanish and French)
  const SMALL = new Set(), WD = new Set('January February March April May June July August September October November December Monday Tuesday Wednesday Thursday Friday Saturday Sunday English Korean Spanish French German Italian Portuguese Japanese Chinese Hindi Arabic Russian Turkish Dutch Polish Indonesian Vietnamese Thai'.split(' '));
  const big = s => s.charAt(0).toUpperCase() + s.slice(1), small = s => { const r = cur === 'ko' ? s : s.charAt(0).toLowerCase() + s.slice(1); SMALL.add(r); return r; };
  function fill(v, nums, caps) {
    let o = '', i = 0, a = 0, b = 0;
    v.replace(/\{(\d?)\}|#(\d?)|\[([^\]/]{1,3})\/([^\]]{1,3})\]/g, (m, c, n, p1, p2, at) => {
      o += v.slice(i, at); i = at + m.length;
      if (p1) { const e = endsIn(o); o += p1 === '으로' ? (e === 1 ? p1 : p2) : e ? p1 : p2; }
      else if (m[0] === '{') { const x = caps[c ? c - 1 : a++]; o += x === undefined ? '' : !o && SMALL.has(x) ? big(x) : x; if (cur === 'ko' && v[i] === o.slice(-1) && /[개곡회명분일주년편]/.test(v[i])) i++; }   // "20 videos" brings its own counter
      else { const x = nums[n ? n - 1 : b++]; o += x === undefined ? '' : num(x); }
      return m;
    });
    return o + v.slice(i);
  }
  // what stands in a {}: a number, words the dictionary knows ("Watch later", "3 hours"), or a name, kept as it is
  function cap(s, nums, quoted) {
    const raw = s.replace(MK, c => nums[c.charCodeAt(0) - M0]);
    if (!quoted) {
      const dt = date(raw); if (dt) return small(dt);
      const ns = [], v = D.get(raw.replace(NUM, m => { ns.push(m); return '#'; })); if (v !== undefined && !v.includes('{')) return WD.has(raw) ? small(v) : fill(v, ns, []).replace(/^~/, '');
      if (/^\d[\d.,]*[KMB]? (?:second|minute|hour|day|week|month|year|time|play|song|video|view|thing|channel|artist)s?(?: ago| left)?$/.test(raw)) { const r = pattern(raw); if (r !== null) return r.replace(/^~/, ''); }   // "3 days ago"
    }
    return /^[\uE000-\uE0FF]$/.test(s) ? num(raw) : raw;
  }
  function pattern(p) {
    const nums = [], t = p.replace(NUM, m => { nums.push(m); return String.fromCharCode(M0 + nums.length - 1); });
    if (nums.length > 200) return null;
    let best = null, bm = null;
    for (const list of [HEAD.get(t.slice(0, 2)), TAIL.get(t.slice(-2)), MID]) if (list) for (const q of list) {
      if (best && q.n <= best.n) continue;
      if (!q.rx) q.rx = new RegExp('^' + q.k.split(/(\{\}|#)/).map(x => (x === '{}' ? '((?:(?! · ).)+?)' : x === '#' ? '([\uE000-\uE0FF])' : rxq(x))).join('') + '$');
      const m = q.rx.exec(t); if (!m) continue;
      // "{} of {}" fits half of all song titles: only when both sides are numbers or words it knows
      if (q.weak && !m.slice(1).every(x => /^[\uE000-\uE0FF]$/.test(x) || cap(x, nums, false) !== x.replace(MK, c => nums[c.charCodeAt(0) - M0]))) continue;
      best = q; bm = m;
    }
    if (!best) return null;
    const ns = [], cs = []; let i = 1;
    best.k.replace(PH, (x, at) => { const g = bm[i++]; if (x === '#') ns.push(nums[g.charCodeAt(0) - M0]); else cs.push(cap(g, nums, /[“"‘]$/.test(best.k.slice(0, at)))); return x; });
    return fill(best.v, ns, cs);
  }
  // the kinds of thing a result line names, genres, and lines with a number in them: the only words translated beside a title
  const KIND = /^(?:Songs?|Videos?|Albums?|Singles?|EPs?|Artists?|Playlists?|Podcasts?|Episodes?|Shows?|Stations?|Radio|Live|LIVE|Live now|Channels?|Shorts?|Mix|Audiobooks?|Yesterday|Today|just now|Just now|Downloaded|Watched|Explicit|Now playing|Up next|Playing|New|Preview|Resume|following|No longer on YouTube|Members only|Premieres? .*)$/;
  const WHY = /^(?:New from a |From a |More from a |A new upload from a |Because you ).*\byou\b/;   // why it is here, on the same line
  function one(p, side) {
    if (side && !/\d/.test(p) && !KIND.test(p) && !GENRE.has(p) && !WHY.test(p)) return null;
    const dt = date(p); if (dt) return big(dt);
    const ns = [], k = p.replace(NUM, m => { ns.push(m); return '#'; }), v = D.get(k);
    if (v !== undefined) return WD.has(p) ? big(v) : fill(v, ns, []);
    const m = /^([·•|–—\-:,.)\s]+)(?=[A-Za-z\d])/.exec(p);
    if (m && D.has(p.slice(m[0].length))) return m[0] + D.get(p.slice(m[0].length)).replace(/^~/, '');   // ", a channel you follow"
    const r = pattern(p); if (r !== null) return r;
    if (m && m[0].length < p.length) { const x = one(p.slice(m[0].length), side); if (x !== null) return m[0] + x.replace(/^~/, ''); }
    return null;
  }
  // "December 2026", "3 Dec", "3 December 2026": in the reader's own order
  const MO = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
  const WK = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
  function date(s) {
    const w = /^(Mon|Tues|Wednes|Thurs|Fri|Satur|Sun)day,? (\d{1,2}) ([A-Z][a-z]+)(?: (\d{4}))?$/.exec(s);   // "Tuesday 22 December": the nearest year in which it is one
    if (w) { const mo = MO.indexOf(w[3].slice(0, 3).toLowerCase()), wd = WK.indexOf(w[1].slice(0, 3).toLowerCase()); let y = +w[4] || new Date().getFullYear(); if (mo < 0) return null; if (!w[4]) for (let i = 0; i < 12 && new Date(y, mo, +w[2]).getDay() !== wd; i++) y--; return new Intl.DateTimeFormat(LOC, Object.assign({ weekday: 'long', day: 'numeric', month: 'long' }, w[4] ? { year: 'numeric' } : {})).format(new Date(y, mo, +w[2])).replace(/^([a-záé]+), /, '$1 '); }   // martes 22 de diciembre
    const m = /^(?:(\d{1,2}) )?(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec|January|February|March|April|June|July|August|September|October|November|December)(?: (\d{1,2}))?(?:,? (\d{4}))?$/.exec(s);
    if (!m) {
      const g = / – /.test(s) && s.split(' – ').map(x => date(x)); if (g && g.length === 2 && g[0] && g[1]) return g.join(' – ');   // a week: "21 Dec – 27 Dec"
      const h = /^(\d{1,2})(?::(\d\d))? ?([ap])m$/i.exec(s); if (!h || +h[1] > 12) return null;   // "3 pm": 오후 3시, 15 h
      const r = new Intl.DateTimeFormat(LOC, h[2] ? { hour: 'numeric', minute: '2-digit' } : { hour: 'numeric' }).format(new Date(2024, 0, 1, +h[1] % 12 + (/p/i.test(h[3]) ? 12 : 0), +(h[2] || 0)));
      return /^\d+$/.test(r) ? r + ':00' : r;
    }
    if (!(m[1] || m[3] || m[4])) return null;
    const d = m[1] || m[3], o = { month: m[2].length > 3 || m[2] === 'May' && !d ? 'long' : 'short' }; if (d) o.day = 'numeric'; if (m[4]) o.year = 'numeric';
    return new Intl.DateTimeFormat(LOC, o).format(new Date(+(m[4] || 2024), MO.indexOf(m[2].slice(0, 3).toLowerCase()), +(d || 1)));
  }
  const CA = [new Map(), new Map()];
  function look(s, side) {
    const C = CA[side ? 1 : 0]; let r = C.get(s); if (r !== undefined) return r;
    const lead = /^\s*/.exec(s)[0], trail = s.length > lead.length ? /\s*$/.exec(s)[0] : '', c = s.trim().replace(/\s+/g, ' ');
    r = null;
    if (/^(?:1|2|4|8|16)K$/.test(c)) r = null;   // a picture size or a pitch, not a count
    else if (/^\d[\d.,]*[KMB]?$/.test(c)) { const x = num(c); r = x === c ? null : lead + x + trail; }
    else if (/[A-Za-z]{2}/.test(c) || /\d\s?[a-z]\b/.test(c)) {
      let x = one(c, side); if (x === null && c.includes('...')) x = one(c.replace('...', '…'), side);
      if (x === null && / [·|›] |^· | ·$/.test(c)) { let hit = false; const y = c.split(/( [·|›] |^· | ·$)/).map((q, i) => { if (i % 2 || !q) return q; const z = one(q, side); if (z === null) return q; hit = true; return z.replace(/^~/, ''); }).join(''); if (hit) x = y; }
      if (x === null && !side && /, /.test(c)) { const q = c.split(', ').map(z => D.get(z)); if (q.every(z => z !== undefined && !/[{#]/.test(z))) x = q.join(', '); }
      if (x !== null) r = (x[0] === '~' ? '' : lead) + x.replace(/^~/, '') + trail;
    }
    if (C.size > 4000) C.clear();
    C.set(s, r); return r;
  }
  // for text that never reaches the page as text: shared messages, pictures, Android's own notices
  const DONE = new Set();   // made by f(): not read again as if it were English
  L.f = (en, ...v) => { const r = fill(D.get(en) || en, [], v.map(x => { const r = D.get(x); return r === undefined || /[{#]/.test(r) ? x : r; })); if (DONE.size > 500) DONE.clear(); DONE.add(r); return r; };
  L.t = s => { const r = typeof s === 'string' ? look(s, false) : null; return r === null ? s : r; };

  /* ---------- the page ---------- */
  // other people's words: left alone, all the way down
  const KEEP = '[translate=no],[lang=en]:not(html),textarea,script,style,noscript,code,.cap.col h2,#hcin h1,.hm b,.cap.col .ml>span:not([class]),.ca .nm,.ly,.lyc,.cc,.ccb,.cmx,.rv-body,.ntx';
  // a card or a row about one video, song, channel or artist: its name is never translated, the line beside it only where it counts or names a kind
  const ITEM = '[data-id],[data-v],[data-vid],[data-cid],[data-short],[data-play],a[href*="watch.html?v="],a[href*="#c/"],a[href^="#artist/"],a[href^="#album/"],a[href^="#show/"],a[href^="#book/"]';
  const NAME = 'b,strong,h1,h2,h3,h4,.hl,.t,.t1,.t2,.ttl,.wt,.ptt,.dtt,.cn,.ch,.chl,.cu,.nm,.one:not(.sub)';
  const IDS = /^[\w-]{11}$|^UC[\w-]{20,}$|:/;
  const TITLE = '.now .sub,.mini2 .sub,.row[data-q] .sub,.t1,.t2,.ttl,.wt,.ptt,.dtt';
  // places that show a name with no card around it: their own text is left alone, what is inside them (a small line) is not
  const SELF = '.nsrc h3,#pzn,.shc b,.now .hl,.mini2 .hl,.row[data-q] .hl,.mfirst b,.sa-who b,.cn,.st-l .lr-t,.row3 .src,.yc-bar .t,.yc-hd h1,.cnm,.cnm b';
  function modeOf(p) {
    if (p.closest(KEEP) || p.matches(SELF)) return 2;
    if (p.matches('.my-r small')) return 0;   // your genres: the line under a creator's name is ours
    if (p.tagName === 'H3') { const h = p.closest('.shd'); if (h && h.querySelector('img,.th,.av')) return 2; }   // a menu opened on a video or a channel
    const y = p.closest('.why,.ps,.sfw,.vd,.ck'); if (y) return p !== y && /^(B|STRONG|A)$/.test(p.tagName) ? 3 : 0;   // the line that says why it is here: ours, with a name in bold
    const b = p.closest('button'); if (b) { const n = p.closest(NAME); return n && b.contains(n) && b.matches(ITEM) && !b.matches('.lr,.yl,.qpo,.s8 *') ? 2 : 0; }
    let it = p.closest(ITEM);
    // rows of settings carry a data-id too: only a real video, song or channel counts
    while (it && it.tagName !== 'A' && (it.matches('.lr,.yl') || !IDS.test(it.dataset.id || it.dataset.v || it.dataset.vid || it.dataset.cid || it.dataset.short || it.dataset.play || ''))) it = it.parentElement && it.parentElement.closest(ITEM);
    if (!it) return p.matches(TITLE) ? 1 : 0;
    const n = p.closest(NAME); if (n && it.contains(n)) return 2;
    return 1;
  }
  const SEEN = new WeakMap(), TWO = new Set(['Following']);   // English words with a second meaning: data-l names it, a button has its own
  function text(n) {
    const s = n.data; if (s.length < 2 || s.length > 700) return;
    const o = SEEN.get(n); if (o && o.out === s) return;
    if (DONE.has(s.trim())) return;
    let r = look(s, false); if (r === null) return;
    const p = n.parentElement; if (!p || s[1] === '·' && p.id === 'mfirst') return;   // the artist after the first song's name
    const w = p.dataset.l || (p.parentElement && p.parentElement.dataset.l) || (TWO.has(s.trim()) && p.closest('button') ? s.trim() + ' (button)' : ''), wv = w && D.get(w); if (wv) { r = s.replace(s.trim(), wv); SEEN.set(n, { src: s, out: r }); n.data = r; return; }
    const m = modeOf(p); if (m === 2 || m === 3 && !s.trim().split(' › ').every(g => GENRE.has(g.replace(NUM, '#')))) return;
    if (m === 1) { r = look(s, true); if (r === null) return; }
    if (r === s) return;
    SEEN.set(n, { src: s, out: r }); n.data = r;
  }
  const ATTR = ['placeholder', 'aria-label', 'title', 'data-tip'], ASEL = ATTR.map(a => `[${a}]`).join(), ASEEN = new WeakMap();
  function attr(e, a) {
    const s = e.getAttribute(a); if (!s || s.length < 2 || s.length > 400) return;
    const o = ASEEN.get(e) || {}; if (o[a] === s) return;
    if (e.matches('.avb,.avl,.ca,.cn,.hn button')) return;   // labelled with a channel's name
    const r = D.get(e.dataset.l) || (e.matches('.th') ? (s.startsWith('Play ') ? L.f('Play {}', s.slice(5)) : null) : look(s, false)); if (r === null || r === s || e.closest(KEEP.replace('textarea,', ''))) return;
    o[a] = r; ASEEN.set(e, o); e.setAttribute(a, r);
  }
  function walk(n) {
    if (n.nodeType === 3) { text(n); return; }
    if (n.nodeType !== 1 || /^(SCRIPT|STYLE)$/.test(n.tagName)) return;
    const w = document.createTreeWalker(n, 4); let t; const all = [];
    while ((t = w.nextNode())) all.push(t);
    all.forEach(text);
    if (n.matches(ASEL)) ATTR.forEach(a => attr(n, a));
    n.querySelectorAll(ASEL).forEach(e => ATTR.forEach(a => attr(e, a)));
  }
  // runs after the script that changed the page and before the page is painted, so the English is never seen
  const watch = new MutationObserver(l => {
    for (const m of l) {
      if (m.type === 'childList') m.addedNodes.forEach(walk);
      else if (m.type === 'characterData') text(m.target);
      else attr(m.target, m.attributeName);
    }
  });
  watch.observe(document, { childList: true, characterData: true, subtree: true, attributes: true, attributeFilter: ATTR });
  // the English a piece of the page was written in, for code that reads its own words back
  L.src = el => {
    if (!el) return ''; if (el.nodeType === 3) { const o = SEEN.get(el); return o && o.out === el.data ? o.src : el.data; }
    let s = '', t; const w = document.createTreeWalker(el, 4);
    while ((t = w.nextNode())) { const o = SEEN.get(t); s += o && o.out === t.data ? o.src : t.data; }
    return s;
  };

  /* ---------- dates, countries and Android's boxes ---------- */
  const EN = l => l === undefined || (Array.isArray(l) && !l.length) || /^en(-GB|-US)?$/.test(String(l));
  ['toLocaleDateString', 'toLocaleTimeString', 'toLocaleString'].forEach(f => { const was = Date.prototype[f]; Date.prototype[f] = function (l, o) { return was.call(this, EN(l) ? LOC : l, o); }; });
  if (Intl.DisplayNames) { const was = Intl.DisplayNames; Intl.DisplayNames = function (l, o) { return new was(o && o.type === 'region' && EN(l) ? LOC : l, o); }; }
  ['confirm', 'alert', 'prompt'].forEach(f => { const was = window[f]; if (was) window[f] = function (m, d) { return f === 'prompt' ? was.call(window, L.t(m), d) : was.call(window, L.t(m)); }; });

  /* ---------- loading ---------- */
  const me = document.currentScript, base = me && me.src ? me.src.replace(/lang\.js.*$/, '') : '';
  const NATIVE = ['App updates', 'Back 10 seconds', 'Cancel', 'Downloading {}', 'Downloading', 'Downloads', 'Forward 10 seconds', 'Like', 'Liked. Tap to remove', 'Lyrics for {}', 'Lyrics on the lock screen', 'Lyrics show here, line by line', 'Lyrics. Nothing playing', 'Music', 'Next video', 'Next', 'No synced lyrics for this song', 'Nothing playing', 'Nothing playing. Open Music', 'Now playing', 'Open Music', 'Pause', 'Play now', 'Play', 'Playing now', 'Previous', 'Repeat', 'Repeating this song', 'Share', 'Shuffle is on', 'Shuffle', 'Sign in to YouTube. Your session stays on this phone.', 'Swipe up to unlock', 'Tap to update.', 'Turntable. Nothing playing', 'genretube {} is ready'];
  const ready = L.ready = () => {
    if (!up) { const o = {}; NATIVE.forEach(k => { const v = D.get(k); if (v) o[k] = v.replace(/^~/, ''); }); native(o); }
    // the few words that live in style sheets
    const css = { all: 'All', seeall: 'See all', playing: 'Playing', nowp: 'Now playing', recap: 'Recap' };
    const st = document.createElement('style');
    st.textContent = ':root{' + Object.keys(css).map(k => `--l-${k}:${JSON.stringify(D.get(css[k]) || css[k])}`).join(';') + '}' + (cur === 'ko' ? 'body{word-break:keep-all;overflow-wrap:anywhere}' : '');
    document.head.appendChild(st);
    if (document.body) walk(document.body);
  };
  // written into the page, so the dictionary is there before anything is drawn
  if (up) ready(); else document.write('<script src="' + base + 'lang-' + cur + '.js"><\/script><script>GTLang.ready()<\/script>');
})();
