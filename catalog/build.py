"""genretube catalog builder.

Reads seed channel lists, fetches each channel's recent long uploads with
yt-dlp and YouTube's public feed, adds Return YouTube Dislike votes, DeArrow
titles, top comments and Hacker News mentions, runs the slop rules, and writes
out/catalog.json plus out/report.html. No API keys. Everything fetched is
cached in cache/, so a re-run only fetches what is new or stale.

    python build.py                 # full run
    python build.py --limit 20      # quick test on 20 channels
    python build.py --no-comments   # skip the slowest step
"""
import argparse, os, hashlib, json, math, re, statistics, sys, time, html
import urllib.request, urllib.parse
import xml.etree.ElementTree as ET
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone, timedelta
from pathlib import Path

from genres import GENRES, CATEGORY_MAP, YT_CATEGORY
import slopscore

HERE = Path(__file__).resolve().parent
CACHE, OUT, SEEDS = HERE / 'cache', HERE / 'out', HERE / 'seeds'
UA = 'Mozilla/5.0 (genretube catalog builder)'
NOW = datetime.now(timezone.utc)
LONG = 8 * 60          # a video at least this long counts as long-form
KEEP = 4 * 60          # shorter videos are not kept in the catalog at all
LOG = []


class Quiet:
    def debug(self, m): pass
    def info(self, m): pass
    def warning(self, m): pass
    def error(self, m): pass


def log(*a):
    s = ' '.join(str(x) for x in a)
    LOG.append(s)
    print(s, flush=True)


# ---------- small cache + http helpers ----------

def cpath(kind, key):
    p = CACHE / kind
    p.mkdir(parents=True, exist_ok=True)
    return p / (re.sub(r'[^A-Za-z0-9_-]', '_', key)[:80] + '.json')


def cached(kind, key, ttl_h, fn):
    p = cpath(kind, key)
    if p.exists() and (ttl_h is None or os.environ.get('GT_OFFLINE') or time.time() - p.stat().st_mtime < ttl_h * 3600):
        try:
            return json.loads(p.read_text('utf-8'))
        except Exception:
            pass
    v = fn()
    if v is not None:
        p.write_text(json.dumps(v, ensure_ascii=False), 'utf-8')
    return v


def http(url, tries=3):
    for i in range(tries):
        try:
            r = urllib.request.Request(url, headers={'User-Agent': UA})
            with urllib.request.urlopen(r, timeout=25) as f:
                return f.status, f.read()
        except urllib.error.HTTPError as e:
            if e.code == 404:
                return 404, e.read()
            if e.code == 429:
                time.sleep(10 * (i + 1))
                continue
            if i == tries - 1:
                return e.code, b''
        except Exception:
            if i == tries - 1:
                return 0, b''
            time.sleep(2 * (i + 1))
    return 0, b''


def pmap(fn, items, workers, label):
    from concurrent.futures import as_completed
    out, done, t = [None] * len(items), 0, time.time()
    with ThreadPoolExecutor(workers) as ex:
        futs = {ex.submit(fn, x): i for i, x in enumerate(items)}
        for f in as_completed(futs):
            i = futs[f]
            try:
                out[i] = f.result()
            except Exception as e:
                out[i] = {'error': f'{type(e).__name__}: {e}'[:200]}
            done += 1
            if done % 25 == 0 or done == len(items):
                log(f'  {label}: {done}/{len(items)} ({time.time() - t:.0f}s)')
    return out


# ---------- 1. seeds ----------

def norm_url(u):
    u = u.strip().split('?')[0].rstrip('/')
    u = re.sub(r'^https?://(m\.|www\.)?youtube\.com', 'https://www.youtube.com', u)
    u = re.sub(r'/(videos|featured|about|playlists|streams|shorts)$', '', u)
    return u


def seeds_readme():
    p = SEEDS / 'prejudiceneutrino.md'
    if not p.exists():
        st, b = http('https://raw.githubusercontent.com/PrejudiceNeutrino/YouTube_Channels/main/README.md')
        if st != 200:
            log('! could not fetch the PrejudiceNeutrino list'); return []
        SEEDS.mkdir(exist_ok=True); p.write_bytes(b)
    out, cat = [], None
    for line in p.read_text('utf-8').splitlines():
        m = re.match(r'^##\s+(.+?):?\s*$', line)
        if m:
            cat = m.group(1).strip().rstrip(':')
            if cat in ('Podcasts', 'Websites', 'Browser Extensions'):
                break
            continue
        m = re.search(r'\[([^\]]+)\]\((https?://(?:www\.|m\.)?youtube\.com/[^)\s]+)\)\s*(?:-\s*(.*))?', line)
        if cat and m and 'playlist' not in m.group(2):
            out.append({'name': m.group(1).strip(), 'url': norm_url(m.group(2)), 'cat': cat,
                        'note': (m.group(3) or '').strip(), 'src': 'PrejudiceNeutrino list'})
    return out


def seeds_mock():
    """Channels behind the real videos used in the app mock, found through oEmbed."""
    js = (HERE.parent / 'mocks' / 'data.js').read_text('utf-8')
    js += (HERE.parent / 'mocks' / 'app' / 'more-data.js').read_text('utf-8')
    out = []
    rows = re.findall(r"id: '([\w-]{11})'.*?ch: '([^']+)'.*?g: '(\w[\w-]*)', s: '([\w-]+)'", js)
    seen = set()
    for vid, ch, g, s in rows:
        if ch in seen:
            continue
        seen.add(ch)
        def oe(vid=vid):
            st, b = http('https://www.youtube.com/oembed?format=json&url=' +
                         urllib.parse.quote(f'https://www.youtube.com/watch?v={vid}'))
            return json.loads(b) if st == 200 else {}
        info = cached('oembed', vid, None, oe) or {}
        if info.get('author_url'):
            out.append({'name': info.get('author_name') or ch, 'url': norm_url(info['author_url']),
                        'cat': f'mock:{g}/{s}', 'note': '', 'src': 'app mock'})
    return out


def seeds_fmhy():
    """fmhytube's channels (built from the FMHY sheet plus Nebula), with its video data."""
    def load(name, start, end):
        t = (SEEDS / name).read_text('utf-8')
        return json.loads(t[t.index(start):t.rindex(end) + 1])
    if not (SEEDS / 'fmhytube_channels.js').exists():
        for f in ('channels', 'videos'):
            st, b = http(f'https://fmhytube.suntown.town/data/{f}.js')
            if st == 200:
                (SEEDS / f'fmhytube_{f}.js').write_bytes(b)
    try:
        chans = load('fmhytube_channels.js', '[', ']')
        vids = load('fmhytube_videos.js', '{', '}')['videos']
    except Exception as e:
        log('! fmhytube data missing', e); return []
    by = {}
    for v in vids:
        by.setdefault(v['channelId'], []).append(v)
    out = []
    for c in chans:
        if not str(c.get('id', '')).startswith('UC'):
            continue
        vs = sorted(by.get(c['id'], []), key=lambda v: v.get('published') or '', reverse=True)
        out.append({'name': c['name'], 'url': f'https://www.youtube.com/channel/{c["id"]}', 'cat': c.get('category') or 'Misc',
                    'note': '', 'src': 'fmhytube', 'avatar': c.get('avatar'),
                    'fm': {'id': c['id'], 'name': c['name'], 'handle': c.get('handle'), 'desc': '',
                           'videos': [{'id': v['id'], 't': v.get('title'), 'dur': v.get('duration'), 'views': v.get('views'),
                                       'pub': v.get('published'), 'desc': (v.get('description') or '')[:300]} for v in vs]}})
    return out


def video_ids(url):
    m = re.search(r'(?:youtube\.com/(?:watch\?(?:.*&)?v=|live/|embed/)|youtu\.be/)([\w-]{11})', url or '')
    return m.group(1) if m else None


def hn_youtube(months=24):
    """Hacker News stories that link a YouTube video, month by month."""
    hits = {}
    end = int(NOW.timestamp())
    for m in range(months):
        b, a = end - m * 30 * 86400, end - (m + 1) * 30 * 86400
        key = f'{a // 86400}'
        ttl = 6 if m == 0 else None
        def q(a=a, b=b):
            u = ('https://hn.algolia.com/api/v1/search_by_date?query=youtube&restrictSearchableAttributes=url'
                 f'&tags=story&hitsPerPage=1000&numericFilters=created_at_i>{a},created_at_i<{b},points>=5')
            st, body = http(u)
            return json.loads(body).get('hits', []) if st == 200 else None
        for h in cached('hn', key, ttl, q) or []:
            v = video_ids(h.get('url'))
            if v:
                e = hits.setdefault(v, {'points': 0, 'stories': 0, 'comments': 0, 'title': h.get('title')})
                e['points'] += h.get('points') or 0
                e['comments'] += h.get('num_comments') or 0
                e['stories'] += 1
    return hits


def hn_channels(hits, min_points=20):
    """Who made the videos HN liked: oEmbed each well-received one."""
    ids = [v for v, h in hits.items() if h['points'] >= min_points]
    def one(v):
        def oe():
            st, b = http('https://www.youtube.com/oembed?format=json&url=' +
                         urllib.parse.quote(f'https://www.youtube.com/watch?v={v}'))
            return json.loads(b) if st == 200 else {'gone': True}
        return v, cached('oembed', v, None, oe)
    res = pmap(one, ids, 8, 'HN video owners')
    by = {}
    for v, info in res:
        if not info or info.get('gone') or not info.get('author_url'):
            continue
        u = norm_url(info['author_url'])
        e = by.setdefault(u, {'name': info.get('author_name'), 'points': 0, 'stories': 0, 'videos': []})
        e['points'] += hits[v]['points']; e['stories'] += hits[v]['stories']; e['videos'].append(v)
    return by


# ---------- 2. per-channel fetch ----------

def fetch_channel(seed):
    if seed.get('fm') and seed['fm']['videos']:
        p = cpath('channel', hashlib.sha1(seed['url'].encode()).hexdigest()[:16])
        if not p.exists():
            return seed['fm']          # fmhytube already has its uploads: no YouTube page load
    def go():
        import yt_dlp
        o = {'extract_flat': 'in_playlist', 'playlistend': 30, 'quiet': True, 'no_warnings': True,
             'skip_download': True, 'socket_timeout': 20, 'logger': Quiet()}
        with yt_dlp.YoutubeDL(o) as y:
            i = y.extract_info(seed['url'] + '/videos', download=False)
        return {'id': i.get('channel_id'), 'name': i.get('channel') or seed['name'],
                'handle': i.get('uploader_id'), 'desc': (i.get('description') or '')[:600],
                'videos': [{'id': e['id'], 't': e.get('title'), 'dur': e.get('duration'),
                            'views': e.get('view_count')} for e in (i.get('entries') or []) if e.get('id')]}
    try:
        ch = cached('channel', hashlib.sha1(seed['url'].encode()).hexdigest()[:16], 20, go)
    except Exception as e:
        msg = str(e).split('ERROR:')[-1].strip()[:160]
        return {'error': msg}
    return fill_durations(ch)


def fill_durations(ch):
    """yt-dlp's flat channel listing stopped giving durations (2026), which made every channel look like it had no long
    videos. Our own InnerTube reader (app/yt.py) still has them: take them from there when they're missing."""
    vs = (ch or {}).get('videos') or []
    if not vs or not ch.get('id') or any(v.get('dur') for v in vs):
        return ch
    try:
        import sys as _s
        ap = str(Path(__file__).resolve().parent.parent / 'app')
        if ap not in _s.path:
            _s.path.insert(0, ap)
        import yt
        d = {v['id']: v for v in (yt.channel(ch['id']).get('videos') or [])}
        for v in vs:
            x = d.get(v['id'])
            if x:
                v['dur'] = x.get('dur') or v.get('dur')
                v['views'] = v.get('views') or x.get('views')
    except Exception as e:
        sys.stderr.write(f'durations for {ch.get("id")}: {e}\n')
    return ch


def fetch_rss(cid):
    def go():
        st, b = http(f'https://www.youtube.com/feeds/videos.xml?channel_id={cid}')
        if st != 200:
            return {'error': f'feed {st}'}
        ns = {'a': 'http://www.w3.org/2005/Atom', 'yt': 'http://www.youtube.com/xml/schemas/2015',
              'm': 'http://search.yahoo.com/mrss/'}
        out = []
        for en in ET.fromstring(b).findall('a:entry', ns):
            link = en.find('a:link', ns)
            sr = en.find('m:group/m:community/m:starRating', ns)
            stt = en.find('m:group/m:community/m:statistics', ns)
            out.append({'id': en.findtext('yt:videoId', '', ns), 't': en.findtext('a:title', '', ns),
                        'pub': en.findtext('a:published', '', ns),
                        'short': '/shorts/' in (link.get('href') if link is not None else ''),
                        'likes': int(sr.get('count')) if sr is not None else None,
                        'views': int(stt.get('views')) if stt is not None else None})
        return {'entries': out}
    return cached('rss', cid, 1, go)


def fetch_ryd(vid):
    def go():
        st, b = http(f'https://returnyoutubedislikeapi.com/votes?videoId={vid}')
        if st != 200:
            return None
        d = json.loads(b)
        return {k: d.get(k) for k in ('likes', 'dislikes', 'viewCount', 'rawLikes', 'rawDislikes')}
    return cached('ryd', vid, 24 * 7, go)


def fetch_ailabel(vid):
    """YouTube's own 'How this was made' label on a video: 'Made with AI', 'Auto-dubbed', or '' for none."""
    def run():
        body = json.dumps({'context': {'client': {'clientName': 'WEB', 'clientVersion': '2.20251201.01.00', 'hl': 'en', 'gl': 'US'}}, 'videoId': vid}).encode()
        for i in range(3):
            try:
                r = urllib.request.Request('https://www.youtube.com/youtubei/v1/next?prettyPrint=false', data=body,
                                           headers={'User-Agent': UA, 'Content-Type': 'application/json'})
                with urllib.request.urlopen(r, timeout=20) as f:
                    d = f.read().decode('utf-8', 'replace')
                if 'howThisWasMadeSectionViewModel' not in d:
                    return ''
                hs = re.findall(r'"bodyHeader":\{"content":"([^"]+)"', d)
                return 'Made with AI' if 'Made with AI' in hs else (hs[0] if hs else '')
            except Exception:
                time.sleep(2 * (i + 1))
        return None
    return cached('ailabel', vid, None, run)


def fetch_dearrow(vid):
    def go():
        st, b = http(f'https://sponsor.ajay.app/api/branding?videoID={vid}')
        if st == 404:
            return {'titles': []}
        if st != 200:
            return None
        d = json.loads(b)
        return {'titles': [{'title': t.get('title'), 'votes': t.get('votes'), 'locked': t.get('locked'),
                            'original': t.get('original')} for t in d.get('titles', [])]}
    return cached('dearrow', vid, 24 * 7, go)


def cached_comments(vid):
    p = cpath('comments', vid)
    return json.loads(p.read_text('utf-8')) if p.exists() else None


def fetch_comments(vid):
    def go():
        import yt_dlp
        o = {'quiet': True, 'no_warnings': True, 'skip_download': True, 'getcomments': True, 'socket_timeout': 20, 'logger': Quiet(),
             'extractor_args': {'youtube': {'max_comments': ['40', '40', '0', '0'], 'comment_sort': ['top']}}}
        with yt_dlp.YoutubeDL(o) as y:
            i = y.extract_info(f'https://www.youtube.com/watch?v={vid}', download=False)
        return {'likes': i.get('like_count'), 'upload_date': i.get('upload_date'),
                'categories': i.get('categories'), 'tags': (i.get('tags') or [])[:20],
                'comments': [{'text': c.get('text', '')[:400], 'likes': c.get('like_count'),
                              'author': c.get('author'), 'top': c.get('author_is_uploader')}
                             for c in (i.get('comments') or [])]}
    try:
        return cached('comments', vid, 24 * 7, go)
    except Exception as e:
        return {'error': str(e).split('ERROR:')[-1].strip()[:160]}


# ---------- 3. genre placement ----------

KW = {}
for gid, (_, _, subs) in GENRES.items():
    for sid, (_, words) in subs.items():
        pats = [re.escape(w.replace('_', ' ')) for w in words.split()]
        KW[(gid, sid)] = re.compile(r'(?<![\w+])(' + '|'.join(pats) + r')(?![\w+])', re.I)


def score_text(text, only=None):
    sc = {}
    for (g, s), rx in KW.items():
        if only and g != only:
            continue
        n = len(rx.findall(text))
        if n:
            sc[(g, s)] = n
    return sc


def place_channel(ch, seed_cats, yt_cat):
    text = ' '.join([ch.get('desc') or ''] + [v.get('t') or '' for v in ch['videos']])
    for c in seed_cats:
        if c.startswith('mock:'):
            g, s = c[5:].split('/')
            return g, s, 'placed by you in the mock'
    fixed = [CATEGORY_MAP.get(c, (None, None)) for c in seed_cats]
    fixed = [f for f in fixed if f[0]]
    if fixed:
        g, s = fixed[0]
        if s:
            return g, s, f'listed under {seed_cats[0]}'
        sc = score_text(text, g)
        if sc:
            return g, max(sc, key=sc.get)[1], f'listed under {seed_cats[0]}; titles point to the sub-genre'
        return g, next(iter(GENRES[g][2])), f'listed under {seed_cats[0]}'
    sc = score_text(text)
    if sc:
        # whole genre score first, then best sub inside it
        gs = {}
        for (g, s), n in sc.items():
            gs[g] = gs.get(g, 0) + n
        g = max(gs, key=gs.get)
        s = max((k for k in sc if k[0] == g), key=sc.get)[1]
        return g, s, 'placed by words in its titles'
    g = YT_CATEGORY.get((yt_cat or [None])[0] or '', 'ideas')
    return g, next(iter(GENRES[g][2])), 'placed by YouTube category'


def placement_sure(titles, desc, g):
    """A channel placed by words in its titles belongs on genre shelves only when several of its own titles point to
    that genre and the genre is clearly ahead of the runner-up. One stray keyword ("power", "AI", "build") is not enough:
    Sony SAB, car reviews and bodycam channels were landing in Engineering and Computing that way."""
    titles = [t for t in titles if t]
    if not titles or not g:
        return False
    hit = 0
    for t in titles:
        sc = score_text(t)
        if sc:
            gs = {}
            for (gg, _), n in sc.items():
                gs[gg] = gs.get(gg, 0) + n
            if max(gs, key=gs.get) == g:
                hit += 1
    tot = {}
    for (gg, _), n in score_text(' '.join([desc or ''] + titles)).items():
        tot[gg] = tot.get(gg, 0) + n
    if g not in tot:
        return False
    second = max([n for gg, n in tot.items() if gg != g] or [0])
    return hit >= max(3, round(.3 * len(titles))) and tot[g] >= 1.6 * second


# words too common to move one video away from its channel's sub-genre ("REACTION" is not chemistry, "show" is not film)
WEAK = set("""reaction element elements tv show scene build building tool tools shop empire century revolution power engine engines
run theory class course meaning live cover performance challenge challenges visit trip journey camp boat boats sea ocean body stars space
proof scale scales car cars plane clock server shell api arm assembly hardware media news online band song songs album music cities
architecture logo font fonts funny sketch iceberg retro console consoles dinner chicken dough bread cake garden seeds soil habits
motivation behavior behaviour money markets banks economy writing writer grammar war wars battle army legend legends gods myth universe planet planets""".split())


PERIODS = ('ancient', 'medieval', 'europe', 'modern')
YEAR_RX = re.compile(r"\((?:c\.\s*)?(\d{1,4})(?:\s*(?:to|-|–)\s*\d{1,4})?\s*(b\.?\s?c\.?(?:e\.?)?|a\.?\s?d\.?|c\.?e\.?)?\)"
                     r"|\b(\d{1,4})\s*(b\.?\s?c\.?(?:e\.?)?|bce|a\.?\s?d\.?)(?![a-z])"
                     r"|\bin\s+(1\d{3}|20[0-4]\d)\b", re.I)
BARE_YEAR = re.compile(r"\b(1\d{3}|20[0-4]\d)\b(?!\s*(?:p\b|k\b|days?|years?|hours?|subscribers?|people|miles?|km|%|x\b|calories|feet|meters?|metres?|dollars?|pounds?))", re.I)
CENT_RX = re.compile(r"\b(\d{1,2})(?:st|nd|rd|th)[- ]century\b(\s*b\.?c)?", re.I)


def period_of(title):
    """the history period a title dates itself to: (1814), (44 B.C.E.), 1066 AD, in 1914, 19th century"""
    t = title or ''
    m = YEAR_RX.search(t)
    if m:
        y, era = (m.group(1), m.group(2)) if m.group(1) else (m.group(3), m.group(4)) if m.group(3) else (m.group(5), None)
        y = int(y)
        if era and era.lower().startswith('b'):
            return 'ancient'
        if not era and y < 100 and m.group(1):
            return None   # "(42)" alone is more likely a part number than a year
        return 'ancient' if y < 500 else 'medieval' if y < 1500 else 'europe' if y < 1900 else 'modern'
    m = BARE_YEAR.search(t)
    if m:
        y = int(m.group(1))
        return 'medieval' if y < 1500 else 'europe' if y < 1900 else 'modern'
    c = CENT_RX.search(t)
    if c:
        n = int(c.group(1))
        if c.group(2):
            return 'ancient'
        return 'ancient' if n <= 5 else 'medieval' if n <= 15 else 'europe' if n <= 19 else 'modern'
    return None


def place_video(title, g, s):
    words = [w for w in re.findall(r"[\w+%']+", (title or '').lower())]
    strong = ' '.join(w for w in words if w not in WEAK)
    sc = score_text(strong, g)
    # history: a title that dates itself goes to that period (Historia Civilis's "Congress of Vienna (1814)" is not Ancient)
    if g == 'history' and s in PERIODS:
        p = period_of(title)
        if p:
            return p
    if not sc or s in {k[1] for k in sc}:
        return s
    return max(sc, key=sc.get)[1]


# ---------- 4. slop rules ----------

BAD_COMMENT = re.compile(r'\b(ai[- ]?(voice|generated|slop|narrat\w*|script)|chat ?gpt|text[- ]to[- ]speech|tts|robot(ic)? voice|'
                         r'clickbait|click bait|misleading|stolen|re-?upload\w*|content farm|fake|bot comments?|'
                         r'scam|waste of (my )?time)\b', re.I)
GOOD_COMMENT = re.compile(r'\b(rewatch\w*|re-watch\w*|underrated|best (explanation|video|channel)|masterpiece|'
                          r'so well (made|researched|explained)|deserves more|thank you|incredible work|'
                          r'well researched|learned so much|criminally)\b', re.I)
CLICKBAIT = re.compile(r"(you won'?t believe|shocking|gone wrong|insane|destroyed|exposed|must watch|"
                       r"\bwatch till\b|#shorts|\bomg\b|\bwtf\b|!!+|\?\?+|\bbreaking\b|\bscary\b|nobody talks about)", re.I)
EMOJI = re.compile('[\U0001F300-\U0001FAFF☀-➿]')
# what 2025-26 slop looks like: sleep/bedtime marathons, AI "analysed" mysteries, list farms, templated titles
FARM = re.compile(r"\b(for sleep|to sleep|fall asleep|falling asleep|sleepy|bedtime|sleep (history|stories|story|documentary)|"
                  r"boring history|relaxing (history|documentary|facts|stories)|history for sleep|asmr (history|documentary|facts|stories)|"
                  r"while you sleep|fall asleep to|deep sleep|cozy history|calm(ing)? (history|narration)|"
                  r"\d+\s*hours? of (boring|relaxing|calm|cozy|history|facts|stories))\b", re.I)
AI_TITLE = re.compile(r"\b(ai|a\.i\.|grok|chat ?gpt|gpt-?\d|gemini|claude|artificial intelligence)\b[^|]{0,30}?\b(just )?"
                      r"(analy[sz]ed|analy[sz]es|reveals?|revealed|solved|solves|found|finds|discovered|decoded|cracked|predicts?|"
                      r"recreated|reconstructs?|shows?|imagines?|explains?|uncovers?)\b|\b(according to|asked|made with) (ai|chat ?gpt|grok)\b|"
                      r"\bai[- ](generated|movie|film|documentary|story|stories|animation|video)\b", re.I)
SHOCK_LIST = re.compile(r"^\s*(top\s*)?\d{1,3}\s+(of the\s+)?(scariest|creepiest|most (terrifying|disturbing|horrifying|cursed|haunted|evil)|terrifying|disturbing|horrifying|"
                        r"craziest|cursed|forbidden|banned|chilling|unexplained|mysterious)\b", re.I)
LISTICLE = re.compile(r"^\s*(top\s*\d+|\d{1,3}\s+(most|scary|scariest|craziest|weirdest|strangest|biggest|insane|terrifying|creepy|"
                      r"amazing|unbelievable|shocking|facts|things|times|secrets|mysteries|places|people|signs|ways|reasons|"
                      r"dark|disturbing|bizarre|historical|ancient|mind|unsolved|real|rare|forbidden|banned|cursed|hidden|lost|"
                      r"famous|deadliest|dangerous|richest|largest|greatest|worst|best)\b)", re.I)
AI_COMMENT = re.compile(r"\b(ai[- ]?(voice|voiced|generated|slop|narrat\w*|script|made|written|images?|pictures?|garbage)|"
                        r"(sounds|obviously|clearly|pure|blatant|lazy|cheap) ai\b|chat ?gpt (script|written)|text[- ]to[- ]speech|\btts\b|"
                        r"robot(ic)? (voice|narrat\w*)|synthetic voice|fake voice|computer voice|generated voice)", re.I)
BAIT2 = re.compile(r"(shouldn'?t (exist|be possible|be here)|should (have )?(stayed|never)|won'?t believe|would ?n[o']t believe|"
                   r"scientists? (are |were |just |finally )?(worried|baffled|stunned|shocked|terrified|speechless|panicking|can'?t explain)|"
                   r"finally (solved|confirmed|revealed)|changes everything|defies|makes no sense|is still alive|"
                   r"should be impossible|nobody can explain|"
                   r"(never|didn'?t) (taught|tell) you|don'?t want you to (know|see)|what (it|they|he|she) (found|recorded|saw|discovered)|"
                   r"bigger than you'?ve|what'?s inside (defies|shocked|stunned)|too insane to believe|"
                   r"terrif(y|ies|ied) (the whole world|everyone|scientists|experts)|beyond terrifying|so horrifying|"
                   r"scientists? (stay|stayed|remain|remained|went|go|fell) silent|scientists? (fear|feared|won'?t talk)|"
                   r"no ?one (expected|was ready|saw (it|this) coming)|what (it|they|divers|the drone|the camera) (captured|captures|recorded|filmed)|"
                   r"something (came out|terrifying|horrifying|strange|ancient)|(changed|changes) everything|rewrite (history|everything)|"
                   r"(finally|was) (opened|unsealed|decoded)|(the )?whole world (is|was) (shocked|stunned|silent)|before it'?s deleted)", re.I)
# AI written into the channel's own name: "The AI Bible", "EnigmAI", "Bible Stories AI"
AI_NAME = re.compile(r"(\bA\.?I\b|[a-z]AI\b|\bAI(?=[A-Z]))")
AI_TOPIC = re.compile(r"\b(llm|gpt|chatgpt|openai|anthropic|claude|gemini|model|neural|machine learning|deep learning|prompt|agent|coding|code|python|benchmark|nvidia|paper|research|robot\w*)\b", re.I)
NOT_AI = re.compile(r"\b(not|no|isn'?t|wasn'?t|aren'?t|without|instead of|unlike|refreshing|real human|human (voice|narrat\w*))\b[^.!?]{0,30}\b(ai|a\.i\.|tts|robot)\b|"
                    r"\b(ai|a\.i\.)\b[^.!?]{0,30}\b(could never|can'?t|cannot|will never)\b", re.I)
FARM_NAME = re.compile(r"\b(sleep\w*|bedtime|asleep|relax\w*|top\s?10|top\s?tens?|list\s?\d+|facts?|ai)\b", re.I)


def templated(titles):
    """Share of titles ending in the same '| tail' or '- tail' (the content-farm series label)."""
    tails = {}
    for t in titles:
        parts = re.split(r'\s[|–—-]\s|\s\|\s?|\|', t or '')
        if len(parts) > 1:
            k = re.sub(r'[^a-z ]', '', parts[-1].lower()).strip()
            if 3 <= len(k) <= 60:
                tails[k] = tails.get(k, 0) + 1
    if not tails or not titles:
        return 0, ''
    k = max(tails, key=tails.get)
    return tails[k] / len(titles), k


def title_bait(t):
    if not t:
        return 0
    words = [w for w in re.findall(r'[A-Za-z]{3,}', t)]
    caps = sum(1 for w in words if w.isupper()) / max(1, len(words))
    return min(1, caps * 1.5 + 0.5 * bool(CLICKBAIT.search(t)) + 0.3 * len(EMOJI.findall(t)))

# ---------- made for children ----------
# genretube is for grown-up viewing; a channel made for children is marked like slop, so it never fills For you or Up next
KIDS_NAME = re.compile(r"\b(kids|kidz|kiddos?|toddlers?|preschool\w*|nursery|babies|baby ?(tv|songs?|shark)|children'?s|homeschool\w*|tiny ?tv|cocomelon|blippi|little ones)\b", re.I)
KIDS_TITLE = re.compile(r"\bfor (kids|kidz|children|toddlers|preschoolers|babies|little ones|kindergarten)\b|\bnursery rhymes?\b|\bkids'? songs?\b|\bblippi\b|\bcocomelon\b|\b(learn|learning) (colou?rs|abc|numbers|shapes)\b", re.I)


MOVIE_TITLE = re.compile(r"\b(?:full|complete)\s+(?:(?:hd|4k|length|latest|new|hindi|tamil|telugu|malayalam|kannada|bengali|marathi|punjabi|english|dubbed|action|comedy|horror|romantic|thriller|south|indian|hollywood|bollywood)\s+){0,4}movies?\b(?!\s+(?:analysis|review|breakdown|essay|critique|commentary|reaction))|\bfull[- ]length\s+(?:movie|film)s?\b", re.I)
MOVIE_DESC = re.compile(r"\bfull[- ]?(?:length\s+)?movies\b|\bfull\s+films\b", re.I)


def movies_rule(titles, desc=''):
    """A channel that uploads whole films is a film channel (often reuploads), not essays, lectures or how-tos."""
    t = [x for x in titles or [] if x]
    n = sum(1 for x in t if MOVIE_TITLE.search(x))
    if t and n >= 3 and n / len(t) >= .25:
        return ('fail', f'uploads full-length films: {n} of {len(t)} recent titles')
    if MOVIE_DESC.search(desc or '') and n >= 1:
        return ('fail', 'its description says it uploads full-length films')
    return None


def kids_rule(name, titles):
    if KIDS_NAME.search(name or ''):
        return ('fail', f'made for children ("{name}")')
    t = [x for x in titles or [] if x]
    n = sum(1 for x in t if KIDS_TITLE.search(x))
    if t and n >= 2 and n / len(t) >= .25:
        return ('fail', f'made for children: {n} of {len(t)} recent titles say "for kids"')
    return None


def quick_flag(title, channel=''):
    """Cheap per-result guess for search results from channels nobody has checked yet."""
    t = title or ''
    if KIDS_NAME.search(channel or '') or KIDS_TITLE.search(t):
        return 'made for children'
    if MOVIE_TITLE.search(t):
        return 'a full-length film upload'
    if AI_TITLE.search(t):
        return 'AI-made "AI reveals" video'
    if FARM.search(t) or FARM_NAME.search(channel or '') and re.search(r'sleep|bedtime|relax', channel or '', re.I):
        return 'sleep/relax marathon'
    if SHOCK_LIST.search(t):
        return 'shock-list video'
    if BAIT2.search(t):
        return 'mystery-bait title'
    if outrage_one(t):
        return 'one-sided political outrage title'
    if EDGE.search(t):
        return 'edgelord or brain-rot title'
    return None   # caps, '!!', 'Top 10', 'Best of' are a creator's style, not slop


# ---------- the verdict ----------
# Slop is what a channel IS: AI-made voice or script, sleep/content farms, templated mass uploads, mystery bait.
# Style is how it presents itself: loud titles, numbered lists, short videos, few likes, grumpy comments.
# The rules below measure; slopscore.py adds their points up and decides (see verdict()).


# one-sided political outrage: a political subject plus an attack word, or a slur for one side (either side, any country)
POL = re.compile(r"\b(trump|biden|kamala|obama|maga|democrats?|republicans?|liberals?|conservatives?|leftists?|left[- ]wing\w*|right[- ]wing\w*|woke|modi|rahul gandhi|bjp|congress|kejriwal|owaisi|hindutva|khalistan\w*|immigra\w*|migrants?|feminis[mt]s?|sjws?|antifa|socialis[mt]s?|communis[mt]s?|marxis[mt]s?|globalis[mt]s?|elections?|politicians?|political|politics|government|parliament|president|minister|ben shapiro|tucker carlson|hasan piker|dhruv rathee|ravish kumar)\b", re.I)
RAGE = re.compile(r"\b(destroys?|destroyed|obliterat\w+|annihilat\w+|humiliat\w+|owns|owned|slams?|slammed|shuts (down|up)|shuts? (him|her|them) (down|up)|meltdown|melts? down|loses it|lost it|triggered|exposed?|exposes|exposing|crush(es|ed)|wrecks?|wrecked|demolish\w*|eviscerat\w+|rips? into|tears? apart|calls? out|disgrace\w*|shameless|hypocri\w+|traitors?|treason|brainwash\w*|propaganda|liars?|lying|idiots?|morons?|stupid|clowns?|pathetic|evil)\b", re.I)
SLUR = re.compile(r"\b(libtards?|snowflakes?|cucks?|cuckservatives?|sheeple|presstitutes?|godi media|andh ?bhakts?|bhakts?|sickulars?|librandus?|urban naxals?|anti[- ]?nationals?|tukde[- ]?tukde|love jihad|feminazis?|trumptards?|magats?|demonrats?|repuglicans?|groomers?|woke mind virus|globohomo)\b", re.I)
# edgelord and brain-rot: manosphere, "offensive humour", shock for its own sake
EDGE = re.compile(r"\b(sigma (male|mindset|rule|grindset)|alpha males?|beta males?|high[- ]value (man|men|male|males|woman|women)|red ?pill\w*|black ?pill\w*|manosphere|andrew tate|incels?|simps?|simping|female logic|modern women|women (are|be like)|gigachads?|looksmax\w*|mogg?(ing|ed)|mewing|cringe compilations?|offensive (jokes?|memes?|humou?r)|dark (humou?r|memes?|jokes?)|politically incorrect|(can'?t|cannot) say (this|that) anymore|most offensive|racist (jokes?|memes?)|edgy|gone sexual|rizz|skibidi|brain ?rot|gyatt|fanum tax)\b", re.I)


# one video on its own is marked only for the loud kind ("DESTROYS", "OWNED", "meltdown"); "slams" is how news writes
RAGE_STRONG = re.compile(r"\b(destroys?|destroyed|obliterat\w+|annihilat\w+|humiliat\w+|owns|owned|meltdown|melts? down|loses it|triggered|exposed|exposes|eviscerat\w+|demolish\w*|wrecks?|wrecked|brainwash\w*|idiots?|morons?|clowns?)\b", re.I)


def outrage_one(t):
    return bool(SLUR.search(t) or (POL.search(t) and RAGE_STRONG.search(t)))


def outrage_title(t):
    return bool(SLUR.search(t) or (POL.search(t) and RAGE.search(t)))


def tone_rules(titles, desc):
    """outrage and edgy: a share needs 2 titles behind it (3 to fail), so one stray title on a small channel never decides"""
    out = {}
    if not titles:
        return out
    n_out = [t for t in titles if outrage_title(t)]
    n_edge = [t for t in titles if EDGE.search(t)]
    d_out, d_edge = bool(SLUR.search(desc or '')), bool(EDGE.search(desc or ''))

    def lvl(n, d):
        sh = n / len(titles)
        return 'fail' if sh >= .25 and n >= 3 else 'warn' if (sh >= .1 and n >= 2) or (d and n >= 1) else 'ok'
    out['outrage'] = (lvl(len(n_out), d_out), f'{len(n_out)} of {len(titles)} titles attack a political side'
                      + (f' ("{n_out[0][:70]}")' if n_out else '') + ('; its description too' if d_out else ''))
    out['edgy'] = (lvl(len(n_edge), d_edge), f'{len(n_edge)} of {len(titles)} titles are edgelord or brain-rot bait'
                   + (f' ("{n_edge[0][:70]}")' if n_edge else '') + ('; its description too' if d_edge else ''))
    return out


TECHY = ('computing', 'science', 'ideas', 'engineering')


def restyle(st, g=None, txt=None):
    """st: rule -> status. Style rules can warn at most; titles, lists and length only inform.
    Weak AI evidence is weighed for what it is: comments are hearsay, one labelled upload is not a habit,
    and a tech channel titling videos "AI shows..." is reporting on AI, not made by it."""
    st = dict(st); txt = txt or {}
    if st.get('aivoice') == 'fail':
        st['aivoice'] = 'warn'
    m = re.search(r'labels (\d+) of (\d+)', txt.get('ailabel', ''))
    if m and st.get('ailabel') in ('fail', 'warn') and (int(m.group(1)) < 2 or int(m.group(1)) * 2 < int(m.group(2))):
        st['ailabel'] = 'info'
    if g in TECHY and st.get('ai') == 'warn':
        st['ai'] = 'info'
    for k in ('likes', 'comments', 'dislikes', 'dearrow', 'rate'):
        if st.get(k) == 'fail':
            st[k] = 'warn'
    for k in ('titles', 'lists', 'length'):
        if st.get(k) in ('fail', 'warn'):
            st[k] = 'info'
    return st


def verdict(rules, g=None, name=None, titles=None):
    """The slop decision over stored or fresh rule results ({rule: {'status', 'text'}} or (status, text)): today's
    restyle and children's rule, then slopscore's points. Returns (rules after restyle, slopscore result), the rules
    with a 'points' line that says how the total came out."""
    rules = {k: (dict(r) if isinstance(r, dict) else {'status': r[0], 'text': r[1]}) for k, r in (rules or {}).items()}
    if 'kids' not in rules and (name or titles):   # checks stored before the children's rule
        kr = kids_rule(name, titles or [])
        if kr:
            rules['kids'] = {'status': kr[0], 'text': kr[1]}
    if 'movies' not in rules and titles:           # and before the full-films rule
        mr = movies_rule(titles)
        if mr:
            rules['movies'] = {'status': mr[0], 'text': mr[1]}
    if 'hooks' not in rules and titles:            # and before the farm-formula rule
        hk = slopscore.hooks_rule(titles[:30])
        if hk:
            rules['hooks'] = {'status': hk[0], 'text': hk[1]}
    st = restyle({k: r['status'] for k, r in rules.items()}, g, {k: r['text'] for k, r in rules.items()})
    for k in rules:
        rules[k]['status'] = st[k]
    rules.pop('points', None)
    s = slopscore.score(rules, g)
    rules['points'] = {'status': 'fail' if s['verdict'] == 'rejected' else 'warn' if s['doubt'] else 'ok', 'text': slopscore.summary(s)}
    return rules, s


def pct(x):
    return f'{x * 100:.0f}%' if x >= 0.1 else f'{x * 100:.1f}%'


def judge(c, genre_median):
    """Each rule gives (status, text). status: ok, warn, fail, info, na."""
    R = {}
    vids = c['videos']
    durs = [v['dur'] for v in vids if v.get('dur')]
    if durs:
        share = sum(d >= LONG for d in durs) / len(durs)
        med = statistics.median(durs) / 60
        st = 'fail' if share < .25 else 'warn' if share < .5 else 'ok'
        R['length'] = (st, f'{pct(share)} of its last {len(durs)} uploads are {LONG // 60}+ min (median {med:.0f} min)')
    else:
        R['length'] = ('na', 'no upload lengths')

    rss = c.get('rss') or []
    long_ids = {v['id'] for v in vids if (v.get('dur') or 0) >= LONG}
    dates = []
    for e in rss:
        try:
            d = datetime.fromisoformat(e['pub'])
        except Exception:
            continue
        dates.append((d, e['id'] in long_ids, e['short']))
    recent = [d for d in dates if NOW - d[0] < timedelta(days=28)]
    # pace from the videos list (30 long uploads with "3 days ago" ages): the RSS feed holds only the last 15 uploads,
    # often a few days of Shorts, so counting it over 4 weeks made a daily uploader look like 1 a week
    def ago_days(a):
        m = re.search(r'(\d+)\s*(second|minute|hour|day|week|month|year)', a or '')
        return int(m.group(1)) * {'second': 0, 'minute': 0, 'hour': 0, 'day': 1, 'week': 7, 'month': 30, 'year': 365}[m.group(2)] if m else None
    def vid_days(v):
        d = ago_days(v.get('ago'))
        if d is None and v.get('pub'):
            try:
                p = datetime.fromisoformat(str(v['pub'])[:10]).replace(tzinfo=NOW.tzinfo)
                d = max(0, (NOW - p).days)
            except Exception:
                d = None
        return d
    ld = [x for x in (vid_days(v) for v in vids if (v.get('dur') or 0) >= LONG) if x is not None]
    if len(ld) >= 3:
        within = sum(1 for x in ld if x < 28)
        span = max(7, max(ld) + 1) if within == len(ld) else 28
        per_week = within / (span / 7)
    else:
        per_week = sum(1 for d in recent if d[1]) / 4
    shorts = sum(1 for d in dates if d[2])
    if dates:
        last = max(d[0] for d in dates)
        age = (NOW - last).days
        st = 'fail' if per_week > 20 else 'warn' if per_week > 10 else 'ok'   # one long video a day is normal; farms post several
        R['rate'] = (st, f'{per_week:.1f} long uploads a week over the last 4 weeks')
        if age > 730:
            R['active'] = ('info', f'last upload {age // 365} years ago, kept as an archive')
        if shorts and shorts / len(dates) > .6:
            R['shorts'] = ('info', f'{shorts} of its last {len(dates)} uploads are Shorts (hidden here)')
    else:
        R['rate'] = ('na', 'no feed dates')

    ratios = []
    for e in rss:
        if e['id'] in long_ids and e.get('views') and e.get('likes') is not None and e['views'] >= 500:
            try:
                if NOW - datetime.fromisoformat(e['pub']) < timedelta(days=3):
                    continue
            except Exception:
                pass
            ratios.append(e['likes'] / e['views'])
    if ratios and statistics.median(ratios) == 0:
        R['likes'] = ('na', 'likes are hidden')
        ratios = []
    if ratios:
        lr = statistics.median(ratios)
        c['like_ratio'] = lr
        rel = lr / genre_median if genre_median else 1
        st = 'fail' if rel < .12 else 'warn' if rel < .35 else 'ok'   # big channels get fewer likes per view
        R['likes'] = (st, f'1 like per {1 / lr:.0f} views, {rel:.1f}x the {GENRES[c["g"]][0]} median' if lr else 'no likes')
    else:
        R['likes'] = ('na', 'no like counts yet')

    ryd = [x for x in c.get('ryd', []) if x and x.get('likes') is not None]
    if ryd:
        L = sum(x['likes'] or 0 for x in ryd); D = sum(x['dislikes'] or 0 for x in ryd)
        share = D / max(1, L + D)
        st = 'fail' if share > .15 else 'warn' if share > .06 else 'ok'
        R['dislikes'] = (st, f'{pct(share)} dislikes on its last {len(ryd)} long videos (estimate)')
    else:
        R['dislikes'] = ('na', 'no dislike estimate')

    cm = c.get('comments') or {}
    texts = [x['text'] for x in cm.get('comments') or []]
    if len(texts) >= 10:
        bad = [t for t in texts if BAD_COMMENT.search(t)]
        good = [t for t in texts if GOOD_COMMENT.search(t)]
        bshare = len(bad) / len(texts)
        st = 'fail' if bshare > .12 else 'warn' if bshare > .05 else 'ok'
        msg = f'{len(bad)} of {len(texts)} top comments complain'
        if bad:
            msg += f' ("{BAD_COMMENT.search(bad[0]).group(0)}")'
        if good:
            msg += f'; {len(good)} praise it ("{GOOD_COMMENT.search(good[0]).group(0)}")'
        R['comments'] = (st, msg)
        c['praise'] = len(good)
    else:
        R['comments'] = ('na', 'comments off or not checked')
    # a quiet audience: videos with many views but almost no comments (bought or bot views, or nobody who cares).
    # Measured on the stored checks: 0 of the 29 labelled real creators are this quiet; it tips 15 of 2,800 passed
    # channels, nearly all re-upload and AI farms, and only together with another warning.
    if c.get('comments') is not None:
        sv = [v.get('views') or 0 for v in c['videos'] if (v.get('dur') or 0) >= LONG][:2]
        if sv and sum(sv) >= 5000 and len(texts) < 10:
            R['quiet'] = ('warn', f'only {len(texts)} comments on its {len(sv)} sampled videos, which have {sum(sv):,} views between them')

    bait = [title_bait(v.get('t')) for v in vids[:20]]
    if bait:
        b = sum(bait) / len(bait)
        st = 'fail' if b > .5 else 'warn' if b > .28 else 'ok'
        R['titles'] = (st, f'title bait score {b:.2f} (caps, "!!", "you won\'t believe", emoji)')

    # --- content-farm signals (titles, name, description, comments) ---
    titles = [v.get('t') or '' for v in vids[:30]]
    if titles:
        farm = sum(1 for t in titles if FARM.search(t)) / len(titles)
        ai = sum(1 for t in titles if AI_TITLE.search(t)) / len(titles)
        lst = sum(1 for t in titles if LISTICLE.search(t)) / len(titles)
        tshare, tail = templated(titles)
        name_hit = FARM_NAME.search(c.get('name') or '')
        ex = lambda rx: next((rx.search(t).group(0) for t in titles if rx.search(t)), '')
        st = 'fail' if farm >= .3 or (farm >= .15 and name_hit) else 'warn' if farm >= .1 else 'ok'
        R['farm'] = (st, f'{pct(farm)} of titles are sleep/relax marathons or compilations' + (f' ("{ex(FARM)}")' if farm else ''))
        st = 'fail' if ai >= .15 else 'warn' if ai >= .06 else 'ok'
        R['ai'] = (st, f'{pct(ai)} of titles are "AI analysed / AI reveals" videos' + (f' ("{ex(AI_TITLE)}")' if ai else ''))
        bt = sum(1 for t in titles if BAIT2.search(t)) / len(titles)
        st = 'fail' if bt >= .3 or (bt >= .1 and name_hit) else 'warn' if bt >= .15 else 'ok'
        R['mystery'] = (st, f'{pct(bt)} of titles are mystery-bait ("shouldn\'t exist", "scientists stunned")' + (f' ("{ex(BAIT2)}")' if bt else ''))
        med_all = statistics.median([v['dur'] for v in vids if v.get('dur')] or [0]) / 60
        talk = sum(1 for t in titles if re.search(r'podcast|interview|episode|\bep\.? ?\d|#\d+|\bwith\b|lecture|conversation|\blive\b|stream', t, re.I))
        sleepname = re.search(r'sleep|bedtime|asleep|relax', c.get('name') or '', re.I)
        if re.search(r'\b(top\s?\d+|top\s?tens?|list\s?\d+|\d+\s?facts)\b|top10', c.get('name') or '', re.I):
            scary = sum(1 for t in titles if re.search(r'\b(terrifying|disturbing|horrifying|creepy|scariest|scary|insane|forbidden|chilling|craziest|shocking)\b', t, re.I)) / len(titles)
            R['listfarm'] = ('fail' if scary >= .25 or lst >= .2 else 'warn', f'a list-channel name ("{c.get("name")}") and {pct(scary)} shock-word titles')
        if med_all >= 75 and talk < len(titles) * .3 and (sleepname or farm > 0):
            R['marathon'] = ('fail' if sleepname else 'warn', f'typical upload runs {med_all:.0f} min, sleep-marathon format')
        st = 'fail' if lst >= .5 else 'warn' if lst >= .3 else 'ok'
        R['lists'] = (st, f'{pct(lst)} of titles are numbered lists' + (f' ("{ex(LISTICLE).strip()}")' if lst else ''))
        own = set(re.findall(r'[a-z]+', (c.get('name') or '').lower())) | {'documentary', 'full', 'podcast', 'episode', 'part'}
        if tshare >= .5 and len(titles) >= 8 and not (set(tail.split()) & own):
            st = 'fail' if FARM.search(tail) else 'info'
            R['template'] = (st, f'{pct(tshare)} of titles end in the same label ("{tail}")')
        R.update(tone_rules([t for t in titles if t], c.get('desc') or ''))
        hk = slopscore.hooks_rule(titles)
        if hk:
            R['hooks'] = hk
    aiq = sum(len(AI_COMMENT.findall(x)) > 0 and not NOT_AI.search(x) for x in texts)
    sample_ids = set(c.get('sample') or [v['id'] for v in vids if (v.get('dur') or 0) >= LONG][:2])
    about_ai = any(re.search(r'\b(ai|a\.i\.|artificial intelligence|machine learning|neural|gpt|llm|deepfake|chatbot|generative|midjourney|diffusion)\b', v.get('t') or '', re.I)
                   for v in vids if v['id'] in sample_ids)
    if texts and about_ai:
        R['aivoice'] = ('info', 'comments mention AI, but the sampled video is about AI, so not counted')
    elif texts:
        st = 'fail' if aiq >= 3 or (aiq >= 2 and aiq / len(texts) > .06) else 'warn' if aiq >= 2 else 'ok'
        R['aivoice'] = (st, f'{aiq} of {len(texts)} top comments say it is AI-made' + (f' ("{AI_COMMENT.search(next(t for t in texts if AI_COMMENT.search(t))).group(0)}")' if aiq else ''))
    if re.search(r'(?<!no )(?<!not )(?<!never )(?<!t feature )(?<!t use )\b(ai[- ](generated|narrat\w*|voice)|made with ai|created (with|using) ai)\b', c.get('desc') or '', re.I) \
            and not re.search(r"\b(no|not|never|don'?t|without|zero)\b[^.]{0,30}\bai\b", c.get('desc') or '', re.I):
        R['aidesc'] = ('fail', 'its description says the videos are AI-made')

    desc = c.get('desc') or ''
    if 'aidesc' not in R and not re.search(r"\b(no|not|never|don'?t|without|zero)\b[^.]{0,30}\bai\b", desc, re.I) and             re.search(r"\b((using|with|powered by|through|via|help of) (ai|artificial intelligence|generative ai)|"
                      r"(ai|artificial intelligence) (becomes|decod\w*|deciphers?|reconstruct\w*|recreat\w*|imagin\w*|animat\w*|art|visuals?|images?|narrat\w*|voice\w*)|"
                      r"ai[- ](animated|animation|art|visuals?|images?|story|stories|movie|film))\b", desc, re.I):
        R['aidesc'] = ('warn', 'its description says AI makes or drives the videos')
    kr = kids_rule(c.get('name'), titles)
    if kr:
        R['kids'] = kr
    mr = movies_rule(titles, c.get('desc') or '')
    if mr:
        R['movies'] = mr
    if AI_NAME.search(c.get('name') or ''):
        about = sum(1 for t in titles if AI_TOPIC.search(t)) / max(1, len(titles)) if titles else 0
        if about < .3:
            R['ainame'] = ('fail', f'"AI" is in its name ("{c.get("name")}") but its videos are not about AI')
    al = [x for x in (c.get('ailabel') or []) if x is not None]
    if al:
        n = sum(1 for x in al if x == 'Made with AI')
        st = 'fail' if n >= 2 or (n and len(al) == 1) else 'warn' if n else 'ok'
        R['ailabel'] = (st, f'YouTube labels {n} of {len(al)} sampled uploads "Made with AI"')
    da = [x for x in c.get('dearrow', []) if x is not None]
    if da:
        fixed = sum(1 for x in da if any((t.get('votes') or 0) >= 1 or t.get('locked') for t in x['titles'] if not t.get('original')))
        st = 'warn' if fixed / len(da) > .6 else 'ok'
        R['dearrow'] = (st, f'DeArrow users rewrote {fixed} of {len(da)} recent titles')

    hn = c.get('hn') or {}
    if hn.get('points'):
        R['hn'] = ('ok', f'on Hacker News {hn["stories"]} times, {hn["points"]} points')

    rr, sc = verdict(R, c.get('g'))
    R = {k: (v['status'], v['text']) for k, v in rr.items()}
    warns = [k for k, v in R.items() if v[0] == 'warn' and k != 'points']
    verdict_ = sc['verdict']
    # signal score used for ranking: like ratio vs genre, praise, HN, no dislikes
    s = 0.0
    if c.get('like_ratio') and genre_median:
        s += min(3, c['like_ratio'] / genre_median)
    s += min(2, (c.get('praise') or 0) / 5)
    s += min(3, math.log10(1 + (hn.get('points') or 0)))
    s -= len(warns) * .5
    return verdict_, R, round(s, 2)


# ---------- 5. main ----------

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--limit', type=int, default=0)
    ap.add_argument('--no-comments', action='store_true')
    ap.add_argument('--hn-months', type=int, default=24)
    ap.add_argument('--hn-min', type=int, default=150, help='HN points a new channel needs to be added')
    a = ap.parse_args()
    t0 = time.time()
    OUT.mkdir(exist_ok=True)

    log('1. seeds')
    seeds = seeds_mock() + seeds_readme() + seeds_fmhy()
    log(f'  {len(seeds)} from lists')
    hits = hn_youtube(a.hn_months)
    log(f'  HN: {len(hits)} YouTube videos linked in {a.hn_months} months')
    hn_by = hn_channels(hits)
    known = {s['url'] for s in seeds}
    added = 0
    for u, e in sorted(hn_by.items(), key=lambda x: -x[1]['points']):
        if u not in known and e['points'] >= a.hn_min and e['stories'] >= 2:
            seeds.append({'name': e['name'], 'url': u, 'cat': 'Hacker News', 'note': '', 'src': 'Hacker News'})
            known.add(u); added += 1
    log(f'  HN: {added} new channels with {a.hn_min}+ points over 2+ stories')

    by_url = {}
    for s in seeds:
        e = by_url.setdefault(s['url'], {**s, 'cats': [], 'srcs': []})
        if s.get('avatar') and not e.get('avatar'):
            e['avatar'] = s['avatar']
        if s['cat'] not in e['cats']:
            e['cats'].append(s['cat'])
        if s['src'] not in e['srcs']:
            e['srcs'].append(s['src'])
        if s['note'] and not e['note']:
            e['note'] = s['note']
    for e in by_url.values():   # prefer a real heading over "Personal Favorites"
        e['cats'].sort(key=lambda c: (c.startswith('mock:') is False, c in ('Personal Favorites', 'Other', 'Hacker News')))
    uniq = list(by_url.values())
    if a.limit:
        uniq = uniq[:a.limit]
    log(f'  {len(uniq)} unique channels to check')

    log('2. channels (yt-dlp)')
    chans = pmap(fetch_channel, uniq, 6, 'channels')
    good, errors, seen_ids = [], [], set()
    for seed, ch in zip(uniq, chans):
        if not ch or ch.get('error') or not ch.get('id'):
            errors.append({'name': seed['name'], 'url': seed['url'], 'cats': seed['cats'],
                           'error': (ch or {}).get('error', 'no channel id')})
            continue
        if ch['id'] in seen_ids:
            continue
        seen_ids.add(ch['id'])
        good.append({**ch, 'seed': seed})
    log(f'  {len(good)} channels read, {len(errors)} failed')

    log('3. feeds')
    feeds = pmap(lambda c: fetch_rss(c['id']), good, 8, 'feeds')
    for c, f in zip(good, feeds):
        c['rss'] = (f or {}).get('entries', [])

    log('4. votes and titles (Return YouTube Dislike, DeArrow)')
    jobs = []
    for c in good:
        longv = [v['id'] for v in c['videos'] if (v.get('dur') or 0) >= LONG][:3]
        c['sample'] = longv
        jobs += longv
    ryd = dict(zip(jobs, pmap(fetch_ryd, jobs, 3, 'dislikes')))
    dea = dict(zip(jobs, pmap(fetch_dearrow, jobs, 4, 'DeArrow')))
    lab = dict(zip(jobs, pmap(fetch_ailabel, jobs[:], 4, 'Made-with-AI labels')))
    for c in good:
        c['ryd'] = [ryd.get(v) for v in c['sample']]
        c['dearrow'] = [dea.get(v) for v in c['sample']]
        c['ailabel'] = [lab.get(v) for v in c['sample']]

    if a.no_comments:
        for c in good:
            c['comments'] = cached_comments(c['sample'][0]) if c['sample'] else None
    else:
        log('5. top comments (slowest step)')
        cj = [c['sample'][0] for c in good if c['sample']]
        cres = dict(zip(cj, pmap(fetch_comments, cj, 5, 'comments')))
        for c in good:
            c['comments'] = cres.get(c['sample'][0]) if c['sample'] else None

    log('6. place in genres and judge')
    for c in good:
        cat = (c.get('comments') or {}).get('categories')
        c['g'], c['s'], c['placed_by'] = place_channel(c, c['seed']['cats'], cat)
        hn_e = hn_by.get(c['seed']['url'])
        c['hn'] = {'points': hn_e['points'], 'stories': hn_e['stories']} if hn_e else None
    # genre medians of like ratio for the relative rule
    pre = {}
    for c in good:
        rs = [e['likes'] / e['views'] for e in c['rss'] if e.get('views') and e.get('likes') is not None and e['views'] >= 500 and not e['short']]
        if rs:
            pre.setdefault(c['g'], []).append(statistics.median(rs))
    allm = [x for v in pre.values() for x in v]
    gmed = {g: statistics.median(v) if len(v) >= 5 else statistics.median(allm) for g, v in pre.items()} if allm else {}
    for c in good:
        c['verdict'], c['rules'], c['score'] = judge(c, gmed.get(c['g']))

    # videos
    rss_by = {e['id']: e for c in good for e in c['rss']}
    videos = []
    for c in good:
        if c['verdict'] != 'passed':
            continue
        for v in c['videos']:
            if (v.get('dur') or 0) < KEEP:
                continue
            r = rss_by.get(v['id'], {})
            h = hits.get(v['id'])
            videos.append({'id': v['id'], 't': v['t'], 'ch': c['id'], 'dur': v['dur'],
                           'views': r.get('views') or v.get('views'), 'likes': r.get('likes'),
                           'pub': r.get('pub') or v.get('pub'), 'g': c['g'], 's': place_video(v['t'], c['g'], c['s']),
                           'long': v['dur'] >= LONG, 'hn': h['points'] if h else 0})

    genres = []
    for gid, (name, color, subs) in GENRES.items():
        gv = [v for v in videos if v['g'] == gid]
        genres.append({'id': gid, 'name': name, 'color': color,
                       'creators': sum(1 for c in good if c['g'] == gid and c['verdict'] == 'passed'),
                       'videos': len(gv),
                       'subs': [{'id': s, 'name': n, 'videos': sum(1 for v in gv if v['s'] == s)} for s, (n, _) in subs.items()]})

    def chan_out(c):
        return {'id': c['id'], 'name': c['name'], 'handle': c.get('handle'), 'avatar': c['seed'].get('avatar'), 'g': c['g'], 's': c['s'],
                'placed_by': c['placed_by'], 'verdict': c['verdict'], 'score': c['score'],
                'rules': {k: {'status': v[0], 'text': v[1]} for k, v in c['rules'].items()},
                'sources': c['seed']['srcs'], 'listed_under': c['seed']['cats'], 'note': c['seed']['note'],
                'desc': c.get('desc', '')[:300]}

    catalog = {'built': NOW.isoformat(timespec='seconds'), 'long_min': LONG // 60,
               'genres': genres, 'channels': [chan_out(c) for c in good], 'videos': videos,
               'failed': errors,
               'sources': ['fmhytube (FMHY sheet + Nebula)', 'PrejudiceNeutrino/YouTube_Channels (no licence; personal use)', 'genretube mock',
                           'Hacker News via Algolia', 'YouTube public feeds', 'yt-dlp',
                           'Return YouTube Dislike', 'DeArrow (SponsorBlock)']}
    (OUT / 'catalog.json').write_text(json.dumps(catalog, ensure_ascii=False, separators=(',', ':')), 'utf-8')
    passed = sum(c['verdict'] == 'passed' for c in good)
    log(f'done in {time.time() - t0:.0f}s: {passed} passed, {len(good) - passed} rejected, '
        f'{len(errors)} unreadable, {len(videos)} videos')
    from report import write_report
    write_report(catalog, OUT / 'report.html')
    (OUT / 'build.log').write_text('\n'.join(LOG), 'utf-8')


if __name__ == '__main__':
    main()
