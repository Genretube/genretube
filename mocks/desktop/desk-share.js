/* genretube for Windows: channels people add. The phone's app/gt-share.js for the desktop: the same question, the same rules
   and the same words. Everybody's list and this device's own check of each channel come from the engine (/api/shared,
   /api/sharedch); what you share goes out through it too (/api/share): the channel, the genre and a random number.
   What you chose is kept with the settings (GS.pref 'share': unset, 1 or 0) and in GS 'shs' (shared) and 'shn' (not again).
   Loaded after desk.js on the pages where creators are put in genres: genres.html and following.html. */
const GShare = (() => {
  const LIVE = /^https?:$/.test(location.protocol) && !!window.GTNative, UC = /^UC[\w-]{22}$/;
  const map = k => GS.get(k, {}) || {}, mark = (k, id, v) => { const m = Object.assign({}, map(k)); if (v) m[id] = v; else delete m[id]; GS.set(k, m); };
  const on = () => !!GS.pref('share'), off = () => { const v = GS.pref('share'); return v !== undefined && !v; };
  const grp = id => { const o = GS.own(); return o.my.find(x => x.id === id) || o.custom.find(x => x.id === id); };
  const X0 = Object.fromEntries(D.gx.genres.map(g => [g.id, g]));
  const ppl = n => n === 1 ? '1 person' : n + ' people';
  let who = id => { const o = GS.own().mych[id] || GS.follows().find(x => x.id === id); return o ? { id, n: o.n, av: o.av || '', g: o.g || '', v: o.v || 'u' } : null; };   // my-genres.js knows more creators
  let paint = () => { }, make = () => { };

  /* ---------- the list for everybody ---------- */
  const NO = new Set('the a an and of my our best good great cool nice video videos channel channels creator creators youtube stuff content'.split(' '));
  const key = n => [...new Set(String(n || '').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').normalize('NFC').split(/[^\p{L}\p{N}]+/u).filter(w => w && !NO.has(w)).map(w => w.length > 3 && /[^s]s$/.test(w) ? w.slice(0, -1) : w))].sort().join(' ');
  // what a genre of yours is mostly about: the genre most of its creators are in
  const topic = t => { const n = {}; t.cs.forEach(id => { const c = who(id); if (c && X0[c.g]) n[c.g] = (n[c.g] || 0) + 1; }); const top = Object.keys(n).sort((a, b) => n[b] - n[a])[0]; return top && n[top] * 2 >= t.cs.length ? top : t.from || t.g || ''; };
  let S = null, st = ''; const OK = {}, TRY = {}; let asking = false;
  function load() { if (st || !LIVE) return; st = 'loading';
    fetch('/api/shared').then(r => r.json()).then(d => { S = { g: (d && d.g) || {}, my: (d && d.my) || [] }; st = 'ok'; if (S.my.length || Object.keys(S.g).length) paint(); }).catch(() => { st = 'err'; }); }
  // the ones this device doesn't know yet, a few at a time, only for the page you are looking at
  function ask(ids, k) { const l = ids.filter(id => !OK[id] || OK[id] === 'wait').slice(0, 8); if (!l.length || asking || (TRY[k] || 0) > 5) return; asking = true; TRY[k] = (TRY[k] || 0) + 1;
    fetch('/api/sharedch?g=&ids=' + l.join(',')).then(r => r.json()).then(d => { let got = false, wait = false;
      l.forEach(id => { const x = (d && d[id]) || { st: 'later' }; if (x.st === 'ok') { make({ id, name: x.n, handle: x.h, av: x.av, subs: x.su, check: { verdict: 'passed' } }); got = true; } if (x.st === 'wait') wait = true; OK[id] = x.st; });
      asking = false; if (got) paint(); if (wait) { const at = location.hash; setTimeout(() => { if (location.hash === at) paint(); }, 9000); } }).catch(() => { asking = false; }); }
  // people whose genre is like yours: the same name, or three creators in common about the same thing. Unsure: not the same
  function like(id) { load(); const t = grp(id); if (!t || !S || !S.my.length) return [];
    const k = key(t.n), top = topic(t), mine = new Set(t.cs), no = map('shn'), gone = GS.hidden().c, by = new Map();
    S.my.forEach(x => { if (!(k && x.keys.includes(k)) && !(top && x.g === top && x.l.filter(y => mine.has(y.id)).length >= 3)) return;
      x.l.forEach(y => { if (!mine.has(y.id) && !no['my:' + id + '|' + y.id] && !gone[y.id]) by.set(y.id, Math.max(y.k, by.get(y.id) || 0)); }); });
    const l = [...by].sort((a, b) => b[1] - a[1]), known = i => { const c = who(i); return !!c && c.cat && c.v === 'p'; };
    ask(l.filter(x => !known(x[0])).map(x => x[0]), id);
    return l.filter(([i]) => { const c = who(i); return c && c.v !== 'r' && (known(i) || OK[i] === 'ok'); }).map(([i, n]) => ({ c: who(i), k: n })); }
  // which of our genres people put a channel in, once this device agrees (asked for that genre)
  const IN = {};
  function inOurs(id) { load(); if (!S || !UC.test(id)) return []; const l = Object.keys(S.g).filter(g => X0[g] && S.g[g].some(x => x.id === id));
    l.forEach(g => { const k = g + '|' + id; if (k in IN) return; IN[k] = ''; fetch(`/api/sharedch?g=${g}&ids=${id}`).then(r => r.json()).then(d => { IN[k] = ((d && d[id]) || {}).st || ''; if (IN[k] === 'ok') paint(); }).catch(() => { }); });
    return l.map(g => ({ g, n: X0[g].n, k: S.g[g].find(x => x.id === id).k, ok: IN[g + '|' + id] === 'ok', no: !!map('shn')[g + '|' + id] })); }

  /* ---------- sharing what you add ---------- */
  const send = (w, c, to) => { if (LIVE) fetch(`/api/share?do=${w}&c=${c}&g=${encodeURIComponent(to.g)}${to.n != null ? '&n=' + encodeURIComponent(to.n) : ''}`).catch(() => { }); };
  // kept as it was sent, so taking it back also works after you renamed or deleted your genre
  const where = g => { const t = g.startsWith('my:') && grp(g.slice(3)); return t ? { g: topic(t), n: t.n } : { g }; };
  let hush = 0; const quiet = f => { hush++; try { f(); } finally { hush--; } };   // added from a list that says so itself
  let Q = []; try { Q = JSON.parse(sessionStorage.getItem('gt.d.shq') || '[]') || []; sessionStorage.removeItem('gt.d.shq'); } catch (e) { Q = []; }
  const still = x => { const c = who(x.c); if (c && c.v === 'r') return false; if (x.g.startsWith('my:')) { const t = grp(x.g.slice(3)); return !!t && t.sh !== 0 && t.cs.includes(x.c); } return (GS.follows().find(y => y.id === x.c) || {}).g === x.g; };
  function add(c, g) { if (!LIVE || !UC.test(c) || off() || map('shs')[g + '|' + c] || Q.some(x => x.c === c && x.g === g)) return; Q.push(hush ? { c, g, q: 1 } : { c, g }); later(); }
  function take(c, g) { Q = Q.filter(x => !(x.c === c && x.g === g)); const to = map('shs')[g + '|' + c]; if (to) { mark('shs', g + '|' + c); send('undo', c, to); } }
  function go(q) { q.forEach(x => { const to = where(x.g); mark('shs', x.g + '|' + x.c, to); send('add', x.c, to); }); if (q.some(x => !x.q)) toast('Shared with others', () => q.forEach(x => take(x.c, x.g))); }
  // when you're done, not while you still pick: the first time it asks, after that it shares and says so
  let fT = 0; const later = () => { clearTimeout(fT); fT = setTimeout(flush, 900); };
  function flush() { if (!Q.length) return; if (/^#mye\//.test(location.hash) || document.querySelector('#menu.open,.pop.open,.shq')) return later();
    const q = Q.filter(still); Q = []; if (!q.length || off()) return; on() ? go(q) : question(q); }
  addEventListener('pagehide', () => { try { if (Q.length) sessionStorage.setItem('gt.d.shq', JSON.stringify(Q)); } catch (e) { /* full */ } });
  if (Q.length) later();

  const face = c => c && c.av ? `<img src="${esc(c.av.replace(/=s\d+-/, '=s176-'))}" alt="" referrerpolicy="no-referrer">` : `<i>${esc(((c && c.n) || '?')[0])}</i>`;
  function question(q) {
    const x = q[0], c = who(x.c) || { n: 'this creator' }, my = x.g.startsWith('my:') && grp(x.g.slice(3)), g = X0[(my ? my.g || '' : x.g)] || null, one = q.length === 1;
    const el = document.createElement('div'); el.className = 'shq'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true');
    const end = `<span class="shq-t" style="--c:${my && my.c ? esc(my.c) : g ? col(g.id) : 'var(--f2)'}">${!my && g ? `<img src="img/gh/${g.id}-s.webp" alt="">` : ''}<b>${esc(my ? my.n : g ? g.n : '')}</b></span>`;
    el.innerHTML = `<div class="shq-b"><div class="shq-v" aria-hidden="true"><span class="on">${face(c)}</span><span>${I(P.genres)}</span>${I(P.right)}${end}</div>
      <h3>Help others find ${one ? esc(c.n) : 'these creators'}?</h3>
      <p>Your name and anything about your account won’t be shared.</p>
      <p class="n">Only the ${one ? 'channel' : 'channels'}, ${my ? 'your genre’s name' : 'the genre'} and a random number are sent. You can change this in Settings.</p>
      <div class="shq-f"><button class="b2" data-shq="0">Keep private</button><button class="b1" data-shq="1">Share</button></div></div>`;
    const shut = v => { el.classList.remove('on'); setTimeout(() => el.remove(), 220); removeEventListener('keydown', esc1, true); if (v === null) return; GS.pref('share', v); if (v) go(q); else toast('Kept on this device'); };
    const esc1 = e => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); shut(null); } };
    el.addEventListener('click', e => { const b = e.target.closest('[data-shq]'); if (b) shut(+b.dataset.shq); else if (e.target === el) shut(null); e.stopPropagation(); });
    addEventListener('keydown', esc1, true); document.body.appendChild(el); requestAnimationFrame(() => { el.classList.add('on'); const b = el.querySelector('.b1'); if (b) b.focus(); });
  }
  // every place that puts a creator in a genre of yours, or takes one out, goes through these two
  { const put = GS.ownPut; GS.ownPut = (id, c, yes) => { const had = (t => !!t && t.cs.includes(c && c.id))(grp(id)), t = put(id, c, yes); if (t && yes && !had) add(c.id, 'my:' + id); else if (t && !yes && had) take(c.id, 'my:' + id); return t; };
    const pick = GS.pickGenre; GS.pickGenre = (cid, g) => { const was = (GS.follows().find(x => x.id === cid) || {}).g; pick(cid, g); if (was && was !== g) take(cid, was); if (X0[g] && was !== g) add(cid, g); }; }

  // a genre of yours can stay private, also when you share the others
  function keep(id) { const t = grp(id); if (!t) return; if (t.sh === 0) delete t.sh; else { t.sh = 0; t.cs.forEach(c => take(c, 'my:' + id)); } GS.setOwn(GS.own()); }
  // "doesn't belong": gone here, and sent only when you share
  function not(c, g) { const tell = on(); mark('shn', g + '|' + c, 1); take(c, g); if (tell) send('not', c, { g }); toast(`Hidden in ${X0[g].n}`, () => { mark('shn', g + '|' + c); if (tell) send('unnot', c, { g }); paint(); }); }
  const never = (c, id) => { mark('shn', 'my:' + id + '|' + c, 1); toast('Not suggested again', () => { mark('shn', 'my:' + id + '|' + c); paint(); }); };

  return { like, inOurs, quiet, keep, not, never, on, ppl, key, use(o) { if (o.who) who = o.who; if (o.make) make = o.make; if (o.paint) paint = o.paint; } };
})();
