"""The slop decision: every rule adds points, and the total decides. android/gt-slopscore.js is the same code for the phone
(catalog/tests/slopscore_parity.py checks they agree).

Why points and not pass/fail. The old decision rejected a channel on any one 'fail' or any two 'warns'. One rule could
veto a good creator, a value just over a line counted as much as one far over it, 2 titles out of 8 counted like 20 out
of 80, and nothing a channel did well could outweigh anything. This is how spam filters have worked for twenty years
(SpamAssassin: hand-written rules, a score per rule, good signs scored below zero, one threshold) and how credit
scorecards turn binned measurements into additive points.

    1. Each rule gives evidence from 0 to 1.5 from the number it measured, not from its status: 0 at 'normal',
       0.5 at today's warn line, 1 at today's fail line, rising past it to 1.5 (anchors in RULES).
    2. Shares are shrunk toward zero by how little was read (k of n becomes (k) / (n + 3)), so 1 title of 2 is weak
       evidence and 9 of 30 is strong.
    3. Points = evidence x the rule's weight. Rules that measure the same thing form a family (AI-made, farm, bait,
       hate, audience); inside a family the strongest counts fully, the next half, the rest a quarter, so three ways of
       seeing one thing do not triple-count it. Families add up.
    4. The audience family (likes, dislikes, complaints, quiet comments) describes viewers, not videos: a small creator
       can hit all of them, so it is capped and can never hide a channel without points from the videos themselves.
    5. Good signs take points off: plenty of likes for its genre, praise in comments, Hacker News, a varied transcript,
       comments that discuss the video.
    6. A few facts hide a channel by themselves: YouTube labels most of its sampled uploads "Made with AI", its own
       description says the videos are AI-made, or it is made for children.
    7. Total >= HIDE (and some of it from the videos) -> rejected. Total >= DOUBT (again with some from the videos)
       -> passed, but with doubt: kept for people who follow it, not suggested to anyone else. Below -> passed.

Upload length and Shorts are not here at all: how long a creator's videos are is a format, not slop.
"""
import math
import re

HIDE, DOUBT = 2.2, 1.0
AUDIENCE_CAP = 1.0     # most points viewers' reactions alone can add
NEED_CONTENT = 0.8     # points from the videos themselves a rejection needs
DOUBT_CONTENT = 0.5    # and doubt
GOOD_CAP = 1.0         # most points good signs can take off
SHRINK = 3             # prior strength, in items: k of n is read as k / (n + SHRINK)
TECHY = ('computing', 'science', 'ideas', 'engineering')

# rule -> (family, how to read it, anchors (normal, warn, fail), weight).
# 'share': "k of n" or "p% of ..." shrunk by n. 'value': a number read from the text. 'low': lower is worse.
# 'status': no number to read; warn = 0.5, fail = 1.
RULES = {
    # made by AI
    'ai':       ('ai', 'share', (.03, .06, .15), 1.2),
    'ailabel':  ('ai', 'special', None, 0.3),   # one labelled upload is not a habit (two or more: a hard fact)
    'aidesc':   ('ai', 'status', None, 1.6),
    'ainame':   ('ai', 'status', None, 1.5),
    'aivoice':  ('ai', 'count', (1, 2, 3), 0.7),   # comments are hearsay
    'script':   ('ai', 'special', None, 1.5),
    'trained':  ('ai', 'value', (80, 92, 98.5), 1.2),
    # content farm
    'farm':     ('farm', 'share', (.04, .10, .30), 1.5),
    'marathon': ('farm', 'status', None, 1.5),
    'template': ('farm', 'status', None, 1.5),
    'listfarm': ('farm', 'status', None, 1.3),
    'rate':     ('farm', 'value', (10, 14, 25), 0.7),
    'hooks':    ('farm', 'share', (.15, .3, .5), 1.0),
    # bait
    'mystery':  ('bait', 'share', (.05, .15, .30), 1.3),
    'titles':   ('bait', 'value', (.2, .28, .5), 0.3),
    'lists':    ('bait', 'share', (.2, .3, .5), 0.3),
    'drama':    ('bait', 'share', (.06, .12, .25), 1.0),
    'dearrow':  ('bait', 'share', (.34, .6, 1.0), 0.5),
    'cmqual':   ('bait', 'status', None, 1.0),
    # hate (ordinary politics is not slop: only slurs and heavy outrage count)
    'outrage':  ('hate', 'share', (.05, .1, .2), 1.2),
    'edgy':     ('hate', 'share', (.04, .08, .18), 1.2),
    # the audience
    'likes':    ('audience', 'low', (.5, .35, .12), 0.7),
    'dislikes': ('audience', 'value', (4, 6, 15), 0.8),
    'comments': ('audience', 'share', (.03, .05, .12), 0.6),
    'quiet':    ('audience', 'status', None, 0.6),
    'profile':  ('audience', 'status', None, 0.3),
}
NUM = r'(\d+(?:\.\d+)?)'

# Fill-in-the-subject title formulas that faceless and AI farms put on every upload. One such title is fine (any
# creator may call a video "The Entire History of Rome"); the 'hooks' rule counts the share of titles that use one, and
# even all of them earns at most 1.5 points, under the doubt line plus a little: it needs a second sign to hide anything.
# Not here on purpose: a phrase a channel simply repeats ("Why it sucks to...", "stand up comedy", "Class 10 physics",
# "Mario Kart 8"), which is a series, not a farm; and plain "in 10 minutes", which tutorials use.
HOOK = re.compile(r"\b(the entire history of|entire history (of|in)|explained in \d+ minutes|every \w+( \w+)? explained|"
                  r"what if you (woke up|were born|lived|went back|travel(l?ed)?)|you wake up (in|as)|your life as (a|an)\b|"
                  r"how did (humans|people|ancient|medieval)|how (\w+ ){1,3}(conquered|took over|ruled) the world|"
                  r"\d+ ?k (documentary|nature documentary)|"
                  r"the (dark|untold|insane|bizarre|disturbing|terrifying|horrifying|twisted) (history|truth|story|side|secrets?) (of|behind)|"
                  r"(life|living) in (ancient|medieval) \w+|what (it was|it's) like to (live|be)|"
                  r"a day in the life of (a|an) (medieval|ancient|roman|viking|samurai|pharaoh|knight|peasant|soldier))", re.I | re.A)


def hooks_rule(titles):
    """(status, text) for the share of titles that use a farm formula, or None with fewer than 6 titles"""
    ts = [t for t in titles if t]
    if len(ts) < 6:
        return None
    hits = [t for t in ts if HOOK.search(t)]
    sh = len(hits) / len(ts)
    st = 'fail' if sh >= .5 else 'warn' if sh >= .3 else 'ok'
    return st, f'{len(hits)} of {len(ts)} titles use a farm formula' + (f' ("{HOOK.search(hits[0]).group(0)}")' if hits else '')


def ramp(x, a):
    """0 at normal, 0.5 at warn, 1 at fail, then on at the same slope as warn->fail, up to 1.5"""
    z, w, f = a
    if f < z:   # lower is worse
        x, z, w, f = -x, -z, -w, -f
    if x <= z:
        return 0.0
    if x <= w:
        return 0.5 * (x - z) / (w - z)
    return min(1.5, 0.5 + 0.5 * (x - w) / (f - w))


def _txt(r):
    return (r.get('text') if isinstance(r, dict) else r[1]) or ''


def _st(r):
    return (r.get('status') if isinstance(r, dict) else r[0]) or ''


def _n_titles(rules):
    """how many titles the title rules read: the length rule's 'of its last N uploads', at most 30"""
    m = re.search(r'of its last (\d+) uploads', _txt(rules.get('length') or ('', '')))
    return min(30, int(m.group(1))) if m else 30


def share_of(text, n_default):
    """(k, n) from 'k of n ...' or 'p% of ...'"""
    m = re.search(r'(\d+) of (?:its last |the )?(\d+)', text)
    if m:
        return int(m.group(1)), int(m.group(2))
    m = re.search(NUM + r'%', text)
    if m:
        return round(float(m.group(1)) / 100 * n_default), n_default
    return None


def evidence(k, r, rules, g):
    """0..1.5 evidence for one rule, or None when it has nothing to say. A rule's own warn or fail (which can rest on
    more than its number, such as a farm word in the channel's name) keeps it at least near that level."""
    e = _evidence(k, r, rules, g)
    st = _st(r)
    if e is not None and st in ('warn', 'fail'):
        e = max(e, 0.75 if st == 'fail' else 0.35)
    return e


def _evidence(k, r, rules, g):
    fam, kind, a, w = RULES[k]
    st, t = _st(r), _txt(r)
    if st in ('na', ''):
        return None
    if kind == 'status':
        return {'warn': 0.5, 'fail': 1.0}.get(st)
    if kind == 'share':
        kn = share_of(t, _n_titles(rules))
        if not kn:
            return {'warn': 0.5, 'fail': 1.0}.get(st)
        k_, n = kn
        if k in ('outrage', 'edgy', 'drama') and k_ < 2:
            return 0.0     # one stray title never counts
        if k == 'ai' and (st == 'info' or g in TECHY) and st != 'fail':
            return 0.0     # a tech channel titling videos "AI shows..." reports on AI
        return ramp(k_ / (n + SHRINK), a)
    if kind == 'count':    # aivoice: comments calling it AI-made
        if st == 'info':
            return 0.0     # the sampled video is about AI
        m = re.search(r'(\d+) of (\d+)', t)
        return ramp(int(m.group(1)), a) if m else None
    if kind == 'value':
        m = re.search(NUM, t)
        return ramp(float(m.group(1)), a) if m else None
    if kind == 'low':      # likes: '1 like per N views, 0.3x the Games median'
        m = re.search(NUM + r'x the', t)
        return ramp(float(m.group(1)), a) if m else None
    return None


def good_signs(rules):
    """[(name, points below zero, text)]"""
    out = []
    lk = re.search(NUM + r'x the', _txt(rules.get('likes') or ('', '')))
    if lk and _st(rules['likes']) not in ('na',):
        x = float(lk.group(1))
        if x >= 1.5:
            out.append(('likes', -0.5 if x >= 3 else -0.3, _txt(rules['likes'])))
    cm = re.search(r'; (\d+) praise it', _txt(rules.get('comments') or ('', '')))
    if cm and int(cm.group(1)) >= 3:
        out.append(('praise', -0.4 if int(cm.group(1)) >= 8 else -0.2, _txt(rules['comments'])))
    hn = re.search(r'(\d+) points', _txt(rules.get('hn') or ('', '')))
    if hn and int(hn.group(1)) > 0:
        out.append(('hn', -min(0.6, 0.2 * math.log10(int(hn.group(1)))), _txt(rules['hn'])))
    if _st(rules.get('script') or ('', '')) == 'ok':
        out.append(('script', -0.3, _txt(rules['script'])))
    if _st(rules.get('cmqual') or ('', '')) == 'ok':
        out.append(('cmqual', -0.3, _txt(rules['cmqual'])))
    dl = re.search(NUM + r'% dislikes', _txt(rules.get('dislikes') or ('', '')))
    if dl and float(dl.group(1)) < 2:
        out.append(('dislikes', -0.2, _txt(rules['dislikes'])))
    return out


def hard_facts(rules):
    """[(rule, text)] that hide a channel by themselves"""
    out = []
    t = _txt(rules.get('ailabel') or ('', ''))
    m = re.search(r'labels (\d+) of (\d+)', t)
    if m and int(m.group(1)) >= 2 and int(m.group(1)) * 2 >= int(m.group(2)):
        out.append(('ailabel', t))
    if _st(rules.get('aidesc') or ('', '')) == 'fail':
        out.append(('aidesc', _txt(rules['aidesc'])))
    if _st(rules.get('kids') or ('', '')) == 'fail':
        out.append(('kids', _txt(rules['kids'])))
    if _st(rules.get('movies') or ('', '')) == 'fail':
        out.append(('movies', _txt(rules['movies'])))
    for k in ('web', 'deny'):   # grow.py's web check, the deny list
        if _st(rules.get(k) or ('', '')) == 'fail':
            out.append((k, _txt(rules[k])))
    return out


def score(rules, g=None):
    """rules: name -> {'status', 'text'} (or (status, text)). Returns verdict, doubt, points and the parts behind them."""
    rules = rules or {}
    parts = []   # (family, rule, points, text)
    for k, r in rules.items():
        if k not in RULES or r is None:
            continue
        fam, kind, a, w = RULES[k]
        st, t = _st(r), _txt(r)
        if k == 'ailabel':
            m = re.search(r'labels (\d+) of (\d+)', t)
            e = 1.0 if m and int(m.group(1)) >= 1 else 0.0
        elif k == 'script':
            if st not in ('warn', 'fail'):
                continue
            if 'outrage' in t or 'slur' in t:
                fam = 'hate'
            e = 1.0 if st == 'fail' else 0.5
        else:
            e = evidence(k, r, rules, g)
        if e:
            parts.append((fam, k, e * w, t))
    fams = {}
    for fam, k, p, t in parts:
        fams.setdefault(fam, []).append(p)
    total_f = {}
    for fam, ps in fams.items():
        ps = sorted(ps, reverse=True)
        total_f[fam] = ps[0] + 0.5 * sum(ps[1:2]) + 0.25 * sum(ps[2:])
    if 'audience' in total_f:
        total_f['audience'] = min(AUDIENCE_CAP, total_f['audience'])
    content = sum(v for f, v in total_f.items() if f != 'audience')
    good = good_signs(rules)
    minus = max(-GOOD_CAP, sum(p for _, p, _ in good))
    total = sum(total_f.values()) + minus
    hard = hard_facts(rules)
    if hard:
        verdict, doubt = 'rejected', False
    elif total >= HIDE and content >= NEED_CONTENT:
        verdict, doubt = 'rejected', False
    else:
        verdict, doubt = 'passed', total >= DOUBT and content >= DOUBT_CONTENT
    parts.sort(key=lambda x: -x[2])
    why = hard[0][1] if hard else (parts[0][3] if parts and (verdict == 'rejected' or doubt) else '')
    return {'verdict': verdict, 'doubt': doubt, 'points': total, 'content': content, 'hard': [h[0] for h in hard],
            'parts': [[k, p, t] for _, k, p, t in parts], 'good': [[k, p, t] for k, p, t in good], 'why': why}


def summary(s):
    """one line for a rule list: 'slop points 2.4 (farm 1.5, mystery 0.9; minus 0.3 for likes)'"""
    if s['hard']:
        return 'hidden: ' + s['why']
    one = lambda x: f'{math.floor(x * 10 + 0.5) / 10:.1f}'   # halves up, the same as the phone
    bits = ', '.join(f'{k} {one(p)}' for k, p, _ in s['parts'][:4])
    good = ', '.join(k for k, _, _ in s['good'])
    extra = '; '.join(x for x in (bits, f'less for {good}' if good else '') if x)
    return f"slop points {one(s['points'])}" + (f' ({extra})' if extra else '') + f" against a line of {one(HIDE)}"
