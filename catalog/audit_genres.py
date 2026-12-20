"""Leave-one-out check of every catalog channel's genre against its neighbours (genre_model)."""
import json, sys
from collections import defaultdict
sys.path.insert(0, '.')
import genre_model as gm
m = gm.model()
cat = json.load(open('out/catalog.json', encoding='utf-8'))
titles = defaultdict(list)
for v in cat['videos']:
    titles[v.get('cid') or v.get('channel_id') or v.get('ch')].append(v.get('t') or '')
rows = []
for i, c in enumerate(m.ch):
    g, s, why = m.place(titles.get(c['id'], []), c.get('desc') or '', skip=i, min_sim=.08, min_share=.7)
    if g and g != c['g']:
        rows.append((c['name'], c['g'] + '/' + c['s'], g + '/' + s, c['placed_by'][:40], why[:60], len(titles.get(c['id'], []))))
    elif g and s != c['s']:
        rows.append((c['name'], c['g'] + '/' + c['s'], 'SUB ' + g + '/' + s, c['placed_by'][:40], why[:60], len(titles.get(c['id'], []))))
for r in sorted(rows, key=lambda r: (r[2].startswith('SUB'), r[1])):
    print(' | '.join(map(str, r)))
print(len(m.ch), 'channels;', sum(1 for r in rows if not r[2].startswith('SUB')), 'genre disagreements;', sum(1 for r in rows if r[2].startswith('SUB')), 'sub disagreements', file=sys.stderr)
