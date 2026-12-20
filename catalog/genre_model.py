"""Which genre does a new channel belong to? Compare it with the 1,216 hand-checked catalog channels, whose genres are
known to be right. A channel gets a genre only when its nearest catalog channels clearly agree and look close enough;
otherwise it gets none, and stays off Home's genre shelves (TV serials, news, lofi streams, movie clips...).

Plain Python: TF-IDF of the words in a channel's description and video titles, cosine similarity, k nearest neighbours.
`python genre_model.py` runs a leave-one-out test on the catalog and prints accuracy and coverage."""
import json, math, re
from collections import Counter, defaultdict
from pathlib import Path

HERE = Path(__file__).resolve().parent
STOP = set('''the and for with from this that what when your you are was were have has had will about video videos full part episode
official how why who into they them just more most best ever every new our out not but all can its it's his her their there here than
then also only very much many some any one two three first last top vs feat ft live day days year years time times make made get got
watch channel subscribe shorts short clip clips 2018 2019 2020 2021 2022 2023 2024 2025 2026 ep pt'''.split())
WORD = re.compile(r"[^\W\d_][\w']+", re.U)
K, MIN_SIM, MIN_SHARE = 7, .08, .6


def tokens(text):
    ws = [w for w in WORD.findall((text or '').lower()) if len(w) > 2 and w not in STOP]
    return ws + [a + ' ' + b for a, b in zip(ws, ws[1:])]


class Model:
    def __init__(self, cat=None):
        cat = cat or json.load(open(HERE / 'out' / 'catalog.json', encoding='utf-8'))
        titles = defaultdict(list)
        for v in cat['videos']:
            titles[v.get('cid') or v.get('channel_id') or v.get('ch')].append(v.get('t') or v.get('title') or '')
        self.ch = [c for c in cat['channels'] if c.get('verdict') == 'passed' and c.get('g')]
        docs = [Counter(tokens(' '.join([c.get('desc') or ''] + titles.get(c['id'], [])))) for c in self.ch]
        df = Counter(t for d in docs for t in d)
        n = len(docs)
        self.idf = {t: math.log((n + 1) / (f + 1)) + 1 for t, f in df.items() if f >= 2}
        self.vecs = [self.vec(d) for d in docs]
        self.post = defaultdict(list)
        for i, v in enumerate(self.vecs):
            for t, w in v.items():
                self.post[t].append((i, w))

    def vec(self, counts):
        v = {t: (1 + math.log(c)) * self.idf[t] for t, c in counts.items() if t in self.idf}
        norm = math.sqrt(sum(x * x for x in v.values())) or 1
        return {t: x / norm for t, x in v.items()}

    def neighbours(self, v, skip=None):
        sim = defaultdict(float)
        for t, w in v.items():
            for i, w2 in self.post.get(t, ()):
                sim[i] += w * w2
        if skip is not None:
            sim.pop(skip, None)
        return sorted(sim.items(), key=lambda x: -x[1])[:K]

    def place(self, titles, desc='', skip=None, min_sim=None, min_share=None):
        """(genre, sub-genre, why) or (None, None, why)."""
        v = self.vec(Counter(tokens(' '.join([desc or ''] + [t or '' for t in titles]))))
        nb = self.neighbours(v, skip)
        min_sim = MIN_SIM if min_sim is None else min_sim
        min_share = MIN_SHARE if min_share is None else min_share
        if not nb or nb[0][1] < min_sim:
            return None, None, f'not like any catalog channel (best match {nb[0][1]:.2f})' if nb else 'no words to go on'
        gw, sw = defaultdict(float), defaultdict(float)
        for i, s in nb:
            gw[self.ch[i]['g']] += s
            sw[(self.ch[i]['g'], self.ch[i]['s'])] += s
        g = max(gw, key=gw.get)
        share = gw[g] / sum(gw.values())
        if share < min_share:
            return None, None, f'between genres ({share:.0%} {g})'
        s = max((k for k in sw if k[0] == g), key=sw.get)[1]
        return g, s, f'like {self.ch[nb[0][0]]["name"]} and other {g} channels ({share:.0%})'


_M = None


def model():
    global _M
    if _M is None:
        _M = Model()
    return _M


if __name__ == '__main__':
    import sys
    sys.stdout.reconfigure(encoding='utf-8')
    m = Model()
    cat = json.load(open(HERE / 'out' / 'catalog.json', encoding='utf-8'))
    titles = defaultdict(list)
    for v in cat['videos']:
        titles[v.get('cid') or v.get('channel_id') or v.get('ch')].append(v.get('t') or v.get('title') or '')
    ok = wrong = none = 0
    bad = []
    for i, c in enumerate(m.ch):
        g, s, why = m.place(titles.get(c['id'], []), c.get('desc'), skip=i)
        if g is None:
            none += 1
        elif g == c['g']:
            ok += 1
        else:
            wrong += 1
            bad.append(f"{c['name']}: is {c['g']}, model says {g} ({why})")
    n = len(m.ch)
    print(f'catalog channels {n}: right {ok} ({ok/n:.0%}), wrong {wrong} ({wrong/n:.0%}), no genre {none} ({none/n:.0%})')
    print(f'precision when it does place: {ok/max(1,ok+wrong):.1%}')
    print('some wrong ones:', *bad[:15], sep='\n  ')
