#!/bin/sh
# Copies the web app into the APK's assets (pages, scripts, styles, data, icons; no server code or caches).
set -e
cd "$(dirname "$0")"
W=app/src/main/assets/www
rm -rf "$W"; mkdir -p "$W"
cd ../app
for f in *.html *.js *.css manifest.json; do
  case "$f" in old.html|player.old.js|player.v2.js|player.r5.js|sw.js) continue;; esac
  cp "$f" "../android/$W/"
done
cp -r icons vendor "../android/$W/"
cd ../android
cp gt-native.js gt-music.js gt-judge.js gt-slopmodel.js gt-slopscore.js "$W/"
cp ../catalog/slop_model.json "$W/gt-slopmodel.json"
PYTHONIOENCODING=utf-8 python export_verdicts.py "$W"
python pack-data.py "$W"
du -sh "$W"
