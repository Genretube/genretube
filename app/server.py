"""genretube local server.

Serves the app, and does the YouTube work on this computer with yt-dlp, so there are no ads and no
middleman:
  /api/play/<id>        stream files in every quality, the original-language audio track first,
                        captions, preview frames for the seek bar, chapters, description
  /api/subs/<id>/<key>  one caption track as WebVTT
  /api/comments/<id>    top comments, read-only
  /api/search?q=        YouTube search (videos and channels), each marked with its slop verdict
  /api/check?c=         live slop check of any channel (link, @handle or channel id)
  /api/download/<id>    save a video to Downloads/genretube; /api/downloads lists progress

    python server.py            # then open http://localhost:8765
    python server.py --lan      # also reachable from your phone on the same Wi-Fi
"""
import argparse
import socket, json, os, re, sys, threading, time, urllib.request
from concurrent.futures import ThreadPoolExecutor
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from pathlib import Path
from urllib.parse import urlparse, parse_qs, quote

import yt_dlp
import yt_dlp.networking.common as _ytnet

# yt-dlp parses the whole certificate bundle for every new connection handler (about 0.1 s of CPU each,
# under the GIL). The slop checks start hundreds of them: share one SSL context per set of options instead.
_ssl_cache = {}
_ssl_make = _ytnet.make_ssl_context
def _shared_ssl_context(**kw):
    key = tuple(sorted(kw.items()))
    ctx = _ssl_cache.get(key)
    if ctx is None:
        ctx = _ssl_cache[key] = _ssl_make(**kw)
    return ctx
_ytnet.make_ssl_context = _shared_ssl_context

HERE = Path(__file__).resolve().parent
CAT = HERE.parent / 'catalog'
sys.path.insert(0, str(CAT))
import genre_model  # noqa: E402  (which genre a new channel belongs to, judged against the catalog)
import slopmodel  # noqa: E402  (the trained slop check: can only add a rejection on top of the rules)
import build  # noqa: E402  (the catalog builder: fetchers, genre placement, slop rules)
sys.path.insert(0, str(HERE))
import yt  # noqa: E402  (InnerTube: comments, channels, suggestions, feeds, playlists)
import wiki  # noqa: E402  (Wikipedia for the in-app reader)
import topics  # noqa: E402  (Wikipedia topics a video covers, for the Read tab)
import fastplay  # noqa: E402  (one InnerTube call instead of yt-dlp for the streams)

PLAY_TTL = 4 * 3600
ID = re.compile(r'^[\w-]{11}$')
_lock = threading.Lock()
_play, _coms, _subs, _search, _checks, _downloads = {}, {}, {}, {}, {}, {}
POOL = ThreadPoolExecutor(4)
POOL2 = ThreadPoolExecutor(6)   # stream lookups, so a slow one never blocks the small jobs in POOL
POOL3 = ThreadPoolExecutor(8)   # the quick link checks of a stream lookup: never queued behind background work
POOL4 = ThreadPoolExecutor(2)   # yt-dlp's slower full lookup for likes and heatmap, after the video has started
DL_DIR = Path.home() / 'Downloads' / 'genretube'



WD_UA = 'genretube/1.20 (https://github.com/Genretube/genretube)'


def sparql(q):
    """Wikidata's query service, asked as the app, as the phone does: during an outage it turns away requests that don't
    name their app (a browser's), and it asks every app to name itself."""
    if not q or len(q) > 20000:
        return 400, {'error': 'no query'}
    u = 'https://query.wikidata.org/sparql?format=json&query=' + quote(q)
    try:
        with urllib.request.urlopen(urllib.request.Request(u, headers={'User-Agent': WD_UA, 'Accept': 'application/sparql-results+json'}), timeout=60) as f:
            return 200, json.loads(f.read())
    except urllib.error.HTTPError as e:
        return (e.code if e.code in (429, 503) else 502), {'error': 'Wikidata said %d' % e.code}
    except Exception as e:
        return 502, {'error': str(e)}


class Quiet:
    def debug(self, m): pass
    def info(self, m): pass
    def warning(self, m): pass
    def error(self, m): pass


BASE_OPTS = {'quiet': True, 'no_warnings': True, 'skip_download': True, 'logger': Quiet(), 'socket_timeout': 20,
             'js_runtimes': {'node': {}}, 'remote_components': ['ejs:github']}


def ydl(extra=None):
    return yt_dlp.YoutubeDL({**BASE_OPTS, **(extra or {})})


# ---------- catalog lookups ----------
CHANNELS, GMED = {}, {}


def load_catalog():
    p = CAT / 'out' / 'catalog.json'
    if not p.exists():
        return
    cat = json.loads(p.read_text('utf-8'))
    meds = {}
    for c in cat['channels']:
        CHANNELS[c['id']] = {'verdict': c['verdict'], 'score': c['score'], 'g': c['g'], 's': c['s'], 'name': c['name'],
                             'rules': c['rules']}
        m = re.search(r'1 like per (\d+) views, ([\d.]+)x', c['rules'].get('likes', {}).get('text', ''))
        if m and float(m.group(2)) > 0:
            meds.setdefault(c['g'], []).append(1 / int(m.group(1)) / float(m.group(2)))
    for g, v in meds.items():
        GMED[g] = sorted(v)[len(v) // 2]


_TRAINED = {}


def _trained(cid, out):
    """the trained check on a stored check result, worked out once per result"""
    if not out:
        return None
    k = (cid, id(out))
    if k not in _TRAINED:
        _TRAINED[k] = slopmodel.judge(out)
    return _TRAINED[k]


def verdict_of(cid):
    c = CHANNELS.get(cid) or _checks.get(cid)
    if not c:
        return None
    # stored checks are re-weighed with today's rules and slopscore's points (catalog/slopscore.py): no single rule
    # decides, upload length is never slop, and the trained check is one input among the rest
    o = c.get('out') or (_checks.get(cid) or {}).get('out') or {}
    rules = dict(c['rules'])
    if 'trained' not in rules:
        j = _trained(cid, o)
        if j:
            rules['trained'] = {'status': 'warn' if j[0] else 'ok', 'text': j[2]}
    rules, s = build.verdict(rules, c['g'], c.get('name') or o.get('name'), [x.get('t') for x in o.get('videos') or []])
    verdict, doubt, why = s['verdict'], s['doubt'], s['why']
    if verdict == 'passed' and c.get('verdict') == 'thin':   # too little to judge yet
        verdict, why = 'thin', (rules.get('evidence') or {}).get('text', '')
    sure = o.get('g_sure', True) if cid not in CHANNELS else True
    return {'verdict': verdict, 'doubt': doubt, 'score': c['score'], 'g': c['g'], 's': c['s'], 'g_sure': sure, 'why': why}


# ---------- play ----------
def extract(vid, comments=False):
    if comments:
        extra = {'getcomments': True, 'extractor_args': {'youtube': {'max_comments': ['80', '80', '0', '0'], 'comment_sort': ['top']}}}
        with ydl(extra) as y:
            return y.extract_info(f'https://www.youtube.com/watch?v={vid}', download=False)
    # one client is quicker than yt-dlp's default two, and visionOS gives both direct files and HLS that YouTube serves;
    # the default pair is the fallback
    for clients in (['visionos'], None):
        yargs = {'skip': ['dash']}
        if clients:
            yargs['player_client'] = clients
        try:
            with ydl({'extractor_args': {'youtube': yargs}}) as y:
                info = y.extract_info(f'https://www.youtube.com/watch?v={vid}', download=False)
            if clients and not [f for f in info.get('formats') or [] if f.get('url')]:
                continue
            return info
        except Exception:
            if not clients:
                raise
    raise RuntimeError('no playable formats')


def is_original(f, lang):
    note = (f.get('format_note') or '').lower()
    return 'original' in note or (f.get('language_preference') or 0) >= 10 or (lang and f.get('language') == lang and 'dubbed' not in note)


def streams(info):
    fs = [f for f in info.get('formats') or [] if f.get('url') and str(f.get('protocol', '')).startswith('http')]
    lang = info.get('language')
    # audio: one track per language, the original first
    auds = [f for f in fs if f.get('acodec') not in (None, 'none') and f.get('vcodec') in (None, 'none')]
    by_lang = {}
    for f in auds:
        k = f.get('language') or 'und'
        rank = (f.get('ext') == 'm4a', f.get('abr') or 0)
        if k not in by_lang or rank > by_lang[k][0]:
            by_lang[k] = (rank, f)
    audios = []
    for k, (_, f) in by_lang.items():
        note = f.get('format_note') or ''
        audios.append({'lang': k, 'name': re.sub(r',?\s*(high|medium|low|ultralow)$', '', note.split(',')[0]).strip() or k,
                       'original': is_original(f, lang), 'url': f['url'], 'fid': f['format_id']})
    audios.sort(key=lambda a: (not a['original'], a['lang'] != (lang or '')))
    # video: one file per height; H.264 up to 1080p, VP9 or AV1 above that
    vids = [f for f in fs if f.get('vcodec') not in (None, 'none') and f.get('acodec') in (None, 'none') and f.get('height')]
    def vrank(f):
        c = str(f.get('vcodec'))
        pref = 3 if c.startswith('avc1') and f['height'] <= 1080 else 2 if c.startswith('vp09') or c.startswith('vp9') else 1 if c.startswith('av01') else 0
        return (pref, f.get('fps') or 0, f.get('tbr') or 0)
    by_h = {}
    for f in vids:
        h = f['height']
        if h not in by_h or vrank(f) > vrank(by_h[h]):
            by_h[h] = f
    qualities = [{'h': h, 'fps': f.get('fps'), 'codec': str(f.get('vcodec')).split('.')[0], 'url': f['url'], 'fid': f['format_id']}
                 for h, f in sorted(by_h.items(), reverse=True)]
    muxed = [f for f in fs if f.get('vcodec') not in (None, 'none') and f.get('acodec') not in (None, 'none')]
    bm = max(muxed, key=lambda f: f.get('height') or 0) if muxed else None
    # HLS copies (the visionos client): YouTube serves these even when it refuses the direct files
    hs = [f for f in info.get('formats') or [] if f.get('protocol') == 'm3u8_native' and f.get('url')]
    hv = {}
    for f in hs:
        if f.get('vcodec') not in (None, 'none') and f.get('height'):
            c = str(f.get('vcodec'))
            rank = (c.startswith('avc1'), f.get('tbr') or 0)
            if f['height'] not in hv or rank > hv[f['height']][0]:
                hv[f['height']] = (rank, f)
    ha = [f for f in hs if f.get('vcodec') == 'none' or (f.get('vcodec') is None and not f.get('height'))]
    ha = [f for f in ha if 'dubbed' not in (f.get('format_note') or '').lower()] or ha
    ha.sort(key=lambda f: (is_original(f, lang) or '-' not in str(f.get('format_id')), str(f.get('format_id', '')).startswith('234'), f.get('abr') or f.get('tbr') or 0), reverse=True)
    hls = {'video': [{'h': h, 'url': f['url']} for h, (_, f) in sorted(hv.items(), reverse=True)], 'audio': ha[0]['url'] if ha else None}
    if not (qualities and audios) and not bm and not (hls['video'] and hls['audio']):
        raise RuntimeError('YouTube returned no playable stream for this video')
    return qualities, audios, (bm['url'] if bm else None), hls


def reachable(url):
    try:
        r = urllib.request.Request(url, headers={'User-Agent': build.UA, 'Range': 'bytes=0-1'})
        with urllib.request.urlopen(r, timeout=6) as f:
            return f.status in (200, 206)
    except Exception:
        return False


def captions(vid, info):
    lang = info.get('language') or ''
    out = []
    def add(key, lng, name, auto, url):
        _subs[(vid, key)] = url
        out.append({'key': key, 'lang': lng, 'name': name, 'auto': auto})
    for lng, tracks in (info.get('subtitles') or {}).items():
        t = next((t for t in tracks if t.get('ext') == 'vtt'), None)
        if t and lng != 'live_chat':
            add(f's-{lng}', re.sub(r'-[\w-]{8,}$', '', lng), re.sub(r'\s*-\s*.*$', '', t.get('name') or lng), False, t['url'])
    auto = info.get('automatic_captions') or {}
    orig = next((k for k in auto if k.endswith('-orig')), None) or (lang if lang in auto else None)
    for lng in [orig, 'en'] if orig and not orig.startswith('en') else [orig or ('en' if 'en' in auto else None)]:
        if not lng or lng not in auto:
            continue
        t = next((t for t in auto[lng] if t.get('ext') == 'vtt'), None)
        if t and not any(o['lang'] == lng.replace('-orig', '') and not o['auto'] for o in out):
            nm = (t.get('name') or lng).replace(' (Original)', '')
            add(f'a-{lng}', lng.replace('-orig', ''), nm + (' (auto)' if lng == orig else ' (auto-translated)'), True, t['url'])
    base = lambda l: l.split('-')[0]
    out.sort(key=lambda o: (base(o['lang']) != base(lang), base(o['lang']) != 'en', o['auto'], o['name']))
    return out


def storyboard(info):
    sbs = [f for f in info.get('formats') or [] if str(f.get('format_id', '')).startswith('sb') and f.get('fragments')]
    if not sbs:
        return None
    f = max(sbs, key=lambda f: f.get('width') or 0)
    return {'w': f.get('width'), 'h': f.get('height'), 'rows': f.get('rows'), 'cols': f.get('columns'),
            'frags': [{'url': x['url'], 'd': x.get('duration')} for x in f['fragments']]}


_inflight = {}
_fg_at = [0.0]        # last time someone used the app: background queues wait 6 s after it
_backoff = [0.0]      # YouTube said 429: background queues sleep until this time


def bg_wait():
    while time.time() - _fg_at[0] < 6 or time.time() < _backoff[0]:
        time.sleep(1)


def bg_failed(e):
    if '429' in str(e):
        _backoff[0] = time.time() + 20 * 60
        sys.stderr.write('YouTube rate limit: background queues paused for 20 min\n')


def play(vid, fresh=False):
    """Streams for a video. A prefetch and the click that follows it share one lookup."""
    with _lock:
        hit = _play.get(vid)
        if hit and not fresh and time.time() - hit[0] < PLAY_TTL:
            return hit[1]
        fut = _inflight.get(vid)
        if fut is None or fresh:
            fut = _inflight[vid] = POOL2.submit(_play_now, vid)
    try:
        return fut.result()
    finally:
        with _lock:
            if _inflight.get(vid) is fut and fut.done():
                _inflight.pop(vid, None)


_enrich = {}   # video id -> future of the yt-dlp lookup that adds likes, heatmap and YouTube's chapter list


def _play_now(vid):
    """The fast InnerTube answer when its links work (about 0.3 s); yt-dlp otherwise."""
    try:
        out = fastplay.build(vid, fastplay.player(vid), _subs)
        if out:
            # visionOS links have always worked: hand them out at once and check them in the background.
            # A failed check drops the answer and starts the full lookup, whose HLS copy the player falls back to.
            top = next((x for x in out['qualities'] if x['h'] <= 1080), out['qualities'][-1])
            with _lock:
                _play[vid] = (time.time(), out)
            def verify():
                if not (reachable(top['url']) and reachable(out['audios'][0]['url'])):
                    with _lock:
                        if _play.get(vid, (0, None))[1] is out:
                            _play.pop(vid, None)
                        if vid not in _enrich:
                            _enrich[vid] = POOL4.submit(_enrich_now, vid)
            POOL3.submit(verify)
            return out
    except Exception:
        pass
    return _play_full(vid)


def _enrich_now(vid):
    """yt-dlp's full lookup, in the background: fills likes, heatmap, chapters and the HLS fallback."""
    try:
        full = _play_full(vid, keep=False)
    except Exception:
        return {}
    keys = ('likes', 'heatmap', 'comments', 'upload_date', 'categories', 'hls')
    extra = {k: full.get(k) for k in keys}
    if full.get('chapters'):
        extra['chapters'] = full['chapters']
    with _lock:
        hit = _play.get(vid)
        if hit:
            hit[1].update(extra); hit[1].pop('fast', None)
    POOL.submit(save_play)
    return extra


def vmeta(vid):
    with _lock:
        hit = _play.get(vid)
        fut = _enrich.get(vid)
        if fut is None and hit and hit[1].get('fast'):   # only for a video that is actually opened, not every hover
            fut = _enrich[vid] = POOL4.submit(_enrich_now, vid)
    if hit and not hit[1].get('fast'):
        return {k: hit[1].get(k) for k in ('likes', 'heatmap', 'comments', 'upload_date', 'categories', 'chapters', 'hls')}
    if fut is None:
        return {}
    try:
        return fut.result(timeout=20)
    except Exception:
        return {}


def _play_full(vid, keep=True):
    info = extract(vid)
    q, a, m, hls = streams(info)
    # YouTube refuses the direct files of many videos (403); check before handing them out
    top = next((x for x in q if x['h'] <= 1080), q[-1] if q else None)
    checks = [POOL3.submit(reachable, u) for u in ([top['url']] if top else []) + ([a[0]['url']] if a else [])]
    direct_ok = bool(checks) and all(c.result() for c in checks)
    mode = 'direct' if direct_ok or not (hls['video'] and hls['audio']) else 'hls'
    out = {'mode': mode, 'hls': hls, 'qualities': q, 'audios': a, 'muxed': m, 'captions': captions(vid, info), 'storyboard': storyboard(info),
           'duration': info.get('duration'), 'title': info.get('title'), 'language': info.get('language'),
           'description': (info.get('description') or '')[:5000], 'channel_id': info.get('channel_id'), 'channel': info.get('channel'),
           'chapters': [{'start': c.get('start_time'), 'title': c.get('title')} for c in info.get('chapters') or []],
           'likes': info.get('like_count'), 'views': info.get('view_count'), 'comments': info.get('comment_count'),
           'tags': (info.get('tags') or [])[:15], 'heatmap': [round(h.get('value') or 0, 3) for h in info.get('heatmap') or []], 'categories': info.get('categories'), 'upload_date': info.get('upload_date')}
    if keep:
        with _lock:
            _play[vid] = (time.time(), out)
        POOL.submit(save_play)
    return out


PLAY_FILE = HERE / 'cache' / 'play.json'


def save_play():   # stream links stay good for hours: keep them across restarts
    with _lock:
        data = {k: v for k, v in sorted(_play.items(), key=lambda kv: -kv[1][0])[:150] if time.time() - v[0] < PLAY_TTL}
        subs_ = [[k[0], k[1], u] for k, u in _subs.items() if k[0] in data]
    try:
        PLAY_FILE.parent.mkdir(exist_ok=True)
        tmp = PLAY_FILE.with_suffix('.tmp'); tmp.write_text(json.dumps({'play': data, 'subs': subs_}), 'utf-8'); tmp.replace(PLAY_FILE)
    except Exception:
        pass


def load_play():
    try:
        d = json.loads(PLAY_FILE.read_text('utf-8'))
        _play.update({k: tuple(v) for k, v in d.get('play', {}).items() if time.time() - v[0] < PLAY_TTL - 1800})
        _subs.update({(a, b): u for a, b, u in d.get('subs', []) if a in _play})
    except Exception:
        pass


def subs(vid, key):
    url = _subs.get((vid, key))
    if not url:
        play(vid)
        url = _subs.get((vid, key))
    if not url:   # the saved answer outlived its caption links (a restart): look the video up again
        play(vid, fresh=True)
        url = _subs.get((vid, key)) or next((u for (v, k), u in list(_subs.items()) if v == vid and k.split('-')[1] == key.split('-')[1] and k[0] == key[0]), None)
    if not url:
        raise RuntimeError('no such caption track')
    r = urllib.request.Request(url, headers={'User-Agent': build.UA})
    with urllib.request.urlopen(r, timeout=20) as f:
        return f.read()


# ---------- captions translated into any language ----------
# YouTube's own caption translation now refuses apps (HTTP 429), so the English captions (or the automatic ones)
# go line by line through Google Translate's keyless endpoint, keeping YouTube's timing.
_trc = {}


def translate_lines(lines, tl):
    out = []
    i = 0
    while i < len(lines):
        chunk, n = [], 0
        while i < len(lines) and n + len(lines[i]) < 3800:
            t = lines[i].replace('\n', ' ').strip() or '.'
            chunk.append(t); n += len(t) + 1; i += 1
        if not chunk:   # one very long line
            chunk = [lines[i][:3800]]; i += 1
        body = 'q=' + quote('\n'.join(chunk))
        r = urllib.request.Request('https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&dt=t&tl=' + quote(tl),
                                   data=body.encode(), headers={'User-Agent': build.UA, 'Content-Type': 'application/x-www-form-urlencoded'})
        with urllib.request.urlopen(r, timeout=20) as f:
            d = json.load(f)
        got = ''.join(seg[0] or '' for seg in d[0] or []).split('\n')
        got = [g.strip() for g in got]
        if len(got) < len(chunk):
            got += chunk[len(got):]
        out += got[:len(chunk)]
    return out


def translated_cues(vid, tl):
    if (vid, tl) in _trc:
        return _trc[(vid, tl)]
    caps = play(vid).get('captions') or []
    pick = next((c for c in caps if not c['auto'] and c['lang'].startswith('en')), None) \
        or next((c for c in caps if c['auto'] and c['key'] != 'a-en' and 'translated' not in c['name']), None) \
        or next((c for c in caps if not c['auto']), None) or (caps[0] if caps else None)
    if not pick:
        raise RuntimeError('no captions to translate')
    src = cues(vid, pick['key'])
    txt = translate_lines([c[2] for c in src], tl)
    out = [[c[0], c[1], t] for c, t in zip(src, txt)]
    _trc[(vid, tl)] = out
    return out


def cues(vid, key):
    """Captions as clean cues [[start, end, text]]. Auto captions are rebuilt from word timings into short
    readable lines (YouTube's own auto-caption file rolls and repeats every line)."""
    if key.startswith('t-'):
        return translated_cues(vid, key[2:])
    url = _subs.get((vid, key))
    if not url:
        play(vid)
        url = _subs.get((vid, key))
    if not url:   # the saved answer outlived its caption links (a restart): look the video up again
        play(vid, fresh=True)
        url = _subs.get((vid, key)) or next((u for (v, k), u in list(_subs.items()) if v == vid and k.split('-')[1] == key.split('-')[1] and k[0] == key[0]), None)
    if not url:
        raise RuntimeError('no such caption track')
    url = re.sub(r'([?&])fmt=[^&]*', r'\1fmt=json3', url)
    if 'fmt=json3' not in url:
        url += '&fmt=json3'
    r = urllib.request.Request(url, headers={'User-Agent': build.UA})
    with urllib.request.urlopen(r, timeout=20) as f:
        d = json.load(f)
    evs = [e for e in d.get('events') or [] if e.get('segs')]
    auto = key.startswith('a-')
    out = []
    if not auto:
        for e in evs:
            t = ''.join(x.get('utf8', '') for x in e['segs']).strip()
            if t and t != '\n':
                a = e['tStartMs'] / 1000
                out.append([round(a, 2), round(a + (e.get('dDurationMs') or 2000) / 1000, 2), re.sub(r'[ \t]+', ' ', t)])
        return out
    words = []
    for e in evs:
        if e.get('aAppend'):
            continue
        for x in e['segs']:
            w = x.get('utf8', '').strip()
            if w and w != '\n':
                words.append([(e['tStartMs'] + (x.get('tOffsetMs') or 0)) / 1000, w])
    words.sort(key=lambda w: w[0])
    line, start = [], None
    def flush(end):
        nonlocal line, start
        if line:
            out.append([round(start, 2), round(end, 2), ' '.join(line)])
        line, start = [], None
    for i, (t, w) in enumerate(words):
        nxt = words[i + 1][0] if i + 1 < len(words) else t + 1.5
        if start is None:
            start = t
        line.append(w)
        n = len(' '.join(line))
        if n >= 42 or nxt - t > 1.2 or t - start > 3.6 or (n > 24 and re.search(r'[.?!,]$', w)):
            flush(min(nxt, t + 1.6) if nxt - t > 1.2 else nxt)
    flush(words[-1][0] + 1.5 if words else 0)
    for i in range(len(out) - 1):   # no overlaps
        out[i][1] = min(out[i][1], out[i + 1][0])
    return out


def comments(vid):
    with _lock:
        if vid in _coms:
            return _coms[vid]
    raw = extract(vid, comments=True)
    now = time.time()
    lst = [{'u': (c.get('author') or '@someone').lstrip('@'), 'x': c.get('text') or '', 'likes': c.get('like_count') or 0,
            'd': max(0, int((now - c['timestamp']) / 86400)) if c.get('timestamp') else 0, 'creator': bool(c.get('author_is_uploader')),
            'pinned': bool(c.get('is_pinned')), 'hearted': bool(c.get('is_favorited'))}
           for c in raw.get('comments') or [] if (c.get('parent') or 'root') == 'root']
    out = {'count': raw.get('comment_count'), 'list': lst}
    with _lock:
        _coms[vid] = out
    return out


# ---------- search ----------
def guess_place(title):
    sc = build.score_text(title or '')
    if not sc:
        return None, None
    gs = {}
    for (g, s_), n in sc.items():
        gs[g] = gs.get(g, 0) + n
    g = max(gs, key=gs.get)
    return g, max((k for k in sc if k[0] == g), key=sc.get)[1]


IT_UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36'


def innertube(body):
    body = {'context': {'client': {'clientName': 'WEB', 'clientVersion': '2.20251201.01.00', 'hl': 'en', 'gl': 'US'}}, **body}
    r = urllib.request.Request('https://www.youtube.com/youtubei/v1/search?prettyPrint=false', json.dumps(body).encode(),
                               {'Content-Type': 'application/json', 'User-Agent': IT_UA})
    with urllib.request.urlopen(r, timeout=12) as f:
        return json.load(f)


def walk(o, key, out):
    if isinstance(o, dict):
        for k, v in o.items():
            if k == key:
                out.append(v)
            else:
                walk(v, key, out)
    elif isinstance(o, list):
        for v in o:
            walk(v, key, out)
    return out


def txt(x):
    if not x:
        return ''
    return x.get('simpleText') or ''.join(r.get('text', '') for r in x.get('runs') or [])


def num(s):
    m = re.search(r'([\d.,]+)\s*([KMB]?)', s or '')
    if not m:
        return None
    n = float(m.group(1).replace(',', ''))
    return int(n * {'': 1, 'K': 1e3, 'M': 1e6, 'B': 1e9}[m.group(2)])


def hms(s):
    try:
        p = [int(x) for x in (s or '').split(':')]
    except ValueError:
        return None
    return sum(v * 60 ** i for i, v in enumerate(reversed(p))) if p else None


AI_HANDLE = re.compile(r'AI(?=[A-Z0-9]|$)|(?<![a-z])ai[-_]', re.S)


def search_fast(q):
    """YouTube's own search endpoint: one request, under a second (yt-dlp needs 10-20 s)."""
    def videos():
        d = innertube({'query': q, 'params': 'EgIQAQ=='})
        vs = walk(d, 'videoRenderer', [])
        tok = walk(d, 'continuationCommand', [])
        if tok:
            try:
                vs += walk(innertube({'continuation': tok[0]['token']}), 'videoRenderer', [])
            except Exception:
                pass
        out, seen = [], set()
        for v in vs:
            vid, dur = v.get('videoId'), hms(txt(v.get('lengthText')))
            if not vid or vid in seen or (dur or 0) < 180:
                continue
            seen.add(vid)
            own = (v.get('ownerText') or {}).get('runs') or [{}]
            be = (own[0].get('navigationEndpoint') or {}).get('browseEndpoint') or {}
            cid, handle, t, ch = be.get('browseId'), (be.get('canonicalBaseUrl') or '').lstrip('/'), txt(v.get('title')), own[0].get('text')
            chk = verdict_of(cid)
            g, s_ = (chk['g'], build.place_video(t, chk['g'], chk['s'])) if chk else guess_place(t)
            flag = build.quick_flag(t, ch) or ('AI channel name' if AI_HANDLE.search(handle + ' ' + (ch or '')) else None)
            out.append({'id': vid, 't': t, 'ch': ch, 'cid': cid, 'handle': handle, 'dur': dur, 'views': num(txt(v.get('viewCountText'))),
                        'ago': txt(v.get('publishedTimeText')), 'bait': round(build.title_bait(t), 2), 'flag': flag, 'check': chk, 'g': g, 's': s_})
        return out
    def channels():
        d = innertube({'query': q, 'params': 'EgIQAg=='})
        out = []
        for c in walk(d, 'channelRenderer', [])[:8]:
            th = ((c.get('thumbnail') or {}).get('thumbnails') or [{}])[-1].get('url') or ''
            subs = txt(c.get('videoCountText')) if 'subscriber' in txt(c.get('videoCountText')) else txt(c.get('subscriberCountText'))
            handle = txt(c.get('subscriberCountText')) if txt(c.get('subscriberCountText')).startswith('@') else ''
            name = txt(c.get('title'))
            out.append({'id': c.get('channelId'), 'name': name, 'handle': handle, 'subs': num(subs) if 'subscriber' in subs else None,
                        'desc': txt(c.get('descriptionSnippet'))[:200], 'check': verdict_of(c.get('channelId')),
                        'flag': build.quick_flag('', name) or ('AI channel name' if AI_HANDLE.search(handle + ' ' + name) else None),
                        'thumb': ('https:' + th) if th.startswith('//') else th})
        return out
    fv, fc = POOL.submit(videos), POOL.submit(channels)
    return {'videos': fv.result(), 'channels': fc.result()}


def search(q):
    key = q.lower().strip()
    with _lock:
        hit = _search.get(key)
    if hit and time.time() - hit[0] < 1800:
        return hit[1]
    try:
        out = search_fast(q)
        if out['videos'] or out['channels']:
            with _lock:
                _search[key] = (time.time(), out)
            return out
    except Exception as e:
        print('innertube search failed, falling back to yt-dlp:', e)
    def videos():
        with ydl({'extract_flat': True}) as y:
            es = y.extract_info(f'ytsearch40:{q}', download=False).get('entries') or []
        out = []
        for e in es:
            if not e.get('id') or '/shorts/' in (e.get('url') or '') or (e.get('duration') or 0) < 180:
                continue
            chk = verdict_of(e.get('channel_id'))
            g, s_ = (chk['g'], build.place_video(e.get('title'), chk['g'], chk['s'])) if chk else guess_place(e.get('title'))
            out.append({'id': e['id'], 't': e.get('title'), 'ch': e.get('channel'), 'cid': e.get('channel_id'),
                        'dur': e.get('duration'), 'views': e.get('view_count'), 'bait': round(build.title_bait(e.get('title')), 2), 'flag': build.quick_flag(e.get('title'), e.get('channel')),
                        'check': chk, 'g': g, 's': s_})
        return out
    def channels():
        u = 'https://www.youtube.com/results?search_query=' + quote(q) + '&sp=EgIQAg%253D%253D'
        with ydl({'extract_flat': True, 'playlistend': 8}) as y:
            es = (y.extract_info(u, download=False).get('entries') or [])[:8]
        return [{'id': e.get('channel_id') or e.get('id'), 'name': e.get('title'), 'subs': e.get('channel_follower_count'),
                 'desc': (e.get('description') or '')[:200], 'check': verdict_of(e.get('channel_id') or e.get('id')), 'flag': build.quick_flag('', e.get('title')),
                 'thumb': ('https:' + e['thumbnails'][-1]['url']) if e.get('thumbnails') and e['thumbnails'][-1].get('url', '').startswith('//') else (e.get('thumbnails') or [{}])[-1].get('url')} for e in es]
    fv, fc = POOL.submit(videos), POOL.submit(channels)
    out = {'videos': fv.result(), 'channels': fc.result()}
    with _lock:
        _search[key] = (time.time(), out)
    return out


# ---------- live slop check of any channel ----------
def check(c, fresh=False):
    c = c.strip()
    if re.match(r'^UC[\w-]{22}$', c):
        url = f'https://www.youtube.com/channel/{c}'
    elif c.startswith('@'):
        url = f'https://www.youtube.com/{c}'
    elif 'youtube.com/' in c or 'youtu.be/' in c:
        vidm = build.video_ids(c)
        if vidm:
            with ydl({'extract_flat': True}) as y:
                url = f'https://www.youtube.com/channel/{y.extract_info(c, download=False).get("channel_id")}'
        else:
            url = build.norm_url(c if c.startswith('http') else 'https://' + c)
    else:
        url = f'https://www.youtube.com/@{c.replace(" ", "")}'
    seed = {'name': '', 'url': url, 'cats': [], 'srcs': ['you'], 'note': ''}
    ch = build.fetch_channel(seed)
    if not ch or ch.get('error') or not ch.get('id'):
        raise RuntimeError((ch or {}).get('error') or 'channel not found')
    cid = ch['id']
    with _lock:
        if not fresh and cid in _checks and time.time() - _checks[cid]['at'] < 6 * 3600:
            return _checks[cid]['out']
    c2 = {**ch, 'seed': seed}
    c2['rss'] = (build.fetch_rss(cid) or {}).get('entries', [])
    longv = [v['id'] for v in ch['videos'] if (v.get('dur') or 0) >= build.LONG][:3]
    c2['ryd'] = list(POOL.map(build.fetch_ryd, longv))
    c2['dearrow'] = list(POOL.map(build.fetch_dearrow, longv))
    c2['ailabel'] = list(POOL.map(build.fetch_ailabel, longv))
    cms = [x for x in POOL.map(build.fetch_comments, longv[:2]) if x and not x.get('error')]
    c2['comments'] = {**cms[0], 'comments': [k for x in cms for k in x.get('comments') or []]} if cms else None
    g, s, placed = build.place_channel(c2, [], (c2['comments'] or {}).get('categories'))
    titles = [v.get('t') or '' for v in ch['videos']]
    sure = placed.startswith('placed by words') and build.placement_sure(titles, ch.get('desc') or '', g)
    if not sure:
        placed = 'genre unclear'
    c2['g'] = g
    c2['hn'] = None
    verdict, rules, score = build.judge(c2, GMED.get(g))
    # what there is to go on, and where it belongs (as on the phone: gt-judge.js check)
    long_n = sum((v.get('dur') or 0) >= build.LONG for v in ch['videos'])
    nv, subs = len(ch['videos']), ch.get('subs') or ch.get('channel_follower_count')
    nf = lambda n: f'{n / 1e6:.1f}M'.replace('.0M', 'M') if n >= 1e6 else f'{n / 1e3:.1f}K'.replace('.0K', 'K') if n >= 1e3 else str(n)
    rules['evidence'] = ('info', f"{nf(subs) + ' subscribers · ' if subs is not None else ''}{nv} recent uploads read, {long_n} of them {build.LONG // 60}+ min")
    gname = build.GENRES[g][0] if g in build.GENRES else g
    rules['genre'] = ('ok', f'{gname}: several titles point there') if sure else ('info', 'not clear: too few titles point to one genre')
    # upload length is a format, not slop: a creator who posts mostly short videos is judged like any other.
    # 'thin' is only for a channel with too few uploads of any length to judge.
    n_all = max(nv, len(c2['rss']))
    if verdict == 'passed' and (n_all < 5 or (n_all < 10 and subs is not None and subs < 1000)):
        verdict = 'thin'
        rules['evidence'] = ('warn', f"too little to judge yet: {n_all} uploads{', ' + nf(subs) + ' subscribers' if subs is not None else ''}")
    rss = {e['id']: e for e in c2['rss']}
    out = {'id': cid, 'name': ch['name'], 'handle': ch.get('handle'), 'desc': ch.get('desc'), 'g': g, 's': s, 'g_sure': sure, 'placed_by': placed,
           'verdict': verdict, 'score': score, 'in_catalog': cid in CHANNELS,
           'rules': {k: {'status': v[0], 'text': v[1]} for k, v in rules.items()},
           'videos': [{'id': v['id'], 't': v['t'], 'dur': v['dur'], 'views': (rss.get(v['id']) or {}).get('views') or v.get('views'),
                       'likes': (rss.get(v['id']) or {}).get('likes'), 'pub': ((rss.get(v['id']) or {}).get('pub') or '')[:10] or None,
                       's': build.place_video(v['t'], g, s)}
                      for v in ch['videos'] if (v.get('dur') or 0) >= build.KEEP]}
    j = slopmodel.judge(out)
    if j:   # the trained check is one more input to the points, not a veto
        out['rules']['trained'] = {'status': 'warn' if j[0] else 'ok', 'text': j[2]}
        rr, sc = build.verdict(out['rules'], g)
        out['rules'] = rr
        if verdict != 'thin' or sc['verdict'] == 'rejected':
            verdict = out['verdict'] = sc['verdict']
        out['doubt'] = sc['doubt']
    with _lock:
        _checks[cid] = {'at': time.time(), 'out': out, 'verdict': verdict, 'score': score, 'g': g, 's': s, 'rules': out['rules']}
    save_checks()
    return out


def similar_channels(cid):
    """Rank channels like `cid`: featured by it (strong), co-watched next to several of its videos, and same
    sub-genre in the catalog. Rejected channels are dropped; unknown ones are queued for the slop check."""
    sim = yt.similar(cid)
    me = verdict_of(cid) or {}
    if not me:
        autocheck([cid])   # its own genre sharpens the ranking next time
    score, name, why = {}, {}, {}
    for f in sim['featured']:
        score[f['id']] = score.get(f['id'], 0) + 6; name[f['id']] = f['name']; why[f['id']] = 'featured by the channel'
    for c, n, cnt, seeds in sim['cowatch']:
        if seeds < 2 and cnt < 2:
            continue
        score[c] = score.get(c, 0) + seeds * 2 + cnt * .5; name.setdefault(c, n)
        why.setdefault(c, f'watched next to {seeds} of its videos')
    if me.get('g'):
        same = [k for k, c in CHANNELS.items() if k != cid and c.get('g') == me['g'] and c.get('s') == me.get('s') and c.get('verdict') == 'passed']
        same.sort(key=lambda k: -(CHANNELS[k].get('score') or 0))
        for k in same[:12]:
            score[k] = score.get(k, 0) + 1.5; name.setdefault(k, CHANNELS[k].get('name')); why.setdefault(k, 'same sub-genre in genretube')
    # genre coherence: someone else's genre counts a third (unless the channel itself features it)
    if me.get('g'):
        for k in list(score):
            o = CHANNELS.get(k) or verdict_of(k) or {}
            if o.get('g') and o['g'] != me['g'] and why.get(k) != 'featured by the channel':
                score[k] *= .35
            elif o.get('g') == me['g'] and why.get(k) != 'same sub-genre in genretube':
                score[k] *= 1.3
    ids = [k for k in sorted(score, key=lambda k: -score[k]) if k != cid][:36]
    checks = autocheck(ids)
    out = []
    for k in ids:
        v = checks.get(k)
        if isinstance(v, dict) and v.get('verdict') == 'rejected':
            continue
        out.append({'id': k, 'name': name.get(k), 'why': why.get(k), 'score': round(score[k], 1),
                    'check': v if isinstance(v, dict) else None, 'pending': v == 'pending', 'in_catalog': k in CHANNELS})
    meta = yt.channels_meta([o['id'] for o in out if o['id'] not in CHANNELS][:30])
    for o in out:
        m = meta.get(o['id']) or {}
        o.update({'av': m.get('av'), 'subs': m.get('subs'), 'handle': m.get('handle'), 'verified': m.get('verified'), 'name': m.get('name') or o['name']})
    return {'channels': out[:30], 'seeds': sim['seeds']}


# judged genres are kept on disk: judging all ~1,000 checked channels takes ~15 s of CPU, which must never happen
# while someone waits (it slowed every request, even plain files). New ones are judged in the background, a few at a time.
HG_FILE = HERE / 'cache' / 'home_genre.json'
try:
    _HG = {k: (tuple(v) if v else None) for k, v in json.loads(HG_FILE.read_text('utf-8')).items()}
except Exception:
    _HG = {}
_hg_busy = [False]


def _hg_key(o):
    return f"{o.get('id')}|{len(o.get('videos') or [])}"


def _hg_fill():
    """Judge every checked channel not judged yet, slowly, then save."""
    try:
        while True:
            with _lock:
                todo = [c['out'] for c in _checks.values() if c.get('out') and _hg_key(c['out']) not in _HG]
            if not todo:
                break
            for o in todo[:20]:
                bg_wait()
                home_genre(o, compute=True)
                time.sleep(.02)   # let request threads run between judgements
        HG_FILE.write_text(json.dumps({k: list(v) if v else None for k, v in _HG.items()}), 'utf-8')
    finally:
        _hg_busy[0] = False


def hg_kick():
    with _lock:
        if _hg_busy[0]:
            return
        _hg_busy[0] = True
    threading.Thread(target=_hg_fill, daemon=True).start()


def home_genre(o, compute=False):
    """(genre, sub-genre) for a live-checked channel on Home's shelves, or None. Two independent judges must agree:
    the words in its titles (build.py) and its likeness to the hand-checked catalog channels (genre_model.py).
    A YouTube category ("Entertainment", "News") is no evidence. Essays is too broad to judge automatically, so it only
    holds catalog channels; documentaries need a very close match, so news channels stay out."""
    key = _hg_key(o)
    if key in _HG:
        return _HG[key]
    if not compute:   # not judged yet: left off Home until the background judge gets to it
        hg_kick()
        return None
    res = None
    if (o.get('placed_by') or '').startswith('placed by words'):
        g, s, _ = genre_model.model().place([v.get('t') for v in o.get('videos', [])], o.get('desc'))
        if g and g == o.get('g') and g != 'essays':
            strict = g == 'docs'
            g2, s2, why = genre_model.model().place([v.get('t') for v in o.get('videos', [])], o.get('desc'),
                                                    min_sim=.15 if strict else .12, min_share=.75 if strict else .7)
            if g2 == g:
                res = (g, s2)
    _HG[key] = res
    return res


# ---------- live Home: fresh videos for a genre or sub-genre, from all of YouTube ----------
_AGO = re.compile(r'(\d+)\s+(second|minute|hour|day|week|month|year)', re.I)
_AGO_S = {'second': 1, 'minute': 60, 'hour': 3600, 'day': 86400, 'week': 7 * 86400, 'month': 30 * 86400, 'year': 365 * 86400}


def ago_iso(ago):
    m = _AGO.search(ago or '')
    if not m:
        return None
    t = time.time() - int(m.group(1)) * _AGO_S[m.group(2).lower()]
    return time.strftime('%Y-%m-%dT%H:%M:%S+00:00', time.gmtime(t))


_feed = {}
_fgs = [0.0]   # last search or play request: background YouTube work waits for it


def genre_feed(g, s):
    """Long videos for one sub-genre, searched on YouTube with the sub-genre's own name and words, newest and best.
    Each one is judged before Home sees it:
      - its title must be about this genre (the same words that place catalog videos);
      - its channel must have passed the slop check with this genre (catalog, or a live check both judges agree on);
      - a rejected channel is dropped; a channel nobody checked yet is queued for the check and, while it waits,
        its video comes back marked 'checking' (Home only uses those when a genre would otherwise be thin)."""
    if g not in build.GENRES or s not in build.GENRES[g][2]:
        return {'videos': [], 'error': 'unknown genre'}
    key = (g, s)
    with _lock:
        hit = _feed.get(key)
    if hit and time.time() - hit[0] < 3600:
        vids = hit[1]
    else:
        name, words = build.GENRES[g][2][s][0], build.GENRES[g][2][s][1].replace('_', ' ').split()
        qs = [(name, '', 'month'), (name + ' ' + ' '.join(words[:2]), '', 'year'), (' '.join(words[2:5]) or name, '', 'month')]
        found = []
        for q in qs:   # one at a time, and never while the person is searching or starting a video
            t0 = time.time()
            while time.time() - _fgs[0] < 4 and time.time() - t0 < 60:
                time.sleep(.3)
            found.append((yt.search_page(*q) or {}).get('videos') or [])
        seen, vids = set(), []
        for lst in found:
            for v in lst:
                if not v.get('id') or v['id'] in seen or (v.get('dur') or 0) < build.LONG or not v.get('cid'):
                    continue
                seen.add(v['id'])
                if g not in {k[0] for k in build.score_text(v.get('t') or '')}:
                    continue   # not about this genre, whatever the search returned
                vids.append(v)
        with _lock:
            _feed[key] = (time.time(), vids)
    out, unknown = [], []
    for v in vids:
        cid = v['cid']
        if cid in CHANNELS:
            c = CHANNELS[cid]
            chk = verdict_of(cid)
            if not chk or chk['verdict'] != 'passed' or c.get('g') != g:
                continue
            state = 'ok'
        else:
            with _lock:
                c = _checks.get(cid)
            if not c:
                unknown.append(cid)
                state = 'checking'
            else:
                o = c['out']
                if (verdict_of(cid) or {}).get('verdict') != 'passed':
                    continue
                hg = home_genre(o)
                if not hg or hg[0] != g:
                    continue
                state = 'ok'
        if build.quick_flag(v.get('t'), v.get('ch')):
            continue
        out.append({'id': v['id'], 't': v['t'], 'ch': v['ch'], 'cid': cid, 'dur': v['dur'], 'views': v.get('views'),
                    'pub': ago_iso(v.get('ago')), 'g': g, 's': build.place_video(v['t'], g, s), 'state': state, 'av': v.get('av')})
    if unknown:
        autocheck(list(dict.fromkeys(unknown))[:20])
    return {'videos': out}


def discovered():
    """Every channel that passed a live check and is not in the catalog yet: the directory grows with use."""
    with _lock:
        items = [v for k, v in _checks.items() if k not in CHANNELS and v.get('verdict') == 'passed']
    out = []
    for c in items:
        o = c['out']
        # only channels whose genre is clear go on Home's genre shelves; the rest stay searchable and playable
        gs = home_genre(o)
        if not gs:
            continue
        out.append({'id': o['id'], 'name': o['name'], 'g': gs[0], 's': gs[1], 'score': o.get('score'), 'at': c['at'],
                    'videos': [v for v in o.get('videos', []) if (v.get('dur') or 0) >= build.LONG][:30]})
    return out


# ---------- transcripts: kept on disk, searchable ----------
TR_DIR = HERE / 'cache' / 'transcripts'


def keep_transcript(vid, key, cs):
    """Save one transcript per video (original or English track), so it can be searched later."""
    try:
        if not cs:
            return
        TR_DIR.mkdir(parents=True, exist_ok=True)
        p = TR_DIR / f'{vid}.json'
        if p.exists():
            old = json.loads(p.read_text('utf-8'))
            if not old.get('key', '').startswith('a-') or key.startswith('a-'):
                return   # keep a human-made track over an automatic one
        p.write_text(json.dumps({'key': key, 'cues': cs}, ensure_ascii=False), 'utf-8')
    except Exception as e:
        sys.stderr.write(f'transcript {vid}: {e}\n')


def pick_track(vid):
    caps = play(vid).get('captions') or []
    pref = [c for c in caps if not c['auto'] and c['lang'].startswith('en')] or [c for c in caps if c['auto'] and c['lang'].startswith('en')] or caps
    return pref[0]['key'] if pref else None


def transcript(vid):
    p = TR_DIR / f'{vid}.json'
    if p.exists():
        return json.loads(p.read_text('utf-8'))
    key = pick_track(vid)
    if not key:
        return {'key': None, 'cues': []}
    cs = cues(vid, key)
    keep_transcript(vid, key, cs)
    return {'key': key, 'cues': cs}


def tsearch(q, ids):
    words = [w for w in re.findall(r"[\w']+", q.lower()) if len(w) > 1]
    if not words:
        return {'hits': [], 'have': 0}
    phrase = ' '.join(words)
    hits, have = [], 0
    for vid in ids:
        p = TR_DIR / f'{vid}.json'
        if not p.exists():
            continue
        have += 1
        try:
            cs = json.loads(p.read_text('utf-8'))['cues']
        except Exception:
            continue
        found = []
        for i, c in enumerate(cs):
            window = ' '.join(x[2] for x in cs[i:i + 3]).lower()
            if phrase in window or all(w in window for w in words):
                if found and c[0] - found[-1]['t'] < 20:
                    continue
                found.append({'t': c[0], 'text': ' '.join(x[2] for x in cs[max(0, i - 1):i + 3])})
        if found:
            hits.append({'id': vid, 'n': len(found), 'at': found[:6]})
    hits.sort(key=lambda h: -h['n'])
    return {'hits': hits[:40], 'have': have}


_tq, _tq_set = [], set()


def tprefetch(ids):
    """Queue transcripts for videos you watched or saved (one every few seconds, after any video lookups)."""
    added = 0
    with _lock:
        for vid in ids:
            if not (TR_DIR / f'{vid}.json').exists() and vid not in _tq_set and len(_tq) < 300:
                _tq.append(vid); _tq_set.add(vid); added += 1
    return {'queued': added, 'waiting': len(_tq), 'have': len(list(TR_DIR.glob('*.json'))) if TR_DIR.exists() else 0}


def _tq_worker():
    while True:
        time.sleep(4)
        bg_wait()
        with _lock:
            if _inflight or not _tq:
                continue
            vid = _tq.pop(0)
        try:
            transcript(vid)
        except Exception as e:
            bg_failed(e)
            sys.stderr.write(f'transcript queue {vid}: {clean_err(e)}\n')
        finally:
            with _lock:
                _tq_set.discard(vid)


# checks survive restarts (a channel is re-checked after a week)
CHECKS_FILE = HERE / 'cache' / 'checks.json'


def save_checks():
    with _lock:
        data = {k: v for k, v in _checks.items() if time.time() - v['at'] < 7 * 86400}
    try:
        CHECKS_FILE.parent.mkdir(exist_ok=True)
        tmp = CHECKS_FILE.with_suffix('.tmp')
        tmp.write_text(json.dumps(data, ensure_ascii=False), 'utf-8')
        tmp.replace(CHECKS_FILE)
    except Exception as e:
        sys.stderr.write(f'save checks: {e}\n')


def load_checks():
    try:
        d = json.loads(CHECKS_FILE.read_text('utf-8'))
        _checks.update({k: v for k, v in d.items() if time.time() - v['at'] < 7 * 86400})
    except Exception:
        pass


# ---------- automatic checks: every unchecked channel the app shows gets checked in the background ----------
_aq, _aq_state = [], {}          # queue of channel ids; id -> 'pending' | 'error'
_aq_cv = threading.Condition()


def autocheck(ids):
    out = {}
    with _aq_cv:
        for cid in ids:
            v = verdict_of(cid)
            if v:
                out[cid] = v
                continue
            st = _aq_state.get(cid)
            if st and st[0] == 'error' and time.time() - st[1] > 1800:
                st = None
            if not st and len(_aq) < 400:
                _aq.append(cid); _aq_state[cid] = ('pending', time.time()); _aq_cv.notify()
            out[cid] = (_aq_state.get(cid) or ('pending',))[0]
    return out


def _aq_worker():
    while True:
        with _aq_cv:
            while not _aq:
                _aq_cv.wait()
        # a video someone is waiting to watch goes first: hold background checks while streams are looked up
        for _ in range(60):
            with _lock:
                busy = bool(_inflight)
            if not busy:
                break
            time.sleep(.5)
        bg_wait()
        with _aq_cv:
            if not _aq:
                continue
            cid = _aq.pop(0)
        try:
            check(cid)
            with _aq_cv:
                _aq_state.pop(cid, None)
        except Exception as e:
            bg_failed(e)
            sys.stderr.write(f'autocheck {cid}: {clean_err(e)}\n')
            with _aq_cv:
                _aq_state[cid] = ('error', time.time())
        time.sleep(1.5)   # stay well under YouTube's rate limits


# ---------- downloads ----------
def download(vid, h):
    p = play(vid)
    q = [x for x in p['qualities'] if x['h'] <= h] or p['qualities'][-1:]
    # by height, not by the player's format ids: the download client is not always offered the same ids
    fmt = 'ba/b' if h == 0 else f'bv*[height<={h}]+ba/b[height<={h}]/bv*+ba/b'
    st = _downloads[vid] = {'id': vid, 'title': p['title'], 'h': q[0]['h'] if q else None, 'pct': 0, 'state': 'downloading', 'file': None}
    def hook(d):
        if d['status'] == 'downloading':
            tot = d.get('total_bytes') or d.get('total_bytes_estimate') or 0
            st['pct'] = round(100 * d.get('downloaded_bytes', 0) / tot) if tot else st['pct']
        elif d['status'] == 'finished':
            st['file'] = d.get('filename')
    def run():
        DL_DIR.mkdir(parents=True, exist_ok=True)
        try:
            o = {**BASE_OPTS, 'skip_download': False, 'format': fmt, 'merge_output_format': 'mp4',
                 'outtmpl': str(DL_DIR / '%(title).120B [%(id)s].%(ext)s'), 'progress_hooks': [hook]}
            with yt_dlp.YoutubeDL(o) as y:
                y.download([f'https://www.youtube.com/watch?v={vid}'])
            done = sorted(DL_DIR.glob(f'*[[]{vid}[]].*'), key=lambda f: f.stat().st_mtime)   # the merged file, not a part's name
            done = [f for f in done if not re.search(r'\.f\d+(-\d+)?\.', f.name) and f.suffix not in ('.part', '.ytdl')]
            if done:
                st['file'] = str(done[-1])
            st['state'], st['pct'] = 'done', 100
        except Exception as e:
            st['state'], st['error'] = 'failed', str(e)[-200:]
    threading.Thread(target=run, daemon=True).start()
    return st


# ---------- http ----------
def clean_err(e):
    msg = str(e).split('ERROR:')[-1].strip()
    return re.sub(r'\s*Use --cookies.*', '', msg, flags=re.S)[:300]


class H(SimpleHTTPRequestHandler):
    def __init__(self, *a, **k):
        super().__init__(*a, directory=str(HERE), **k)

    def log_message(self, fmt, *args):
        if args and '/api/' in str(args[0]):
            sys.stderr.write('%s\n' % (fmt % args))

    def end_headers(self):
        if '/api/' not in self.path:
            self.send_header('Cache-Control', 'no-cache')
        super().end_headers()

    def send_body(self, code, body, ctype):
        self.send_response(code)
        self.send_header('Content-Type', ctype)
        self.send_header('Access-Control-Allow-Origin', '*')
        self.send_header('Content-Length', str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def send_json(self, code, obj):
        self.send_body(code, json.dumps(obj, ensure_ascii=False).encode('utf-8'), 'application/json; charset=utf-8')

    def hls(self, url):
        """An HLS playlist from YouTube with every segment pointed through /api/media (no CORS on googlevideo)."""
        host = urlparse(url).hostname or ''
        if not host.endswith('.googlevideo.com'):
            return self.send_json(400, {'error': 'only YouTube playlists'})
        with urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': build.UA}), timeout=15) as f:
            body = f.read().decode('utf-8', 'replace')
        from urllib.parse import urljoin
        wrap = lambda u: '/api/media?u=' + quote(urljoin(url, u), safe='')
        lines = []
        for ln in body.splitlines():
            if ln and not ln.startswith('#'):
                ln = wrap(ln.strip())
            elif 'URI="' in ln:
                ln = re.sub(r'URI="([^"]+)"', lambda m: f'URI="{wrap(m.group(1))}"', ln)
            lines.append(ln)
        return self.send_body(200, chr(10).join(lines).encode(), 'application/vnd.apple.mpegurl')

    def proxy(self, url):
        """Stream a YouTube media file through this server.
        YouTube throttles an open-ended download (bytes=0-) to about 200 KB/s, which is what a <video> element
        asks for; bounded pieces come at full speed. So the browser gets one continuous answer, built here from
        bounded requests: a small first piece for a fast start, then bigger ones. It also gives Web Audio the
        same-origin sound it needs (googlevideo.com sends no CORS headers)."""
        host = urlparse(url).hostname or ''
        if not host.endswith('.googlevideo.com'):
            return self.send_json(400, {'error': 'only YouTube media can be proxied'})
        m = re.match(r'bytes=(\d+)-(\d*)', self.headers.get('Range') or '')
        start = int(m.group(1)) if m else 0
        end = int(m.group(2)) if m and m.group(2) else None
        piece = lambda a, b: urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': build.UA, 'Range': f'bytes={a}-{b}'}), timeout=20)
        first = 512 * 1024
        t0 = time.time()
        try:
            up = piece(start, start + first - 1 if end is None else min(end, start + first - 1))
        except urllib.error.HTTPError as e:
            return self.send_json(e.code, {'error': f'YouTube said {e.code}'})
        except Exception as e:
            return self.send_json(502, {'error': clean_err(e)})
        if os.environ.get('GT_MEDIA_LOG'):
            itag = (re.search(r'itag=(\d+)', url) or [0, '?'])[1]
            sys.stderr.write(f'media itag {itag} range {start}-{end if end is not None else ""} first piece {time.time() - t0:.2f}s'+chr(10))
        cr = up.headers.get('Content-Range') or ''
        total = int(cr.rsplit('/', 1)[-1]) if '/' in cr and cr.rsplit('/', 1)[-1].isdigit() else None
        last = (total - 1 if end is None else min(end, total - 1)) if total else None
        self.send_response(206 if m else 200)
        self.send_header('Content-Type', up.headers.get('Content-Type') or 'application/octet-stream')
        self.send_header('Accept-Ranges', 'bytes')
        if total:
            if m:
                self.send_header('Content-Range', f'bytes {start}-{last}/{total}')
            self.send_header('Content-Length', str(last - start + 1))
        self.send_header('Access-Control-Allow-Origin', '*')
        self.send_header('Cache-Control', 'private, max-age=3600')
        self.end_headers()
        pos, size = start, 2 * 1024 * 1024
        try:
            while True:
                while True:
                    b = up.read(65536)
                    if not b:
                        break
                    self.wfile.write(b)
                    pos += len(b)
                up.close()
                if not total or pos > last:
                    break
                up = piece(pos, min(last, pos + size - 1))
                size = min(size * 2, 8 * 1024 * 1024)
        except (BrokenPipeError, ConnectionResetError, ConnectionAbortedError):
            pass   # the player seeked or closed: it asks again from the new place
        except Exception:
            pass
        finally:
            try:
                up.close()
            except Exception:
                pass

    def do_POST(self):
        # only the label page saves, and only from this laptop (the server may also listen on the LAN)
        if urlparse(self.path).path != '/slop-labels/save' or self.client_address[0] not in ('127.0.0.1', '::1'):
            return self.send_json(404, {'error': 'not found'})
        try:
            n = int(self.headers.get('Content-Length') or 0)
            yours = json.loads(self.rfile.read(min(n, 2_000_000)).decode('utf-8'))
            f = CAT / 'labels' / 'labels.json'
            rows = json.loads(f.read_text(encoding='utf-8'))
            for r in rows:
                v = yours.get(r['id'], r.get('yours', ''))
                r['yours'] = v if v in ('S', 'G', 'U', '') else r.get('yours', '')
            tmp = f.with_suffix('.tmp')
            tmp.write_text(json.dumps(rows, ensure_ascii=False, indent=0), encoding='utf-8')
            tmp.replace(f)
            return self.send_json(200, {'ok': True, 'reviewed': sum(1 for r in rows if r['yours'])})
        except Exception as e:
            return self.send_json(400, {'error': str(e)[:200]})

    def do_GET(self):
        _r0 = time.time()
        try:
            return self._get()
        finally:
            _dt = time.time() - _r0
            if _dt > .4:
                sys.stderr.write(f'SLOW {_dt*1000:.0f} ms {self.path[:90]}\n')

    def _get(self):
        u = urlparse(self.path)
        qs = {k: v[0] for k, v in parse_qs(u.query).items()}
        path = u.path
        if path.startswith(('/api/vsearch', '/api/csearch', '/api/search', '/api/suggest', '/api/channel', '/api/play', '/api/comments')) or not path.startswith('/api/'):
            _fg_at[0] = time.time()
        if path.startswith(('/api/vsearch', '/api/csearch', '/api/search', '/api/suggest', '/api/play')):
            _fgs[0] = time.time()
        try:
            if path in ('/creator-log', '/creator-log/') or re.match(r'^/creator-log/thumbs/[\w-]+\.jpg$', path):
                # the daily creator job's decision log (catalog/grow.py) and its thumbnails
                f = CAT / 'grow' / ('log.html' if path.rstrip('/') == '/creator-log' else 'thumbs/' + path.rsplit('/', 1)[1])
                if not f.exists():
                    return self.send_body(404, b'No creator log yet: the daily job has not run.', 'text/plain; charset=utf-8')
                body = f.read_bytes()
                if f.suffix == '.html':
                    body = body.replace(b"src='thumbs/", b"src='/creator-log/thumbs/")
                return self.send_body(200, body, 'text/html; charset=utf-8' if f.suffix == '.html' else 'image/jpeg')
            if path in ('/slop-labels', '/slop-labels/', '/slop-labels/labels.json'):
                # the hand-labelled slop list (catalog/labels): a skim page for the laptop only, never in the APK
                f = CAT / 'labels' / ('labels.json' if path.endswith('.json') else 'index.html')
                if not f.exists():
                    return self.send_body(404, b'No labels yet: run catalog/labels/prelabel.py', 'text/plain; charset=utf-8')
                return self.send_body(200, f.read_bytes(), 'application/json; charset=utf-8' if f.suffix == '.json' else 'text/html; charset=utf-8')
            if path == '/api/health':
                return self.send_json(200, {'ok': True, 'yt_dlp': yt_dlp.version.__version__, 'channels': len(CHANNELS)})
            m = re.match(r'^/api/(play|comments|download)/([\w-]{11})$', path)
            if m:
                kind, vid = m.groups()
                if kind == 'play':
                    return self.send_json(200, play(vid, bool(qs.get('fresh'))))
                if kind == 'comments':
                    try:
                        return self.send_json(200, yt.comments(vid, qs.get('c')))
                    except Exception as e:
                        sys.stderr.write(f'innertube comments failed: {e}')
                        return self.send_json(200, comments(vid))
                return self.send_json(200, download(vid, int(qs.get('h', 1080))))
            m = re.match(r'^/api/cues/([\w-]{11})/([\w.-]+)$', path)
            if m:
                out = cues(*m.groups())
                keep_transcript(m.group(1), m.group(2), out)
                return self.send_json(200, out)
            m = re.match(r'^/api/transcript/([\w-]{11})$', path)
            if m:
                return self.send_json(200, transcript(m.group(1)))
            if path == '/api/tsearch':
                ids = [x for x in qs.get('ids', '').split(',') if ID.match(x)][:600]
                return self.send_json(200, tsearch(qs.get('q', ''), ids))
            if path == '/api/tprefetch':
                ids = [x for x in qs.get('ids', '').split(',') if ID.match(x)][:200]
                return self.send_json(200, tprefetch(ids))
            if path == '/api/hls':
                return self.hls(qs.get('u', ''))
            m = re.match(r'^/api/vmeta/([\w-]{11})$', path)
            if m:
                return self.send_json(200, vmeta(m.group(1)))
            if path == '/api/media':
                return self.proxy(qs.get('u', ''))
            m = re.match(r'^/api/subs/([\w-]{11})/([\w.-]+)$', path)
            if m:
                return self.send_body(200, subs(*m.groups()), 'text/vtt; charset=utf-8')
            if path == '/api/downloads':
                return self.send_json(200, list(_downloads.values()))
            if path == '/api/search':
                if not qs.get('q', '').strip():
                    return self.send_json(400, {'error': 'empty search'})
                return self.send_json(200, search(qs['q']))
            m = re.match(r'^/api/channel/(UC[\w-]{22})$', path)
            if m:
                cid = m.group(1)
                if qs.get('q'):
                    return self.send_json(200, yt.channel_search(cid, qs['q']))
                if qs.get('c'):
                    return self.send_json(200, yt.channel_more(cid, qs['c']))
                out = dict(yt.channel(cid))
                out['check'] = verdict_of(cid)
                return self.send_json(200, out)
            if path == '/api/chmeta':
                ids = [i for i in qs.get('ids', '').split(',') if re.match(r'^UC[\w-]{22}$', i)]
                return self.send_json(200, yt.channels_meta(ids))
            if path == '/api/csearch':
                out = []
                with yt.foreground():
                    found = yt.channel_results(qs.get('q', ''))
                for c in found:
                    flag = build.quick_flag('', c['name']) or ('AI channel name' if AI_HANDLE.search((c.get('handle') or '') + ' ' + c['name']) else None)
                    out.append({**c, 'check': verdict_of(c['id']), 'flag': flag})
                return self.send_json(200, out)
            if path == '/api/suggest':
                return self.send_json(200, yt.suggest(qs.get('q', '')) if qs.get('q', '').strip() else [])
            if path == '/api/feed':
                ids = [i for i in qs.get('ids', '').split(',') if re.match(r'^UC[\w-]{22}$', i)]
                return self.send_json(200, yt.feed_safe(ids))
            if path == '/api/playlist':
                return self.send_json(200, yt.playlist(qs.get('u', '')))
            if path == '/api/vsearch':
                if not qs.get('q', '').strip():
                    return self.send_json(400, {'error': 'empty search'})
                _t0 = time.time()
                with yt.foreground():
                    out = yt.search_page(qs['q'], qs.get('sort', ''), qs.get('date', ''), qs.get('len', ''), qs.get('c'))
                _t1 = time.time()
                vs = []
                for v in out['videos']:
                    chk = verdict_of(v.get('cid'))
                    flag = build.quick_flag(v['t'], v.get('ch')) or ('AI channel name' if AI_HANDLE.search((v.get('handle') or '') + ' ' + (v.get('ch') or '')) else None)
                    g_, s_ = (chk['g'], build.place_video(v['t'], chk['g'], chk['s'])) if chk else guess_place(v['t'])
                    vs.append({**v, 'check': chk, 'flag': flag, 'bait': round(build.title_bait(v['t']), 2), 'g': g_, 's': s_})
                sys.stderr.write(f'vsearch timing: youtube {(_t1-_t0)*1000:.0f} ms, ours {(time.time()-_t1)*1000:.0f} ms\n')
                return self.send_json(200, {'videos': vs, 'next': out['next']})
            m = re.match(r'^/api/similar/(UC[\w-]{22})$', path)
            if m:
                t0 = time.time()
                while time.time() - _fgs[0] < 4 and time.time() - t0 < 30:   # background work: the person's search goes first
                    time.sleep(.3)
                return self.send_json(200, similar_channels(m.group(1)))
            m = re.match(r'^/api/related/([\w-]{11})$', path)
            if m:
                out = []
                items = [r for r in yt.related(m.group(1)) if (r.get('dur') or 0) >= build.LONG]
                checks = autocheck(list(dict.fromkeys(r['cid'] for r in items if r.get('cid'))))
                for r in items:
                    chk = checks.get(r.get('cid')) if isinstance(checks.get(r.get('cid')), dict) else None
                    flag = build.quick_flag(r['t'], r.get('ch'))
                    g_, s_ = (chk['g'], build.place_video(r['t'], chk['g'], chk['s'])) if chk else guess_place(r['t'])
                    out.append({**r, 'check': chk, 'flag': flag, 'g': g_, 's': s_})
                return self.send_json(200, out)
            m = re.match(r'^/api/topics/([\w-]{11})$', path)
            if m:
                return self.send_json(200, topics.get(m.group(1), play, transcript))
            if path == '/api/sparql':
                return self.send_json(*sparql(qs.get('q', '')))
            if path == '/api/wiki/search':
                return self.send_json(200, wiki.search(qs.get('q', ''), qs.get('lang', 'en')))
            if path == '/api/wiki/page':
                return self.send_json(200, wiki.article(qs.get('t', ''), qs.get('lang', 'en')))
            if path == '/api/wiki/summary':
                return self.send_json(200, wiki.summary(qs.get('t', ''), qs.get('lang', 'en')))
            if path == '/api/genrefeed':
                return self.send_json(200, genre_feed(qs.get('g', ''), qs.get('s', '')))
            if path == '/api/discovered':
                return self.send_json(200, discovered())
            if path == '/api/autocheck':
                ids = [x for x in qs.get('ids', '').split(',') if re.match(r'^UC[\w-]{22}$', x)][:60]
                return self.send_json(200, autocheck(ids))
            if path == '/api/ailabel':
                ids = [x for x in qs.get('ids', '').split(',') if ID.match(x)][:40]
                return self.send_json(200, dict(zip(ids, POOL.map(build.fetch_ailabel, ids))))
            if path == '/api/check':
                return self.send_json(200, check(qs.get('c', ''), fresh=qs.get('fresh') == '1'))
        except Exception as e:
            sys.stderr.write(f'{path}: {clean_err(e)}\n')
            return self.send_json(502, {'error': clean_err(e)})
        if path.startswith('/api/'):
            return self.send_json(404, {'error': 'unknown endpoint'})
        if path == '/':
            self.path = '/index.html'
        return super().do_GET()


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--port', type=int, default=8765)
    ap.add_argument('--lan', action='store_true', help='listen on the local network too')
    a = ap.parse_args()
    load_catalog()
    load_checks()
    load_play()
    for _ in range(2):
        threading.Thread(target=_aq_worker, daemon=True).start()
    threading.Thread(target=_tq_worker, daemon=True).start()
    # YouTube's first answer after a start is slow (~3 s): pay it now, not on the first real search; build the genre judge too
    threading.Thread(target=lambda: (yt.search_page('documentary'), time.sleep(20), hg_kick()), daemon=True).start()
    ThreadingHTTPServer.request_queue_size = 256   # a browser opens ~6 connections at once; the default backlog of 5 drops scripts
    ThreadingHTTPServer.daemon_threads = True
    srv = ThreadingHTTPServer(('0.0.0.0' if a.lan else '127.0.0.1', a.port), H)
    # "localhost" resolves to ::1 first on Windows: without an IPv6 listener every request waits ~0.2 s for the fallback
    class H6(ThreadingHTTPServer):
        address_family = socket.AF_INET6
    for port in (a.port, a.port + 1):
        try:
            s6 = H6(('::' if a.lan else '::1', port), H)
            threading.Thread(target=s6.serve_forever, daemon=True).start()
        except OSError as e:
            print('no IPv6 listener on', port, e, flush=True)
    # media on its own port: a browser opens at most 6 connections per address, and slow API calls
    # (slop checks, the background lookup) must never make the video wait for a free one
    msrv = ThreadingHTTPServer(('0.0.0.0' if a.lan else '127.0.0.1', a.port + 1), H)
    threading.Thread(target=msrv.serve_forever, daemon=True).start()
    print(f'genretube on http://localhost:{a.port}  (yt-dlp {yt_dlp.version.__version__}, {len(CHANNELS)} catalog channels)', flush=True)
    try:
        srv.serve_forever()
    except KeyboardInterrupt:
        pass


if __name__ == '__main__':
    main()
