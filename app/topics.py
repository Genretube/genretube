"""Wikipedia topics a video actually covers, for the Read tab on the Watch page.

Ported from mocks/watch/reader-src/rbuild.py. Topics come from:
  1. the chapters: search Wikipedia for each chapter title, keep a hit whose words are in the chapter;
  2. names said in the video: capitalised phrases in the transcript, searched the same way;
  2b. two-word phrases said at least twice;
  3. the main article's own links whose words are said in the video.
A topic is kept only if it is a chapter or is said in the video. Each gets the time it first comes up.
Results are cached on disk per video.
"""
import json, re, threading, unicodedata
from collections import Counter
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import wiki

DIR = Path(__file__).resolve().parent / 'cache' / 'topics'
DIR.mkdir(parents=True, exist_ok=True)
POOL = ThreadPoolExecutor(6)
_busy, _lock = {}, threading.Lock()

STOP = set("a an the of and or to in on at for by with is are be it its this that what why how who does do did mean say about "
           "pick both ultimate strategy your you my our their his her we they them me not no yes just really like gonna going get got "
           "make made thing things people person very much many some any every all one two three first second also then than there here now "
           "when where which while because would could should might will can can't don't it's that's i'm you're we're they're there's let's "
           "okay yeah well right so but if as out up down over again only even still into onto from these those such each other another same "
           "different new old good bad great big small long short little lot lots kind sort way ways time times year years know think want "
           "everything nothing something anything changes change part episode intro introduction conclusion outro ending sponsor example examples".split())
BROAD = set("philosophy mathematics probability science physics economics psychology money computer supercomputer game time decision "
            "prediction choice paradox problem box logic reason theory evidence causality utility strategy dilemma rational history "
            "world war music food water energy video youtube internet".split())
BROAD_PH = {'thought experiment', 'decision problem', 'nuclear weapon', 'nuclear warfare', 'game show', 'united states', 'world war'}
PASSING = re.compile(r'\b(country|countries|head of|government|cabinet|official|position|city|capital|river|company|organization)\b', re.I)
MEDIA = re.compile(r'(referred to by the same term|disambiguation)|\b(series|episode|film|band|album|song|single|video game|television|tv|novel|character|record label|youtuber|youtube channel)\b', re.I)
SUF = ('ically', 'ality', 'ally', 'ities', 'ity', 'ists', 'ism', 'ist', 'ies', 'ied', 'ing', 'ed', 'ly', 'es', 's', 'al')


def fold(s):
    """Björn -> Bjorn: titles and transcripts often drop accents, Wikipedia keeps them."""
    return ''.join(c for c in unicodedata.normalize('NFKD', s or '') if not unicodedata.combining(c))


def words(s):
    return [w[:-2] if w.endswith("'s") else w for w in re.findall(r"[a-z0-9']+", fold(s).lower().replace('’', "'"))]


def stem(w):
    for suf in SUF:
        if w.endswith(suf) and len(w) - len(suf) >= 4:
            return w[:-len(suf)]
    return w


def stems(s, drop_stop=True):
    return [stem(w) for w in words(s) if not (drop_stop and w in STOP)]


def key(title):
    return re.sub(r'\s*\(.*?\)', '', title).strip()


def _acro(l, w):
    """Is l (lower case) an acronym of all the words w, each word giving its first letter, then letters in order?"""
    def go(c, j):
        if j == len(w):
            return c == len(l)
        if c >= len(l) or w[j][:1] != l[c]:
            return False
        p, k = 1, c + 1
        if go(k, j + 1):
            return True
        while k < len(l):
            i = w[j].find(l[k], p)
            if i < 0:
                break
            p, k = i + 1, k + 1
            if go(k, j + 1):
                return True
        return False
    return go(0, 0)


def abbr(phrase, title):
    """A phrase Wikipedia gives a short name: "extreme ultraviolet lithography" is "EUV lithography". Every word of the
    article is a word of the phrase or an acronym of a run of them, and every word of the phrase is used."""
    pw = [w for w in words(phrase) if w not in STOP]
    tw = re.findall(r'[A-Za-z0-9]+', key(title))
    used = [False] * len(pw)
    if len(pw) < 2:
        return False
    short = False
    for w in tw:
        l = w.lower()
        if l in STOP:
            continue
        k = next((j for j, x in enumerate(pw) if not used[j] and stem(x) == stem(l)), -1)
        if k >= 0:
            used[k] = True
            continue
        if not re.fullmatch(r'[A-Z]{2,6}', w):
            return False
        hit = False
        for a in range(len(pw)):
            for e in range(a + 2, len(pw) + 1):
                if not hit and not any(used[a:e]) and _acro(l, pw[a:e]):
                    used[a:e] = [True] * (e - a)
                    hit = True
        if not hit:
            return False
        short = True
    return short and all(used)


def clean_q(t):
    t = re.split(r'\s+[|•·]\s+|\s+[-–—]\s+(?=[^-–—]*$)', t)[0] if re.search(r'\s[|•·–—-]\s', t) else t
    t = re.sub(r'\s*[\(\[][^)\]]*[\)\]]', '', t)
    t = re.sub(r'^\s*(\d+[.):]\s*|chapter\s+\d+\s*[:.-]?\s*)', '', t.strip(), flags=re.I)
    t = re.sub(r'^(what|why|how|who|when|where)\s+(is|are|does|do|did|was|were)\s+(it\s+mean\s+to\s+be\s+)?', '', t, flags=re.I)
    t = re.sub(r'\b(work|works|really|actually|explained|explain)\b', '', t, flags=re.I)
    t = re.sub(r'^(a|an|the)\s+', '', t.strip(), flags=re.I)
    return re.sub(r'[?!.]+$', '', re.sub(r'\s+', ' ', t)).strip()


def wsearch(q):
    try:
        return wiki.search(q, 'en') or []
    except Exception:
        return []


def build(vid, play, cues):
    chapters = [(c.get('start') or 0, c.get('title') or '') for c in (play.get('chapters') or [])]
    title = play.get('title') or ''
    stream = [(stem(w), s) for s, e, t in cues for w in words(t)]

    def find(phrase):
        seq = [stem(w) for w in words(phrase)]
        if not seq:
            return None, 0
        n, first = 0, None
        for i in range(len(stream) - len(seq) + 1):
            if all(stream[i + j][0] == seq[j] for j in range(len(seq))):
                n += 1
                if first is None:
                    first = stream[i][1]
        return first, n

    topics = {}

    def add(t, at, src, how, alias=None):
        if ' '.join(words(key(t))) in BROAD_PH:
            return
        if t in topics:
            tp = topics[t]
            if at is not None and (tp['at'] is None or at < tp['at']):
                tp['at'] = at
            return
        topics[t] = {'t': t, 'at': at, 'src': src, 'how': how, 'alias': alias}

    # 1. chapters (or the title when there are none)
    main = None
    heads = chapters if len(chapters) >= 2 else [(0, title)]
    qs = []
    for i, (start, name) in enumerate(heads):
        q = clean_q(name)
        runs = [r.strip() for r in re.split(r"\b(?:" + '|'.join(sorted(map(re.escape, STOP), key=len, reverse=True)) + r")\b", q, flags=re.I) if len(r.strip()) >= 6]
        qs.append((i, start, name, q, [r for r in runs if r.lower() != q.lower()][:3]))
    found = list(POOL.map(lambda x: (wsearch(x[3]), [wsearch(r)[:3] for r in x[4]]), qs))
    # and every run of one to four words in a heading, looked up as an exact title (search misses "Bjorn Borg" in a long title)
    hgram = {}
    for i, start, name, q, runs in qs:
        ws = re.findall(r"[A-Za-z0-9'’]+", fold(q))
        ws = [w[:-2] if w.lower().endswith(("'s", "’s")) else w for w in ws]
        for n in (4, 3, 2, 1):
            for j in range(len(ws) - n + 1):
                g = ws[j:j + n]; lw = [w.lower() for w in g]
                if lw[0] in STOP or lw[-1] in STOP or any(w.isdigit() for w in lw) or (n == 1 and (len(lw[0]) < 4 or lw[0] in BROAD)):
                    continue
                for v in {' '.join(g), ' '.join(w[:1].upper() + w[1:] for w in g)}:
                    hgram.setdefault(v, set()).add(i)
    try:
        hexact = wiki.titles(list(hgram), 'en')
    except Exception:
        hexact = {}
    for (i, start, name, q, runs), (res, extra) in zip(qs, found):
        res = res + [p for l in extra for p in l]
        cst = set(stems(name))
        nm = ' ' + ' '.join(stem(w) for w in words(name)) + ' '
        hits, fallback = [], None
        for rank, p in enumerate(res[:11]):
            tst = stems(key(p['title']))
            if not tst or MEDIA.search(p.get('desc') or ''):
                continue
            if (' ' + ' '.join(stem(w) for w in words(key(p['title']))) + ' ') in nm:
                hits.append((len(tst), -rank, p['title']))
            elif fallback is None and rank == 0 and set(tst) & cst and i == 0:
                fallback = p['title']
        for g, r in hexact.items():
            if i in hgram[g] and not MEDIA.search(r.get('desc') or '') and not (set(stems(key(r['title']))) - set(stems(g))):
                hits.append((len(stems(key(r['title']))), 1, r['title']))
            elif i in hgram[g] and not MEDIA.search(r.get('desc') or '') and abbr(g, r['title']):
                hits.append((len([w for w in words(g) if w not in STOP]), 1, r['title']))
        # the most specific article the heading names wins ("Björn Borg" over "Disaster"); other names in it count too
        hits.sort(reverse=True)
        how = ('chapter' if heads is chapters else 'title', f'Chapter {i + 1}' if heads is chapters else 'From the title')
        pick = [h[2] for h in hits[:1]] + [h[2] for h in hits[1:] if h[0] >= 2] if hits else ([fallback] if fallback else [])
        for t in pick:
            add(t, start, *how)
        if main is None and pick:
            main = pick[0]

    # 2. names said in the video
    caps = {}
    for s, e, t in cues:
        for m in re.finditer(r"(?<![.?!]\s)(?<!^)\b(Dr\.\s[A-Z][a-z]+|[A-Z][a-z]+(?:'s)?(?:\s(?:of\s)?[A-Z][a-z]+(?:'s)?){1,2})\b", t):
            ph = m.group(1)
            if ph.split()[0] in ('I', 'The', 'And', 'But', 'So', 'Okay', 'Yeah', 'Well', 'Thanks', 'Thank'):
                continue
            caps.setdefault(ph, s)
    cand = sorted(caps.items(), key=lambda x: x[1])[:30]
    # 2b. two-word phrases said at least twice
    bi, bfirst = Counter(), {}
    toks = [(w, s) for s, e, t in cues for w in words(t)]
    for i in range(len(toks) - 1):
        a1, a2 = toks[i][0], toks[i + 1][0]
        if a1 in STOP or a2 in STOP or len(a1) < 5 or len(a2) < 5:
            continue
        ph = a1 + ' ' + a2
        bi[ph] += 1
        bfirst.setdefault(ph, toks[i][1])
    bcand = []   # replaced by the exact-title phrase lookup (2c): one batch request instead of a search per phrase
    # names that are article titles as said ("Roger Federer") need no search: one batch lookup; the rest are searched
    try:
        cex = wiki.titles([ph for ph, _ in cand], 'en')
    except Exception:
        cex = {}
    for ph, s in cand:
        r = cex.get(ph)
        if r and not (set(stems(key(r['title']))) ^ set(stems(ph))) and ' '.join(words(key(r['title']))) not in BROAD \
                and not PASSING.search(r.get('desc') or '') and not MEDIA.search(r.get('desc') or ''):
            add(r['title'], s, 'said', 'Named in the video', ph)
    cand = [x for x in cand if x[0] not in cex][:10]
    r1 = list(POOL.map(lambda x: wsearch(x[0]), cand))
    r2 = list(POOL.map(lambda x: wsearch(x[0]), bcand))
    for (ph, s), res in zip(cand, r1):
        if not res:
            continue
        p = res[0]
        k = key(p['title'])
        if [stem(w) for w in words(k)] == [stem(w) for w in words(ph)] or set(stems(k)) >= set(stems(ph)) and len(stems(ph)) >= 2:
            if ' '.join(words(k)) in BROAD or PASSING.search(p.get('desc') or '') or MEDIA.search(p.get('desc') or ''):
                continue
            add(p['title'], s, 'said', 'Named in the video', ph)
    for (ph, n), res in zip(bcand, r2):
        if not res:
            continue
        p = res[0]
        if [stem(w) for w in words(key(p['title']))] == [stem(w) for w in words(ph)] and not PASSING.search(p.get('desc') or '') and not MEDIA.search(p.get('desc') or ''):
            add(p['title'], bfirst[ph], 'said', f'Said {n} times', ph)

    # 2c. phrases said in the video that are Wikipedia articles ("a b c", not just names): every two- and three-word
    # phrase is looked up as an exact title, 50 to a request. Three words count once; two words when said twice
    # or capitalised.
    raw = [(w, s) for s, e, t in cues for w in re.findall(r"[A-Za-z0-9'’]+", fold(t))]
    grams, gfirst, gcap = Counter(), {}, {}
    for n in (3, 2):
        for i in range(len(raw) - n + 1):
            ws = [w for w, _ in raw[i:i + n]]
            lw = [w.lower().replace('’', "'") for w in ws]
            if lw[0] in STOP or lw[-1] in STOP or any(len(w) < 3 or w.isdigit() or "'" in w for w in lw):
                continue
            if n == 3 and lw[1] in STOP and lw[1] not in ('of', 'and', 'the', 'in', 'on', 'de'):
                continue
            ph = ' '.join(lw)
            grams[ph] += 1
            gfirst.setdefault(ph, raw[i][1])
            if all(w[:1].isupper() for w in ws if w.lower() not in STOP):
                gcap[ph] = ' '.join(ws)
    have = {' '.join(stem(w) for w in words(key(t))) for t in topics}
    gc = [ph for ph, n in grams.most_common() if (len(ph.split()) == 3 or n >= 3 or ph in gcap)
          and ph not in BROAD_PH and ' '.join(stem(w) for w in words(ph)) not in have][:150]
    ask = {}
    for ph in gc:
        ask[ph] = ph
        ask[ph.title()] = ph
        if ph in gcap:
            ask[gcap[ph]] = ph
    try:
        hit = wiki.titles(list(ask), 'en')
    except Exception:
        hit = {}
    got = {}
    for name, r in hit.items():
        ph = ask[name]
        d = r.get('desc') or ''
        if ph in got or MEDIA.search(d) or PASSING.search(d) or ' '.join(words(key(r['title']))) in BROAD:
            continue
        # the article must be the phrase itself (a redirect to something wider, "dead ball" -> "Baseball", is not)
        if set(stems(key(r['title']))) - set(stems(ph)) and not abbr(ph, r['title']):
            continue
        got[ph] = r['title']
    for ph in sorted(got, key=lambda p: (-len(p.split()), -grams[p]))[:10]:
        add(got[ph], gfirst[ph], 'said', 'Said ' + (f'{grams[ph]} times' if grams[ph] > 1 else 'once'), ph)

    if main is not None and main not in topics:   # its article was filtered out after being picked
        main = None
    # the first heading match is not always the subject: a topic the title names more of wins ("Royal Cemetery at Ur" over "Roasting")
    if topics:
        tst = set(stems(title))
        ov = lambda t: len(set(stems(key(t))) & tst)
        best = max(topics.values(), key=lambda x: (ov(x['t']), -(x['at'] if x['at'] is not None else 9e9)))
        if ov(best['t']) >= 2 and (main is None or ov(best['t']) > ov(main)):
            main = best['t']
    if main is None and topics:
        main = sorted(topics.values(), key=lambda x: x['at'] if x['at'] is not None else 9e9)[0]['t']
    if main is None:
        return {'main': None, 'topics': []}

    # 3. the main article's links that are said in the video
    try:
        art = wiki.article(main, 'en')
    except Exception:
        art = {'html': ''}
    links = {}
    for m in re.finditer(r'<a data-wiki="([^"]+)" href="#">(.*?)</a>', art.get('html') or ''):
        t = m.group(1).replace('&#x27;', "'").replace('&amp;', '&')
        txt = re.sub(r'<[^>]+>', '', m.group(2))
        links.setdefault(t, set()).update({key(t), txt})
    if stream:
        for t, aliases in links.items():
            if t == main or ':' in t:
                continue
            best = None
            for a in aliases:
                ws = [w for w in words(a) if w not in STOP]
                if not ws or ' '.join(words(a)) in BROAD or (len(ws) == 1 and len(ws[0]) < 6):
                    continue
                at, n = find(a)
                if n and (len(ws) >= 2 or n >= 2) and (best is None or at < best[0]):
                    best = (at, n, a)
            if best:
                add(t, best[0], 'said', f'Said {best[1]} time' + ('s' if best[1] > 1 else ''), best[2])

    for tp in topics.values():
        at, n = find(tp['alias'] or key(tp['t']))
        tp['n'] = n
        if at is not None and (tp['at'] is None or (tp['src'] != 'chapter' and at < tp['at'])):
            tp['at'] = at
    seen = set()
    for x in sorted(topics.values(), key=lambda x: (x['src'] != 'chapter', x['at'] if x['at'] is not None else 9e9)):
        al = ' '.join(stem(w) for w in words(x['alias'] or key(x['t'])))
        if al in seen and x['t'] != main:
            x['dup'] = True
        seen.add(al)
    topics = {k: v for k, v in topics.items() if not v.get('dup')}
    # which 16: the chapters' and the title's first, then the ones said most; shown in the order they come up
    rest = sorted([x for x in topics.values() if x['t'] != main], key=lambda x: (x['src'] == 'said', -(x.get('n') or 0), x['at'] if x['at'] is not None else 9e9))[:15]
    order = [topics[main]] + sorted(rest, key=lambda x: x['at'] if x['at'] is not None else 9e9)

    def card(x):
        try:
            s = wiki.summary(x['t'], 'en')
        except Exception:
            s = {}
        return {'t': s.get('title') or x['t'], 'desc': s.get('desc') or '', 'thumb': s.get('thumb'), 'extract': s.get('extract') or '',
                'at': round(x['at']) if x['at'] is not None else None, 'src': x['src'], 'how': x['how'], 'n': x.get('n', 0), 'alias': x.get('alias') or key(x['t'])}
    out, have = [], set()
    for i, c in enumerate(POOL.map(card, order)):
        if c['t'] in have or not (c['extract'] or i == 0):
            continue
        have.add(c['t'])
        out.append(c)
    main = out[0]['t'] if out else main
    return {'main': main, 'topics': out}


def get(vid, play_fn, transcript_fn):
    p = DIR / f'{vid}.v5.json'   # v5: chapters kept over early mentions, acronym names; v3: title-named main topic; v2: accents, the most specific title match, phrases; older answers are rebuilt
    if p.exists():
        return json.loads(p.read_text('utf-8'))
    with _lock:
        ev = _busy.get(vid)
        mine = ev is None
        if mine:
            ev = _busy[vid] = threading.Event()
    if not mine:
        ev.wait(120)
        return json.loads(p.read_text('utf-8')) if p.exists() else {'main': None, 'topics': []}
    try:
        pl = play_fn(vid)
        try:
            cs = transcript_fn(vid).get('cues') or []
        except Exception:
            cs = []
        res = build(vid, pl, cs)
        if res.get('topics'):   # an empty answer is usually Wikipedia saying "slow down": try again next time
            p.write_text(json.dumps(res, ensure_ascii=False), 'utf-8')
        return res
    finally:
        with _lock:
            _busy.pop(vid, None)
        ev.set()
