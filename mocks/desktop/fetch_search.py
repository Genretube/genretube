# Search board data: one real search through the app's own server (python app/server.py --port 8790), as the app
# does it: YouTube's results, the channel search, then the slop check of every channel nobody checked before, polled
# the way the app polls. Writes search.json and the pictures (img/s, img/av).
import json, io, os, sys, time, urllib.request, urllib.parse, concurrent.futures as cf
from PIL import Image
Q = sys.argv[1] if len(sys.argv) > 1 else 'ancient egypt'
API = 'http://127.0.0.1:8790'
api = lambda p, t=180: json.loads(urllib.request.urlopen(API + p, timeout=t).read())
UA = {'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)'}
get = lambda u: urllib.request.urlopen(urllib.request.Request(u, headers=UA), timeout=30).read()
q = urllib.parse.quote(Q)

p1 = api(f'/api/vsearch?q={q}')
p2 = api(f'/api/vsearch?q={q}&type=video')
seen, vids = set(), []
for x in p1['videos'] + p2['videos']:
    if x['id'] in seen or (x.get('dur') or 0) < 61: continue
    seen.add(x['id']); vids.append(x)
chans = api(f'/api/csearch?q={q}')
print(len(vids), 'videos,', len(chans), 'channels', flush=True)

# the slop check of channels nobody checked yet: the app asks /api/autocheck and polls until each one finishes
unk = list(dict.fromkeys(v['cid'] for v in vids if not v.get('check') and not v.get('flag') and v.get('cid')))
unk += [c['id'] for c in chans if not c.get('check') and not c.get('flag') and c['id'] not in unk]
done, t0 = {}, time.time()
while unk and time.time() - t0 < float(os.environ.get('WAIT', 600)):
    m = api('/api/autocheck?ids=' + ','.join(unk[:60]) + '&first=1')
    for k, v in m.items():
        if isinstance(v, dict): done[k] = v
    unk = [k for k in unk if k not in done and m.get(k) != 'error']
    print(f'{time.time() - t0:.0f}s checked {len(done)}, waiting on {len(unk)}', flush=True)
    if unk: time.sleep(10)
for v in vids:
    if not v.get('check') and v.get('cid') in done: v['check'] = done[v['cid']]
for c in chans:
    if not c.get('check') and c['id'] in done: c['check'] = done[c['id']]
pending = sorted(set(unk))

sug = {s: api('/api/suggest?q=' + urllib.parse.quote(s)) for s in ['ancient eg', 'ancient egypt', 'pyram', 'egypt']}

# pictures
os.makedirs('img/s', exist_ok=True)
def thumb(v):
    f = f'img/s/{v["id"]}.webp'
    if os.path.exists(f): return
    for n in ('maxresdefault', 'hq720', 'hqdefault'):
        try:
            im = Image.open(io.BytesIO(get(f'https://i.ytimg.com/vi/{v["id"]}/{n}.jpg'))).convert('RGB')
            W, H = im.size
            if abs(W / H - 16 / 9) > .03:
                nh = int(W * 9 / 16); im = im.crop((0, (H - nh) // 2, W, (H - nh) // 2 + nh))
            im.resize((640, 360), Image.LANCZOS).save(f, 'webp', quality=82); return
        except Exception: pass
def avatar(cid, url):
    f = f'img/av/{cid}.webp'
    if os.path.exists(f) or not url: return
    try:
        u = url if url.startswith('http') else 'https:' + url
        u = u.replace('=s68-', '=s176-').replace('=s88-', '=s176-')
        Image.open(io.BytesIO(get(u))).convert('RGB').resize((176, 176), Image.LANCZOS).save(f, 'webp', quality=85)
    except Exception as e: print('av', cid, e)
with cf.ThreadPoolExecutor(8) as ex:
    list(ex.map(thumb, vids))
    list(ex.map(lambda v: avatar(v['cid'], v.get('av')), vids))
    list(ex.map(lambda c: avatar(c['id'], c.get('av') or c.get('thumb')), chans))
json.dump({'q': Q, 'vids': vids, 'chans': chans, 'pending': pending, 'sug': sug, 'at': time.strftime('%Y-%m-%d %H:%M')},
          open('search.json', 'w', encoding='utf-8'), ensure_ascii=False)
print('search.json', len(vids), 'videos', len(chans), 'channels', len(pending), 'still checking')
