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

function start({ base, packed, version, country, downloads, onReady }) {
  const R = roots(base, packed);
  const SECRET = crypto.randomBytes(18).toString('hex');
  const PREP = new Map();
  let host = '';
  const cc = /^[A-Z]{2}$/.test(country || '') ? country : 'US';
  // what MainActivity gives every page: the GTNative bridge and the engine's scripts. Only what this app really does is
  // on it (the relay, a few answers, saving a file to Downloads), so a page offers the rest its own way or not at all
  const shim = `<script>(function(){var base={prep:function(id,m,u,h,b){var x=new XMLHttpRequest();` +
    `x.open('POST','/__prep',false);x.setRequestHeader('X-GT','${SECRET}');x.send(JSON.stringify([id,m,u,h,b]));},` +
    `version:function(){return '${version}'},uiScale:function(){return 1},vpWidth:function(){return innerWidth},` +
    `signedIn:function(){return false},signIn:null,dlList:function(){return '[]'},unmetered:function(){return true},` +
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
    const [m, u, h, b] = r;
    let hd = {};
    try { hd = JSON.parse(h || '{}') || {}; } catch (e) { }
    for (const k of Object.keys(hd)) if (k.toLowerCase() === 'x-gt-auth' || k.toLowerCase() === 'host') delete hd[k];
    try {
      const url = new URL(u);
      if (url.protocol !== 'https:' && url.protocol !== 'http:') return send(res, 400, 'bad address');
      const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 60000);
      const go = () => fetch(url, { method: m || 'GET', headers: hd, body: b && m !== 'GET' && m !== 'HEAD' ? b : undefined, signal: ctl.signal, redirect: 'follow' });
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
        try { const [i, m, url, h, b] = JSON.parse(body); PREP.set(String(i), [m, url, h, b]); setTimeout(() => PREP.delete(String(i)), 120000); send(res, 200, 'ok'); }
        catch (e) { send(res, 400, 'bad'); }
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
    // the Music page asks for its sound and album art on this port (as from the phone's server): the same proxy answers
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
    const piece = (a, b) => fetch(url, { headers: { 'User-Agent': UA, Range: `bytes=${a}-${b}` }, signal: ctl.signal, redirect: 'follow' });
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
        up = await piece(pos, Math.min(last, pos + size - 1));
        if (!up.ok) break;
        size = Math.min(size * 2, 8 * 1024 * 1024);
      }
    } catch (e) { /* the player seeked or closed: it asks again from the new place */ }
    res.end();
  };
  const ms = http.createServer((req, res) => mediaReq(req, res, false));
  ms.keepAliveTimeout = 30000;
  ms.on('error', () => { });   // taken: the player falls back to YouTube's own addresses
  ms.listen(port, '127.0.0.1');
}

module.exports = { start };
