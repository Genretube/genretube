# Genres board, final pass over genres.json: a clean video frame (no baked-in text) as each genre's
# header picture, and this week's uploads without politics, bait or eight-hour loops.
import json, io, os, sys, urllib.request
from PIL import Image
sys.stdout.reconfigure(encoding='utf-8')
d = json.load(open('genres.json', encoding='utf-8'))
HERO = {  # genre: (video, frame 1-3), picked from contact sheets of maxres frames
    'history': ('hL9hbq1Nj38', 2), 'science': ('VlcI2Vu5uV4', 1), 'engineering': ('dX9CGRZwD-w', 2),
    'docs': ('oI8trlbCbU8', 3), 'food': ('PGd2oWKPA2o', 3), 'computing': ('pNp4ug5F6To', 3),
    'essays': ('9yjZpBq1XBE', 1), 'comedy': ('AyTHb10RblA', 2), 'ideas': ('vtIzMaLkCaM', 2),
    'games': ('6IjWF62a3d0', 3), 'outdoors': ('iys_pmJSp9M', 1), 'music': ('mmd0SSALOS4', 3),
    'sports': ('eatF7QHwga4', 3), 'plants': ('b5Xgw_DqmEw', 1), 'art': ('oM5Z7Wny4DA', 3),
    'health': ('wDykOfImzkM', 2), 'money': ('5rhHm6WWOIs', 1), 'learn': ('6CirWwz9GW8', 2),
    'home': ('gIozVS_3NfY', 2), 'cars': ('1GgwxDmRrT4', 1), 'animals': ('Ngc5X_wba78', 1),
}
DROP = {  # this week's uploads left out of the board
    'essays': ['Avengers Doomsday', 'Invade Taiwan', 'Epstein'],
    'comedy': ['KT: Behind the Tape'],
    'docs': ['Political Strategist', 'Former NATO Chief'],
    'outdoors': ["L.A's Worst Hood"],
    'money': ['Fellow Millionaires', 'Silver Crashed', 'Create Wealth', 'Give me 12 minutes'],
    'learn': ['Birthday Edit', 'Made My Mom Cry', 'sexy ways', 'Focus on Yourself'],
    'cars': ['$21,500 Truck'],
    'animals': ['Cat TV'],
}
UA = {'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)'}
get = lambda u: urllib.request.urlopen(urllib.request.Request(u, headers=UA), timeout=30).read()
SRC = {g['id']: g for g in json.load(open('genres-src.json', encoding='utf-8'))['genres']}
def thumb(i):  # rail pictures, as fetch_genres.py makes them
    p = f'img/gx/{i}.webp'
    if os.path.exists(p): return
    for n in ('mqdefault', 'hqdefault'):
        try:
            im = Image.open(io.BytesIO(get(f'https://i.ytimg.com/vi/{i}/{n}.jpg'))).convert('RGB'); W, H = im.size
            if W / H < 1.6: nh = int(W * 9 / 16); im = im.crop((0, (H - nh) // 2, W, (H - nh) // 2 + nh))
            im.resize((320, 180), Image.LANCZOS).save(p, quality=80); return
        except Exception: pass
    print('no picture', i)
for g in d['genres']:
    g['subs'] = SRC[g['id']]['subs']  # rails: at most two videos from one creator (make-genres.js)
    for s in g['subs']:
        for v in s['v']: thumb(v['id'])
    vid, k = HERO[g['id']]
    g['hero'] = vid
    p = f"img/gh/{g['id']}.webp"
    Image.open(io.BytesIO(get(f'https://i.ytimg.com/vi/{vid}/maxres{k}.jpg'))).convert('RGB').resize((1280, 720), Image.LANCZOS).save(p, quality=80)
    bad = DROP.get(g['id'], [])
    g['new'] = [v for v in g['new'] if not any(b.lower() in v['t'].lower() for b in bad)]
    for v in g['new'] + [x for s in g['subs'] for x in s['v']]:
        v['t'] = ' '.join(v['t'].replace('\u200d', '').split())
    print(g['id'], len(g['new']))
json.dump(d, open('genres.json', 'w', encoding='utf-8'), ensure_ascii=False)
