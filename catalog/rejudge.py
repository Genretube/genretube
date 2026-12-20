"""Re-judge every channel in out/catalog.json from its stored rules with build.verdict (slopscore.py's points, no network)."""
import json, collections
from pathlib import Path
import build
P = Path(__file__).resolve().parent / 'out' / 'catalog.json'
cat = json.loads(P.read_text('utf-8'))
titles = collections.defaultdict(list)
for v in cat['videos']:
    titles[v.get('ch')].append(v.get('t') or '')
before = collections.Counter(c['verdict'] for c in cat['channels'])
flips = []
for c in cat['channels']:
    if (c.get('note') or '').startswith('fits no genre'):
        continue   # rejected by hand for its genre (genre_fixes.json), not for slop
    c['rules'], s = build.verdict(c['rules'], c.get('g'), c.get('name'), titles[c['id']])
    v = s['verdict']
    if v != c['verdict'] or s['doubt'] != bool(c.get('doubt')):
        flips.append((c['verdict'] + (' (doubt)' if c.get('doubt') else ''), v + (' (doubt)' if s['doubt'] else ''), c['name'], c['rules']['points']['text']))
    c['verdict'] = v
    c['doubt'] = s['doubt']
    if v != 'passed' and s['why']:
        c['note'] = s['why']
P.write_text(json.dumps(cat, ensure_ascii=False), 'utf-8')
print('before', dict(before), 'after', dict(collections.Counter(c['verdict'] for c in cat['channels'])))
print('in doubt:', sum(bool(c.get('doubt')) for c in cat['channels']))
for f in flips:
    print(' ', f[0], '->', f[1], '|', f[2], '|', f[3])
