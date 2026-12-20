"""YouTube's own web API (InnerTube), no key: comments with replies, channel pages, suggestions,
RSS feeds of followed creators, playlist import. Every function returns plain JSON for the page."""
import base64, gzip, http.client, json, re, threading, time, urllib.error, urllib.parse, urllib.request
import xml.etree.ElementTree as ET
from concurrent.futures import ThreadPoolExecutor

UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36'
POOL = ThreadPoolExecutor(16)
_lock = threading.Lock()
_cache = {}


_inflight_c = {}


def cached(key, ttl, fn):
    """Cached for ttl seconds; the same request already running is joined, never started twice
    (the search page and the typing prefetch often ask for the same search at the same moment)."""
    with _lock:
        hit = _cache.get(key)
        if hit and time.time() - hit[0] < ttl:
            return hit[1]
        ev = _inflight_c.get(key)
        mine = ev is None
        if mine:
            ev = _inflight_c[key] = threading.Event()
    if not mine:
        ev.wait(20)
        with _lock:
            hit = _cache.get(key)
        if hit:
            return hit[1]
        return fn()
    try:
        out = fn()
        with _lock:
            _cache[key] = (time.time(), out)
        return out
    finally:
        with _lock:
            _inflight_c.pop(key, None)
        ev.set()


_idle = []   # kept-open connections to www.youtube.com, shared by all request threads
_fg_n = [0]              # searches in flight that a person is waiting for
_tl = threading.local()    # .fg = True on a thread serving such a search


class foreground:
    """with yt.foreground(): ...  marks this thread's YouTube calls as the ones a person is waiting for."""
    def __enter__(self):
        _tl.fg = True
        with _lock:
            _fg_n[0] += 1

    def __exit__(self, *a):
        _tl.fg = False
        with _lock:
            _fg_n[0] -= 1


def _yield_to_fg():
    if getattr(_tl, 'fg', False):
        return
    t0 = time.time()
    while _fg_n[0] > 0 and time.time() - t0 < 8:
        time.sleep(.05)


def it(ep, body, timeout=12):
    """YouTube's web API over kept-open connections: no new TLS handshake for every request
    (about a third of a second each from here)."""
    body = {'context': {'client': {'clientName': 'WEB', 'clientVersion': '2.20251201.01.00', 'hl': 'en', 'gl': 'US'}}, **body}
    _yield_to_fg()
    data = json.dumps(body).encode()
    hdr = {'Content-Type': 'application/json', 'User-Agent': UA, 'Connection': 'keep-alive', 'Accept-Encoding': 'gzip'}
    for attempt in (0, 1):
        with _lock:
            c = _idle.pop() if _idle else None
        if c is None:
            c = http.client.HTTPSConnection('www.youtube.com', timeout=timeout)
        try:
            c.request('POST', f'/youtubei/v1/{ep}?prettyPrint=false', data, hdr)
            r = c.getresponse()
            raw = r.read()
            with _lock:
                if len(_idle) < 8:
                    _idle.append(c)
            if r.status >= 400:
                raise urllib.error.HTTPError(f'https://www.youtube.com/youtubei/v1/{ep}', r.status, r.reason, r.headers, None)
            if (r.getheader('Content-Encoding') or '').lower() == 'gzip':   # a tenth of the bytes: ~0.2 s less per search
                raw = gzip.decompress(raw)
            return json.loads(raw)
        except (http.client.HTTPException, OSError) as e:
            try:
                c.close()
            except Exception:
                pass
            with _lock:
                if c in _idle:
                    _idle.remove(c)
            if attempt or isinstance(e, urllib.error.HTTPError):
                raise


def walk(o, key, out=None):
    out = [] if out is None else out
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


def g(o, *path):
    for p in path:
        if o is None:
            return None
        o = o[p] if isinstance(p, int) and isinstance(o, list) and len(o) > p else o.get(p) if isinstance(o, dict) else None
    return o


def txt(x):
    if not x:
        return ''
    if isinstance(x, str):
        return x
    return x.get('content') or x.get('simpleText') or ''.join(r.get('text', '') for r in x.get('runs') or [])


def num(s):
    m = re.search(r'([\d.,]+)\s*([KMB]?)', s or '')
    if not m:
        return None
    return int(float(m.group(1).replace(',', '')) * {'': 1, 'K': 1e3, 'M': 1e6, 'B': 1e9}[m.group(2)])


def hms(s):
    try:
        p = [int(x) for x in (s or '').split(':')]
    except ValueError:
        return None
    return sum(v * 60 ** i for i, v in enumerate(reversed(p))) if p else None


def https(u):
    return ('https:' + u) if u and u.startswith('//') else u


# ---------------- comments ----------------
def _thread_tokens(vid):
    """The first comments page token, plus Top / Newest sort tokens from the header."""
    d = it('next', {'videoId': vid})
    sec = [s for s in walk(d, 'itemSectionRenderer') if s.get('sectionIdentifier') == 'comment-item-section']
    tok = g(walk(sec, 'continuationCommand'), 0, 'token') if sec else None
    return tok


def _parse_comments(d):
    muts = g(d, 'frameworkUpdates', 'entityBatchUpdate', 'mutations') or []
    ents = {}
    for m in muts:
        p = m.get('payload') or {}
        for k, v in p.items():
            ents[m.get('entityKey') or v.get('key')] = (k, v)
    items = []
    for a in d.get('onResponseReceivedEndpoints') or []:
        for k in ('reloadContinuationItemsCommand', 'appendContinuationItemsAction'):
            items += g(a, k, 'continuationItems') or []
    out, nxt, header = [], None, None
    for it_ in items:
        if 'commentsHeaderRenderer' in it_:
            h = it_['commentsHeaderRenderer']
            header = {'count': txt(h.get('countText')).replace(' Comments', '').replace(' Comment', ''), 'sorts': []}
            for s in g(h, 'sortMenu', 'sortFilterSubMenuRenderer', 'subMenuItems') or []:
                header['sorts'].append({'name': s.get('title'), 'token': g(s, 'serviceEndpoint', 'continuationCommand', 'token'), 'on': bool(s.get('selected'))})
            continue
        if 'continuationItemRenderer' in it_:
            c = it_['continuationItemRenderer']
            nxt = g(c, 'continuationEndpoint', 'continuationCommand', 'token') or g(c, 'button', 'buttonRenderer', 'command', 'continuationCommand', 'token')
            continue
        th = it_.get('commentThreadRenderer')
        vm = g(th, 'commentViewModel', 'commentViewModel') if th else it_.get('commentViewModel')
        if not vm:
            continue
        ce = (ents.get(vm.get('commentKey')) or (None, {}))[1]
        st = (ents.get(vm.get('toolbarStateKey')) or (None, {}))[1]
        pr, au, tb = ce.get('properties') or {}, ce.get('author') or {}, ce.get('toolbar') or {}
        rt = None
        if th:
            rt = g(walk(g(th, 'replies') or {}, 'continuationCommand'), 0, 'token')
        out.append({
            'id': pr.get('commentId') or vm.get('commentId'),
            'u': au.get('displayName') or '', 'cid': au.get('channelId'), 'av': au.get('avatarThumbnailUrl'),
            'verified': bool(au.get('isVerified')), 'creator': bool(au.get('isCreator')), 'artist': bool(au.get('isArtist')),
            'x': g(pr, 'content', 'content') or '', 'ago': pr.get('publishedTime') or '',
            'likes': num(tb.get('likeCountNotliked')) or 0, 'likesText': (tb.get('likeCountNotliked') or '').strip(),
            'replies': num(tb.get('replyCount')) or 0,
            'hearted': st.get('heartState') == 'TOOLBAR_HEART_STATE_HEARTED', 'heartBy': tb.get('heartActiveTooltip', '').replace('❤ by ', ''),
            'pinned': vm.get('pinnedText') or '', 'rtok': rt,
        })
    return out, nxt, header


def comments(vid, token=None):
    """One page (20) of comment threads, or of replies when token is a replies token."""
    def run():
        t = token or _thread_tokens(vid)
        if not t:
            return {'list': [], 'next': None, 'off': True}
        lst, nxt, hd = _parse_comments(it('next', {'continuation': t}))
        out = {'list': lst, 'next': nxt}
        if hd:
            out.update(count=hd['count'], sorts=hd['sorts'])
        return out
    return cached(('c', vid, token), 900, run)


# ---------------- channels ----------------
def _lockup(l, ch=None, cid=None):
    md = g(l, 'metadata', 'lockupMetadataViewModel') or {}
    parts = [txt(p.get('text')) for r in g(md, 'metadata', 'contentMetadataViewModel', 'metadataRows') or [] for p in r.get('metadataParts') or []]
    badge = next((txt(b) for b in walk(l.get('contentImage') or {}, 'thumbnailBadgeViewModel') for b in [b.get('text')] if b), '')
    vid = l.get('contentId')
    if not cid:
        be = next((b for b in walk(md, 'browseEndpoint') if str(b.get('browseId', '')).startswith('UC')), None)
        if be:
            cid = be['browseId']
            ch = ch or next((p for p in parts if p and 'view' not in p and 'ago' not in p and not re.match(r'^[\d:]+$', p)), None)
    return {'id': vid, 't': txt(md.get('title')), 'ch': ch, 'cid': cid, 'dur': hms(badge) if ':' in (badge or '') else None,
            'views': next((num(p) for p in parts if 'view' in p.lower()), None), 'ago': next((p for p in parts if 'ago' in p.lower() or 'streamed' in p.lower()), '')}


def _video_renderer(v, ch=None, cid=None):
    own = g(v, 'ownerText', 'runs', 0) or g(v, 'longBylineText', 'runs', 0) or {}
    be = g(own, 'navigationEndpoint', 'browseEndpoint') or {}
    th = g(v, 'channelThumbnailSupportedRenderers', 'channelThumbnailWithLinkRenderer', 'thumbnail', 'thumbnails') or []
    return {'id': v.get('videoId'), 't': txt(v.get('title')), 'ch': own.get('text') or ch, 'cid': be.get('browseId') or cid,
            'handle': (be.get('canonicalBaseUrl') or '').lstrip('/'), 'av': https(th[-1]['url']) if th else None,
            'dur': hms(txt(v.get('lengthText'))), 'views': num(txt(v.get('viewCountText'))), 'ago': txt(v.get('publishedTimeText')),
            'snip': ''.join(txt(s.get('snippetText')) for s in v.get('detailedMetadataSnippets') or [])[:220] or txt(v.get('descriptionSnippet'))[:220]}


def _header(d, cid):
    ph = g(d, 'header', 'pageHeaderRenderer', 'content', 'pageHeaderViewModel')
    out = {'id': cid}
    md = g(d, 'metadata', 'channelMetadataRenderer') or {}
    if ph:
        out['name'] = txt(g(ph, 'title', 'dynamicTextViewModel', 'text'))
        srcs = g(ph, 'image', 'decoratedAvatarViewModel', 'avatar', 'avatarViewModel', 'image', 'sources') or []
        out['av'] = srcs[-1]['url'] if srcs else None
        parts = [txt(p.get('text')) for r in g(ph, 'metadata', 'contentMetadataViewModel', 'metadataRows') or [] for p in r.get('metadataParts') or []]
        out['handle'] = next((p for p in parts if p.startswith('@')), None)
        out['subs'] = next((num(p) for p in parts if 'subscriber' in p), None)
        out['nv'] = next((num(p) for p in parts if re.search(r'\bvideos?\b', p)), None)
        bs = g(ph, 'banner', 'imageBannerViewModel', 'image', 'sources') or []
        out['banner'] = bs[-1]['url'] if bs else None
        out['verified'] = 'Verified' in json.dumps(g(ph, 'title') or {})
        out['links'] = txt(g(ph, 'attribution', 'attributionViewModel', 'text')).strip()
    else:
        c4 = g(d, 'header', 'c4TabbedHeaderRenderer') or {}
        out['name'] = c4.get('title')
        th = g(c4, 'avatar', 'thumbnails') or []
        out['av'] = th[-1]['url'] if th else None
        out['subs'] = num(txt(c4.get('subscriberCountText')))
        bn = g(c4, 'banner', 'thumbnails') or []
        out['banner'] = bn[-1]['url'] if bn else None
    out['name'] = out.get('name') or md.get('title')
    if not out.get('av'):
        th = g(md, 'avatar', 'thumbnails') or []
        out['av'] = th[-1]['url'] if th else None
    out['desc'] = md.get('description') or ''
    out['url'] = md.get('vanityChannelUrl') or ''
    for k in ('av', 'banner'):
        out[k] = https(out.get(k))
    return out


def _grid(d, ch, cid):
    vids = [_lockup(l, ch, cid) for l in walk(d, 'lockupViewModel') if l.get('contentType') == 'LOCKUP_CONTENT_TYPE_VIDEO']
    vids += [_video_renderer(v, ch, cid) for v in walk(d, 'videoRenderer')]
    nxt = None
    for c in walk(d, 'continuationItemRenderer'):
        nxt = nxt or g(c, 'continuationEndpoint', 'continuationCommand', 'token')   # the first one is the grid's; later ones belong to other panels
    return [v for v in vids if v['id']], nxt


def channel(cid):
    """Header (avatar, banner, subscribers, about) + first page of uploads, with Latest/Popular/Oldest tokens."""
    def run():
        d = it('browse', {'browseId': cid, 'params': 'EgZ2aWRlb3PyBgQKAjoA'})
        h = _header(d, cid)
        vids, nxt = _grid(d, h.get('name'), cid)
        sorts = {}
        for c in walk(d, 'chipViewModel'):
            t = g(c, 'tapCommand', 'innertubeCommand', 'continuationCommand', 'token')
            if c.get('text') and t:
                sorts[c['text'].lower()] = t
        return {**h, 'videos': vids, 'next': nxt, 'sorts': sorts}
    return cached(('ch', cid), 1800, run)


def channel_more(cid, token):
    def run():
        d = it('browse', {'continuation': token})
        vids, nxt = _grid(d, None, cid)
        return {'videos': vids, 'next': nxt}
    return cached(('chm', cid, token), 1800, run)


def channel_search(cid, q):
    def run():
        d = it('browse', {'browseId': cid, 'params': 'EgZzZWFyY2jyBgQKAloA', 'query': q})
        vids, _ = _grid(d, None, cid)
        return {'videos': vids}
    return cached(('chs', cid, q.lower()), 1800, run)


# ---------------- search filters ----------------
def _varint(n):
    out = b''
    while True:
        b = n & 0x7f
        n >>= 7
        out += bytes([b | (0x80 if n else 0)])
        if not n:
            return out


def search_params(sort='', date='', length='', kind='video'):
    """YouTube's search filter blob (the sp= value), built from its protobuf fields."""
    sorts = {'': 0, 'date': 2, 'views': 3, 'rating': 1}
    dates = {'': 0, 'hour': 1, 'today': 2, 'week': 3, 'month': 4, 'year': 5}
    lens = {'': 0, 'short': 1, 'long': 2, 'medium': 3}
    kinds = {'video': 1, 'channel': 2, 'playlist': 3}
    f = b''
    if dates.get(date):
        f += b'\x08' + _varint(dates[date])
    f += b'\x10' + _varint(kinds[kind])
    if lens.get(length):
        f += b'\x18' + _varint(lens[length])
    top = (b'\x08' + _varint(sorts[sort]) if sorts.get(sort) else b'') + b'\x12' + _varint(len(f)) + f
    return base64.b64encode(top).decode()


def search_page(q, sort='', date='', length='', token=None):
    """Video results with avatars, views, age and snippet; token pages further."""
    def run():
        d = it('search', {'continuation': token} if token else {'query': q, 'params': search_params(sort, date, length)})
        vs = [_video_renderer(v) for v in walk(d, 'videoRenderer')]
        nxt = g(walk(d, 'continuationCommand'), 0, 'token')
        return {'videos': [v for v in vs if v['id']], 'next': nxt}
    return cached(('s', q.lower(), sort, date, length, token), 1200, run)


def suggest(q):
    def run():
        u = 'https://suggestqueries-clients6.youtube.com/complete/search?client=youtube&ds=yt&hl=en&gl=us&q=' + urllib.parse.quote(q)
        with urllib.request.urlopen(urllib.request.Request(u, headers={'User-Agent': UA}), timeout=6) as f:
            s = f.read().decode('utf-8', 'replace')
        m = re.search(r'\((.*)\)\s*$', s, re.S)
        arr = json.loads(m.group(1)) if m else []
        return [x[0] for x in (arr[1] if len(arr) > 1 else [])][:10]
    return cached(('sg', q.lower()), 3600, run)


# ---------------- follow feed (RSS) ----------------
NS = {'a': 'http://www.w3.org/2005/Atom', 'yt': 'http://www.youtube.com/xml/schemas/2015', 'm': 'http://search.yahoo.com/mrss/'}


def rss(cid):
    def run():
        u = f'https://www.youtube.com/feeds/videos.xml?channel_id={cid}'
        with urllib.request.urlopen(urllib.request.Request(u, headers={'User-Agent': UA}), timeout=10) as f:
            root = ET.fromstring(f.read())
        ch = root.findtext('a:title', '', NS)
        out = []
        for e in root.findall('a:entry', NS):
            link = (e.find('a:link', NS).get('href') if e.find('a:link', NS) is not None else '')
            if '/shorts/' in link:
                continue
            st = e.find('m:group/m:community/m:statistics', NS)
            out.append({'id': e.findtext('yt:videoId', '', NS), 't': e.findtext('a:title', '', NS), 'ch': ch, 'cid': cid,
                        'pub': e.findtext('a:published', '', NS), 'views': int(st.get('views')) if st is not None and st.get('views') else None})
        return out
    return cached(('rss', cid), 900, run)


def feed(cids):
    res = []
    for r in POOL.map(lambda c: (lambda: rss(c))() if True else None, cids[:150]):
        res += r or []
    res.sort(key=lambda v: v['pub'], reverse=True)
    return res


def feed_safe(cids):
    def one(c):
        try:
            return rss(c)
        except Exception:
            return []
    out = []
    for r in POOL.map(one, cids[:150]):
        out += r
    out.sort(key=lambda v: v['pub'], reverse=True)
    return out


# ---------------- playlist import ----------------
def playlist(url):
    m = re.search(r'[?&]list=([\w-]+)', url) or re.match(r'^(PL[\w-]+|UU[\w-]+|OL[\w-]+|FL[\w-]+)$', url.strip())
    if not m:
        raise RuntimeError('That is not a YouTube playlist link')
    pid = m.group(1)
    def run():
        d = it('browse', {'browseId': 'VL' + pid})
        title = txt(g(d, 'header', 'pageHeaderRenderer', 'pageTitle')) or g(d, 'metadata', 'playlistMetadataRenderer', 'title') or 'Imported playlist'
        vids = [_lockup(l) for l in walk(d, 'lockupViewModel') if l.get('contentType') == 'LOCKUP_CONTENT_TYPE_VIDEO']
        for v in walk(d, 'playlistVideoRenderer'):
            own = g(v, 'shortBylineText', 'runs', 0) or {}
            vids.append({'id': v.get('videoId'), 't': txt(v.get('title')), 'ch': own.get('text'), 'cid': g(own, 'navigationEndpoint', 'browseEndpoint', 'browseId'),
                         'dur': int(v.get('lengthSeconds') or 0) or hms(txt(v.get('lengthText')))})
        tok = g(walk(d, 'continuationCommand'), 0, 'token')
        pages = 0
        while tok and pages < 15:
            pages += 1
            c = it('browse', {'continuation': tok})
            vids += [_lockup(l) for l in walk(c, 'lockupViewModel') if l.get('contentType') == 'LOCKUP_CONTENT_TYPE_VIDEO']
            for v in walk(c, 'playlistVideoRenderer'):
                own = g(v, 'shortBylineText', 'runs', 0) or {}
                vids.append({'id': v.get('videoId'), 't': txt(v.get('title')), 'ch': own.get('text'), 'cid': g(own, 'navigationEndpoint', 'browseEndpoint', 'browseId'),
                             'dur': int(v.get('lengthSeconds') or 0)})
            tok = g(walk(c, 'continuationCommand'), 0, 'token')
        return {'title': title, 'id': pid, 'videos': [v for v in vids if v['id']]}
    return cached(('pl', pid), 600, run)


def channels_meta(cids):
    """Avatar + subscribers for channels not in the catalog meta (search results, comments)."""
    def one(c):
        try:
            h = channel(c)
            return c, {k: h.get(k) for k in ('av', 'subs', 'handle', 'name', 'verified')}
        except Exception:
            return c, None
    return {c: m for c, m in POOL.map(one, cids[:40]) if m}


def channel_results(q):
    """Channels for a search, with avatar, subscribers, handle, video count and description."""
    def run():
        d = it('search', {'query': q, 'params': 'EgIQAg=='})
        out = []
        for c in walk(d, 'channelRenderer')[:20]:
            th = g(c, 'thumbnail', 'thumbnails') or [{}]
            a, b = txt(c.get('videoCountText')), txt(c.get('subscriberCountText'))
            subs = a if 'subscriber' in a else b if 'subscriber' in b else ''
            handle = b if b.startswith('@') else a if a.startswith('@') else ''
            out.append({'id': c.get('channelId'), 'name': txt(c.get('title')), 'handle': handle, 'subs': num(subs) if subs else None,
                        'desc': txt(c.get('descriptionSnippet'))[:220], 'av': https(th[-1].get('url')),
                        'verified': 'BADGE_STYLE_TYPE_VERIFIED' in json.dumps(c.get('ownerBadges') or [])})
        return out
    return cached(('cr', q.lower()), 1800, run)


def similar(cid):
    """Channels like this one: the channels it features on its home page, and the channels YouTube's
    'up next' keeps suggesting next to its most popular and newest uploads (what its viewers watch)."""
    def run():
        home = it('browse', {'browseId': cid})
        featured = []
        for c in walk(home, 'gridChannelRenderer'):
            if c.get('channelId') and c['channelId'] != cid:
                featured.append({'id': c['channelId'], 'name': txt(c.get('title'))})
        ch = channel(cid)
        seeds = []
        try:
            if ch.get('sorts', {}).get('popular'):
                seeds += [v['id'] for v in channel_more(cid, ch['sorts']['popular'])['videos'][:5]]
        except Exception:
            pass
        seeds += [v['id'] for v in ch.get('videos', [])[:4]]
        seeds = list(dict.fromkeys(seeds))[:8]
        count, hits, names = {}, {}, {}

        def rel(v):
            try:
                return v, [_lockup(l, None, None) for l in walk(it('next', {'videoId': v}), 'lockupViewModel')]
            except Exception:
                return v, []
        for v, items in POOL.map(rel, seeds):
            for x in items:
                c = x.get('cid')
                if not c or c == cid or not x.get('id'):
                    continue
                count[c] = count.get(c, 0) + 1
                hits.setdefault(c, set()).add(v)
                names[c] = x.get('ch') or names.get(c)
        cowatch = sorted(([c, names[c], count[c], len(hits[c])] for c in count), key=lambda r: (-r[3], -r[2]))
        return {'featured': featured, 'cowatch': cowatch[:60], 'seeds': len(seeds)}
    return cached(('sim', cid), 86400, run)


def related(vid):
    """YouTube's 'up next' for a video (the anonymous, not personalised list)."""
    def run():
        d = it('next', {'videoId': vid})
        return [x for x in (_lockup(l, None, None) for l in walk(d, 'lockupViewModel')) if x.get('id') and x.get('id') != vid]
    return cached(('rel', vid), 6 * 3600, run)
