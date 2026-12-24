import json,os
from PIL import Image,ImageDraw
d=json.load(open('data.json',encoding='utf-8'))
hero={v['id'] for v in d['hero']}
ids=list(dict.fromkeys([v['id'] for k in ['hero','cont','picks','fresh','outside','next'] for v in d[k]]+[v['id'] for k in d['un'] for v in d['un'][k]]))
for i in ids:
    im=Image.open(f'C:/Users/stopi/AppData/Local/Temp/claude/s/573382552426/scratchpad/desk/dl/{i}.jpg').convert('RGB')
    w,h=im.size
    if abs(w/h-16/9)>.05:  # 4:3 letterbox: crop centre 16:9
        nh=int(w*9/16);top=(h-nh)//2;im=im.crop((0,top,w,top+nh))
    big=im.resize((1280,720),Image.LANCZOS)
    if i in hero: big.save(f'img/{i}-l.webp',quality=86)
    im.resize((640,360),Image.LANCZOS).save(f'img/{i}.webp',quality=84)
# contact sheet
cols=6;tw,th=320,180;rows=(len(ids)+cols-1)//cols
sheet=Image.new('RGB',(cols*tw,rows*(th+16)),'black');dr=ImageDraw.Draw(sheet)
for n,i in enumerate(ids):
    t=Image.open(f'img/{i}.webp').resize((tw,th));x=(n%cols)*tw;y=(n//cols)*(th+16)
    sheet.paste(t,(x,y));dr.text((x+4,y+th+2),i,fill='white')
sheet.save('C:/Users/stopi/AppData/Local/Temp/claude/s/573382552426/scratchpad/desk/sheet2.png')
print(len(ids))
