# Music board, step 2: trims music-src.json (fetch_music.js) to what the board shows, saves every picture in img/m/
# (album art 360 px, artist banners 1600 px wide), and writes music.json with the local paths. build.py adds it as D.mu.
import json, os, re, hashlib, io, sys, urllib.request
from concurrent.futures import ThreadPoolExecutor
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
os.chdir(HERE)
S = json.load(open('music-src.json', encoding='utf-8'))
OUT = 'img/m'
os.makedirs(OUT, exist_ok=True)

def tr(x):   # a song, as the phone keeps it
    return {k: x[k] for k in ('id', 't', 'th', 'd', 'kind', 'a', 'al', 'y', 'plays', 'type') if k in x and x[k] not in (None, '')}
def it(x):   # an album, playlist, artist, show or station
    return {k: x[k] for k in ('t', 'th', 'bid', 'id', 'kind', 'a', 'type', 'y', 'plays', 'url', 'ln', 'cc', 'n', 'c', 'p', 'sub') if k in x and x[k] not in (None, '')}

M = {}
M['moods'] = [{'n': m['n'], 'c': m.get('c'), 'p': m.get('p')} for m in S['home'].get('moods', [])]
M['home'] = [{'title': s['title'], 'items': [it(x) for x in s['items'][:12]]} for s in S['home']['shelves']]
M['cats'] = [{'title': c['title'], 'items': [{'n': x['n'], 'c': x.get('c')} for x in c['items']]} for c in S['cats']]
ch = S['charts']
M['charts'] = {'country': ch['country'], 'list': ch['list'], 'songs': [tr(x) for x in ch['songs'][:30]], 'artists': [it(x) for x in ch['artists'][:16]]}
M['newrel'] = [it(x) for x in S['newrel']['items'][:24]]
M['pods'] = [{'title': s['title'], 'items': [it(x) for x in s['items'][:12]]} for s in S['pods']['shelves'][:6]]
M['stations'] = [it(x) for x in S['stations']['st'][:16]]
M['books'] = [{'ia': b['ia'], 't': b['t'], 'by': b.get('by', ''), 'th': 'https://archive.org/services/img/' + b['ia']} for b in S['books'][:14]]
M['artists'] = [{'id': a['id'], 'n': a['n'], 'hero': a.get('hero', ''), 'about': a.get('about', ''), 'subs': a.get('subs', ''),
                 'top': [tr(x) for x in a.get('top', [])], 'songs': [tr(x) for x in a.get('songs', [])][:8],
                 'shelves': [{'title': s['title'], 'items': [it(x) for x in s['items'][:10]]} for s in a.get('shelves', []) if not re.search(r'video|live perf', s['title'], re.I)]}
                for a in S['artists']]
M['albums'] = [{'bid': a['bid'], 't': a['t'], 'th': a['th'], 'a': a.get('a', []), 'type': a.get('type', ''), 'y': a.get('y', ''), 'count': a.get('count', ''),
                'desc': a.get('desc', ''), 'tracks': [tr(x) for x in a.get('tracks', [])]} for a in S['albums']]
nw = S['now']
M['now'] = {'tr': tr(nw['tr']), 'next': [tr(x) for x in nw['next']], 'lyrics': nw['lyrics']}
seen = set(); M['hour'] = [tr(x) for x in S['hour'] if not (x['id'] in seen or seen.add(x['id']))]

# every picture, saved once
urls = set()
def walk(o):
    if isinstance(o, dict):
        for k, v in o.items():
            if k in ('th', 'hero') and isinstance(v, str) and v.startswith('http'): urls.add(v)
            else: walk(v)
    elif isinstance(o, list):
        for v in o: walk(v)
walk(M)
local = {}
def name(u): return OUT + '/' + hashlib.sha1(u.encode()).hexdigest()[:14] + '.webp'
def get(u):
    p = name(u)
    if os.path.exists(p): return u, p
    big = 'w1440' in u or 'hero' in u
    src = re.sub(r'=w\d+-h\d+', '=w1600-h900' if big else '=w400-h400', u) if 'googleusercontent' in u else u
    try:
        req = urllib.request.Request(src, headers={'User-Agent': 'Mozilla/5.0'})
        im = Image.open(io.BytesIO(urllib.request.urlopen(req, timeout=30).read())).convert('RGB')
        if big: im.thumbnail((1600, 900))
        else:
            # YouTube video thumbnails are 4:3 with bars: the square art is their middle
            w, h = im.size
            if w > h * 1.1: s = min(w, h) * (0.75 if 'ytimg' in u and 'hqdefault' in u else 1); im = im.crop(((w - s) / 2, (h - s) / 2, (w + s) / 2, (h + s) / 2))
            im.thumbnail((360, 360))
        im.save(p, 'WEBP', quality=82)
        return u, p
    except Exception as e:
        print('fail', u[:80], e, flush=True); return u, None
with ThreadPoolExecutor(12) as ex:
    for u, p in ex.map(get, sorted(urls)):
        if p: local[u] = p
def put(o):
    if isinstance(o, dict):
        for k, v in list(o.items()):
            if k in ('th', 'hero') and isinstance(v, str) and v.startswith('http'): o[k] = local.get(v, '')
            else: put(v)
    elif isinstance(o, list):
        for v in o: put(v)
put(M)
json.dump(M, open('music.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=0)
print(len(urls), 'pictures,', len(local), 'saved')

# each picture's colour, for the light around Now Playing, albums and artists (a board opened as a file can't read
# pixels in the page): the most colourful of its common colours, kept bright enough to glow
import colorsys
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
M['cols'] = {p: tone(p) for p in sorted(set(local.values()))}
json.dump(M, open('music.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=0)
print(len(M['cols']), 'colours')
