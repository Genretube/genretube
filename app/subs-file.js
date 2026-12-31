/* Subscriptions and playlists from a file, with no account: another app's export (NewPipe, Tubular, LibreTube, FreeTube,
   Invidious, an OPML list) or Google Takeout (subscriptions.csv, a playlist's .csv, or the whole .zip). The file is read
   here and never leaves the device.
   GTImport.read(File) -> { subs: [{ id, name }], lists: [{ n, ids }], other } ; throws Error with a message to show.
   GTImport.songs(File) -> [{ n, rows: [{ t, a, d }] }] : playlists of songs, from Spotify and other music apps.
   GTImport.pick(fn) opens the file picker and calls fn(File). */
(function () {
  'use strict';
  const UC = /UC[\w-]{22}(?![\w-])/, VID = /^[\w-]{11}$/;
  const uc = s => { const m = UC.exec(String(s || '')); return m ? m[0] : ''; };
  const vid = s => { s = String(s || '').trim(); if (VID.test(s)) return s; const m = /(?:[?&]v=|youtu\.be\/|\/shorts\/)([\w-]{11})/.exec(s); return m ? m[1] : ''; };

  function csv(text, by = ',') {
    const rows = []; let row = [], cur = '', q = false;
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (q) { if (c === '"') { if (text[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += c; }
      else if (c === '"') q = true;
      else if (c === by) { row.push(cur); cur = ''; }
      else if (c === '\n') { row.push(cur); rows.push(row); row = []; cur = ''; }
      else if (c !== '\r') cur += c;
    }
    if (cur || row.length) { row.push(cur); rows.push(row); }
    return rows.map(r => r.map(x => x.trim())).filter(r => r.some(Boolean));
  }
  const listName = f => f.split('/').pop().replace(/\.csv$/i, '').replace(/[-_ ]videos$/i, '').trim();

  // Takeout writes its headings in the account's language, so the columns are known by what is in them
  function fromCSV(text, name, out) {
    const rows = csv(text.replace(/^\uFEFF/, ''));
    const chan = rows.filter(r => /^UC[\w-]{22}$/.test(r[0]) && r.length >= 2 && r.length <= 4 && /youtube\.com|^$/.test(r[1] + ''));
    if (chan.length) { chan.forEach(r => out.subs.push({ id: r[0], name: r[r.length - 1] })); return; }
    const vids = rows.filter(r => VID.test(r[0]) && r.length <= 2 && /\d{4}-\d\d-\d\d|^$|\d{4}/.test(r[1] || ''));
    if (!vids.length) return;
    // an older Takeout file starts with the playlist's own details, its title among them
    const h = rows[0].map(x => x.toLowerCase()), ti = h.length > 3 ? h.findIndex(x => x === 'title') : -1;
    out.lists.push({ n: (ti >= 0 && rows[1] && rows[1][ti]) || listName(name) || 'Playlist', ids: vids.map(r => r[0]) });
  }

  function chan(o, out) {
    if (typeof o === 'string') { const id = uc(o); if (id) out.subs.push({ id, name: '' }); else out.other++; return; }
    if (!o || typeof o !== 'object') return;
    if (o.service_id) { out.other++; return; }   // NewPipe also follows PeerTube, SoundCloud and Bandcamp
    const sn = o.snippet || {}, id = uc(o.channelId || o.id || o.url || (sn.resourceId || {}).channelId);
    if (id) out.subs.push({ id, name: String(o.name || o.title || o.author || sn.title || '') }); else out.other++;
  }
  function plist(p, out) {
    const vs = p && (p.videos || p.relatedStreams); if (!Array.isArray(vs)) return;
    const ids = vs.map(v => vid(typeof v === 'string' ? v : v && (v.videoId || v.id || v.url))).filter(Boolean);
    if (ids.length) out.lists.push({ n: String(p.playlistName || p.name || p.title || (p.playlist || {}).name || 'Playlist'), ids });
  }
  function fromJSON(d, out) {
    if (Array.isArray(d)) { d.forEach(x => { if (x && (x.videos || x.relatedStreams)) plist(x, out); else if (x && Array.isArray(x.subscriptions)) x.subscriptions.forEach(c => chan(c, out)); else chan(x, out); }); return; }
    if (!d || typeof d !== 'object') return;
    for (const k of ['subscriptions', 'localSubscriptions']) if (Array.isArray(d[k])) d[k].forEach(c => chan(c, out));
    if (Array.isArray(d.profiles)) d.profiles.forEach(p => ((p && p.subscriptions) || []).forEach(c => chan(c, out)));
    for (const k of ['playlists', 'localPlaylists']) if (Array.isArray(d[k])) d[k].forEach(p => plist(p && p.playlist && !p.videos && !p.relatedStreams ? Object.assign({}, p.playlist, p) : p, out));
    if (d.playlistName || Array.isArray(d.videos)) plist(d, out);
  }
  function fromText(text, name, out) {
    const s = text.replace(/^\uFEFF/, '').trimStart();
    if (/^[[{]/.test(s)) {
      let d = null; try { d = JSON.parse(s); } catch (e) { d = null; }
      if (d) { fromJSON(d, out); return; }
      // FreeTube's own files are one JSON record a line
      s.split('\n').forEach(l => { try { const x = JSON.parse(l); fromJSON(x, out); } catch (e) { /* not a record */ } });
      return;
    }
    if (/^<\?xml|^<opml/i.test(s)) {
      const doc = new DOMParser().parseFromString(s, 'text/xml');
      doc.querySelectorAll('outline').forEach(o => { const id = uc(o.getAttribute('xmlUrl')); if (id) out.subs.push({ id, name: o.getAttribute('title') || o.getAttribute('text') || '' }); });
      return;
    }
    fromCSV(text, name, out);
  }

  // a .zip read in place: its list of contents, then only the small files that matter (a Takeout can hold gigabytes of video)
  async function zip(file) {
    const tail = file.slice(Math.max(0, file.size - 66000)), tb = new DataView(await tail.arrayBuffer());
    let e = -1; for (let i = tb.byteLength - 22; i >= 0; i--) if (tb.getUint32(i, true) === 0x06054b50) { e = i; break; }
    if (e < 0) throw new Error('That .zip couldn’t be opened. Unzip it and choose the file inside.');
    const size = tb.getUint32(e + 12, true), at = tb.getUint32(e + 16, true);
    if (at === 0xffffffff || size > 30e6) throw new Error('That .zip is too big to read here. Unzip it and choose subscriptions.csv.');
    const cd = new DataView(await file.slice(at, at + size).arrayBuffer()), td = new TextDecoder(), L = [];
    for (let p = 0; p + 46 <= cd.byteLength && cd.getUint32(p, true) === 0x02014b50;) {
      const nl = cd.getUint16(p + 28, true), xl = cd.getUint16(p + 30, true), cl = cd.getUint16(p + 32, true);
      L.push({ m: cd.getUint16(p + 10, true), c: cd.getUint32(p + 20, true), u: cd.getUint32(p + 24, true), off: cd.getUint32(p + 42, true), n: td.decode(new Uint8Array(cd.buffer, p + 46, nl)) });
      p += 46 + nl + xl + cl;
    }
    return L;
  }
  async function unzip(file, x) {
    const h = new DataView(await file.slice(x.off, x.off + 30).arrayBuffer()), s = x.off + 30 + h.getUint16(26, true) + h.getUint16(28, true);
    const b = file.slice(s, s + x.c);
    if (x.m === 0) return b.text();
    if (x.m !== 8 || typeof DecompressionStream === 'undefined') throw new Error('This phone can’t open that .zip. Unzip it and choose the file inside.');
    return new Response(b.stream().pipeThrough(new DecompressionStream('deflate-raw'))).text();
  }

  async function read(file) {
    const out = { subs: [], lists: [], other: 0 };
    const head = new Uint8Array(await file.slice(0, 16).arrayBuffer());
    if (head[0] === 0x50 && head[1] === 0x4b) {
      const L = await zip(file);
      if (L.some(x => /(^|\/)newpipe\.db$/i.test(x.n))) throw new Error('That is NewPipe’s full backup. In NewPipe, open Subscriptions, choose Export to file, and pick that one.');
      const want = L.filter(x => /\.(csv|json|opml|xml)$/i.test(x.n) && x.u > 0 && x.u < 12e6 && !/history|comments|live chat/i.test(x.n)).slice(0, 600);
      for (const x of want) { try { fromText(await unzip(file, x), x.n, out); } catch (e) { if (/\.zip/.test(e.message)) throw e; } }
    } else if (String.fromCharCode(...head).startsWith('SQLite format')) {
      throw new Error('That is a database file. Export your subscriptions from the other app and choose that file.');
    } else {
      if (file.size > 60e6) throw new Error('That file is too big to be a list of subscriptions.');
      fromText(await file.text(), file.name || '', out);
    }
    const seen = new Map(); out.subs.forEach(c => { const o = seen.get(c.id); if (!o) seen.set(c.id, c); else if (!o.name) o.name = c.name; });
    out.subs = [...seen.values()];
    out.lists.forEach(l => { l.ids = [...new Set(l.ids)]; });
    if (!out.subs.length && !out.lists.length) throw new Error('No YouTube subscriptions or playlists in that file.');
    return out;
  }
  // ---------- songs ----------
  // Exportify (one .csv a playlist, or a .zip of them), TuneMyMusic, Soundiiz, Spotify's own data download (.json, or the
  // .zip), or a plain list with "Artist - Title" on each line. Columns are known by their names, whatever their order.
  const COL = {
    t: [/^(track|song)[ _]?(name|title)$/, /^(track|song|title)$/, /^name$/], a: [/^artists?[ _]?names?(\(s\))?$/, /^artists?$/, /^(performer|creator)s?$/],
    d: [/duration|^length$/], p: [/^playlist([ _]?(name|title))?$/], u: [/^(track|spotify)[ _]?ur[il]$/, /^ur[il]$/],
  };
  const secs = (v, h) => { v = String(v || '').trim(); const m = /^(?:(\d+):)?(\d+):(\d\d)$/.exec(v); if (m) return (+m[1] || 0) * 3600 + +m[2] * 60 + +m[3]; const n = parseFloat(v); return !n ? 0 : Math.round(/ms|milli/.test(h) || n > 20000 ? n / 1000 : n); };
  const nice = f => { const s = f.split(/[\\/]/).pop().replace(/\.\w+$/, '').replace(/_+/g, ' ').trim(); return s ? s[0].toUpperCase() + s.slice(1) : 'Playlist'; };
  function songsJSON(d, name, out) {
    const nm = x => typeof x === 'string' ? x : x && (x.name || x.trackName || x.title) || '';
    const row = o => { const k = o && (o.track && typeof o.track === 'object' ? o.track : o); if (!k || typeof k !== 'object') return null;
      const a = k.artistName || k.artist || k.artists, t = k.trackName || k.title || k.name || (typeof k.track === 'string' ? k.track : '');
      return t ? { t: String(t), a: Array.isArray(a) ? a.map(nm).filter(Boolean).join(', ') : nm(a), d: secs(k.duration_ms || k.durationMs || k.duration, k.duration ? '' : 'ms') } : null; };
    const add = (n, l) => { const rows = (Array.isArray(l) ? l : []).map(row).filter(Boolean); if (rows.length) out.push({ n: n || nice(name), rows }); };
    if (Array.isArray(d)) { if (d.some(p => p && (p.items || p.tracks))) d.forEach(p => p && add(p.name, p.items || p.tracks)); else add('', d); return; }
    if (!d || typeof d !== 'object') return;
    if (Array.isArray(d.playlists)) d.playlists.forEach(p => p && add(p.name, p.items || p.tracks));
    else if (Array.isArray(d.tracks)) add(d.name || (/library/i.test(name) ? 'Liked Songs' : ''), d.tracks);   // Spotify's YourLibrary.json
    else if (d.tracks && Array.isArray(d.tracks.items)) add(d.name, d.tracks.items);
    else if (Array.isArray(d.items)) add(d.name, d.items);
  }
  function songsText(text, name, out) {
    text = text.replace(/^\uFEFF/, ''); const s = text.trimStart();
    if (/^[[{]/.test(s)) { let d = null; try { d = JSON.parse(s); } catch (e) { return; } songsJSON(d, name, out); return; }
    const l0 = s.split('\n')[0] || '', by = [',', ';', '\t'].map(c => [c, l0.split(c).length]).sort((a, b) => b[1] - a[1])[0][0];
    const rows = csv(s, by), h = (rows[0] || []).map(x => x.toLowerCase()), at = k => { for (const re of COL[k]) { const i = h.findIndex(x => re.test(x)); if (i >= 0) return i; } return -1; };
    const t = at('t'), a = at('a'), d = at('d'), p = at('p'), u = at('u');
    if (t >= 0 && a >= 0) {
      const L = new Map();
      for (const r of rows.slice(1)) {
        if (!r[t] || (u >= 0 && /spotify:(episode|show)|\/(episode|show)\//.test(r[u] || ''))) continue;   // podcasts are not songs
        const n = (p >= 0 && r[p]) || nice(name); if (!L.has(n)) L.set(n, []);
        L.get(n).push({ t: r[t], a: (r[a] || '').split(/\s*[;,]\s*/).filter(Boolean).join(', '), d: d >= 0 ? secs(r[d], h[d]) : 0 });
      }
      L.forEach((rs, n) => out.push({ n, rows: rs })); return;
    }
    if (/\.csv$/i.test(name)) return;   // a table with other things in it (saved albums)
    const ls = s.split(/\r?\n/).map(x => x.replace(/^\s*\d+[.)]\s+/, '').trim()).filter(x => x && x.length < 200), pr = ls.map(x => /^(.+?)\s+[-\u2013\u2014]\s+(.+)$/.exec(x)).filter(Boolean);
    // "Artist - Title" or the other way round: both are tried when the song is looked up (x)
    if (pr.length >= 1 && pr.length >= ls.length * .6) out.push({ n: nice(name), rows: pr.map(m => ({ t: m[2], a: m[1], d: 0, x: 1 })) });
  }
  async function songs(file) {
    const out = [], head = new Uint8Array(await file.slice(0, 4).arrayBuffer());
    if (head[0] === 0x50 && head[1] === 0x4b) {
      const L = (await zip(file)).filter(x => /\.(csv|json|txt)$/i.test(x.n) && x.u > 0 && x.u < 20e6 && !/history|saved_albums|userdata|payments|inferences|searchqueries/i.test(x.n)).slice(0, 600);
      for (const x of L) { try { songsText(await unzip(file, x), x.n, out); } catch (e) { if (/\.zip/.test(e.message)) throw e; } }
    } else {
      if (file.size > 40e6) throw new Error('That file is too big to be a playlist.');
      songsText(await file.text(), file.name || '', out);
    }
    if (!out.length) throw new Error('No songs in that file. It should be a .csv, .json or .zip with your playlist in it.');
    return out;
  }
  function pick(fn) {
    // every kind of file: phones label .csv and .json too differently for a filter to be safe
    const i = document.createElement('input'); i.type = 'file'; i.style.display = 'none';
    i.onchange = () => { const f = i.files && i.files[0]; i.remove(); if (f) fn(f); };
    document.body.appendChild(i); i.click();
  }
  window.GTImport = { read, songs, pick };
})();
