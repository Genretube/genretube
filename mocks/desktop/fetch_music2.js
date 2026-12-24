// Music board, more data: Podcasts (India), Radio (India, by kind, worldwide) and a picture for each category in Browse.
// Same way as fetch_music.js: the phone's engine on the live board, in a headless tab on CDP 9336. Writes music-src2.json.
// python live.py 8793   then   node --experimental-websocket fetch_music2.js
const fs = require('fs');
(async () => {
  const t = await (await fetch('http://127.0.0.1:9336/json/new?about:blank', { method: 'PUT' })).json();
  const ws = new WebSocket(t.webSocketDebuggerUrl); let id = 0; const w = {};
  const send = (m, p = {}) => new Promise(r => { const i = ++id; w[i] = r; ws.send(JSON.stringify({ id: i, method: m, params: p })); });
  ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id && w[m.id]) { w[m.id](m); delete w[m.id]; } };
  await new Promise(r => ws.onopen = r); await send('Runtime.enable');
  await send('Page.navigate', { url: 'http://127.0.0.1:8793/legal.html' }); await new Promise(r => setTimeout(r, 2500));
  const get = async u => { const r = await send('Runtime.evaluate', { awaitPromise: true, returnByValue: true, expression: `fetch(${JSON.stringify(u)}).then(r=>r.json()).catch(e=>({error:String(e)}))` });
    const d = r.result.result ? r.result.result.value : { error: 'eval' }; process.stdout.write((d && d.error ? 'x ' : '. ') + u.slice(0, 70) + '\n'); return d; };
  const enc = encodeURIComponent, out = {};
  let old = {}; try { old = JSON.parse(fs.readFileSync('music-src2.json', 'utf8')); } catch (e) { }
  // podcasts, as YouTube Music shows them in India
  out.pods = await get('/api/m/pods');
  // shows around what this listener watches (the phone's "Shows for you" asks the same way)
  out.pfor = {};
  for (const q of ['history', 'science', 'technology', 'business india', 'philosophy', 'space', 'comedy india', 'true crime', 'health', 'cricket'])
    out.pfor[q] = (await get('/api/m/psearch?s=1&q=' + enc(q + ' podcast'))).shows || [];
  // the shows this listener follows, with their episodes
  out.shows = [];
  for (const b of (process.argv[2] || '').split(',').filter(Boolean)) out.shows.push(await get('/api/m/show/' + b));
  // radio
  out.rad = {};
  for (const [k, u] of [['IN', 'cc=IN'], ['IN2', 'cc=IN&o=60'], ['WW', 'cc='], ...['bollywood', 'devotional', 'classical', 'news', 'pop', 'hits', 'lofi', 'rock', 'jazz', 'oldies', 'talk', 'electronic', 'sports'].flatMap(g => [['IN:' + g, 'cc=IN&tag=' + g], ['WW:' + g, 'tag=' + g]]),
    ...['US', 'GB', 'DE', 'FR', 'BR', 'JP', 'KR', 'AE'].map(c => [c, 'cc=' + c])])
    out.rad[k] = await get('/api/m/stations?' + u);
  out.rcc = await get('/api/m/rcountries');
  // a picture for each category in Browse: the cover of its first playlist
  const cats = await get('/api/m/categories');
  out.cats = cats;
  out.cth = old.cth || {};
  for (const c of [].concat(...cats.map(x => x.items))) {
    if (!c.p || out.cth[c.n]) continue;
    const m = await get('/api/m/mood?p=' + enc(c.p));
    const pl = (m.shelves || []).flatMap(s => s.items).find(x => x.th && (x.kind === 'playlist' || x.bid));
    if (pl) out.cth[c.n] = pl.th;
  }
  fs.writeFileSync('music-src2.json', JSON.stringify(out));
  console.log('saved', Object.keys(out).join(' '));
  await fetch('http://127.0.0.1:9336/json/close/' + t.id); ws.close(); process.exit(0);
})();
