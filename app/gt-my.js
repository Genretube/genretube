/* Genres you make yourself, like a playlist (ST.my), and your own sub-genres inside ours (ST.custom). Any YouTube
   creator can go in; one that fails the slop check keeps its "Likely slop" mark. Our genres also fill live from
   YouTube when the catalog is thin (/api/genrefeed), and take in creators this phone found (/api/discovered).
   Loaded after gt.js; everything is kept on the phone. */
ST.my=ST.my||[];ST.mych=ST.mych||{};ST.custom=ST.custom||[];
Object.values(ST.mych).forEach(o=>{try{const c=mkCh(o);if(c.unk&&o.v&&c.v==='u'){c.v=o.v;c.vd=o.vd}}catch(e){}});
Object.assign(P,{
  drag:'<path d="M9 6h.01M15 6h.01M9 12h.01M15 12h.01M9 18h.01M15 18h.01" stroke-width="3"/>',
  spark:'<path d="M10 3.5l1.6 4.9 4.9 1.6-4.9 1.6L10 16.5l-1.6-4.9L3.5 10l4.9-1.6z"/><path d="M17.5 14l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8z"/>'});
const MYCOL=['#5B3A8C','#7A2F4A','#2F5D8A','#1F7A72','#8A6A1F','#B4532F','#3D4FA0','#4C7A2F'];
const myG=id=>ST.my.find(x=>x.id===id);
const myNid=p=>p+Date.now().toString(36)+Math.random().toString(36).slice(2,5);
const mySu=c=>typeof c.su==='number'?(c.su?fN(c.su)+' subscribers':''):String(c.su||'');
const mySlop=c=>c&&c.v==='r';
const mySlopWhy=c=>{const f=(c.r||[]).filter(x=>x[1]==='fail');return f.length?f[0][2]:''};
const myGc=g=>(G[g]&&G[g].c)||'#444';
// the editor works on either: a genre of yours, or a sub-genre of yours inside one of ours
function myTgt(id){const m=myG(id);if(m)return{o:m,kind:'g',id,n:m.n,c:m.c,cs:m.cs,from:m.from};
  const cu=ST.custom.find(x=>x.id===id);if(cu)return{o:cu,kind:'s',id,n:cu.n,c:myGc(cu.g),cs:cu.cs,from:cu.g};return null}
function myKeep(c){if(!c)return;const g=c.unk?c.gg||'':c.g||'';ST.mych[c.id]={id:c.id,n:c.n,av:c.av||'',h:c.h||'',su:c.su||0,g,s:g?c.s||'':'',v:c.v==='u'?'':c.v||'',vd:c.vd||''}}
// genres made before names were kept for everyone in them
{let n=0;[...ST.my,...ST.custom].forEach(x=>(x.cs||[]).forEach(id=>{if(!ST.mych[id]&&CID[id]){myKeep(CID[id]);n++}}));if(n)save()}
function myUsed(cid){return ST.my.some(m=>m.cs.includes(cid))||ST.custom.some(x=>x.cs.includes(cid))}
function myForget(cid){if(!myUsed(cid))delete ST.mych[cid]}

/* ---------- slop checks for creators from outside the catalog, two at a time ---------- */
const MYQ=[];let myQn=0;
function myCheck(c){if(!c||c.v!=='u'||MYQ.includes(c.id)||!/^UC[\w-]{22}$/.test(c.id))return;MYQ.push(c.id);myPump()}
function myPump(){while(myQn<2&&MYQ.length){const id=MYQ.shift(),c=CID[id];if(!c||c.v!=='u')continue;myQn++;
  fetch('/api/check?c='+encodeURIComponent(id)).then(r=>r.json()).then(d=>{if(d&&d.rules){c.r=Object.entries(d.rules).filter(([k])=>k!=='points').map(([k,r])=>[k,r.status||r[0],r.text||r[1]||'']);c.v=d.verdict==='passed'?'p':'r';c.vd=d.verdict;if(c.unk&&d.g&&G[d.g]&&d.g_sure!==false){c.gg=d.g;if(!userG(id)){c.g=d.g;c.s=d.s||''}}if(!c.su&&d.subs)c.su=d.subs;if(!c.av&&d.av)c.av=d.av;plKeep(c);if(ST.mych[id]){myKeep(c);save()}myPaint()}}).catch(()=>{}).finally(()=>{myQn--;myPump()})}}

/* ---------- videos from your creators: catalog plus their channel feeds ---------- */
LIVE.myf=LIVE.myf||{};
function myFeed(ids){ids=ids.filter(id=>/^UC[\w-]{22}$/.test(id)).sort();const k=ids.join(',');if(!k)return{st:'ok',l:[]};if(LIVE.myf[k])return LIVE.myf[k];
  const o=LIVE.myf[k]={st:'loading',l:[]};
  fetch('/api/feed?ids='+ids.slice(0,150).join(',')).then(r=>r.json()).then(l=>{o.l=(Array.isArray(l)?l:[]).filter(x=>x&&x.id&&!x.short&&x.cid).map(x=>mkV({id:x.id,t:x.t,cid:x.cid,ch:x.ch,views:x.views||0,pub:(x.pub||'').slice(0,10)||PD.today}));o.st='ok';myPaint()}).catch(()=>{o.st='err';myPaint()});
  return o}
function myVids(cs,w){const set=new Set(cs),rs=words(w||'').map(wre),seen=new Set(),out=[];
  const take=v=>{if(!v||seen.has(v.id)||!set.has(v.c.id)||!okV(v)||(rs.length&&!rs.some(r=>r.test(v.t))))return;seen.add(v.id);out.push(v)};
  V.forEach(take);myFeed(cs).l.forEach(take);DV.forEach(take);
  return out.sort((a,b)=>(b.pub||'').localeCompare(a.pub||''))}

/* ---------- creators you put in one of our genres yourself (Change genre, Suggest a creator) ----------
   ST.cx says where. The catalog's own have their videos here already. One from outside it has none, so it never showed:
   who it is is kept in ST.cxch (it is still there after a restart), and its newest videos come from its channel feed, as in
   a genre you made. It shows once it passed the slop check, like everything in our genres. */
ST.cxch=ST.cxch||{};
Object.values(ST.cxch).forEach(o=>{try{const c=mkCh(o);if(c.unk&&o.v&&c.v==='u'){c.v=o.v;c.vd=o.vd}}catch(e){}});
const plIn=(id,gid,sid)=>inGx({id},gid,sid),PLT=new Set();let plDue=false;
// newest first; the ones that didn't pass, or that you blocked, stay out
function myPlaced(gid,sid){return Object.keys(ST.cx||{}).reverse().filter(id=>plIn(id,gid,sid)&&CID[id]&&CID[id].v==='p'&&!ST.mut.includes(id)).map(id=>CID[id])}
function plKeep(c){if(!c||!c.unk||!(ST.cx||{})[c.id])return;const g=c.gg||'',o={id:c.id,n:c.n,av:c.av||'',h:c.h||'',su:c.su||0,g,s:g?c.s||'':'',v:c.v==='u'?'':c.v||'',vd:c.vd||''};
  if(c.n&&c.n!=='Loading…'&&JSON.stringify(ST.cxch[c.id])!==JSON.stringify(o)){ST.cxch[c.id]=o;save()}}
function plVids(gid){const ids=Object.keys(ST.cx||{}).filter(id=>/^UC[\w-]{22}$/.test(id)&&plIn(id,gid)&&!(CID[id]&&!CID[id].unk)&&!ST.mut.includes(id)).slice(-60);if(!ids.length)return[];
  const o=myFeed(ids);
  // one nobody checked yet is checked, and one without a picture is looked up: once each while the app is open
  ids.forEach(id=>{const c=CID[id];if(!c||PLT.has(id))return;PLT.add(id);plKeep(c);if(c.v==='u')myCheck(c);if(!c.av)liveCh(c)});
  return o.l}
// put in or taken out: kept or forgotten, and the page under the sheet is drawn again when the sheet closes
function plPut(cid){const c=CID[cid];if(!(ST.cx||{})[cid]){if(ST.cxch[cid]){delete ST.cxch[cid];save()}}else plKeep(c);plDue=true}
function plPaint(){plDue=false;if(cur[0]!=='g'||!G[cur[1]])return;if(sheetOn){plDue=true;return}
  if(cur[2]){const y=scrollY;route(false);scrollTo(0,y);return}
  const gid=cur[1],s=new Set();Object.values(ST.cx||{}).forEach(l=>l.forEach(k=>{const[g,x]=k.split('/');if(g===gid&&x&&G[gid].S[x])s.add(x)}));
  if(!s.size&&G[gid].subs[0])s.add(G[gid].subs[0].id);const l=[...s],last=l.pop();
  // each sub-genre's row; what they share (chips, newest, creators) once, with the last
  l.forEach(x=>{const e=$('#gfs-'+x);if(e){const t=document.createElement('div');t.innerHTML=gSubSec(gid,G[gid].S[x]);e.replaceWith(t.firstElementChild)}});if(last)gfDone(gid,last)}
{const _=closeSheet;closeSheet=x=>{_(x);if(plDue&&!sheetOn)plPaint()}}
{const _=closeThen;closeThen=f=>_(()=>{f();if(plDue&&!sheetOn)plPaint()})}
{const _=crRefresh;crRefresh=c=>{_(c);if(c&&c.unk&&(ST.cx||{})[c.id]){plKeep(c);if(cur[0]==='g'&&plIn(c.id,cur[1]))plPaint()}}}
{const _=A.cgx;A.cgx=(el,v)=>{_(el,v);plPut(v.split('|')[0])}}
// its main genre changed by hand: from outside the catalog that is a place too, and the place it had before goes
{const _=A.cgmain;A.cgmain=(el,v)=>{const[cid,g]=v.split('|'),c=CID[cid],was=!c||noG(c)?'':c.g;_(el,v);if(!c||c.g!==g||was===g)return;
  if(c.unk){ST.cx[cid]=[...(ST.cx[cid]||[]).filter(k=>k!==was),g];save()}plPut(cid)}}

/* ---------- our genres, filled live from YouTube when the catalog is thin, and creators this phone found ---------- */
LIVE.gf=LIVE.gf||{};const GFQ=[];let gfN=0;const DV=[];let discSt='';
// channels nobody has checked yet are checked in the background; ask again a little later for the ones that passed
function gfLive(gid,sid){const k=gid+'/'+sid;let o=LIVE.gf[k];
  if(o){if(o.st==='ok'&&o.pend&&o.tries<4&&Date.now()-o.at>12000){o.st='wait';o.tries++;GFQ.push([gid,sid]);gfPump()}return o}
  o=LIVE.gf[k]={st:'wait',l:[],tries:0};GFQ.push([gid,sid]);gfPump();return o}
function gfPump(){while(gfN<3&&GFQ.length){const[gid,sid]=GFQ.shift(),o=LIVE.gf[gid+'/'+sid];o.st='loading';gfN++;
  fetch(`/api/genrefeed?g=${encodeURIComponent(gid)}&s=${encodeURIComponent(sid)}`).then(r=>r.json()).then(d=>{
    o.l=((d&&d.videos)||[]).filter(x=>x.state==='ok'&&x.id&&x.cid&&!(x.dur>0&&x.dur<61)&&AILG[x.id]!=='Made with AI'&&!AITG.test(x.t||'')&&!(x.views!=null&&x.views<1000)).map(x=>{const v=mkV({id:x.id,t:x.t,cid:x.cid,ch:x.ch,av:x.av,dur:x.dur,views:x.views,pub:(x.pub||'').slice(0,10)||PD.today,g:gid,s:x.s||sid});
      const c=v.c;if(c.unk&&c.v==='u'){c.v='p';c.vd='passed';if(!c.gg&&!userG(c.id)){c.g=gid;c.s=x.s||sid}}v.s=v.s||sid;return v}).filter(v=>v.c.v==='p');o.pend=((d&&d.videos)||[]).some(x=>x.state==='checking');o.at=Date.now();o.st='ok';gfDone(gid,sid);ailG(o,gid,sid);
    if(o.pend&&o.tries<4)setTimeout(()=>{if(cur[0]==='g'&&cur[1]===gid&&(!cur[2]||cur[2]===sid))gfLive(gid,sid)},15000)})
  .catch(()=>{o.st='err';gfDone(gid,sid)}).finally(()=>{gfN--;gfPump()})}}
// YouTube's "Made with AI" label, AI words in the title, and videos almost nobody watched stay out of a genre's live finds
// (the laptop's genre pages did this first; AI-made farms passed the slop check's quick pass)
const AILG=(()=>{try{return JSON.parse(localStorage.getItem('gt.ail')||'{}')||{}}catch(e){return{}}})(),AITG=/\b(ai[- ](generated|made|voice\w*|narrat\w*|story|stories)|made with ai)\b/i;
function ailG(o,gid,sid){const ids=o.l.map(v=>v.id).filter(id=>!(id in AILG)).slice(0,40);if(!ids.length)return;
  fetch('/api/ailabel?ids='+ids.join(',')).then(r=>r.json()).then(m=>{ids.forEach(id=>{if(m&&m[id]!=null)AILG[id]=m[id]});try{localStorage.setItem('gt.ail',JSON.stringify(AILG))}catch(e){}
    const n=o.l.length;o.l=o.l.filter(v=>AILG[v.id]!=='Made with AI');if(o.l.length!==n)gfDone(gid,sid)}).catch(()=>{})}
function gfDone(gid,sid){if(cur[0]!=='g'||cur[1]!==gid)return;
  if(cur[2]){if(cur[2]===sid){const y=scrollY;route(false);scrollTo(0,y)}return}
  const el=$('#gfs-'+sid);if(el){const t=document.createElement('div');t.innerHTML=gSubSec(gid,G[gid].S[sid]||{id:sid,n:subName(gid,sid)});el.replaceWith(t.firstElementChild)}
  const nw=$('#gfnew');if(nw){const t=document.createElement('div');t.innerHTML=gNewSec(gid);nw.replaceWith(t.firstElementChild)}
  const ch=$('#gfch');if(ch){const x=ch.scrollLeft,t=document.createElement('div');t.innerHTML=gChips(gid);const n=t.firstElementChild;ch.replaceWith(n);n.scrollLeft=x}
  const cr=$('#gfcr');if(cr){const t=document.createElement('div');t.innerHTML=gCrSec(gid);cr.replaceWith(t.firstElementChild)}}
// creators found on this phone (searches, checks) that passed and fit one of our genres
function discLoad(){if(discSt)return;discSt='loading';fetch('/api/discovered').then(r=>r.json()).then(l=>{(Array.isArray(l)?l:[]).forEach(d=>{if(!d||!/^UC[\w-]{22}$/.test(d.id||'')||!G[d.g])return;
    const c=mkCh({id:d.id,n:d.name,g:d.g,s:d.s});if(!c.unk)return;if(c.v==='u'){c.v='p';c.vd='passed'}if(!userG(c.id)){c.g=d.g;c.s=d.s||c.s}c.disc=1;
    // some checks keep no upload date: take the nearest dated neighbour (the list is newest first), never "today"
    const vl=(d.videos||[]).filter(x=>x.id&&!(x.dur>0&&x.dur<61)),pubs=vl.map(x=>x.pub);
    vl.forEach((x,i)=>{let p=x.pub;for(let j=i;!p&&j>=0;j--)p=pubs[j];for(let j=i;!p&&j<pubs.length;j++)p=pubs[j];if(!p)return;
      const v=mkV({...x,pub:String(p).slice(0,10),cid:d.id,ch:d.name,g:d.g,s:x.s||d.s});if(!DV.includes(v))DV.push(v)})});
  discSt='ok';dvAil();if(cur[0]==='g'||cur[0]==='genres'){const y=scrollY;route(false);scrollTo(0,y)}}).catch(()=>{discSt='err'})}
// the newest finds fill New this week: YouTube's AI label is asked for them; a labelled one leaves, a creator with two leaves altogether
function dvAil(){const ids=DV.slice().sort((a,b)=>(b.pub||'').localeCompare(a.pub||'')).slice(0,80).map(v=>v.id).filter(id=>!(id in AILG)).slice(0,40);
  const drop=()=>{const n={};DV.forEach(v=>{if(AILG[v.id]==='Made with AI')n[v.c.id]=(n[v.c.id]||0)+1});const k=DV.length;
    for(let i=DV.length-1;i>=0;i--){const v=DV[i];if(AILG[v.id]==='Made with AI'||n[v.c.id]>=2)DV.splice(i,1)}return DV.length!==k};
  if(!ids.length){drop();return}
  fetch('/api/ailabel?ids='+ids.join(',')).then(r=>r.json()).then(m=>{ids.forEach(id=>{if(m&&m[id]!=null)AILG[id]=m[id]});try{localStorage.setItem('gt.ail',JSON.stringify(AILG))}catch(e){}
    if(drop()&&(cur[0]==='g'||cur[0]==='genres')){const y=scrollY;route(false);scrollTo(0,y)}}).catch(()=>{})}
const THIN=12;
function gAll(gid,sid){const seen=new Set(),out=[];const take=v=>{if(seen.has(v.id))return;seen.add(v.id);out.push(v)};
  gVids(gid,sid).forEach(take);
  plVids(gid).forEach(v=>{if(v.c.v==='p'&&plIn(v.c.id,gid,sid)&&okV(v))take(v)});
  DV.forEach(v=>{if(v.c.g===gid&&(!sid||v.s===sid)&&okV(v))take(v)});
  const subs=sid?[sid]:G[gid].subs.map(s=>s.id);
  subs.forEach(s=>{const o=LIVE.gf[gid+'/'+s];if(o)o.l.forEach(v=>{if(okV(v))take(v)})});
  return out}
function gSubSec(gid,s){const l=gAll(gid,s.id).sort((a,b)=>b.views-a.views),o=LIVE.gf[gid+'/'+s.id],busy=o&&(o.st==='loading'||o.st==='wait');
  const body=l.length?`<div class="rail r8">${l.slice(0,8).map(v=>card(v)).join('')}</div>`:busy?`<div class="rail r8 gf-sk">${'<div class="gf-sk1"><i></i><b></b><b></b></div>'.repeat(3)}</div>`:'';
  return `<div id="gfs-${s.id}">${body?sec(esc(s.n),l.length>=s.nv?plural(l.length,'video'):`${nf(s.nv)} videos`,body,l.length?seeAll(`#g/${gid}/${s.id}`):''):''}</div>`}
function gNewSec(gid){const all=gAll(gid).sort((a,b)=>(b.pub||'').localeCompare(a.pub||''));let fresh=all.filter(v=>days(v.pub)<=7),t='New this week';if(fresh.length<4){fresh=all.slice(0,8);t='Newest'}   // too few this week: the newest there are, and the title says so
  return `<div id="gfnew">${fresh.length?sec(t,plural(fresh.length,'video'),`<div class="rail r8">${fresh.slice(0,8).map(v=>card(v,{g:1})).join('')}</div>`):''}</div>`}
function gCrSec(gid){const g=G[gid],seen=new Set(),crs=[];
  const put=c=>{if(!seen.has(c.id)){seen.add(c.id);crs.push(c)}};myPlaced(gid).forEach(put);   // yours first: the row holds 16
  PASS().filter(c=>c.g===gid||inGx(c,gid)).sort((a,b)=>b.su-a.su).forEach(put);
  gAll(gid).forEach(v=>{if(!seen.has(v.c.id)&&v.c.v==='p'){seen.add(v.c.id);crs.push(v.c)}});
  return `<div id="gfcr">${crs.length?sec('Creators',g.cr?nf(g.cr):String(crs.length),`<div class="stripw s0"><div class="strip">${crs.slice(0,16).map(c=>`<a class="ca${isFol(c.id)?' new':''}" href="#c/${c.id}" title="${esc(c.n)}"><span class="ring">${avi(c,54)}</span><span class="nm">${esc(c.short)}</span></a>`).join('')}</div></div>`):''}</div>`}
// a sub-genre shows only once it has videos (catalog, found on this phone, or live from YouTube); yours always show
function gChips(gid){const g=G[gid],cust=ST.custom.filter(x=>x.g===gid);
  return `<div class="gn-chips" id="gfch"><a class="chip" href="#g/${gid}" aria-pressed="true">All</a>${cust.map(x=>`<a class="chip" href="#g/${gid}/${x.id}">${esc(x.n)}<span class="n">Yours</span></a>`).join('')}${g.subs.map(s=>{const n=gAll(gid,s.id).length;return n?`<a class="chip" href="#g/${gid}/${s.id}">${esc(s.n)}<span class="n">${fN(Math.max(n,s.nv||0))}</span></a>`:''}).join('')}<button class="chip add" data-a="mysub" data-id="${gid}">${I('plus')}Sub-genre</button></div>`}
// called by pgGenre / pgSub: start the live fill for the thin sub-genres
function gfStart(gid,sid){discLoad();const g=G[gid];if(!g)return;
  (sid?[g.S[sid]].filter(Boolean):g.subs).forEach(s=>{if(gVids(gid,s.id).length<THIN)gfLive(gid,s.id)})}

/* ---------- the Genres tab: yours on top ---------- */
// the tile picture: the most watched of the genre's newest videos; kept in m.art so it shows before videos load
function myArt(m){const vs=myVids(m.cs).slice(0,12);if(vs.length){const b=vs.reduce((x,y)=>(y.views||0)>(x.views||0)?y:x);if(m.art!==b.id){m.art=b.id;save()}}return m.art||''}
function myTile(m,i){const cs=m.cs.map(id=>CID[id]).filter(Boolean),av=cs.slice(0,3),a=myArt(m);
  return `<a class="gt-tile my-tile${a?' my-art':''}" href="#my/${m.id}" style="--gc:${m.c};--i:${i}">${a?`<img src="${img(a)}" alt="" loading="lazy">`:''}<span class="my-avs">${av.map(c=>`<span>${avi(c,34)}</span>`).join('')}</span><span class="my-yours">Yours</span><span class="tx"><b>${esc(m.n)}</b><small>${plural(cs.length,'creator')}${m.subs.length?' · '+plural(m.subs.length,'sub-genre'):''}</small></span></a>`}
/* long press on a genre you made: a cross shows on it, one tap deletes it, with Undo. Delete genre in its menu stays
   (GitHub #33) */
function myXOn(t){myXOff();const id=(t.getAttribute('href')||'').split('/')[1];if(!myG(id))return;t.classList.add('my-xon');t.insertAdjacentHTML('beforeend',`<button class="my-x" data-a="myx" data-id="${id}" aria-label="Delete this genre">${I('x')}</button>`)}
function myXOff(){$$('.my-tile.my-xon').forEach(t=>{t.classList.remove('my-xon');const x=t.querySelector('.my-x');if(x)x.remove()})}
(function(){let lt=0,ls=null,fired=false;const clear=()=>{clearTimeout(lt);ls=null};
  const show=t=>{if(fired)return;fired=true;clearTimeout(lt);myXOn(t);try{navigator.vibrate&&navigator.vibrate(12)}catch(x){}};
  document.addEventListener('pointerdown',e=>{const t=e.target.closest&&e.target.closest('.my-tile');if(!t||e.target.closest('.my-x'))return;ls={x:e.clientX,y:e.clientY,t,at:Date.now()};fired=false;clearTimeout(lt);
    lt=setTimeout(()=>{if(ls)show(ls.t)},450)},true);
  document.addEventListener('pointermove',e=>{if(ls&&Math.hypot(e.clientX-ls.x,e.clientY-ls.y)>10)clear()},true);
  // Android takes over a finger held on a link at about 400 ms (pointercancel) and fires contextmenu: that cleared
  // the timer first, so the cross never showed on the phone (#47.13). An early cancel is a scroll; a late one is the hold
  document.addEventListener('pointerup',clear,true);document.addEventListener('pointercancel',()=>{if(ls&&Date.now()-ls.at<300)clear()},true);
  // the tap that ends a long press doesn't open the genre; any other tap puts the cross away
  document.addEventListener('click',e=>{const x=e.target.closest&&e.target.closest('.my-x');if(x)return;
    if(fired&&e.target.closest&&e.target.closest('.my-tile')){e.preventDefault();e.stopPropagation();fired=false;return}
    if($('.my-tile.my-xon')){e.preventDefault();e.stopPropagation();myXOff()}},true);
  document.addEventListener('contextmenu',e=>{const t=e.target.closest&&e.target.closest('.my-tile');if(!t)return;e.preventDefault();show(t)},true);
  addEventListener('hashchange',myXOff);addEventListener('scroll',()=>{clear();if($('.my-tile.my-xon'))myXOff()},{passive:true})})();
function myGenresSec(){
  return sec('Made by you','Only you see these',`<div class="gt-grid my-grid">${ST.my.map(myTile).join('')}<button class="gt-tile my-new" data-a="mynew" style="--i:${ST.my.length}"><span class="my-plus">${I('plus')}</span><span class="tx"><b>New genre</b><small>Pick creators, like a playlist</small></span></button></div>`)}

/* ---------- new genre / new sub-genre (name first, then the creator picker) ---------- */
function myNewHTML(){const m=U.myn;const ok=m.n.trim();
  return `<div class="shd"><div class="t"><h3>${m.kind==='s'?`New sub-genre in ${esc(G[m.g].n)}`:'New genre'}</h3><p>${m.kind==='s'?'Then pick its creators. It sits next to the others.':'Name it, then add creators.'}</p></div></div>
  <label class="field">${I('edit')}<input id="myn" value="${esc(m.n)}" placeholder="${m.kind==='s'?'Name, like “Roman roads”':'Name, like “Psych rock”'}" autocomplete="off" autofocus maxlength="40"></label>
  ${m.kind==='s'?'':`<div class="lab">Colour</div><div class="my-dots">${MYCOL.map(c=>`<button data-a="mycol" data-id="${c}" style="--dc:${c}" aria-pressed="${m.c===c}" aria-label="Colour"></button>`).join('')}</div>
  <div class="lab">Start from (optional)</div><div class="gch">${PD.genres.map(x=>`<button class="sub" data-a="myfrom" data-id="${x.id}" aria-pressed="${m.from===x.id}">${gdot(x.id)}${x.n}</button>`).join('')}</div>
  <p class="note" style="padding:2px 17px 0">Only helps the suggestions. Your genre stays separate.</p>`}
  <div class="sft"><button class="btn" data-a="close">Cancel</button><button class="btn w" id="mygo" data-a="mynext"${ok?'':' disabled style="opacity:.45"'}>Next: add creators</button></div>`}
function myNewState(){const b=$('#mygo');if(!b)return;const ok=U.myn.n.trim();b.disabled=!ok;b.style.opacity=ok?'':'.45'}

/* ---------- the creator picker ---------- */
let myPollT=0;
function pgMyEdit(id){const t=myTgt(id);if(!t)return nope();
  U.myq=U.myq||'';U.myNew=U.myNew||'';if(U.myFor!==id){U.myFor=id;U.myL=null;U.myWant=false;U.mySeen=new Set()}
  const sub=t.kind==='s',backTo=sub?`#g/${t.o.g}/${t.id}`:`#my/${t.id}`;
  return `<div class="my-ed" style="--gc:${t.c}"><div class="my-bar">${back(backTo)}<button class="t" data-a="myren" data-id="${id}"><small>${sub?`Your sub-genre in ${esc(G[t.o.g].n)}`:'Your genre'}</small><b>${esc(t.n)}</b></button><button class="btn w sm" data-a="mydone" data-id="${id}">Done</button></div>
  <div class="my-pk" id="mypk">${myPicked(t)}</div>
  <label class="field my-q">${I('search')}<input id="myq" type="search" value="${esc(U.myq)}" placeholder="Search any YouTube creator" autocomplete="off"></label>
  <div id="myrs">${myRes(t)}</div>
  ${sub?`<details class="my-more"${t.o.w?' open':''}><summary>More options${I('chevD')}</summary><div class="lab">Only videos about…</div><label class="field">${I('search')}<input id="myw" value="${esc(t.o.w||'')}" placeholder="roman, rome, empire" autocomplete="off"></label><p class="note" style="padding:0 17px">Any word counts. Empty takes every video from these creators.</p></details>`:''}</div>`}
function myPicked(t){const cs=t.cs.map(id=>CID[id]).filter(Boolean),nw=U.myNew;U.myNew='';
  if(!cs.length)return `<p class="my-pk0">${t.kind==='s'?'Pick creators for this sub-genre.':'Add creators. Suggestions follow from your picks.'}</p>`;
  return `<div class="my-pkr">${cs.slice().reverse().map(c=>`<button class="my-p${nw===c.id?' in':''}" data-a="myrm" data-id="${c.id}" aria-label="Remove ${esc(c.n)}"><span class="my-pa">${avi(c,52)}<i>${I('x')}</i>${mySlop(c)?'<em></em>':''}</span><span class="my-pn">${esc(c.short)}</span></button>`).join('')}</div>`}
function myRow(c,t,why,i){const on=t.cs.includes(c.id),sl=mySlop(c),place=!c.unk&&G[c.g]?(c.g===t.from&&subName(c.g,c.s)?subName(c.g,c.s):`${G[c.g].n}${subName(c.g,c.s)?' › '+subName(c.g,c.s):''}`):'';
  const meta=sl?`<span class="my-sl">Likely slop</span>${mySlopWhy(c)?' · '+esc(mySlopWhy(c)):''}`:[why,mySu(c),why?'':place].filter(Boolean).map(x=>x===why?x:esc(x)).join(' · ');
  return `<div class="my-r" data-cid="${c.id}" style="--i:${i}"><a href="#c/${c.id}" class="my-ra">${avi(c,40)}</a><div class="t"><b>${esc(c.n)}</b><small>${meta||'&nbsp;'}</small></div><button class="my-add" data-a="mytog" data-id="${c.id}" aria-pressed="${on}" aria-label="${on?'Remove':'Add'} ${esc(c.n)}">${I('plus')}${I('check')}</button></div>`}
function myRes(t){const q=(U.myq||'').trim();
  if(q.length>=2){const ws=words(q).map(wre),loc=CHS.filter(c=>ws.every(r=>r.test(c.n))).sort((a,b)=>(b.v==='p')-(a.v==='p')||b.su-a.su).slice(0,4);
    const o=csSearch(q),seen=new Set(loc.map(c=>c.id)),yt=o.l.map(x=>{const c=x.c,k=x.check;if(c.v==='u'&&k&&k.verdict){c.v=k.verdict==='passed'?'p':'r';c.vd=k.verdict;if(c.unk&&!c.gg&&!userG(c.id)&&k.g&&G[k.g]&&k.g_sure!==false){c.g=c.gg=k.g;c.s=k.s||''}}return c}).filter(c=>!seen.has(c.id)&&!ST.mut.includes(c.id));
    const l=[...loc,...yt];if(o.st==='loading')myPoll();
    return l.length?`<div class="my-lst">${l.map((c,i)=>myRow(c,t,'',i)).join('')}</div>${o.st==='loading'?'<p class="my-wait"><i></i>Searching YouTube…</p>':''}`
      :o.st==='loading'?'<p class="my-wait"><i></i>Searching YouTube…</p>':`<p class="note" style="padding:14px 4px">No creators found for “${esc(q)}”.</p>`}
  const s=myList(t);
  return `<div class="my-sug"><div class="my-sh">${I('spark')}<b>${t.cs.length?'These might fit too':t.from&&G[t.from]?`Popular in ${esc(G[t.from].n)}`:'Start with a search'}</b>${t.cs.length?`<button data-a="myref">Refresh</button>`:''}</div>${s.wait?'<p class="my-wait"><i></i>Finding creators like your picks…</p>':''}
  ${s.l.length?`<div class="my-lst">${s.l.map(([c,why],i)=>myRow(c,t,why,i)).join('')}</div>`:''}${!s.l.length&&!s.wait?`<p class="note" style="padding:4px 0 12px">${t.cs.length?'Nothing new to suggest. Try a search.':'Search for a creator you like and the suggestions start.'}</p>`:''}</div>`}
// Suggestions for a genre you make: ranked by how many of your picks each one is like (YouTube's "channels like
// this one"), then our catalog's creators in the same sub-genre as a pick. Only your real picks count: the old
// "reach further" pool (channels like the suggestions) made "Like 3 of your picks" out of one pick and pulled in
// creators nobody asked for (GitHub #31, #32). The list on screen stays put while lookups finish; it changes once,
// when you press Refresh (or when your first pick's lookup is in), never every 0.7 s (#32).
function mySugs(t){const picks=t.cs.map(id=>CID[id]).filter(Boolean),sc={},by={},no=new Set([...t.cs,...ST.mut]);let busy=false;
  // a pick's own side channels (its clips, its Top Videos, its Spanish dub) and YouTube's auto-made Topic channels
  // aren't new creators
  const side=(c,p)=>{const a=(c.n||'').toLowerCase(),b=(p.short||p.n||'').toLowerCase();return(b.length>3&&a.includes(b))||/ - topic$|\btop videos\b|\bclips\b|\bhighlights\b|\bfan ?page\b/i.test(c.n||'')};
  const add=(c,w,p)=>{if(!c||no.has(c.id)||c.id===p.id||side(c,p))return;sc[c.id]=(sc[c.id]||0)+w;(by[c.id]=by[c.id]||new Set()).add(p.short)};
  const from=(p,w)=>{const o=simCh(p);if(o.st==='loading')busy=true;const n=o.l.length||1;o.l.forEach((c,i)=>add(c,w*(1+.4*(1-i/n)),p));
    if(!p.unk&&G[p.g]&&p.s)PASS().filter(c=>c.g===p.g&&c.s===p.s).sort((a,b)=>b.su-a.su).slice(0,6).forEach(c=>add(c,.3*w,p))};
  picks.slice(-15).forEach(p=>from(p,1));
  // no picks yet: the genre you started from, its most followed creators
  if(!picks.length&&t.from&&G[t.from])PASS().filter(c=>c.g===t.from||inGx(c,t.from)).sort((a,b)=>b.su-a.su).slice(0,30).forEach((c,i)=>{if(no.has(c.id))return;sc[c.id]=1-i*.001;by[c.id]=by[c.id]||new Set()});
  // checked and passed counts for a little, likely slop against
  for(const id in sc){const c=CID[id];sc[id]*=c.v==='p'?1.2:c.v==='r'?.6:1;if(!c.unk&&t.from&&(c.g===t.from||inGx(c,t.from)))sc[id]+=.15}
  const all=Object.keys(sc).sort((a,b)=>sc[b]-sc[a]||(CID[b].su||0)-(CID[a].su||0));
  const why=id=>{const w=[...(by[id]||[])];return !picks.length||!w.length?'':w.length===1?`Like ${esc(w[0])}`:w.length===2?`Like ${esc(w[0])} and ${esc(w[1])}`:`Like ${w.length} of your picks`};
  return{busy,all,why,n:picks.length}}
const MYN=14;
// the list on screen is made again only on Refresh, when there is none yet, or when the first pick comes in; while
// the lookups for that are still out (6 s at most) the old list stays and a line says so
function myList(t){const s=mySugs(t),L=U.myL,mine=!!(L&&L.for===t.id);let wait=false;
  if(!mine||U.myWant||(L.n===0&&s.n>0)){
    if(s.busy&&Date.now()-(U.myWaitAt||(U.myWaitAt=Date.now()))<6000)wait=true;
    else{const seen=U.mySeen||(U.mySeen=new Set());if(!U.myWant)seen.clear();
      let ids=s.all.filter(x=>!seen.has(x)).slice(0,MYN);if(ids.length<MYN){seen.clear();ids.push(...s.all.filter(x=>!ids.includes(x)).slice(0,MYN-ids.length))}
      U.myL={for:t.id,n:s.n,ids,why:Object.fromEntries(ids.map(id=>[id,s.why(id)]))};U.myWant=false;U.myWaitAt=0}}
  if(wait)myPoll();
  const l=U.myL&&U.myL.for===t.id?U.myL.ids.map(id=>[CID[id],U.myL.why[id]||'']).filter(x=>x[0]&&!ST.mut.includes(x[0].id)):[];
  // a creator with no subscriber number (YouTube's "channels like this" leave it out): looked up, filled in place (#30)
  l.forEach(([c])=>{if(c.unk&&!c.su&&/^UC[\w-]{22}$/.test(c.id))liveCh(c)});
  return{wait,l,all:s.all}}
function mySuFill(c){if(cur[0]!=='mye'||!c||!c.su||(U.myq||'').trim())return;const t=myTgt(cur[1]);if(!t)return;
  const d=document.createElement('div');d.innerHTML=myRow(c,t,(U.myL&&U.myL.why[c.id])||'',0);const n=d.querySelector('small');
  $$(`#myrs .my-r[data-cid="${c.id}"] small`).forEach(sm=>{if(n)sm.innerHTML=n.innerHTML});
  // the rows on screen are the list as it stands: remember the filled-in version, so the next paint leaves them be
  const L=U.myL,on=$$('#myrs .my-r').map(r=>r.dataset.cid).join();
  if(L&&L.for===t.id&&!U.myWant&&!$('#myrs .my-wait')&&on===L.ids.filter(id=>CID[id]&&!ST.mut.includes(id)).join())mySig=myRes(t)}
{const _cr=crRefresh;crRefresh=c=>{_cr(c);mySuFill(c)}}
function myPoll(){if(myPollT)return;myPollT=setTimeout(()=>{myPollT=0;myPaint()},700)}
// redraw only what changed, so typing and scrolling are never interrupted
let mySig='',myPkSig='';
function myPaint(){
  if(cur[0]==='mye'){const t=myTgt(cur[1]);if(!t)return;const r=$('#myrs');if(r){const h=myRes(t);if(h!==mySig){mySig=h;r.innerHTML=h}}
    const p=$('#mypk');if(p){const h=myPicked(t);if(h!==myPkSig){myPkSig=h;p.innerHTML=h}}}
  else if(cur[0]==='genres')ST.my.forEach(m=>{const el=$(`.my-tile[href="#my/${m.id}"]`);if(!el||el.querySelector('img:not(.av)'))return;const a=myArt(m);if(!a)return;
    const im=document.createElement('img');im.alt='';im.src=img(a);im.className='my-in';el.prepend(im);el.classList.add('my-art')})
  else if(cur[0]==='my'||cur[0]==='myo'||(cur[0]==='g'&&cur[2]&&ST.custom.some(x=>x.id===cur[2]))){const y=scrollY;route(false);scrollTo(0,y)}
  else if(cur[0]==='g'&&Object.keys(ST.cx||{}).some(id=>plIn(id,cur[1])))plPaint()}
function myTogEl(id,on){$$(`#myrs [data-a=mytog][data-id="${id}"]`).forEach(b=>{b.setAttribute('aria-pressed',on);b.setAttribute('aria-label',(on?'Remove ':'Add ')+(CID[id]?CID[id].n:''))})}

/* ---------- your genre's page ---------- */
function pgMy(id,sid){const m=myG(id);if(!m)return nope();
  const s=sid&&m.subs.find(x=>x.id===sid);if(sid&&!s)return nope();
  const cs=(s?s.cs:m.cs).map(x=>CID[x]).filter(Boolean),vs=myVids(cs.map(c=>c.id),s&&s.w),o=myFeed(m.cs);
  const art=vs.slice().sort((a,b)=>b.views-a.views)[0],n=U.gmore?vs.length:24,onHome=m.home!==0;
  return `<section class="gn-hero my-hero" style="--gc:${m.c}">${art?`<img src="${img(art.id)}" alt="">`:''}<div class="gn-in"><a class="crumb" href="#genres">${I('chevL')}Genres</a><h1>${esc(m.n)}</h1><p><span class="my-yt">Yours</span>${plural(m.cs.length,'creator')}${m.subs.length?' · '+plural(m.subs.length,'sub-genre'):''}</p>
  <div class="acts"><a class="btn w" href="#mye/${m.id}">${I('plus')}Add creators</a><a class="btn" href="#myo/${m.id}">${I('list')}Organise</a><button class="btn" data-a="myhome" data-id="${m.id}">${I(onHome?'check':'home')}${onHome?'On Home':'Add to Home'}</button><button class="btn ic" data-a="mymenu" data-id="${m.id}" aria-label="More">${I('more')}</button></div></div></section>
  <div class="gn-chips"><a class="chip" href="#my/${m.id}" aria-pressed="${!s}">All</a>${m.subs.map(x=>`<a class="chip" href="#my/${m.id}/${x.id}" aria-pressed="${s===x}">${esc(x.n)}<span class="n">${x.cs.length}</span></a>`).join('')}<a class="chip add" href="#myo/${m.id}/new">${I('plus')}Sub-genre</a></div>
  ${cs.length?`<div class="stripw s0" style="margin-top:14px"><div class="strip">${cs.map(c=>`<a class="ca" href="#c/${c.id}" title="${esc(c.n)}"><span class="ring${mySlop(c)?' my-rs':''}">${avi(c,54)}</span><span class="nm">${esc(c.short)}</span></a>`).join('')}</div></div>`:''}
  ${vs.length?`<div class="cards my-cards">${vs.slice(0,n).map(v=>card(v,{slop:mySlop(v.c)})).join('')}</div>${vs.length>n?`<div class="more"><button class="btn" data-a="gmore">Show ${vs.length-n} more</button></div>`:''}`
    :o.st==='loading'?`<div class="cards my-cards gf-sk">${'<div class="gf-sk1"><i></i><b></b><b></b></div>'.repeat(4)}</div>`
    :`<div class="emptyb"><b>${cs.length?'No videos yet':'No creators yet'}</b>${cs.length?'Their newest videos show up here.':`<a class="btn w" href="#mye/${m.id}">Add creators</a>`}</div>`}`}
function myMenuHTML(m){return `<div class="shd"><span class="my-dot" style="--dc:${m.c}"></span><div class="t"><h3>${esc(m.n)}</h3><p>${plural(m.cs.length,'creator')}</p></div></div>
  <div class="sg"><button class="it" data-a="myren" data-id="${m.id}">${I('edit')}<span class="tx">Rename</span></button>
  <div class="lab">Colour</div><div class="my-dots">${MYCOL.map(c=>`<button data-a="mycol2" data-id="${m.id}|${c}" style="--dc:${c}" aria-pressed="${m.c===c}" aria-label="Colour"></button>`).join('')}</div>
  <button class="it danger" data-a="mydel" data-id="${m.id}">${I('trash')}<span class="tx">Delete genre<small>The creators stay where else you have them</small></span></button></div>`}

/* ---------- organise: sub-genres, and which creators go where ---------- */
function pgMyOrg(id,a){const m=myG(id);if(!m)return nope();
  if(a==='new'&&!U.myOrgNew){U.myOrgNew=1;setTimeout(()=>{U.myOrgNew=0;history.replaceState(null,'','#myo/'+id);if(cur[0]==='myo')A.mysubnew(null,id)},380)}
  const inSub=new Set(m.subs.flatMap(s=>s.cs)),loose=m.cs.filter(c=>!inSub.has(c));
  const row=cid=>{const c=CID[cid];return c?`<div class="my-or" data-cid="${cid}"><span class="my-h" aria-label="Drag">${I('drag')}</span>${avi(c,30)}<div class="t"><b>${esc(c.n)}</b>${mySlop(c)?'<small><span class="my-sl">Likely slop</span></small>':''}</div><button class="my-mv" data-a="mymove" data-id="${cid}">Move</button></div>`:''};
  const grp=(s,i)=>`<div class="my-grp" data-sid="${s?s.id:''}" style="--i:${i}"><div class="my-gh"><b>${s?esc(s.n):'Not sorted'}</b><small>${(s?s.cs:loose).length}</small>${s?`${s.w?`<span class="my-w">${I('search')}${esc(s.w)}</span>`:''}<button class="ib" data-a="mysubm" data-id="${s.id}" aria-label="More">${I('more')}</button>`:''}</div>${(s?s.cs:loose).map(row).join('')||`<p class="my-drop">${s?'Drag creators here, or tap Move':'Everyone is sorted'}</p>`}</div>`;
  return `<div class="my-ed my-org" style="--gc:${m.c}"><div class="my-bar">${back('#my/'+id)}<div class="t"><small>${esc(m.n)}</small><b>Organise</b></div><a class="btn w sm" href="#my/${id}">Done</a></div>
  <div class="gn-chips my-och">${m.subs.map(s=>`<button class="chip" data-a="myjump" data-id="${s.id}">${esc(s.n)}<span class="n">${s.cs.length}</span></button>`).join('')}<button class="chip add" data-a="mysubnew" data-id="${id}">${I('plus')}Sub-genre</button></div>
  ${m.cs.length?'':`<div class="emptyb"><b>No creators yet</b><a class="btn w" href="#mye/${id}">Add creators</a></div>`}
  ${m.subs.map(grp).join('')}${m.cs.length?grp(null,m.subs.length):''}</div>`}
function myMoveTo(m,cid,sid){m.subs.forEach(s=>{s.cs=s.cs.filter(x=>x!==cid)});if(sid){const s=m.subs.find(x=>x.id===sid);if(s)s.cs.push(cid)}save()}
// drag a creator by its handle onto another sub-genre
let myDrag=null;
document.addEventListener('pointerdown',e=>{const h=e.target.closest('.my-h');if(!h||cur[0]!=='myo')return;const r=h.closest('.my-or');if(!r)return;e.preventDefault();
  const b=r.getBoundingClientRect(),gh=r.cloneNode(true);gh.className='my-or my-ghost';gh.style.cssText=`left:${b.left}px;top:${b.top}px;width:${b.width}px`;document.body.appendChild(gh);r.classList.add('my-gone');
  myDrag={r,gh,cid:r.dataset.cid,dy:e.clientY-b.top,y0:b.top,over:null};try{h.setPointerCapture(e.pointerId)}catch(x){}});
document.addEventListener('pointermove',e=>{if(!myDrag)return;const d=myDrag;d.gh.style.top=(e.clientY-d.dy)+'px';
  const g=document.elementsFromPoint(e.clientX,e.clientY).map(x=>x.closest&&x.closest('.my-grp')).find(Boolean)||null;
  if(g!==d.over){if(d.over)d.over.classList.remove('over');d.over=g;if(g)g.classList.add('over')}
  if(e.clientY<70)scrollBy(0,-12);else if(e.clientY>innerHeight-70)scrollBy(0,12)});
const myDrop=()=>{if(!myDrag)return;const d=myDrag;myDrag=null;d.gh.remove();d.r.classList.remove('my-gone');if(d.over)d.over.classList.remove('over');
  const m=myG(cur[1]);if(m&&d.over){const sid=d.over.dataset.sid,was=(m.subs.find(s=>s.cs.includes(d.cid))||{}).id||'';if(sid!==was){myMoveTo(m,d.cid,sid);const y=scrollY;route(false);scrollTo(0,y);const n=$(`.my-or[data-cid="${d.cid}"]`);if(n)n.classList.add('my-land')}}};
document.addEventListener('pointerup',myDrop);document.addEventListener('pointercancel',myDrop);

/* ---------- "Add to a genre" (channel page, a video's menu): yours first ---------- */
function myAddSec(cid){const c=CID[cid];if(!c)return '';
  const mine=ST.my.map(m=>{const on=m.cs.includes(cid);return `<button class="it" role="checkbox" aria-checked="${on}" data-a="myadd" data-id="${m.id}|${cid}"><span class="my-dot" style="--dc:${m.c}"></span><span class="tx">${esc(m.n)}<small>${plural(m.cs.length,'creator')}</small></span><span class="chkb">${I('check')}</span></button>${on&&m.subs.length?`<div class="gch my-subs">${m.subs.map(s=>`<button class="sub" data-a="myadds" data-id="${m.id}|${s.id}|${cid}" aria-pressed="${s.cs.includes(cid)}">${esc(s.n)}</button>`).join('')}</div>`:''}`}).join('');
  const cus=ST.custom.map(x=>`<button class="it" role="checkbox" aria-checked="${x.cs.includes(cid)}" data-a="myaddc" data-id="${x.id}|${cid}">${gdot(x.g)}<span class="tx">${esc(G[x.g]?G[x.g].n:'')} › ${esc(x.n)}<small>Your sub-genre</small></span><span class="chkb">${I('check')}</span></button>`).join('');
  const gHere=c.unk?(c.gg||''):c.g;
  return `${mine||cus?`<div class="lab">Yours</div><div class="sg">${mine}${cus}</div>`:''}
  <div class="sg"><button class="it my-acc" data-a="mynew" data-id="${cid}">${I('plus')}<span class="tx">New genre with ${esc(c.short)}</span></button>${G[gHere]?`<button class="it my-acc" data-a="mysub" data-id="${gHere}|${cid}">${I('plus')}<span class="tx">New sub-genre in ${esc(G[gHere].n)}</span></button>`:''}</div>`}

/* ---------- actions ---------- */
Object.assign(A,{
  mynew(el,cid){U.myn={kind:'g',n:'',c:MYCOL[ST.my.length%MYCOL.length],from:cid&&CID[cid]&&!CID[cid].unk?CID[cid].g:'',cid:cid||''};const f=()=>openSheet(myNewHTML(),null,'dlg');sheetOn?closeThen(f):f()},
  mysub(el,v){const[g,cid]=String(v||'').split('|');const gid=G[g]?g:(cur[0]==='g'&&G[cur[1]]?cur[1]:PD.genres[0].id);U.myn={kind:'s',g:gid,n:'',cid:cid||''};const f=()=>openSheet(myNewHTML(),null,'dlg');sheetOn?closeThen(f):f()},
  mycol(el,c){U.myn.c=c;$$('.my-dots [data-a=mycol]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.id===c))},
  myfrom(el,g){U.myn.from=U.myn.from===g?'':g;$$('[data-a=myfrom]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.id===U.myn.from))},
  mynext(){const m=U.myn;if(!m||!m.n.trim())return;let id;const cs=m.cid?[m.cid]:[];if(m.cid)myKeep(CID[m.cid]);
    if(m.kind==='s'){id=myNid('u');ST.custom.push({id,g:m.g,n:m.n.trim(),cs,w:''});if(!ST.sfol.includes(m.g+'/'+id))ST.sfol.push(m.g+'/'+id)}
    else{id=myNid('m');ST.my.push({id,n:m.n.trim(),c:m.c,cs,subs:[],from:m.from||'',home:1,at:Date.now()})}
    save();U.myn=null;U.myq='';U.myL=null;closeThen(()=>go('#mye/'+id))},
  mytog(el,cid){const t=myTgt(cur[1]),c=CID[cid];if(!t||!c)return;const i=t.cs.indexOf(cid);
    if(i>=0){t.cs.splice(i,1);if(t.kind==='g')t.o.subs.forEach(s=>{s.cs=s.cs.filter(x=>x!==cid)});myForget(cid);U.myNew=''}
    else{t.cs.push(cid);myKeep(c);myCheck(c);U.myNew=cid;simCh(c)}
    save();myTogEl(cid,i<0);const p=$('#mypk');if(p){p.innerHTML=myPkSig=myPicked(t);const r=p.querySelector('.my-pkr');if(r)r.scrollLeft=0}
    if(!(U.myq||'').trim())setTimeout(()=>{if(cur[0]==='mye')myPaint()},450)},
  myrm(el,cid){const t=myTgt(cur[1]);if(!t)return;const b=el;b.classList.add('out');setTimeout(()=>{const i=t.cs.indexOf(cid);if(i<0)return;t.cs.splice(i,1);if(t.kind==='g')t.o.subs.forEach(s=>{s.cs=s.cs.filter(x=>x!==cid)});myForget(cid);U.myNew='';save();myTogEl(cid,false);myPaint()},180)},
  myref(){const t=myTgt(cur[1]);if(!t)return;
    const seen=U.mySeen||(U.mySeen=new Set());(U.myL&&U.myL.for===t.id?U.myL.ids:[]).forEach(x=>seen.add(x));U.myWant=true;U.myWaitAt=0;const r=$('#myrs');if(r)r.classList.add('my-fade');setTimeout(()=>{myPaint();if(r)r.classList.remove('my-fade')},160)},
  mydone(el,id){const t=myTgt(id);if(!t)return;U.myq='';U.myL=null;
    if(t.kind==='s'){go(`#g/${t.o.g}/${t.id}`);return}
    if(!t.cs.length){ST.my=ST.my.filter(x=>x.id!==id);save();go('#genres');say(`“${t.n}” needs a creator, so it wasn’t kept`);return}
    go('#my/'+id)},
  myren(el,id){const t=myTgt(id);if(!t)return;const f=()=>openSheet(nameSheet('Rename',t.n,'myrendo').replace('Playlist name','Name'),null,'dlg');U.myRen=id;sheetOn?closeThen(f):f()},
  myrendo(){const t=myTgt(U.myRen),i=$('#nm');if(!t||!i||!i.value.trim())return;t.o.n=i.value.trim().slice(0,40);save();closeThen(()=>{const y=scrollY;route(false);scrollTo(0,y)})},
  myhome(el,id){const m=myG(id);if(!m)return;m.home=m.home===0?1:0;save();const y=scrollY;route(false);scrollTo(0,y);say(m.home?'It’s on your Home':'Off your Home')},
  mymenu(el,id){const m=myG(id);if(m)openSheet(myMenuHTML(m),el)},
  mycol2(el,v){const[id,c]=v.split('|'),m=myG(id);if(!m)return;m.c=c;save();resheet(myMenuHTML(m));const h=$('.my-hero');if(h)h.style.setProperty('--gc',c)},
  myx(el,id){const i=ST.my.findIndex(x=>x.id===id),m=ST.my[i];if(!m)return;ST.my.splice(i,1);save();const y=scrollY;re();scrollTo(0,y);say(`Deleted “${m.n}”`,()=>{ST.my.splice(i,0,m);save();const y2=scrollY;re();scrollTo(0,y2)})},
  mydel(el,id){const i=ST.my.findIndex(x=>x.id===id),m=ST.my[i];if(!m)return;closeThen(()=>confirmSheet(`Delete “${esc(m.n)}”?`,'Only your genre goes. The creators stay on YouTube and anywhere else you put them.','Delete',()=>{ST.my.splice(i,1);save();go('#genres');say(`Deleted “${m.n}”`,()=>{ST.my.splice(i,0,m);save();go('#my/'+m.id)})}))},
  mysubnew(el,id){const m=myG(id||cur[1]);if(!m)return;U.mySub={m:m.id,edit:''};openSheet(nameSheet('New sub-genre','','mysubdo','Inside '+esc(m.n)).replace('Playlist name','Name, like “Live sessions”'),null,'dlg')},
  mysubdo(){const m=myG(U.mySub&&U.mySub.m),i=$('#nm');if(!m||!i||!i.value.trim())return;const n=i.value.trim().slice(0,40);
    if(U.mySub.edit){const s=m.subs.find(x=>x.id===U.mySub.edit);if(s)s.n=n}else m.subs.push({id:myNid('s'),n,cs:[],w:''});save();closeThen(()=>{const y=scrollY;route(false);scrollTo(0,y)})},
  mysubm(el,sid){const m=myG(cur[1]),s=m&&m.subs.find(x=>x.id===sid);if(!s)return;U.mySub={m:m.id,edit:sid};
    openSheet(`<div class="shd"><div class="t"><h3>${esc(s.n)}</h3><p>${plural(s.cs.length,'creator')}</p></div></div><div class="sg"><button class="it" data-a="mysubren">${I('edit')}<span class="tx">Rename</span></button><button class="it" data-a="mysubw">${I('search')}<span class="tx">Only videos about…<small>${s.w?esc(s.w):'Every video from these creators'}</small></span></button><button class="it danger" data-a="mysubdel">${I('trash')}<span class="tx">Delete sub-genre<small>Its creators go back to Not sorted</small></span></button></div>`,el)},
  mysubren(){const m=myG(U.mySub.m),s=m&&m.subs.find(x=>x.id===U.mySub.edit);if(!s)return;closeThen(()=>openSheet(nameSheet('Rename sub-genre',s.n,'mysubdo').replace('Playlist name','Name'),null,'dlg'))},
  mysubw(){const m=myG(U.mySub.m),s=m&&m.subs.find(x=>x.id===U.mySub.edit);if(!s)return;closeThen(()=>openSheet(`<div class="shd"><div class="t"><h3>Only videos about…</h3><p>Any word counts. Empty takes every video.</p></div></div><label class="field">${I('search')}<input id="nm" value="${esc(s.w||'')}" placeholder="live, session" autocomplete="off" autofocus></label><div class="sft"><button class="btn" data-a="close">Cancel</button><button class="btn w" data-a="mysubwdo">Save</button></div>`,null,'dlg'))},
  mysubwdo(){const m=myG(U.mySub.m),s=m&&m.subs.find(x=>x.id===U.mySub.edit),i=$('#nm');if(!s||!i)return;s.w=i.value.trim();save();closeThen(()=>{const y=scrollY;route(false);scrollTo(0,y)})},
  mysubdel(){const m=myG(U.mySub.m),i=m?m.subs.findIndex(x=>x.id===U.mySub.edit):-1;if(i<0)return;const s=m.subs[i];m.subs.splice(i,1);save();closeThen(()=>{const y=scrollY;route(false);scrollTo(0,y);say(`Deleted “${s.n}”`,()=>{m.subs.splice(i,0,s);save();route(false)})})},
  mymove(el,cid){const m=myG(cur[1]);if(!m)return;const now=(m.subs.find(s=>s.cs.includes(cid))||{}).id||'',c=CID[cid];
    openSheet(`<div class="shd">${avi(c,36)}<div class="t"><h3>Move ${esc(c.short)}</h3><p>To another sub-genre of ${esc(m.n)}</p></div></div><div class="sg">${m.subs.map(s=>`<button class="it" role="radio" aria-checked="${now===s.id}" data-a="mymvdo" data-id="${cid}|${s.id}">${I('list')}<span class="tx">${esc(s.n)}</span>${now===s.id?I('check'):''}</button>`).join('')}<button class="it" data-a="mymvdo" data-id="${cid}|">${I('grid')}<span class="tx">Not sorted</span>${now?'':I('check')}</button><button class="it my-acc" data-a="mymvnew" data-id="${cid}">${I('plus')}<span class="tx">New sub-genre</span></button></div><div class="sg"><button class="it danger" data-a="mymvrm" data-id="${cid}">${I('x')}<span class="tx">Remove from ${esc(m.n)}</span></button></div>`,el)},
  mymvdo(el,v){const[cid,sid]=v.split('|'),m=myG(cur[1]);if(!m)return;myMoveTo(m,cid,sid);closeThen(()=>{const y=scrollY;route(false);scrollTo(0,y);const n=$(`.my-or[data-cid="${cid}"]`);if(n)n.classList.add('my-land')})},
  mymvnew(el,cid){const m=myG(cur[1]);if(!m)return;U.mySub={m:m.id,edit:'',cid};closeThen(()=>openSheet(nameSheet('New sub-genre','','mysubmv','Inside '+esc(m.n)).replace('Playlist name','Name'),null,'dlg'))},
  mysubmv(){const m=myG(U.mySub.m),i=$('#nm');if(!m||!i||!i.value.trim())return;const s={id:myNid('s'),n:i.value.trim().slice(0,40),cs:[],w:''};m.subs.push(s);myMoveTo(m,U.mySub.cid,s.id);closeThen(()=>{const y=scrollY;route(false);scrollTo(0,y)})},
  mymvrm(el,cid){const m=myG(cur[1]);if(!m)return;const i=m.cs.indexOf(cid),sub=m.subs.find(s=>s.cs.includes(cid));m.cs=m.cs.filter(x=>x!==cid);myMoveTo(m,cid,'');myForget(cid);save();
    closeThen(()=>{const y=scrollY;route(false);scrollTo(0,y);say('Removed',()=>{m.cs.splice(i,0,cid);if(sub)sub.cs.push(cid);myKeep(CID[cid]);save();route(false)})})},
  myjump(el,sid){const g=$(`.my-grp[data-sid="${sid}"]`);if(g){scrollTo({top:g.getBoundingClientRect().top+scrollY-110,behavior:'smooth'});g.classList.remove('flash');void g.offsetWidth;g.classList.add('flash')}},
  myadd(el,v){const[id,cid]=v.split('|'),m=myG(id),c=CID[cid];if(!m||!c)return;const i=m.cs.indexOf(cid);if(i>=0){m.cs.splice(i,1);myMoveTo(m,cid,'');myForget(cid)}else{m.cs.push(cid);myKeep(c);myCheck(c)}save();resheet(genSheet(cid))},
  myadds(el,v){const[id,sid,cid]=v.split('|'),m=myG(id);if(!m)return;const s=m.subs.find(x=>x.id===sid);if(!s)return;myMoveTo(m,cid,s.cs.includes(cid)?'':sid);resheet(genSheet(cid))},
  myaddc(el,v){const[id,cid]=v.split('|'),x=ST.custom.find(y=>y.id===id),c=CID[cid];if(!x||!c)return;const i=x.cs.indexOf(cid);if(i>=0){x.cs.splice(i,1);myForget(cid)}else{x.cs.push(cid);myKeep(c);myCheck(c)}save();resheet(genSheet(cid))},
});
document.addEventListener('input',e=>{const t=e.target;
  if(t.id==='myn'&&U.myn){U.myn.n=t.value;myNewState()}
  else if(t.id==='myq'){U.myq=t.value;clearTimeout(myPaint.t);const q=t.value.trim();myPaint.t=setTimeout(()=>{if(q.length>=2)csSearch(q);myPaint()},q?320:0)}
  else if(t.id==='myw'){const x=ST.custom.find(y=>y.id===cur[1]);if(x){x.w=t.value.trim();save()}}});
document.addEventListener('keydown',e=>{if(e.key!=='Enter')return;const id=e.target.id;
  if(id==='myn'){e.preventDefault();A.mynext()}else if(id==='myq'){e.preventDefault();e.target.blur()}});
// a page opened straight on one of these routes rendered before this file loaded
if(['my','mye','myo'].includes(cur[0])||cur[0]==='genres'||cur[0]==='g')route(false);
