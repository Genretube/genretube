// Music board data: asks the phone app's own music engine (android/gt-music.js, served by live.py) for real YouTube Music
// answers, in a tab of a headless browser on CDP port 9336. Writes music-src.json; fetch_music.py then saves the pictures.
// python live.py 8793   then   node --experimental-websocket fetch_music.js
const fs = require('fs');
const ARTISTS = ['prateek kuhad', 'arijit singh', 'a r rahman', 'coldplay', 'the local train', 'lord huron'];
const NOW = 'JZnwa4HBysg';   // cold/mess, Prateek Kuhad: it has synced lyrics
(async () => {
  const t = await (await fetch('http://127.0.0.1:9336/json/new?about:blank', { method: 'PUT' })).json();
  const ws = new WebSocket(t.webSocketDebuggerUrl); let id = 0; const w = {};
  const send = (m, p = {}) => new Promise(r => { const i = ++id; w[i] = r; ws.send(JSON.stringify({ id: i, method: m, params: p })); });
  ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id && w[m.id]) { w[m.id](m); delete w[m.id]; } };
  await new Promise(r => ws.onopen = r); await send('Runtime.enable');
  await send('Page.navigate', { url: 'http://127.0.0.1:8793/legal.html' }); await new Promise(r => setTimeout(r, 2500));
  const get = async u => { const r = await send('Runtime.evaluate', { awaitPromise: true, returnByValue: true, expression: `fetch(${JSON.stringify(u)}).then(r=>r.json()).catch(e=>({error:String(e)}))` });
    const d = r.result.result ? r.result.result.value : { error: 'eval' }; process.stdout.write((d && d.error ? 'x ' : '. ') + u.slice(0, 60) + '\n'); return d; };
  const enc = encodeURIComponent, out = {};
  out.home = await get('/api/m/home');
  out.cats = await get('/api/m/categories');
  out.charts = await get('/api/m/charts?c=IN');
  out.newrel = await get('/api/m/newrel');
  out.pods = await get('/api/m/pods');
  out.stations = await get('/api/m/stations?cc=IN');
  out.books = await get('/api/m/books');
  // the artists this listener plays, with their pages
  out.artists = [];
  for (const q of ARTISTS) { const s = await get('/api/m/search?q=' + enc(q)); const top = (s.top && s.top.kind === 'artist' ? s.top : (s.artists || [])[0]) || null;
    if (!top) continue; const a = await get('/api/m/artist/' + top.bid); a.songs = s.songs; out.artists.push(a); }
  // an album from each of the first four
  out.albums = [];
  for (const a of out.artists.slice(0, 4)) { const sh = (a.shelves || []).find(x => /album/i.test(x.title)) || (a.shelves || [])[0]; const it = sh && sh.items[0]; if (it && it.bid) out.albums.push(await get('/api/m/album/' + it.bid)); }
  // what's playing: the song, what comes after it, and its lyrics
  const nx = await get('/api/m/next/' + NOW);
  const cur = nx.tracks[0];
  out.now = { tr: cur, next: nx.tracks.slice(1, 30) };
  out.now.lyrics = await get(`/api/m/lyrics/${NOW}?t=${enc(cur.t)}&a=${enc((cur.a[0] || {}).n || '')}&al=${enc(cur.al ? cur.al.n : '')}&d=${cur.d || 0}&b=${enc(nx.lyrics || '')}`);
  // the mix for this part of the day (5:30 pm in India, "golden"): YouTube Music's moods for it, as the phone's starter mix
  const moods = (out.home.moods || []).filter(m => /chill|feel good|romance/i.test(m.n)).slice(0, 2);
  out.hour = [];
  for (const m of moods) { const C = await get('/api/m/mood?p=' + enc(m.p)); const pls = (C.shelves || []).flatMap(x => x.items).filter(x => x.bid && x.kind === 'playlist').slice(0, 2);
    for (const p of pls) { const al = await get('/api/m/album/' + p.bid); out.hour.push(...(al.tracks || []).filter(x => x.id && x.kind === 'song').slice(0, 12)); } }
  fs.writeFileSync('music-src.json', JSON.stringify(out));
  console.log('saved', Object.keys(out).map(k => k + ':' + (Array.isArray(out[k]) ? out[k].length : typeof out[k])).join(' '));
  await fetch('http://127.0.0.1:9336/json/close/' + t.id); ws.close(); process.exit(0);
})();
