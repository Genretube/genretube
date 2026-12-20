"""The phone's slop decision (android/gt-slopscore.js) must give the same answers as catalog/slopscore.py.
Runs both on every stored rule list (app/cache/checks.json and catalog/out/catalog.json) plus edge cases, and compares
verdict, doubt, points, the parts behind them and the reason text."""
import json, subprocess, sys, pathlib, tempfile
ROOT = pathlib.Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / 'catalog'))
import slopscore

checks = json.loads((ROOT / 'app' / 'cache' / 'checks.json').read_text('utf-8'))
cat = json.loads((ROOT / 'catalog' / 'out' / 'catalog.json').read_text('utf-8'))
cases = [[c['out'].get('rules') or {}, c['out'].get('g')] for c in checks.values() if c.get('out')]
cases += [[c.get('rules') or {}, c.get('g')] for c in cat['channels']]
R = lambda st, t: {'status': st, 'text': t}
cases += [   # edge cases: rounding halves, extremes, shrinkage, tech genre, hard facts, good signs
    [{'farm': R('fail', '50% of titles are sleep/relax marathons or compilations'), 'length': R('ok', '100% of its last 5 uploads are 8+ min (median 9 min)')}, 'music'],
    [{'ai': R('warn', '7.5% of titles are "AI analysed / AI reveals" videos')}, 'computing'],
    [{'ai': R('fail', '25% of titles are "AI analysed / AI reveals" videos')}, 'history'],
    [{'outrage': R('warn', '1 of 3 titles look like political outrage')}, 'news'],
    [{'ailabel': R('fail', 'YouTube labels 2 of 3 sampled uploads "Made with AI"')}, 'science'],
    [{'ailabel': R('info', 'YouTube labels 1 of 3 sampled uploads "Made with AI"'), 'rate': R('warn', '6.5 long uploads a week over the last 4 weeks')}, 'science'],
    [{'likes': R('ok', '1 like per 20 views, 3.2x the Science median'), 'comments': R('ok', '0 of 40 top comments complain; 9 praise it ("thank you")'),
      'hn': R('ok', 'on Hacker News 3 times, 900 points'), 'mystery': R('fail', '35% of titles are mystery-bait')}, 'science'],
    [{'dislikes': R('warn', '9.5% dislikes on its last 3 long videos (estimate)'), 'likes': R('warn', '1 like per 400 views, 0.2x the Games median'),
      'quiet': R('warn', 'only 2 comments on its 2 sampled videos, which have 90,000 views between them')}, 'games'],
    [{'script': R('fail', 'transcript relies on heavy partisan outrage/slurs (6 attack phrases)'), 'edgy': R('warn', '3 of 20 titles are edgelord or brain-rot bait')}, 'news'],
    [{'trained': R('warn', 'the trained check rates it 99% slop-like: titles keep using "ancient"'), 'template': R('fail', '60% of titles end in the same label ("sleep story")')}, 'history'],
    [{}, None],
]
want = [slopscore.score(r, g) for r, g in cases]
tmp = pathlib.Path(tempfile.mkdtemp()) / 'cases.json'
tmp.write_text(json.dumps(cases, ensure_ascii=False), 'utf-8')
js = r"""
const m = require(process.argv[1]), fs = require('fs');
const cases = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
process.stdout.write(JSON.stringify(cases.map(([r, g]) => { const s = m.score(r, g); return [s, m.summary(s)]; })));
"""
got = json.loads(subprocess.run(['node', '-e', js, str(ROOT / 'android' / 'gt-slopscore.js'), str(tmp)],
                                capture_output=True, text=True, encoding='utf-8', check=True).stdout)
close = lambda a, b: abs(a - b) < 1e-9
bad = 0
for (r, g), w, (gs, gsum) in zip(cases, want, got):
    same = (w['verdict'] == gs['verdict'] and w['doubt'] == gs['doubt'] and close(w['points'], gs['points']) and close(w['content'], gs['content'])
            and w['hard'] == gs['hard'] and w['why'] == gs['why'] and slopscore.summary(w) == gsum
            and [(k, t) for k, _, t in w['parts']] == [(k, t) for k, _, t in gs['parts']] and all(close(a[1], b[1]) for a, b in zip(w['parts'], gs['parts']))
            and [(k, t) for k, _, t in w['good']] == [(k, t) for k, _, t in gs['good']] and all(close(a[1], b[1]) for a, b in zip(w['good'], gs['good'])))
    if not same:
        bad += 1
        if bad <= 5:
            print('DIFF', json.dumps(r, ensure_ascii=False)[:300], '\n  py', slopscore.summary(w), w['verdict'], w['doubt'], '\n  js', gsum, gs['verdict'], gs['doubt'])
# the farm-formula rule on every catalogue channel's and stored check's titles
import collections
T = collections.defaultdict(list)
for v in cat['videos']:
    T[v.get('ch')].append(v.get('t') or '')
tl = [T[c['id']][:30] for c in cat['channels']] + [[v.get('t') for v in (c['out'].get('videos') or [])][:30] for c in checks.values() if c.get('out')]
tl += [['The ENTIRE History of Rome', 'Every Roman Emperor Explained', 'Größe explained', 'Your Life as a Viking', 'What If You Woke Up in 1300?', '4K Documentary: Alps', 'x']]
tmp2 = tmp.parent / 'titles.json'
tmp2.write_text(json.dumps(tl, ensure_ascii=False), 'utf-8')
gh = json.loads(subprocess.run(['node', '-e', "const m=require(process.argv[1]);const t=JSON.parse(require('fs').readFileSync(process.argv[2],'utf8'));process.stdout.write(JSON.stringify(t.map(x=>m.hooksRule(x))))",
                                str(ROOT / 'android' / 'gt-slopscore.js'), str(tmp2)], capture_output=True, text=True, encoding='utf-8', check=True).stdout)
hb = 0
for x, g in zip(tl, gh):
    w = slopscore.hooks_rule(x)
    if (list(w) if w else None) != g:
        hb += 1
        if hb <= 3:
            print('HOOK DIFF', w, g)
print(f'{len(tl)} title lists for the farm-formula rule, {hb} differ')
bad += hb
print(f'{len(cases)} rule lists, {bad} differ; python: {sum(w["verdict"] == "rejected" for w in want)} rejected, {sum(w["doubt"] for w in want)} in doubt')
sys.exit(1 if bad else 0)
