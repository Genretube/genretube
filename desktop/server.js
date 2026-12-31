// genretube for Windows: the pages and the engine are served to the app's window from 127.0.0.1 only.
// The engine (android/gt-native.js, the same file the phone runs) answers /api/... inside the page and reaches YouTube
// through /__prep + /__http/<id> here, the way it goes through MainActivity's relay on the phone.
// Only the app's own window can use it: every request must name this server as its host, and /__prep needs the
// secret the window was given.
'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { fetchSigned } = require('./ytsign');

const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.ico': 'image/x-icon', '.gif': 'image/gif',
};
const ENGINE = ['gt-slopmodel.js', 'gt-slopscore.js', 'gt-judge.js', 'gt-music.js', 'gt-native.js'];

// where files come from: the packed www folder in the app, the repo's folders while developing
function roots(base, packed) {
  const www = path.join(base, 'www');
  if (packed) {
    // the phone's files that are the same as the app's own are packed once (pack-www.js): p/<that> is the top one
    let same = new Set(); try { same = new Set(JSON.parse(fs.readFileSync(path.join(www, 'p-same.json'), 'utf8'))); } catch (e) { }
    return { find: n => path.join(www, n.startsWith('p/') && same.has(n.slice(2)) ? n.slice(2) : n) };
  }
  const repo = path.resolve(base, '..');
  const DESK = path.join(repo, 'mocks/desktop'), APP = path.join(repo, 'app'), AND = path.join(repo, 'android');
  const WWW = path.join(AND, 'app/src/main/assets/www');
  return {
    find(n) {
      // p/<file>: the phone's own web app, exactly as it ships. Desktop pages run its Home, Feed and genre logic
      // out of sight and only draw the result, so both apps decide what to show with the same code
      if (n.startsWith('p/')) return path.join(WWW, n.slice(2));
      if (ENGINE.includes(n)) return path.join(AND, n);
      if (n === 'gt-slopmodel.json') return path.join(repo, 'catalog/slop_model.json');
      for (const b of [DESK, APP, WWW]) { const p = path.join(b, n); if (fs.existsSync(p)) return p; }
      return path.join(DESK, n);
    },
  };
}

// sign: the optional YouTube sign-in (ytsign.js); win: the word the app's own windows send with every request (main.js)
function start({ base, packed, version, country, downloads, dlDir, sign, win, onReady }) {
  const R = roots(base, packed);
  // the app's own downloads (songs and videos to play with no connection), kept in the app's data folder
  const DL = downloader(dlDir || path.join(require('os').tmpdir(), 'genretube-dl'));
  const SECRET = crypto.randomBytes(18).toString('hex');
  const PREP = new Map();
  let host = '';
  const cc = /^[A-Z]{2}$/.test(country || '') ? country : 'US';
  // what MainActivity gives every page: the GTNative bridge and the engine's scripts. Only what this app really does is
  // on it (the relay, a few answers, saving a file to Downloads), so a page offers the rest its own way or not at all
  const shim = `<script>(function(){function dl(op,b){try{var x=new XMLHttpRequest();x.open('POST','/__dl?op='+op,false);x.setRequestHeader('X-GT','${SECRET}');x.send(b);return x.status===200?x.responseText:''}catch(e){return ''}}` +
    `function lg(){try{return GTLang.cur}catch(e){return 'en'}}function ac(op,b){try{var x=new XMLHttpRequest();x.open('POST','/__acct?op='+op,false);x.setRequestHeader('X-GT','${SECRET}');x.send(b||'');return x.status===200?x.responseText:''}catch(e){return ''}}` +
    `var base={prep:function(id,m,u,h,b){var x=new XMLHttpRequest();` +
    `x.open('POST','/__prep',false);x.setRequestHeader('X-GT','${SECRET}');x.send(JSON.stringify([id,m,u,h,b]));},` +
    `version:function(){return '${version}'},uiScale:function(){return 1},vpWidth:function(){return innerWidth},` +
    // the optional YouTube sign-in, as on the phone. A page can ask whether you're signed in; it never gets the session
    (sign ? `signedIn:function(){return ac('is')==='1'},signIn:function(){ac('in',lg())},addAccount:function(){ac('add',lg())},signOut:function(){ac('out')},setAccount:function(u,p){ac('set',JSON.stringify([u,p]))},` : `signedIn:function(){return false},signIn:null,`) +
    `unmetered:function(){return true},` +
    // downloads, as on the phone: started, listed and removed here, played from /dl/<id>/<file>
    `dlStart:function(j){return dl('start',j)||'{"error":"The download didn\\u2019t start"}'},dlList:function(){return dl('list','')||'[]'},` +
    `dlPut:function(i,n,t){return dl('put',JSON.stringify([i,n,t]))==='true'},dlDelete:function(i){dl('del',String(i))},` +
    `saveText:function(n,t){try{var x=new XMLHttpRequest();x.open('POST','/__save?n='+encodeURIComponent(n),false);x.setRequestHeader('X-GT','${SECRET}');x.send(String(t));return x.status===200?x.responseText:''}catch(e){return ''}}};` +
    `window.GTNative=base;window.GT_DESKTOP=1;window.GT_WINCC='${cc}';` +
    // the engine takes the country from the locale: here it is the country set in Windows
    // (or the one picked in Settings)
    `var cc='${cc}';try{var p=JSON.parse(localStorage.getItem('gt.d.prefs')||'{}');if(/^[A-Z]{2}$/.test(p.country||''))cc=p.country}catch(e){}` +
    `var R=Intl.DateTimeFormat.prototype.resolvedOptions;Intl.DateTimeFormat.prototype.resolvedOptions=function(){var o=R.call(this);o.locale='en-'+cc;return o};` +
    `})();</script>`;
  // gt-native.js says it is the phone, whose player fetches YouTube's files itself; here they come through media() below
  const tags = shim + ENGINE.map(s => `<script src="/${s}"></script>`).join('') + '<script>window.GT_PHONE=false</script>';

  const send = (res, code, body, type = 'text/plain; charset=utf-8') => {
    if (res.headersSent || res.destroyed) return;
    res.writeHead(code, { 'Content-Type': type, 'Cache-Control': 'no-store', 'Content-Length': Buffer.byteLength(body), 'X-Content-Type-Options': 'nosniff' });
    res.end(body);
  };

  async function relay(res, r) {
    const [m, u, h, b, own] = r;
    let hd = {}, auth = false;
    try { hd = JSON.parse(h || '{}') || {}; } catch (e) { }
    // X-GT-Auth: the engine asks for this one signed in (ytsign.js adds the session, only for YouTube's own addresses)
    for (const k of Object.keys(hd)) { const l = k.toLowerCase(); if (l === 'x-gt-auth') auth = !!sign && own; if (l === 'x-gt-auth' || l === 'host') delete hd[k]; }
    try {
      const url = new URL(u);
      if (url.protocol !== 'https:' && url.protocol !== 'http:') return send(res, 400, 'bad address');
      const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 60000);
      const opt = { method: m || 'GET', headers: hd, body: b && m !== 'GET' && m !== 'HEAD' ? b : undefined, signal: ctl.signal, redirect: 'follow' };
      const go = () => auth ? fetchSigned(url, opt, sign.headers) : fetch(url, opt);
      let out = await go();
      // YouTube's channel feeds now and then answer 500/503 for a moment: a GET is asked again twice before giving up
      for (let i = 0; i < 2 && (!m || m === 'GET') && [500, 502, 503, 504].includes(out.status); i++) {
        await out.arrayBuffer().catch(() => { });   // frees the connection
        await new Promise(ok => setTimeout(ok, 350 * (i + 1) + Math.random() * 250));
        out = await go();
      }
      const data = Buffer.from(await out.arrayBuffer());
      clearTimeout(t);
      send(res, out.status >= 200 && out.status < 300 || out.status >= 400 ? out.status : 502, data, 'application/octet-stream');
    } catch (e) {
      send(res, 599, String(e && e.message || e));
    }
  }

  // who made each Short: YouTube's search cards for Shorts don't say, its watch data does. {id: {cid, ch}}
  async function owners(res, ids) {
    const one = async vid => {
      try {
        const r = await fetch('https://www.youtube.com/youtubei/v1/next?prettyPrint=false', {
          method: 'POST', headers: { 'Content-Type': 'application/json', 'User-Agent': 'Mozilla/5.0' },
          body: JSON.stringify({ context: { client: { clientName: 'WEB', clientVersion: '2.20251201.01.00', hl: 'en', gl: cc } }, videoId: vid }),
        });
        const j = await r.json();
        let o = null;
        (function walk(x) { if (o || !x || typeof x !== 'object') return; if (x.videoOwnerRenderer) { o = x.videoOwnerRenderer; return; } for (const k in x) walk(x[k]); })(j);
        if (!o) return [vid, null];
        const cid = o.navigationEndpoint && o.navigationEndpoint.browseEndpoint && o.navigationEndpoint.browseEndpoint.browseId;
        const ch = o.title && (o.title.simpleText || (o.title.runs || []).map(x => x.text).join(''));
        return [vid, { cid, ch }];
      } catch (e) { return [vid, null]; }
    };
    const list = ids.split(',').filter(i => /^[\w-]{11}$/.test(i)).slice(0, 30);
    const out = Object.fromEntries(await Promise.all(list.map(one)));
    send(res, 200, JSON.stringify(out), MIME['.json']);
  }

  // the sign-in is for the app's own windows only: another program on this PC could read a page here, but doesn't have the word
  const mine = req => !!win && req.headers['x-gt-win'] === win;
  const srv = http.createServer((req, res) => {
    // only this app's pages: a page from anywhere else (a website pointing at 127.0.0.1) has another host or no secret
    if (req.headers.host !== host) return send(res, 403, '');
    const u = new URL(req.url, 'http://' + host);
    const p = decodeURIComponent(u.pathname);
    if (req.method === 'POST' && p === '/__prep') {
      if (req.headers['x-gt'] !== SECRET) return send(res, 403, '');
      let body = '';
      req.on('data', c => { body += c; if (body.length > 4e6) req.destroy(); });
      req.on('end', () => {
        try { const [i, m, url, h, b] = JSON.parse(body); PREP.set(String(i), [m, url, h, b, mine(req)]); setTimeout(() => PREP.delete(String(i)), 120000); send(res, 200, 'ok'); }
        catch (e) { send(res, 400, 'bad'); }
      });
      return;
    }
    // GTNative's sign-in: is anyone signed in, open Google's page, another account, sign out, which channel to use
    if (req.method === 'POST' && p === '/__acct') {
      if (!sign || req.headers['x-gt'] !== SECRET || !mine(req)) return send(res, 403, '');
      let body = '';
      req.on('data', c => { body += c; if (body.length > 1000) req.destroy(); });
      req.on('end', () => {
        const op = u.searchParams.get('op');
        if (op === 'is') return send(res, 200, sign.signedIn() ? '1' : '0');
        send(res, sign.act(op, body) ? 200 : 400, '');
      });
      return;
    }
    // GTNative.saveText: a backup or an export, written to Downloads\genretube as on the phone; answers where it went
    if (req.method === 'POST' && p === '/__save') {
      if (req.headers['x-gt'] !== SECRET) return send(res, 403, '');
      const n = path.basename(u.searchParams.get('n') || '').replace(/[^\w.\- ]/g, '_');
      if (!n || n.startsWith('.') || !downloads) return send(res, 400, '');
      const chunks = []; let size = 0;
      req.on('data', c => { size += c.length; if (size > 64e6) req.destroy(); else chunks.push(c); });
      req.on('end', () => {
        try {
          const dir = path.join(downloads, 'genretube'); fs.mkdirSync(dir, { recursive: true });
          const f = path.join(dir, n); fs.writeFileSync(f, Buffer.concat(chunks)); send(res, 200, f);
        } catch (e) { send(res, 500, ''); }
      });
      return;
    }
    // GTNative's downloads: start one, the list, a small file kept with one (captions, lyrics), remove one
    if (req.method === 'POST' && p === '/__dl') {
      if (req.headers['x-gt'] !== SECRET) return send(res, 403, '');
      let body = '';
      req.on('data', c => { body += c; if (body.length > 4e6) req.destroy(); });
      req.on('end', () => {
        try {
          const op = u.searchParams.get('op');
          if (op === 'start') return send(res, 200, JSON.stringify(DL.start(JSON.parse(body))), MIME['.json']);
          if (op === 'list') return send(res, 200, JSON.stringify(DL.list()), MIME['.json']);
          if (op === 'put') { const [i, n, t] = JSON.parse(body); return send(res, 200, String(DL.put(i, n, t))); }
          if (op === 'del') { DL.del(body); return send(res, 200, 'ok'); }
          send(res, 400, '');
        } catch (e) { send(res, 400, JSON.stringify({ error: String(e && e.message || e) }), MIME['.json']); }
      });
      return;
    }
    if (p.startsWith('/dl/')) return DL.serve(req, res, p);
    // the Music page asks for its sound and album art on this port (as from the phone's server): the same proxy answers
    // a radio station or an audiobook chapter, from its own server (as MainActivity.stream on the phone), and the song it says is on
    if (p === '/api/stream') return station(req, res, u.searchParams.get('u') || '');
    if (p === '/__radio') return send(res, 200, JSON.stringify(RADIO), MIME['.json']);
    if (p === '/api/media') return mediaReq ? mediaReq(req, res, true) : send(res, 503, '');
    if (req.method !== 'GET' && req.method !== 'HEAD') return send(res, 405, '');
    if (p.startsWith('/__http/')) {
      const r = PREP.get(p.slice(8));
      PREP.delete(p.slice(8));
      if (!r) return send(res, 404, '{"error":"no such request"}', MIME['.json']);
      return relay(res, r);
    }
    if (p === '/__owner') return owners(res, u.searchParams.get('ids') || '');
    const name = p.replace(/^\/+/, '') || 'home.html';
    if (name.includes('..') || path.isAbsolute(name)) return send(res, 404, '');
    const f = R.find(name);
    // GT_LOGFILES=<file>: every file the pages ask for (pack-www.js leaves out pictures nothing asks for)
    if (process.env.GT_LOGFILES) fs.appendFile(process.env.GT_LOGFILES, name + '\n', () => {});
    fs.readFile(f, (err, buf) => {
      if (err) return send(res, 404, '');
      const ext = path.extname(f).toLowerCase();
      if (ext === '.html') {
        let s = buf.toString('utf8');
        // a page that needs nothing from YouTube (the mini player's pill) gets no engine
        if (/<html[^>]*\sdata-noengine/.test(s.slice(0, 200))) return send(res, 200, s, MIME['.html']);
        const i = s.indexOf('<head>');
        // a phone page the desktop runs out of sight (?run=1) works out what to show and nothing else: no video or sound
        const run = name.startsWith('p/') && u.searchParams.get('run') === '1'
          ? '<script>window.GT_RUN=1;HTMLMediaElement.prototype.play=function(){return Promise.resolve()};HTMLMediaElement.prototype.load=function(){};</script>' : '';
        // a phone page shown inside a desktop page (?desk=1: Music): the phone's page and features as they are, with the
        // desktop's window around it (the desktop page) and the desktop's look on top (desk-mframe.css)
        const desk = name.startsWith('p/') && u.searchParams.get('desk') === '1'
          ? '<script>window.GT_DESK=(function(){try{return parent!==window&&parent.gtDesk||null}catch(e){return null}})();document.documentElement.classList.add("desk")</script><link rel="stylesheet" href="/desk-mframe.css">' : '';
        s = i >= 0 ? s.slice(0, i + 6) + run + tags + desk + s.slice(i + 6) : run + tags + desk + s;
        return send(res, 200, s, MIME['.html']);
      }
      send(res, 200, buf, MIME[ext] || 'application/octet-stream');
    });
  });
  srv.keepAliveTimeout = 30000;
  // a fixed port: the page's saved data (follows, history, lists) belongs to its address, so the address must not change
  let port = 48517;
  srv.on('error', e => { if (e.code === 'EADDRINUSE' && port < 48530) srv.listen(++port, '127.0.0.1'); else throw e; });
  srv.on('listening', () => { host = '127.0.0.1:' + srv.address().port; media(srv.address().port + 1); onReady('http://' + host); });
  srv.listen(port, '127.0.0.1');
  return srv;
}

// The player's sound and picture, on the next port up (gt-engine.js asks there, as with the phone's server).
// YouTube's files come with no CORS for this address, and YouTube throttles an open-ended download (bytes=0-,
// what a <video> asks for) to about 200 KB/s: so one continuous answer is built here from bounded pieces,
// a small first one for a quick start, then bigger ones. Only YouTube's files and pictures, only on this computer.
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36';
const VIS_UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 15_7_3) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Safari/605.1.15';
const IOS_UA = 'com.google.ios.youtube/20.10.4 (iPhone16,2; U; CPU iOS 18_3_2 like Mac OS X;)';
const VR_UA = 'com.google.android.apps.youtube.vr.oculus/1.60.19 (Linux; U; Android 12L; eureka-user Build/SQ3A.220605.009.A1) gzip';
/* Radio and audiobooks: played through this server, because the sound engine needs a header the stations don't send. https
   only, redirects followed one at a time. A station that names its songs puts the words inside the stream, after every
   `icy-metaint` bytes: they are taken out here and kept in RADIO for the page (/__radio). */
const RADIO = { u: '', t: '' };
async function station(req, res, asked) {
  const end0 = code => { if (!res.headersSent) res.writeHead(code, { 'Access-Control-Allow-Origin': '*' }); res.end(); };
  if (req.method !== 'GET' && req.method !== 'HEAD') return end0(405);
  const ok = s => { try { const x = new URL(s); return x.protocol === 'https:' && !/^(localhost|127\.|10\.|192\.168\.|169\.254\.|172\.(1[6-9]|2\d|3[01])\.|0\.|\[)/i.test(x.hostname) ? x : null; } catch (e) { return null; } };
  let url = ok(asked), up = null; if (!url) return end0(400);
  const ctl = new AbortController(), slow = setTimeout(() => ctl.abort(), 15000); res.on('close', () => ctl.abort());
  const h = { 'User-Agent': 'genretube', 'Icy-MetaData': '1' }; if (req.headers.range) h.Range = req.headers.range;
  try {
    for (let hop = 0; hop < 6; hop++) {
      up = await fetch(url, { headers: h, redirect: 'manual', signal: ctl.signal });
      if (up.status < 300 || up.status >= 400) break;
      const to = up.headers.get('location'); if (up.body) up.body.cancel().catch(() => { });
      url = to && ok(new URL(to, url).href); if (!url) { clearTimeout(slow); return end0(400); }
    }
  } catch (e) { clearTimeout(slow); return end0(502); }
  clearTimeout(slow);
  let type = (up.headers.get('content-type') || 'audio/mpeg').split(';')[0].trim().toLowerCase();
  if (type === 'audio/aacp' || type === 'audio/x-aac') type = 'audio/aac';
  else if (!/^(audio|image)\//.test(type) && type !== 'application/ogg') type = 'audio/mpeg';
  const o = { 'Content-Type': type, 'Access-Control-Allow-Origin': '*', 'Access-Control-Expose-Headers': 'Content-Range, Content-Length, Accept-Ranges', 'Cache-Control': 'no-store' };
  const every = +(up.headers.get('icy-metaint') || 0) || 0;
  for (const k of every ? [] : ['content-range', 'accept-ranges', 'content-length']) { const v = up.headers.get(k); if (v) o[k] = v; }
  res.writeHead(up.status, o);
  if (req.method === 'HEAD' || !up.body) { ctl.abort(); return res.end(); }
  const write = async b => { if (b.length && !res.write(b)) await new Promise(go => { res.once('drain', go); res.once('close', go); }); };
  const words = b => {
    let s; try { s = new TextDecoder('utf-8', { fatal: true }).decode(b); } catch (e) { s = b.toString('latin1'); }
    const m = /StreamTitle='([\s\S]*?)';/.exec(s); if (m) { RADIO.u = asked; RADIO.t = m[1].trim(); }
  };
  let left = every, need = -1, got = [];   // bytes of sound until the next words; bytes of words still to come (-1: none)
  try {
    for await (const c of up.body) {
      let b = Buffer.from(c);
      if (!every) { await write(b); continue; }
      while (b.length) {
        if (left > 0) { const n = Math.min(left, b.length); await write(b.subarray(0, n)); b = b.subarray(n); left -= n; continue; }
        if (need < 0) { need = b[0] * 16; b = b.subarray(1); got = []; if (!need) { need = -1; left = every; } continue; }
        const n = Math.min(need, b.length); got.push(b.subarray(0, n)); b = b.subarray(n); need -= n;
        if (!need) { words(Buffer.concat(got)); need = -1; left = every; }
      }
    }
  } catch (e) { /* the player closed it, or the station did */ }
  res.end();
}
let mediaReq = null;
function media(port) {
  // own: asked on the page's port, whose server has checked the address already
  mediaReq = async (req, res, own) => {
    const end0 = (code, msg) => { if (!res.headersSent) res.writeHead(code, { 'Access-Control-Allow-Origin': '*' }); res.end(msg || ''); };
    const u0 = new URL(req.url, 'http://127.0.0.1');
    if ((!own && req.headers.host !== '127.0.0.1:' + port) || u0.pathname !== '/api/media') return end0(404);
    // the player asks for byte ranges from the app's page (another port): the browser may check first
    if (req.method === 'OPTIONS') { res.writeHead(204, { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'GET, HEAD', 'Access-Control-Allow-Headers': 'Range', 'Access-Control-Max-Age': '600' }); return res.end(); }
    if (req.method !== 'GET' && req.method !== 'HEAD') return end0(404);
    let url; try { url = new URL(u0.searchParams.get('u') || ''); } catch (e) { return end0(400); }
    // YouTube's media files, and its pictures (Music reads album art's colours, which needs them from this address)
    if (url.protocol !== 'https:' || !/\.(googlevideo|ytimg|ggpht|googleusercontent)\.com$/.test(url.hostname)) return end0(400, 'only YouTube media');
    const m = /bytes=(\d+)-(\d*)/.exec(req.headers.range || '');
    const start = m ? +m[1] : 0, end = m && m[2] ? +m[2] : null;
    const ctl = new AbortController(); res.on('close', () => ctl.abort());
    // YouTube slows a media file to a crawl (or refuses it) when it is fetched under another app than the one that asked
    // for the link, so each link is fetched as the client named in it, as on the phone (MainActivity.uaFor); the Quest
    // client's links are cut off when asked for more than 512 KB at once
    const cl = (/[?&]c=([A-Z_]+)/.exec(url.search) || [])[1] || '';
    const ua = cl === 'IOS' ? IOS_UA : cl === 'ANDROID_VR' ? VR_UA : cl === 'VISIONOS' ? VIS_UA : UA, cap = cl === 'ANDROID_VR' ? 512 * 1024 : 8 * 1024 * 1024;
    const piece = (a, b) => fetch(url, { headers: { 'User-Agent': ua, Range: `bytes=${a}-${b}` }, signal: ctl.signal, redirect: 'follow' });
    let up;
    try { up = await piece(start, end == null ? start + 512 * 1024 - 1 : Math.min(end, start + 512 * 1024 - 1)); }
    catch (e) { return end0(502); }
    if (!up.ok) return end0(up.status);
    const tm = /\/(\d+)$/.exec(up.headers.get('content-range') || ''), total = tm ? +tm[1] : null;
    const last = total ? (end == null ? total - 1 : Math.min(end, total - 1)) : null;
    const h = { 'Content-Type': up.headers.get('content-type') || 'application/octet-stream', 'Accept-Ranges': 'bytes', 'Access-Control-Allow-Origin': '*', 'Access-Control-Expose-Headers': 'Content-Range, Content-Length', 'Cache-Control': 'private, max-age=3600' };
    if (total) { if (m) h['Content-Range'] = `bytes ${start}-${last}/${total}`; h['Content-Length'] = String(last - start + 1); }
    res.writeHead(m ? 206 : 200, h);
    if (req.method === 'HEAD') { ctl.abort(); return res.end(); }
    let pos = start, size = 2 * 1024 * 1024;
    try {
      for (;;) {
        for await (const c of up.body) {
          if (!res.write(c)) await new Promise(ok => { res.once('drain', ok); res.once('close', ok); });
          pos += c.length;
        }
        if (!total || pos > last || res.destroyed) break;
        up = await piece(pos, Math.min(last, pos + Math.min(size, cap) - 1));
        if (!up.ok) break;
        size = Math.min(size * 2, cap);
      }
    } catch (e) { /* the player seeked or closed: it asks again from the new place */ }
    res.end();
  };
  const ms = http.createServer((req, res) => mediaReq(req, res, false));
  ms.keepAliveTimeout = 30000;
  ms.on('error', () => { });   // taken: the player falls back to YouTube's own addresses
  ms.listen(port, '127.0.0.1');
}

// Downloads, kept as the phone keeps them (DlService.java): each in its own folder with meta.json (what it is, how far it
// got) and its files: the sound (a.webm or a.m4a), for a video the picture too (v.*), captions and lyrics (c-*.json),
// thumb.jpg. Two at a time, in 4 MB pieces (YouTube throttles one open-ended download), carrying on from where a
// piece stopped; refused for a moment (HTTP 403), it waits and asks again, then leaves it to the engine to get new
// addresses. Started again after the app was closed, a half-done one carries on from its .part file.
function downloader(root) {
  const JOBS = new Map(), LINE = [], CHUNK = 4 * 1024 * 1024;
  let busy = 0;
  const okId = id => /^[\w-]{11}$/.test(String(id || ''));
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const rd = f => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { return null; } };
  const wr = (f, o) => { const t = f + '.tmp'; fs.writeFileSync(t, typeof o === 'string' ? o : JSON.stringify(o)); fs.renameSync(t, f); };
  const txt = f => { try { return fs.readFileSync(f, 'utf8'); } catch (e) { return ''; } };
  const rm = f => { try { fs.unlinkSync(f); } catch (e) { } };
  const status = j => Object.assign({ id: j.id, state: j.state, done: j.done, total: j.total, pct: j.total ? Math.round(100 * j.done / j.total) : 0 }, j.err ? { err: j.err } : {});
  const piece = (url, a, b) => fetch(url, { headers: { 'User-Agent': UA, Range: `bytes=${a}-${b}` }, redirect: 'follow' });
  const drain = async r => { try { await r.arrayBuffer(); } catch (e) { } };
  async function size(url) {
    for (let i = 1; ; i++) {
      const r = await piece(url, 0, 0);
      await drain(r);
      if (r.status === 403 && i <= 3) { await sleep(3000 * i); continue; }
      if (r.status >= 400) throw new Error('HTTP ' + r.status);
      const m = /\/(\d+)\s*$/.exec(r.headers.get('content-range') || '');
      if (m) return +m[1];
      const l = +r.headers.get('content-length'); if (l > 1) return l;
      throw new Error('unknown size');
    }
  }
  function start(spec) {
    const id = spec && spec.id;
    if (!okId(id)) return { error: 'bad id' };
    const old = JOBS.get(id);
    if (old && (old.state === 'downloading' || old.state === 'queued')) return status(old);
    const parts = (spec.parts || []).filter(x => x && /^[va]\.\w{2,5}$/.test(x.name) && /^https:\/\//.test(x.url || ''));
    if (!parts.length) return { error: 'YouTube gave no files for this' };
    const dir = path.join(root, id); fs.mkdirSync(dir, { recursive: true });
    const names = parts.map(x => x.name);
    // a download again in another quality: the old files go
    for (const n of fs.readdirSync(dir)) if (/^[va]\./.test(n) && !names.includes(n.replace(/\.(part|fid)$/, ''))) rm(path.join(dir, n));
    const meta = Object.assign({}, spec.meta || {}, { id, state: 'downloading', parts: parts.length, files: names });
    const om = rd(path.join(dir, 'meta.json')); meta.at = (om && om.at) || meta.at || Date.now();   // keeps its place in the list
    wr(path.join(dir, 'meta.json'), meta);
    const j = { id, parts, thumb: spec.thumb || '', done: 0, total: 0, state: 'queued', err: '', cancel: false };
    JOBS.set(id, j); LINE.push(j); pump();
    return status(j);
  }
  function pump() {
    while (busy < 2 && LINE.length) {
      const j = LINE.shift(); if (j.cancel) continue;
      busy++; run(j).finally(() => { busy--; pump(); });
    }
  }
  async function run(j) {
    const dir = path.join(root, j.id);
    try {
      j.state = 'downloading';
      const sizes = [];
      // sizes first, so the progress covers every file
      for (const x of j.parts) {
        const fin = path.join(dir, x.name);
        sizes.push(fs.existsSync(fin) && String(x.fid || '') === txt(fin + '.fid') ? fs.statSync(fin).size : await size(x.url));
      }
      j.total = sizes.reduce((a, b) => a + Math.max(0, b), 0);
      let base = 0;
      for (let i = 0; i < j.parts.length; i++) {
        const x = j.parts[i], fin = path.join(dir, x.name), part = fin + '.part', fid = String(x.fid || '');
        // a file (or half of one) is kept only if it is the same stream: a retry or a new quality can pick another
        if (fid !== txt(fin + '.fid')) { rm(part); rm(fin); fs.writeFileSync(fin + '.fid', fid); }
        if (fs.existsSync(fin)) { base += fs.statSync(fin).size; j.done = base; continue; }
        let have = fs.existsSync(part) ? fs.statSync(part).size : 0;
        const sz = sizes[i], fd = fs.openSync(part, 'a');
        try {
          let tries = 0, refused = 0;
          while (have < sz) {
            if (j.cancel) throw new Error('cancelled');
            const end = Math.min(sz - 1, have + CHUNK - 1), before = have;
            let r;
            try { r = await piece(x.url, have, end); }
            catch (e) { if (++tries > 5) throw e; await sleep(1000 * tries); continue; }
            if (r.status !== 206) {
              await drain(r);
              if (r.status === 403 && ++refused <= 4) { await sleep(3000 * refused); continue; }
              throw new Error('HTTP ' + r.status);
            }
            refused = 0;
            try {
              for await (const c of r.body) {
                if (j.cancel) throw new Error('cancelled');
                const b = Buffer.from(c); fs.writeSync(fd, b); have += b.length; j.done = base + have;
              }
            } catch (e) { if (j.cancel || ++tries > 5) throw e; await sleep(1000 * tries); }   // a dropped connection: on from here
            if (have === before && ++tries > 5) throw new Error('no data');
          }
        } finally { fs.closeSync(fd); }
        fs.renameSync(part, fin); base += sz;
      }
      if (/^https:\/\/(i\.ytimg\.com|lh3\.googleusercontent\.com|yt3\.googleusercontent\.com)\//.test(j.thumb)) {
        try { const r = await fetch(j.thumb, { headers: { 'User-Agent': UA } }); if (r.ok) fs.writeFileSync(path.join(dir, 'thumb.jpg'), Buffer.from(await r.arrayBuffer())); } catch (e) { /* no picture */ }
      }
      const meta = rd(path.join(dir, 'meta.json')) || { id: j.id };
      Object.assign(meta, { state: 'done', bytes: base, done_at: Date.now() });
      wr(path.join(dir, 'meta.json'), meta);
      j.state = 'done'; JOBS.delete(j.id);
    } catch (e) {
      if (j.cancel) { try { fs.rmSync(dir, { recursive: true, force: true }); } catch (x) { } JOBS.delete(j.id); return; }
      j.state = 'failed'; j.err = String((e && e.message) || e);
      const meta = rd(path.join(dir, 'meta.json'));
      if (meta) { meta.state = 'failed'; meta.err = j.err; try { wr(path.join(dir, 'meta.json'), meta); } catch (x) { } }
    }
  }
  // everything downloaded or downloading: the saved details of each, with live progress for the running ones
  function list() {
    let ds = []; try { ds = fs.readdirSync(root); } catch (e) { return []; }
    const out = [];
    for (const d of ds) {
      const m = rd(path.join(root, d, 'meta.json')); if (!m) continue;
      const j = JOBS.get(d);
      if (j) { const s = status(j); Object.assign(m, { state: s.state, pct: s.pct, done: j.done, total: j.total }); if (s.err) m.err = s.err; }
      else if (m.state === 'downloading') { m.state = 'failed'; m.err = 'stopped'; }   // the app closed mid-way: it carries on from there
      if (m.state === 'done') m.pct = 100;
      out.push(m);
    }
    return out;
  }
  function put(id, name, text) {
    if (!okId(id) || !/^c-[\w.-]{1,60}\.json$/.test(String(name || '')) || typeof text !== 'string' || text.length > 3e6) return false;
    const dir = path.join(root, id);
    try { fs.mkdirSync(dir, { recursive: true }); wr(path.join(dir, name), text); return true; } catch (e) { return false; }
  }
  function del(id) {
    id = String(id || '').trim(); if (!okId(id)) return;
    const j = JOBS.get(id); if (j) { j.cancel = true; JOBS.delete(id); }
    try { fs.rmSync(path.join(root, id), { recursive: true, force: true }); } catch (e) { }
  }
  const TYPE = { '.webm': 'webm', '.m4a': 'audio/mp4', '.mp4': 'video/mp4', '.jpg': 'image/jpeg', '.json': 'application/json; charset=utf-8' };
  function serve(req, res, p) {
    const m = /^\/dl\/([\w-]{11})\/([\w-]+\.(webm|m4a|mp4|jpg|json))$/.exec(p);
    const end0 = c => { res.writeHead(c); res.end(); };
    if (!m || (req.method !== 'GET' && req.method !== 'HEAD')) return end0(404);
    const f = path.join(root, m[1], m[2]);
    let st; try { st = fs.statSync(f); } catch (e) { return end0(404); }
    const ext = '.' + m[3], type = ext === '.webm' ? (m[2].startsWith('v.') ? 'video/webm' : 'audio/webm') : TYPE[ext];
    const r = /bytes=(\d*)-(\d*)/.exec(req.headers.range || '');
    let a = 0, b = st.size - 1;
    if (r) {
      if (r[1] === '' && r[2]) a = Math.max(0, st.size - +r[2]);
      else { a = +r[1] || 0; if (r[2]) b = Math.min(+r[2], st.size - 1); }
      if (a > b || a >= st.size) { res.writeHead(416, { 'Content-Range': `bytes */${st.size}` }); return res.end(); }
    }
    const h = { 'Content-Type': type, 'Content-Length': String(b - a + 1), 'Accept-Ranges': 'bytes', 'Cache-Control': 'no-store', 'Access-Control-Allow-Origin': '*' };
    if (r) h['Content-Range'] = `bytes ${a}-${b}/${st.size}`;
    res.writeHead(r ? 206 : 200, h);
    if (req.method === 'HEAD') return res.end();
    fs.createReadStream(f, { start: a, end: b }).on('error', () => res.destroy()).pipe(res);
  }
  return { start, list, put, del, serve };
}

module.exports = { start };
