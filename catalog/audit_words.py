import json, sys
from collections import defaultdict
sys.path.insert(0, '.')
import genre_model as gm, build
m = gm.model()
cat = json.load(open('out/catalog.json', encoding='utf-8'))
t = defaultdict(list)
for v in cat['videos']: t[v['ch']].append(v['t'] or '')
idx = {c['id']: i for i, c in enumerate(m.ch)}
n = bad = 0
for c in cat['channels']:
    if c['verdict'] != 'passed' or not c['placed_by'].startswith('placed by words'): continue
    n += 1
    ti = t[c['id']]
    sure = build.placement_sure(ti, c.get('desc') or '', c['g'])
    g2, s2, why = m.place(ti, c.get('desc') or '', skip=idx.get(c['id']), min_sim=.08, min_share=.5)
    if not sure and g2 != c['g']:
        bad += 1
        print(f"{c['id']}|{c['name'][:26]}|{c['g']}/{c['s']}|{len(ti)}|{' / '.join(x[:34] for x in ti[:5])}")
print(n, 'placed by words;', bad, 'neither judge confirms', file=sys.stderr)
