"""Turns out/catalog.json into app/catalog-data.js, the data file the app loads.

It adds to the shapes the app already uses (GENRES, V, CREATORS from base-data.js):
real counts, every video from channels that passed, one reason line per video,
and today's picks. Run after build.py.
"""
import json, math, re, hashlib
from datetime import datetime, timezone
from pathlib import Path

HERE = Path(__file__).resolve().parent
APP = HERE.parent / 'app'
NOW = datetime.now(timezone.utc)

HUE = {'food': '#d08a3c', 'outdoors': '#5aa86b', 'music': '#c95a7d', 'sports': '#4aa3c9', 'plants': '#7fb24a'}
ABOUT = {
    'food': 'Cooking, baking and food science from people who taste what they make.',
    'outdoors': 'Travel, wilderness and the sea, filmed slowly and without a hype edit.',
    'music': 'Theory, instruments and performance from working musicians.',
    'sports': 'Tactics, histories and the stories behind the results.',
    'plants': 'Houseplants, terrariums and gardens, grown patiently.',
}
KIND = [(r'\b(lecture|course|class|lesson|seminar)\b', 'Lecture'), (r'\b(talk|keynote|conference|conf|summit|panel)\b', 'Talk'),
        (r'\b(documentary|full film)\b', 'Documentary'), (r'\b(devlog|i made|i built|building|making)\b', 'Build'),
        (r'\b(interview|podcast|conversation)\b', 'Conversation'), (r'\b(explained|how|why|what)\b', 'Explainer')]


def clock(s):
    s = int(s or 0)
    h, m, x = s // 3600, s // 60 % 60, s % 60
    return f'{h}:{m:02d}:{x:02d}' if h else f'{m}:{x:02d}'


def rel_of(ch):
    t = ch['rules'].get('likes', {}).get('text', '')
    m = re.search(r'([\d.]+)x the', t)
    return float(m.group(1)) if m else None


def reason(v, ch, gname):
    if v.get('hn', 0) >= 40:
        return f'{v["hn"]} points on Hacker News'
    note = (ch.get('note') or '').strip()
    if note and len(note) > 3:
        return note[0].upper() + note[1:]
    hn = ch['rules'].get('hn')
    if hn:
        return hn['text'][0].upper() + hn['text'][1:]
    r = rel_of(ch)
    if r and r >= 1.3:
        return f'Liked {r:.1f}x more than most of {gname}'
    cm = ch['rules'].get('comments', {}).get('text', '')
    m = re.search(r'praise it \("([^"]+)"\)', cm)
    if m:
        return f'Viewers call it “{m.group(1).lower()}”'
    return 'Long-form, honest titles, few dislikes'


MEMBERS = re.compile(r'members[- ]only|channel members|for members|early access|members early|\(members\)|patreon exclusive', re.I)


def drop_members(cat):
    """Members-only and early-access uploads: most people cannot play them, so they are not offered."""
    n = len(cat['videos'])
    cat['videos'] = [v for v in cat['videos'] if not MEMBERS.search(v.get('t') or '')]
    return n - len(cat['videos'])


def apply_dates(cat):
    """Approximate upload dates (fill_dates.py: "2 years ago" from each channel's Videos tab) for videos the build had no date for."""
    p = HERE / 'cache' / 'approx_dates.json'
    if not p.exists():
        return 0
    ad = json.loads(p.read_text('utf-8'))
    n = 0
    for v in cat['videos']:
        if not v.get('pub') and ad.get(v['id']):
            v['pub'] = ad[v['id']] + 'T00:00:00+00:00'; v['pub_approx'] = True; n += 1
    return n


def apply_grow(cat):
    """What the daily job (grow.py) decided: new creators from grow/added.json, verdict changes from grow/marks.json.
    Applied before the hand corrections, so genre_fixes.json still has the last word."""
    n = 0
    have, hv = {c['id'] for c in cat['channels']}, {v['id'] for v in cat['videos']}
    add = json.loads((HERE / 'grow' / 'added.json').read_text('utf-8')) if (HERE / 'grow' / 'added.json').exists() else {}
    for cid, r in add.items():
        if cid in have:
            continue
        cat['channels'].append(r['channel']); have.add(cid); n += 1
        for v in r['videos']:
            if v['id'] not in hv:
                cat['videos'].append(v); hv.add(v['id'])
    marks = json.loads((HERE / 'grow' / 'marks.json').read_text('utf-8')) if (HERE / 'grow' / 'marks.json').exists() else {}
    for c in cat['channels']:
        m = marks.get(c['id'])
        if m and c['verdict'] != m['verdict']:
            c['verdict'] = m['verdict']; c['note'] = m['why'] if m['verdict'] != 'passed' else ''; n += 1
    return n


def apply_fixes(cat):
    """Hand corrections from genre_fixes.json (channel id -> genre/sub-genre), found by audit_genres.py where the
    keyword placer filed a channel wrongly (film essays under Medieval history, a violin duo under Travel).
    Each video is placed again inside the corrected genre by its own title."""
    p = HERE / 'genre_fixes.json'
    if not p.exists():
        return 0
    from build import place_video
    raw = json.loads(p.read_text('utf-8'))
    n = 0
    for c in cat['channels']:   # "reject": fits no genre here (vlogs, car reviews, an empty channel)
        if raw.get(c['id'], {}).get('to') == 'reject' and c['verdict'] == 'passed':
            c['verdict'] = 'rejected'; c['note'] = 'fits no genre (genre_fixes.json)'; n += 1
    fx = {k: v['to'].split('/') for k, v in raw.items() if v['to'] != 'reject'}
    for c in cat['channels']:
        if c['id'] in fx and [c['g'], c['s']] != fx[c['id']]:
            c['g'], c['s'] = fx[c['id']]; c['placed_by'] = 'corrected by hand (genre_fixes.json)'; n += 1
    ch_by = {c['id']: c for c in cat['channels']}
    for v in cat['videos']:   # every video is placed again by its own title, inside its channel's (corrected) genre
        c = ch_by.get(v['ch'])
        if not c:
            continue
        g, s = fx.get(v['ch'], (c['g'], c['s']))
        new = (g, place_video(v['t'], g, s))
        if (v.get('g'), v.get('s')) != new:
            v['g'], v['s'] = new; n += 1
    return n


def apply_video_fixes(cat):
    """Per-video corrections from video_fixes.json: videos of one channel whose title matches move to another
    genre/sub-genre (Biblaridion's conlang videos are Languages & learning, its alien biology stays in Science).
    Runs after apply_fixes, which places every video inside its channel's genre again."""
    p = HERE / 'video_fixes.json'
    if not p.exists():
        return 0
    n = 0
    for r in json.loads(p.read_text('utf-8')).get('rules', []):
        rx, (g, s) = re.compile(r['title'], re.I), r['to'].split('/')
        for v in cat['videos']:
            if v['ch'] == r['ch'] and rx.search(v.get('t') or '') and (v.get('g'), v.get('s')) != (g, s):
                v['g'], v['s'] = g, s; n += 1
    return n


SUB_ORDER = {'history': ['ancient', 'medieval', 'europe', 'modern', 'military', 'tech-history', 'folklore', 'food-history']}


def sub_list(g, dv):
    """History by period, the rest biggest first; a sub-genre with under 5 videos is not offered (same rule as export_gt)."""
    n = {s['id']: sum(1 for v in dv if v['s'] == s['id']) for s in g['subs']}
    o = SUB_ORDER.get(g['id'])
    l = [s for s in g['subs'] if n[s['id']] >= 5]
    l.sort(key=lambda s: o.index(s['id']) if o and s['id'] in o else -n[s['id']])
    return [[s['id'], s['name'], n[s['id']]] for s in l]


def main():
    cat = json.loads((HERE / 'out' / 'catalog.json').read_text('utf-8'))
    if apply_grow(cat) + drop_members(cat) + apply_dates(cat) + apply_fixes(cat) + apply_video_fixes(cat):
        (HERE / 'out' / 'catalog.json').write_text(json.dumps(cat, ensure_ascii=False), 'utf-8')
    ch_by = {c['id']: c for c in cat['channels']}
    gname = {g['id']: g['name'] for g in cat['genres']}
    V = []
    for v in cat['videos']:
        if not v['long']:
            continue
        ch = ch_by[v['ch']]
        if ch['verdict'] != 'passed':
            continue
        kind = next((k for rx, k in KIND if re.search(rx, v['t'] or '', re.I)), '')
        if not kind:
            kind = {'essays': 'Essay', 'docs': 'Documentary'}.get(v['g'], '')
        r = rel_of(ch) or 1
        sig = 3 * max(0, ch['score']) + 2 * math.log10(1 + (v.get('hn') or 0)) + math.log10(1 + (v.get('views') or 0)) / 2 + r
        pub = (v.get('pub') or '')[:10] or None
        V.append({'id': v['id'], 't': v['t'], 'ch': ch['name'], 'cid': ch['id'], 'dur': clock(v['dur']), 'g': v['g'], 's': v['s'],
                  'why': reason(v, ch, gname[v['g']]), 'sig': round(sig, 1), 'kind': kind, 'pub': pub,
                  'year': int(pub[:4]) if pub else None, 'views': v.get('views'), 'likes': v.get('likes'), 'hn': v.get('hn') or 0})

    per_ch = {}
    for v in V:
        per_ch[v['cid']] = per_ch.get(v['cid'], 0) + 1
    creators = []
    for c in sorted(cat['channels'], key=lambda c: -c['score']):
        if c['verdict'] != 'passed' or not per_ch.get(c['id']):
            continue
        note = (c.get('note') or '').strip() or (c.get('desc') or '').split('\n')[0][:80]
        creators.append({'name': c['name'], 'g': c['g'], 'n': per_ch[c['id']], 'note': note, 'id': c['id'],
                         'avatar': c.get('avatar'), 'handle': c.get('handle'),
                         'passed': [r['text'] for k, r in c['rules'].items() if r['status'] == 'ok'][:4]})

    genres = []
    for g in cat['genres']:
        gv = [v for v in V if v['g'] == g['id']]
        if not gv:
            continue
        new = sum(1 for v in gv if v['pub'] and (NOW - datetime.fromisoformat(v['pub'] + 'T00:00:00+00:00')).days <= 30)
        dv = [v for v in gv if v['pub']]   # counted the way the genre pages list them (dated videos), so both pages agree
        genres.append({'id': g['id'], 'name': g['name'], 'color': g['color'], 'count': len(dv),
                       'creators': len({v['cid'] for v in dv}), 'new': new,
                       'subs': sub_list(g, dv), 'hsubs': [[x['id'], x['name']] for x in g['subs']],
                       'art': max(gv, key=lambda v: v['sig'])['id']})

    # today's picks: the same all day, different tomorrow
    day = int(hashlib.sha1(NOW.strftime('%Y-%m-%d').encode()).hexdigest(), 16)
    pool = sorted([v for v in V if 900 <= sum(int(x) * 60 ** i for i, x in enumerate(reversed(v['dur'].split(':')))) <= 5400],
                  key=lambda v: -v['sig'])[:300]
    picks, used_g = [], set()
    i = day
    while len(picks) < 4 and pool:
        v = pool[i % len(pool)]; i = i * 31 + 7
        if v['g'] in used_g:
            continue
        used_g.add(v['g'])
        label = 'Pick of the day' if not picks else f'Essential in {gname[v["g"]]}'
        picks.append([v['id'], f'{v["t"]} — {v["ch"]}.', label, v['why'][0].lower() + v['why'][1:]])
    outside = [v['id'] for v in sorted(V, key=lambda v: -v['sig'])[:400:20]]

    real = {'built': cat['built'], 'genres': genres, 'creators': creators, 'videos': V, 'picks': picks,
            'outside': outside, 'hue': HUE, 'about': ABOUT,
            'counts': {'channels': len(creators), 'videos': len(V),
                       'rejected': sum(1 for c in cat['channels'] if c['verdict'] != 'passed')}}
    js = ('// Generated by catalog/export_app.py from catalog/out/catalog.json. Do not edit by hand.\n'
          'const REAL = ' + json.dumps(real, ensure_ascii=False, separators=(',', ':')) + ';\n')
    (APP / 'catalog-data.js').write_text(js, 'utf-8')
    print(f'{len(V)} videos, {len(creators)} creators, {len(genres)} genres, {len(js) / 1e6:.1f} MB')


if __name__ == '__main__':
    main()
