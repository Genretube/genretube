"""Daily: grow the creator directory, and write down why.

    python grow.py              one daily run (about 25 new creators, 15 re-checks)
    python grow.py --max 60     look at more new creators
    python grow.py --dry        decide and log, but change nothing

Where new creators come from
  1. channels the app checked live while you browsed (search, Up next): app/cache/checks.json
  2. YouTube's related videos for a few well-liked catalog videos, one per genre (rotates daily)
  3. YouTube searches for the sub-genres with the fewest creators (a few each day, rotating), so new genres fill

How each one is decided
  - the slop check (same rules as the catalog build, plus "made for children")
  - two genre judges: the keyword placer (build.place_channel) and the title-similarity model (genre_model)
  - when the judges disagree, or a slop sign is borderline, it looks further:
      the web (a DuckDuckGo search for the creator) for "AI-generated", "for kids", or genre words,
      and it saves three thumbnails next to the log so a person (or Claude) can look at them
  - outcomes: added (passed, genre clear), marked (added but flagged as slop), held (not added: unclear; listed for a look),
    skipped (too few long videos yet)
  - it also re-checks some catalog creators each day; a creator that now fails is marked, one that now passes is unmarked

What it writes
  grow/added.json   new creators (read by export_app.py, so a full rebuild keeps them)
  grow/marks.json   verdict changes for catalog creators (also read by export_app.py)
  grow/log.jsonl    one line per decision, with the evidence
  grow/log.html     the same, readable, with thumbnails (open in Edge)
  grow/state.json   who was looked at when (so nobody is re-judged every day)
Then it runs export_app.py, export_gt.py, app/tools/jsonify.py and channel_meta.py, so the app shows the new creators.
"""
import argparse, datetime as dt, html, json, random, re, subprocess, sys, time, urllib.parse, urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

HERE = Path(__file__).resolve().parent
APP = HERE.parent / 'app'
GROW = HERE / 'grow'
sys.path.insert(0, str(HERE)); sys.path.insert(0, str(APP))
import build  # noqa: E402

UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36'
TODAY = dt.date.today().isoformat()
AI_WEB = re.compile(r"\b(ai[- ]generated|ai[- ]made|made with ai|ai voice|ai narrat\w*|text[- ]to[- ]speech|faceless channel|content farm|automated channel|chatgpt[- ]written)\b", re.I)
KIDS_WEB = re.compile(r"\b(for kids|for children|children's channel|kids channel|toddlers?|preschool\w*|nursery rhymes?)\b", re.I)


def rd(p, d):
    try:
        return json.loads(p.read_text('utf-8'))
    except Exception:
        return d


def wr(p, x):
    p.parent.mkdir(parents=True, exist_ok=True)
    t = p.with_suffix('.tmp'); t.write_text(json.dumps(x, ensure_ascii=False, indent=1), 'utf-8'); t.replace(p)


def get(url, timeout=20):
    r = urllib.request.Request(url, headers={'User-Agent': UA, 'Accept-Language': 'en'})
    with urllib.request.urlopen(r, timeout=timeout) as f:
        return f.read()


# ---------- the slop check, as the server runs it ----------
def gmed(cat):
    meds = {}
    for c in cat['channels']:
        m = re.search(r'1 like per (\d+) views, ([\d.]+)x', (c.get('rules') or {}).get('likes', {}).get('text', ''))
        if m and float(m.group(2)) > 0:
            meds.setdefault(c['g'], []).append(1 / int(m.group(1)) / float(m.group(2)))
    return {g: sorted(v)[len(v) // 2] for g, v in meds.items()}


def check(cid, GM):
    seed = {'name': '', 'url': f'https://www.youtube.com/channel/{cid}', 'cats': [], 'srcs': ['grow'], 'note': ''}
    ch = build.fetch_channel(seed)
    if not ch or ch.get('error') or not ch.get('id'):
        raise RuntimeError((ch or {}).get('error') or 'channel not found')
    c2 = {**ch, 'seed': seed}
    c2['rss'] = (build.fetch_rss(cid) or {}).get('entries', [])
    longv = [v['id'] for v in ch['videos'] if (v.get('dur') or 0) >= build.LONG][:3]
    c2['sample'] = longv
    with ThreadPoolExecutor(4) as P:
        c2['ryd'] = list(P.map(build.fetch_ryd, longv))
        c2['dearrow'] = list(P.map(build.fetch_dearrow, longv))
        c2['ailabel'] = list(P.map(build.fetch_ailabel, longv))
        cms = [x for x in P.map(build.fetch_comments, longv[:2]) if x and not x.get('error')]
    c2['comments'] = {**cms[0], 'comments': [k for x in cms for k in x.get('comments') or []]} if cms else None
    g, s, placed = build.place_channel(c2, [], (c2['comments'] or {}).get('categories'))
    c2['g'] = g; c2['hn'] = None
    verdict, rules, score = build.judge(c2, GM.get(g))
    rss = {e['id']: e for e in c2['rss']}
    return {'id': cid, 'name': ch['name'], 'handle': ch.get('handle'), 'desc': ch.get('desc') or '', 'g': g, 's': s, 'placed_by': placed,
            'verdict': verdict, 'score': score, 'rules': {k: {'status': v[0], 'text': v[1]} for k, v in rules.items()},
            'videos': [{'id': v['id'], 't': v['t'], 'dur': v['dur'], 'views': (rss.get(v['id']) or {}).get('views') or v.get('views'),
                        'likes': (rss.get(v['id']) or {}).get('likes'), 'pub': (rss.get(v['id']) or {}).get('pub') or None}
                       for v in ch['videos'] if (v.get('dur') or 0) >= build.KEEP]}


def reweigh(o):
    """today's rules (restyle, made-for-children, slopscore's points) over a stored check. warn: what put a passed
    channel in doubt (its slop points reached the doubt line), empty when it is clear"""
    rules, s = build.verdict(o.get('rules'), o.get('g'), o.get('name'), [v.get('t') for v in o.get('videos') or []])
    warn = [t for _, _, t in s['parts'][:3]] if s['verdict'] == 'passed' and s['doubt'] else []
    return s['verdict'], s['why'] if s['verdict'] != 'passed' else '', warn, rules


# ---------- looking further when in doubt ----------
def web(name):
    """What the web says about the creator: Wikipedia's search (keyless, allows automated use; DuckDuckGo answers bots with a captcha).
    Only results that name the creator count, so a common word does not pull in an unrelated article."""
    hits = []
    try:
        q = urllib.parse.quote(f'{name} YouTube')
        r = urllib.request.Request(f'https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch={q}&srlimit=5&format=json',
                                   headers={'User-Agent': 'genretube-grow/1.0 (personal catalog tool)'})
        with urllib.request.urlopen(r, timeout=15) as f:
            res = json.load(f)['query']['search']
    except Exception as e:
        return {'error': str(e)[:80], 'text': '', 'hits': []}
    key = re.sub(r'[^a-z0-9]', '', name.lower())
    for x in res:
        sn = html.unescape(re.sub('<[^>]+>', '', x.get('snippet') or ''))
        if key and (key in re.sub(r'[^a-z0-9]', '', (x['title'] + sn).lower())):
            hits.append({'t': x['title'], 's': sn, 'u': 'https://en.wikipedia.org/wiki/' + urllib.parse.quote(x['title'].replace(' ', '_'))})
    return {'hits': hits, 'text': ' '.join(h['t'] + ' ' + h['s'] for h in hits)}


def thumbs(o):
    out = []
    d = GROW / 'thumbs'; d.mkdir(parents=True, exist_ok=True)
    for v in [v for v in o['videos'] if (v.get('dur') or 0) >= build.LONG][:3]:
        p = d / f"{o['id']}_{v['id']}.jpg"
        try:
            if not p.exists():
                p.write_bytes(get(f"https://i.ytimg.com/vi/{v['id']}/mqdefault.jpg", 15))
            out.append({'vid': v['id'], 't': v['t'], 'file': f"thumbs/{p.name}"})
        except Exception:
            pass
    return out


def sub_for(g, titles, fallback):
    from collections import Counter
    n = Counter(build.place_video(t, g, fallback) for t in titles)
    return n.most_common(1)[0][0] if n else fallback


def top_genre(text):
    sc = build.score_text(text or '')
    if not sc:
        return None
    tot = {}
    for (g, s), x in sc.items():
        tot[g] = tot.get(g, 0) + x
    return max(tot, key=tot.get)


# ---------- one decision ----------
THIN_OPT = {}
ALIAS = {('engineering', 'cars'): 'cars', ('ideas', 'business'): 'money', ('ideas', 'finance'): 'money', ('ideas', 'economics'): 'money',
         ('docs', 'companies'): 'money', ('ideas', 'learning'): 'learn', ('essays', 'art'): 'art', ('essays', 'design-essays'): 'art'}
THIN_G = set()   # genres with under 15 creators: the title model has too few to vote for them


def decide(o, src, M, gids):
    titles = [v['t'] or '' for v in o['videos'] if (v.get('dur') or 0) >= build.LONG]
    verdict, why, warn, rules = reweigh(o)
    g, s = o['g'], o['s']
    d = {'at': TODAY, 'id': o['id'], 'name': o['name'], 'handle': o.get('handle'), 'src': src, 'n_long': len(titles),
         'check': verdict, 'check_why': why, 'warn': warn, 'words': f'{g}/{s}', 'words_by': o.get('placed_by', '')}
    if len(titles) < 5:
        d.update(decision='skipped', g=g, s=s, why=f'only {len(titles)} videos of 8+ minutes so far; looked at again in 2 weeks')
        return d, rules
    sure = build.placement_sure(titles, o.get('desc') or '', g)
    g2, s2, mwhy = M.place(titles, o.get('desc') or '', min_sim=.08, min_share=.5)
    # older sub-genres that now have a genre of their own: the model's vote for one is a vote for that genre
    if g2 and ALIAS.get((g2, s2)) == g:
        g2 = g
    d['model'] = f'{g2}/{s2}' if g2 else 'no clear genre'
    # a genre with almost no creators yet: the model can't vote for it, so sure keywords, or keywords the model
    # doesn't contradict (no clear genre), are enough
    new_g = g in THIN_G and (sure or not g2)
    agree = sure or g2 == g or new_g
    doubt = (not agree) or bool(warn) or (verdict == 'rejected' and not why.startswith('made for children'))
    if doubt:
        w = web(o['name']); d['web'] = [{'t': h['t'], 's': h['s'][:220], 'u': h['u']} for h in w['hits'][:4]]
        if w.get('error'):
            d['web_error'] = w['error']
        d['thumbs'] = thumbs(o)
        wt = w['text']
        ai, kid = AI_WEB.search(wt), KIDS_WEB.search(wt)
        wg = top_genre(wt) if wt else None
        d['web_says'] = ('AI-made: "' + ai.group(0) + '"') if ai else ('for children: "' + kid.group(0) + '"') if kid else (f'genre words point to {wg}' if wg else 'nothing useful')
        if ai and verdict == 'passed':
            verdict, why = 'rejected', f'the web describes it as {ai.group(0)}'
            rules['web'] = {'status': 'fail', 'text': why}
        if kid:
            verdict, why = 'rejected', f'the web describes it as {kid.group(0)}'
            rules['kids'] = {'status': 'fail', 'text': why}
        if not agree and verdict == 'passed':
            hint = g2 if (wg and wg == g2) else g if (wg and wg == g) else None
            d.update(decision='held', g=g, s=s, why=f'genre judges disagree: keywords say {o["g"]}/{o["s"]}, the model says {d["model"]}, the web says {d["web_says"]}'
                     + (f'; best guess {hint} (approve it in grow/approve.json)' if hint else ''))
            return d, rules
    else:
        d['how'] = 'both genre judges agree' if g2 == g else 'keyword placement is sure (strong genre words in most titles)'
    bait = sum(1 for t in titles if build.title_bait(t) >= .5) / len(titles)
    d['bait'] = round(bait, 2)
    if verdict == 'passed':
        # passing the slop check is not enough to be recommended: it must look like the creators already in its genre
        if g2 != g and new_g:
            d['how'] = f'keyword placement{" is sure" if sure else ""}, and {g} is too new for the model to vote'
        if g2 != g and not new_g and not d.get('how', '').startswith('the keyword placement and the web'):
            d.update(decision='held', g=g, s=s, why=f'not like the {g} creators already here (the model says {d["model"]}); passed the slop check, so it stays searchable')
        elif bait >= .3:
            d.update(decision='held', g=g, s=s, why=f'{bait:.0%} of its titles are bait ("$1 vs $1,000,000", all caps, "24 hours"); passed the slop check, so it stays searchable')
        elif warn:
            d.update(decision='held', g=g, s=s, why='borderline slop signs: ' + '; '.join(warn)[:160])
        else:
            d.update(decision='added', g=g, s=s, why=d.get('how') or ('both genre judges agree' if g2 == g else 'keyword placement is sure'))
    else:
        d.update(decision='marked', g=g, s=s, why=why or 'failed the slop check')
    d['verdict'] = verdict
    return d, rules


def record(o, d, rules):
    """the catalog's own shape (catalog.json channels + videos)"""
    ch = {'id': o['id'], 'name': o['name'], 'handle': o.get('handle'), 'avatar': None, 'g': d['g'], 's': d['s'],
          'placed_by': f"grow.py {d['at']}: {d.get('how') or d['why']}", 'verdict': d['verdict'], 'score': o.get('score') or 0,
          'rules': rules, 'sources': ['grow.py (' + d['src'].split(':')[0] + ')'], 'listed_under': [], 'note': d['why'] if d['verdict'] != 'passed' else '',
          'desc': o.get('desc') or ''}
    vids = [{'id': v['id'], 't': v['t'], 'ch': o['id'], 'dur': v['dur'], 'views': v.get('views'), 'likes': v.get('likes'),
             'pub': v.get('pub'), 'g': d['g'], 's': build.place_video(v['t'], d['g'], d['s']), 'long': (v.get('dur') or 0) >= build.LONG, 'hn': 0}
            for v in o['videos'] if v.get('dur')]
    return {'channel': ch, 'videos': vids, 'at': d['at']}


# ---------- candidates ----------
def candidates(cat, state, added, n_related, n_thin=8):
    known = {c['id'] for c in cat['channels']} | set(added)
    def fresh(cid):
        s = state.get(cid)
        if not s:
            return True
        wait = {'held': 0 if THIN_OPT.get('again') else 7, 'skipped': 14, 'marked': 60, 'added': 10 ** 6, 'error': 0 if THIN_OPT.get('again') else 3}.get(s['decision'], 30)
        return (dt.date.today() - dt.date.fromisoformat(s['at'])).days >= wait
    out = []
    checks = {} if THIN_OPT.get('only') else rd(APP / 'cache' / 'checks.json', {})
    for cid, c in sorted(checks.items(), key=lambda x: -x[1].get('at', 0)):
        if cid not in known and fresh(cid) and c.get('out'):
            out.append((cid, 'you browsed: the app checked it live', c['out'] if time.time() - c.get('at', 0) < 7 * 86400 else None))
    # YouTube's related videos for one well-liked catalog video per genre (a different one each day)
    import yt
    rnd = random.Random(TODAY)
    seen = {x[0] for x in out}
    pool = {}
    for v in cat['videos']:
        if v.get('long') and (v.get('views') or 0) > 50000:
            pool.setdefault(v['g'], []).append(v)
    for g, vs in pool.items():
        for v in rnd.sample(vs, 0 if THIN_OPT.get('only') else min(n_related, len(vs))):
            try:
                for r in yt.related(v['id']):
                    cid = r.get('cid')
                    if cid and cid not in known and cid not in seen and fresh(cid) and (r.get('dur') or 0) >= build.LONG:
                        seen.add(cid); out.append((cid, f'related to "{v["t"][:60]}"', None))
            except Exception as e:
                sys.stderr.write(f'related {v["id"]}: {e}\n')
    # the sub-genres with the fewest creators (new genres first), searched on YouTube by their name and words
    from collections import Counter
    import genres as GN
    nsub = Counter((c['g'], c['s']) for c in cat['channels'] if c['verdict'] == 'passed')
    for c in added.values():
        nsub[(c['channel']['g'], c['channel']['s'])] += 1
    only_g = THIN_OPT.get('genres') or []
    subs = [(g, s, nm, w) for g, (_, _, ss) in GN.GENRES.items() for s, (nm, w) in ss.items() if nsub[(g, s)] < 6 and (not only_g or g in only_g)]
    subs.sort(key=lambda x: (nsub[(x[0], x[1])], rnd.random()))
    for g, s, nm, w in subs[:n_thin]:
        ws = w.replace('_', ' ').split()
        for q in [nm, nm + ' ' + ' '.join(ws[:2]), ' '.join(ws[2:4]) or ws[0]]:
            try:
                n = 0
                for r in search_videos(q):
                    cid = r.get('cid')
                    if cid and cid not in known and cid not in seen and fresh(cid) and (r.get('dur') or 0) >= build.LONG:
                        seen.add(cid); out.append((cid, f'searched YouTube for "{q}" ({g}/{s} has few creators)', None)); n += 1
                        if n >= THIN_OPT.get('per', 3):
                            break
            except Exception as e:
                sys.stderr.write(f'search {q}: {e}\n')
    # take turns between the sources, so a long backlog of one never crowds out the others
    groups = {}
    for x in out:
        groups.setdefault(x[1].split(' ')[0], []).append(x)
    mixed, ls = [], list(groups.values())
    while any(ls):
        for l in ls:
            if l:
                mixed.append(l.pop(0))
    return mixed


def search_videos(q):
    import yt
    return yt.search_page(q).get('videos') or []


# ---------- the log page ----------
BADGE = {'added': '#1f8f4e', 'marked': '#b3261e', 'held': '#b26a00', 'skipped': '#555', 'unmarked': '#1f6fb2', 'error': '#555'}


def log_html():
    rows = [json.loads(l) for l in (GROW / 'log.jsonl').read_text('utf-8').splitlines() if l.strip()] if (GROW / 'log.jsonl').exists() else []
    cut = (dt.date.today() - dt.timedelta(days=45)).isoformat()
    rows = [r for r in rows if r['at'] >= cut][::-1]
    e = html.escape
    days = {}
    for r in rows:
        days.setdefault(r['at'], []).append(r)
    parts = []
    for day, rs in days.items():
        cnt = {}
        for r in rs:
            cnt[r['decision']] = cnt.get(r['decision'], 0) + 1
        parts.append(f"<h2>{e(day)} <small>{' · '.join(f'{v} {k}' for k, v in cnt.items())}</small></h2>")
        for r in rs:
            th = ''.join(f"<a href='https://www.youtube.com/watch?v={t['vid']}'><img src='{e(t['file'])}' title='{e(t['t'] or '')}'></a>" for t in r.get('thumbs', []))
            webl = ''.join(f"<li><a href='{e(h['u'])}'>{e(h['t'])}</a> {e(h['s'])}</li>" for h in r.get('web', []))
            judges = f"keywords: {e(r.get('words', ''))}" + (f" · model: {e(r.get('model', ''))}" if r.get('model') else '') + (f" · web: {e(r.get('web_says', ''))}" if r.get('web_says') else '')
            parts.append(f"""<div class='r'><span class='b' style='background:{BADGE.get(r['decision'], '#555')}'>{e(r['decision'])}</span>
<div class='m'><a class='n' href='https://www.youtube.com/channel/{e(r['id'])}'>{e(r['name'])}</a> <span class='g'>{e((r.get('g') or '') + ('/' + r['s'] if r.get('s') else ''))}</span>
<p class='w'>{e(r.get('why') or '')}</p><p class='j'>{judges}</p><p class='j'>slop check: {e(r.get('check', ''))}{(' (' + e(r['check_why']) + ')') if r.get('check_why') else ''}{(' · borderline: ' + e('; '.join(r['warn']))) if r.get('warn') else ''} · found: {e(r.get('src', ''))}</p>
{('<ul>' + webl + '</ul>') if webl else ''}</div><div class='t'>{th}</div></div>""")
    page = f"""<!DOCTYPE html><html lang='en'><head><meta charset='utf-8'><meta name='viewport' content='width=device-width,initial-scale=1'><title>genretube · creator log</title>
<style>body{{background:#0f0f0f;color:#f1f1f1;font:15px/1.45 system-ui,sans-serif;margin:0;padding:16px;max-width:1100px}}a{{color:#8ab4f8;text-decoration:none}}
h1{{font-size:22px;margin:4px 0 2px}}h2{{font-size:17px;margin:26px 0 8px;border-bottom:1px solid #333;padding-bottom:6px}}h2 small{{color:#aaa;font-weight:400;font-size:13px}}
.r{{display:flex;gap:12px;padding:10px 0;border-bottom:1px solid #222;flex-wrap:wrap}}.b{{flex:none;color:#fff;font-size:12px;font-weight:600;border-radius:6px;padding:2px 8px;height:18px;text-transform:uppercase}}
.m{{flex:1;min-width:240px}}.n{{font-weight:600;color:#fff}}.g{{color:#aaa;font-size:13px}}.w{{margin:3px 0}}.j{{margin:2px 0;color:#aaa;font-size:13px}}ul{{margin:4px 0;padding-left:18px;color:#bbb;font-size:13px}}
.t img{{width:160px;border-radius:6px;margin:0 6px 6px 0}}</style></head><body>
<h1>Creator log</h1><p class='j'>What the daily job (catalog/grow.py) added, marked as slop, unmarked, or held back, and why. Newest first; last 45 days.</p>{''.join(parts) or '<p>No runs yet.</p>'}</body></html>"""
    (GROW / 'log.html').write_text(page, 'utf-8')


# ---------- the run ----------
def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--max', type=int, default=25, help='new creators to judge')
    ap.add_argument('--recheck', type=int, default=15, help='catalog creators to re-check')
    ap.add_argument('--related', type=int, default=1, help='catalog videos per genre whose related videos are read')
    ap.add_argument('--thin', type=int, default=8, help='thin sub-genres searched on YouTube each run')
    ap.add_argument('--only-thin', action='store_true', help='only the thin sub-genre searches (no browsed or related channels)')
    ap.add_argument('--genres', default='', help='comma list: search only these genres\' thin sub-genres')
    ap.add_argument('--per', type=int, default=3, help='new channels taken from each thin sub-genre search')
    ap.add_argument('--workers', type=int, default=1, help='channels judged at once')
    ap.add_argument('--again', action='store_true', help='judge held channels again now (after a rule change)')
    ap.add_argument('--dry', action='store_true')
    a = ap.parse_args()
    t0 = time.time()
    cat = json.loads((HERE / 'out' / 'catalog.json').read_text('utf-8'))
    state, added, marks = rd(GROW / 'state.json', {}), rd(GROW / 'added.json', {}), rd(GROW / 'marks.json', {})
    gids = {g['id'] for g in cat['genres']}
    from collections import Counter
    ng = Counter(c['g'] for c in cat['channels'] if c['verdict'] == 'passed')
    THIN_G.update(g for g in gids if ng[g] < 15)
    GM = gmed(cat)
    import genre_model as gm
    M = gm.model()
    log = []

    appr = rd(GROW / 'approve.json', {})
    cands = [(cid, 'approved by you in grow/approve.json', None) for cid in appr if cid not in added]
    THIN_OPT.update(again=a.again, only=a.only_thin, genres=[x for x in a.genres.split(',') if x], per=a.per)
    cands += [x for x in candidates(cat, state, added, a.related, a.thin) if x[0] not in appr]
    print(f'{len(cands)} candidates; judging {min(a.max, len(cands))}', flush=True)
    def judge1(x):
        cid, src, o = x
        try:
            o = o or check(cid, GM)
            return x, o, decide(o, src, M, gids), None
        except Exception as e:
            return x, o, None, e
    with ThreadPoolExecutor(max(1, a.workers)) as PX:
        done = list(PX.map(judge1, cands[:a.max]))
    for (cid, src, _), o, res, err in done:
        try:
            if err:
                raise err
            d, rules = res
            if cid in appr and d['decision'] in ('held', 'skipped', 'added'):
                g_, s_ = (appr[cid].split('/') + [''])[:2]
                d.update(decision='added', g=g_ or d['g'], s=s_ or d['s'], verdict='passed', why='approved by you (grow/approve.json)')
        except Exception as e:
            d, rules, o = {'at': TODAY, 'id': cid, 'name': cid, 'src': src, 'decision': 'error', 'why': str(e)[:160]}, None, None
        log.append(d)
        state[cid] = {'at': TODAY, 'decision': d['decision']}
        if d['decision'] in ('added', 'marked') and o:
            added[cid] = record(o, d, rules)
        print(f"  {d['decision']:8} {d['name'][:34]:35} {d.get('g', '')}/{d.get('s', '')}  {d.get('why', '')[:90]}", flush=True)

    # re-check catalog creators, oldest first: a creator that now fails is marked, one that now passes is unmarked
    rc = rd(GROW / 'rechecked.json', {})
    pool = sorted([c for c in cat['channels'] if c.get('placed_by', '').find('genre_fixes') < 0], key=lambda c: rc.get(c['id'], ''))[:a.recheck]
    for c in pool:
        try:
            o = check(c['id'], GM)
            v, why, warn, _ = reweigh(o)
        except Exception as e:
            rc[c['id']] = TODAY
            continue
        rc[c['id']] = TODAY
        was = marks.get(c['id'], {}).get('verdict') or c['verdict']
        if v != was:
            dec = 'marked' if v == 'rejected' else 'unmarked'
            marks[c['id']] = {'verdict': v, 'why': why or 'passes today\'s check', 'at': TODAY}
            d = {'at': TODAY, 'id': c['id'], 'name': c['name'], 'src': 're-check of a catalog creator', 'decision': dec, 'g': c['g'], 's': c['s'],
                 'check': v, 'check_why': why, 'warn': warn, 'why': (f'now fails: {why}' if dec == 'marked' else 'now passes the slop check')}
            log.append(d)
            print(f"  {dec:8} {c['name'][:34]:35} {why[:90]}", flush=True)

    if a.dry:
        print('dry run: nothing written'); return
    wr(GROW / 'state.json', state); wr(GROW / 'added.json', added); wr(GROW / 'marks.json', marks); wr(GROW / 'rechecked.json', rc)
    with open(GROW / 'log.jsonl', 'a', encoding='utf-8') as f:
        for d in log:
            f.write(json.dumps(d, ensure_ascii=False) + '\n')
    log_html()
    changed = any(d['decision'] in ('added', 'marked', 'unmarked') for d in log)
    if changed:
        for cmd in (['fill_dates.py'], ['export_app.py'], ['channel_meta.py'], ['export_app.py'], ['export_gt.py'], [str(APP / 'tools' / 'jsonify.py')]):
            r = subprocess.run([sys.executable, *cmd], cwd=HERE, capture_output=True, text=True, encoding='utf-8', errors='replace')
            print(f'  {cmd[0]}: {"ok" if r.returncode == 0 else "FAILED " + r.stderr[-300:]}', flush=True)
    cnt = {}
    for d in log:
        cnt[d['decision']] = cnt.get(d['decision'], 0) + 1
    print(f"done in {time.time() - t0:.0f}s: {cnt}. Log: {GROW / 'log.html'}")


if __name__ == '__main__':
    main()
