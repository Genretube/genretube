# The Watch board's Read panel: the Wikipedia topics of the video, cleaned the same way the app does (app/wiki.py).
# Writes read.json and img/w/rd/*. Run from this folder: python fetch_read.py
import sys, json, io, re, os, hashlib, urllib.request
sys.path.insert(0, r'C:\Users\stopi\genretube\app')
import wiki
from PIL import Image
os.makedirs('img/w/rd', exist_ok=True)
UA = wiki.UA
get = lambda u: urllib.request.urlopen(urllib.request.Request(u, headers={'User-Agent': UA}), timeout=30).read()
MAX_FIG = 8
# title on Wikipedia, and how the video says it (a regex the board runs over the transcript)
TOPICS = [('ASML Holding', r'\bASML\b'), ('Extreme ultraviolet lithography', r'\bEUV\b|extreme ultraviolet'),
          ('Photolithography', r'lithograph'), ("Moore's law", r"Moore['’]s law"), ('Carl Zeiss AG', r'\bZeiss\b')]

def local(u, w=960):
    u = u.replace('&amp;', '&')
    if u.startswith('//'): u = 'https:' + u
    big = re.sub(r'/(\d+)px-([^/?#]+)', lambda m: f'/{w}px-{m.group(2)}' if int(m.group(1)) < w else m.group(0), u)
    fn = 'img/w/rd/' + hashlib.md5(u.encode()).hexdigest()[:12] + '.webp'
    if os.path.exists(fn): return fn
    for src in (big, u):
        try:
            im = Image.open(io.BytesIO(get(src)))
            im = im.convert('RGBA' if im.mode in ('RGBA', 'LA', 'P') else 'RGB')
            if im.mode == 'RGBA':   # diagrams with see-through backgrounds sit on white, as on Wikipedia
                bg = Image.new('RGB', im.size, 'white'); bg.paste(im, mask=im.split()[3]); im = bg
            if im.width > w: im = im.resize((w, round(im.height * w / im.width)), Image.LANCZOS)
            im.save(fn, quality=82); return fn
        except Exception as e:
            print('  img fail', src[:90], e)
    return None

out = {'main': None, 'topics': []}
for title, said in TOPICS:
    a = wiki.article(title)
    h = a['html']
    n = [0]
    def fig(m):
        n[0] += 1
        if n[0] > MAX_FIG: return ''
        f = m.group(0)
        src = re.search(r'<img src="([^"]+)"', f)
        loc = local(src.group(1)) if src else None
        if not loc: return ''
        return re.sub(r'<img src="[^"]+"', f'<img src="{loc}"', f)
    h = re.sub(r'<figure>.*?</figure>', fig, h, flags=re.S)
    h = re.sub(r'<img src="https?://[^"]+"[^>]*>', '', h)   # any picture left outside a figure
    img = local(a['image']) if a.get('image') else None
    out['topics'].append({'t': a['title'], 'ask': title, 'said': said, 'desc': a.get('desc') or '', 'html': h, 'facts': a.get('facts') or [],
                          'image': img, 'toc': a.get('toc') or [], 'words': a['words'], 'minutes': a['minutes'], 'url': a['url']})
    print(a['title'], '|', a.get('desc'), '|', a['minutes'], 'min |', min(n[0], MAX_FIG), 'figures | lead', bool(img))
out['main'] = out['topics'][0]['t']
json.dump(out, open('read.json', 'w', encoding='utf-8'), ensure_ascii=False)
print('read.json', os.path.getsize('read.json'))

# a cover for each topic: its lead picture, else the first one in the article; logos and diagrams are "flat" (shown whole on white)
def cover_kind(fn):
    im = Image.open(fn).convert('L').resize((64, 64))
    px = list(im.getdata()); white = sum(1 for p in px if p > 235) / len(px)
    return 'flat' if white > .35 else 'photo'
d = json.load(open('read.json', encoding='utf-8'))
for t in d['topics']:
    c = t['image'] or (re.search(r'<img src="([^"]+)"', t['html']) or [None, None])[1]
    t['cover'] = c; t['kind'] = cover_kind(c) if c else 'none'
    print(t['t'], c, t['kind'])
json.dump(d, open('read.json', 'w', encoding='utf-8'), ensure_ascii=False)
