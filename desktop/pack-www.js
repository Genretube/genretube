// Packs the pages the app serves into desktop/www, in the order the dev server looks for them:
// the phone's synced web app, then app/, then the desktop pages on top, then the engine and the slop model.
'use strict';
const fs = require('fs');
const path = require('path');
const ROOT = path.resolve(__dirname, '..');
const OUT = path.join(__dirname, 'www');
const PHONE = path.join(ROOT, 'android/app/src/main/assets/www');
const APP = path.join(ROOT, 'app');
const DESK = path.join(ROOT, 'mocks/desktop');

// keep(relative path, is a folder) decides for every file and folder below `from`
const copy = (from, to, keep = () => true, rel = '') => {
  for (const e of fs.readdirSync(from, { withFileTypes: true })) {
    const a = path.join(from, e.name), b = path.join(to, e.name), r = rel + e.name;
    if (!keep(r, e.isDirectory())) continue;
    if (e.isDirectory()) { fs.mkdirSync(b, { recursive: true }); copy(a, b, keep, r + '/'); }
    else fs.copyFileSync(a, b);
  }
};
// board pictures the app still shows from img/m and img/f (the rest only serve the recorded boards)
const IMGKEEP = new Set(fs.readFileSync(path.join(__dirname, 'img-keep.txt'), 'utf8').split('\n').filter(x => x && !x.startsWith('#')));

fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });
// the engine's rules, verdicts and word model (android/sync-assets.sh writes them for the phone)
for (const f of ['gt-rules.json', 'gt-verdicts.json', 'gt-model.json']) {
  if (!fs.existsSync(path.join(PHONE, f))) throw new Error(f + ' missing: run android/sync-assets.sh first');
  fs.copyFileSync(path.join(PHONE, f), path.join(OUT, f));
}
// from the phone's app: the scripts the desktop pages load, the legal page, the live-stream player, fonts and icons
const FROMAPP = ['gt-sync.js', 'gt-sync.css', 'gt-engine.js', 'paths.js', 'subs-file.js', 'yt-account.js', 'set-search.js', 'legal.html', 'vendor', 'vendor/hls.min.js', 'vendor/shaka-dash.min.js', 'vendor/fonts', 'icons'];
copy(APP, OUT, (r, dir) => FROMAPP.includes(r) || r.startsWith('vendor/fonts/') || r.startsWith('icons/'));
// the catalog, as the phone has it: plain JSON and the few lines that read it (android/pack-data.py)
for (const f of ['gt-data.js', 'gt-data.json']) fs.copyFileSync(path.join(PHONE, f), path.join(OUT, f));
// the desktop pages, and the pictures they use live (img/w, s, p, pb and g only serve the recorded boards)
copy(DESK, OUT, (r, dir) => {
  if (!r.includes('/')) return dir ? ['img', 'fonts'].includes(r) : /\.(html|js|css)$/.test(r) && !/^(make-|fetch_|conv|sb|mini-review)/.test(r);
  if (/^img\/(w|s|p|pb|g|gx)(\/|$)/.test(r) || /^img\/[^/]+\.webp$/.test(r)) return false;   // also the boards' loose thumbnails (gx: the app shows YouTube's own)
  if (/^img\/(m|f)\/./.test(r)) return IMGKEEP.has(r);
  return true;
});
// the phone's own web app under p/: desktop pages run its Home, Feed and genre logic out of sight and draw the result
fs.mkdirSync(path.join(OUT, 'p'), { recursive: true });
copy(PHONE, path.join(OUT, 'p'), (r, dir) => !/\.(apk|map)$/.test(r));
// the engine and the slop model
for (const f of ['gt-native.js', 'gt-music.js', 'gt-judge.js', 'gt-slopmodel.js', 'gt-slopscore.js']) fs.copyFileSync(path.join(ROOT, 'android', f), path.join(OUT, f));
fs.copyFileSync(path.join(ROOT, 'catalog/slop_model.json'), path.join(OUT, 'gt-slopmodel.json'));
// the phone's copy of a file the app also has at the top, byte for byte (gt-data.js, the word model, the players): kept
// once, and server.js serves the top one for both paths (p-same.json lists them)
const same = [];
(function dedupe(d, rel) {
  for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    const a = path.join(d, e.name), r = rel + e.name, top = path.join(OUT, r);
    if (e.isDirectory()) { dedupe(a, r + '/'); continue; }
    if (fs.existsSync(top) && fs.statSync(top).isFile() && fs.statSync(top).size === fs.statSync(a).size && fs.readFileSync(top).equals(fs.readFileSync(a))) { fs.unlinkSync(a); same.push(r); }
  }
})(path.join(OUT, 'p'), '');
fs.writeFileSync(path.join(OUT, 'p-same.json'), JSON.stringify(same));
console.log(`p/: ${same.length} files kept once, at the top`);

let n = 0, size = 0;
(function walk(d) { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) walk(p); else { n++; size += fs.statSync(p).size; } } })(OUT);
console.log(`www: ${n} files, ${(size / 1048576).toFixed(1)} MB`);
