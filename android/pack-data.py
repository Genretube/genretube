"""Turns the two catalog files (app/gt-data.js, app/catalog-data.js) into plain JSON plus a few lines that read it.
As JavaScript, a 5 and an 8 MB object took a phone twice as long to read, and every tab (Feed, Genres, Following, a
Short, a video) read its own copy of the first. Usage: pack-data.py WWW_FOLDER (sync-assets.sh runs it)."""
import json, re, sys
www = sys.argv[1]

# the same episode uploaded twice by one channel (a video and a podcast cut): the row numbers of the less-watched ones.
# gt.js worked this out from all 23,000 titles every time Genres, a channel or Settings was opened for the first time
def repeats(rows):
    word, rest = re.compile(r'\b(podcast|audio|full episode|remastered)\b', re.A), re.compile(r'[^a-z0-9]+')
    best, keys = {}, []
    for i, a in enumerate(rows):
        k = str(a[2]) + '|' + rest.sub('', word.sub('', str(a[1]).lower())); keys.append(k)
        if k not in best or a[4] > rows[best[k]][4]: best[k] = i
    return [i for i, k in enumerate(keys) if best[k] != i]

def split(name, var):
    s = open(f'{www}/{name}.js', encoding='utf-8').read()
    m = re.search(r'^const ' + var + r'\s*=\s*', s, re.M)
    body = s[m.end():].strip().rstrip(';')
    d = json.loads(body)   # stops here if it is ever anything but plain data
    if name == 'gt-data': body = body[:-1] + ',"rep":' + json.dumps(repeats(d['v']), separators=(',', ':')) + '}'
    open(f'{www}/{name}.json', 'w', encoding='utf-8', newline='').write(body)

READ = "const x=new XMLHttpRequest();x.open('GET','%s.json',false);x.send();"
split('gt-data', 'PD')
open(f'{www}/gt-data.js', 'w', encoding='utf-8', newline='').write(
    "// The catalog (gt-data.json), read once and shared by every page open at the same time. A page marks up its own\n"
    "// channels and genres (your genre for a channel, live subscriber counts), so it gets its own copy of those.\n"
    "const PD=(()=>{let T=window,P=null;try{if(top.location.origin===location.origin)T=top;P=T.GT_CATALOG}catch(e){T=window}\n"
    "if(!P){" + READ % 'gt-data' + "P=T.JSON.parse(x.responseText);try{T.GT_CATALOG=P}catch(e){}}\n"
    "return Object.assign({},P,{ch:P.ch.map(c=>Object.assign({},c)),genres:P.genres.map(g=>Object.assign({},g)),v:P.v.slice()})})();\n")
split('catalog-data', 'REAL')
open(f'{www}/catalog-data.js', 'w', encoding='utf-8', newline='').write(
    "// Home's catalog (catalog-data.json)\nconst REAL=(()=>{" + READ % 'catalog-data' + "return JSON.parse(x.responseText)})();\n")
print('catalog: gt-data.json, catalog-data.json')
