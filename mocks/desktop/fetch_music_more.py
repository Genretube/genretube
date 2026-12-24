# Music board, step 3: Podcasts (12 countries, followed shows), Radio (countries and kinds) and the Browse pictures.
# Reads music-src2.json (fetch_music2.js) and pods-src.json (top shows by country + followed shows), saves the pictures
# in img/m/, adds the keys to music.json. Then: python build.py
import json, os, re, hashlib, io, colorsys, urllib.request
from concurrent.futures import ThreadPoolExecutor
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
os.chdir(HERE)
M = json.load(open('music.json', encoding='utf-8'))
S = json.load(open('music-src2.json', encoding='utf-8'))
P = json.load(open('pods-src.json', encoding='utf-8'))
OUT = 'img/m'

def an(x): return ', '.join(a['n'] for a in x.get('a', []) if a.get('n'))
def show(x): return {'t': x['t'], 'th': x.get('th', ''), 'bid': x['bid'], 'kind': 'podcast', 'a': x.get('a', [])}
def ep(x): return {k: x[k] for k in ('id', 't', 'd', 'ago', 'plays', 'desc') if x.get(k)} | {'kind': 'episode', 'wth': x.get('th', ''), 'a': x.get('a', []), 'sh': x.get('sh', {})}
NOPE = re.compile(r'\b(upsc|jee|neet|ssc|cbse|class 1[0-2]|board exam|coaching|nursing|insurance exam|chapter summaries|\(\d+(st|nd|rd|th) edition\))', re.I)

# podcasts: what's popular in each country (YouTube Music's own Podcasts page there)
pc = {}
for u, d in P.items():
    m = re.search(r'gl=([A-Z]{2})$', u)
    if not m or not d.get('shelves'): continue
    sh = d['shelves']
    shows = next((s for s in sh if s['title'] == 'Popular shows'), sh[0])
    eps = next((s for s in sh if s['title'] == 'Popular episodes'), None)
    c = {'shows': [show(x) for x in shows['items'] if x.get('bid') and not NOPE.search(x['t'])][:16],
         'eps': [ep(x) for x in (eps['items'] if eps else []) if x.get('id') and not NOPE.search(x['t'])][:10]}
    if m.group(1) == 'IN':   # the listener on this board: their country's topics too
        c['topics'] = [{'title': s['title'], 'items': [show(x) if x.get('bid') else ep(x) for x in s['items'] if not NOPE.search(x['t'])][:12]}
                       for s in sh if s['title'] not in ('Popular shows', 'Popular episodes') and len(s['items']) >= 5][:10]
    pc[m.group(1)] = c
M['pc'] = pc
# the shows this listener follows, with their latest episodes
M['shows'] = [{'bid': d['bid'], 't': d['t'], 'by': d.get('by', ''), 'th': d.get('th', ''), 'eps': [ep(x) for x in d.get('eps', [])][:12]}
              for u, d in P.items() if '/show/' in u and d.get('bid')]
# shows around what they watch: history, science, ideas, technology, space (the phone asks the same way)
pick = {'history': 5, 'science': 5, 'philosophy': 3, 'technology': 4, 'space': 3}
pf = []
for q, n in pick.items():
    pf += [dict(show(x), why=q) for x in S['pfor'].get(q, []) if not NOPE.search(x['t']) and not re.search(r'sleep|practice english|archive|audiobook', x['t'], re.I)][:n]
M['pfor'] = pf

# radio
def st(x): return {k: x[k] for k in ('id', 't', 'th', 'a', 'url', 'ln', 'cc') if x.get(k)} | {'kind': 'radio'}
rad, seen = {}, set()
for k, d in S['rad'].items():
    l = [st(x) for x in (d.get('st') or [])]
    n = 60 if k in ('IN', 'WW') else 24
    if k == 'IN': l = l + [st(x) for x in (S['rad'].get('IN2', {}).get('st') or [])]
    if k == 'IN2': continue
    u = set(); l = [x for x in l if not (x['t'].lower() in u or u.add(x['t'].lower()))][:n]
    if l: rad[k] = l
M['rad'] = rad
M['rcc'] = S['rcc']
# Browse: the cover of each category's first playlist
M['cth'] = S['cth']

# pictures
urls, wide = set(), set()
def walk(o):
    if isinstance(o, dict):
        for k, v in o.items():
            if k == 'th' and isinstance(v, str) and v.startswith('http'): urls.add(v)
            elif k == 'wth' and isinstance(v, str) and v.startswith('http'): wide.add(v)
            else: walk(v)
    elif isinstance(o, list):
        for v in o: walk(v)
for k in ('pc', 'shows', 'pfor', 'rad'): walk(M[k])
urls |= {v for v in M['cth'].values() if v.startswith('http')}
def name(u, w=False): return OUT + '/' + hashlib.sha1((u + ('#w' if w else '')).encode()).hexdigest()[:14] + '.webp'
def get(a):
    u, w = a
    p = name(u, w)
    if os.path.exists(p): return u, w, p
    src = re.sub(r'=w\d+-h\d+', '=w400-h400', u) if 'googleusercontent' in u else u
    try:
        req = urllib.request.Request(src, headers={'User-Agent': 'Mozilla/5.0'})
        im = Image.open(io.BytesIO(urllib.request.urlopen(req, timeout=15).read()))
        if im.width < 60 and not w: return u, w, None    # a tiny station icon: its initials instead
        im = im.convert('RGB')
        if w:
            im.thumbnail((480, 480)); W, H = im.size; h = W * 9 / 16
            if H > h + 2: im = im.crop((0, (H - h) / 2, W, (H + h) / 2))
        else:
            W, H = im.size
            if W > H * 1.1: s = min(W, H) * (0.75 if 'ytimg' in u and 'hqdefault' in u else 1); im = im.crop(((W - s) / 2, (H - s) / 2, (W + s) / 2, (H + s) / 2))
            im.thumbnail((360, 360))
        im.save(p, 'WEBP', quality=82)
        return u, w, p
    except Exception as e:
        return u, w, None
local = {}
with ThreadPoolExecutor(16) as ex:
    for u, w, p in ex.map(get, [(u, False) for u in sorted(urls)] + [(u, True) for u in sorted(wide)]):
        if p: local[(u, w)] = p
def put(o):
    if isinstance(o, dict):
        for k, v in list(o.items()):
            if k in ('th', 'wth') and isinstance(v, str) and v.startswith('http'): o[k] = local.get((v, k == 'wth'), '')
            else: put(v)
    elif isinstance(o, list):
        for v in o: put(v)
for k in ('pc', 'shows', 'pfor', 'rad'): put(M[k])
M['cth'] = {n: local.get((v, False), '') for n, v in M['cth'].items()}
print(len(urls) + len(wide), 'pictures,', len(local), 'saved')

def tone(p):
    im = Image.open(p).convert('RGB'); im.thumbnail((48, 48))
    best, bs = (40, 40, 48), -1
    for n, c in sorted(im.getcolors(48 * 48), reverse=True)[:60]:
        h, l, s = colorsys.rgb_to_hls(*[v / 255 for v in c])
        sc = n * (s ** 1.5) * (1 - abs(l - .5) * 1.6)
        if sc > bs: bs, best = sc, c
    h, l, s = colorsys.rgb_to_hls(*[v / 255 for v in best])
    r, g, b = colorsys.hls_to_rgb(h, min(max(l, .38), .6), min(1, s * 1.15 + .1))
    return '#%02x%02x%02x' % (int(r * 255), int(g * 255), int(b * 255))
for (u, w), p in local.items():
    if not w and p not in M['cols']: M['cols'][p] = tone(p)
json.dump(M, open('music.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=0)
print('podcasts', {k: (len(v['shows']), len(v['eps'])) for k, v in pc.items()}, 'shows', len(M['shows']), 'for you', len(pf),
      'radio', {k: len(v) for k, v in rad.items()}, 'browse pictures', sum(1 for v in M['cth'].values() if v))
