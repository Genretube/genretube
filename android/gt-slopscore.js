/* The slop decision on the phone: the same code as catalog/slopscore.py (catalog/tests/slopscore_parity.py keeps them
   equal; read the reasons there). Every rule adds points from the number it measured, rules that see the same thing
   share a family so they don't triple-count, good signs take points off, and the total decides: rejected, passed with
   doubt (not suggested to people who don't follow it), or passed. Only a few hard facts hide a channel on their own. */
(function (root) {
  const HIDE = 2.2, DOUBT = 1.0, AUDIENCE_CAP = 1.0, NEED_CONTENT = 0.8, DOUBT_CONTENT = 0.5, GOOD_CAP = 1.0, SHRINK = 3;
  const TECHY = ['computing', 'science', 'ideas', 'engineering'];
  const RULES = {
    ai: ['ai', 'share', [.03, .06, .15], 1.2],
    ailabel: ['ai', 'special', null, 0.3],
    aidesc: ['ai', 'status', null, 1.6],
    ainame: ['ai', 'status', null, 1.5],
    aivoice: ['ai', 'count', [1, 2, 3], 0.7],
    script: ['ai', 'special', null, 1.5],
    trained: ['ai', 'value', [80, 92, 98.5], 1.2],
    farm: ['farm', 'share', [.04, .10, .30], 1.5],
    marathon: ['farm', 'status', null, 1.5],
    template: ['farm', 'status', null, 1.5],
    listfarm: ['farm', 'status', null, 1.3],
    rate: ['farm', 'value', [10, 14, 25], 0.7],
    hooks: ['farm', 'share', [.15, .3, .5], 1.0],
    mystery: ['bait', 'share', [.05, .15, .30], 1.3],
    titles: ['bait', 'value', [.2, .28, .5], 0.3],
    lists: ['bait', 'share', [.2, .3, .5], 0.3],
    drama: ['bait', 'share', [.06, .12, .25], 1.0],
    dearrow: ['bait', 'share', [.34, .6, 1.0], 0.5],
    cmqual: ['bait', 'status', null, 1.0],
    outrage: ['hate', 'share', [.05, .1, .2], 1.2],
    edgy: ['hate', 'share', [.04, .08, .18], 1.2],
    likes: ['audience', 'low', [.5, .35, .12], 0.7],
    dislikes: ['audience', 'value', [4, 6, 15], 0.8],
    comments: ['audience', 'share', [.03, .05, .12], 0.6],
    quiet: ['audience', 'status', null, 0.6],
    profile: ['audience', 'status', null, 0.3],
  };
  const NUM = '(\\d+(?:\\.\\d+)?)';
  // fill-in-the-subject farm title formulas (read slopscore.py HOOK for what is in and what is left out on purpose)
  const HOOK = /\b(the entire history of|entire history (of|in)|explained in \d+ minutes|every \w+( \w+)? explained|what if you (woke up|were born|lived|went back|travel(l?ed)?)|you wake up (in|as)|your life as (a|an)\b|how did (humans|people|ancient|medieval)|how (\w+ ){1,3}(conquered|took over|ruled) the world|\d+ ?k (documentary|nature documentary)|the (dark|untold|insane|bizarre|disturbing|terrifying|horrifying|twisted) (history|truth|story|side|secrets?) (of|behind)|(life|living) in (ancient|medieval) \w+|what (it was|it's) like to (live|be)|a day in the life of (a|an) (medieval|ancient|roman|viking|samurai|pharaoh|knight|peasant|soldier))/i;
  function hooksRule(titles) {
    const ts = titles.filter(Boolean);
    if (ts.length < 6) return null;
    const hits = ts.filter(t => HOOK.test(t)), sh = hits.length / ts.length;
    return [sh >= .5 ? 'fail' : sh >= .3 ? 'warn' : 'ok', `${hits.length} of ${ts.length} titles use a farm formula` + (hits.length ? ` ("${HOOK.exec(hits[0])[0]}")` : '')];
  }
  const STV = { warn: 0.5, fail: 1.0 };
  function ramp(x, a) {
    let [z, w, f] = a;
    if (f < z) { x = -x; z = -z; w = -w; f = -f; }
    if (x <= z) return 0;
    if (x <= w) return 0.5 * (x - z) / (w - z);
    return Math.min(1.5, 0.5 + 0.5 * (x - w) / (f - w));
  }
  const txt = r => (r ? (Array.isArray(r) ? r[1] : r.text) : '') || '';
  const st = r => (r ? (Array.isArray(r) ? r[0] : r.status) : '') || '';
  function nTitles(rules) { const m = /of its last (\d+) uploads/.exec(txt(rules.length)); return m ? Math.min(30, +m[1]) : 30; }
  function shareOf(t, nd) {
    let m = /(\d+) of (?:its last |the )?(\d+)/.exec(t);
    if (m) return [+m[1], +m[2]];
    m = new RegExp(NUM + '%').exec(t);
    if (m) return [pyRound(parseFloat(m[1]) / 100 * nd), nd];
    return null;
  }
  // Python's round(): halves go to the even neighbour
  function pyRound(x) { const f = Math.floor(x), d = x - f; return d > 0.5 ? f + 1 : d < 0.5 ? f : (f % 2 === 0 ? f : f + 1); }
  function evidence(k, r, rules, g) {
    let e = evidence0(k, r, rules, g);
    const s = st(r);
    if (e != null && (s === 'warn' || s === 'fail')) e = Math.max(e, s === 'fail' ? 0.75 : 0.35);
    return e;
  }
  function evidence0(k, r, rules, g) {
    const [, kind, a] = RULES[k];
    const s = st(r), t = txt(r);
    if (s === 'na' || s === '') return null;
    if (kind === 'status') return STV[s] ?? null;
    if (kind === 'share') {
      const kn = shareOf(t, nTitles(rules));
      if (!kn) return STV[s] ?? null;
      const [kk, n] = kn;
      if (['outrage', 'edgy', 'drama'].includes(k) && kk < 2) return 0;
      if (k === 'ai' && (s === 'info' || TECHY.includes(g)) && s !== 'fail') return 0;
      return ramp(kk / (n + SHRINK), a);
    }
    if (kind === 'count') {
      if (s === 'info') return 0;
      const m = /(\d+) of (\d+)/.exec(t);
      return m ? ramp(+m[1], a) : null;
    }
    if (kind === 'value') { const m = new RegExp(NUM).exec(t); return m ? ramp(parseFloat(m[1]), a) : null; }
    if (kind === 'low') { const m = new RegExp(NUM + 'x the').exec(t); return m ? ramp(parseFloat(m[1]), a) : null; }
    return null;
  }
  function goodSigns(rules) {
    const out = [];
    const lk = new RegExp(NUM + 'x the').exec(txt(rules.likes));
    if (lk && st(rules.likes) !== 'na') { const x = parseFloat(lk[1]); if (x >= 1.5) out.push(['likes', x >= 3 ? -0.5 : -0.3, txt(rules.likes)]); }
    const cm = /; (\d+) praise it/.exec(txt(rules.comments));
    if (cm && +cm[1] >= 3) out.push(['praise', +cm[1] >= 8 ? -0.4 : -0.2, txt(rules.comments)]);
    const hn = /(\d+) points/.exec(txt(rules.hn));
    if (hn && +hn[1] > 0) out.push(['hn', -Math.min(0.6, 0.2 * Math.log10(+hn[1])), txt(rules.hn)]);
    if (st(rules.script) === 'ok') out.push(['script', -0.3, txt(rules.script)]);
    if (st(rules.cmqual) === 'ok') out.push(['cmqual', -0.3, txt(rules.cmqual)]);
    const dl = new RegExp(NUM + '% dislikes').exec(txt(rules.dislikes));
    if (dl && parseFloat(dl[1]) < 2) out.push(['dislikes', -0.2, txt(rules.dislikes)]);
    return out;
  }
  function hardFacts(rules) {
    const out = [];
    const t = txt(rules.ailabel), m = /labels (\d+) of (\d+)/.exec(t);
    if (m && +m[1] >= 2 && +m[1] * 2 >= +m[2]) out.push(['ailabel', t]);
    if (st(rules.aidesc) === 'fail') out.push(['aidesc', txt(rules.aidesc)]);
    if (st(rules.kids) === 'fail') out.push(['kids', txt(rules.kids)]);
    if (st(rules.movies) === 'fail') out.push(['movies', txt(rules.movies)]);
    for (const k of ['web', 'deny']) if (st(rules[k]) === 'fail') out.push([k, txt(rules[k])]);
    return out;
  }
  function score(rules, g) {
    rules = rules || {};
    const parts = [];
    for (const k of Object.keys(rules)) {
      const r = rules[k];
      if (!RULES[k] || r == null) continue;
      let [fam, , , w] = RULES[k];
      const s = st(r), t = txt(r);
      let e;
      if (k === 'ailabel') { const m = /labels (\d+) of (\d+)/.exec(t); e = m && +m[1] >= 1 ? 1 : 0; }
      else if (k === 'script') {
        if (s !== 'warn' && s !== 'fail') continue;
        if (t.includes('outrage') || t.includes('slur')) fam = 'hate';
        e = s === 'fail' ? 1 : 0.5;
      } else e = evidence(k, r, rules, g);
      if (e) parts.push([fam, k, e * w, t]);
    }
    const fams = {};
    for (const [fam, , p] of parts) (fams[fam] = fams[fam] || []).push(p);
    const totalF = {};
    for (const fam of Object.keys(fams)) {
      const ps = fams[fam].slice().sort((a, b) => b - a);
      totalF[fam] = ps[0] + 0.5 * ps.slice(1, 2).reduce((a, x) => a + x, 0) + 0.25 * ps.slice(2).reduce((a, x) => a + x, 0);
    }
    if ('audience' in totalF) totalF.audience = Math.min(AUDIENCE_CAP, totalF.audience);
    let content = 0, sum = 0;
    for (const f of Object.keys(totalF)) { sum += totalF[f]; if (f !== 'audience') content += totalF[f]; }
    const good = goodSigns(rules);
    const minus = Math.max(-GOOD_CAP, good.reduce((a, x) => a + x[1], 0));
    const total = sum + minus;
    const hard = hardFacts(rules);
    let verdict, doubt;
    if (hard.length) { verdict = 'rejected'; doubt = false; }
    else if (total >= HIDE && content >= NEED_CONTENT) { verdict = 'rejected'; doubt = false; }
    else { verdict = 'passed'; doubt = total >= DOUBT && content >= DOUBT_CONTENT; }
    parts.sort((a, b) => b[2] - a[2]);
    const why = hard.length ? hard[0][1] : (parts.length && (verdict === 'rejected' || doubt) ? parts[0][3] : '');
    return { verdict, doubt, points: total, content, hard: hard.map(h => h[0]), parts: parts.map(([, k, p, t]) => [k, p, t]), good, why };
  }
  function summary(s) {
    if (s.hard.length) return 'hidden: ' + s.why;
    const one = x => (Math.floor(x * 10 + 0.5) / 10).toFixed(1);
    const bits = s.parts.slice(0, 4).map(([k, p]) => `${k} ${one(p)}`).join(', ');
    const good = s.good.map(x => x[0]).join(', ');
    const extra = [bits, good ? `less for ${good}` : ''].filter(Boolean).join('; ');
    return `slop points ${one(s.points)}` + (extra ? ` (${extra})` : '') + ` against a line of ${one(HIDE)}`;
  }
  const api = { score, summary, hooksRule, HIDE, DOUBT, RULES };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.GT_SLOPSCORE = api;
})(typeof window !== 'undefined' ? window : globalThis);
