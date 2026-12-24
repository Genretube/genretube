# Writes data.js (the boards' data) from data.json, sk.json and watch.json.
import json, os
d = json.load(open('data.json', encoding='utf-8'))
if os.path.exists('watch.json'):
    d['watch'] = json.load(open('watch.json', encoding='utf-8'))
if os.path.exists('feed.json'):
    d['feed'] = json.load(open('feed.json', encoding='utf-8'))
if os.path.exists('read.json'):
    d['read'] = json.load(open('read.json', encoding='utf-8'))
if os.path.exists('genres.json'):
    d['gx'] = json.load(open('genres.json', encoding='utf-8'))
if os.path.exists('following.json'):
    d['fw'] = json.load(open('following.json', encoding='utf-8'))
if os.path.exists('paths.json'):
    d['pt'] = json.load(open('paths.json', encoding='utf-8'))
if os.path.exists('search.json'):
    d['sr'] = json.load(open('search.json', encoding='utf-8'))
if os.path.exists('music.json'):
    d['mu'] = json.load(open('music.json', encoding='utf-8'))
if os.path.exists('you.json'):
    d['you'] = json.load(open('you.json', encoding='utf-8'))
sk = json.load(open('sk.json', encoding='utf-8'))
open('data.js', 'w', encoding='utf-8').write('const D = ' + json.dumps(d, ensure_ascii=False) + ';\nconst SK = new Set(' + json.dumps(sk) + ');\n')
print('data.js', os.path.getsize('data.js'))
