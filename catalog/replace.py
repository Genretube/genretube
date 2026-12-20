"""Re-place every channel and video in out/catalog.json into the current genre tree (genres.py), with no network.

    python replace.py          re-place and save
    python replace.py --dry    only print what would move

Run it after changing genres.py, then export_app.py and export_gt.py.
- A channel keeps its genre, except one placed only by words or by YouTube's category, which moves to a new genre
  when its own titles clearly point there (build.placement_sure).
- Inside its genre a channel moves to the sub-genre its titles point to most, when that is clearly ahead of the one
  it has (so splitting "Physics & space" into Physics and Space moves the space channels).
- Every video is placed again with build.place_video.
"""
import collections, json, sys
from pathlib import Path
import build
from genres import GENRES

DRY = '--dry' in sys.argv
P = Path(__file__).resolve().parent / 'out' / 'catalog.json'
cat = json.loads(P.read_text('utf-8'))
titles = collections.defaultdict(list)
for v in cat['videos']:
    titles[v['ch']].append(v.get('t') or '')

moved_g, moved_s = [], []
for c in cat['channels']:
    tl = titles.get(c['id'], [])
    text = ' '.join([c.get('desc') or ''] + tl)
    by = c.get('placed_by') or ''
    g, s = c['g'], c['s']
    if g not in GENRES:
        continue
    # a new genre, only for channels nobody placed by hand or by a list heading
    if by.startswith('placed by words') or by.startswith('placed by YouTube'):
        sc = build.score_text(text)
        if sc:
            gs = collections.Counter()
            for (gg, _), n in sc.items():
                gs[gg] += n
            g2 = gs.most_common(1)[0][0]
            if g2 != g and build.placement_sure(tl, c.get('desc'), g2):
                moved_g.append((c['name'], f'{g}/{s}', g2))
                g = g2
                s = None
    # the sub-genre inside the genre
    if 'placed by you in the mock' not in by:
        sc = build.score_text(text, g)
        if sc:
            best = max(sc, key=sc.get)
            cur = sc.get((g, s), 0) if s else 0
            if s is None or s not in GENRES[g][2] or (best[1] != s and sc[best] >= 2 and sc[best] >= 1.5 * max(cur, 1)):
                if s != best[1]:
                    moved_s.append((c['name'], f"{c['g']}/{c['s']}", f'{g}/{best[1]}'))
                s = best[1]
    if s is None or s not in GENRES[g][2]:
        s = next(iter(GENRES[g][2]))
    c['g'], c['s'] = g, s

chan = {c['id']: c for c in cat['channels']}
vmove = collections.Counter()
for v in cat['videos']:
    c = chan.get(v['ch'])
    if not c:
        continue
    s2 = build.place_video(v.get('t'), c['g'], c['s'])
    if (v['g'], v['s']) != (c['g'], s2):
        vmove[f"{c['g']}/{s2}"] += 1
    v['g'], v['s'] = c['g'], s2

passed = [c for c in cat['channels'] if c['verdict'] == 'passed']
cat['genres'] = []
for gid, (name, color, subs) in GENRES.items():
    gv = [v for v in cat['videos'] if v['g'] == gid]
    cat['genres'].append({'id': gid, 'name': name, 'color': color,
                          'creators': sum(1 for c in passed if c['g'] == gid), 'videos': len(gv),
                          'subs': [{'id': s, 'name': n, 'videos': sum(1 for v in gv if v['s'] == s)} for s, (n, _) in subs.items()]})

print(f'{len(moved_g)} channels to a new genre, {len(moved_s)} to another sub-genre, {sum(vmove.values())} videos re-placed')
for m in moved_g[:40]:
    print('  genre', m)
for k, n in vmove.most_common(60):
    print(f'  {n:5}  {k}')
for g in cat['genres']:
    print(f"{g['id']:12} {g['creators']:4} creators {g['videos']:6} videos | " + ', '.join(f"{s['name']} {s['videos']}" for s in g['subs']))
if not DRY:
    P.write_text(json.dumps(cat, ensure_ascii=False), 'utf-8')
    print('saved', P)
