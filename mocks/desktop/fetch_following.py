# Following board pictures and lengths: thumbnail per video (img/f, same as the Feed board), creator pictures
# (img/av), channel banners (img/bn), and each video's length from its watch page. Writes following.json.
import json, re, io, os, sys, urllib.request, concurrent.futures as cf
from PIL import Image
sys.stdout.reconfigure(encoding='utf-8')
d = json.load(open('following-src.json', encoding='utf-8'))
old = {v['id']: v for v in json.load(open('following.json', encoding='utf-8'))['vids']} if os.path.exists('following.json') else {}
UA = {'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)', 'Accept-Language': 'en'}
get = lambda u: urllib.request.urlopen(urllib.request.Request(u, headers=UA), timeout=30).read()
def fit(im, w, h):
    W, H = im.size
    if abs(W / H - w / h) > .03:
        if W / H > w / h: nw = int(H * w / h); im = im.crop(((W - nw) // 2, 0, (W - nw) // 2 + nw, H))
        else: nh = int(W * h / w); im = im.crop((0, (H - nh) // 2, W, (H - nh) // 2 + nh))
    return im.resize((w, h), Image.LANCZOS)
def vid(v):
    i = v['id']
    if not os.path.exists(f'img/f/{i}.webp'):
        for n in ('maxresdefault', 'hq720', 'sddefault', 'hqdefault'):
            try: fit(Image.open(io.BytesIO(get(f'https://i.ytimg.com/vi/{i}/{n}.jpg'))).convert('RGB'), 800, 450).save(f'img/f/{i}.webp', quality=82); break
            except Exception: pass
    if old.get(i, {}).get('dur'): v['dur'] = old[i]['dur']; return
    h = get(f'https://www.youtube.com/watch?v={i}&hl=en').decode('utf-8', 'replace')
    m = re.search(r'"lengthSeconds":"(\d+)"', h)
    if m:
        s = int(m.group(1)); hh, mm, ss = s // 3600, s % 3600 // 60, s % 60
        v['dur'] = f'{hh}:{mm:02d}:{ss:02d}' if hh else f'{mm}:{ss:02d}'
def who(cid):
    c = d['creators'][cid]
    if c['av'] and not os.path.exists(f'img/av/{cid}.webp'):
        u = re.sub(r'=s\d+.*$', '=s176-c-k-c0x00ffffff-no-rj', c['av'])
        Image.open(io.BytesIO(get(u))).convert('RGB').resize((88, 88), Image.LANCZOS).save(f'img/av/{cid}.webp', quality=86)
    if c['b'] and not os.path.exists(f'img/bn/{cid}.webp'):
        u = re.sub(r'=w\d+.*$', '=w2120-fcrop64=1,00005a57ffffa5a8-k-c0xffffffff-no-nd-rj', c['b'])
        try:
            im = Image.open(io.BytesIO(get(u))).convert('RGB'); im.thumbnail((1600, 1600), Image.LANCZOS); im.save(f'img/bn/{cid}.webp', quality=80)
        except Exception as e: print('no banner', c['n'], e)
    c['av'] = os.path.exists(f'img/av/{cid}.webp'); c['b'] = os.path.exists(f'img/bn/{cid}.webp')
os.makedirs('img/bn', exist_ok=True)
with cf.ThreadPoolExecutor(16) as ex:
    list(ex.map(vid, d['vids'])); list(ex.map(who, list(d['creators'])))
miss = [v['id'] for v in d['vids'] if not v.get('dur')]
print(len(d['vids']), 'videos,', len(miss), 'without length', miss[:5])
json.dump(d, open('following.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
