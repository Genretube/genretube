# Paths board data: six real paths from the approved prototype (mocks/paths/data.js), each step's thumbnail (img/p)
# and a banner per path (img/pb, the most-watched step that names the subject, as the app picks it). Writes paths.json.
import json, re, io, os, sys, urllib.request, concurrent.futures as cf
from PIL import Image
sys.stdout.reconfigure(encoding='utf-8')
s = open('../paths/data.js', encoding='utf-8').read(); src = json.loads(s[s.index('{'):s.rindex('}') + 1])
KEEP = ['9XBxMk_plhA', 'tiesXqT1P3g', 'eyZEqSPeMwg', 'iGZsPFJuxc0', 'rhHSjUf_K_I', 'QWJlVxH-ESs']
GID = {'History': 'history', 'Science': 'science', 'Food & cooking': 'food', 'Music': 'music', 'Sports': 'sports', 'Engineering': 'engineering'}
UA = {'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)', 'Accept-Language': 'en'}
get = lambda u: urllib.request.urlopen(urllib.request.Request(u, headers=UA), timeout=30).read()
# no pictographs in the UI, also inside titles
EMO = re.compile('[\U0001F300-\U0001FAFF\u2600-\u27BF\uFE0F\u200D]')
def clean(t): return re.sub(r'\s{2,}', ' ', EMO.sub('', t)).strip()
def fit(im, w, h):
    W, H = im.size
    if abs(W / H - w / h) > .03:
        if W / H > w / h: nw = int(H * w / h); im = im.crop(((W - nw) // 2, 0, (W - nw) // 2 + nw, H))
        else: nh = int(W * h / w); im = im.crop((0, (H - nh) // 2, W, (H - nh) // 2 + nh))
    return im.resize((w, h), Image.LANCZOS)
def thumb(i, out, w, h, names):
    if os.path.exists(out): return True
    for n in names:
        try:
            im = Image.open(io.BytesIO(get(f'https://i.ytimg.com/vi/{i}/{n}.jpg'))).convert('RGB')
            if n == 'hqdefault' or n == 'sddefault':   # letterboxed 4:3: cut the black bars first
                W, H = im.size; im = im.crop((0, H // 8, W, H - H // 8))
            fit(im, w, h).save(out, quality=82); return True
        except Exception: pass
    print('no picture', i); return False
def art(p):
    mw = re.findall(r'[a-z0-9\u00c0-\u024f]{3,}', p['main'].lower())
    vs = [e['v'] for e in p['next'] + p['deep'] + p['before'] if any(w in e['v']['t'].lower() for w in mw)]
    vs.sort(key=lambda v: (v.get('src') != 'catalog', -(v.get('views') or 0)))
    return (vs[0] if vs else p['v'])['id']
out = []
for k in KEEP:
    p = src[k]; p['id'] = k; p['g'] = GID[p['genre']]; p['art'] = art(p)
    for e in [{'v': p['v']}] + p['before'] + p['next'] + p['deep']: e['v']['t'] = clean(e['v']['t']); e['v']['ch'] = clean(e['v']['ch'])
    for v in p.get('takes', []): v['t'] = clean(v['t']); v['ch'] = clean(v['ch'])
    # a step in another language (a Russian channel on the Caesar path) is left out of the board
    for sec in ('before', 'next', 'deep'): p[sec] = [e for e in p[sec] if not re.search('[\u0400-\u04FF]', e['v']['ch'] + e['v']['t'])]
    p.pop('map', None); out.append(p)
ids = sorted({e['v']['id'] for p in out for e in [{'v': p['v']}] + p['before'] + p['next'] + p['deep']} | {v['id'] for p in out for v in p.get('takes', [])})
os.makedirs('img/p', exist_ok=True); os.makedirs('img/pb', exist_ok=True)
with cf.ThreadPoolExecutor(16) as ex:
    ok = dict(zip(ids, ex.map(lambda i: thumb(i, f'img/p/{i}.webp', 640, 360, ('maxresdefault', 'hq720', 'sddefault', 'hqdefault')), ids)))
    list(ex.map(lambda p: thumb(p['art'], f"img/pb/{p['id']}.webp", 1600, 900, ('maxresdefault', 'hq720', 'sddefault', 'hqdefault')), out))
print(len(out), 'paths,', len(ids), 'videos,', sum(ok.values()), 'pictures')
json.dump(out, open('paths.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
