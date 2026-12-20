"""The phone's trained slop check (android/gt-slopmodel.js) must give the same answers as catalog/slopmodel.py.
Runs both on every stored channel check (app/cache/checks.json) and compares probability, verdict and reason text."""
import json, subprocess, sys, pathlib, tempfile
ROOT = pathlib.Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / 'catalog'))
import slopmodel

M = slopmodel.load()
checks = json.loads((ROOT / 'app' / 'cache' / 'checks.json').read_text('utf-8'))
outs = [c['out'] for c in checks.values() if c.get('out') and c['out'].get('videos')]
want = [slopmodel.judge(o, M) for o in outs]
tmp = pathlib.Path(tempfile.mkdtemp()) / 'outs.json'
tmp.write_text(json.dumps(outs, ensure_ascii=False), 'utf-8')
js = r"""
const m = require(process.argv[1]), fs = require('fs');
const M = JSON.parse(fs.readFileSync(process.argv[2], 'utf8')), outs = JSON.parse(fs.readFileSync(process.argv[3], 'utf8'));
process.stdout.write(JSON.stringify(outs.map(o => m.judge(o, M))));
"""
got = json.loads(subprocess.run(['node', '-e', js, str(ROOT / 'android' / 'gt-slopmodel.js'), str(slopmodel.MODEL_FILE), str(tmp)],
                                capture_output=True, text=True, encoding='utf-8', check=True).stdout)
bad = 0
for o, w, g in zip(outs, want, got):
    if abs(w[1] - g[1]) > 1e-9 or w[0] != g[0] or w[2] != g[2]:
        bad += 1
        if bad <= 5:
            print('DIFF', o.get('name'), w, g)
print(f'{len(outs)} checks, {bad} differ, {sum(w[0] for w in want)} flagged')
sys.exit(1 if bad else 0)
