"""The Watch board's path: the path the app's builder made for the sample video (run on the phone code), into
watch.json as 'path', with each step's thumbnail in img/p/<id>.webp (640x360).
    python fetch_wpath.py <results.json from the path test>"""
import io, json, sys, urllib.request
from pathlib import Path
from PIL import Image

HERE = Path(__file__).resolve().parent
res = json.load(open(sys.argv[1], encoding='utf-8'))
w = json.load(open(HERE / 'watch.json', encoding='utf-8'))
p = res[w['id']]['p']
assert p and p.get('main'), 'no path for the sample video'
keep = ('main', 'year', 'approx', 'span', 'axis', 'links', 'country', 'g', 'id', 'v', 'next', 'deep', 'before', 'takes')
path = {k: p[k] for k in keep if k in p}
path['v'] = dict(p['v'], t=w['t'], ch=w['ch'], dur=w['dur'])
w['path'] = path
json.dump(w, open(HERE / 'watch.json', 'w', encoding='utf-8'), ensure_ascii=False)

out = HERE / 'img' / 'p'
out.mkdir(parents=True, exist_ok=True)
ids = [path['v']['id']] + [e['v']['id'] for k in ('next', 'deep', 'before') for e in path.get(k, [])] + [v['id'] for v in path.get('takes', [])]
for vid in ids:
    f = out / f'{vid}.webp'
    if f.exists():
        continue
    for q in ('maxresdefault', 'sddefault', 'hqdefault'):
        try:
            b = urllib.request.urlopen(urllib.request.Request(f'https://i.ytimg.com/vi/{vid}/{q}.jpg', headers={'User-Agent': 'Mozilla/5.0'}), timeout=20).read()
        except Exception:
            continue
        im = Image.open(io.BytesIO(b)).convert('RGB')
        if im.width < 400:
            continue
        r = im.width / im.height
        if r < 16 / 9:   # letterboxed sd/hq frames: the 16:9 middle
            h = round(im.width * 9 / 16); t = (im.height - h) // 2; im = im.crop((0, t, im.width, t + h))
        im.resize((640, 360), Image.LANCZOS).save(f, 'WEBP', quality=82)
        break
    print(vid, 'ok' if f.exists() else 'MISSING')
print(path['main'], path['axis'], len(ids), 'videos')
