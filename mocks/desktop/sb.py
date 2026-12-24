import sys,json,io,urllib.request
sys.path.insert(0,r'C:\Users\stopi\genretube\app')
import fastplay
from PIL import Image
d=json.load(open('data.json',encoding='utf-8'))
ids=[v['id'] for k in ['hero','cont','picks','fresh','outside','next'] for v in d[k]]
ok=[]
for vid in ids:
    try:
        p=fastplay.player(vid)
        spec=((p.get('storyboards') or {}).get('playerStoryboardSpecRenderer') or {}).get('spec')
        parts=spec.split('|');base,levels=parts[0],parts[1:]
        li=len(levels)-1
        w,h,count,cols,rows,interval,name,sigh=(levels[li].split('#')+['']*8)[:8]
        w,h,count,cols,rows=int(w),int(h),int(count),int(cols),int(rows);per=cols*rows
        N=12;picks=[int((i+.5)*count/N) for i in range(N)]
        sheets={}
        strip=Image.new('RGB',(w*N,h))
        for i,f in enumerate(picks):
            s=f//per
            if s not in sheets:
                u=base.replace('$L',str(li)).replace('$N',name.replace('$M',str(s)));u+=('&' if '?' in u else '?')+'sigh='+sigh
                sheets[s]=Image.open(io.BytesIO(urllib.request.urlopen(u,timeout=20).read())).convert('RGB')
            k=f%per;x=(k%cols)*w;y=(k//cols)*h
            strip.paste(sheets[s].crop((x,y,x+w,y+h)),(i*w,0))
        strip.save(f'img/sk/{vid}.webp',quality=82);ok.append(vid);print(vid,w,h,count,len(sheets))
    except Exception as e:
        print(vid,'fail',repr(e)[:120])
json.dump(ok,open('sk.json','w'))
