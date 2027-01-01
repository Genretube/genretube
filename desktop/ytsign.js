// Optional sign-in to YouTube, on Google's own page, as on the phone (SignInActivity.java, MainActivity.ytAuth).
// Google's page opens in a window of its own with its own cookie store, apart from the app's pages. genretube never sees
// the password: Google's page takes it. The session it leaves stays on this PC, and goes out only with the requests the
// engine marks X-GT-Auth, only to YouTube itself. The app's pages never get it: they can ask whether you're signed in.
'use strict';
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const YT = 'https://www.youtube.com';
// YouTube itself, and YouTube Music (its catalogue and the play reports that fill your YouTube Music history)
const HOSTS = new Set(['www.youtube.com', 'm.youtube.com', 'music.youtube.com', 's.youtube.com']);
const LANGS = ['en', 'ko', 'es', 'fr'];

/* ---------- what goes out with a signed-in request ---------- */
const sha1 = s => crypto.createHash('sha1').update(s, 'utf8').digest('hex');
const signedIn = jar => jar.some(c => c.value && (c.name === 'SAPISID' || c.name === '__Secure-3PAPISID'));
// the session's cookies, and the proof YouTube's own web page sends with them. null: this address doesn't get them
function headersFor(url, jar, acct, now = Date.now()) {
  let u; try { u = new URL(url); } catch (e) { return null; }
  if (u.protocol !== 'https:' || u.port || !HOSTS.has(u.hostname) || !jar.length) return null;
  const origin = u.hostname === 'www.youtube.com' || u.hostname === 'm.youtube.com' ? YT : 'https://music.youtube.com';
  const ts = Math.floor(now / 1000), val = n => (jar.find(c => c.name === n) || {}).value;
  const proof = [['SAPISID', 'SAPISIDHASH'], ['__Secure-1PAPISID', 'SAPISID1PHASH'], ['__Secure-3PAPISID', 'SAPISID3PHASH']]
    .filter(k => val(k[0])).map(k => `${k[1]} ${ts}_${sha1(`${ts} ${val(k[0])} ${origin}`)}`).join(' ');
  const h = { Cookie: jar.map(c => `${c.name}=${c.value}`).join('; '), 'X-Origin': origin, Origin: origin, Referer: origin + '/', 'X-Goog-AuthUser': acct.u };
  if (proof) h.Authorization = proof;
  if (acct.p) h['X-Goog-PageId'] = acct.p;
  return h;
}
// b's headers over a's, whatever the case of their names
function withHeaders(a, b) {
  const names = new Set(Object.keys(b || {}).map(k => k.toLowerCase())), o = {};
  for (const k of Object.keys(a || {})) if (!names.has(k.toLowerCase())) o[k] = a[k];
  return Object.assign(o, b || {});
}
// a request that goes out signed in. Redirects are followed here, one at a time, so the session is added again only for
// YouTube's own addresses and never travels on to another site
async function fetchSigned(url, opt, headers) {
  let u = String(url), o = Object.assign({}, opt);
  for (let hop = 0; hop < 6; hop++) {
    const r = await fetch(u, Object.assign({}, o, { headers: withHeaders(opt.headers, await headers(u)), redirect: 'manual' }));
    const to = r.status >= 300 && r.status < 400 && r.headers.get('location');
    if (!to) return r;
    await r.arrayBuffer().catch(() => { });   // frees the connection
    u = new URL(to, u).href;
    if (!u.startsWith('https://')) break;
    if (r.status === 303 || ((r.status === 301 || r.status === 302) && o.method === 'POST')) o = Object.assign({}, o, { method: 'GET', body: undefined });
  }
  throw new Error('too many redirects');
}

/* ---------- how far Google's page has got ---------- */
const hostOf = u => { try { return new URL(u).hostname; } catch (e) { return ''; } };
const onYouTube = u => { const h = hostOf(u); return (h === 'youtube.com' || h.endsWith('.youtube.com')) && !h.startsWith('accounts.') && !u.includes('/signin'); };
// Google's page that says no ("This browser or app may not be secure"). Known by its address: the page itself isn't read
const refused = u => { try { const a = new URL(u); return /^accounts\.google\.[a-z.]{2,6}$/.test(a.hostname) && /\/signin\/(v\d+\/)?(rejected|deniedsigninrejected)\b/.test(a.pathname); } catch (e) { return false; } };
// asked every second, not only when a page finishes: some of Google's last pages never finish loading.
// 'done': signed in; 'hand': Google is done with you but never went on to YouTube, so go there; '': still busy
function progress(st, { url, signed, google, now }) {
  const h = hostOf(url);
  // another account next to the first: that one is signed in all along, so it is over once Google has gone on to YouTube
  if (st.add) {
    if (onYouTube(url)) return 'done';
    if (!st.handed && h.endsWith('google.com') && !h.startsWith('accounts.')) { st.handed = true; return 'hand'; }
    return '';
  }
  if (signed) return 'done';
  const login = h.startsWith('accounts.google.') && /\/signin|\/ServiceLogin|\/challenge|\/v3\//.test(url);
  if (url !== st.last) { st.last = url; st.since = now; }
  // or it sits on one of its own pages for 6 seconds (the hang after "skip" on an extra question)
  if (!st.handed && google && (!login || now - st.since > 6000)) { st.handed = true; return 'hand'; }
  return '';
}
const handoff = hl => `${YT}/signin?action_handle_signin=true&app=desktop&hl=${hl}&next=${encodeURIComponent(YT + '/')}`;
const startUrl = (add, hl) => `https://accounts.google.com/${add ? 'AddSession' : 'ServiceLogin'}?service=youtube&uilel=3${add ? '' : '&passive=true'}&hl=${hl}&continue=${encodeURIComponent(handoff(hl))}`;

/* ---------- the session kept on this PC ---------- */
// ses: the Electron session Google's page uses; file: which of the signed-in channels is used (two numbers, nothing else)
function account({ ses, file }) {
  let jar = [], acct = { u: '0', p: '' }, gen = 0, out = false, t = 0;
  const clean = (u, p) => ({ u: /^\d{1,2}$/.test(String(u)) ? String(u) : '0', p: /^\d{5,30}$/.test(String(p)) ? String(p) : '' });
  try { const a = JSON.parse(fs.readFileSync(file, 'utf8')); acct = clean(a.u, a.p); } catch (e) { /* none chosen yet */ }
  async function read() {
    if (out) return jar;
    const g = gen, l = await ses.cookies.get({ url: YT + '/' });
    if (g === gen && !out) jar = l;
    return jar;
  }
  ses.cookies.on('changed', () => { clearTimeout(t); t = setTimeout(() => read().catch(() => { }), 150); });
  return {
    read,
    signedIn: () => signedIn(jar),
    // signed in to Google itself (the account step is over), whatever country domain Google used
    async google() { return (await ses.cookies.get({})).some(c => c.value && (c.name === 'SID' || c.name === '__Secure-1PSID') && /(^|\.)google\.[a-z.]{2,6}$/.test(c.domain || '')); },
    headers: async url => headersFor(url, await read(), acct),
    // the channel or Google account chosen: its place in the sign-in, and the channel's own id when it isn't the first one.
    // true when that is another one than before
    set(u, p) {
      const a = clean(u, p), same = a.u === acct.u && a.p === acct.p; acct = a;
      if (!same) try { fs.writeFileSync(file, JSON.stringify(a)); } catch (e) { /* it is asked again next time */ }
      return !same;
    },
    // signing out forgets everything the sign-in left on this PC. Out at once, before the files are gone
    async clear() {
      gen++; jar = []; out = true; this.set('0', '');
      try {
        await ses.clearStorageData().catch(() => { });
        for (const c of await ses.cookies.get({})) await ses.cookies.remove(`https://${String(c.domain || '').replace(/^\./, '')}${c.path || '/'}`, c.name).catch(() => { });
        await ses.cookies.flushStore().catch(() => { });
        await ses.clearCache().catch(() => { });
      } finally { gen++; out = false; }
      await read();
    },
    flush: () => ses.cookies.flushStore(),
  };
}

/* ---------- the window with Google's page in it ---------- */
// The top bar is the app's own page (signin.html): whose page this is, Cancel, and what to do when it doesn't open.
// Google's page is a view under it, with no way to reach the app.
const BAR = 57, FOOT = 49;   // the bar, and the line under Google's page with the other ways
function win(el, A, { base, preload, icon, hidden }) {
  const { BrowserWindow, WebContentsView, ipcMain, screen, shell } = el;
  let W = null;
  ipcMain.on('signin', (e, cmd) => { if (W && !W.w.isDestroyed() && e.sender === W.w.webContents && typeof W[cmd] === 'function' && ['cancel', 'back', 'retry', 'hello', 'ways', 'pair', 'file'].includes(cmd)) W[cmd](); });
  // ses: Google's session; add: another account next to the first; done(ok) is called once
  return async function open({ ses, parent, add, lang, basics, done }) {
    if (W && !W.w.isDestroyed()) { W.w.focus(); return; }
    const hl = LANGS.includes(lang) ? lang : 'en', st = { add: !!add, handed: false, last: '', since: Date.now() };
    const b = parent.getBounds(), d = screen.getDisplayMatching(b).workArea, wd = Math.min(500, d.width - 40), ht = Math.min(780, d.height - 40);
    const at = (v, lo, hi) => Math.round(Math.max(lo, Math.min(hi, v)));
    const w = new BrowserWindow({
      width: wd, height: ht, x: at(b.x + (b.width - wd) / 2, d.x + 20, d.x + d.width - wd - 20), y: at(b.y + (b.height - ht) / 2, d.y + 20, d.y + d.height - ht - 20),
      minWidth: 380, minHeight: 480, parent, frame: false, show: false, maximizable: false, minimizable: false, fullscreenable: false,
      icon, title: 'Sign in to YouTube', backgroundColor: '#000000', roundedCorners: true,
      webPreferences: { preload, contextIsolation: true, sandbox: true, nodeIntegration: false, spellcheck: false },
    });
    const v = new WebContentsView({ webPreferences: { session: ses, contextIsolation: true, sandbox: true, nodeIntegration: false, spellcheck: false } });
    const g = v.webContents;
    let ended = false, phase = 'opening', busy = true, failed = '', shown = 0, slow = false, tick = 0;
    v.setBackgroundColor('#00000000');
    v.setVisible(false);
    g.setAudioMuted(true);
    w.contentView.addChildView(v);
    const fit = () => { const [a, c] = w.getContentSize(); v.setBounds({ x: 0, y: BAR, width: a, height: Math.max(0, c - BAR - FOOT) }); };
    const tell = () => { const u = g.isDestroyed() ? '' : g.getURL(); if (!w.isDestroyed()) w.webContents.send('signin', { phase, busy, host: hostOf(u), safe: u.startsWith('https:'), back: !g.isDestroyed() && phase === 'page' && g.navigationHistory.canGoBack() }); };
    const go = p => { phase = p; v.setVisible(p === 'page'); if (p === 'page') g.focus(); tell(); };
    const load = u => { failed = u; g.loadURL(u).catch(() => { /* did-fail-load says it */ }); };
    // way: 'pair' or 'file', picked here instead of signing in
    const end = (ok, way) => {
      if (ended) return; ended = true; clearInterval(tick);
      if (!ok) { if (!w.isDestroyed()) w.close(); return done(false, way); }
      go('finishing');
      // a moment more on YouTube's page: it is still setting the rest of its cookies when the first one appears
      setTimeout(async () => { await A.flush().catch(() => { }); await A.read().catch(() => { }); if (!w.isDestroyed()) w.close(); done(true); }, 1500);
    };
    W = { w, cancel: () => end(false), back: () => { if (g.navigationHistory.canGoBack()) g.navigationHistory.goBack(); }, retry: () => { go('opening'); load(failed || startUrl(add, hl)); }, hello: tell,
      ways: () => { if (!ended) go('blocked'); }, pair: () => end(false, 'pair'), file: () => end(false, 'file') };
    fit(); w.on('resize', fit);
    w.once('ready-to-show', () => { if (!hidden) w.show(); });
    w.on('closed', () => { W = null; clearInterval(tick); if (!g.isDestroyed()) g.close(); if (!ended) { ended = true; done(false); } });
    basics(w.webContents); basics(g);
    w.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
    w.webContents.on('will-navigate', e => e.preventDefault());
    // Help, Privacy and Terms open in the browser; the sign-in itself stays here (it goes through Google's country domains
    // and, for a work or school account, that place's own page). Links to other apps are ignored
    g.setWindowOpenHandler(({ url }) => { if (/^https:\/\//.test(url)) shell.openExternal(url); return { action: 'deny' }; });
    g.on('will-navigate', (e, url) => { if (!/^https?:\/\//.test(url)) e.preventDefault(); });
    g.on('did-start-loading', () => { busy = true; tell(); });
    g.on('did-stop-loading', () => { busy = false; tell(); });
    // YouTube's front page isn't shown on the way out; a question of YouTube's own (its cookie notice) is
    g.on('did-navigate', () => { failed = ''; if (ended) return; const u = g.getURL(); if (refused(u)) return go('blocked'); if (phase !== 'finishing') shown = Date.now(); go(onYouTube(u) && !/^consent\./.test(hostOf(u)) && !slow ? 'finishing' : 'page'); });
    g.on('did-navigate-in-page', () => { if (!ended && phase === 'page' && refused(g.getURL())) go('blocked'); else tell(); });
    g.on('did-fail-load', (e, code, text, url, main) => { if (main && code !== -3 && !ended) { failed = url || failed; go('error'); } });
    let asking = false;
    const look = async () => {
      if (ended || asking || g.isDestroyed()) return; asking = true;
      try {
        await A.read();
        const p = progress(st, { url: g.getURL(), signed: A.signedIn(), google: !add && await A.google(), now: Date.now() });
        if (ended) return;
        if (p === 'done') end(true);
        else if (p === 'hand') load(handoff(hl));
        // on YouTube for 8 seconds and still not signed in: it is asking something, so show it
        else if (phase === 'finishing' && Date.now() - shown > 8000) { slow = true; go('page'); }
      } catch (e) { /* asked again in a second */ } finally { asking = false; }
    };
    tick = setInterval(look, 1000);
    w.loadURL(base() + '/signin.html');
    // someone asking to sign in isn't signed in: a session YouTube no longer takes would otherwise pass for a new one
    if (!add) await A.clear().catch(() => { });
    if (!ended) load(startUrl(add, hl));
  };
}

// everything main.js needs: el = require('electron'); told(ok, more) after the window closes; other(way, more) when
// 'pair' or 'file' was picked there instead; moved() when the account changes
function setup(el, { dir, base, preload, icon, hidden, basics, parent, told, other, moved }) {
  const ses = el.session.fromPartition('persist:youtube');
  // Google refuses to sign in inside an app's own browser: this window gives the name of the browser it is built from
  ses.setUserAgent(`Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/${process.versions.chrome.split('.')[0]}.0.0.0 Safari/537.36`);
  ses.setPermissionRequestHandler((wc, perm, cb) => cb(false));
  ses.on('will-download', e => e.preventDefault());
  const A = account({ ses, file: path.join(dir, 'youtube.json') }), open = win(el, A, { base, preload, icon, hidden });
  const start = (add, lang) => {
    if (!parent()) return;
    open({ ses, parent: parent(), add, lang, basics, done: (ok, way) => { if (ok && !add) A.set('0', ''); if (way) other(way, add); else if (ok || !add) told(ok, add); } }).catch(() => { });
  };
  return {
    ready: () => A.read().catch(() => { }),
    signedIn: A.signedIn, headers: A.headers,
    act(op, body) {
      if (op === 'in') start(false, body);
      else if (op === 'add') start(true, body);
      else if (op === 'out') { A.clear().catch(() => { }); moved(false); }
      else if (op === 'set') { let a = []; try { a = JSON.parse(body); } catch (e) { return false; } if (A.set(a[0], a[1])) moved(true); }
      else return false;
      return true;
    },
  };
}

module.exports = { setup, account, headersFor, withHeaders, fetchSigned, progress, startUrl, handoff, onYouTube, refused, win, signedIn };
