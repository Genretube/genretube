# Search board, step 1 of the Shorts check: who made each Short (YouTube's watch data) and whether YouTube labels
# the Short itself as altered or synthetic. Step 2 (phone_checks.js) runs the phone's own slop check on those channels.
import sys, os, json, re
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, '..', '..', 'app'))
import yt
d = json.load(open('search.json', encoding='utf-8'))
for s in d['shorts']:
    if s.get('cid') and 'label' in s: continue
    nx = yt.it('next', {'videoId': s['id']})
    o = (yt.walk(nx, 'videoOwnerRenderer') or [{}])[0]
    s['cid'] = yt.g(o, 'navigationEndpoint', 'browseEndpoint', 'browseId') or s.get('cid')
    s['ch'] = yt.txt(o.get('title')) or s.get('ch')
    s['label'] = bool(re.search(r'[Aa]ltered or synthetic', json.dumps(nx)))
    print(s['id'], s['cid'], (s['ch'] or '')[:24], 'LABEL' if s['label'] else '', flush=True)
json.dump(d, open('search.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
print(len({s['cid'] for s in d['shorts'] if s.get('cid')}), 'channels')
