# Search board: three frames per video (YouTube's own frames at a quarter, half and three quarters) for the hover preview
import json, io, os, urllib.request, concurrent.futures as cf
from PIL import Image
d = json.load(open('search.json', encoding='utf-8'))
UA = {'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)'}
get = lambda u: urllib.request.urlopen(urllib.request.Request(u, headers=UA), timeout=30).read()
def bars(im):  # 4:3 frames come letterboxed: crop the black bands first
    g = im.convert('L'); W, H = g.size; px = g.load(); row = lambda y: sum(px[x, y] for x in range(0, W, 8)) / (W / 8)
    t = 0
    while t < H // 3 and row(t) < 14: t += 1
    b = H - 1
    while b > H * 2 // 3 and row(b) < 14: b -= 1
    return im.crop((0, t, W, b + 1)) if t > 4 else im
def fit(im, w, h):
    W, H = im.size
    if W / H > w / h: nw = int(H * w / h); im = im.crop(((W - nw) // 2, 0, (W - nw) // 2 + nw, H))
    else: nh = int(W * h / w); im = im.crop((0, (H - nh) // 2, W, (H - nh) // 2 + nh))
    return im.resize((w, h), Image.LANCZOS)
def one(v):
    i, miss = v['id'], []
    for k in (1, 2, 3):
        p = f'img/s/{i}-{k}.webp'
        if os.path.exists(p): continue
        for n in (f'maxres{k}', f'sd{k}', f'hq{k}'):
            try:
                im = Image.open(io.BytesIO(get(f'https://i.ytimg.com/vi/{i}/{n}.jpg'))).convert('RGB'); im = bars(im) if im.width / im.height < 1.5 else im
                fit(im, 640, 360).save(p, quality=74); break
            except Exception: pass
        else: miss.append(k)
    return i, miss
with cf.ThreadPoolExecutor(8) as ex:
    for i, miss in ex.map(one, d['vids']): print(i, 'missing ' + str(miss) if miss else 'ok')
