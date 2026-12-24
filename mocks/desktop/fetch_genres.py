# Genres board: "New this week" from each genre's biggest creators (their RSS, long videos from the last 7 days),
# then every picture the board shows, saved locally. Writes genres.json.
import json, re, io, os, urllib.request, concurrent.futures as cf, xml.etree.ElementTree as ET, datetime as dt
from PIL import Image
S = json.load(open('genres-src.json', encoding='utf-8'))
UA = {'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)', 'Accept-Language': 'en'}
get = lambda u: urllib.request.urlopen(urllib.request.Request(u, headers=UA), timeout=30).read()
NS = {'a': 'http://www.w3.org/2005/Atom', 'yt': 'http://www.youtube.com/xml/schemas/2015', 'm': 'http://search.yahoo.com/mrss/'}
TODAY = dt.datetime(2026, 12, 22, 12, tzinfo=dt.timezone.utc)
BAITW = re.compile(r"\b(won'?t believe|scared me|how is this legal|insane|shocking|gone wrong|you need to see|must watch|mind[- ]?blowing|terrifying|i can'?t believe|this changes everything|nobody talks about|stop doing this)\b", re.I)
DRAMA = re.compile(r"\b(drama|exposed|lying|lied|sue[sd]? me|might sue|beef with|cancell?ed|apology video|rainbet|stake\.com|gambl\w*|casino|betting)\b", re.I)
EMO = re.compile('[\U0001F300-\U0001FAFF\u2600-\u27BF\u2190-\u21FF\u2B00-\u2BFF\uFE0F]')
def caps(t):
    w = re.findall(r'[A-Za-z]{3,}', t); return sum(1 for x in w if x == x.upper()) / max(1, len(w))
bait = lambda t: bool(BAITW.search(t) or DRAMA.search(t) or caps(t) * 1.5 >= .6 or re.search(r'#\w|\blive\b|livestream|premiere|trailer', t, re.I))
def rss(cid):
    try: r = ET.fromstring(get('https://www.youtube.com/feeds/videos.xml?channel_id=' + cid))
    except Exception: return cid, []
    out = []
    for e in r.findall('a:entry', NS):
        link = e.find('a:link', NS).get('href'); st = e.find('m:group/m:community/m:statistics', NS)
        out.append({'id': e.find('yt:videoId', NS).text, 't': EMO.sub('', e.find('a:title', NS).text).strip(), 'pub': e.find('a:published', NS).text,
                    'views': int(st.get('views')) if st is not None else 0, 'short': '/shorts/' in link, 'cid': cid})
    return cid, out
def dur(v):
    try:
        h = get(f"https://www.youtube.com/watch?v={v['id']}&hl=en").decode('utf-8', 'replace')
        m = re.search(r'"lengthSeconds":"(\d+)"', h); s = int(m.group(1)) if m else 0
        live = '"isLiveContent":true' in h
    except Exception: s, live = 0, True
    return v, s, live
def clock(s):
    h, m, x = s // 3600, s % 3600 // 60, s % 60
    return f'{h}:{m:02d}:{x:02d}' if h else f'{m}:{x:02d}'
cids = sorted({c for g in S['genres'] for c in g['rss']})
with cf.ThreadPoolExecutor(12) as ex: R = dict(ex.map(rss, cids))
cand = []
for g in S['genres']:
    l = [v for c in g['rss'] for v in R.get(c, []) if not v['short'] and v['views'] > 500 and not bait(v['t'])
         and (TODAY - dt.datetime.fromisoformat(v['pub'])).total_seconds() <= 7 * 86400]
    l.sort(key=lambda v: v['pub'], reverse=True)
    per, pick = {}, []
    for v in l:
        if per.get(v['cid'], 0) >= 2: continue
        per[v['cid']] = per.get(v['cid'], 0) + 1; pick.append(v)
        if len(pick) >= 10: break
    g['_new'] = pick; cand += pick
with cf.ThreadPoolExecutor(12) as ex: D = {v['id']: (s, live) for v, s, live in ex.map(dur, cand)}
for g in S['genres']:
    g['new'] = [{'id': v['id'], 't': v['t'], 'ch': S['creators'].get(v['cid'], {}).get('n', ''), 'cid': v['cid'], 'dur': clock(D[v['id']][0]), 'views': v['views'], 'pub': v['pub'][:10], 'g': g['id']}
                for v in g.pop('_new') if D[v['id']][0] >= 240 and not D[v['id']][1]][:8]
    g.pop('rss')
# pictures
def thumb(i):
    p = f'img/gx/{i}.webp'
    if os.path.exists(p): return
    for n in ('mqdefault', 'hqdefault'):
        try:
            im = Image.open(io.BytesIO(get(f'https://i.ytimg.com/vi/{i}/{n}.jpg'))).convert('RGB'); W, H = im.size
            if W / H < 1.6: nh = int(W * 9 / 16); im = im.crop((0, (H - nh) // 2, W, (H - nh) // 2 + nh))
            im.resize((320, 180), Image.LANCZOS).save(p, quality=80); return
        except Exception: pass
def art(g):
    p = f"img/gh/{g['id']}.webp"
    if os.path.exists(p): return
    for n in ('maxresdefault', 'hq720', 'sddefault'):
        try:
            im = Image.open(io.BytesIO(get(f"https://i.ytimg.com/vi/{g['art']}/{n}.jpg"))).convert('RGB'); W, H = im.size
            if W / H < 1.6: nh = int(W * 9 / 16); im = im.crop((0, (H - nh) // 2, W, (H - nh) // 2 + nh))
            im.resize((1280, 720), Image.LANCZOS).save(p, quality=80); return
        except Exception: pass
def av(cid):
    p = f'img/av/{cid}.webp'
    if os.path.exists(p): return
    a = S['creators'][cid].get('av')
    if not a: return
    try:
        u = re.sub(r'=s\d+.*$', '=s176-c-k-c0x00ffffff-no-rj', a)
        Image.open(io.BytesIO(get(u))).convert('RGB').resize((88, 88), Image.LANCZOS).save(p, quality=86)
    except Exception: pass
ids = {v['id'] for g in S['genres'] for v in g['new']} | {v['id'] for g in S['genres'] for s in g['subs'] for v in s['v']}
used = {v['cid'] for g in S['genres'] for v in g['new']} | {v['cid'] for g in S['genres'] for s in g['subs'] for v in s['v']} | {c for g in S['genres'] for c in g['top']}
with cf.ThreadPoolExecutor(12) as ex:
    list(ex.map(thumb, ids)); list(ex.map(art, S['genres'])); list(ex.map(av, [c for c in used if c in S['creators']]))
S['creators'] = {c: {'n': x['n'], 'su': x['su'], 'av': os.path.exists(f'img/av/{c}.webp')} for c, x in S['creators'].items() if c in used}
json.dump(S, open('genres.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
for g in S['genres']: print(g['id'].ljust(12), len(g['new']), 'new |', ' / '.join(v['t'][:38] for v in g['new'][:4]))
print('thumbs', len(ids), 'creators', len(S['creators']))
