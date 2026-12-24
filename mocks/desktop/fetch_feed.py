# Feed board pictures: thumbnails and three preview frames per video, creator pictures, Shorts covers;
# plus the length of each RSS video (RSS has none), read from its watch page. Patches feed.json.
import json, re, io, urllib.request, concurrent.futures as cf, os
from PIL import Image
d = json.load(open('feed.json', encoding='utf-8'))
RAW = json.load(open('feed-desc.json', encoding='utf-8')) if os.path.exists('feed-desc.json') else {}
UA = {'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)', 'Accept-Language': 'en'}
get = lambda u: urllib.request.urlopen(urllib.request.Request(u, headers=UA), timeout=30).read()
def fit(b, w, h):
    im = Image.open(io.BytesIO(b)).convert('RGB'); W, H = im.size
    if abs(W / H - w / h) > .03:
        if W / H > w / h: nw = int(H * w / h); im = im.crop(((W - nw) // 2, 0, (W - nw) // 2 + nw, H))
        else: nh = int(W * h / w); im = im.crop((0, (H - nh) // 2, W, (H - nh) // 2 + nh))
    return im.resize((w, h), Image.LANCZOS)
def bars(im):  # 4:3 frames (sd, hq) come letterboxed: crop the black bands first
    g = im.convert('L'); W, H = g.size; px = g.load()
    row = lambda y: sum(px[x, y] for x in range(0, W, 8)) / (W / 8)
    t = 0
    while t < H // 3 and row(t) < 14: t += 1
    b = H - 1
    while b > H * 2 // 3 and row(b) < 14: b -= 1
    return im.crop((0, t, W, b + 1)) if t > 4 else im
# the first lines of the creator's own description, without links, sponsors or hashtags
SKIP = re.compile(r'http|www\.|sponsor|patreon|merch|use code|discount|% off|subscribe|newsletter|support (the|this) channel|#|@|affiliate|thanks to|brought to you|free trial|sign up|links?:|instagram|twitter|tiktok|discord|producer|writer|editor|animator|narrat|send mail|suite \d|other channels|new episodes early|bonus content|contact details|social links|kickstarter|pre-?order|follow .* online|related videos|learn more and apply|none yet|let me know if you spot|links .n stuff|corrections|chapters|timestamps|^\d+:\d\d|music by|filmed|footage|credits|^\W', re.I)
BOIL = re.compile(r'^(written|created|featuring|head of|presented|hosted|studio)|is a channel about|getty|director|copyright|camera|:$', re.I)
TAIL = re.compile(r'\s*(More links[^.]*?(below|description)[^.]*|links .n stuff:?)\s*[↓.]*\s*$', re.I)
def desc(s):
    # paragraph by paragraph: the first one that is all the creator's own words
    for para in re.split(r'\n\s*\n', s.replace('\r', '')):
        lines = [TAIL.sub('', l.strip()) for l in para.split('\n') if l.strip()]
        lines = [l for l in lines if l]
        if not lines or any(SKIP.search(l) for l in lines): continue
        txt = ' '.join(lines)
        if len(txt) < 30 or BOIL.search(txt): continue
        return txt[:320]
    return ''
def vid(v):
    i = v['id']; out = []
    if not os.path.exists(f'img/f/{i}.webp'):
        b = None
        for n in ('maxresdefault', 'hq720', 'sddefault', 'hqdefault'):
            try: b = get(f'https://i.ytimg.com/vi/{i}/{n}.jpg'); break
            except Exception: pass
        im = Image.open(io.BytesIO(b)).convert('RGB')
        fit_b = io.BytesIO(); im.save(fit_b, 'PNG'); fit(fit_b.getvalue(), 800, 450).save(f'img/f/{i}.webp', quality=82)
    for k in (1, 2, 3):
        if os.path.exists(f'img/f/{i}-{k}.webp'): continue
        for n in (f'maxres{k}', f'sd{k}', f'hq{k}'):
            try:
                im = Image.open(io.BytesIO(get(f'https://i.ytimg.com/vi/{i}/{n}.jpg'))).convert('RGB'); im = bars(im) if im.width / im.height < 1.5 else im
                bb = io.BytesIO(); im.save(bb, 'PNG'); fit(bb.getvalue(), 640, 360).save(f'img/f/{i}-{k}.webp', quality=74); break
            except Exception: pass
        else: out.append(f'no frame {k}')
    if not v.get('dur') or v['id'] not in RAW:
        h = get(f'https://www.youtube.com/watch?v={i}&hl=en').decode('utf-8', 'replace')
        m = re.search(r'"lengthSeconds":"(\d+)"', h)
        if m and not v.get('dur'):
            s = int(m.group(1)); hh, mm, ss = s // 3600, s % 3600 // 60, s % 60
            v['dur'] = (f'{hh}:{mm:02d}:{ss:02d}' if hh else f'{mm}:{ss:02d}')
        elif not v.get('dur'): out.append('no length')
        m = re.search(r'"shortDescription":("(?:[^"\\]|\\.)*")', h)
        RAW[i] = json.loads(m.group(1)) if m else ''
    v['desc'] = desc(RAW.get(i, ''))
    return i, out
def av(cid):
    if os.path.exists(f'img/av/{cid}.webp'): return
    u = re.sub(r'=s\d+.*$', '=s176-c-k-c0x00ffffff-no-rj', d['chans'][cid]['av'])
    Image.open(io.BytesIO(get(u))).convert('RGB').resize((88, 88), Image.LANCZOS).save(f'img/av/{cid}.webp', quality=86)
def sh(v):
    i = v['id']
    if os.path.exists(f'img/s/{i}.webp'): return
    fit(get(f'https://i.ytimg.com/vi/{i}/oar2.jpg'), 360, 640).save(f'img/s/{i}.webp', quality=80)
with cf.ThreadPoolExecutor(8) as ex:
    for i, o in ex.map(vid, d['items']):
        if o: print(i, o)
    list(ex.map(av, d['chans']))
    list(ex.map(sh, d['shorts']))
json.dump(d, open('feed.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
json.dump(RAW, open('feed-desc.json', 'w', encoding='utf-8'), ensure_ascii=False)
print('done', sum(1 for v in d['items'] if v.get('dur')), 'with length of', len(d['items']))
