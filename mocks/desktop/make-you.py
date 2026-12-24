# Writes you.json: the You page's data (history, playlists, downloads, notebook, taste), all from videos the other
# boards already have pictures for. Watch time is worked out from the history, so every number on the page adds up.
import json, os, re, random
d = json.load(open('data.json', encoding='utf-8'))
fd = json.load(open('feed.json', encoding='utf-8'))
fw = json.load(open('following.json', encoding='utf-8'))
w = json.load(open('watch.json', encoding='utf-8'))
r = json.load(open('read.json', encoding='utf-8'))
root = set(x[:-5] for x in os.listdir('img') if x.endswith('.webp'))
ff = set(x[:-5] for x in os.listdir('img/f') if x.endswith('.webp'))
avs = set(x[:-5] for x in os.listdir('img/av'))

# channel name -> id, for avatars
cid = {}
for k, c in fw['creators'].items(): cid[c['n']] = k
for k, c in fd.get('chans', {}).items():
    if c.get('n'): cid.setdefault(c['n'], k)

pool = {}
for k in ['hero', 'cont', 'picks', 'fresh', 'next', 'outside']:
    for v in d[k]:
        if v['id'] in root: pool[v['id']] = dict(v, src='img/%s.webp' % v['id'])
for v in fd['items'] + fw['vids']:
    if v['id'] in ff and v['id'] not in pool: pool[v['id']] = dict(v, src='img/f/%s.webp' % v['id'])
for v in pool.values():
    v['cid'] = v.get('cid') or cid.get(v['ch'], '')
    if v['cid'] not in avs: v['cid'] = ''
secs = lambda s: sum(int(x) * 60 ** i for i, x in enumerate(reversed(s.split(':'))))

# the last two weeks, by hand: [days ago, video, how much of it]
HAND = [
    (0, 'MiUHjLxm3V0', .38), (0, 'aoag03mSuXQ', 1), (0, 'cDxVYQrxeiQ', 1),
    (1, '3dDEkK_QHD0', 1), (1, 'pWZ9ZVRQ0Nw', 1), (1, 'PhW2BjFQCZM', .46), (1, '_y9JuojAIg0', 1),
    (2, 'Lhx1j6FShA8', .64), (2, 'IQqtsm-bBRU', 1),
    (3, 'Y0HfmYBlF8g', 1), (3, '6l-RWZ8KiFU', 1), (3, 'NBXu6Z9Fw_M', 1),
    (4, 'B2482h_TNwg', 1), (4, 'dX9CGRZwD-w', .22),
    (5, 'gLkbK8h_9fc', 1), (5, 'k3Q9UWWiPsQ', 1), (5, 'X1QgbYxe9GI', 1),
    (6, 'YpKej05RgsY', .31), (6, 'tsuSylVVx2w', 1),
    (7, 'TumxO2glmPQ', 1), (8, 'uwGBBAv8PBI', 1), (8, 'HSRmfNDk87s', 1), (10, 'WbM7GP7QoEM', 1), (12, 'k5yf-bbHjsY', 1),
    (9, 'mxpuV33vpNk', 1), (9, '82bDdAJ_UnI', 1),
    (11, 'tz23G_UXCGA', 1), (11, 'p5xloHaYmvU', 1), (11, '0V-4lQYNugA', 1),
    (13, 'hX21ctsGhNc', 1), (13, 'y1KipwEoRBA', .55),
]
LATER = ['mbb-KjhMmOI', 'nHe54mWdVuU', 'KfODG5REyss', 'GmwaJnj6pfY', 'wqGxqxePihE', 'gvCZPp5-jek', 'LWdG_shXm5I', 'h9Z4oGN89MU', 'aa6YISbAJEA']
FAV = ['IQqtsm-bBRU', 'aoag03mSuXQ', 'B2482h_TNwg', '3dDEkK_QHD0', 'gLkbK8h_9fc', 'Y0HfmYBlF8g', 'NBXu6Z9Fw_M']
PLS = [
    ('chips', 'How chips are made', ['B2482h_TNwg', 'dX9CGRZwD-w', 'rZwuDOaWbCc', 'cDxVYQrxeiQ', 'pxkCeRGgvqM', 'nIzRMNjTm50', 'TfhL5kBiQVI', 'ZZTC_dXcC2o']),
    ('long', 'Long reads', ['YpKej05RgsY', 'MiUHjLxm3V0', 'aoag03mSuXQ', 'DAX2_mPr9W8', 'y1KipwEoRBA', 's74HmD5gonE']),
    ('xmas', 'Christmas cooking', ['3dDEkK_QHD0', '6l-RWZ8KiFU', 'GnQJCPlPsuo', '1wtqXOAHfks', 'UK2h6c50tXc']),
    ('flight', 'For the flight', []),
]
DL = ['CSksN3XLepQ', 'nHe54mWdVuU', 'gLkbK8h_9fc', '6l-RWZ8KiFU', 'PhW2BjFQCZM']
NI = ['Kef7hXQ2Be8', 'lk4lBV5wgGM']

# older history: the rest of the pool in your genres, one or two a day, going back to early November
random.seed(7)
used = set(x[1] for x in HAND) | set(LATER) | set(NI)
older = [v for v in pool.values() if v['id'] not in used and v['g'] in ('science', 'history', 'engineering', 'docs', 'food', 'computing', 'essays') and secs(v['dur']) > 240]
random.shuffle(older)
hist, day = [list(x) for x in HAND], 14
for v in older[:80]:
    hist.append([day, v['id'], 1 if random.random() > .18 else round(random.uniform(.25, .8), 2)])
    day += random.choice([0, 0, 1, 1, 1])
    if day > 49: break
# a few you watched twice
again = {'B2482h_TNwg': 2, 'IQqtsm-bBRU': 2}

ids = set(x[1] for x in hist) | set(LATER) | set(FAV) | set(DL) | set(NI) | {i for p in PLS for i in p[2]}
miss = [i for i in ids if i not in pool]
assert not miss, miss
V = {i: {k: pool[i].get(k) for k in ('id', 't', 'ch', 'cid', 'dur', 'g', 'views', 'pub', 'src')} for i in ids}

# downloads: about 10 MB a minute at 720p
dl = [{'id': i, 'mb': round(secs(pool[i]['dur']) / 60 * 10.2)} for i in DL]

# notebook: lines from the Watch board's real captions, and one from its Read tab
C = w['cues']
def at(t, stop):
    i = min(range(len(C)), key=lambda k: abs(C[k][0] - t)); s = ''
    while i < len(C):
        s += ' ' + C[i][2]; i += 1
        if stop in s: break
    s = re.sub(r'^\s*-\s*|\s+-\s+\[[^\]]+\]\s*', ' ', s).strip()
    return s[:s.index(stop) + len(stop)].strip()
notes = [
    {'id': 'n1', 'vid': w['id'], 't': 108, 'q': at(108, 'surface of the Sun.')},
    {'id': 'n2', 'vid': w['id'], 't': 136, 'q': at(136, 'in the universe.')},
    {'id': 'n3', 'vid': w['id'], 't': 894, 'q': at(894, 'a millimeter high.')},
    {'id': 'n4', 'vid': w['id'], 't': 1234, 'q': at(1234, 'make it to the wafer.'), 'n': 'Compare with the newer machines'},
]
txt = re.sub(r'<[^>]+>', '', r['topics'][0]['html'])
m = re.search(r'ASML was founded in 1984[^.]*\.', txt)
notes.append({'id': 'n5', 'vid': w['id'], 'read': r['topics'][0]['t'], 'q': m.group(0)})
for n in notes: print(n.get('t'), n['q'])

you = {
    'v': V, 'hist': [{'d': a, 'id': b, 'p': c} for a, b, c in hist], 'again': again,
    'later': LATER, 'fav': FAV, 'pls': [{'id': a, 'n': b, 'v': c} for a, b, c in PLS], 'dl': dl,
    'wlch': ['UCMOqf8ab-42UUQIdVoKwjlQ', cid.get('Asianometry', '')],
    'notes': notes, 'ni': NI, 'mutW': ['reaction', 'unboxing', 'prank'], 'mut': [],
    'gfol': ['science', 'history', 'engineering', 'docs', 'food'],
    'slop': {'relaxed': 66, 'balanced': 112, 'strict': 281, 'nch': 1547},
}
json.dump(you, open('you.json', 'w', encoding='utf-8'), ensure_ascii=False)
print(len(hist), 'history,', len(V), 'videos, oldest', max(x[0] for x in hist), 'days ago')
