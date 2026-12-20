"""Wikipedia for the in-app reader: search, and articles rebuilt as clean book-like HTML.

Uses the REST endpoints (not api.php), with a descriptive User-Agent and a cache, as Wikimedia asks.
Keeps paragraphs, headings, lists, quotes, pictures with captions and the infobox as a short fact list;
drops reference marks, edit links, navigation boxes, maintenance notices and the reference sections."""
import html, json, re, threading, time, urllib.parse, urllib.request
from html.parser import HTMLParser

UA = 'genretube/0.5 (personal reader; https://localhost) python-urllib'
_cache, _lock = {}, threading.Lock()
DROP_SECTIONS = re.compile(r'^(references|notes|citations|sources|bibliography|external links|further reading|see also|'
                           r'footnotes|notes and references|works cited|explanatory notes|general and cited sources|primary sources)$', re.I)


def _get(url, ttl=86400):
    with _lock:
        hit = _cache.get(url)
    if hit and time.time() - hit[0] < ttl:
        return hit[1]
    r = urllib.request.Request(url, headers={'User-Agent': UA, 'Accept': 'application/json, text/html'})
    with urllib.request.urlopen(r, timeout=15) as f:
        body = f.read().decode('utf-8', 'replace')
    with _lock:
        _cache[url] = (time.time(), body)
        if len(_cache) > 400:
            for k in sorted(_cache, key=lambda k: _cache[k][0])[:100]:
                _cache.pop(k, None)
    return body


def search(q, lang='en', limit=8):
    u = f'https://{lang}.wikipedia.org/w/rest.php/v1/search/page?' + urllib.parse.urlencode({'q': q, 'limit': limit})
    d = json.loads(_get(u, 3600))
    out = []
    for p in d.get('pages') or []:
        th = (p.get('thumbnail') or {}).get('url')
        out.append({'title': p.get('title'), 'key': p.get('key'), 'desc': p.get('description') or '',
                    'excerpt': re.sub(r'<[^>]+>', '', html.unescape(p.get('excerpt') or '')),
                    'thumb': ('https:' + th) if th and th.startswith('//') else th})
    return out


def titles(names, lang='en'):
    """Which of these names are Wikipedia articles, 50 to a request: name -> {'title', 'desc'}
    (redirects followed; missing pages and disambiguation pages left out)."""
    out = {}
    names = list(dict.fromkeys(n for n in names if n))
    for i in range(0, len(names), 50):
        part = names[i:i + 50]
        u = f'https://{lang}.wikipedia.org/w/api.php?' + urllib.parse.urlencode({
            'action': 'query', 'format': 'json', 'formatversion': 2, 'redirects': 1, 'prop': 'description|pageprops',
            'ppprop': 'disambiguation', 'titles': '|'.join(part)})
        q = json.loads(_get(u)).get('query') or {}
        step = {}
        for x in (q.get('normalized') or []) + (q.get('redirects') or []):
            step[x['from']] = x['to']
        pages = {p['title']: p for p in q.get('pages') or []}
        for n in part:
            t, seen = n, set()
            while t in step and t not in seen:
                seen.add(t); t = step[t]
            p = pages.get(t)
            if not p or p.get('missing') or p.get('invalid') or 'disambiguation' in (p.get('pageprops') or {}):
                continue
            out[n] = {'title': p['title'], 'desc': p.get('description') or ''}
    return out


def summary(title, lang='en'):
    u = f'https://{lang}.wikipedia.org/api/rest_v1/page/summary/' + urllib.parse.quote(title.replace(' ', '_'), safe='')
    d = json.loads(_get(u))
    return {'title': d.get('title'), 'desc': d.get('description'), 'extract': d.get('extract'),
            'thumb': (d.get('thumbnail') or {}).get('source'), 'url': ((d.get('content_urls') or {}).get('desktop') or {}).get('page')}


class _Clean(HTMLParser):
    KEEP = {'p', 'h2', 'h3', 'h4', 'ul', 'ol', 'li', 'b', 'strong', 'i', 'em', 'blockquote', 'figure', 'figcaption',
            'img', 'a', 'sub', 'sup', 'br', 'dl', 'dt', 'dd', 'section', 'cite', 'q', 'abbr', 'small', 'span'}
    SKIP_CLASS = re.compile(r'\b(mw-ref|reference|mw-editsection|navbox|vertical-navbox|reflist|refbegin|metadata|ambox|hatnote|'
                            r'noprint|mw-empty-elt|sistersitebox|portal|shortdescription|mw-references|toc|sidebar|side-box|'
                            r'gallery|thumbcaption .magnify|mbox-small|plainlinks|mw-kartographer|infobox-image|navigation-not-searchable|'
                            r'mw-cite-backlink|cs1|haudio|IPA|nowrap noprint)\b')

    MATH = {'math', 'semantics', 'mrow', 'mi', 'mn', 'mo', 'ms', 'mtext', 'mspace', 'msub', 'msup', 'msubsup', 'mfrac', 'msqrt',
            'mroot', 'mstyle', 'merror', 'mpadded', 'mphantom', 'menclose', 'munder', 'mover', 'munderover', 'mtable', 'mtr',
            'mtd', 'mlabeledtr', 'mmultiscripts', 'mprescripts', 'none', 'mfenced'}
    MATTR = {'display', 'displaystyle', 'scriptlevel', 'mathvariant', 'stretchy', 'fence', 'separator', 'lspace', 'rspace',
             'minsize', 'maxsize', 'largeop', 'movablelimits', 'symmetric', 'accent', 'accentunder', 'linethickness',
             'columnalign', 'rowalign', 'columnspacing', 'rowspacing', 'width', 'height', 'depth', 'voffset', 'form',
             'notation', 'open', 'close', 'separators', 'columnlines', 'rowlines', 'frame'}

    def _mtag(self, tag, a):
        return '<' + tag + ''.join(f' {k}="{html.escape(v or "")}"' for k, v in a.items() if k in self.MATTR) + '>'

    def __init__(self, lang):
        super().__init__(convert_charrefs=True)
        self.lang = lang
        self.out, self.skip, self.stack = [], 0, []
        self.section_skip = 0
        self.facts, self.in_info, self.info_depth, self.cur_row = [], 0, 0, None
        self.lead_img = None
        self.toc = []
        self.cur_h = None
        self.math, self.math_skip = 0, 0

    def handle_starttag(self, tag, a):
        a = dict(a)
        cls = a.get('class') or ''
        if self.in_info:
            if tag == 'table':
                self.info_depth += 1
            if tag == 'tr':
                self.cur_row = {'th': '', 'td': '', 'in': None}
            elif tag in ('th', 'td') and self.cur_row is not None:
                self.cur_row['in'] = tag
            elif tag == 'br' and self.cur_row is not None and self.cur_row['in']:
                self.cur_row[self.cur_row['in']] += '; '
            elif tag == 'img' and not self.lead_img and int(a.get('width') or 0) >= 120:
                self.lead_img = self._src(a)
            return
        if tag == 'table' and 'infobox' in cls:
            self.in_info, self.info_depth = 1, 1
            return
        if self.skip:
            if tag not in ('br', 'img', 'wbr', 'meta', 'link', 'hr', 'input'):
                self.skip += 1
            return
        if self.math:
            if self.math_skip or tag in ('annotation', 'annotation-xml'):
                self.math_skip += 1
            elif tag in self.MATH:
                self.math += 1
                self.out.append(self._mtag(tag, a))
            return
        if tag == 'math' and not self.section_skip:
            self.math = 1
            self.out.append(self._mtag('math', a))
            return
        if tag in ('style', 'script', 'table', 'math', 'svg', 'link', 'meta') or self.SKIP_CLASS.search(cls) or a.get('role') == 'note' \
                or (a.get('typeof') or '').startswith('mw:Extension/references') or a.get('id') == 'coordinates':
            if tag not in ('br', 'img', 'wbr', 'meta', 'link', 'hr'):
                self.skip = 1
            return
        if tag == 'section':
            self.stack.append('section')
            return
        if tag not in self.KEEP:
            return
        if self.section_skip and tag not in ('h2',):
            return
        if tag == 'img':
            src = self._src(a)
            if src and int(a.get('width') or 0) >= 60:
                self.out.append(f'<img src="{html.escape(src)}" alt="{html.escape(a.get("alt") or "")}" loading="lazy">')
            return
        if tag == 'a':
            href = a.get('href') or ''
            m = re.match(r'^\./([^#?]+)', href)
            if m and ':' not in m.group(1).split('/')[0]:
                t = urllib.parse.unquote(m.group(1)).replace('_', ' ')
                self.out.append(f'<a data-wiki="{html.escape(t)}" href="#">')
            elif href.startswith('http'):
                self.out.append(f'<a href="{html.escape(href)}" target="_blank" rel="noopener">')
            else:
                self.out.append('<a>')
            return
        if tag == 'span':
            return
        if tag in ('h2', 'h3', 'h4'):
            hid = a.get('id') or ''
            self.cur_h = [tag, hid, '']
            self.out.append(f'<{tag} id="w-{html.escape(hid)}">')
            return
        if tag == 'br':
            self.out.append('<br>')
            return
        self.out.append(f'<{tag}>')

    def handle_endtag(self, tag):
        if self.in_info:
            if tag == 'table':
                self.info_depth -= 1
                if self.info_depth <= 0:
                    self.in_info = 0
            elif tag == 'tr' and self.cur_row is not None:
                th, td = self.cur_row['th'].strip(), re.sub(r'\s+', ' ', self.cur_row['td']).strip(' ;')
                td = re.sub(r'\[\d+\]|\[[a-z]\]', '', td)
                if th and td and len(self.facts) < 14 and len(td) < 160:
                    self.facts.append([th, td])
                self.cur_row = None
            elif tag in ('th', 'td') and self.cur_row is not None:
                self.cur_row['in'] = None
            return
        if self.skip:
            self.skip -= 1
            return
        if self.math:
            if self.math_skip:
                self.math_skip -= 1
            elif tag in self.MATH:
                self.math -= 1
                self.out.append(f'</{tag}>')
            return
        if tag == 'section':
            if self.stack:
                self.stack.pop()
            return
        if tag not in self.KEEP or tag in ('img', 'br', 'span'):
            return
        if tag in ('h2', 'h3', 'h4') and self.cur_h:
            title = self.cur_h[2].strip() or self.cur_h[1].replace('_', ' ')
            if tag == 'h2':
                self.section_skip = 1 if DROP_SECTIONS.match(title) else 0
                if self.section_skip:
                    # drop the heading we already wrote
                    i = max(i for i, x in enumerate(self.out) if x.startswith('<h2'))
                    del self.out[i:]
                    self.cur_h = None
                    return
            if tag in ('h2', 'h3'):
                self.toc.append([tag, self.cur_h[1], title])
            self.cur_h = None
        if self.section_skip:
            return
        self.out.append(f'</{tag}>')

    def handle_data(self, d):
        if self.in_info:
            if self.cur_row is not None and self.cur_row['in']:
                self.cur_row[self.cur_row['in']] += d
            return
        if self.skip or self.section_skip:
            return
        if self.math:
            if not self.math_skip:
                self.out.append(html.escape(d, quote=False))
            return
        if self.cur_h is not None:
            self.cur_h[2] += d
        self.out.append(html.escape(d, quote=False))

    def _src(self, a):
        s = a.get('src') or ''
        if s.startswith('//'):
            s = 'https:' + s
        return s if re.match(r'^https://(upload|thumb)\.wikimedia\.org/', s) else None


def article(title, lang='en'):
    t = urllib.parse.quote(title.replace(' ', '_'), safe='')
    raw = _get(f'https://{lang}.wikipedia.org/api/rest_v1/page/html/{t}')
    m = re.search(r'<title>(.*?)</title>', raw)
    shown = html.unescape(m.group(1)) if m else title
    body = raw.split('<body', 1)[-1]
    body = body.split('>', 1)[-1]
    c = _Clean(lang)
    c.feed(body)
    h = ''.join(c.out)
    h = re.sub(r'<p>\s*</p>|<li>\s*</li>|<a>\s*</a>|<figure>\s*</figure>', '', h)
    h = re.sub(r'(\s*<br>\s*){2,}', '<br>', h)
    h = re.sub(r'\s?\(\s*(?:[;,]\s*)*\)', '', h)   # what is left of removed pronunciation guides
    words = len(re.sub(r'<[^>]+>', ' ', re.sub(r'<math\b.*?</math>', ' ', h, flags=re.S)).split())
    lead = c.lead_img
    first = re.search(r'<img src="([^"]+)"', h[:4000])
    fname = lambda u: re.sub(r'^.*/(\d+px-)?', '', (u or '').split('?')[0])
    if lead and first and fname(first.group(1)) == fname(lead):
        lead = None   # the article opens with the same picture: show it once
    try:
        s = summary(title, lang)
    except Exception:
        s = {}
    return {'title': shown, 'desc': s.get('desc'), 'html': h, 'facts': c.facts, 'image': lead or (None if first else s.get('thumb')),
            'toc': c.toc, 'words': words, 'minutes': max(1, round(words / 230)),
            'url': f'https://{lang}.wikipedia.org/wiki/{t}', 'license': 'Text from Wikipedia, CC BY-SA 4.0'}
