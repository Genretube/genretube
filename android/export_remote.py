"""Writes the verdict file phones download from GitHub between app updates (gt-judge.js remoteVerdicts).

    python android/export_remote.py VERDICTS.json [DENY.json] OUT.json

VERDICTS.json is what export_verdicts.py writes (gt-verdicts.json: {cid: {verdict, g, s, why, ...}}).
DENY.json is the reviewed hate / fake-news list (release-data/deny.json), one entry per channel id:
    {"UC...": {"tier": "block" | "warn" | "state" | "norec", "why": "short public reason", "src": "https://..."}}
  block: never shown in suggestions, and opening it shows why. warn: a warning label, and not suggested to people
  who don't follow it. state: a "State media" label, same. norec: no label, only kept out of suggestions.
  A plain string value means block. Keys starting with "_" are notes and are ignored.
OUT.json goes to release-data/gt-verdicts.json, which a daily job copies to the root of github.com/Genretube/genretube.
Phones fetch https://raw.githubusercontent.com/Genretube/genretube/main/gt-verdicts.json at most once a day.

Format (compact, so tens of thousands of channels stay small):
    {"v": 1, "built": "2026-12-15", "ch": {"UC...": ["p", "history", "military", ""]}, "deny": {"UC...": "reason"},
     "flag": {"UC...": ["w" | "s" | "n", "reason", "https://source"]}}
Verdict letters: p passed, d passed but in doubt (not suggested to people who don't follow it), r rejected,
t too little to judge. (s, mostly short videos, is no longer written: length is not slop. 1.20 and older skip 'd'.)"""
import json, re, sys, datetime, pathlib

UC = re.compile(r'^UC[\w-]{22}$')
LETTER = {'passed': 'p', 'rejected': 'r', 'thin': 't'}

args = sys.argv[1:]
if len(args) not in (2, 3):
    sys.exit(__doc__)
src, out = pathlib.Path(args[0]), pathlib.Path(args[-1])
deny_in = json.loads(pathlib.Path(args[1]).read_text('utf-8')) if len(args) == 3 else {}

verdicts = json.loads(src.read_text('utf-8'))
ch = {}
for cid, v in verdicts.items():
    if not UC.match(cid) or not isinstance(v, dict) or v.get('verdict') not in LETTER:
        continue
    doubt = v['verdict'] == 'passed' and v.get('doubt')
    why = (v.get('why') or '')[:160] if v.get('verdict') != 'passed' or doubt else ''
    ch[cid] = ['d' if doubt else LETTER[v['verdict']], v.get('g') or '', v.get('s') or '', why]
FL = {'warn': 'w', 'state': 's', 'norec': 'n'}
deny, flag = {}, {}
for cid, r in deny_in.items():
    if not UC.match(cid):
        continue
    if isinstance(r, str):
        r = {'tier': 'block', 'why': r}
    why, src = str(r.get('why') or '')[:200], str(r.get('src') or '')
    src = src[:300] if src.startswith('https://') else ''
    if r.get('tier') == 'block':
        deny[cid] = why
    elif r.get('tier') in FL:
        flag[cid] = [FL[r['tier']], why, src]
bad = [cid for cid in deny_in if not UC.match(cid) and not cid.startswith('_')]
if bad:
    print('skipped (not a channel id, resolve these first):', ', '.join(bad[:20]))

doc = {'v': 1, 'built': datetime.date.today().isoformat(), 'ch': ch, 'deny': deny, 'flag': flag}
out.write_text(json.dumps(doc, separators=(',', ':'), ensure_ascii=False), 'utf-8')
print(f'{len(ch)} verdicts, {len(deny)} blocked, {len(flag)} labelled or not suggested -> {out} ({out.stat().st_size // 1024} KB)')
