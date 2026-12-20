/* The trained slop check on the phone: the same code as catalog/slopmodel.py (tests/slopmodel_parity.mjs keeps them equal).
   It reads only a channel check's result (rules, recent long uploads, description): no requests, a few hundred multiplications.
   It can only add a rejection on top of the rules. */
(function (root) {
  const TOK = /[a-z]{3,}/g, MAIL = /[\p{L}\p{N}_.+-]+@[\p{L}\p{N}_-]+\.[\p{L}\p{N}_.]+/u;
  const med = (xs, d = 0) => { xs = [...xs].sort((a, b) => a - b); const n = xs.length; return !n ? d : n % 2 ? xs[n >> 1] : (xs[n / 2 - 1] + xs[n / 2]) / 2; };
  const sd = xs => { if (xs.length < 2) return 0; const m = xs.reduce((a, b) => a + b, 0) / xs.length; return Math.sqrt(xs.reduce((a, x) => a + (x - m) ** 2, 0) / (xs.length - 1)); };
  const len = s => [...s].length;
  const words = out => {
    const ts = (out.videos || []).map(v => (v.t || '').toLowerCase());
    if (!ts.length) return {};
    const c = Object.create(null);
    for (const t of ts) for (const w of new Set(t.match(TOK) || [])) c[w] = (c[w] || 0) + 1;
    for (const w in c) c[w] /= ts.length;
    return c;
  };
  const day = s => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s || ''); return m ? Date.UTC(+m[1], +m[2] - 1, +m[3]) / 864e5 : null; };
  function numbers(out) {
    const vs = out.videos || [], f = {};
    for (const [k, r] of Object.entries(out.rules || {})) {
      if (k === 'trained') continue;
      const st = (r || {}).status;
      if (st === 'fail' || st === 'warn') f[`r:${k}:${st}`] = 1;
    }
    const views = vs.map(v => v.views || 0);
    f.views = Math.log10(1 + med(views));
    f.views_spread = sd(views.map(x => Math.log10(1 + x)));
    const ds = vs.map(v => day(v.pub)).filter(x => x != null).sort((a, b) => a - b);
    const span = ds.length > 1 ? ds[ds.length - 1] - ds[0] : 0;
    const wk = span ? (ds.length - 1) / span * 7 : 0;
    f.per_week = Math.log1p(Math.min(wk, 30));
    f.no_dates = span ? 0 : 1;
    f.busy_unseen = f.per_week * Math.max(0, 4 - f.views);
    const durs = vs.filter(v => v.dur).map(v => v.dur);
    f.length = durs.length ? Math.log10(Math.max(60, med(durs, 60))) : 0;
    const dsum = durs.reduce((a, b) => a + b, 0);
    f.length_same = durs.length > 1 && dsum ? 1 - Math.min(1, sd(durs) / (dsum / durs.length)) : 0;
    const lk = vs.filter(v => v.likes != null && (v.views || 0) >= 100).map(v => v.likes / v.views);
    f.likes = lk.length ? 100 * med(lk) : 0;
    f.no_likes = lk.length ? 0 : 1;
    f.uploads = vs.length / 30;
    const ts = vs.map(v => v.t || '');
    let letters = 0, ups = 0;
    for (const t of ts) for (const ch of t) { if (/\p{L}/u.test(ch)) letters++; if (/\p{Uppercase}/u.test(ch)) ups++; /* as Python isalpha / isupper, counted apart */ }
    f.caps = letters ? ups / letters : 0;
    f.digits = ts.length ? ts.filter(t => /\p{Nd}/u.test(t)).length / ts.length : 0;
    f.title_len = ts.length ? ts.reduce((a, t) => a + len(t), 0) / ts.length / 60 : 0;
    const first = ts.map(t => t.trim().split(/\s+/)[0]).filter(Boolean).map(w => w.toLowerCase());
    const cnt = Object.create(null); for (const w of first) cnt[w] = (cnt[w] || 0) + 1;
    f.same_start = first.length ? first.filter(w => cnt[w] >= 3).length / first.length : 0;
    const desc = out.desc || '';
    f.desc_len = Math.log10(1 + len(desc));
    f.desc_mail = MAIL.test(desc) ? 1 : 0;
    return f;
  }
  function features(out, vocab) {
    const f = numbers(out), w = words(out);
    for (const t of vocab) if (w[t] !== undefined) f['w:' + t] = w[t];
    return f;
  }
  function prob(out, M) {
    const f = features(out, M.vocab);
    let z = M.b;
    for (const k in f) { const w = Object.hasOwn(M.w, k) ? M.w[k] : null; if (w != null) { const [mu, s] = (Object.hasOwn(M.norm, k) && M.norm[k]) || [0, 1]; z += w * (f[k] - mu) / s; } }
    return [1 / (1 + Math.exp(-Math.max(-30, Math.min(30, z)))), f];
  }
  const NICE = { views: ['many views per video', 'few views per video'], per_week: ['many uploads a week', 'few uploads a week'],
    busy_unseen: ['many uploads that few people watch', ''], views_spread: ['views that vary a lot', 'every video gets about the same views'],
    length_same: ['videos all about the same length', 'videos of mixed length'], likes: ['many likes for its views', 'few likes for its views'],
    no_likes: ['no like counts', ''], caps: ['shouty titles', 'quiet titles'], digits: ['numbers in most titles', 'few numbers in titles'],
    same_start: ['titles that all start the same way', ''], desc_mail: ['a contact address', 'no contact address'],
    desc_len: ['a long description', 'a thin description'], title_len: ['long titles', 'short titles'], length: ['long videos', 'shorter videos'],
    uploads: ['many recent uploads', 'few recent uploads'], no_dates: ['no upload dates', ''] };
  function reasons(f, M, n = 2) {
    const parts = [];
    for (const k in M.w) {
      const x = f[k] || 0, [mu, s] = M.norm[k] || [0, 1], c = M.w[k] * (x - mu) / s;
      if (c <= 0 || ((k.startsWith('w:') || k.startsWith('r:')) && !x)) continue;
      const t = k.startsWith('w:') ? `titles keep using "${k.slice(2)}"` : k.startsWith('r:') ? `the ${k.split(':')[1]} rule ${k.endsWith('fail') ? 'failed' : 'warned'}`
        : (NICE[k] || [k, k])[x > mu ? 0 : 1];
      if (t) parts.push([c, k, t]);
    }
    parts.sort((a, b) => b[0] - a[0] || (a[1] < b[1] ? -1 : a[1] > b[1] ? 1 : 0));
    return parts.slice(0, n).map(p => p[2]);
  }
  const pct = p => Math.round(p * 100) + '%';
  // [slop-like, probability, text]; null when there is no model or nothing to read
  function judge(out, M) {
    if (!M || !(out.videos || []).length) return null;
    const [p, f] = prob(out, M), hit = p >= M.thr;
    return [hit, p, hit ? `the trained check rates it ${pct(p)} slop-like: ${reasons(f, M).join(', ')}` : `the trained check rates it ${pct(p)} slop-like, under its ${pct(M.thr)} line`];
  }
  const api = { numbers, words, features, prob, reasons, judge };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.GT_SLOPMODEL = api;
})(typeof window !== 'undefined' ? window : globalThis);
