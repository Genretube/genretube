"""The desktop boards with the phone app's own engine (android/gt-native.js and the slop check) attached, the way
the Windows app will run it: search, Shorts, channels and slop checks are live, for any search.
python live.py [port]   then open http://127.0.0.1:8793/search.html
The engine's requests to YouTube go through /__prep + /__http/<id> here, as they go through the phone's relay."""
import gzip, json, sys, urllib.request, urllib.error, urllib.parse
from concurrent.futures import ThreadPoolExecutor
from http.server import ThreadingHTTPServer, BaseHTTPRequestHandler
from pathlib import Path

DESK = Path(__file__).resolve().parent
ROOT = DESK.parent.parent
APP, AND, WWW = ROOT / 'app', ROOT / 'android', ROOT / 'android/app/src/main/assets/www'
sys.path.insert(0, str(APP))
NATIVE = {'gt-native.js', 'gt-judge.js', 'gt-music.js', 'gt-slopmodel.js', 'gt-slopscore.js'}
PREP = {}
# what MainActivity gives every page: the GTNative bridge (here only the relay) and the engine's scripts
SHIM = ("<script>(function(){var noop=function(){return ''};var base={prep:function(id,m,u,h,b){var x=new XMLHttpRequest();"
        "x.open('POST','/__prep',false);x.send(JSON.stringify([id,m,u,h,b]));},version:function(){return '1.57'},uiScale:function(){return 1},"
        "vpWidth:function(){return 1440},signedIn:function(){return false},dlList:function(){return '[]'}};"
        "window.GTNative=new Proxy(base,{get:function(t,k){return k in t?t[k]:noop}});"
        # the engine takes the country from the locale; this board is a PC in India whatever the browser says
        "var R=Intl.DateTimeFormat.prototype.resolvedOptions;Intl.DateTimeFormat.prototype.resolvedOptions=function(){var o=R.call(this);o.locale='en-IN';return o};"
        "})();</script>")
TAGS = SHIM + ''.join(f'<script src="/{s}"></script>' for s in ['gt-slopmodel.js', 'gt-slopscore.js', 'gt-judge.js', 'gt-music.js', 'gt-native.js'])
MIME = {'.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webp': 'image/webp',
        '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.woff2': 'font/woff2'}


def find(name):
    if name in NATIVE:
        return AND / name
    if name == 'gt-slopmodel.json':
        return ROOT / 'catalog/slop_model.json'
    for base in (DESK, APP, WWW):
        p = base / name
        if p.exists():
            return p
    return DESK / name


class H(BaseHTTPRequestHandler):
    def log_message(self, *a):
        pass

    def send(self, code, body, ctype='text/plain'):
        try:
            self._send(code, body, ctype)
        except (ConnectionAbortedError, ConnectionResetError, BrokenPipeError):
            pass   # the page went away before the answer

    def _send(self, code, body, ctype='text/plain'):
        self.send_response(code)
        self.send_header('Content-Type', ctype + ('; charset=utf-8' if ctype.startswith(('text', 'application/json')) else ''))
        self.send_header('Cache-Control', 'no-store')
        self.send_header('Content-Length', str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_POST(self):
        if self.path == '/__prep':
            n = int(self.headers.get('Content-Length') or 0)
            i, m, u, h, b = json.loads(self.rfile.read(n))
            PREP[i] = (m, u, h, b)
            return self.send(200, b'ok')
        self.send(404, b'')

    def do_GET(self):
        path = urllib.parse.unquote(self.path.split('?')[0])
        if path == '/__owner':
            # who made each Short: YouTube's search cards for Shorts don't say, its watch data does. The phone engine has
            # no call for this yet; the Windows app's engine gets one. {id: {cid, ch}}
            import yt
            ids = (urllib.parse.parse_qs(self.path.split('?', 1)[1] if '?' in self.path else '').get('ids') or [''])[0]
            def one(vid):
                try:
                    o = (yt.walk(yt.it('next', {'videoId': vid}), 'videoOwnerRenderer') or [{}])[0]
                    return vid, {'cid': yt.g(o, 'navigationEndpoint', 'browseEndpoint', 'browseId'), 'ch': yt.txt(o.get('title'))}
                except Exception:
                    return vid, None
            with ThreadPoolExecutor(8) as ex:
                out = dict(ex.map(one, [i for i in ids.split(',') if i][:30]))
            return self.send(200, json.dumps(out).encode(), 'application/json')
        if path.startswith('/__http/'):
            r = PREP.pop(path[8:], None)
            if not r:
                return self.send(404, b'{"error":"no such request"}')
            m, u, h, b = r
            hd = {k: v for k, v in json.loads(h or '{}').items() if k.lower() != 'x-gt-auth'}
            hd['Accept-Encoding'] = 'gzip'
            req = urllib.request.Request(u, data=b.encode('utf-8') if b else None, headers=hd, method=m)
            try:
                with urllib.request.urlopen(req, timeout=60) as res:
                    code, data, enc = res.status, res.read(), res.headers.get('Content-Encoding')
            except urllib.error.HTTPError as e:
                code, data, enc = e.code, e.read(), e.headers.get('Content-Encoding')
            except Exception as e:
                return self.send(599, str(e).encode())
            if enc == 'gzip':
                data = gzip.decompress(data)
            if code < 200 or 300 <= code < 400:
                code = 502
            return self.send(code, data)
        f = find(path.lstrip('/') or 'home.html')
        if not f.exists() or f.is_dir():
            return self.send(404, b'')
        body = f.read_bytes()
        if f.suffix == '.html':
            s = body.decode('utf-8')
            i = s.find('<head>')
            s = s[:i + 6] + TAGS + s[i + 6:] if i >= 0 else TAGS + s
            body = s.encode('utf-8')
        self.send(200, body, MIME.get(f.suffix, 'application/octet-stream'))


if __name__ == '__main__':

    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8793
    print('desktop boards, live, on http://127.0.0.1:%d' % port, flush=True)
    # the engine opens many connections at once (checks, pictures, the relay): the default queue of 5 refused some
    class Srv(ThreadingHTTPServer):
        request_queue_size = 256
        daemon_threads = True
    Srv(('127.0.0.1', port), H).serve_forever()
