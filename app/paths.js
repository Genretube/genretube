'use strict';
/* Paths: from a video to what came next, what's deeper, and what came before, for any subject.
   Port of the approved prototype. Nothing here is written for a subject or a genre:
   - the subject is the Wikipedia article the title names (searched, scored by how much of the title's rare wording it covers
     and how well its description fits the video's topic map and its genre's own words, measured from the catalog);
   - its neighbours are the article's links, its topic map and Wikidata's followed-by / follows / has-part;
   - Wikidata gives each neighbour a date, a country, a size (how many Wikipedias cover it) and whether it's a person;
   - the line picks itself: years when most neighbours are dated, places when they belong to countries, else basics → niche;
   - each step gets a catalog video if one is really about it, else the best checked YouTube video that names it.
   Works the same in the browser (server answers /api/*) and in the phone app (gt-native answers /api/*).
   Results are kept on this device (gt.paths.v1). Needs PD (gt-data.js) to build; reading needs nothing. */
window.GT_PATHS = (function () {
  const KEY = 'gt.paths.v1', KEEP = 14 * 864e5, MAXN = 80, VER = 3;   // 3: paths kept from before the step-quality fixes (23 Dec) are built again

  /* ---------- the store on this device ---------- */
  const rd = () => { try { const o = JSON.parse(localStorage.getItem(KEY) || 'null'); return o && o.ver === VER ? o : { ver: VER, p: {} }; } catch (e) { return { ver: VER, p: {} }; } };
  const wr = o => {
    const ks = Object.keys(o.p).sort((a, b) => o.p[b].at - o.p[a].at);
    ks.slice(MAXN).forEach(k => delete o.p[k]);
    for (let i = 0; i < 4; i++) {
      try { localStorage.setItem(KEY, JSON.stringify(o)); return; } catch (e) { const k2 = Object.keys(o.p).sort((a, b) => o.p[a].at - o.p[b].at); k2.slice(0, Math.ceil(k2.length / 3)).forEach(k => delete o.p[k]); }
    }
  };
  function get(vid) { const e = rd().p[vid]; return e && Date.now() - e.at < KEEP ? e : null; }
  function put(vid, p) { const o = rd(); o.p[vid] = Object.assign(p, { id: vid, at: Date.now() }); wr(o); return o.p[vid]; }
  function all() { const o = rd(), now = Date.now(); return Object.values(o.p).filter(e => now - e.at < KEEP && e.main); }
  function drop(vid) { const o = rd(); delete o.p[vid]; wr(o); }

  /* ---------- words ---------- */
  const fold = s => (s || '').normalize('NFKD').replace(/[^\x00-\x7f]/g, '');
  const unesc = s => (s || '').replace(/&amp;/g, '&').replace(/&#0?39;|&#x27;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>');
  const toks = s => (fold(unesc(s)).toLowerCase().replace(/’/g, "'").replace(/'s\b/g, '').match(/[a-z0-9]+/g) || []);
  const STOP = new Set(`a an the of and or to in on at for by with is are be it its this that what why how who does do did mean say about
pick both ultimate strategy your you my our their his her we they them me not no yes just really like gonna going get got
make made thing things people person very much many some any every all one two three first second also then than there here now
when where which while because would could should might will can can't don't it's that's i'm you're we're they're there's let's
okay yeah well right so but if as out up down over again only even still into onto from these those such each other another same
different new old good bad great big small long short little lot lots kind sort way ways time times year years know think want
everything nothing something anything changes change part episode intro introduction conclusion outro ending sponsor example examples`.split(/\s+/));
  // words any explainer's title may add to its subject's name
  const FILL = new Set('explained explanation explain explains overview basics basic lecture lesson lessons tutorial documentary simply visually minutes full video videos guide facts understanding understand learn everything need english chapter part intro introduction concept concepts definition definitions type types'.split(' '));
  // generic words come from the catalog (see cat()): common, and spread evenly over every genre's titles
  const isGen = w => cat().GEN.has(w);
  const MEDIA = /(referred to by the same term|disambiguation)|\b(series|episode|film|band|album|song|single|video game|television|tv|novel|character|record label|youtuber|youtube channel|franchise|girl group|boy group|idol group|musical group|singer|rapper|actor|actress)\b/i;
  const MEDIA_P = /\((?:[^)]*\b(film|miniseries|series|play|novel|album|song|band|opera|musical|game|tv|television|book|magazine|comics?|character|title|word|name|surname|given name|disambiguation)\b[^)]*)\)/i;
  const PAREN = /\(([^)]*)\)/, PAREN_OK = /\((\d+|\d+ (BC|AD|BCE|CE)|[^)]*\d{3,4}[^)]*)\)/;
  const SUF = ['ically', 'ality', 'ally', 'ities', 'ity', 'ists', 'ism', 'ist', 'ies', 'ied', 'ing', 'ed', 'ly', 'es', 's', 'al'];
  const words = s => ((fold(s) || '').toLowerCase().replace(/’/g, "'").match(/[a-z0-9']+/g) || []).map(w => w.endsWith("'s") ? w.slice(0, -2) : w);
  const stem = w => { for (const s of SUF) if (w.endsWith(s) && w.length - s.length >= 4) return w.slice(0, -s.length); return w; };
  const stems = (s, drop = true) => words(s).filter(w => !(drop && STOP.has(w))).map(stem);
  const key = t => (t || '').replace(/\s*\(.*?\)/g, '').trim();
  const ORD = { '1st': 'first', '2nd': 'second', '3rd': 'third', '4th': 'fourth', '5th': 'fifth' };
  function cleanQ(t) {
    if (/\s[|•·–—-]\s/.test(t)) t = t.split(/\s+[|•·]\s+|\s+[-–—]\s+(?=[^-–—]*$)/)[0];
    t = t.replace(/\s*[([][^)\]]*[)\]]/g, '');
    t = t.trim().replace(/^\s*(\d+[.):]\s*|chapter\s+\d+\s*[:.-]?\s*)/i, '');
    t = t.replace(/^(what|why|how|who|when|where)\s+(is|are|does|do|did|was|were)\s+(it\s+mean\s+to\s+be\s+)?/i, '');
    t = t.replace(/\b(work|works|really|actually|explained|explain)\b/gi, '');
    t = t.trim().replace(/^(a|an|the)\s+/i, '');
    return t.replace(/\s+/g, ' ').replace(/[?!.]+$/, '').trim();
  }
  const fmt = y => y < 0 ? `${-y} BC` : y < 1000 ? `AD ${y}` : String(y);

  /* ---------- the catalog, indexed once ---------- */
  // the catalog index. Built as a generator so the page can build it in slices (catReady) and never freeze;
  // cat() finishes it at once when something needs it right away
  let C = null, MK = null;
  function* mk() {
    const L = [], BY = new Map(), DF = new Map(), POST = new Map(), chw = new Set(), rows = (typeof PD !== 'undefined' && PD && PD.v) || [];
    for (let k = 0; k < rows.length; k++) {
      const r = rows[k], c = PD.ch[r[2]]; if (!c) continue;
      const v = { id: r[0], t: r[1], ch: c.n, cid: c.id, g: c.g, s: r[6] || c.s || '', views: r[4], dur: r[3], pub: r[5], tw: toks(r[1]) };
      const i = L.length; L.push(v); BY.set(v.id, v);
      for (const w of new Set(v.tw)) { DF.set(w, (DF.get(w) || 0) + 1); let p = POST.get(w); if (!p) POST.set(w, p = []); p.push(i); }
      toks(c.n).forEach(w => chw.add(w));
      if (k % 150 === 149) yield;
    }
    yield;
    const VOC = [...DF.keys()].sort();
    yield;
    // one pass for three tallies: genre word shares (which genres may lend each other videos), each genre's own words, and genre spread
    const W = new Map(), A = new Map(), G = new Map(), gn = new Map(), GR = new Map(); let tot = 0;
    for (let k = 0; k < L.length; k++) {
      const v = L[k];
      let m = W.get(v.g); if (!m) W.set(v.g, m = new Map());
      let mg = G.get(v.g); if (!mg) G.set(v.g, mg = new Map());
      gn.set(v.g, (gn.get(v.g) || 0) + 1);
      for (const w of new Set(v.tw)) {
        let mr = GR.get(w); if (!mr) GR.set(w, mr = new Map()); mr.set(v.g, (mr.get(v.g) || 0) + 1);
        if (STOP.has(w) || w.length <= 3) continue;
        m.set(w, (m.get(w) || 0) + 1);
        if (chw.has(w) || /^\d+$/.test(w)) continue;
        mg.set(w, (mg.get(w) || 0) + 1); A.set(w, (A.get(w) || 0) + 1); tot++;
      }
      if (k % 300 === 299) yield;
    }
    // which genres may lend each other videos: the ones whose title vocabularies overlap most (cosine of word shares)
    const V = new Map();
    W.forEach((m, g) => { let n = 0; m.forEach(k => n += k); const o = new Map(); m.forEach((k, w) => { if (k >= 3) o.set(w, k / n); }); V.set(g, o); });
    const norm = o => { let s = 0; o.forEach(x => s += x * x); return Math.sqrt(s) || 1; };
    const cos = (a, b) => { let s = 0; a.forEach((x, w) => { const y = b.get(w); if (y) s += x * y; }); return s / (norm(a) * norm(b)); };
    const ALLOW = new Map();
    const NV = new Map(); for (const [g, o] of V) NV.set(g, norm(o));
    for (const [g, a] of V) { const sim = []; for (const [h, b] of V) if (h !== g) { let x = 0; a.forEach((p, w) => { const y = b.get(w); if (y) x += p * y; }); sim.push([h, x / (NV.get(g) * NV.get(h))]); } const top = Math.max(0, ...sim.map(x => x[1])); ALLOW.set(g, new Set([g, ...sim.filter(x => x[1] >= .25 && x[1] >= .85 * top).map(x => x[0])])); yield; }
    // each genre's own words: what its titles say more than the rest do (channel names left out)
    const GW = new Map();
    for (const [g, m] of G) { let n = 0; m.forEach(k => n += k); const sc = []; m.forEach((k, w) => { if (k >= 5) sc.push([w, (k / n) / (A.get(w) / tot) * Math.log(k)]); }); GW.set(g, sc.sort((a, b) => b[1] - a[1]).slice(0, 14).map(x => x[0]).join(' ')); yield; }
    // generic words: in many titles (top 2% by count) and spread evenly over the genres (normalised entropy of per-genre rates)
    const dfs = [...DF.values()].sort((a, b) => a - b), q = x => dfs[Math.min(dfs.length - 1, Math.floor(dfs.length * x))] || 1, GEN = new Set(), q98 = q(.98);
    yield;
    let c = 0;
    for (const [w, m] of GR) {
      if (++c % 3000 === 0) yield;
      if (DF.get(w) < q98) continue;
      let t = 0, h = 0; const r = []; m.forEach((k, g) => { const x = k / gn.get(g); r.push(x); t += x; }); r.forEach(x => { const p = x / t; h -= p * Math.log(p); });
      if (gn.size > 1 && h / Math.log(gn.size) >= .74) GEN.add(w);
    }
    // each genre's ordinary title words (in 3 titles or more): "calculus" is science's, "tarot" isn't
    const GV = new Map([...V].map(([g, o]) => [g, new Set(o.keys())]));
    C = { L, BY, DF, POST, VOC, ALLOW, GW, GEN, GV, Q99: q(.99), N: L.length || 1 };
  }
  function cat() {
    if (C) return C;
    if (!MK) MK = mk();
    while (!MK.next().done) { /* finish now */ }
    return C;
  }
  // build the index a few milliseconds at a time, giving the page (and the playing video) the rest
  function catReady() {
    if (C) return Promise.resolve(C);
    if (!MK) MK = mk();
    return new Promise(res => {
      const step = () => {
        const t = performance.now();
        while (performance.now() - t < 12) { if (MK.next().done) return res(C); }
        setTimeout(step, 16);
      };
      step();
    });
  }
  const df = w => cat().DF.get(w) || 0;
  function forms(w) {   // Sumer -> sumerian(s): the name and its adjective forms
    const V = cat().VOC; let lo = 0, hi = V.length; while (lo < hi) { const m = (lo + hi) >> 1; if (V[m] < w) lo = m + 1; else hi = m; }
    const out = []; for (let i = lo; i < V.length && V[i].startsWith(w); i++) if (['s', 'es', 'n', 'ns', 'an', 'ans', 'ian', 'ians', 'ic', 'ics', 'ish', 'ese', 'ite', 'ites', 'ean', 'eans'].includes(V[i].slice(w.length))) out.push(V[i]);
    return out;
  }
  function phrase(ws) {   // catalog videos whose title has these words in a row
    const K = cat(); if (!ws.length) return [];
    const r = ws.reduce((a, w) => df(w) < df(a) ? w : a, ws[0]);
    return (K.POST.get(r) || []).map(i => K.L[i]).filter(v => { const t = v.tw; for (let i = 0; i + ws.length <= t.length; i++) { let ok = true; for (let j = 0; j < ws.length; j++) if (t[i + j] !== ws[j]) { ok = false; break; } if (ok) return true; } return false; });
  }

  const LEADW = new Set('the a an how why what when who where which of in on at to for and or from with by is was are were its his her my our your their this that these those'.split(' '));
  function biggerName(t, pw, person) {
    const w = unesc(t).match(/[A-Za-z0-9’']+/g) || [], lw = w.map(x => x.replace(/['’]s$/, '').toLowerCase()), n = pw.length;
    for (let i = 0; i + n <= lw.length; i++) {
      if (lw.slice(i, i + n).join(' ') !== pw.join(' ')) continue;
      if (i > 0 && /^[A-Z]/.test(w[i - 1]) && !LEADW.has(lw[i - 1]) && w[i - 1] !== w[i - 1].toUpperCase()) return true;
      const j = i + n;   // "Virgil Abloh" is someone else than Virgil
      if (person && j < w.length && !/(s|ed|ing)$/.test(lw[j]) && /^[A-Z]/.test(w[j]) && !LEADW.has(lw[j]) && w[j] !== w[j].toUpperCase() && !/^\d/.test(w[j]) && df(lw[j]) < 3) return true;
      return false;
    }
    return false;
  }
  function yearsOk(t, y, person) {
    if (y == null) return true;
    const ys = (t.match(/\b\d{2,4}\b/g) || []).map(Number).filter(x => x >= 10 && x <= 2100);
    if (!ys.length) return true;
    if (person) { const [lo, hi] = [Math.abs(y), Math.abs(y + 90)].sort((a, b) => a - b); return ys.some(x => x >= lo - 5 && x <= hi + 5); }
    return ys.some(x => Math.abs(Math.abs(y) - x) <= 50);
  }
  const untag = s => (s || '').replace(/#[^\s#]+/g, ' ');
  // a video in another language: another script ("Battle of Morbihan" in Russian), or more Spanish, French, German... joining
  // words than English ones ("Lo que significa el descubrimiento de Próxima b")
  const NONLAT = /[\u0370-\u03ff\u0400-\u052f\u0590-\u06ff\u0900-\u0dff\u0e00-\u0e7f\u3040-\u30ff\u3400-\u9fff\uac00-\ud7af]/;
  const FW = new Set('que el los las del una por para con como sobre pero mas des les une est pour avec dans sur und der das ein eine mit fur ist nicht och att het een niet il della degli gli sono nao uma com'.split(' '));
  const EW = new Set('the of and to in is how why what with for on this that you your from when'.split(' '));
  // bait, in a video the slop check hasn't seen: "...Just Revealed What ASML Feared Most!", "...Finally Have The ANSWER!"
  const BAIT = /\b(just (revealed|did|dropped|changed|announced|exposed|admitted|killed|destroyed)|you won'?t believe|shock(ing|ed)|insane|feared most|changes everything|is (over|finished)|the truth about|gone wrong|(they|everyone|nobody) said (he|she|it|we|you|they)? ?(can'?t|couldn'?t|would never)|nobody (could|can) (build|do|make))\b/i;
  const bait = t => { const caps = (t || '').match(/\b[A-Z]{4,}\b/g) || [], loud = caps.filter(w => !acronym(w) || w.length > 5); return BAIT.test(t || '') || BAIT2.test(t || '') || loud.length >= 2 || (loud.length >= 1 && /!/.test(t)); };
  // "Trump is 'Purposely' Crashing the Stock Market": a motive pinned on someone, in the title
  const BAIT2 = /['‘"“]?\b(purposely|deliberately|intentionally)\b['’"”]?\s+\w+ing\b|\b(will|does|can) do this to your (body|brain)\b|\b(multibagger|get rich|passive income|earn more|make money)\b/i;
  // exam and coaching material: MCQ banks, civil-service prep, test cram ("Circulatory System MCQS", "Adhitam IAS",
  // "Series 7 Exam Breakdown", "CFA Level 1"): a different job than watching to learn more
  // a channel only by clear exam words ("sir", "classes" and "guidance" also hit good channels); on the phone the engine's
  // coaching rule (gt-judge.js, the one that keeps coaching out of the genres) judges the rest
  const EXAMC = /\b(ias|upsc|ssc|neet|jee|mbbs|cfa|mcqs?|competitive exams?|coaching|tuition|wallah)\b/i;
  const EXAMT = /\b(mcqs?|upsc|neet|jee|ias|mbbs|ncert|cbse|icse|acca|cpa|cfa level|series 7|class \d+|one shot|live class|free class|masterclass|webinar|for exams?|board exams?|exam (prep|questions|breakdown|tips))\b/i;
  // and what isn't a video on the subject at all: memes, compilations, countryballs, a musical's cast ("Alexander Hamilton")
  const JUNKT = /\b(countryballs?|polandball|memes?|compilation|asmr|prank|broadway|cast performs|official (music |lyric )?video|lyric video)\b|\.(mov|mp4|avi|wmv|mkv)\b/i;
  const junk = x => EXAMC.test(fold(x.ch || '')) || EXAMT.test(fold(x.t || '')) || JUNKT.test(fold(x.t || '')) || bait(x.t) || !!(window.GT_COACH && window.GT_COACH.video(x.t, x.ch));
  const foreign = t => { if (NONLAT.test(t || '')) return true; const w = fold(t).toLowerCase().match(/[a-z]+/g) || [], f = w.filter(x => FW.has(x)).length; return f >= 2 && f > w.filter(x => EW.has(x)).length; };
  const acronym = t => { const k = key(t || ''); return /^[A-Z][A-Z0-9&]{1,5}$/.test(k) ? k : null; };
  const hasAcr = (s, a) => (' ' + s.replace(/[^A-Za-z0-9&]+/g, ' ') + ' ').includes(' ' + a + ' ');
  function vidsFor(title, year) {
    if (MEDIA_P.test(title)) return [];
    if (PAREN.test(title) && !PAREN_OK.test(title)) return [];
    const w = toks(key(title)); if (!w.length) return [];
    let hits = phrase(w);
    if (w.length === 1 && w[0].length >= 4 && /^[A-Z]/.test(title)) { const ids = new Set(hits.map(v => v.id)); forms(w[0]).forEach(f => phrase([f]).forEach(v => { if (!ids.has(v.id)) { ids.add(v.id); hits.push(v); } })); }
    if (w.length === 1 && (STOP.has(w[0]) || isGen(w[0]) || cat().DF.get(w[0]) >= cat().Q99 || w[0].length < 4 || hits.length > 60)) return [];
    const m = /\((\d{3,4})\)/.exec(title); if (m) year = +m[1];
    const acr = acronym(title);
    return hits.filter(v => {
      // named in the title itself, not in a hashtag ("#Huawei FusionSolar" is a solar gadget); an acronym written as one
      // ("SEMI" the industry body is not "Semi Circles")
      const ut = untag(v.t), uw = toks(ut);
      if (!w.every(x => uw.includes(x) || forms(x).some(f => uw.includes(f))) || (acr && !hasAcr(ut, acr))) return false;
      const cw = v.tw.filter(x => !STOP.has(x) && x.length > 1 && !/\d/.test(x) && !['bce', 'ce', 'bc', 'ad'].includes(x));
      if (w.length / Math.max(1, cw.length) < (w.length === 1 ? .15 : .12)) return false;
      return !biggerName(v.t, w) && yearsOk(v.t, year);
    });
  }

  /* ---------- the network, gently: one request at a time per host, retried when busy ---------- */
  const lanes = {};
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  function lane(name, gap) {
    const l = lanes[name] || (lanes[name] = { p: Promise.resolve(), gap });
    return fn => { const run = l.p.then(async () => { try { return await fn(); } finally { await sleep(l.gap); } }); l.p = run.catch(() => {}); return run; };
  }
  const MEM = new Map();
  // o: tries (retries when busy, 3), headers, keep (false: a big answer that isn't kept in memory)
  async function fetchJ(u, ln, gap, text, o) {
    o = o || {};
    if (MEM.has(u)) return MEM.get(u);
    const q = lane(ln, gap), tries = o.tries == null ? 3 : o.tries;
    const r = await q(async () => {
      for (let i = 0; ; i++) {
        let res;
        try { res = await fetch(u, { headers: o.headers || (ln === 'wd' ? { Accept: 'application/sparql-results+json' } : {}) }); } catch (e) { if (i >= tries) throw e; await sleep(4000 * (i + 1)); continue; }
        if (res.ok) return text ? res.text() : res.json();
        if (![429, 502, 503, 504].includes(res.status) || i >= tries) throw new Error('HTTP ' + res.status);
        await sleep(8000 * (i + 1));
      }
    });
    if (o.keep === false) return r;
    if (MEM.size > 400) MEM.clear();
    MEM.set(u, r); return r;
  }
  const WP = 'https://en.wikipedia.org';
  const wsearch = q => fetchJ('/api/wiki/search?q=' + encodeURIComponent(q), 'wp', 350).then(x => Array.isArray(x) ? x : []).catch(() => []);
  // through the app itself (the phone's HTTP bridge, the computer's server), which names the app: Wikidata asks for that,
  // and in an outage it turns away what doesn't (a browser)
  const sparql = q => fetchJ('/api/sparql?q=' + encodeURIComponent(q), 'wd', 600, false, { tries: 1 }).then(d => d.results.bindings);
  // Wikidata's query service is often busy, sometimes down (on 22-23 Dec 2026 it let one query a minute through, for
  // everyone). When it refuses, the facts come from Wikidata's ordinary API for half an hour: other servers, whole items
  // (so heavier), the same facts
  const WDA = 'https://www.wikidata.org/w/api.php?', QSK = 'gt.wdqs.down';
  const wdapi = p => fetchJ(WDA + new URLSearchParams(Object.assign({ format: 'json', origin: '*' }, p)), 'wda', 300, false, { tries: 2, keep: false, headers: { 'Api-User-Agent': 'genretube (https://github.com/Genretube/genretube)' } });
  const qsOk = () => { try { return Date.now() - (+localStorage.getItem(QSK) || 0) > 30 * 6e4; } catch (e) { return true; } };
  const qsDown = () => { try { localStorage.setItem(QSK, String(Date.now())); } catch (e) { } };
  const api = p => fetchJ(WP + '/w/api.php?' + new URLSearchParams(Object.assign({ format: 'json', formatversion: 2, origin: '*' }, p)), 'wp', 700);
  const ytSearch = q => fetchJ('/api/search?q=' + encodeURIComponent(q), 'yt', 300).catch(() => ({ videos: [] }));
  const vtopics = vid => fetchJ('/api/topics/' + vid, 'tp', 0).catch(() => ({ topics: [] }));

  // the article's own text: not its fact box ("Latin" and "Anatomical terminology" in every organ's, "ChEMBL" in every
  // chemical's), picture captions, "for other uses" notes. A series box stays: it lists what belongs together
  const BOX = /\bclass="[^"]*\b(infobox|thumb|hatnote|side-box|navbox|metadata|ambox|gallery|reflist|mw-references-wrap)\b/;
  function prose(h) {
    const re = /<(table|div|figure|aside)\b([^>]*)>/g; let out = '', i = 0, m;
    while ((m = re.exec(h))) {
      if (m[1] !== 'figure' && !BOX.test(m[2]) && !/role="note"/.test(m[2])) continue;
      const tg = new RegExp('<' + m[1] + '\\b|</' + m[1] + '>', 'g'); tg.lastIndex = re.lastIndex;
      let depth = 1, k; while (depth && (k = tg.exec(h))) depth += k[0][1] === '/' ? -1 : 1;
      const end = depth ? h.length : tg.lastIndex;
      out += h.slice(i, m.index); i = end; re.lastIndex = end;
    }
    return out + h.slice(i);
  }
  async function links(title) {
    let body = await fetchJ(WP + '/api/rest_v1/page/html/' + encodeURIComponent(title.replace(/ /g, '_')), 'wp', 350, true);
    body = prose(body.split(/<h2[^>]*>\s*(?:See also|References|Notes|Further reading|External links|Bibliography|Sources)/)[0]);
    const leadEnd = body.indexOf('<section data-mw-section-id="1"');
    const out = [], seen = new Set();
    for (const m of body.matchAll(/<a rel="mw:WikiLink" href="\.\/([^"#?]+)"[^>]*>(.*?)<\/a>/g)) {
      let t; try { t = decodeURIComponent(m[1]).replace(/_/g, ' '); } catch (e) { continue; }
      const a = m[2].replace(/<[^>]+>/g, '').trim();
      if (t.includes(':') || seen.has(t) || t === title) continue;
      if (!/^[A-Z]/.test(a) && toks(key(t)).length === 1) continue;
      seen.add(t); out.push([t, leadEnd < 0 || m.index < leadEnd]);
    }
    return out;
  }
  const yr = (r, k) => { if (!r[k]) return null; const m = /^(-?)(\d+)-/.exec(r[k].value); if (!m) return null; return m[1] ? -(+m[2] + 1) : +m[2]; };   // xsd counts a year 0: -0043 is 44 BC
  const FC = new Map();   // facts already asked for, per title: Wikidata is slow and rate-limited
  async function facts(titles) {
    const need = [...new Set(titles)].filter(t => !FC.has(t));
    if (need.length) { const got = await facts1(need); if (FC.size > 4000) FC.clear(); need.forEach(t => FC.set(t, got[t] || null)); }
    const o = {}; titles.forEach(t => { const f = FC.get(t); if (f) o[t] = f; }); return o;
  }
  async function facts1(titles) {
    if (qsOk()) try { return await factsQS(titles); } catch (e) { qsDown(); }
    return factsAPI(titles);
  }
  // a claim's values as the query service's wdt: gives them: the preferred ones, else the normal ones
  const cv = (c, p) => { const a = (c[p] || []).filter(s => s.rank !== 'deprecated' && s.mainsnak && s.mainsnak.datavalue), pr = a.filter(s => s.rank === 'preferred'); return (pr.length ? pr : a).map(s => s.mainsnak.datavalue.value); };
  const jyr = v => { const m = /^([+-])(\d+)-/.exec((v && v.time) || ''); return m ? (m[1] === '-' ? -m[2] : +m[2]) : null; };   // the API writes 44 BC as -0044
  const minYr = (c, ps) => { const ys = ps.flatMap(p => cv(c, p).map(jyr)).filter(y => y != null); return ys.length ? Math.min(...ys) : null; };
  const GRP = new Set(['Q41710', 'Q231002', 'Q33829', 'Q2472587']), LBL = new Map();   // ethnic group, nationality, human population, people
  async function factsAPI(titles) {
    const out = {}, cn = {};
    for (let i = 0; i < titles.length; i += 25) {
      const d = await wdapi({ action: 'wbgetentities', sites: 'enwiki', titles: titles.slice(i, i + 25).join('|'), props: 'claims|sitelinks' });
      for (const e of Object.values(d.entities || {})) {
        const t = e.sitelinks && e.sitelinks.enwiki && e.sitelinks.enwiki.title; if (!t || !e.claims) continue;
        const c = e.claims, tm = minYr(c, ['P585', 'P580', 'P571', 'P1319', 'P577']), ev = minYr(c, ['P585', 'P580', 'P577']), bo = minYr(c, ['P569']), wk = minYr(c, ['P2031']);
        const sport = cv(c, 'P641').length > 0, k = cv(c, 'P495').concat(cv(c, 'P17'))[0];
        out[t] = { links: Object.keys(e.sitelinks).length, year: tm != null ? tm : bo, person: tm == null && bo != null,
          concept: cv(c, 'P279').length > 0 || cv(c, 'P31').some(v => GRP.has(v.id)), place: cv(c, 'P625').length > 0 && ev == null,
          country: null, athlete: sport && bo != null, work: wk != null ? wk : bo != null ? bo + (sport ? 25 : 40) : null };
        if (k && k.id) cn[t] = k.id;
      }
    }
    const ids = [...new Set(Object.values(cn))].filter(id => !LBL.has(id));
    for (let i = 0; i < ids.length; i += 50) {
      const d = await wdapi({ action: 'wbgetentities', ids: ids.slice(i, i + 50).join('|'), props: 'labels', languages: 'en' }).catch(() => ({}));
      for (const [id, e] of Object.entries(d.entities || {})) LBL.set(id, e.labels && e.labels.en ? e.labels.en.value : null);
    }
    for (const t in cn) out[t].country = LBL.get(cn[t]) || null;
    return out;
  }
  async function factsQS(titles) {
    const vals = titles.map(t => '"' + t.replace(/\\/g, '').replace(/"/g, '\\"') + '"@en').join(' ');
    const rows = await sparql(`SELECT ?t ?links (MIN(?tm) AS ?time) (MIN(?bo) AS ?born) (SAMPLE(?sc) AS ?sub) (SAMPLE(?co) AS ?place) (SAMPLE(?cl) AS ?country) (SAMPLE(?spt) AS ?sport) (SAMPLE(?evt) AS ?event) (MIN(?wk) AS ?work) (SAMPLE(?gp) AS ?grp) WHERE {
      VALUES ?t { ${vals} }
      ?a schema:about ?it; schema:isPartOf <https://en.wikipedia.org/>; schema:name ?t.
      ?it wikibase:sitelinks ?links.
      OPTIONAL { ?it wdt:P585|wdt:P580|wdt:P571|wdt:P1319|wdt:P577 ?tm }
      OPTIONAL { ?it wdt:P585|wdt:P580|wdt:P577 ?evt }
      OPTIONAL { ?it wdt:P569 ?bo }
      OPTIONAL { ?it wdt:P2031 ?wk }
      OPTIONAL { ?it wdt:P641 ?spt }
      OPTIONAL { ?it wdt:P279 ?sc }
      OPTIONAL { ?it wdt:P625 ?co }
      OPTIONAL { ?it wdt:P31 ?gp. FILTER(?gp IN (wd:Q41710, wd:Q231002, wd:Q33829, wd:Q2472587)) }
      OPTIONAL { ?it wdt:P495|wdt:P17 ?cn. ?cn rdfs:label ?cl. FILTER(lang(?cl) = 'en') }
    } GROUP BY ?t ?links`);
    const out = {};
    rows.forEach(r => {
      const tm = yr(r, 'time'), bo = yr(r, 'born'), wk = yr(r, 'work');
      out[r.t.value] = { links: +r.links.value, year: tm != null ? tm : bo, person: tm == null && bo != null, concept: !!r.sub || !!r.grp, place: !!r.place && !r.event,
        country: r.country ? r.country.value : null, athlete: !!r.sport && bo != null,
        work: wk != null ? wk : bo != null ? bo + (r.sport ? 25 : 40) : null };   // when their work began: Wikidata's own date, else a guess from birth
    });
    return out;
  }
  async function rel(title) {
    if (qsOk()) try { return await relQS(title); } catch (e) { qsDown(); }
    return relAPI(title).catch(() => ({}));
  }
  async function relQS(title) {
    const rows = await sparql(`SELECT ?p ?n WHERE {
      ?a schema:about ?it; schema:isPartOf <https://en.wikipedia.org/>; schema:name "${title.replace(/"/g, '\\"')}"@en.
      VALUES ?p { wdt:P155 wdt:P156 wdt:P361 wdt:P527 }
      ?it ?p ?o. ?b schema:about ?o; schema:isPartOf <https://en.wikipedia.org/>; schema:name ?n. }`);
    const out = {}; rows.forEach(r => { const p = r.p.value.split('/').pop(); (out[p] = out[p] || []).push(r.n.value); }); return out;
  }
  async function relAPI(title) {   // followed by, follows, part of, has parts: their English Wikipedia titles
    const d = await wdapi({ action: 'wbgetentities', sites: 'enwiki', titles: title, props: 'claims' });
    const e = Object.values(d.entities || {}).find(x => x.claims); if (!e) return {};
    const ps = ['P155', 'P156', 'P361', 'P527'], ids = {};
    ps.forEach(p => { ids[p] = cv(e.claims, p).map(v => v.id).filter(Boolean); });
    const all = [...new Set(ps.flatMap(p => ids[p]))].slice(0, 50); if (!all.length) return {};
    const n = await wdapi({ action: 'wbgetentities', ids: all.join('|'), props: 'sitelinks', sitefilter: 'enwiki' });
    const name = id => { const x = (n.entities || {})[id]; return x && x.sitelinks && x.sitelinks.enwiki ? x.sitelinks.enwiki.title : null; };
    const out = {}; ps.forEach(p => { const l = ids[p].map(name).filter(Boolean); if (l.length) out[p] = l; }); return out;
  }
  // which of these pages link back to the subject (or a redirect to it): a person merely named in its article isn't on its path unless they name it too
  async function backlinks(main, titles) {
    const d = await api({ action: 'query', titles: main, prop: 'redirects', rdlimit: 'max', rdnamespace: 0 });
    const tg = [main, ...((d.query.pages[0] || {}).redirects || []).map(r => r.title)].slice(0, 50), out = new Set();
    for (let i = 0; i < titles.length; i += 20) {
      const q = { action: 'query', titles: titles.slice(i, i + 20).join('|'), prop: 'links', pltitles: tg.join('|'), pllimit: 'max', redirects: 1 };
      for (let k = 0; k < 10; k++) {
        const r = await api(q), nm = {};
        (r.query.redirects || []).concat(r.query.normalized || []).forEach(x => nm[x.to] = x.from);
        (r.query.pages || []).forEach(p => { if (p.links) out.add(nm[p.title] || p.title); });
        if (!r.continue) break; Object.assign(q, r.continue);
      }
    }
    return out;
  }

  /* ---------- the subject ---------- */
  // only articles, prepositions and joining words: "Moore's second law" adds a word to "Moore's Law", "Battle of the Nile" doesn't
  const FUNC = new Set('a an the of and or to in on at for by with from de la le du von van der den'.split(' '));
  async function titleTopic(v, tl, flags) {
    const K = cat(), tw = new Set(words(v.t).map(stem));
    const ctx = new Set(stems((tl || []).join(' ') + ' ' + (K.GW.get(v.g) || '') + ' ' + (v.s || '')));
    const cands = new Map();
    // when the video names enough topics, a subject from the title has to be about what's said:
    // "Craziest" (a song) from "The Craziest Scandal in Math" shares nothing with Cantor, real numbers, set theory.
    // Only uncommon words count: "Alien (franchise)" shared just "science" with a video about chip machines
    const rarew = s => words(s).filter(w => w.length > 3 && !STOP.has(w) && df(w) <= 40 && !isGen(w));
    const said = (flags && flags.said) || [], sctx = new Set(rarew(said.map(x => x.t + ' ' + x.d).join(' ')).map(stem));
    const fitsSaid = (t, d) => said.length < 3 || said.some(x => x.t === t) || rarew(t + ' ' + d).some(w => sctx.has(stem(w)));
    const look = async q => {
      for (const h of await wsearch(q)) {
        const hs = words(key(h.title)).filter(w => !FUNC.has(w)).map(stem).filter(Boolean);
        const d = (h.desc || '') + ' ' + (h.excerpt || '').slice(0, 200);
        if (!hs.length || hs.filter(x => tw.has(x)).length / hs.length < .99) continue;
        if (MEDIA.test(h.desc || '') && !['music', 'essays', 'games'].includes(v.g)) continue;
        if (MEDIA_P.test(h.title)) continue;   // "Francine (given name)" from Leaders with Francine Lacqua
        if (/disambiguation|may refer/i.test(d)) continue;
        if (!fitsSaid(h.title, d)) continue;
        const kw = toks(key(h.title)).filter(x => !STOP.has(x));
        if (!kw.length || Math.min(...kw.map(df)) > 40) continue;   // "New Thought" from "...than we thought": no rare word, no subject
        const rare = [...new Set(kw)].reduce((s, x) => s - Math.log((df(x) + 1) / K.N), 0);   // how much of the title's rare wording it covers, each word once
        const fit = new Set(stems(d).filter(x => ctx.has(x))).size;
        cands.set(h.title, rare + 4 * fit);
      }
    };
    await look(cleanQ(v.t));
    const w = [...new Set(toks(v.t))].filter(x => !STOP.has(x) && !isGen(x) && x.length > 2 && !/^\d+$/.test(x)).sort((a, b) => df(a) - df(b));
    const hy = (fold(v.t).match(/[A-Za-z0-9]+(?:-[A-Za-z0-9]+)+/g) || []).filter(x => !/^[\d-]+$/.test(x));   // "Yu-Gi-Oh": one name, not three short words
    for (const q of [...hy.slice(0, 2), ...(w.length > 1 ? [w.slice(0, 2).join(' ')] : []), ...w.slice(0, 3)]) await look(q);
    return cands.size ? [...cands].sort((a, b) => b[1] - a[1])[0][0] : null;
  }
  // the channel's own name: a university's channel says "University of Chicago" all through an alumni talk
  const chanOwn = (ch, t) => { const cw = toks(ch), kw = toks(key(t)).filter(w => !STOP.has(w)); if (!kw.length || !cw.length) return false;
    const r = kw.reduce((a, x) => df(x) < df(a) ? x : a, kw[0]); return cw.some(c => c === r || (r.length >= 4 && c.includes(r))); };
  async function mainTopic(v, tl, tmain, flags) {
    const tw = new Set(stems(v.t)); let best = null;
    const said = flags.said || [], sn = new Map(said.map(x => [x.t, x.n]));
    const nOf = t => { const a = (flags.all || []).find(x => x.t === t); return a ? a.n || 0 : 0; };
    const head = t => (flags.all || []).some(x => x.t === t && x.src === 'chapter');
    (tl || []).forEach((t, i) => {
      // a title word the video never talks about ("Scandal") isn't its subject; one it keeps saying is ("Juice", 15 times)
      if (said.length >= 3 && !sn.has(t) && nOf(t) < 2) return;
      const hs = stems(key(t)).filter(Boolean); if (!hs.length) return;
      // only uncommon words count: "Micron Technology" shares just "Technology" with "...Alien Technology"
      const hw = words(key(t)).filter(w => !STOP.has(w)), n = hw.filter(w => tw.has(stem(w)) && df(w) <= 40).length, cover = n / Math.max(1, hw.length);
      // half a name in the title is the subject only when the video keeps saying it: "Silver nitrate", said once in
      // "Silver nanoprisms grown into structural colors", is not
      if (cover >= .5 && cover < 1 && nOf(t) < 3 && !head(t)) return;
      if (cover >= .5) { const sc = cover * 2 + n * .5 - i * .05; if (!best || sc > best[0]) best = [sc, t]; }
    });
    // a subject has to be specific and this video's. One word: a name (Netflix, Radiohead, Xiaomi), or a kind of thing the
    // title names and the video keeps talking about ("Heart", said 20 times in a dissection). Not a kind of thing said in
    // passing ("Debate", "Cup", "Border" are anything), nor one the title doesn't name ("Bone" in a video about juice).
    // A qualifier has to fit the video ("Spinning (textiles)" is not a coffee table)
    const one = t => !acronym(t) && toks(key(t)).filter(x => !STOP.has(x)).length === 1;
    const fits = t => { const q = PAREN.exec(t); return !q || PAREN_OK.test(t) || stems(q[1]).some(x => flags.ctx.has(x)); };
    const ones = tl.filter(one), FT = ones.length ? await facts(ones).catch(() => { flags.fail = true; return {}; }) : {};
    const named = t => !!FT[t] && !FT[t].concept;
    const ok = (t, inTitle) => !!t && fits(t) && (!one(t) || (tl.includes(t) && (named(t) ? inTitle || nOf(t) >= 10 : inTitle && nOf(t) >= 10)));
    let tt = await titleTopic(v, tl, flags);
    if (tt && (!ok(tt, true) || biggerName(v.t, toks(key(tt)), true))) tt = null;   // nor a piece of a longer name: "Francine" of Francine Lacqua
    // a heading the title names more of wins over one word of it: "Citizens United v. FEC" over "Hawaii", "Constitutional
    // crisis" over "Constitution"
    const th = tmain && (flags.all || []).some(x => x.t === tmain && x.src !== 'said') && ok(tmain, true) && new Set(stems(key(tmain)).filter(x => tw.has(x))).size >= 2;
    if (th && (!tt || one(tt))) return tmain;
    if (tt) return tt;
    if (best && ok(best[1], true)) return best[1];
    // nothing in the title names it: the topic the video talks about most, when it clearly talks about some
    // the video's own headings count most, then how often it says it: "ASML" (a chapter, said 30 times) over "Silicon".
    // Not the channel's own name: a university's channel says it all through an alumni talk
    if (said.length >= 3) {
      const inT = t => { const hw = words(key(t)).filter(w => !STOP.has(w)); return !!hw.length && hw.every(w => tw.has(stem(w))); };
      const sc = x => (x.n || 0) + (x.src !== 'said' ? 3 : 0), top = (flags.all || said).filter(x => !chanOwn(v.ch, x.t) && ok(x.t, inT(x.t))).sort((a, b) => sc(b) - sc(a))[0];
      if (top && (top.n || 0) >= 3) return top.t;
    }
    return null;   // a guess makes a bad path: better none
  }

  /* ---------- choosing videos ---------- */
  // a name nothing else goes by (TSMC, Synopsys, Moore's law): a video on it may be filed under any genre (TSMC's are
  // Computing, a Veritasium video Science). It still has to name something of this subject ("The Philips Baristina" is a
  // coffee machine). Not a person, and not one word for a kind of thing
  function rareName(t, f) {
    const k = key(t), kw = toks(k).filter(w => !STOP.has(w));
    return !!kw.length && !(f && f.person) && kw.every(w => df(w) <= 15) && (!!acronym(t) || (/^[A-Z0-9]/.test(k) && !(f && f.concept) && !kindOf(t)));
  }
  function pick(list, v, n, niche, topic, any) {
    const ok = any ? { has: () => true } : cat().ALLOW.get(v.g) || new Set([v.g]);
    const tw = toks(key(topic)).length || 1;
    const cov = x => tw / Math.max(1, x.tw.filter(w => !STOP.has(w)).length);
    const l = list.filter(x => x.id !== v.id && ok.has(x.g)).sort((a, b) => ((cov(a) < .3) - (cov(b) < .3)) || ((a.g !== v.g) - (b.g !== v.g)) || (niche ? a.views - b.views : b.views - a.views));
    const out = [], chs = new Set();
    for (const x of l) { if (chs.has(x.cid)) continue; chs.add(x.cid); out.push(x); if (out.length >= n) break; }
    return out;
  }
  // a name written in lower case after its first word is a kind of thing, not a name: "Event horizon", "Bond valuation"
  const kindOf = t => { const w = key(t).split(/[\s-]+/).slice(1).filter(x => !FUNC.has(x.toLowerCase())); return w.length > 0 && w.some(x => /^[a-z]{2,}/.test(x)); };
  const slim = (x, src) => ({ id: x.id, t: x.t, ch: x.ch, cid: x.cid, views: x.views || 0, dur: x.dur || 0, src: src || x.src || 'catalog' });
  async function yt(topic, v, year, person, seen, floor, X, rn, loose, amb) {
    if (MEDIA_P.test(topic)) return null;
    if (PAREN.test(topic) && !PAREN_OK.test(topic)) return null;
    const kw = toks(key(topic)).filter(x => !STOP.has(x)); if (!kw.length) return null;
    const rare = kw.reduce((a, x) => df(x) < df(a) ? x : a, kw[0]), need = kw.length <= 2 ? kw.length : Math.ceil(kw.length / 2);   // "UN number" is not any video naming the UN
    const d = await ytSearch(key(topic));
    const ok = cat().ALLOW.get(v.g) || new Set([v.g]), K = cat();
    const bare = topic.replace(/\([^)]*\)/g, '');
    const caps = bare.split(/\s+/).filter(w => /^[A-Z]/.test(w)).map(w => toks(w)[0]).filter(w => w && !STOP.has(w));
    const sex = z => /\b(women|ladies|girls)\b/i.test(z) ? 'w' : /\bmen'?s?\b/i.test(z) ? 'm' : '';
    const acr = acronym(topic);
    let best = null;
    for (const x of (d.videos || []).slice(0, 12)) {
      if (!x || !x.id || seen.has(x.id) || x.id === v.id || x.flag) continue;
      if (+(x.dur || 0) < 300 || foreign(x.t)) continue;
      const ck = x.check && typeof x.check === 'object' ? x.check : null;
      if (ck && ck.verdict && ck.verdict !== 'passed') continue;
      if (x.g && !ok.has(x.g) && !rn) continue;
      if (/wiki/i.test(x.ch || '') || /wikipedia|audio article|\b(remix|lyrics|trailer|reaction|shorts?)\b/i.test(x.t)) continue;
      if (junk(x)) continue;
      if (amb && !X.sense(x.t, x.ch, topic)) continue;   // a kind of thing, in its own sense: not "...EVENT HORIZON (Cosmic Horror)"
      if (!amb && !rn && x.g !== v.g && !X.sense(x.t, x.ch, topic, true)) continue;   // a name of plain words, from a video filed elsewhere
      // an artist's track named like the step: "PRO8L3M - World Wide Web" on the artist's own channel
      if (!amb) { const pr = x.t.split(/\s+[-–—]\s+/), cw = toks(x.ch); if (pr.length === 2 && toks(pr[0]).length && toks(pr[0]).every(w => cw.includes(w)) && toks(pr[1]).filter(w => !STOP.has(w)).join(' ') === kw.join(' ')) continue; }
      if (acr && !hasAcr(untag(x.t), acr)) continue;
      const tw = toks(untag(x.t)).map(w => ORD[w] || w), tws = tw.filter(w => !STOP.has(w));
      const has = k => tw.some(w => w === k || forms(k).includes(w));
      if (!has(rare) || kw.filter(has).length < need) continue;
      if (amb && !kw.filter(k => !FILL.has(k)).every(has)) continue;   // a kind of thing: all of it ("Phased-array optics", not "Phased Array")
      if (kw.some(k => /^\d+$/.test(k) && !tw.includes(k))) continue;   // "Group 11 element" is not "Group 1 & Group 2"
      if (biggerName(x.t, toks(key(topic)), person)) continue;
      if ((bare.match(/\b\d{4}\b/g) || []).some(y => !x.t.includes(y))) continue;   // "1975 French Open" is not an all-winners list
      if (kw.length > 2 && !caps.every(has)) continue;   // every proper name of a long topic is in the title
      if (kw.length === 2 && !/[A-Z]/.test(topic.slice(1)) && !tws.some((w, i) => i + 1 < tws.length && (w === kw[0] || forms(kw[0]).includes(w)) && (tws[i + 1] === kw[1] || forms(kw[1]).includes(tws[i + 1])))) continue;   // "black hole": the phrase (names exempt)
      if (sex(topic) && sex(x.t) && sex(topic) !== sex(x.t)) continue;
      const own = tw.filter(w => !kw.includes(w));
      const also = own.some(w => X.more.has(w));
      if ((person || loose) && !also && !own.some(w => X.ctx.has(w))) continue;   // a player's video is about his sport
      if (ck && x.g !== v.g && !also && !tw.some(w => X.core.has(w))) continue;   // outside its genre it names the subject itself
      if (!ck && !also && !tw.some(w => (person ? X.ctx : X.core).has(w))) continue;
      if (!ck && bait(x.t)) continue;   // unchecked: its genre is a guess, so it names the subject
      if (year != null && !yearsOk(x.t, year, person)) continue;
      if (/\(\d+( BC| AD)?\)/.test(topic) && !/\b\d{2,4}\b/.test(x.t) && !own.some(w => X.ctx.has(w))) continue;   // "Battle of the Nile (47 BC)" is not Nelson's
      const item = slim({ id: x.id, t: x.t, ch: x.ch, cid: x.cid, views: +(x.views || 0), dur: +(x.dur || 0) }, K.BY.has(x.id) ? 'catalog' : 'youtube');
      if (ck) return item;
      if (item.views >= floor && !best) best = item;
    }
    return best;
  }

  /* ---------- a path ---------- */
  async function compute(vid, v0, onStep) {
    const K = await catReady(), step = s => { try { onStep && onStep(s); } catch (e) {} };
    const base = K.BY.get(vid);
    const v = base || (v0 && { id: vid, t: v0.t, ch: v0.ch, cid: v0.cid, g: v0.g, s: v0.s || '', views: v0.views || 0, dur: v0.dur || 0 });
    if (!v || !v.t) return { main: null };
    step('subject');
    const tp = await vtopics(vid);
    const bad = /\b(song|single|album|band|singer|rapper|actor|actress|musician|film|television|tv series|novel|nuclear weapon)\b/i;
    const tl = (tp.topics || []).filter(t => t && t.t && (['music', 'essays'].includes(v.g) || !bad.test(t.desc || ''))).map(t => t.t);
    // what the video talks about: topics said in it, how often, and their descriptions
    const flags = { said: (tp.topics || []).filter(t => t && t.src === 'said' && tl.includes(t.t)).map(t => ({ t: t.t, n: t.n || 1, d: t.desc || '' })),
      all: (tp.topics || []).filter(t => t && tl.includes(t.t)).map(t => ({ t: t.t, n: t.n || 0, src: t.src })) };
    // with nothing known of what it says (no captions yet), the title alone makes bad paths: none, and asked again next time
    if (!tl.length) return { main: null, retry: true };
    flags.ctx = new Set(stems(v.t + ' ' + tl.join(' ') + ' ' + (K.GW.get(v.g) || '') + ' ' + (v.s || '')));
    const m = await mainTopic(v, tl, tp.main, flags);
    if (flags.fail) return { main: null, retry: true };   // Wikidata busy or down: no answer isn't "no path", ask again later
    if (!m) return { main: null };
    step('neighbours');
    const L = (await links(m).catch(() => { flags.fail = true; return []; })).slice(0, 300);
    if (flags.fail) return { main: null, retry: true };
    const X = {
      ctx: new Set(toks(v.t + ' ' + m + ' ' + tl.join(' ')).filter(w => !STOP.has(w) && w.length > 1 && df(w) <= 150)),
      core: new Set(toks(v.t + ' ' + m).filter(w => !STOP.has(w) && w.length > 1 && df(w) <= 150))
    };
    const pos = new Map(L.map(([t], i) => [t, i])), lead = new Set(L.filter(x => x[1]).map(x => x[0]));
    const R = await rel(m);
    // only topics the video talks about, not title words: its headings, and what it says more than once ("White blood
    // cell", said once in a video about chip machines, made a step)
    const tl2 = flags.said.length >= 3 ? flags.all.filter(x => x.src !== 'said' || x.n >= 2).map(x => x.t) : tl;
    // what the video is about, for checking a video found on YouTube: its title and subject, and the uncommon words of what
    // it covers (a clickbait title, "...Alien Technology", says nothing of EUV, photoresist or ASML)
    X.more = new Set();   // these count only beside the step's own name, never as it ("Supervisory board" is in ASML's opening)
    tl2.forEach(t => toks(key(t)).forEach(w => { if (!STOP.has(w) && w.length > 2 && df(w) <= 40) X.more.add(w); }));
    const cand = [...new Set([...L.map(x => x[0]), ...tl2.filter(t => t !== m), ...(R.P156 || []), ...(R.P527 || []), ...(R.P155 || [])])].filter(t => t !== m && !MEDIA_P.test(t));
    step('facts');
    const F = {}, allt = [m, ...cand];
    for (let i = 0; i < allt.length; i += 40) Object.assign(F, await facts(allt.slice(i, i + 40)).catch(() => { flags.fail = true; return {}; }));
    if (flags.fail) return { main: null, retry: true };
    // and what its article's opening links to: ASML's names photolithography, integrated circuits, the semiconductor industry.
    // A person counts by their surname: first names ("John", "David") would match anything
    const nameW = t => { const w = toks(key(t)); return F[t] && F[t].person ? w.slice(-1) : w; };
    L.filter(x => x[1]).forEach(([t]) => nameW(t).forEach(w => { if (!STOP.has(w) && w.length > 3 && !/\d/.test(w) && df(w) <= 40 && !isGen(w)) [w, w.replace(/s$/, ''), w + 's'].forEach(x => X.more.add(x)); }));
    // and, more widely, everything the subject's article links to: the words a video in this path's sense may use
    const DOM = new Set(), addw = ws => ws.forEach(w => { if (!STOP.has(w) && w.length > 2 && !/\d/.test(w) && df(w) <= 400 && !isGen(w)) DOM.add(stem(w)); });
    [v.t, m, ...tl].forEach(t => addw(toks(key(t)))); L.forEach(([t]) => addw(nameW(t)));
    // a video on a step is in this path's sense of it when what else its title says is about this path too: "Heart
    // Valves" is, "Nuclear Fusion Reactor" (one word more) is, "The Cult of Chrome Hearts" isn't, "The Dark Money Behind
    // Myanmar's Civil War" isn't, "Stephen Hawking Made Him Question God" isn't. A third of the other words is enough
    // ("Introduction to limits | Differential Calculus"). Plain words ("explained", "basics") and the channel's name don't count
    // The genre's ordinary words count half ("Introduction to limits | Differential Calculus" in a maths video). A name
    // nothing else is called needs less, from a video filed elsewhere: two other words, or a quarter of them this path's
    // ("The Huawei Pura X Max Proves Samsung Have Caught Up" is a phone review, not a step after ASML). A name nothing
    // else goes by (LockBit) isn't checked: it has no other sense
    const GV = K.GV.get(v.g) || new Set();
    X.sense = (title, ch, t, named) => {
      const kw = new Set(toks(key(t)).flatMap(w => [w, ...forms(w)])), cw = new Set(toks(ch));
      const ex = toks(untag(title)).map(w => ORD[w] || w).filter(w => !STOP.has(w) && !kw.has(w) && !cw.has(w) && w.length > 2 && !/\d/.test(w) && !FILL.has(w));
      if (ex.length <= (named ? 2 : 1)) return true;
      const ours = w => X.ctx.has(w) || X.more.has(w) || DOM.has(stem(w)), hit = ex.filter(ours).length, gen = ex.filter(w => !ours(w) && GV.has(w)).length;
      const ok = named ? hit * 4 >= ex.length : (hit + gen / 2) * 3 >= ex.length;
      return ok;
    };
    const me = F[m] || { links: 50, year: null };
    const known = cand.map(t => F[t]).filter(f => f && f.links >= 3), np = known.filter(f => !f.person);
    const share = (A, k) => A.filter(f => f[k] != null && f[k] !== '').length / Math.max(1, A.length);
    const dAll = share(known, 'year'), dNp = share(np, 'year'), ctry = share(np, 'country');
    const axis = (me.year != null || me.person) && dAll >= .45 && (dNp >= .4 || me.person) ? 'time' : ctry >= .5 && !me.person ? 'place' : 'level';
    const timed = axis === 'time';
    // a person, or a dated page on a timeline, is a step only when it's tied to the subject both ways: in the video, in the
    // article's opening, linked by Wikidata, or its own article names the subject ("The New York Times", 1851, is cited in
    // Citizens United's article; its article doesn't name the case)
    const seq = new Set([...(R.P155 || []), ...(R.P156 || [])]);
    const loosely = (t, f) => !tl.includes(t) && (f.person || (timed && !f.concept && f.year != null && !lead.has(t) && !seq.has(t)));
    const ask = cand.filter(t => F[t] && F[t].links >= 3 && loosely(t, F[t]));
    const back = ask.length ? await backlinks(m, ask).catch(() => new Set(ask)) : new Set();
    const nxt = [], deep = [], before = [];
    for (const t of cand) {
      const f = F[t]; if (!f || f.links < 3) continue;
      if (timed && f.concept && toks(key(t)).length === 1) continue;
      // one common word, a kind of thing ("Brand", "Switch"): titles use it for anything ("brand new iPod", a Nintendo Switch)
      if (f.concept && axis !== 'place' && toks(key(t)).length === 1 && df(toks(key(t))[0]) > 15) continue;
      const broad = f.links > 150 && !f.person;
      if (f.place && axis !== 'place') continue;   // a city is where things happen, not a step
      if (loosely(t, f) && !back.has(t)) continue;   // named in its article, but it isn't in theirs
      if (PAREN.test(t) && !PAREN_OK.test(t)) continue;
      let y = f.year, my = me.year;
      if (f.person && y != null) y = f.work;   // a person counts from when their work began
      if (me.person && my != null) my = me.work;
      if ((R.P156 || []).includes(t)) nxt.push([-1e9, t, 'followed by']);
      else if ((R.P155 || []).includes(t)) before.push([-1e9, t, 'came before']);
      else if (timed && !f.concept && y != null && my != null && y - my > 0 && y - my <= 400 && !broad) nxt.push([y - my, t, fmt(f.year)]);
      else if (timed && !f.concept && y != null && my != null && my - y > 0 && my - y <= 1500 && f.links >= me.links * .5 && (!broad || f.person)) before.push([my - y, t, fmt(f.year)]);
      else if (!broad && (f.links < me.links * .6 || (R.P527 || []).includes(t))) deep.push([pos.has(t) ? pos.get(t) : tl.includes(t) ? 1000 + tl.indexOf(t) : 2000, t, pos.has(t) ? 'the niche side' : 'comes up in the video']);
      else if (lead.has(t) && f.links > me.links * 1.3 && (!timed || y == null || my == null)) before.push([pos.has(t) ? pos.get(t) : 999, t, 'the bigger picture']);
      else if (tl.includes(t) && !broad) deep.push([1000 + tl.indexOf(t), t, 'comes up in the video']);
    }
    [nxt, before, deep].forEach(a => a.sort((p, q) => p[0] - q[0]));
    // a niche step from the article's links has to name the subject in its own article too: Proxima Centauri b's links
    // "Induction heating" and "Dynamo theory" (for its magnetic field), neither is about exoplanets. Steps the video itself
    // covers, and Wikidata's parts, are tied to it already
    const nich = d => d[2] === 'the niche side' && !tl.includes(d[1]) && !(R.P527 || []).includes(d[1]);
    const dq = deep.filter(nich).slice(0, 40).map(d => d[1]);
    const db = dq.length ? await backlinks(m, dq).catch(() => { flags.fail = true; return new Set(); }) : new Set();
    if (flags.fail) return { main: null, retry: true };
    const deep0 = deep.map(d => d[1]);
    for (let i = deep.length - 1; i >= 0; i--) if (nich(deep[i]) && !db.has(deep[i][1])) deep.splice(i, 1);
    const seen = new Set([vid]), used = new Set();
    const rw = t => { const kw = toks(key(t.replace(/\([^)]*\)/g, ''))).filter(x => !STOP.has(x)); return kw.length ? kw.reduce((a, x) => df(x) < df(a) ? x : a, kw[0]) : t; };
    const when = f => f.person && f.year != null ? f.work : f.year;
    async function fill(list, n, niche) {
      const out = []; let tries = 0;
      for (const [, t, why] of list) {
        if (out.length >= n) break;
        if (used.has(rw(t))) continue;
        const f = F[t] || {};
        let ids = vidsFor(t).filter(x => !seen.has(x.id));
        if (f.year != null) ids = ids.filter(x => yearsOk(x.t, f.year, f.person));
        if ((f.links || 0) > 150 && !f.person) { const tw = toks(key(t)).length; ids = ids.filter(x => tw / Math.max(1, x.tw.filter(w => !STOP.has(w)).length) >= .5); }
        // from another genre, a title naming the step has to name something else of this video too: "Event Horizon is
        // STILL Disturbing" is the film, not the edge of a black hole (a person's video is about them, wherever it's filed)
        const own = new Set(toks(key(t)));
        const rn = rareName(t, f);
        // one common word names anything, in any genre: "How This Dying Rainforest Is a Sign of Things to Come" is not the
        // sign of a number, "How to Use Remotion with ChatGPT" not the dark web's. Its video names something of this path too
        const loose = own.size === 1 && !acronym(t) && !f.person && !rn;
        // a kind of thing (not a person, not a name nothing else goes by) is read in this path's sense
        const amb = !f.person && !rn && (!!f.concept || loose || kindOf(t));
        ids = ids.filter(x => !foreign(x.t) && !junk(x) && (f.person || (x.g === v.g && !loose) || x.tw.some(w => !own.has(w) && (X.ctx.has(w) || X.more.has(w)))) && (!(amb || f.person) || X.sense(x.t, x.ch, t)));
        const got = pick(ids, v, 1, niche, t, rn);
        let x = got.length ? slim(got[0], 'catalog') : null;
        if (!x) {
          if (tries >= n + 4) continue;
          tries++;
          x = await yt(axis === 'place' && f.place ? t + ' ' + m : t, v, f.year, f.person, seen, niche ? 3000 : 20000, X, rn, loose, amb || !!f.person).catch(() => null);
          if (!x) continue;
        }
        seen.add(x.id); used.add(rw(t));
        out.push({ topic: t, why, year: when(f), approx: !!f.person, links: f.links || null, country: f.country || null, v: x });
      }
      return out;
    }
    step('videos');
    const res = { main: m, axis, year: when(me), approx: !!me.person, links: me.links, country: me.country || null, map: tl.slice(0, 12), g: v.g,
      v: slim(v, base ? 'catalog' : 'youtube') };
    res.next = await fill(nxt, 6);
    res.before = await fill(before, 5);
    res.deep = await fill(deep, 6, true);
    const mw = new Set(toks(key(m))), ml = mw.size === 1 && !acronym(m) && !!me.concept;   // "Silver": its price, a song...
    const mamb = !me.person && !rareName(m, me) && (!!me.concept || ml || kindOf(m));
    const same = pick(vidsFor(m).filter(x => !seen.has(x.id) && !junk(x) && (!ml || x.tw.some(w => !mw.has(w) && (X.ctx.has(w) || X.more.has(w)))) && (!(mamb || me.person) || X.sense(x.t, x.ch, m))), v, 6, false, m).filter(x => x.cid !== v.cid).slice(0, 3).map(x => slim(x, 'catalog'));
    if (same.length < 3) { const y = await yt(m, v, me.year, me.person, new Set([...seen, ...same.map(x => x.id)]), 20000, X, false, ml, mamb || !!me.person).catch(() => null); if (y && y.cid !== v.cid) same.push(y); }
    res.takes = same;
    const ys = [...res.next, ...res.before].map(e => e.year).filter(y => y != null).concat(res.year != null ? [res.year] : []);
    res.span = timed && ys.length ? fmt(Math.min(...ys)) + ' – ' + fmt(Math.max(...ys)) : '';
    // two steps or fewer is not a path ("Pistol": a how-to and a rifle video): better none than a weak one
    if (res.next.length + res.before.length + res.deep.length < 3) return { main: null };
    return res;
  }

  const BUSY = {};
  function build(vid, v0, onStep) {
    const hit = rd().p[vid];
    if (hit && Date.now() - hit.at < KEEP) return Promise.resolve(hit.main ? hit : null);
    if (BUSY[vid]) return BUSY[vid];
    return (BUSY[vid] = compute(vid, v0, onStep).then(r => { if (r && r.retry) return null; const e = put(vid, r || { main: null }); return e.main ? e : null; })
      .catch(e => { console.warn('path', vid, e); return null; }).finally(() => delete BUSY[vid]));
  }

  /* ---------- reading a path ---------- */
  const AX = { time: ['Timeline', 'The timeline', 'Before you, and what came after'], level: ['Levels', 'From basics to niche', 'Where this sits, and where to go'], place: ['Places', 'Around the world', 'Where each one comes from'] };
  const LV = (l, m) => l == null || !m ? 'Core' : l > m * 1.3 ? 'Basics' : l >= m * .6 ? 'Core' : l >= m * .25 ? 'Deeper' : 'Niche';
  const label = e => e.year == null ? '' : !e.approx ? fmt(e.year) : e.year >= 1800 ? Math.floor(e.year / 10) * 10 + 's' : 'c. ' + fmt(Math.round(e.year / 5) * 5);
  const shortC = c => (c || '').replace(/^People's Republic of /, '').replace(/^United States of America$/, 'United States').replace(/^United Kingdom of Great Britain and Northern Ireland$/, 'United Kingdom').replace(/^Kingdom of (the )?/, '');
  // the line: every step in order, the watched video marked `here`
  function line(p) {
    const here = { topic: p.main, year: p.year, approx: p.approx, links: p.links, country: p.country, v: p.v, here: true, why: 'You just watched' };
    if (p.axis === 'time') {
      const pre = p.before.filter(e => e.year != null).sort((a, b) => a.year - b.year), post = p.next.filter(e => e.year != null).sort((a, b) => a.year - b.year);
      return [...pre, here, ...post].map(e => Object.assign({ tag: label(e) }, e));
    }
    if (p.axis === 'level') {
      const pre = p.before.map(e => Object.assign({ tag: 'Basics' }, e));
      const nxt = p.next.map(e => Object.assign({ tag: LV(e.links, p.links) === 'Niche' ? 'Niche' : 'Deeper' }, e));
      const dp = p.deep.map(e => Object.assign({ tag: 'Niche' }, e));
      return [...pre, Object.assign({ tag: 'Core' }, here), ...nxt, ...dp];
    }
    const home = shortC(p.country);
    const L2 = [here, ...p.next, ...p.deep, ...p.before].map(e => Object.assign({ tag: shortC(e.country) || home || 'Elsewhere' }, e));
    const order = [...new Set(L2.map(e => e.tag))];
    return L2.sort((a, b) => order.indexOf(a.tag) - order.indexOf(b.tag));
  }
  // the next step from here: the nearest later one on a timeline, else the first deeper one
  function nextStep(p, done) {
    const d = done || new Set();
    const l = line(p), i = l.findIndex(e => e.here);
    const after = (p.axis === 'time' ? l.slice(i + 1) : l.slice(i + 1).concat(p.deep)).filter(e => !e.here && !d.has(e.v.id));
    return after[0] || [...p.deep, ...p.next, ...p.before].find(e => !d.has(e.v.id)) || null;
  }
  const where = (p, e) => !e ? '' : p.axis === 'time' ? label(e) : p.axis === 'level' ? LV(e.links, p.links) : shortC(e.country || p.country);
  const steps = p => p.before.length + 1 + p.next.length + (p.axis === 'time' ? 0 : p.deep.length);

  return { get, put, all, drop, build, line, nextStep, where, steps, label, AX, LV, fmt, shortC, _cat: cat, _ready: catReady };
})();
