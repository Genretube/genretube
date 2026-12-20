"""The trained slop check: a small logistic model over what a channel check already has.

It reads only the check result (`out` from server.check / gt-judge.js check): the rule results, the recent long
uploads (title, length, views, likes, date) and the description. No extra requests, a few hundred multiplications.
It can only add a rejection on top of the rules (`apply`); it never passes a channel the rules reject.

    python catalog/slopmodel.py train     cross-validate on catalog/labels/labels.json, report, write slop_model.json
    python catalog/slopmodel.py dump F    write the labelled checks to F (for the JS parity test)

android/gt-slopmodel.js is the same code for the phone; tests/slopmodel_parity.mjs checks they agree.
"""
import json, math, random, re, statistics, sys, pathlib
from datetime import date

HERE = pathlib.Path(__file__).resolve().parent
MODEL_FILE = HERE / 'slop_model.json'
TOK = re.compile(r'[a-z]{3,}')
MAIL = re.compile(r'[\w.+-]+@[\w-]+\.[\w.]+')


def _med(xs, d=0.0):
    xs = sorted(xs)
    if not xs:
        return d
    n = len(xs)
    return xs[n // 2] if n % 2 else (xs[n // 2 - 1] + xs[n // 2]) / 2


def _sd(xs):
    if len(xs) < 2:
        return 0.0
    m = sum(xs) / len(xs)
    return math.sqrt(sum((x - m) ** 2 for x in xs) / (len(xs) - 1))


def words(out):
    """share of titles each word appears in (titles only, lower case, 3+ letters)"""
    ts = [(v.get('t') or '').lower() for v in out.get('videos') or []]
    if not ts:
        return {}
    c = {}
    for t in ts:
        for w in set(TOK.findall(t)):
            c[w] = c.get(w, 0) + 1
    return {w: n / len(ts) for w, n in c.items()}


def numbers(out):
    """everything but the words, as name -> value (missing data is 0 with its own flag)"""
    vs = out.get('videos') or []
    f = {}
    for k, r in (out.get('rules') or {}).items():
        if k == 'trained':   # this check's own result is never one of its inputs
            continue
        st = (r or {}).get('status')
        if st in ('fail', 'warn'):
            f[f'r:{k}:{st}'] = 1.0
    views = [v.get('views') or 0 for v in vs]
    f['views'] = math.log10(1 + _med(views))
    lv = [math.log10(1 + x) for x in views]
    f['views_spread'] = _sd(lv)
    ds = []
    for v in vs:
        try:
            ds.append(date.fromisoformat(v['pub']))
        except Exception:
            pass
    ds.sort()
    span = (ds[-1] - ds[0]).days if len(ds) > 1 else 0
    wk = (len(ds) - 1) / span * 7 if span else 0.0
    f['per_week'] = math.log1p(min(wk, 30.0))
    f['no_dates'] = 0.0 if span else 1.0
    f['busy_unseen'] = f['per_week'] * max(0.0, 4.0 - f['views'])     # many uploads, few views each
    durs = [v.get('dur') or 0 for v in vs if v.get('dur')]
    f['length'] = math.log10(max(60, _med(durs, 60))) if durs else 0.0
    f['length_same'] = 1.0 - min(1.0, _sd(durs) / (sum(durs) / len(durs))) if len(durs) > 1 and sum(durs) else 0.0
    lk = [v['likes'] / v['views'] for v in vs if v.get('likes') is not None and (v.get('views') or 0) >= 100]
    f['likes'] = 100 * _med(lk) if lk else 0.0
    f['no_likes'] = 0.0 if lk else 1.0
    f['uploads'] = len(vs) / 30
    ts = [v.get('t') or '' for v in vs]
    letters = sum(sum(ch.isalpha() for ch in t) for t in ts)
    f['caps'] = sum(sum(ch.isupper() for ch in t) for t in ts) / letters if letters else 0.0
    f['digits'] = sum(bool(re.search(r'\d', t)) for t in ts) / len(ts) if ts else 0.0
    f['title_len'] = (sum(len(t) for t in ts) / len(ts) / 60) if ts else 0.0
    first = [t.split()[0].lower() for t in ts if t.split()]
    f['same_start'] = sum(first.count(w) >= 3 for w in first) / len(first) if first else 0.0
    desc = out.get('desc') or ''
    f['desc_len'] = math.log10(1 + len(desc))
    f['desc_mail'] = 1.0 if MAIL.search(desc) else 0.0
    return f


def features(out, vocab):
    f = numbers(out)
    w = words(out)
    for t in vocab:
        if t in w:
            f['w:' + t] = w[t]
    return f


# ---------- the model ----------
def raw_score(f, M):
    z = M['b']
    for k, x in f.items():
        w = M['w'].get(k)
        if w is not None:
            mu, sd = M['norm'].get(k, (0.0, 1.0))
            z += w * (x - mu) / sd
    return z


def prob(out, M):
    f = features(out, M['vocab'])
    z = raw_score(f, M)
    return 1 / (1 + math.exp(-max(-30, min(30, z)))), f


NICE = {'views': ('many views per video', 'few views per video'), 'per_week': ('many uploads a week', 'few uploads a week'),
        'busy_unseen': ('many uploads that few people watch', ''), 'views_spread': ('views that vary a lot', 'every video gets about the same views'),
        'length_same': ('videos all about the same length', 'videos of mixed length'), 'likes': ('many likes for its views', 'few likes for its views'),
        'no_likes': ('no like counts', ''), 'caps': ('shouty titles', 'quiet titles'), 'digits': ('numbers in most titles', 'few numbers in titles'),
        'same_start': ('titles that all start the same way', ''), 'desc_mail': ('a contact address', 'no contact address'),
        'desc_len': ('a long description', 'a thin description'), 'title_len': ('long titles', 'short titles'), 'length': ('long videos', 'shorter videos'),
        'uploads': ('many recent uploads', 'few recent uploads'), 'no_dates': ('no upload dates', '')}


def reasons(f, M, n=2):
    """the features that pushed this channel most toward slop, in words (only things it has, not things it lacks)"""
    parts = []
    for k, w in M['w'].items():
        x = f.get(k, 0.0)
        mu, sd = M['norm'].get(k, (0.0, 1.0))
        c = w * (x - mu) / sd
        if c <= 0 or (k[:2] in ('w:', 'r:') and not x):
            continue
        if k.startswith('w:'):
            t = f'titles keep using "{k[2:]}"'
        elif k.startswith('r:'):
            t = f'the {k.split(":")[1]} rule {"failed" if k.endswith("fail") else "warned"}'
        else:
            t = (NICE.get(k) or (k, k))[0 if x > mu else 1]
        if t:
            parts.append((c, k, t))
    parts.sort(key=lambda x: (-x[0], x[1]))
    return [t for _, _, t in parts[:n]]


_M = None


def load():
    global _M
    if _M is None:
        try:
            _M = json.loads(MODEL_FILE.read_text('utf-8'))
        except Exception:
            _M = False
    return _M or None


def judge(out, M=None):
    """(slop-like, probability, reason text) for a check result; None when there is no model"""
    M = M or load()
    if not M or not out.get('videos'):
        return None
    p, f = prob(out, M)
    hit = p >= M['thr']
    why = ', '.join(reasons(f, M)) if hit else ''
    return hit, p, (f'the trained check rates it {p:.0%} slop-like: {why}' if hit else f'the trained check rates it {p:.0%} slop-like, under its {M["thr"]:.0%} line')


# ---------- training ----------
def fit(X, y, l2, iters=400, lr=0.5):
    """L2 logistic regression by full-batch gradient descent on standardised features; classes weighted equal"""
    keys = sorted({k for x in X for k in x})
    norm = {}
    for k in keys:
        col = [x.get(k, 0.0) for x in X]
        mu = sum(col) / len(col)
        sd = math.sqrt(sum((c - mu) ** 2 for c in col) / len(col)) or 1.0
        norm[k] = (mu, sd)
    Z = [{k: (x.get(k, 0.0) - norm[k][0]) / norm[k][1] for k in keys} for x in X]
    npos = sum(y) or 1; nneg = (len(y) - sum(y)) or 1
    cw = [len(y) / (2 * npos) if t else len(y) / (2 * nneg) for t in y]
    w = {k: 0.0 for k in keys}; b = 0.0
    for _ in range(iters):
        gw = {k: 0.0 for k in keys}; gb = 0.0
        for z, t, c in zip(Z, y, cw):
            s = b + sum(w[k] * v for k, v in z.items())
            p = 1 / (1 + math.exp(-max(-30, min(30, s))))
            e = c * (p - t)
            gb += e
            for k, v in z.items():
                gw[k] += e * v
        n = len(y)
        for k in keys:
            w[k] -= lr * (gw[k] / n + l2 * w[k])
        b -= lr * gb / n
    return {'w': {k: round(v, 5) for k, v in w.items() if abs(v) > 1e-4}, 'b': round(b, 5),
            'norm': {k: [round(norm[k][0], 6), round(norm[k][1], 6)] for k in keys}}


def vocab_of(outs, min_ch):
    df = {}
    for o in outs:
        for t in words(o):
            df[t] = df.get(t, 0) + 1
    return sorted(t for t, n in df.items() if n >= min_ch)


def train(outs, y, l2, min_ch):
    V = vocab_of(outs, min_ch)
    M = fit([features(o, V) for o in outs], y, l2)
    M['vocab'] = V
    return M


def data():
    root = HERE.parent
    checks = json.loads((root / 'app' / 'cache' / 'checks.json').read_text('utf-8'))
    labels = json.loads((HERE / 'labels' / 'labels.json').read_text('utf-8'))
    rows = []
    for r in labels:
        lab = r.get('yours') or r['mine']
        c = checks.get(r['id'])
        if lab in ('S', 'G') and c and c.get('out') and c['out'].get('videos') and c.get('verdict') in ('passed', 'rejected'):
            rows.append((r['id'], r['name'], c['out'], 1 if lab == 'S' else 0, c['verdict'] == 'rejected'))
    return rows


def folds(rows, k, seed):
    rnd = random.Random(seed)
    pos = [r for r in rows if r[3]]; neg = [r for r in rows if not r[3]]
    rnd.shuffle(pos); rnd.shuffle(neg)
    return [pos[i::k] + neg[i::k] for i in range(k)]


def cv_probs(rows, l2, min_ch, k=5, seed=1):
    """out-of-fold probability for every row"""
    P = {}
    for i, test in enumerate(folds(rows, k, seed)):
        tr = [r for j, f in enumerate(folds(rows, k, seed)) if j != i for r in f]
        M = train([r[2] for r in tr], [r[3] for r in tr], l2, min_ch)
        for r in test:
            P[r[0]] = prob(r[2], M)[0]
    return P


def tally(rows, flag):
    caught = sum(1 for r in rows if r[3] and flag(r)); slop = sum(r[3] for r in rows)
    wrong = sum(1 for r in rows if not r[3] and flag(r)); real = len(rows) - slop
    return caught, slop, wrong, real


def report(name, t):
    print(f'  {name:34s} catches {t[0]:3d}/{t[1]} slop ({t[0] / max(1, t[1]):.0%}), wrongly flags {t[2]:2d}/{t[3]} real ({t[2] / max(1, t[3]):.1%})')


def main_train():
    rows = data()
    print(len(rows), 'labelled checks:', sum(r[3] for r in rows), 'slop,', sum(1 - r[3] for r in rows), 'real')
    # a test set kept aside from every choice below
    rnd = random.Random(7)
    pos = [r for r in rows if r[3]]; neg = [r for r in rows if not r[3]]
    rnd.shuffle(pos); rnd.shuffle(neg)
    test = pos[:len(pos) // 4] + neg[:len(neg) // 4]
    tids = {r[0] for r in test}
    dev = [r for r in rows if r[0] not in tids]
    print(f'dev {len(dev)}, held-out test {len(test)}')
    best = None
    for l2 in (0.003, 0.01, 0.03, 0.1):
        for min_ch in (6, 10):
            P = cv_probs(dev, l2, min_ch)
            # the line: the lowest that wrongly flags at most 3% of the real channels the rules pass
            for thr in [x / 100 for x in range(30, 96, 2)]:
                t = tally(dev, lambda r: r[4] or P[r[0]] >= thr)
                if t[2] - tally(dev, lambda r: r[4])[2] <= 0.03 * t[3]:
                    break
            score = t[0] - 3 * t[2]
            print(f'  l2={l2:<6} words in {min_ch}+ ch  line {thr:.2f}:', end='')
            report('', t)
            if best is None or score > best[0]:
                best = (score, l2, min_ch, thr)
    _, l2, min_ch, thr = best
    print(f'chosen: l2={l2}, words in {min_ch}+ channels, line {thr:.2f}')
    M = train([r[2] for r in dev], [r[3] for r in dev], l2, min_ch)
    print('held-out test (never used to choose anything):')
    report('rules today', tally(test, lambda r: r[4]))
    report('trained check alone', tally(test, lambda r: prob(r[2], M)[0] >= thr))
    report('rules + trained check', tally(test, lambda r: r[4] or prob(r[2], M)[0] >= thr))
    for r in test:
        p = prob(r[2], M)[0]
        if not r[3] and not r[4] and p >= thr:
            print('    wrongly flags', r[1], f'{p:.2f}')
    missed = [r[1] for r in test if r[3] and not r[4] and prob(r[2], M)[0] < thr]
    print('    still missed:', ', '.join(missed))
    # the shipped model learns from every label
    M = train([r[2] for r in rows], [r[3] for r in rows], l2, min_ch)
    M['thr'] = thr
    M['about'] = {'labels': len(rows), 'l2': l2, 'min_ch': min_ch}
    MODEL_FILE.write_text(json.dumps(M, separators=(',', ':'), ensure_ascii=False), 'utf-8')
    top = sorted(M['w'].items(), key=lambda x: -abs(x[1]))[:15]
    print('strongest:', ', '.join(f'{k} {v:+.2f}' for k, v in top))
    print(f'wrote {MODEL_FILE.name}: {len(M["w"])} weights, {MODEL_FILE.stat().st_size // 1024} KB')


if __name__ == '__main__':
    if sys.argv[1:2] == ['train']:
        main_train()
    elif sys.argv[1:2] == ['dump']:
        json.dump([r[2] for r in data()], open(sys.argv[2], 'w', encoding='utf-8'), ensure_ascii=False)
