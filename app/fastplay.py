"""Fast stream lookup: one InnerTube /player call as the visionOS client (about 0.3 s, against about 3 s for yt-dlp).

visionOS needs no JavaScript player, so its links are plain and work as they are. The answer has the
same shape as server._play_now's; likes, heatmap and YouTube's own chapter list come later from yt-dlp
(server.enrich), because the /next call that has them takes a second."""
import json, re, threading, time, urllib.request

UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 15_7_3) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Safari/605.1.15'
CLIENT = {'clientName': 'VISIONOS', 'clientVersion': '1.02', 'deviceMake': 'Apple', 'deviceModel': 'RealityDevice17,1',
          'userAgent': UA, 'osName': 'visionOS', 'osVersion': '26.5.23O471', 'hl': 'en', 'gl': 'US'}
_vd = {'v': None, 'at': 0}
_vlock = threading.Lock()


def visitor(fresh=False):
    """A visitor id lets the call through without a sign-in; one lasts for hours."""
    with _vlock:
        if _vd['v'] and not fresh and time.time() - _vd['at'] < 6 * 3600:
            return _vd['v']
        raw = urllib.request.urlopen(urllib.request.Request('https://www.youtube.com/sw.js_data', headers={'User-Agent': 'Mozilla/5.0'}), timeout=8).read().decode()
        m = re.search(r'"(Cg[\w%-]{18,})"', raw)
        if not m:
            raise RuntimeError('no visitor id')
        _vd.update(v=m.group(1), at=time.time())
        return _vd['v']


def player(vid, fresh=False):
    vd = visitor(fresh)
    body = {'context': {'client': {**CLIENT, 'visitorData': vd}}, 'videoId': vid, 'contentCheckOk': True, 'racyCheckOk': True}
    r = urllib.request.Request('https://www.youtube.com/youtubei/v1/player?prettyPrint=false', json.dumps(body).encode(),
                               {'Content-Type': 'application/json', 'User-Agent': UA, 'X-YouTube-Client-Name': '101',
                                'X-YouTube-Client-Version': '1.02', 'X-Goog-Visitor-Id': vd, 'Origin': 'https://www.youtube.com'})
    with urllib.request.urlopen(r, timeout=10) as f:
        return json.load(f)


def _codec(mime):
    m = re.search(r'codecs="([^"]+)"', mime or '')
    return (m.group(1) if m else '').split(',')[0].strip()


def desc_chapters(text, dur):
    """YouTube's rule: timestamps in the description, the first at 0:00, at least three."""
    out = []
    for line in (text or '').splitlines():
        m = re.search(r'(?:^|\s|\()((?:\d{1,2}:)?\d{1,2}:\d{2})(?:\)|\s|$)', line)
        if not m:
            continue
        p = [int(x) for x in m.group(1).split(':')]
        t = p[0] * 3600 + p[1] * 60 + p[2] if len(p) == 3 else p[0] * 60 + p[1]
        title = (line[:m.start(1)] + line[m.end(1):]).strip(' -–—|:•·()[]\t')
        if title and (not out or t > out[-1]['start']) and (not dur or t < dur):
            out.append({'start': t, 'title': title[:100]})
    return out if len(out) >= 3 and out[0]['start'] == 0 else []


def storyboard(d):
    spec = ((d.get('storyboards') or {}).get('playerStoryboardSpecRenderer') or {}).get('spec')
    if not spec:
        return None
    parts = spec.split('|')
    base, levels = parts[0], parts[1:]
    if not levels:
        return None
    li = len(levels) - 1
    w, h, count, cols, rows, interval, name, sigh = (levels[li].split('#') + [''] * 8)[:8]
    w, h, count, cols, rows, interval = int(w), int(h), int(count), int(cols), int(rows), int(interval or 0)
    per = cols * rows
    sheets = max(1, -(-count // per))
    url = base.replace('$L', str(li))
    frags = []
    for n in range(sheets):
        u = url.replace('$N', name.replace('$M', str(n)))
        frags.append({'url': u + ('&' if '?' in u else '?') + 'sigh=' + sigh, 'd': interval * per / 1000 if interval else None})
    return {'w': w, 'h': h, 'rows': rows, 'cols': cols, 'frags': frags}


def build(vid, d, subs_store):
    """The /api/play answer from a /player response, or None when it holds no direct links."""
    if (d.get('playabilityStatus') or {}).get('status') != 'OK':
        return None
    sd, vd_ = d.get('streamingData') or {}, d.get('videoDetails') or {}
    fs = [f for f in sd.get('adaptiveFormats') or [] if f.get('url')]
    auds = [f for f in fs if (f.get('mimeType') or '').startswith('audio')]
    vids = [f for f in fs if (f.get('mimeType') or '').startswith('video') and f.get('height')]
    if not auds or not vids:
        return None
    # audio: one per language, the original first; m4a and higher bitrate win
    by = {}
    for f in auds:
        tr = f.get('audioTrack') or {}
        lang = (tr.get('id') or 'und').split('.')[0]
        rank = ('mp4' in f['mimeType'], f.get('bitrate') or 0)
        if lang not in by or rank > by[lang][0]:
            by[lang] = (rank, f, tr)
    audios = []
    for lang, (_, f, tr) in by.items():
        name = tr.get('displayName') or lang
        orig = 'original' in name.lower() or bool(tr.get('audioIsDefault')) or len(by) == 1
        audios.append({'lang': lang, 'name': re.sub(r'\s*\(?original\)?', '', name, flags=re.I).strip() or lang, 'original': orig, 'url': f['url'], 'fid': str(f.get('itag'))})
    audios.sort(key=lambda a: not a['original'])
    language = next((a['lang'] for a in audios if a['original'] and a['lang'] != 'und'), None)

    def vrank(f):
        c = _codec(f['mimeType'])
        pref = 3 if c.startswith('avc1') and f['height'] <= 1080 else 2 if c.startswith('vp9') or c.startswith('vp09') else 1 if c.startswith('av01') else 0
        return (pref, f.get('fps') or 0, f.get('bitrate') or 0)
    bh = {}
    for f in vids:
        if f['height'] not in bh or vrank(f) > vrank(bh[f['height']]):
            bh[f['height']] = f
    qualities = [{'h': h, 'fps': f.get('fps'), 'codec': _codec(f['mimeType']).split('.')[0], 'url': f['url'], 'fid': str(f.get('itag'))}
                 for h, f in sorted(bh.items(), reverse=True)]
    muxed = [f for f in sd.get('formats') or [] if f.get('url')]
    bm = max(muxed, key=lambda f: f.get('height') or 0)['url'] if muxed else None
    # captions: human tracks, then the original-language auto track, then English auto-translated
    caps = []
    tracks = ((d.get('captions') or {}).get('playerCaptionsTracklistRenderer') or {}).get('captionTracks') or []
    def add(key, lang, name, auto, url):
        subs_store[(vid, key)] = url
        caps.append({'key': key, 'lang': lang, 'name': name, 'auto': auto})
    def nm(t):
        n = t.get('name') or {}
        return n.get('simpleText') or ''.join(r.get('text', '') for r in n.get('runs') or []) or t.get('languageCode')
    for t in tracks:
        if t.get('kind') != 'asr':
            add('s-' + t['languageCode'], t['languageCode'], re.sub(r'\s*-\s*.*$', '', nm(t)), False, t['baseUrl'] + '&fmt=vtt')
    # every automatic track: a dubbed video has one per audio track, and the first can be a dub's (TierZoo's English
    # video listed Arabic first, and its English was then translated from the Arabic dub)
    asrs = [t for t in tracks if t.get('kind') == 'asr']
    for asr in asrs:
        lc = asr['languageCode']
        if not any(c['lang'] == lc for c in caps):
            add(f'a-{lc}', lc, re.sub(r'\s*\(auto-generated\)', '', nm(asr)) + ' (auto)', True, asr['baseUrl'] + '&fmt=vtt')
    if asrs and not any(c['lang'].startswith('en') for c in caps):
        add('a-en', 'en', 'English (auto-translated)', True, asrs[0]['baseUrl'] + '&fmt=vtt&tlang=en')
    base = lambda l: l.split('-')[0]
    caps.sort(key=lambda o: (base(o['lang']) != base(language or ''), base(o['lang']) != 'en', o['auto'], o['name']))
    dur = int(vd_.get('lengthSeconds') or 0) or None
    mf = (d.get('microformat') or {}).get('playerMicroformatRenderer') or {}
    up = (mf.get('uploadDate') or mf.get('publishDate') or '')[:10].replace('-', '')
    return {'mode': 'direct', 'hls': {'video': [], 'audio': None}, 'qualities': qualities, 'audios': audios, 'muxed': bm,
            'captions': caps, 'storyboard': storyboard(d), 'duration': dur, 'title': vd_.get('title'), 'language': language,
            'description': (vd_.get('shortDescription') or '')[:5000], 'channel_id': vd_.get('channelId'), 'channel': vd_.get('author'),
            'chapters': desc_chapters(vd_.get('shortDescription'), dur), 'likes': None, 'views': int(vd_.get('viewCount') or 0) or None,
            'comments': None, 'tags': (vd_.get('keywords') or [])[:15], 'heatmap': [], 'categories': [mf['category']] if mf.get('category') else None,
            'upload_date': up or None, 'fast': True}
