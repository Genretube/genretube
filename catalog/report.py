"""Writes out/report.html: every channel, passed or rejected, and why."""
import html, json

RULE_NAMES = {'length': 'Length', 'rate': 'Upload rate', 'likes': 'Likes', 'dislikes': 'Dislikes',
              'comments': 'Comments', 'titles': 'Titles', 'dearrow': 'DeArrow', 'hn': 'Hacker News',
              'active': 'Activity', 'shorts': 'Shorts'}


def esc(s):
    return html.escape(str(s or ''))


def write_report(cat, path):
    G = {g['id']: g for g in cat['genres']}
    sub_name = {(g['id'], s['id']): s['name'] for g in cat['genres'] for s in g['subs']}
    chans = sorted(cat['channels'], key=lambda c: (c['verdict'] != 'passed', -c['score']))
    passed = [c for c in chans if c['verdict'] == 'passed']
    rows = []
    for c in chans:
        g = G[c['g']]
        rules = ''.join(
            f'<li class="{r["status"]}"><b>{esc(RULE_NAMES.get(k, k))}</b> {esc(r["text"])}</li>'
            for k, r in sorted(c['rules'].items(), key=lambda kv: ['fail', 'warn', 'ok', 'info', 'na'].index(kv[1]['status'])))
        url = f'https://www.youtube.com/channel/{c["id"]}'
        hay = ' '.join([c['name'], g['name'], sub_name.get((c['g'], c['s']), ''), ' '.join(c['listed_under'])]).lower()
        rows.append(f'''<article class="ch {c['verdict']}" data-v="{c['verdict']}" data-g="{c['g']}" data-q="{esc(hay)}">
  <div class="av" style="--h:{g['color']}">{esc(c['name'][:1])}</div>
  <div class="bd">
    <h3><a href="{url}" target="_blank" rel="noopener">{esc(c['name'])}</a> <span class="vd">{'Passed' if c['verdict'] == 'passed' else 'Rejected'}</span></h3>
    <p class="mt"><span class="gd" style="--h:{g['color']}"></span>{esc(g['name'])} › {esc(sub_name.get((c['g'], c['s']), c['s']))} · {esc(c['placed_by'])} · from {esc(', '.join(c['sources']))}{' · score ' + str(c['score']) if c['verdict'] == 'passed' else ''}</p>
    <ul class="rl">{rules}</ul>
  </div>
</article>''')
    for e in cat['failed']:
        rows.append(f'''<article class="ch failed" data-v="failed" data-g="" data-q="{esc(e['name'].lower())}">
  <div class="av">?</div><div class="bd"><h3><a href="{esc(e['url'])}" target="_blank" rel="noopener">{esc(e['name'])}</a> <span class="vd">Unreadable</span></h3>
  <p class="mt">{esc(', '.join(e['cats']))}</p><ul class="rl"><li class="na">{esc(e['error'])}</li></ul></div></article>''')

    gchips = ''.join(f'<button class="chip" data-gf="{g["id"]}"><span class="gd" style="--h:{g["color"]}"></span>{esc(g["name"])} <i>{g["creators"]}</i></button>'
                     for g in sorted(cat['genres'], key=lambda g: -g['creators']) if g['creators'])
    gtable = ''.join(f'<tr><td><span class="gd" style="--h:{g["color"]}"></span>{esc(g["name"])}</td><td>{g["creators"]}</td><td>{g["videos"]}</td>'
                     f'<td class="subs">{" · ".join(esc(s["name"]) + " " + str(s["videos"]) for s in g["subs"] if s["videos"])}</td></tr>'
                     for g in sorted(cat['genres'], key=lambda g: -g['videos']))
    nrej = sum(1 for c in chans if c['verdict'] != 'passed')
    longv = sum(1 for v in cat['videos'] if v['long'])
    doc = f'''<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>genretube catalog report</title><style>
:root{{color-scheme:dark;--bg:#000;--s1:#111;--s2:#1c1c1c;--t:#f2f2f2;--t2:#a3a3a3;--t3:#6e6e6e;--ok:#5bd38a;--warn:#f2b84b;--fail:#ff453a}}
*{{box-sizing:border-box}}body{{margin:0;background:var(--bg);color:var(--t);font:15px/1.5 Inter,system-ui,sans-serif}}
main{{max-width:1120px;margin:0 auto;padding:32px 20px 80px}}
h1{{font-size:28px;font-weight:600;margin:0 0 4px;letter-spacing:-.01em}}.sub{{color:var(--t2);margin:0 0 28px}}
.nums{{display:grid;grid-template-columns:repeat(4,1fr);gap:12px;margin-bottom:32px}}
.n{{background:var(--s1);border-radius:14px;padding:16px 18px}}.n b{{display:block;font-size:34px;font-weight:600;line-height:1.1;font-variant-numeric:tabular-nums}}.n span{{color:var(--t2);font-size:13px}}
h2{{font-size:19px;font-weight:600;margin:36px 0 12px}}
table{{width:100%;border-collapse:collapse;background:var(--s1);border-radius:14px;overflow:hidden}}
td,th{{padding:10px 14px;text-align:left;font-variant-numeric:tabular-nums}}th{{color:var(--t3);font-weight:500;font-size:13px}}tr+tr td{{border-top:1px solid #222}}td.subs{{color:var(--t2);font-size:13px}}
.gd{{display:inline-block;width:8px;height:8px;border-radius:50%;background:var(--h);margin-right:8px;vertical-align:1px}}
.bar{{position:sticky;top:0;background:#000e;backdrop-filter:blur(20px);padding:12px 0;z-index:2;display:flex;flex-wrap:wrap;gap:8px;align-items:center}}
input{{flex:1 1 240px;background:var(--s2);border:0;border-radius:10px;color:var(--t);font:inherit;padding:9px 14px}}
.chip{{background:var(--s2);color:var(--t);border:0;border-radius:8px;padding:7px 12px;font:inherit;font-size:13px;cursor:pointer}}.chip i{{font-style:normal;color:var(--t3);margin-left:4px}}
.chip.on{{background:#fff;color:#000}}.chip.on i{{color:#555}}.gch{{display:flex;gap:6px;flex-wrap:wrap;width:100%}}
.ch{{display:flex;gap:14px;padding:16px;background:var(--s1);border-radius:14px;margin-top:10px}}
.av{{flex:none;width:40px;height:40px;border-radius:50%;display:grid;place-items:center;font-weight:600;background:color-mix(in srgb,var(--h,#444) 45%,#000)}}
.bd{{min-width:0;flex:1}}h3{{margin:0;font-size:16px;font-weight:600}}h3 a{{color:inherit;text-decoration:none}}h3 a:hover{{text-decoration:underline}}
.vd{{font-size:12px;font-weight:500;padding:2px 8px;border-radius:6px;margin-left:6px;vertical-align:2px}}
.passed .vd{{background:#173d26;color:var(--ok)}}.rejected .vd{{background:#45150f;color:#ff8a80}}.failed .vd{{background:#2a2a2a;color:var(--t2)}}
.mt{{color:var(--t2);font-size:13px;margin:2px 0 8px}}
.rl{{list-style:none;margin:0;padding:0;display:grid;grid-template-columns:1fr 1fr;gap:2px 20px;font-size:13px;color:var(--t2)}}
.rl li{{padding-left:14px;position:relative}}.rl li:before{{content:"";position:absolute;left:0;top:7px;width:6px;height:6px;border-radius:50%;background:var(--t3)}}
.rl li.ok:before{{background:var(--ok)}}.rl li.warn:before{{background:var(--warn)}}.rl li.fail:before{{background:var(--fail)}}.rl li.fail{{color:var(--t)}}
.rl b{{color:var(--t);font-weight:500}}.hide{{display:none}}#cnt{{color:var(--t3);font-size:13px}}
.legend{{color:var(--t2);font-size:13px;margin:0 0 8px}}.legend span{{margin-right:14px}}
@media (max-width:700px){{.nums{{grid-template-columns:1fr 1fr}}.rl{{grid-template-columns:1fr}}td.subs{{display:none}}}}
</style></head><body><main>
<h1>Catalog report</h1>
<p class="sub">Built {esc(cat['built'].replace('T', ' ')[:16])} UTC. Long-form means {cat['long_min']}+ minutes. Sources: {esc('; '.join(cat['sources']))}.</p>
<div class="nums"><div class="n"><b>{len(passed)}</b><span>channels passed</span></div><div class="n"><b>{nrej}</b><span>rejected as slop or off-format</span></div>
<div class="n"><b>{longv}</b><span>long videos in the catalog</span></div><div class="n"><b>{len(cat['failed'])}</b><span>channels gone or unreadable</span></div></div>
<h2>By genre</h2>
<table><tr><th>Genre</th><th>Creators</th><th>Videos</th><th>Sub-genres (videos)</th></tr>{gtable}</table>
<h2>Every channel</h2>
<p class="legend"><span style="color:var(--ok)">● passes</span><span style="color:var(--warn)">● warning</span><span style="color:var(--fail)">● fails</span>A channel is rejected by one fail or three warnings.</p>
<div class="bar"><input id="q" placeholder="Search channels, genres, lists" aria-label="Search channels">
<button class="chip on" data-vf="all">All</button><button class="chip" data-vf="passed">Passed</button><button class="chip" data-vf="rejected">Rejected</button><button class="chip" data-vf="failed">Unreadable</button><span id="cnt"></span>
<div class="gch">{gchips}</div></div>
<section id="list">{''.join(rows)}</section>
</main><script>
const L=[...document.querySelectorAll('.ch')];let vf='all',gf='',q='';
function run(){{let n=0;L.forEach(e=>{{const s=(vf==='all'||e.dataset.v===vf)&&(!gf||e.dataset.g===gf)&&(!q||e.dataset.q.includes(q));e.classList.toggle('hide',!s);n+=s}});document.getElementById('cnt').textContent=n+' shown'}}
document.addEventListener('click',ev=>{{const b=ev.target.closest('.chip');if(!b)return;
if(b.dataset.vf){{vf=b.dataset.vf;document.querySelectorAll('[data-vf]').forEach(x=>x.classList.toggle('on',x===b))}}
if(b.dataset.gf){{gf=gf===b.dataset.gf?'':b.dataset.gf;document.querySelectorAll('[data-gf]').forEach(x=>x.classList.toggle('on',x.dataset.gf===gf))}}run()}});
document.getElementById('q').addEventListener('input',e=>{{q=e.target.value.toLowerCase().trim();run()}});run();
</script></body></html>'''
    path.write_text(doc, 'utf-8')
