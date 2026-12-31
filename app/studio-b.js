'use strict';
/* genretube Music, Studio part B (approved board design-lab/music/makers.html): Mixtapes, Blend by code, Song chain,
   Crate digging, Guess the song and Energy arc. Plugs into music-studio.js (GTStudio.add / page / data); its look is
   studio-b.css, copied from the board (classes prefixed k-).
   Sharing between phones needs no server: a tape or a taste is packed into the link or code itself. A short code
   (GT-XXXXXX) instead goes through the same sealed relay as Listen together (ntfy.sh, every message locked with a key
   made from the code, so the relay only carries ciphertext). For tests the relay address can be changed:
   localStorage 'gt.studio.relay' = 'http://127.0.0.1:<port>' (posts and listens there instead of ntfy.sh). */
(function () {
  const M = window.GTMusic, S = window.GTStudio; if (!M || !S || !M.page) return;
  const { ST, esc, enc, j, toast } = M;
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const P = {
    back: 'M15 18l-6-6 6-6', play: 'M8 5.5v13l11-6.5z', plus: 'M12 5v14M5 12h14', pause: 'M8 5v14M16 5v14',
    shuf: 'M16 3h5v5M4 20L21 3M21 16v5h-5M15 15l6 6M4 4l5 5', share: 'M12 3v13M7 8l5-5 5 5M5 14v6h14v-6',
    qr: 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2v2h-2zM18 18h2v2h-2zM14 19h2M19 14h1',
    check: 'M5 12.5l4.5 4.5L19 7.5', x: 'M6 6l12 12M18 6L6 18',
    heart: 'M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z', chevR: 'M9 6l6 6-6 6',
    rules: 'M4 6h16M4 12h10M4 18h6M18 15v6M15 18h6', tape: 'M3 6h18v12H3zM8 14a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM16 14a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM10 12h4',
    blend: 'M9 17a5 5 0 1 0 0-10 5 5 0 0 0 0 10zM15 17a5 5 0 1 0 0-10 5 5 0 0 0 0 10z', arc: 'M3 18c4 0 5-11 9-11s5 11 9 11',
    search: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM20 20l-4-4', up: 'M12 19V5M6 11l6-6 6 6', down: 'M12 5v14M6 13l6 6 6-6', swap: 'M7 4v16M3 8l4-4 4 4M17 20V4M13 16l4 4 4-4'
  };
  const I = (n, f) => `<svg class="i${f ? ' f' : ''}" viewBox="0 0 24 24" aria-hidden="true"><path d="${P[n]}"/></svg>`;
  const ID = /^[\w-]{11}$/, UC = /^UC[\w-]{22}$/;
  const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
  const mmss = d => d ? `${Math.floor(d / 60)}:${String(Math.round(d) % 60).padStart(2, '0')}` : '';
  const mins = l => Math.round(l.reduce((s, x) => s + (x.d || 210), 0) / 60);
  const lead = tr => ((tr && tr.a) || [])[0] || {};
  const shuffle = (l, seed) => { l = l.slice(); let s = seed || Math.random() * 1e9; const r = () => (s = (s * 1103515245 + 12345) % 2147483648) / 2147483648; for (let i = l.length - 1; i > 0; i--) { const k = Math.floor((seed ? r() : Math.random()) * (i + 1)); [l[i], l[k]] = [l[k], l[i]]; } return l; };
  const daySeed = () => { const d = new Date(); return d.getFullYear() * 400 + d.getMonth() * 32 + d.getDate(); };
  const uniq = l => { const s = new Set(); return l.filter(x => x && x.id && !s.has(x.id) && s.add(x.id)); };
  const COLS = ['#e8b04b', '#ff375f', '#0a84ff', '#30d158', '#bf5af2', '#64d2ff'];
  const colOf = s => COLS[[...String(s || '')].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7) % COLS.length];
  const ini = n => (String(n || '?').trim()[0] || '?').toUpperCase();
  const plays = x => { const m = /([\d.]+)\s*([KMB]?)/i.exec((x && x.plays) || ''); return m ? +m[1] * ({ K: 1e3, M: 1e6, B: 1e9 }[m[2].toUpperCase()] || 1) : null; };
  const onHook = (k, f) => { const prev = M.on[k]; M.on[k] = (...a) => { if (prev) try { prev(...a); } catch (e) { /* theirs */ } f(...a); }; };
  const D = id => S.data(id);
  const rerender = () => { const y = scrollY; M.render(); scrollTo(0, y); };

  /* ---------- your listening, from Music's own state ---------- */
  const played = () => Object.values(ST.plays || {}).filter(p => p && p.tr && ID.test(p.tr.id) && !M.NOTSONG(p.tr)).sort((a, b) => b.n - a.n).map(p => p.tr);
  const nPlayed = () => Object.keys(ST.plays || {}).length;
  function topArtists(n) {
    const c = {}, nm = {};
    for (const l of ST.log || []) if (l.ai && UC.test(l.ai)) { c[l.ai] = (c[l.ai] || 0) + 1; nm[l.ai] = l.a; }
    (ST.artists || []).forEach(a => { if (a && UC.test(a.id || '')) { c[a.id] = (c[a.id] || 0) + 5; nm[a.id] = nm[a.id] || a.n; } });
    (ST.liked || []).forEach(t => { const a = lead(t); if (UC.test(a.id || '')) { c[a.id] = (c[a.id] || 0) + 2; nm[a.id] = nm[a.id] || a.n; } });
    return Object.keys(c).sort((x, y) => c[y] - c[x]).slice(0, n).map(id => ({ id, n: nm[id] || '', th: ((ST.artists || []).find(a => a.id === id) || {}).th || '' }));
  }
  const AC = {};
  const artist = id => AC[id] || (AC[id] = j('/api/m/artist/' + id).catch(e => { delete AC[id]; throw e; }));
  const fansOf = A => { const s = A && (A.shelves || []).find(x => /fans might also like|similar/i.test(x.title)); return s ? s.items.filter(x => x.bid && UC.test(x.bid)).map(x => ({ id: x.bid, n: x.t, th: x.th, aud: plays(x) })) : []; };
  async function pool(list, n, fn) { const q = list.slice(); await Promise.all(Array.from({ length: n }, async () => { while (q.length) { const x = q.shift(); try { await fn(x); } catch (e) { /* skip it */ } } })); }

  /* ---------- pieces of the board ---------- */
  const tb = (title, go, ghost, act) => `<div class="k-mtb"><a class="k-bk" href="#" data-a="back" aria-label="Back">${I('back')}</a><h5>${esc(title)}</h5>${go ? `<button class="k-go${ghost ? ' k-ghost' : ''}" data-sb="${act}">${esc(go)}</button>` : '<span style="width:36px"></span>'}</div>`;
  const dock = (a, b) => `<div class="k-dock">${a}${b || ''}</div>`;
  const dbtn = (label, act, icon, white, extra = '') => `<button class="${white ? 'k-w' : ''}" data-sb="${act}"${extra}>${I(icon, icon === 'play')}${esc(label)}</button>`;
  // a song row as the board draws it; it plays its list through music.js ([data-play] with the list kept under data-k)
  const row = (s, k, i, extra = '', sub) => `<div class="k-r" data-play data-id="${esc(s.id)}" data-k="${k}" data-i="${i}"><img src="${esc(M.art(s))}" alt="" loading="lazy"><div class="k-t"><b>${esc(s.t)}</b><span>${esc(sub || M.an(s))}</span></div>${extra}</div>`;
  const keepSeq = (list, name) => M.keep(list, name, { seq: true });
  const share = (text, ok) => {
    try {
      if (window.GTNative && GTNative.share) { GTNative.share(text); return; }
      if (navigator.share && !window.GT_DESKTOP) { navigator.share({ text }).catch(() => { }); return; }
    } catch (e) { /* fall through */ }
    copy(text, ok);
  };
  const copy = (text, ok) => { try { if (window.GTNative && GTNative.copy) { GTNative.copy(text); toast(ok || 'Link copied'); return; } } catch (e) { /* fall through */ } (navigator.clipboard ? navigator.clipboard.writeText(text) : Promise.reject()).then(() => toast(ok || 'Link copied')).catch(() => toast('Could not copy')); };

  /* ---------- packing a tape or a taste into a code: deflate, then base64url. Nothing is stored anywhere ---------- */
  const b64u = u => { let s = ''; for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode(...u.subarray(i, i + 8192)); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
  const unb64u = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - s.length % 4) % 4)), c => c.charCodeAt(0));
  const zip = async (u, how) => new Uint8Array(await new Response(new Blob([u]).stream().pipeThrough(how)).arrayBuffer());
  async function pack(o) {
    const raw = new TextEncoder().encode(JSON.stringify(o));
    if (window.CompressionStream) { try { return '1' + b64u(await zip(raw, new CompressionStream('deflate-raw'))); } catch (e) { /* plain */ } }
    return '0' + b64u(raw);
  }
  async function unpack(s) {
    s = String(s || '').replace(/\s+/g, '');
    if (s.includes('#')) s = s.slice(s.lastIndexOf('#') + 1);
    if (!/^[01][\w-]{8,}$/.test(s)) return null;
    try {
      const u = unb64u(s.slice(1));
      const raw = s[0] === '1' ? await zip(u, new DecompressionStream('deflate-raw')) : u;
      return JSON.parse(new TextDecoder().decode(raw));
    } catch (e) { return null; }
  }
  const SITE = 'https://genretube.github.io/';
  // songs as they travel: [id, title, artist, seconds, artist id]; checked on the way in, since a tape can come from anyone
  const packTr = t => [t.id, String(t.t || '').slice(0, 120), String(lead(t).n || '').slice(0, 80), Math.round(t.d || 0), (lead(t).id || '').replace(/^UC/, '')];
  const unTr = a => Array.isArray(a) && ID.test(a[0]) ? { id: a[0], t: String(a[1] || '').slice(0, 120) || 'Untitled', a: a[2] ? [Object.assign({ n: String(a[2]).slice(0, 80) }, /^[\w-]{22}$/.test(a[4] || '') ? { id: 'UC' + a[4] } : {})] : [], d: +a[3] > 0 && +a[3] < 7200 ? +a[3] : 0, th: '', kind: 'song' } : null;
  const str = (v, n) => String(v == null ? '' : v).slice(0, n);

  /* ---------- the sealed relay (as Listen together): rooms named by a short code ---------- */
  const CODEA = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const newCode = () => 'GT-' + Array.from(crypto.getRandomValues(new Uint8Array(6)), x => CODEA[x % 32]).join('');
  const normCode = s => { const c = String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, ''); return /^GT[A-Z0-9]{6}$/.test(c) ? 'GT-' + c.slice(2) : ''; };
  const relay = () => { try { return localStorage.getItem('gt.studio.relay') || ''; } catch (e) { return ''; } };
  const meId = () => { let id = localStorage.getItem('gt.music.me'); if (!id) { id = Math.random().toString(36).slice(2, 10); localStorage.setItem('gt.music.me', id); } return id; };
  const b64 = u => { let s = ''; for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode(...u.subarray(i, i + 8192)); return btoa(s); };
  const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
  async function roomKeys(code) {
    const te = new TextEncoder(), c = code.toUpperCase().replace(/[^A-Z0-9]/g, '');
    const base = await crypto.subtle.importKey('raw', te.encode(c), 'PBKDF2', false, ['deriveKey']);
    const key = await crypto.subtle.deriveKey({ name: 'PBKDF2', salt: te.encode('genretube-studio-v1'), iterations: 150000, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
    const h = new Uint8Array(await crypto.subtle.digest('SHA-256', te.encode('genretube-studio:' + c)));
    return { key, topic: 'gtm-' + [...h.slice(0, 16)].map(x => x.toString(16).padStart(2, '0')).join('') };
  }
  async function post(topic, b) {
    const base = relay();
    if (base) { const r = await fetch(base.replace(/\/+$/, '') + '/' + topic, { method: 'POST', body: b }); return r.ok; }
    const d = await j(`/api/m/ntfy?t=${topic}&b=${enc(b)}`); return !!d.ok;
  }
  // a room: send(o) to everyone else in it, onMsg(o) for what they send. Big messages go in parts (the relay takes ~3.8 KB)
  function openRoom(code, onMsg) {
    const r = { code, me: meId(), parts: {}, closed: false };
    const listen = () => {
      if (r.closed) return;
      const es = new EventSource((relay() || 'https://ntfy.sh').replace(/\/+$/, '') + '/' + r.topic + '/sse');
      r.es = es;
      es.onmessage = async e => {
        let m; try { m = JSON.parse(e.data); } catch (er) { return; }
        if (!m || !m.message) return;
        let o; try { const u = unb64(m.message); o = JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: u.slice(0, 12) }, r.key, u.slice(12)))); } catch (er) { return; }
        if (!o || o.from === r.me || r.closed) return;
        const P2 = r.parts[o.id] || (r.parts[o.id] = { n: o.n, got: {} }); P2.got[o.i] = o.p;
        if (Object.keys(P2.got).length < P2.n) return;
        delete r.parts[o.id];
        const msg = await unpack(Array.from({ length: P2.n }, (_, i) => P2.got[i]).join(''));
        if (msg) { msg.from = o.from; try { onMsg(msg); } catch (er) { console.warn('studio room', er); } }
      };
      es.onerror = () => { if (!r.closed && es.readyState === 2) setTimeout(() => { if (!r.closed && r.es === es) listen(); }, 3000); };
      return new Promise(ok => { es.addEventListener('open', ok, { once: true }); setTimeout(ok, 6000); });
    };
    r.ready = roomKeys(code).then(k => { Object.assign(r, k); return listen(); });
    let q = Promise.resolve();
    r.send = o => (q = q.then(async () => {
      await r.ready; if (r.closed) return;
      const p = await pack(o), id = Math.random().toString(36).slice(2, 9), n = Math.ceil(p.length / 1800);
      for (let i = 0; i < n; i++) {
        const iv = crypto.getRandomValues(new Uint8Array(12));
        const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, r.key, new TextEncoder().encode(JSON.stringify({ from: r.me, id, i, n, p: p.slice(i * 1800, (i + 1) * 1800) }))));
        const all = new Uint8Array(12 + ct.length); all.set(iv); all.set(ct, 12);
        if (!await post(r.topic, b64(all))) throw new Error('relay');
      }
    }).catch(() => { if (!r.closed) toast('The code could not reach the other phone. Check your connection.'); }));
    r.close = () => { r.closed = true; if (r.es) r.es.close(); };
    return r;
  }
  let ROOM = null;   // the one room a Studio sheet has open
  const closeRoom = () => { if (ROOM) { ROOM.close(); ROOM = null; } };
  const myName = () => (M.SET.tgName || '').trim();
  const nameField = () => `<input class="inp k-name" id="sbname" placeholder="Your name" maxlength="24" value="${esc(myName())}" autocomplete="off">`;
  const takeName = () => { const v = (($('#sbname') || {}).value || '').trim().slice(0, 24); if (v && v !== M.SET.tgName) { M.SET.tgName = v; M.saveSet(); } return v || myName(); };

  /* ================= Mixtapes ================= */
  const T = () => { const d = D('tape'); d.ed = d.ed || { to: '', t: '', n: '', bn: '', a: [], b: [], c: 0 }; d.got = d.got || []; d.sent = d.sent || []; return d; };
  const tapeSongs = t => t.a.concat(t.b);
  const coverOf = t => { const l = tapeSongs(t); if (!l.length) return []; const first = l[clamp(t.c || 0, 0, l.length - 1)]; const rest = l.filter(x => x !== first); const four = [first, ...rest].slice(0, 4); while (four.length < 4) four.push(four[four.length % Math.max(1, four.length)]); return four; };
  const coverHTML = (t, small, big, edit) => {
    const c = coverOf(t);
    return `<div class="k-tape${c.length ? '' : ' k-blank'}">${c.length ? c.map(s => `<img src="${esc(M.art(s))}" alt="">`).join('') : `<span class="k-tic">${I('tape')}</span>`}<div class="k-tt">${small}${big}</div>${edit || ''}</div>`;
  };
  async function tapeCode(t, from) {
    return pack({ v: 1, k: 'tape', f: str(from, 24), to: str(t.to, 24), t: str(t.t, 80), n: str(t.n, 400), bn: str(t.bn, 80), c: t.c || 0, a: t.a.slice(0, 25).map(packTr), b: t.b.slice(0, 25).map(packTr) });
  }
  function readTape(o) {
    if (!o || o.k !== 'tape') return null;
    const a = (o.a || []).map(unTr).filter(Boolean).slice(0, 25), b = (o.b || []).map(unTr).filter(Boolean).slice(0, 25);
    if (!a.length && !b.length) return null;
    return { f: str(o.f, 24), to: str(o.to, 24), t: str(o.t, 80), n: str(o.n, 400), bn: str(o.bn, 80), c: Math.max(0, +o.c || 0), a, b };
  }
  function pTape(tok, main) {
    main.classList.add('sb8');
    const d = T(), t = d.ed, la = keepSeq(t.a, 'Mixtape'), lb = keepSeq(t.b, 'Mixtape');
    const sideRows = (l, k, side) => l.map((s, i) => row(s, k, i, `<span class="k-d">${mmss(s.d)}</span><button class="k-mo" data-sb="tsong" data-side="${side}" data-i="${i}" aria-label="More">${M.ic('more', 0, ' style="stroke-width:3"')}</button>`)).join('');
    const kept = d.got.concat(d.sent).sort((x, y) => y.at - x.at).slice(0, 12);
    main.innerHTML = `${tb('Mixtape', 'Send', false, 'tsend')}
      ${coverHTML(t, `<small>A TAPE FOR <input class="k-in k-to" data-tf="to" placeholder="SOMEONE" maxlength="24" value="${esc(t.to)}" autocomplete="off"></small>`, `<input class="k-in k-tti" data-tf="t" placeholder="Name your tape" maxlength="80" value="${esc(t.t)}" autocomplete="off">`)}
      <div class="k-side"><b>Side A</b><span>${t.a.length} song${t.a.length === 1 ? '' : 's'} · ${mins(t.a)} min</span></div>
      <div class="k-rows" style="margin-top:6px">${sideRows(t.a, la, 'a')}</div>
      <button class="k-addr" data-sb="tadd" data-side="a">${I('plus')}Add songs</button>
      <div class="k-side"><b>Side B</b><input class="k-in k-bn" data-tf="bn" placeholder="A line for side B" maxlength="80" value="${esc(t.bn)}" autocomplete="off"></div>
      <div class="k-rows" style="margin-top:6px">${sideRows(t.b, lb, 'b')}</div>
      <button class="k-addr" data-sb="tadd" data-side="b">${I('plus')}Add songs</button>
      <div class="k-note"><small>YOUR NOTE</small><textarea class="k-in" data-tf="n" rows="2" maxlength="400" placeholder="Write them a note">${esc(t.n)}</textarea></div>
      ${dock(dbtn('Send as a link', 'tlink', 'share', 1), dbtn('Code', 'tcode', 'qr'))}
      <div class="k-hl"></div>
      <div class="k-lab">Got a tape?</div>
      <form class="k-open" data-sbf="topen"><input class="inp" placeholder="Paste the link or code" autocomplete="off" spellcheck="false"><button class="k-go" type="submit">Open</button></form>
      ${kept.length ? `<div class="k-lab" style="margin-top:22px">Your tapes</div><div class="k-rows">${kept.map(x => `<a class="k-r" href="#st-tapeget/${esc(x.code)}"><span class="k-av" style="background:${colOf(x.f || x.to)}">${esc(ini(x.f || x.to || 'Y'))}</span><div class="k-t"><b>${esc(x.t || 'Untitled tape')}</b><span>${x.f ? esc(x.f) + ' made you this' : (window.GTLang ? GTLang.f('For {}', esc(x.to || 'a friend')) : 'For ' + esc(x.to || 'a friend'))}</span></div>${I('chevR')}</a>`).join('')}</div>` : ''}`;
  }
  function songSheet(side, i) {
    const t = T().ed, l = t[side], s = l[i]; if (!s) return;
    const all = tapeSongs(t), idx = all.indexOf(s);
    M.sheet(`<div class="sbx"><h3 class="one">${esc(s.t)}</h3><p class="k-shs one">${esc(M.an(s))}</p>
      <div class="k-opts">
        ${i > 0 ? `<button class="opt" data-sb="tmv" data-side="${side}" data-i="${i}" data-d="-1">${I('up')}<div class="tx"><b>Move up</b></div></button>` : ''}
        ${i < l.length - 1 ? `<button class="opt" data-sb="tmv" data-side="${side}" data-i="${i}" data-d="1">${I('down')}<div class="tx"><b>Move down</b></div></button>` : ''}
        <button class="opt" data-sb="tsw" data-side="${side}" data-i="${i}">${I('swap')}<div class="tx"><b>Move to side ${side === 'a' ? 'B' : 'A'}</b></div></button>
        ${idx !== (t.c || 0) ? `<button class="opt" data-sb="tcov" data-n="${idx}">${I('tape')}<div class="tx"><b>Put its cover on top</b></div></button>` : ''}
        <button class="opt" data-sb="trm" data-side="${side}" data-i="${i}">${I('x')}<div class="tx"><b>Take it off the tape</b></div></button>
      </div></div>`);
  }
  let ADDSIDE = 'a', ADDT = 0;
  function addSheet(side) {
    ADDSIDE = side;
    const mine = uniq(played().slice(0, 40).concat(ST.liked || [])).slice(0, 40);
    M.sheet(`<div class="sbx"><h3>Add to side ${side.toUpperCase()}</h3>
      <div class="k-srch">${I('search')}<input class="inp" id="sbq" placeholder="Search for a song" autocomplete="off" spellcheck="false"></div>
      <div class="k-pick" id="sbpick" data-nopull>${pickRows(mine)}</div></div>`);
  }
  let PICKL = [];
  const pickRows = l => { PICKL = l; const have = new Set(tapeSongs(T().ed).map(x => x.id)); return l.length ? l.map((s, i) => `<button class="k-r k-pr" data-sb="tpick" data-i="${i}"><img src="${esc(M.art(s))}" alt="" loading="lazy"><div class="k-t"><b>${esc(s.t)}</b><span>${esc(M.an(s))}</span></div><span class="k-pa${have.has(s.id) ? ' k-on' : ''}">${I(have.has(s.id) ? 'check' : 'plus')}</span></button>`).join('') : '<p class="k-shs">Play a few songs, or search for one.</p>'; };
  document.addEventListener('input', e => {
    if (e.target.id === 'sbq') {
      const q = e.target.value.trim(), me = ++ADDT;
      clearTimeout(addSheet.t);
      addSheet.t = setTimeout(async () => {
        if (!q) { const b = $('#sbpick'); if (b) b.innerHTML = pickRows(uniq(played().slice(0, 40).concat(ST.liked || [])).slice(0, 40)); return; }
        try { const d = await j('/api/m/search?f=songs&q=' + enc(q)); if (me !== ADDT) return; const b = $('#sbpick'); if (b) b.innerHTML = pickRows(uniq([].concat(d.songs || [], d.videos || []).filter(M.playable)).slice(0, 30)); } catch (er) { /* keep the list */ }
      }, 300);
      return;
    }
    const f = e.target.closest && e.target.closest('[data-tf]');
    if (f && e.target.closest('.sb8')) { T().ed[f.dataset.tf] = f.value; S.save(); }
  });
  async function tapeSend(how) {
    const t = T().ed;
    if (!tapeSongs(t).length) { toast('Add a song first'); return; }
    if (!myName()) { M.sheet(`<div class="sbx"><h3>Who is it from?</h3><p class="k-shs">Your friend sees this name on the tape.</p>${nameField()}<button class="pill press k-wide" data-sb="tname" data-how="${how}">Continue</button></div>`); return; }
    const code = await tapeCode(t, myName());
    const d = T(); d.sent = [{ code, t: t.t, to: t.to, at: Date.now() }].concat(d.sent.filter(x => x.code !== code)).slice(0, 20); S.save();
    if (how === 'link') { share(`${t.t || 'A tape'} · a tape from ${myName()}\n${SITE}tape#${code}`); return; }
    // a short code: this phone waits in a sealed room and hands the tape to whoever comes in with the code
    closeRoom();
    const rc = newCode(), r = ROOM = openRoom(rc, o => { if (o.k === 'hi') { r.send({ k: 'tape', d: code }); const s = $('#sbwait'); if (s) s.textContent = `Sent to ${str(o.n, 24) || 'your friend'}`; } });
    M.sheet(`<div class="sbx"><h3>Code</h3><div class="k-code">${rc}</div><p class="k-shs">On their phone: Studio, Mixtape, and type this code. Keep this open until it arrives.</p><p class="k-shs" id="sbwait">Waiting</p>
      <button class="pill g press k-wide" data-sb="tcopyfull" data-code="${esc(code)}">Copy the whole tape as text</button></div>`);
  }
  async function openShared(text) {
    const rc = normCode(text);
    if (rc) { joinFor(rc); return; }
    const o = await unpack(text);
    if (o && o.k === 'tape' && readTape(o)) { location.hash = 'st-tapeget/' + (String(text).replace(/\s+/g, '').split('#').pop()); return; }
    if (o && o.k === 'taste' && readTaste(o)) { addFriend(readTaste(o)); return; }
    toast('That is not a tape or a code from genretube');
  }
  // join someone's room by its code: they send their tape or taste back
  function joinFor(rc) {
    closeRoom();
    let got = false;
    const r = ROOM = openRoom(rc, async o => {
      if (got) return;
      if (o.k === 'tape') { const x = await unpack(o.d); if (readTape(x)) { got = true; closeRoom(); M.closeSheet(); location.hash = 'st-tapeget/' + o.d; } }
      if (o.k === 'taste') { const x = readTaste(o.d); if (x) { got = true; addFriend(x); r.send({ k: 'taste', d: myTaste() }); setTimeout(closeRoom, 4000); } }
    });
    M.sheet(`<div class="sbx"><h3>${esc(rc)}</h3><p class="k-shs" id="sbwait">Looking for the other phone</p></div>`);
    r.ready.then(() => r.send({ k: 'hi', n: myName() }));
    setTimeout(() => { if (!got && ROOM === r) { const s = $('#sbwait'); if (s) s.textContent = 'Nothing came through. Check the code, and that their screen with the code is still open.'; } }, 15000);
  }
  async function pTapeGet(tok, main, args) {
    main.classList.add('sb8');
    const code = args[0] || '', t = readTape(await unpack(code));
    if (!M.live(tok)) return;
    if (!t) { main.innerHTML = `${tb('Mixtape')}<div class="k-empty"><b>This tape could not be read</b><span>The link may be cut short. Ask for it again.</span></div>`; return; }
    const d = T(), mine = d.sent.some(x => x.code === code), kept = d.got.some(x => x.code === code);
    const all = tapeSongs(t), k = keepSeq(all, t.t || 'Mixtape'), from = t.f || 'A friend';
    main.innerHTML = `${tb('Mixtape')}
      <div class="k-tfrom"><span class="k-av" style="background:${colOf(from)};color:#000">${esc(ini(from))}</span><span><b>${esc(from)}</b> made you a tape</span></div>
      ${coverHTML(t, `<small>A TAPE FOR ${esc((t.to || 'you').toUpperCase())} · ${all.length} SONGS · ${mins(all)} MIN</small>`, `<b>${esc(t.t || 'Untitled tape')}</b>`)}
      ${t.n ? `<div class="k-note"><small>${esc(from.toUpperCase())}’S NOTE</small>${esc(t.n)}</div>` : ''}
      <div class="k-side"><b>Side A</b><span>${t.a.length} songs</span></div>
      <div class="k-rows" style="margin-top:6px">${t.a.map((s, i) => row(s, k, i, `<span class="k-d">${mmss(s.d)}</span>`)).join('')}</div>
      ${t.b.length ? `<div class="k-side"><b>Side B</b><span>${t.bn ? esc(t.bn) : t.b.length + ' songs'}</span></div>
      <div class="k-rows" style="margin-top:6px">${t.b.map((s, i) => row(s, k, t.a.length + i, `<span class="k-d">${mmss(s.d)}</span>`)).join('')}</div>` : ''}
      ${dock(dbtn('Play side A', 'tplay', 'play', 1, ` data-k="${k}"`), mine ? '' : dbtn(kept ? 'Kept' : 'Keep it', 'tkeep', kept ? 'check' : 'heart', 0, ` data-code="${esc(code)}"`))}`;
  }

  /* ================= Blend by code ================= */
  const B = () => { const d = D('blend'); d.fr = d.fr || []; if (d.lean == null) d.lean = 50; return d; };
  function myTaste() {
    const a = topArtists(60).map(x => x.id.slice(2));
    const s = uniq(played().slice(0, 40).concat((ST.liked || []).slice(0, 20))).slice(0, 40).map(packTr);
    return { v: 1, k: 'taste', n: myName(), a, s };
  }
  function readTaste(o) {
    if (!o || o.k !== 'taste') return null;
    const a = (o.a || []).filter(x => /^[\w-]{22}$/.test(x)).slice(0, 60), s = (o.s || []).map(unTr).filter(Boolean).slice(0, 40);
    if (!a.length && !s.length) return null;
    return { n: str(o.n, 24) || 'Friend', a, s, at: Date.now() };
  }
  function addFriend(x) {
    const d = B(), i = d.fr.findIndex(f => f.n === x.n);
    if (i >= 0) d.fr.splice(i, 1);
    d.fr.unshift(x); d.fr = d.fr.slice(0, 12); d.cur = 0; S.save();
    M.closeSheet(); toast(`Blend with ${x.n} is ready`);
    if (location.hash === '#st-blend') M.render(); else location.hash = 'st-blend';
  }
  function blendOf(me, fr, lean) {
    const myA = new Set(me.a), frA = new Set(fr.a), myS = new Set(me.s.map(s => s.id)), frS = new Set(fr.s.map(s => s.id));
    const shA = new Set([...myA].filter(x => frA.has(x))), aid = s => (lead(s).id || '').replace(/^UC/, '');
    const shS = [...myS].filter(x => frS.has(x)).length;
    const pct = Math.round(100 * clamp(.7 * shA.size / Math.max(1, Math.min(myA.size, frA.size, 30)) + .3 * shS / Math.max(1, Math.min(myS.size, frS.size, 20))));
    const both = uniq(me.s.filter(s => frS.has(s.id) || shA.has(aid(s))).concat(fr.s.filter(s => myS.has(s.id) || shA.has(aid(s)))));
    const fromF = fr.s.filter(s => !myS.has(s.id) && !shA.has(aid(s))), fromMe = me.s.filter(s => !frS.has(s.id) && !shA.has(aid(s)));
    const l = lean / 100, N = 30, want = { Both: Math.round(N * (.6 - .4 * l)), F: Math.round(N * (.2 + .4 * l)) }; want.Me = N - want.Both - want.F;
    const src = { Both: both.slice(), F: fromF.slice(), Me: fromMe.slice() }, out = [], took = { Both: 0, F: 0, Me: 0 };
    for (let guard = 0; out.length < N && guard < 200; guard++) {
      const k = ['Both', 'F', 'Me'].filter(x => src[x].length).sort((x, y) => took[x] / Math.max(1, want[x]) - took[y] / Math.max(1, want[y]))[0];
      if (!k) break;
      out.push([src[k].shift(), k]); took[k]++;
    }
    return { pct, list: uniq(out.map(x => Object.assign({}, x[0], { _w: x[1] }))) };
  }
  function pBlend(tok, main) {
    main.classList.add('sb8');
    const d = B(), fr = d.fr[d.cur || 0];
    if (!fr) {
      main.innerHTML = `${tb('Blend', 'Code', true, 'bcode')}
        <div class="k-duo"><span class="k-av k-you" style="background:#fff;color:#000">You</span><span class="k-av k-q">?</span></div>
        <div class="k-pct"><span>Swap taste codes with a friend. You both get one mix, made on each phone.</span></div>
        <div class="k-hl"></div>
        <div class="k-segs k-two"><button class="k-on" data-sb="bshow">Show my code</button><button data-sb="benter">Enter a code</button></div>`;
      return;
    }
    const me = readTaste(myTaste()) || { a: [], s: [] }, F = esc(fr.n);
    main.innerHTML = `${tb('Blend', 'Code', true, 'bcode')}
      <div class="k-duo"><span class="k-av k-you" style="background:#fff;color:#000">You</span><span class="k-av" style="background:${colOf(fr.n)};color:#000;font-size:34px">${esc(ini(fr.n))}</span></div>
      <div class="k-pct"><b data-o="pct">0%</b><span>of your taste is the same as ${F}’s</span></div>
      <div class="k-hl"></div>
      <div class="k-sl" style="padding-top:0"><div class="k-top">Leans<em data-o="lean">Half and half</em></div><input type="range" min="0" max="100" value="${d.lean}" data-o="lr"><div class="k-ends"><span>What we share</span><span>New to me</span></div></div>
      <div class="k-chips" data-o="f"><button class="k-on" data-f="">Everything</button><button data-f="Both">You both love</button><button data-f="F">${window.GTLang ? GTLang.f('From {}', F) : 'From ' + F}</button><button data-f="Me">From you</button></div>
      <div class="k-rows" style="margin-top:10px" data-o="rows"></div>
      ${dock(dbtn('Play', 'bplay', 'play', 1), dbtn('Save', 'bsave', 'heart'))}
      ${d.fr.length > 1 ? `<div class="k-hl"></div><div class="k-lab">Your blends</div><div class="k-chips" style="flex-wrap:wrap">${d.fr.map((f, i) => `<button class="${i === (d.cur || 0) ? 'k-on' : ''}" data-sb="bpick" data-i="${i}">${esc(f.n)}</button>`).join('')}</div>` : ''}`;
    let f = '';
    const draw = () => {
      const r = blendOf(me, fr, d.lean); $('[data-o=pct]', main).textContent = r.pct + '%';
      const list = r.list.filter(x => !f || x._w === f), k = keepSeq(list, 'Blend with ' + fr.n);
      main.dataset.k = k;
      $('[data-o=rows]', main).innerHTML = list.map((s, i) => row(s, k, i, `<span class="k-tag${s._w === 'Both' ? ' k-w' : ''}">${s._w === 'Both' ? 'Both' : s._w === 'F' ? F : 'You'}</span>`)).join('') || '<p class="k-shs">Nothing here yet.</p>';
    };
    $$('[data-o=f] button', main).forEach(b => b.onclick = () => { $$('[data-o=f] button', main).forEach(x => x.classList.toggle('k-on', x === b)); f = b.dataset.f; draw(); });
    const r = $('[data-o=lr]', main), fx = () => { r.style.setProperty('--p', r.value + '%'); $('[data-o=lean]', main).textContent = r.value < 35 ? 'What we share' : r.value > 65 ? 'New to me' : 'Half and half'; };
    r.addEventListener('input', () => { d.lean = +r.value; fx(); clearTimeout(r._t); r._t = setTimeout(() => { draw(); S.save(); }, 80); });
    fx(); draw();
  }
  async function blendCode() {
    const code = await pack(myTaste());
    M.sheet(`<div class="sbx"><h3>Your taste code</h3><p class="k-shs">Your top artists and songs, packed into a link. Nothing else goes with it.</p>${nameField()}
      <button class="pill press k-wide" data-sb="blink" data-code="${esc(code)}">${I('share')}Send as a link</button>
      <button class="pill g press k-wide" data-sb="broom">${I('qr')}Two phones together</button>
      <div class="k-lab" style="margin:22px 0 10px;padding:0">Got theirs?</div>
      <form class="k-open" data-sbf="topen"><input class="inp" placeholder="Paste the link or code" autocomplete="off" spellcheck="false"><button class="k-go" type="submit">Open</button></form></div>`);
  }
  function blendRoom() {
    takeName(); closeRoom();
    const rc = newCode(); let got = false;
    const r = ROOM = openRoom(rc, o => {
      if (o.k === 'hi') r.send({ k: 'taste', d: myTaste() });
      if (o.k === 'taste' && !got) { const x = readTaste(o.d); if (x) { got = true; addFriend(x); setTimeout(closeRoom, 4000); } }
    });
    M.sheet(`<div class="sbx"><h3>Code</h3><div class="k-code">${rc}</div><p class="k-shs">On their phone: Studio, Blend, Enter a code. Keep this open until the blend appears.</p></div>`);
  }

  /* ================= Song chain ================= */
  const C = () => D('chain');
  // neighbours of an artist: YouTube Music's "Fans might also like", and the artists its radio plays after their top song
  // (fans lists keep to one country's scene; the radio crosses over, so the two together reach much further)
  const NB = {};
  const neighbours = (id, radio) => NB[id + radio] || (NB[id + radio] = (async () => {
    const A = await artist(id), out = fansOf(A).map(x => Object.assign(x, { via: 'fans' }));
    const top = radio && (A.top || []).find(M.playable);
    if (top) {
      try {
        const N = await j('/api/m/next/' + top.id + '?audio=1'), seen = new Set(out.map(x => x.id).concat(id));
        for (const t of (N.tracks || []).slice(1, 30)) { const a = lead(t); if (UC.test(a.id || '') && !seen.has(a.id)) { seen.add(a.id); out.push({ id: a.id, n: String(a.n || '').replace(/ - Topic$/, ''), th: '', aud: null, via: 'radio' }); } }
      } catch (e) { /* fans only */ }
    }
    return out;
  })().catch(e => { delete NB[id + radio]; throw e; }));
  // fans lists first (paths through similar artists read best); the radio only when they don't meet
  async function findPath(a, b, scenic, avoid, onStep) {
    let n0 = 0;
    const p = await search(a, b, scenic, avoid, false, 45, n => { n0 = n; if (onStep) onStep(n); });
    return p || search(a, b, scenic, avoid, true, 70, n => { if (onStep) onStep(n0 + n); });
  }
  async function search(a, b, scenic, avoid, radio, budget, onStep) {
    if (a.id === b.id) return [a];
    const pa = new Map([[a.id, null]]), pb = new Map([[b.id, null]]), info = new Map([[a.id, a], [b.id, b]]), via = {};
    let fa = [a.id], fb = [b.id], meets = [], fetched = 0, extra = scenic ? 2 : 0;
    // the shortest way usually climbs through bigger artists (they bridge scenes); the scenic one keeps to smaller ones
    const big = id => { const x = info.get(id) || {}; return x.aud != null ? x.aud : 5e6; };
    for (let depth = 0; depth < 8 && fetched < budget; depth++) {
      const fromA = fa.length <= fb.length || !fb.length, front = fromA ? fa : fb, mine = fromA ? pa : pb, other = fromA ? pb : pa, next = [];
      const pick = front.slice().sort((x, y) => scenic ? big(x) - big(y) : big(y) - big(x)).slice(0, 16);
      await pool(pick, 4, async id => {
        const F = await neighbours(id, radio); fetched++; if (onStep) onStep(fetched);
        for (const x of F) {
          if (avoid && avoid.has(x.id)) continue;
          if (x.via === 'radio' && ((id === a.id && x.id === b.id) || (id === b.id && x.id === a.id))) continue;   // a straight hop is no chain
          const had = info.get(x.id); if (!had || (!had.th && x.th)) info.set(x.id, Object.assign({}, had || {}, x));
          if (!mine.has(x.id)) { mine.set(x.id, id); via[id + '|' + x.id] = via[x.id + '|' + id] = x.via; next.push(x.id); }
          if (other.has(x.id)) meets.push(x.id);
        }
      });
      if (fromA) fa = next; else fb = next;
      if (meets.length) { if (extra-- <= 0) break; }
      if (!fa.length && !fb.length) break;
    }
    if (!meets.length) return null;
    const walk = (m, par) => { const out = []; for (let x = m; x != null; x = par.get(x)) out.push(x); return out; };
    const paths = [...new Set(meets)].map(m => walk(m, pa).reverse().concat(walk(m, pb).slice(1))).filter(p => p.length <= 8);
    if (!paths.length) return null;
    paths.sort((x, y) => scenic ? y.length - x.length : x.length - y.length);
    return paths[0].map((id, i, l) => Object.assign({}, info.get(id), { via: i ? via[l[i - 1] + '|' + id] || 'fans' : '' }));
  }
  function chainRows(path) {
    return path.map((x, i) => `<div class="k-lk${i === path.length - 1 ? ' k-end' : ''}" data-ai="${esc(x.id)}"><img src="${esc(x.th || 'icons/icon-192.png')}" alt=""><div class="k-t"><b>${esc(x.n)}</b><span>${i === 0 ? 'Where you start' : i === path.length - 1 ? `Where you end · ${path.length - 1} step${path.length === 2 ? '' : 's'}` : (x.via === 'radio' ? `Plays after ${esc(path[i - 1].n)} on the radio` : `Shares fans with ${esc(path[i - 1].n)}`)}</span></div></div>`).join('');
  }
  let CHAIN_T = 0;
  function pChain(tok, main) {
    main.classList.add('sb8');
    const c = C();
    if (!c.from) { const t = topArtists(2); if (t[0]) c.from = t[0]; }
    const box = (k, x) => `<button data-sb="cpick" data-w="${k}"><small>${k === 'from' ? 'FROM' : 'TO'}</small><b>${x ? esc(x.n) : 'Pick an artist'}</b></button>`;
    main.innerHTML = `${tb('Song chain', 'Swap', true, 'cswap')}
      <div class="k-ab">${box('from', c.from)}${box('to', c.to)}</div>
      <div class="k-segs" style="margin-top:10px" data-o="mode"><button class="${c.mode === 'scenic' ? '' : 'k-on'}" data-cm="short">Shortest</button><button class="${c.mode === 'scenic' ? 'k-on' : ''}" data-cm="scenic">Scenic</button></div>
      <div class="k-hl"></div>
      <div class="k-chain" data-o="chain">${c.path && c.from && c.to ? chainRows(c.path) : `<p class="k-shs">${c.from ? 'Now pick where it ends.' : 'Pick two artists. genretube finds the artists between them.'}</p>`}</div>
      ${c.path ? dock(dbtn('Play the chain', 'cplay', 'play', 1), dbtn('Again', 'cagain', 'shuf')) : ''}`;
    $$('[data-o=mode] button', main).forEach(b => b.onclick = () => { $$('[data-o=mode] button', main).forEach(x => x.classList.toggle('k-on', x === b)); c.mode = b.dataset.cm; S.save(); if (c.from && c.to) runChain(tok, main); });
    if (c.path) { const lk = $$('.k-lk', main); lk.forEach((x, i) => setTimeout(() => x.classList.add('k-in'), 120 + i * 300)); fillArt(tok, main); }
    else if (c.from && c.to) runChain(tok, main);
  }
  function fillArt(tok, main) { $$('[data-ai]', main).forEach(el => { const im = $('img', el); if (im && !/^http/.test(im.getAttribute('src'))) artist(el.dataset.ai).then(A => { if (M.live(tok) && A.hero) im.src = A.hero; }).catch(() => { }); }); }
  async function runChain(tok, main, avoid) {
    const c = C(), me = ++CHAIN_T, box = $('[data-o=chain]', main);
    box.innerHTML = `<p class="k-shs" data-o="prog">Finding the path</p>`;
    const dk = $('.k-dock', main); if (dk) dk.remove();
    let path = null;
    try { path = await findPath(c.from, c.to, c.mode === 'scenic', avoid, n => { const p = $('[data-o=prog]', main); if (p) p.textContent = `Finding the path · ${n} artists checked`; }); } catch (e) { path = null; }
    if (me !== CHAIN_T || !M.live(tok)) return;
    if (!path) { box.innerHTML = `<p class="k-shs">No path within six steps. Try two other artists.</p>`; c.path = null; S.save(); return; }
    c.path = path.map(x => ({ id: x.id, n: x.n, th: x.th || '', via: x.via || '' })); S.save();
    pChain(tok, main);
  }
  function artistSheet(w) {
    const tops = topArtists(12);
    M.sheet(`<div class="sbx"><h3>${w === 'from' ? 'From' : 'To'}</h3><div class="k-srch">${I('search')}<input class="inp" id="sbaq" data-w="${w}" placeholder="Search for an artist" autocomplete="off" spellcheck="false"></div>
      <div class="k-pick" id="sbapick" data-nopull>${artRows(tops, w)}</div></div>`);
    artFill();   // your artists saved without a picture: each one's page has it
  }
  let ARTL = [];
  const artRows = (l, w) => { ARTL = l; return l.map((a, i) => `<button class="k-r k-pr" data-sb="capick" data-w="${w}" data-i="${i}"><img class="k-round" src="${esc(a.th || 'icons/icon-192.png')}" alt="" loading="lazy"${a.th ? '' : ` data-aid="${esc(a.id)}"`}><div class="k-t"><b>${esc(a.n)}</b>${a.aud ? `<span>${esc(a.sub || '')}</span>` : ''}</div></button>`).join(''); };
  const artFill = () => $$('#sbapick img[data-aid]').forEach(im => artist(im.dataset.aid).then(A => { if (A.hero) im.src = A.hero; }).catch(() => { }));
  document.addEventListener('input', e => {
    if (e.target.id !== 'sbaq') return;
    const q = e.target.value.trim(), w = e.target.dataset.w, me = ++ADDT;
    clearTimeout(artistSheet.t);
    artistSheet.t = setTimeout(async () => {
      const b = $('#sbapick'); if (!b) return;
      if (!q) { b.innerHTML = artRows(topArtists(12), w); artFill(); return; }
      try { const d = await j('/api/m/search?f=artists&q=' + enc(q)); if (me !== ADDT) return; b.innerHTML = artRows([].concat(d.top && d.top.kind === 'artist' ? [d.top] : [], d.artists || []).filter(x => UC.test(x.bid || '')).map(x => ({ id: x.bid, n: x.t, th: x.th, aud: plays(x), sub: String(x.plays || '').replace(/monthly audience/i, 'listeners') })).filter((x, i, l) => l.findIndex(y => y.id === x.id) === i).slice(0, 20), w); } catch (er) { /* keep */ }
    }, 300);
  });

  /* ================= Crate digging ================= */
  const CRATES = [
    ['india', 'Indie India', ['indian indie', 'hindi indie songs']], ['jp80', 'Japan, 1980s', ['japanese city pop 1980s', '80s japanese pop']], ['lahore', 'Lahore', ['pakistani indie', 'lahore band']],
    ['near', 'Near what I like'], ['obscure', 'Obscure'],
    ['seoul', 'Seoul indie', ['korean indie band', 'korean indie rock']], ['lagos', 'Lagos', ['alte nigeria', 'lagos afrobeats']], ['br70', 'Brazil, 1970s', ['mpb anos 70', 'brazilian 70s soul']], ['paris', 'Paris', ['french indie pop', 'chanson française nouvelle']]
  ];
  const K = () => { const d = D('crate'); d.passed = d.passed || []; d.pos = d.pos || {}; return d; };
  const foundPl = make => { let p = (ST.pls || []).find(x => x.from === 'studio:found'); if (!p && make) { p = { id: 'p' + Date.now().toString(36), n: 'Found', tracks: [], at: Date.now(), up: Date.now(), from: 'studio:found' }; ST.pls.unshift(p); } return p; };
  const crateName = k => (CRATES.find(c => c[0] === k) || CRATES[0])[1];
  const defCrate = () => K().c || (topArtists(3).length >= 3 ? 'near' : 'india');
  async function crateBuild(k) {
    const d = K(), seen = new Set(d.passed.concat(((foundPl() || {}).tracks || []).map(x => x.id))), cr = CRATES.find(c => c[0] === k) || CRATES[0];
    const ok = x => M.playable(x) && x.kind === 'song' && !seen.has(x.id) && (x.d || 200) >= 75 && (x.d || 200) < 720;
    let recs = [];
    if (cr[2]) {
      for (const q of cr[2]) { try { const r = await j('/api/m/search?f=songs&q=' + enc(q)); recs.push(...(r.songs || []).filter(ok)); } catch (e) { /* the other query */ } }
      recs = shuffle(uniq(recs), daySeed() + k.length);
    } else {
      // near: artists fans of yours also like; obscure: the small ones among them, and their quiet songs
      const obs = k === 'obscure', mine = new Set(Object.keys(ST.plays || {}));
      let seeds = topArtists(4);
      if (!seeds.length) { try { const ch = await j('/api/m/charts?c=ZZ'); seeds = (ch.artists || []).slice(0, 4).map(a => ({ id: a.bid })); } catch (e) { /* none */ } }
      let near = [];
      await pool(seeds.filter(s => UC.test(s.id || '')), 3, async s => { near.push(...fansOf(await artist(s.id))); });
      if (obs) {
        const hop = near.slice(0, 6); await pool(hop, 3, async s => { near.push(...fansOf(await artist(s.id))); });
        near = near.filter(a => a.aud != null && a.aud < 1e6);
      }
      const mineA = new Set(seeds.map(s => s.id));
      near = shuffle(near.filter((a, i, l) => !mineA.has(a.id) && l.findIndex(b => b.id === a.id) === i), daySeed()).slice(0, 10);
      await pool(near, 3, async a => { const A = await artist(a.id); recs.push(...(A.top || []).filter(x => ok(x) && !mine.has(x.id) && (!obs || (plays(x) || 0) < 2e5)).slice(0, obs ? 5 : 4)); });
      recs = shuffle(uniq(recs), daySeed());
    }
    return recs.slice(0, 40).map(M.slim);
  }
  let CR = null;   // { k, recs, at }
  async function pCrate(tok, main) {
    main.classList.add('sb8');
    const d = K(), k = defCrate(), f = foundPl();
    const shown = CRATES.filter(c => c[0] !== 'near' || topArtists(1).length);
    main.innerHTML = `${tb('Crate digging', `Found ${f ? f.tracks.length : 0}`, true, 'kfound')}
      <div class="k-chips" data-o="cr">${shown.map(c => `<button class="${c[0] === k ? 'k-on' : ''}" data-sb="kcrate" data-c="${c[0]}">${esc(c[1])}</button>`).join('')}</div>
      <div class="k-crate" data-o="crate"><div class="k-rec k-wait"><span class="k-shs">Filling the crate</span></div></div>
      <div class="k-ks"><button data-k="l" aria-label="Pass">${I('x')}</button><button class="k-pp" data-k="p" aria-label="Play">${I('play', 1)}</button><button class="k-w" data-k="r" aria-label="Keep">${I('heart')}</button></div>
      <div class="k-hl"></div>
      <div class="k-found"><span class="k-st" data-o="st"></span><span><b data-o="fn">${f ? f.tracks.length : 0}</b> kept · in Library, Found</span></div>
      <div class="k-lab" style="margin-top:18px">Next in this crate <b data-o="left"></b></div><div class="k-nxt" data-o="nxt"></div>`;
    const sc = $('[data-o=cr] .k-on', main); if (sc) sc.scrollIntoView({ inline: 'center', block: 'nearest' });
    if (!CR || CR.k !== k || CR.day !== daySeed()) {
      const cached = d.list && d.list.k === k && d.list.day === daySeed() ? d.list : null;
      if (cached) CR = { k, recs: cached.recs, day: cached.day };
      else {
        let recs = [];
        try { recs = await crateBuild(k); } catch (e) { recs = []; }
        if (!M.live(tok)) return;
        CR = { k, recs, day: daySeed() }; d.list = { k, recs, day: CR.day }; d.pos[k] = 0; S.save();
      }
    }
    crateWire(tok, main);
  }
  function crateWire(tok, main) {
    const d = K(), box = $('[data-o=crate]', main), recs = CR.recs;
    let at = d.pos[CR.k] || 0;
    const card = (r, cls) => `<div class="k-rec ${cls}"><img src="${esc(M.art(r))}" alt=""><span class="k-pl"${cls ? ' hidden' : ''}>Playing</span><div class="k-cap2"><b>${esc(r.t)}</b><span>${esc(M.an(r))}</span></div></div>`;
    const isOn = r => r && M.cur() && M.cur().id === r.id && M.playing();
    const paint = () => {
      const f = foundPl();
      if (at >= recs.length) { box.innerHTML = `<div class="k-rec k-wait"><span class="k-shs">${recs.length ? 'That was the whole crate. A new one comes tomorrow, or pick another.' : 'This crate came up empty. Check your connection, or pick another.'}</span></div>`; }
      else box.innerHTML = [2, 1, 0].map(n => recs[at + n] ? card(recs[at + n], n ? 'k-b' + n : '') : '').join('');
      const top = recs[at], pl = $('.k-rec:last-child .k-pl', box); if (pl) pl.hidden = !isOn(top);
      const pp = $('.k-pp', main); if (pp) pp.innerHTML = I(isOn(top) ? 'pause' : 'play', !isOn(top));
      $('[data-o=st]', main).innerHTML = f ? f.tracks.slice(-4).map(t => `<img src="${esc(M.art(t))}" alt="">`).join('') : '';
      $('[data-o=fn]', main).textContent = f ? f.tracks.length : 0;
      const go = $('.k-go', main); if (go) go.textContent = `Found ${f ? f.tracks.length : 0}`;
      $('[data-o=left]', main).textContent = `${Math.max(0, recs.length - at - 1)} left`;
      $('[data-o=nxt]', main).innerHTML = [1, 2, 3, 4, 5].map(n => recs[at + n] ? `<img src="${esc(M.art(recs[at + n]))}" alt="">` : '').join('');
      bind();
    };
    const play = () => {
      const r = recs[at]; if (!r) return;
      if (M.cur() && M.cur().id === r.id) { M.toggle(); setTimeout(paint, 300); return; }
      M.playList([r], 0, 'Crate digging');
      const m = M.media(); if (m) m.addEventListener('playing', () => { const dur = m.duration || r.d || 0; if (dur > 90 && isFinite(dur) && M.cur() && M.cur().id === r.id && m.currentTime < 5) M.seek(Math.round(dur * .3)); }, { once: true });   // the middle of the record, as in a shop
      d.cover = M.art(r); setTimeout(paint, 400);
    };
    const fly = dir => {
      const top = $('.k-rec:last-child', box), r = recs[at]; if (!top || top._gone || !r) return;
      top._gone = 1; top.style.transform = ''; top.classList.add(dir > 0 ? 'k-gone-r' : 'k-gone-l');
      if (dir > 0) { const p = foundPl(true); if (!p.tracks.some(x => x.id === r.id)) { p.tracks.push(M.slim(r)); p.up = Date.now(); } }
      else { d.passed.push(r.id); if (d.passed.length > 3000) d.passed = d.passed.slice(-3000); }
      M.save();
      setTimeout(() => { at++; d.pos[CR.k] = at; S.save(); if (!M.live(tok)) return; paint(); play(); }, 380);
    };
    const bind = () => {
      const top = $('.k-rec:last-child', box); if (!top || top.classList.contains('k-wait')) return; let x0 = null, dx = 0;
      top.onpointerdown = e => { x0 = e.clientX; dx = 0; top.setPointerCapture(e.pointerId); top.style.transition = 'none'; };
      top.onpointermove = e => { if (x0 == null) return; dx = e.clientX - x0; top.style.transform = `translateX(${dx}px) rotate(${dx / 18}deg)`; };
      top.onpointerup = () => { top.style.transition = ''; if (Math.abs(dx) > 70) fly(dx); else { top.style.transform = ''; if (Math.abs(dx) < 6) play(); } x0 = null; dx = 0; };
    };
    $$('.k-ks button', main).forEach(b => b.onclick = () => b.dataset.k === 'p' ? play() : fly(b.dataset.k === 'r' ? 1 : -1));
    paint();
  }

  /* ================= Guess the song ================= */
  const GD = () => { const d = D('guess'); if (d.sec == null) d.sec = 5; if (!d.src) d.src = '30'; d.streak = d.streak || 0; return d; };
  const G = { multi: null };
  const CLIP = new Audio(); CLIP.preload = 'auto';
  const msrc = u => location.host === 'appassets.androidplatform.net' || u.startsWith('/') ? u : '/api/media?u=' + enc(u);
  const CLIPC = {};
  const clipOf = id => CLIPC[id] || (CLIPC[id] = j('/api/play/' + id).then(d => {
    const A = ((d.dash && d.dash.audio) || []).filter(a => a.url).sort((x, y) => x.bw - y.bw);
    const a = A.find(x => /mp4/.test(x.mime)) || A[0] || (d.audios || [])[0]; if (!a) throw new Error('no sound');
    return msrc(a.url);
  }).catch(e => { delete CLIPC[id]; throw e; }));
  function guessPool(src) {
    const all = played();
    if (src === 'all') return all;
    if (/^tape:/.test(src)) { const g = T().got.find(x => x.code === src.slice(5)); return g && g.songs ? g.songs : all; }
    const cut = Date.now() - 30 * 864e5, ids = new Set(); for (const l of ST.log || []) if (l.at >= cut) ids.add(l.id);
    const r = all.filter(t => ids.has(t.id)); return r.length >= 8 ? r : all;
  }
  function makeRound(list, used) {
    const left = list.filter(t => !used.has(t.id)); if (left.length < 1 || list.length < 4) return null;
    const ans = left[Math.floor(Math.random() * Math.min(left.length, 60))]; used.add(ans.id);
    const norm = s => String(s || '').toLowerCase().replace(/\(.*?\)|\[.*?\]/g, '').trim();
    const same = x => norm(x.t) === norm(ans.t);
    const byA = list.filter(x => x.id !== ans.id && lead(x).n && lead(x).n === lead(ans).n && !same(x));
    const rest = shuffle(list.filter(x => x.id !== ans.id && !same(x) && !byA.includes(x)));
    const wrong = []; for (const x of shuffle(byA).concat(rest)) { if (wrong.length >= 3) break; if (!wrong.some(w => norm(w.t) === norm(x.t))) wrong.push(x); }
    if (wrong.length < 3) return null;
    const opts = shuffle([ans].concat(wrong)).map(x => x.t);
    return { id: ans.id, t: ans.t, a: lead(ans).n || '', d: ans.d || 0, th: M.art(ans), o: opts };
  }
  function pGuess(tok, main) {
    main.classList.add('sb8');
    const d = GD(), n = nPlayed(), guest = G.multi && !G.multi.host;
    if (n < 20 && !guest) { main.innerHTML = `${tb('Guess the song')}<div class="k-empty"><b>Opens after 20 songs</b><span>It plays clips from your own history. ${20 - n} more to go.</span></div>`; return; }
    if (M.playing()) M.media().pause();
    const srcName = d.src === 'all' ? 'From all your songs' : /^tape:/.test(d.src) ? 'From a tape you got' : 'From your last 30 days';
    main.innerHTML = `${tb('Guess the song', 'With friends', true, 'gfriends')}
      <div class="k-gq" data-o="gq"><img alt=""><div class="k-sc"><span data-o="rd"></span><span data-o="sk"></span></div><div class="k-wv">${Array.from({ length: 22 }, (_, i) => `<i style="--h:${18 + (i * 37 % 70)}px;animation-delay:${(i * 83 % 600) / 1000}s"></i>`).join('')}</div><div class="k-tm"><i></i></div><span class="k-tapl">Tap to play</span></div>
      <div class="k-opts" data-o="opts"></div>
      <div class="k-board" data-o="board"></div>
      <button class="k-lab k-labb" data-sb="gset" style="margin-top:16px;justify-content:center;width:100%">${G.multi ? `Room ${esc(G.multi.code)} · ${d.sec} seconds` : `${srcName} · ${d.sec} seconds`}</button>`;
    if (G.multi && !G.multi.host) { G.page = { tok, main }; paintWait(main); return; }
    G.page = { tok, main };
    if (G.multi && G.multi.host) { if (!G.multi.started) { G.multi.started = true; hostNext(); } return; }
    G.solo = { r: 0, used: new Set(), right: 0, best: 0, run: 0, list: guessPool(d.src) };
    soloNext();
  }
  function paintWait(main) { const o = $('[data-o=opts]', main); if (o) o.innerHTML = `<p class="k-shs" style="text-align:center">Waiting for ${esc(G.multi.hostName || 'the host')} to start</p>`; }
  function soloNext() {
    const g = G.solo, d = GD(); if (!g || !G.page || !M.live(G.page.tok)) return;
    if (g.r >= 10) { guessEnd(`${g.right} of 10`, `Best streak in this game: ${g.best}`); return; }
    const R = makeRound(g.list, g.used); if (!R) { const o = $('[data-o=opts]', G.page.main); if (o) o.innerHTML = '<p class="k-shs">Not enough different songs here yet. Pick another source below.</p>'; return; }
    g.r++;
    showRound(R, g.r, d.sec, `Streak ${d.streak}`, (ok, ms, skip) => {
      if (skip) { g.r--; setTimeout(soloNext, 300); return; }
      if (ok) { d.streak++; g.right++; g.run++; g.best = Math.max(g.best, g.run); d.best = Math.max(d.best || 0, d.streak); } else { d.streak = 0; g.run = 0; }
      S.save(); setSk(ok ? `Streak ${d.streak}` : 'Streak 0');
      setTimeout(soloNext, 1900);
    });
  }
  const setSk = t => { const e = G.page && $('[data-o=sk]', G.page.main); if (e) e.textContent = t; };
  // one round on screen: the clip plays, the answer is open until a few seconds after it stops
  let SEQ = 0;
  function showRound(R, n, sec, sk, done) {
    const main = G.page.main, gq = $('[data-o=gq]', main); if (!gq) return;
    const my = ++SEQ; let lock = 0, t0 = 0;
    gq.classList.remove('k-show'); $('img', gq).src = R.th;
    $('[data-o=rd]', main).textContent = `Round ${n} of 10`; setSk(sk);
    const tm = $('.k-tm i', gq); tm.classList.remove('k-run'); tm.style.transitionDuration = sec + 's';
    $('[data-o=opts]', main).innerHTML = R.o.map(t => `<button data-g="${esc(t)}">${esc(t)}<span></span></button>`).join('');
    const finish = (b) => {
      if (lock || my !== SEQ) return; lock = 1; CLIP.pause(); clearTimeout(R._to);
      const ok = !!b && b.dataset.g === R.t, ms = t0 ? Date.now() - t0 : 99999;
      $$('[data-o=opts] button', main).forEach(x => { if (x.dataset.g === R.t) { x.classList.add('k-ok'); $('span', x).textContent = R.a; } });
      if (b && !ok) b.classList.add('k-no');
      gq.classList.add('k-show'); gq.classList.remove('k-tap'); gq.onclick = null;
      done(ok, ms);
    };
    $$('[data-o=opts] button', main).forEach(b => b.onclick = () => finish(b));
    clipOf(R.id).then(src => {
      if (lock || my !== SEQ || !G.page || !M.live(G.page.tok)) return;
      const at = Math.max(12, Math.min((R.d || 200) * .35, (R.d || 200) - sec - 8));
      CLIP.src = src + '#t=' + Math.round(at); CLIP.currentTime = at;
      // opened without a tap (a link, a reload): the browser waits for one before any sound
      CLIP.play().catch(() => { gq.classList.add('k-tap'); gq.onclick = () => { gq.classList.remove('k-tap'); gq.onclick = null; CLIP.play().catch(() => { }); }; });
      CLIP.onplaying = () => { if (t0 || my !== SEQ) return; t0 = Date.now(); void tm.offsetWidth; tm.classList.add('k-run'); R._stop = setTimeout(() => CLIP.pause(), sec * 1000); R._to = setTimeout(() => finish(null), sec * 1000 + 4000); };
    }).catch(() => { if (!lock && my === SEQ) { lock = 1; done(null, 0, true); } });
  }
  function guessEnd(big, small) {
    CLIP.pause();
    M.sheet(`<div class="sbx"><h3>${esc(big)}</h3><p class="k-shs">${esc(small)}</p><button class="pill press k-wide" data-sb="gagain">Play again</button></div>`);
  }
  function guessSettings() {
    const d = GD(), tapes = T().got.filter(x => x.songs && x.songs.length >= 4);
    const src = [['30', 'Your last 30 days'], ['all', 'All your songs']].concat(tapes.map(x => ['tape:' + x.code, x.t || 'A tape']));
    M.sheet(`<div class="sbx"><h3>Guess the song</h3><div class="k-lab" style="padding:0;margin-top:14px">Songs from</div>
      <div class="k-chips k-wrap">${src.map(([k, n]) => `<button class="${d.src === k ? 'k-on' : ''}" data-sb="gsrc" data-v="${esc(k)}">${esc(n)}</button>`).join('')}</div>
      <div class="k-lab" style="padding:0;margin-top:18px">Clip length</div>
      <div class="k-segs" style="padding:0">${[3, 5, 10].map(s => `<button class="${d.sec === s ? 'k-on' : ''}" data-sb="gsec" data-v="${s}">${s} seconds</button>`).join('')}</div></div>`);
  }
  // with friends: this phone hosts a sealed room; every phone plays the same clip and the fastest right answer scores most
  function friendsSheet() {
    M.sheet(`<div class="sbx"><h3>With friends</h3><p class="k-shs">Everyone hears the same clip from your songs. Fastest right answer scores most.</p>${nameField()}
      <button class="pill press k-wide" data-sb="ghost">Start a room</button>
      <div class="k-lab" style="margin:22px 0 10px;padding:0">Or join one</div>
      <form class="k-open" data-sbf="gjoin"><input class="inp" placeholder="GT-48K2Q7" autocomplete="off" spellcheck="false"><button class="k-go" type="submit">Join</button></form></div>`);
  }
  function hostRoom() {
    takeName(); closeRoom();
    const rc = newCode(), players = {};
    const r = ROOM = openRoom(rc, o => {
      if (o.k === 'hi') { players[o.from] = { n: str(o.n, 24) || 'Guest', pts: (players[o.from] || {}).pts || 0 }; r.send({ k: 'lobby', host: myName() || 'Host', p: Object.values(players).map(x => x.n) }); paintLobby(); }
      if (o.k === 'ans' && G.multi && G.multi.round && o.r === G.multi.round.n && players[o.from] && !G.multi.round.got[o.from]) { G.multi.round.got[o.from] = 1; if (o.ok) players[o.from].pts += pts(o.ms); }
    });
    G.multi = { host: true, room: r, code: rc, players, me: { pts: 0 }, n: 0, used: new Set(), list: guessPool(GD().src) };
    G.solo = null; SEQ++; CLIP.pause();
    const paintLobby = () => { const l = $('#sblobby'); if (l) l.textContent = Object.values(players).map(x => x.n).join(', ') || 'No one yet'; };
    M.sheet(`<div class="sbx"><h3>Room</h3><div class="k-code">${rc}</div><p class="k-shs">On their phones: Studio, Guess the song, With friends, and join with this code.</p><p class="k-shs"><b>In the room:</b> <span id="sblobby">No one yet</span></p>
      <button class="pill press k-wide" data-sb="gstart">Start</button></div>`);
  }
  const pts = ms => Math.max(0, 100 + Math.round(100 * (1 - ms / ((GD().sec + 4) * 1000))));
  function hostNext() {
    const g = G.multi; if (!g || !g.host || !G.page || !M.live(G.page.tok)) return;
    if (g.n >= 10) { const t = table(); g.room.send({ k: 'end', t }); guessEnd(t[0] ? `${t[0][0]} wins` : 'Done', t.map(x => `${x[0]} ${x[1]}`).join(' · ')); G.multi = null; setTimeout(closeRoom, 3000); return; }
    const R = makeRound(g.list, g.used); if (!R) { toast('Not enough different songs for a game'); return; }
    g.n++; R.n = g.n; R.sec = GD().sec; R.got = {}; g.round = R;
    g.room.send({ k: 'round', n: R.n, id: R.id, t: R.t, a: R.a, d: R.d, th: R.th, o: R.o, sec: R.sec });
    showRound(R, R.n, R.sec, `You ${g.me.pts}`, (ok, ms, skip) => {
      if (skip) { g.n--; setTimeout(hostNext, 300); return; }
      if (ok) g.me.pts += pts(ms);
      setTimeout(() => { const t = table(); g.room.send({ k: 'score', n: R.n, t }); paintBoard(t); setSk(`You ${g.me.pts}`); setTimeout(hostNext, 2600); }, 2500);
    });
  }
  const table = () => { const g = G.multi; return [[myName() || 'You', g.me.pts]].concat(Object.values(g.players).map(p => [p.n, p.pts])).sort((a, b) => b[1] - a[1]); };
  const paintBoard = t => { const b = G.page && $('[data-o=board]', G.page.main); if (b) b.innerHTML = t.map(x => `<span><b>${esc(x[0])}</b> ${x[1]}</span>`).join(''); };
  function guestMsg(r, o) {
    if (!G.multi || G.multi.room !== r) G.multi = { host: false, room: r, code: r.code, hostName: '' };
    const g = G.multi;
    if (o.k === 'lobby') { g.hostName = str(o.host, 24); M.closeSheet(); if (location.hash !== '#st-guess') location.hash = 'st-guess'; else if (G.page) paintWait(G.page.main); return; }
    if (o.k === 'round' && ID.test(o.id || '') && Array.isArray(o.o)) {
      if (!G.page || location.hash !== '#st-guess') return;
      const R = { id: o.id, t: str(o.t, 120), a: str(o.a, 80), d: +o.d || 0, th: /^https:\/\//.test(o.th || '') ? o.th : `https://i.ytimg.com/vi/${o.id}/hqdefault.jpg`, o: o.o.slice(0, 4).map(x => str(x, 120)) };
      showRound(R, +o.n || 1, clamp(+o.sec || 5, 3, 10), '', (ok, ms, skip) => { if (!skip) r.send({ k: 'ans', r: +o.n, ok: !!ok, ms }); });
    }
  }
  function guestScore(o) { if (o.k === 'score' && Array.isArray(o.t)) paintBoard(o.t.slice(0, 8).map(x => [str(x[0], 24), +x[1] || 0])); if (o.k === 'end' && Array.isArray(o.t)) { const t = o.t.slice(0, 8); guessEnd(t[0] ? `${str(t[0][0], 24)} wins` : 'Done', t.map(x => `${str(x[0], 24)} ${+x[1] || 0}`).join(' · ')); G.multi = null; setTimeout(closeRoom, 2000); } }
  function joinGame(rc) {
    takeName(); closeRoom();
    const r = ROOM = openRoom(rc, o => { if (o.k === 'lobby' || o.k === 'round') guestMsg(r, o); else guestScore(o); });
    G.multi = { host: false, room: r, code: rc, hostName: '' };
    M.sheet(`<div class="sbx"><h3>${esc(rc)}</h3><p class="k-shs" id="sbwait">Looking for the room</p></div>`);
    r.ready.then(() => r.send({ k: 'hi', n: myName() }));
    setTimeout(() => { if (G.multi && G.multi.room === r && !G.multi.hostName) { const s = $('#sbwait'); if (s) s.textContent = 'No room answered. Check the code.'; } }, 15000);
  }

  /* ================= Energy arc ================= */
  const A = () => { const d = D('arc'); d.e = d.e || {}; d.v = Array.isArray(d.v) && d.v.length === 5 ? d.v : [.3, .6, .95, .7, .3]; d.len = d.len || 45; d.src = d.src || 'top'; if (d.name == null) d.name = 'Gym'; return d; };
  // measuring: while a song plays through the Sound engine, its loudness, brightness and how often the low end hits
  // are sampled; after 20 seconds the song gets an energy, kept with your library and refined as it plays on
  let LD = null, MS = null;
  if (window.GTFX && GTFX.level) { const lv = GTFX.level; GTFX.level = function (ld) { const c = M.cur(); LD = c ? { id: c.id, ld } : null; return lv.apply(this, arguments); }; }
  const finishMeasure = () => {
    const m = MS; MS = null; if (!m || m.n < 160) return;
    const secs = m.n * .12, onset = clamp((m.on / secs - .6) / 2.4), bright = clamp((m.hi / m.n - .04) / .3);
    const loud = LD && LD.id === m.id && LD.ld != null && isFinite(LD.ld) ? clamp((LD.ld + 4) / 12) : clamp((m.rms / m.n - .08) / .25);
    const e = A().e; e[m.id] = [Math.round(clamp(.45 * onset + .35 * loud + .2 * bright) * 100) / 100, 1];
    const ks = Object.keys(e); if (ks.length > 3000) ks.slice(0, ks.length - 3000).forEach(k => delete e[k]);
    S.save();
  };
  setInterval(() => {
    if (document.hidden || !window.GTFX || !GTFX.meter || !GTFX.on || !M.playing()) return;
    const c = M.cur(); if (!c || M.NOTSONG(c) || !ID.test(c.id)) return;
    if (!MS || MS.id !== c.id) { finishMeasure(); MS = { id: c.id, n: 0, on: 0, hi: 0, rms: 0, low: 0, last: 0 }; }
    const v = GTFX.meter(); if (!v || v.rms < .01) return;   // silence, or the video is what's playing
    const m = MS; m.n++; m.hi += v.high; m.rms += v.rms;
    if (v.low - m.low > .07 && Date.now() - m.last > 240) { m.on++; m.last = Date.now(); }
    m.low = m.low * .5 + v.low * .5;
    if (m.n % 250 === 0) finishMeasure(), MS = m;   // keep refining a long song
  }, 120);
  onHook('change', () => finishMeasure());
  const HI = /workout|gym|party|dance|edm|house|techno|rock|metal|punk|hip ?hop|rap|trap|drill|reggaeton|bhangra|punjabi|k-?pop|electro|drum|dubstep|club|remix|anthem|banger|funk|baile|amapiano/i;
  const LO = /chill|sleep|calm|lo-?fi|acoustic|unplugged|piano|ambient|classical|jazz|romance|romantic|sad|slow|ghazal|sufi|lullaby|instrumental|study|focus|soft|folk|slowed|reverb|ballad|reprise|meditation/i;
  function energyOf(tr, gmap) {
    const m = A().e[tr.id]; if (m) return { v: m[0], m: 1 };
    const t = `${tr.t} ${gmap[tr.id] || ''} ${(tr.al && tr.al.n) || ''}`;
    let v = .5; if (HI.test(t)) v += .25; if (LO.test(t)) v -= .25;
    return { v: clamp(v, .1, .9), m: 0 };
  }
  function arcPool(src) {
    const l = src === 'liked' ? (ST.liked || []).slice(0, 150) : src === 'recent' ? (ST.recent || []).slice(0, 60) : played().slice(0, 150);
    return uniq(l.filter(M.playable));
  }
  function pArc(tok, main) {
    main.classList.add('sb8');
    const d = A(), PRE = { 'Warm up': [.25, .45, .7, .9, .95], 'Peak': [.3, .6, .95, .7, .3], 'Wave': [.4, .85, .4, .85, .4], 'Wind down': [.9, .7, .5, .3, .15] };
    const on = Object.keys(PRE).find(k => PRE[k].every((x, i) => Math.abs(x - d.v[i]) < .001)) || '';
    main.innerHTML = `${tb('Energy arc', 'Play', false, 'aplay')}
      <div class="k-ttl"><small>ENERGY ARC</small><h4><input class="k-in k-an" data-af="name" value="${esc(d.name)}" maxlength="30" placeholder="Your set" autocomplete="off"><span>, ${d.len} minutes</span></h4><p>Drag the dots to shape the set.</p></div>
      <div class="k-arc" data-o="arc"><svg viewBox="0 0 330 220" preserveAspectRatio="none"><path d="" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round"/><path class="k-fl" d="" fill="rgba(255,255,255,.07)"/></svg><div class="k-lbl"><span>Start</span><span>${Math.round(d.len / 3)} min</span><span>${Math.round(d.len * 2 / 3)} min</span><span>End</span></div></div>
      <div class="k-segs" style="margin-top:12px" data-o="pre">${Object.keys(PRE).map(k => `<button class="${k === on ? 'k-on' : ''}">${k}</button>`).join('')}</div>
      <div class="k-bars" data-o="bars"></div>
      <p class="k-meas" data-o="meas"></p>
      <div class="k-lab" style="margin-top:14px">Length</div>
      <div class="k-segs" data-o="len">${[30, 45, 60].map(n => `<button class="${d.len === n ? 'k-on' : ''}" data-v="${n}">${n === 60 ? '1 hour' : n + ' min'}</button>`).join('')}</div>
      <div class="k-lab" style="margin-top:14px">Songs from</div>
      <div class="k-chips" data-o="src">${[['top', 'Your most played'], ['liked', 'Liked songs'], ['recent', 'Recently played']].map(([k, n]) => `<button class="${d.src === k ? 'k-on' : ''}" data-v="${k}">${n}</button>`).join('')}</div>
      <div class="k-lab" style="margin-top:18px">Queue, in order</div>
      <div class="k-rows" data-o="rows"></div>`;
    const svg = $('[data-o=arc] svg', main), W = 330, H = 220, pad = 24;
    const pt = i => [pad + i * (W - 2 * pad) / 4, pad + (1 - d.v[i]) * (H - 2 * pad - 20)];
    const at = x => { const f = x * 4, i = Math.min(3, Math.floor(f)), t = f - i, a = d.v[i], b = d.v[i + 1]; const tt = t * t * (3 - 2 * t); return a + (b - a) * tt; };
    const gmap = {}; for (const l of ST.log || []) if (l.g) gmap[l.id] = l.g;
    const draw = q => {
      const pts2 = Array.from({ length: 61 }, (_, k) => { const x = k / 60; return [pad + x * (W - 2 * pad), pad + (1 - at(x)) * (H - 2 * pad - 20)]; });
      const dd = 'M' + pts2.map(p => p.map(n => n.toFixed(1)).join(' ')).join(' L');
      const ps = $$('path', svg); ps[0].setAttribute('d', dd); ps[1].setAttribute('d', dd + ` L${W - pad} ${H - 20} L${pad} ${H - 20} Z`);
      $$('.k-kn', svg).forEach(k => k.remove());
      d.v.forEach((_, i) => { const [x, y] = pt(i); svg.insertAdjacentHTML('beforeend', `<circle class="k-kn" data-i="${i}" cx="${x}" cy="${y}" r="10" fill="#fff" stroke="#000" stroke-width="3"/>`); });
      $('[data-o=bars]', main).innerHTML = Array.from({ length: 24 }, (_, k) => `<i style="height:${8 + at(k / 23) * 48}px"></i>`).join('');
      if (q) return;
      const pool2 = arcPool(d.src).map(s => Object.assign({ s }, energyOf(s, gmap)));
      const meas = pool2.filter(p => p.m).length;
      $('[data-o=meas]', main).textContent = !pool2.length ? '' : meas === pool2.length ? `All ${meas} songs measured.` : `${meas} of ${pool2.length} songs measured so far. The rest are guessed from genre and title, so the order gets better as you play.`;
      let total = 0; const used = new Set(), Q = [];
      const avg = pool2.length ? pool2.reduce((s, p) => s + (p.s.d || 210), 0) / pool2.length : 210, N = Math.min(pool2.length, Math.max(4, Math.round(d.len * 60 / avg)));
      for (let k = 0; k < N && total < d.len * 60 + 60; k++) {
        const tgt = at(N > 1 ? k / (N - 1) : 0); let best = -1;
        pool2.forEach((p, i) => { if (!used.has(i) && (best < 0 || Math.abs(p.v - tgt) < Math.abs(pool2[best].v - tgt))) best = i; });
        if (best < 0) break; used.add(best); Q.push(pool2[best]); total += pool2[best].s.d || 210;
      }
      const list = Q.map(p => p.s), k = keepSeq(list, d.name ? `${d.name}, energy arc` : 'Energy arc'); main.dataset.k = k;
      $('[data-o=rows]', main).innerHTML = Q.map((p, i) => row(p.s, k, i, `<span class="k-en${p.m ? '' : ' k-g'}"><i style="width:${Math.max(.12, p.v) * 100}%"></i></span>`)).join('') || '<p class="k-shs">Play some songs first: the arc is made from your own.</p>';
    };
    let drag = null;
    svg.addEventListener('pointerdown', e => { const kn = e.target.closest('.k-kn'); if (!kn) return; drag = +kn.dataset.i; svg.setPointerCapture(e.pointerId); });
    svg.addEventListener('pointermove', e => { if (drag == null) return; const r = svg.getBoundingClientRect(); const y = (e.clientY - r.top) / r.height * H; d.v[drag] = clamp(1 - (y - pad) / (H - 2 * pad - 20)); draw(1); });
    svg.addEventListener('pointerup', () => { if (drag != null) { drag = null; $$('[data-o=pre] button', main).forEach(x => x.classList.remove('k-on')); S.save(); draw(); } });
    $$('[data-o=pre] button', main).forEach(b => b.onclick = () => { $$('[data-o=pre] button', main).forEach(x => x.classList.toggle('k-on', x === b)); d.v = PRE[(window.GTLang ? GTLang.src(b) : b.textContent)].slice(); S.save(); draw(); });
    $$('[data-o=len] button', main).forEach(b => b.onclick = () => { d.len = +b.dataset.v; S.save(); rerender(); });
    $$('[data-o=src] button', main).forEach(b => b.onclick = () => { $$('[data-o=src] button', main).forEach(x => x.classList.toggle('k-on', x === b)); d.src = b.dataset.v; S.save(); draw(); });
    const nm = $('[data-af=name]', main); nm.addEventListener('input', () => { d.name = nm.value; S.save(); });
    draw();
  }

  /* ================= taps ================= */
  const ACT = {
    tsend: () => tapeSend('link'), tlink: () => tapeSend('link'), tcode: () => tapeSend('code'),
    tname: b => { if (!takeName()) { toast('Add your name first'); return; } M.closeSheet(); tapeSend(b.dataset.how); },
    tadd: b => addSheet(b.dataset.side),
    tpick: b => { const s = PICKL[+b.dataset.i]; if (!s) return; const t = T().ed, all = tapeSongs(t); if (all.some(x => x.id === s.id)) { t.a = t.a.filter(x => x.id !== s.id); t.b = t.b.filter(x => x.id !== s.id); } else { if (all.length >= 50) { toast('A tape holds 50 songs'); return; } t[ADDSIDE].push(M.slim(s)); } S.save(); const have = tapeSongs(t).some(x => x.id === s.id); const pa = $('.k-pa', b); pa.classList.toggle('k-on', have); pa.innerHTML = I(have ? 'check' : 'plus'); if (location.hash === '#st-tape') rerender(); },
    tsong: b => songSheet(b.dataset.side, +b.dataset.i),
    tmv: b => { const l = T().ed[b.dataset.side], i = +b.dataset.i, k = i + +b.dataset.d; if (l[k]) { [l[i], l[k]] = [l[k], l[i]]; S.save(); } M.closeSheet(); rerender(); },
    tsw: b => { const t = T().ed, from = t[b.dataset.side], to = t[b.dataset.side === 'a' ? 'b' : 'a'], [s] = from.splice(+b.dataset.i, 1); if (s) to.push(s); S.save(); M.closeSheet(); rerender(); },
    tcov: b => { T().ed.c = +b.dataset.n; S.save(); M.closeSheet(); rerender(); },
    trm: b => { T().ed[b.dataset.side].splice(+b.dataset.i, 1); S.save(); M.closeSheet(); rerender(); },
    tcopyfull: b => copy(b.dataset.code, 'Copied'),
    tplay: b => { const L = b.dataset.k; const el = $(`.sb8 [data-k="${L}"][data-i="0"]`); if (el) el.click(); },
    tkeep: async b => {
      const code = b.dataset.code, t = readTape(await unpack(code)), d = T(); if (!t) return;
      if (!d.got.some(x => x.code === code)) { d.got.unshift({ code, t: t.t, f: t.f, at: Date.now(), songs: tapeSongs(t).slice(0, 50).map(M.slim) }); d.got = d.got.slice(0, 30); ST.pls.unshift({ id: 'p' + Date.now().toString(36), n: t.t || `Tape from ${t.f || 'a friend'}`, tracks: tapeSongs(t).map(M.slim), at: Date.now(), up: Date.now(), from: 'studio:tape' }); S.save(); toast('Kept in your Library'); }
      b.innerHTML = I('check') + 'Kept';
    },
    bcode: () => blendCode(), bshow: () => blendCode(), benter: () => M.sheet(`<div class="sbx"><h3>Enter a code</h3><p class="k-shs">A GT- code from their screen, or the link they sent.</p>${nameField()}<form class="k-open" data-sbf="topen"><input class="inp" placeholder="GT-48K2Q7" autocomplete="off" spellcheck="false"><button class="k-go" type="submit">Open</button></form></div>`),
    blink: async b => { takeName(); const code = await pack(myTaste()); share(`My taste code for a genretube Blend\n${SITE}blend#${code}`); },
    broom: () => blendRoom(),
    bpick: b => { B().cur = +b.dataset.i; S.save(); M.render(); },
    bplay: () => { const el = $(`.sb8 [data-k="${($('.sb8') || {}).dataset.k}"][data-i="0"]`); if (el) el.click(); },
    bsave: () => { const pg = $('.sb8'), fr = B().fr[B().cur || 0]; const L = $$(`.sb8 .k-r[data-k="${pg.dataset.k}"]`); if (!fr || !L.length) return; const ids = L.map(x => x.dataset.id), me = readTaste(myTaste()) || { a: [], s: [] }, all = blendOf(me, fr, B().lean).list; ST.pls.unshift({ id: 'p' + Date.now().toString(36), n: `Blend with ${fr.n}`, tracks: all.filter(x => ids.includes(x.id)).map(M.slim), at: Date.now(), up: Date.now(), from: 'studio:blend' }); M.save(); toast('Saved to your Library'); },
    cpick: b => artistSheet(b.dataset.w),
    capick: b => { const a = ARTL[+b.dataset.i]; if (!a) return; const c = C(); c[b.dataset.w] = { id: a.id, n: a.n, th: a.th || '' }; c.path = null; S.save(); M.closeSheet(); M.render(); },
    cswap: () => { const c = C(); [c.from, c.to] = [c.to, c.from]; if (c.path) c.path = c.path.slice().reverse(); S.save(); M.render(); },
    cplay: async b => {
      const c = C(); if (!c.path) return; b.disabled = true; const out = [], recent = new Set((ST.recent || []).slice(0, 30).map(x => x.id));
      for (const x of c.path) { try { const Ar = await artist(x.id); const top = (Ar.top || []).filter(M.playable); const s = top.find(t => !recent.has(t.id)) || top[0]; if (s) out.push(s); } catch (e) { /* skip that step */ } }
      b.disabled = false; if (out.length) M.playList(out, 0, 'Song chain'); else toast('The chain would not play. Check your connection.');
    },
    cagain: () => { const c = C(), main = $('.sb8'); if (!c.path || c.path.length < 3 || !main) return; runChain(currentTok(), main, new Set(c.path.slice(1, -1).map(x => x.id))); },
    kcrate: b => { K().c = b.dataset.c; S.save(); M.render(); },
    kfound: () => { const f = foundPl(); if (f) location.hash = 'pl/' + f.id; else toast('Keep a record and it lands here'); },
    gset: () => { if (!G.multi) guessSettings(); },
    gsrc: b => { GD().src = b.dataset.v; S.save(); M.closeSheet(); M.render(); },
    gsec: b => { GD().sec = +b.dataset.v; S.save(); M.closeSheet(); M.render(); },
    gfriends: () => friendsSheet(), ghost: () => hostRoom(),
    gstart: () => { M.closeSheet(); if (!G.multi || !G.multi.host) return; if (location.hash === '#st-guess') M.render(); else location.hash = 'st-guess'; },
    gagain: () => { M.closeSheet(); M.render(); },
    aplay: () => { const el = $(`.sb8 [data-k="${($('.sb8') || {}).dataset.k}"][data-i="0"]`); if (el) el.click(); else toast('Play some songs first'); }
  };
  let TOK = 0; const currentTok = () => TOK;
  // capturing, so a button inside a song row never also plays the row
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-sb]'); if (!b || !(b.closest('.sb8') || b.closest('.sbx') || b.closest('.sbs'))) return;
    const f = ACT[b.dataset.sb]; if (!f) return;
    e.preventDefault(); e.stopPropagation(); f(b, e);
  }, true);
  document.addEventListener('submit', e => {
    const f = e.target.closest('[data-sbf]'); if (!f) return;
    e.preventDefault();
    const v = ($('input', f) || {}).value || ''; if (!v.trim()) return;
    if (f.dataset.sbf === 'gjoin') { const rc = normCode(v); if (rc) joinGame(rc); else toast('Room codes look like GT-48K2Q7'); return; }
    takeName(); openShared(v.trim());
  });
  // leaving Studio closes what a sheet had open; a game's clip stops when you leave its page
  addEventListener('hashchange', () => { if ($('#sheet .sbx')) M.closeSheet(); if (!/^#st-guess/.test(location.hash)) { CLIP.pause(); if (G.page) G.page = null; } });

  /* ================= on the Studio page ================= */
  const TOOLS = [['tape', 'Mixtape', 'Make someone a tape', 'st-tape'], ['blend', 'Blend', 'One mix for you and a friend', 'st-blend'], ['arc', 'Energy arc', 'Draw the shape of a set', 'st-arc']];
  S.add('b-make', {
    shelf: 'make', order: 30,
    render(el) {
      const list = TOOLS.filter(t => t[0] !== 'arc' || nPlayed() >= 20);
      el.innerHTML = `<div class="sbs"><div class="k-tools">${list.map(([i, b, s, h]) => `<a class="k-tool" href="#${h}"><span class="k-ic">${I(i)}</span><span class="k-t"><b>${b}</b><span>${s}</span></span><span class="k-cv">${I('chevR')}</span></a>`).join('')}</div></div>`;
    }
  });
  S.add('b-play', {
    shelf: 'play', order: 10,
    render(el, tok) {
      const c = C(), k = defCrate(), g = GD(), n = nPlayed(), tops = topArtists(1), pl = played();
      const chainBg = (c.path && c.path.length ? c.path[c.path.length - 1].th : '') || (c.to && c.to.th) || (tops[0] && tops[0].th) || '';
      const cr = K(), crN = cr.list && cr.list.k === k ? cr.list.recs.length : 40;
      const guessBg = pl.length ? M.art(pl[(new Date().getDate() * 7) % Math.min(pl.length, 30)]) : '';
      el.innerHTML = `<div class="sbs"><div class="k-play3">
        <a class="k-pc" href="#st-chain"><div class="k-bgc" data-o="cbg" style="${chainBg ? `background-image:url('${esc(chainBg)}')` : ''}"></div><b>Song chain</b><span>${c.from && c.to ? `${esc(c.from.n)} to ${esc(c.to.n)}` : 'Pick any two artists'}</span></a>
        <a class="k-pc" href="#st-crate"><div class="k-bgc" style="${cr.cover ? `background-image:url('${esc(cr.cover)}')` : ''}"></div><b>Crate digging</b><span>${esc(crateName(k))} · ${crN || 40} records</span></a>
        ${n >= 20 ? `<a class="k-pc" href="#st-guess"><div class="k-bgc" style="${guessBg ? `background-image:url('${esc(guessBg)}');` : ''}filter:blur(14px);transform:scale(1.2)"></div><b>Guess the song</b><span>Your streak: ${g.streak}</span></a>` : ''}
      </div></div>`;
      // a picture for the chain poster when nothing is saved yet: the artist's own
      const want = !chainBg && ((c.to && c.to.id) || (tops[0] && tops[0].id));
      if (want) artist(want).then(A2 => { const bg = $('[data-o=cbg]', el); if (bg && A2.hero && M.live(tok)) bg.style.backgroundImage = `url('${A2.hero}')`; }).catch(() => { });
      if (!cr.cover) { const any = pl[0] || (ST.liked || [])[0]; if (any) { const bg = $$('.k-bgc', el)[1]; if (bg) bg.style.backgroundImage = `url('${M.art(any)}')`; } }
    }
  });

  const wrap = fn => (tok, main, args) => { TOK = tok; return fn(tok, main, args || []); };
  S.page('tape', 'Mixtape', wrap(pTape));
  S.page('tapeget', 'Mixtape', wrap(pTapeGet));
  S.page('blend', 'Blend', wrap(pBlend));
  S.page('chain', 'Song chain', wrap(pChain));
  S.page('crate', 'Crate digging', wrap(pCrate));
  S.page('guess', 'Guess the song', wrap(pGuess));
  S.page('arc', 'Energy arc', wrap(pArc));
  // a link opened straight into the app (…#st-tapeget/<code>): drawn once this file is in
  if (/^#st-(tape|tapeget|blend|chain|crate|guess|arc)\b/.test(location.hash)) setTimeout(() => M.render(), 0);
  // for tests and the laptop window
  window.GTStudioB = { pack, unpack, myTaste, readTaste, readTape, openShared, normCode, findPath, crateBuild, blendOf };
})();
