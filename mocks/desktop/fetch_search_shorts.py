# Search board: the Shorts YouTube puts in its answer for the same search (its Shorts shelves), the way the phone
# reads them (android/gt-native.js shortsOf), with portrait covers. Adds "shorts" to search.json.
import sys, os, json, io, re, urllib.request
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'app'))
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, '..', '..', 'catalog'))
import yt
import importlib.util as _iu
_sp = _iu.spec_from_file_location('catbuild', os.path.join(HERE, '..', '..', 'catalog', 'build.py')); build = _iu.module_from_spec(_sp); _sp.loader.exec_module(build)
from PIL import Image

d = json.load(open('search.json', encoding='utf-8'))
UA = {'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)'}
txt = lambda x: x if isinstance(x, str) else (x or {}).get('content') or (x or {}).get('simpleText') or ''.join(r.get('text', '') for r in (x or {}).get('runs', [])) if isinstance(x, dict) else ''
def big(s):
    m = re.search(r'([\d.,]+)\s*(thousand|million|billion|[KMB])?\b', s or '', re.I)
    if not m: return None
    v = float(m.group(1).replace(',', '')); k = (m.group(2) or '').lower()
    return round(v * {'thousand': 1e3, 'k': 1e3, 'million': 1e6, 'm': 1e6, 'billion': 1e9, 'b': 1e9}.get(k, 1))

out, seen, chans = [], set(), []
def page(body):
    data = yt.it('search', body)
    chans.extend({'id': c.get('channelId'), 'name': txt(c.get('title'))} for c in yt.walk(data, 'channelRenderer'))
    for sh in yt.walk(data, 'gridShelfViewModel') + yt.walk(data, 'reelShelfRenderer'):
        head = txt(yt.g(sh, 'header', 'sectionHeaderViewModel', 'headline')) or txt(sh.get('title'))
        hm = re.match(r'^Latest Shorts from (.+)$', head or '', re.I)
        c = next((x for x in chans if hm and x['name'] == hm.group(1)), None)
        for x in yt.walk(sh, 'shortsLockupViewModel') + yt.walk(sh, 'reelItemRenderer'):
            i = yt.g(x, 'onTap', 'innertubeCommand', 'reelWatchEndpoint', 'videoId') or re.sub(r'^shorts-shelf-item-', '', str(x.get('entityId') or '')) or x.get('videoId')
            if not re.match(r'^[\w-]{11}$', i or '') or i in seen: continue
            seen.add(i)
            acc = str(x.get('accessibilityText') or txt(yt.g(x, 'accessibility', 'accessibilityData', 'label')) or '')
            t = txt(yt.g(x, 'overlayMetadata', 'primaryText')) or txt(x.get('headline')) or re.sub(r',\s*[\d.,]+\s*(thousand|million|billion)?\s*views[\s\S]*$', '', acc, flags=re.I)
            m = re.search(r',\s*([\d.,]+\s*(?:thousand|million|billion)?)\s*views?,\s*([^-]+?ago)', acc, re.I)
            out.append({'id': i, 't': t, 'ch': c and c['name'], 'cid': c and c['id'], 'views': big(m.group(1)) if m else big(txt(x.get('viewCountText'))), 'ago': m.group(2).strip() if m else ''})
    ci = yt.walk(data, 'continuationItemRenderer')
    return yt.g(ci[-1], 'continuationEndpoint', 'continuationCommand', 'token') if ci else None

tok = page({'query': d['q']})
for _ in range(3):           # Shorts shelves often sit on the second or third page of the mixed answer
    if len(out) >= 14 or not tok: break
    tok = page({'continuation': tok})

# the phone drops a Short that is an ad, a known slop title or a bait title (gt.js shortBad)
keep = []
for s in out:
    s['flag'] = build.quick_flag(s['t'], s.get('ch') or '')
    s['bait'] = round(build.title_bait(s['t']), 2)
    if s['flag'] or s['bait'] >= .6 or re.search(r'(^|\s)#ad\b|#sponsored|\bsponsored\b|\bpaid partnership\b', s['t'], re.I): print('drop', s['id'], s['t'][:60], s['flag'], s['bait']); continue
    keep.append(s)

os.makedirs('img/s', exist_ok=True)
def cover(i):
    p = f'img/s/{i}.webp'
    if os.path.exists(p): return True
    for n in ('oar2', 'oardefault', 'hq2', 'hqdefault'):
        try: b = urllib.request.urlopen(urllib.request.Request(f'https://i.ytimg.com/vi/{i}/{n}.jpg', headers=UA), timeout=20).read()
        except Exception: continue
        im = Image.open(io.BytesIO(b)).convert('RGB'); W, H = im.size
        if W / H > .6: nw = int(H * 9 / 16); im = im.crop(((W - nw) // 2, 0, (W - nw) // 2 + nw, H))
        im.resize((360, 640), Image.LANCZOS).save(p, quality=80); return True
    return False
keep = [s for s in keep if cover(s['id'])]
d['shorts'] = keep
json.dump(d, open('search.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
print(len(out), 'found,', len(keep), 'kept')
for s in keep: print(s['id'], (s['ch'] or '-')[:20], s['views'], s['ago'], s['t'][:70].encode('ascii', 'replace').decode())
