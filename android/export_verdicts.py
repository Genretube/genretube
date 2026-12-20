"""Writes what the phone app needs to judge channels the way the computer does, into its assets:
  gt-verdicts.json  the slop verdict of every channel the computer knows (catalog + stored checks), with names
  gt-rules.json     the genre tree and its words, YouTube's categories, each genre's median like rate
  gt-model.json     the genre model (genre_model.py), trimmed: each catalog channel's strongest words
Run by sync-assets.sh with the assets folder as the argument."""
import json, math, sys, pathlib
from collections import Counter, defaultdict
ROOT = pathlib.Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / 'app'))
sys.path.insert(0, str(ROOT / 'catalog'))
import server
import genre_model
from genres import GENRES, YT_CATEGORY

dst = pathlib.Path(sys.argv[1])
server.load_catalog()
server.load_checks()
out = {}
for cid in set(server.CHANNELS) | set(server._checks):
    try:
        v = server.verdict_of(cid)
        if v:
            c = server.CHANNELS.get(cid) or (server._checks.get(cid) or {}).get('out') or {}
            v['name'] = c.get('name')
            v['cat'] = cid in server.CHANNELS
            out[cid] = v
    except Exception:
        pass
(dst / 'gt-verdicts.json').write_text(json.dumps(out, separators=(',', ':')), 'utf-8')
print(len(out), 'verdicts')

rules = {'genres': {g: {'name': n, 'subs': {s: [sn, w] for s, (sn, w) in subs.items()}} for g, (n, _, subs) in GENRES.items()},
         'ytcat': YT_CATEGORY, 'gmed': server.GMED}
(dst / 'gt-rules.json').write_text(json.dumps(rules, separators=(',', ':')), 'utf-8')

# the genre model, trimmed to each channel's TOP strongest words (cosine on the trimmed vectors, checked below)
TOP = 120
m = genre_model.Model()
vecs = []
for v in m.vecs:
    top = sorted(v.items(), key=lambda x: -x[1])[:TOP]
    vecs.append({t: round(w, 4) for t, w in top})
keep = {t for v in vecs for t in v}
model = {'idf': {t: round(x, 3) for t, x in m.idf.items()}, 'stop': sorted(genre_model.STOP),
         'ch': [{'g': c['g'], 's': c['s'], 'n': c['name'], 'v': vecs[i]} for i, c in enumerate(m.ch)]}
(dst / 'gt-model.json').write_text(json.dumps(model, separators=(',', ':'), ensure_ascii=False), 'utf-8')

# how close the trimmed model stays to the full one: leave-one-out genre on every catalog channel
post = defaultdict(list)
for i, v in enumerate(vecs):
    for t, w in v.items():
        post[t].append((i, w))
cat = json.load(open(ROOT / 'catalog' / 'out' / 'catalog.json', encoding='utf-8'))
titles = defaultdict(list)
for v in cat['videos']:
    titles[v.get('cid') or v.get('channel_id') or v.get('ch')].append(v.get('t') or v.get('title') or '')
same = n = 0
for i, c in enumerate(m.ch):
    full = m.place(titles.get(c['id'], []), c.get('desc'), skip=i)[0]
    q = m.vec(Counter(genre_model.tokens(' '.join([c.get('desc') or ''] + titles.get(c['id'], [])))))
    sim = defaultdict(float)
    for t, w in q.items():
        for j, w2 in post.get(t, ()):
            sim[j] += w * w2
    sim.pop(i, None)
    nb = sorted(sim.items(), key=lambda x: -x[1])[:genre_model.K]
    trimmed = None
    if nb and nb[0][1] >= genre_model.MIN_SIM:
        gw = defaultdict(float)
        for j, s in nb:
            gw[m.ch[j]['g']] += s
        g = max(gw, key=gw.get)
        trimmed = g if gw[g] / sum(gw.values()) >= genre_model.MIN_SHARE else None
    n += 1
    same += full == trimmed
print(f'model: {len(m.ch)} channels, {len(model["idf"])} words; trimmed agrees with full on {same}/{n} ({same / n:.1%})')
