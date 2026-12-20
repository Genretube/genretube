#!/bin/bash
# Live slop-check test: every channel in slop_labels.txt (G = real creator, S = slop) through /api/check.
# Needs the server on :8765. Prints each verdict, then the tally. Expect: G all pass, S nearly all rejected.
cd "$(dirname "$0")"
check(){ lab=$1; c=$2; curl -s --max-time 150 "http://localhost:8765/api/check?c=$(python -c "import urllib.parse,sys;print(urllib.parse.quote(sys.argv[1]))" "$c")" | python -c "
import json,sys
try: d=json.load(sys.stdin)
except Exception: print('$lab ERR $c');sys.exit()
if 'error' in d: print('$lab ERR $c');sys.exit()
print('$lab', d['verdict'][:4], d['name'][:34].ljust(34), ' '.join(k+':'+r['status'] for k,r in d['rules'].items() if r['status'] in('fail','warn')))"; }
export -f check
cat slop_labels.txt | xargs -P 4 -L 1 bash -c 'check "$0" "$1"' | sort | tee /dev/stderr | awk '$2!="ERR"{t[$1" "$2]++} END{for(k in t) print k, t[k]}'
