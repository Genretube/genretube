"""Upload dates for catalog videos that have none (the channel listing the build reads has no dates; only the RSS feed's
latest 15 do). Reads each such channel's Videos tab once through YouTube's own page data and turns "2 years ago" into a
date (to the day for days, the month for months, the year for years). Writes cache/approx_dates.json, which
export_app.py applies (marked approximate).   python fill_dates.py [--all]"""
import datetime as dt, json, re, sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent / 'app'))
import yt  # noqa: E402

OUT = HERE / 'cache' / 'approx_dates.json'
UNIT = {'second': 0, 'minute': 0, 'hour': 0, 'day': 1, 'week': 7, 'month': 30.44, 'year': 365.25}


def to_date(ago, today):
    m = re.search(r'(\d+)\s+(second|minute|hour|day|week|month|year)s?\s+ago', ago or '')
    if not m:
        return None
    return (today - dt.timedelta(days=round(int(m.group(1)) * UNIT[m.group(2)]))).isoformat()


def main():
    cat = json.loads((HERE / 'out' / 'catalog.json').read_text('utf-8'))
    have = json.loads(OUT.read_text('utf-8')) if OUT.exists() else {}
    need = {}
    for v in cat['videos']:
        if not v.get('pub') and ('--all' in sys.argv or v['id'] not in have):
            need.setdefault(v['ch'], []).append(v['id'])
    print(len(need), 'channels with', sum(map(len, need.values())), 'undated videos', flush=True)
    today = dt.date.today()

    def one(cid):
        try:
            d = yt.channel(cid)
            vids = d.get('videos') or []
            out = {x['id']: to_date(x.get('ago'), today) for x in vids if x.get('id')}
            tok = d.get('next')
            want = set(need[cid])
            for _ in range(3):   # a few more pages when the catalog has older uploads than the first page shows
                if want <= set(out) or not tok:
                    break
                m = yt.channel_more(cid, tok)
                for x in m.get('videos') or []:
                    out[x['id']] = to_date(x.get('ago'), today)
                tok = m.get('next')
            return {k: v for k, v in out.items() if v and k in want}
        except Exception as e:
            sys.stderr.write(f'{cid}: {e}\n')
            return {}

    done = 0
    with ThreadPoolExecutor(6) as P:
        for i, r in enumerate(P.map(one, list(need))):
            have.update(r); done += len(r)
            if i % 100 == 99:
                print(f'  {i + 1} channels, {done} dates', flush=True)
                OUT.write_text(json.dumps(have), 'utf-8')
    OUT.write_text(json.dumps(have), 'utf-8')
    print('dated', done, 'videos; total known', len(have))


if __name__ == '__main__':
    main()
