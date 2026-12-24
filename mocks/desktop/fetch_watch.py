# The Watch board's video: details, chapters, transcript, comments, channel, Wikipedia, seek-bar frames.
# Writes watch.json and img/w/*. Run from this folder: python fetch_watch.py
import sys, json, io, re, os, urllib.request
sys.path.insert(0, r'C:\Users\stopi\genretube\app')
import fastplay, yt, wiki
from PIL import Image
VID = 'MiUHjLxm3V0'
os.makedirs('img/w', exist_ok=True)
get = lambda u: urllib.request.urlopen(urllib.request.Request(u, headers={'User-Agent': 'Mozilla/5.0'}), timeout=25).read()
d = fastplay.player(VID); vd = d['videoDetails']; dur = int(vd['lengthSeconds'])
w = {'id': VID, 't': vd['title'], 'ch': vd['author'], 'cid': vd['channelId'], 'views': int(vd['viewCount']), 'dur': dur, 'desc': vd.get('shortDescription', '')}
w['chapters'] = fastplay.desc_chapters(w['desc'], dur)
caps = d['captions']['playerCaptionsTracklistRenderer']['captionTracks']
w['langs'] = [c.get('name', {}).get('simpleText') or c.get('languageCode') for c in caps]
en = [c for c in caps if c.get('languageCode') == 'en' and c.get('kind') != 'asr'][0]
u = re.sub(r'([?&])fmt=[^&]*', r'\1fmt=json3', en['baseUrl']); u += '' if 'fmt=json3' in u else '&fmt=json3'
j = json.loads(get(u)); cues = []
for e in j.get('events', []):
    if 'segs' not in e: continue
    x = ''.join(s.get('utf8', '') for s in e['segs']).replace('\n', ' ').strip()
    if x: cues.append([round(e['tStartMs'] / 1000, 2), round(e.get('dDurationMs', 0) / 1000, 2), x])
w['cues'] = cues
# seek-bar frames: one frame every 10 s as a 20-column sprite
sb = fastplay.storyboard(d)
spec = d['storyboards']['playerStoryboardSpecRenderer']['spec'].split('|'); li = len(spec) - 2
fw, fh, count, cols, rows, interval, name, sigh = (spec[li + 1].split('#') + [''] * 8)[:8]
fw, fh, count, cols, rows, interval = int(fw), int(fh), int(count), int(cols), int(rows), int(interval)
per = cols * rows; sheets = {}
N = dur // 10; C = 20; R = -(-N // C)
sprite = Image.new('RGB', (C * fw, R * fh))
for i in range(N):
    f = min(count - 1, int(i * 10 * 1000 / interval)) if interval else int(i / N * count)
    s = f // per
    if s not in sheets:
        uu = spec[0].replace('$L', str(li)).replace('$N', name.replace('$M', str(s))); uu += ('&' if '?' in uu else '?') + 'sigh=' + sigh
        sheets[s] = Image.open(io.BytesIO(get(uu))).convert('RGB')
    k = f % per; x, y = (k % cols) * fw, (k // cols) * fh
    sprite.paste(sheets[s].crop((x, y, x + fw, y + fh)), ((i % C) * fw, (i // C) * fh))
sprite.save('img/w/seek.webp', quality=80)
w['seek'] = {'w': fw, 'h': fh, 'cols': C, 'rows': R, 'n': N, 'every': 10}
# comments (top), channel, Wikipedia
c = yt.comments(VID)
w['comments'] = {'count': c.get('count'), 'list': [{k: x[k] for k in ('u', 'x', 'ago', 'likesText', 'replies', 'hearted', 'pinned', 'creator', 'verified')} for x in c['list'][:14]]}
ch = yt.channel(w['cid'])
w['chan'] = {'name': ch.get('name'), 'subs': ch.get('subs'), 'handle': ch.get('handle'), 'verified': ch.get('verified')}
if ch.get('av'):
    Image.open(io.BytesIO(get(ch['av']))).convert('RGB').resize((88, 88), Image.LANCZOS).save('img/w/av.webp', quality=88)
w['wiki'] = []
for t in ['ASML Holding', 'Extreme ultraviolet lithography', 'Photolithography', "Moore's law", 'Carl Zeiss AG']:
    s = wiki.summary(t); item = {'title': s.get('title'), 'desc': s.get('desc'), 'extract': s.get('extract'), 'img': None}
    if s.get('thumb'):
        fn = 'img/w/wk-' + re.sub(r'\W+', '-', t.lower()).strip('-') + '.webp'
        try: Image.open(io.BytesIO(get(s['thumb']))).convert('RGB').save(fn, quality=84); item['img'] = fn
        except Exception as e: print('thumb fail', t, e)
    w['wiki'].append(item)
json.dump(w, open('watch.json', 'w', encoding='utf-8'), ensure_ascii=False)
print('ok', len(cues), 'cues', len(w['chapters']), 'chapters', N, 'seek frames', w['chan'])
