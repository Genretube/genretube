const $=(s,r=document)=>r.querySelector(s),$$=(s,r=document)=>[...r.querySelectorAll(s)];
const P={qnext:'<path d="M6 5.5 15 12l-9 6.5zM18 5.5v13"/>',qadd:'<path d="M4 6.5h16M4 11.5h16M4 16.5h8M15.5 14.5v6l5-3z"/>',rev:'<path d="M7 20V4M4 7l3-3 3 3M17 4v16M14 17l3 3 3-3"/>',shorts:'<rect x="6.5" y="3" width="11" height="18" rx="3.5"/><path d="m10.5 9.3 4.2 2.7-4.2 2.7z" fill="currentColor"/>',user:'<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',search:'<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',tune:'<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>',plus:'<path d="M12 5v14M5 12h14"/>',check:'<path d="m5 12.5 4.5 4.5L19 7.5"/>',chevR:'<path d="m9.5 6 6 6-6 6"/>',chevL:'<path d="m14.5 6-6 6 6 6"/>',chevD:'<path d="m6 9.5 6 6 6-6"/>',x:'<path d="M6 6l12 12M18 6 6 18"/>',more:'<circle cx="12" cy="5.5" r="1.6" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.6" fill="currentColor" stroke="none"/><circle cx="12" cy="18.5" r="1.6" fill="currentColor" stroke="none"/>',bell:'<path d="M6 9a6 6 0 1 1 12 0c0 6 2.5 8 2.5 8h-17S6 15 6 9"/><path d="M10 20.5a2.2 2.2 0 0 0 4 0"/>',home:'<path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1z"/>',list:'<path d="M8 6h12M8 12h12M8 18h12"/><circle cx="4" cy="6" r=".8" fill="currentColor"/><circle cx="4" cy="12" r=".8" fill="currentColor"/><circle cx="4" cy="18" r=".8" fill="currentColor"/>',mute:'<path d="M11 5 6.5 9H3v6h3.5L11 19z"/><path d="m22 9-6 6M16 9l6 6"/>',later:'<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',pl:'<path d="M4 6h11M4 11h11M4 16h7"/><path d="M18 13v7M14.5 16.5h7"/>',share:'<path d="M14 5l6 6-6 6"/><path d="M20 11H10a6 6 0 0 0-6 6v2"/>',back:'<path d="M20 12H5M11 5l-7 7 7 7"/>',hist:'<path d="M3.5 12a8.5 8.5 0 1 0 2.6-6.1"/><path d="M3 4.5V9h4.5"/><path d="M12 8v4.5l3 1.8"/>',heart:'<path d="M12 20s-7.5-4.6-7.5-10A4.3 4.3 0 0 1 12 7.4 4.3 4.3 0 0 1 19.5 10c0 5.4-7.5 10-7.5 10z"/>',dl:'<path d="M12 4v11M7 10.5l5 5 5-5M5 20h14"/>',note:'<path d="M5 4h10l4 4v12H5z"/><path d="M14 4v5h5M8.5 13h7M8.5 16.5h5"/>',gear:'<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',phone:'<rect x="7" y="2.5" width="10" height="19" rx="2.5"/><path d="M11 18.5h2"/>',laptop:'<rect x="4.5" y="5" width="15" height="10.5" rx="1.5"/><path d="M2.5 19h19"/>',shield:'<path d="M12 3 5 6v5.5c0 4.4 3 8.2 7 9.5 4-1.3 7-5.1 7-9.5V6z"/><path d="m9 12 2.2 2.2L15.5 10"/>',shieldx:'<path d="M12 3 5 6v5.5c0 4.4 3 8.2 7 9.5 4-1.3 7-5.1 7-9.5V6z"/><path d="m9.5 9.5 5 5M14.5 9.5l-5 5"/>',up:'<path d="m6 14.5 6-6 6 6"/>',down:'<path d="m6 9.5 6 6 6-6"/>',play:'<path d="M7 4.5v15l12.5-7.5z" fill="currentColor"/>',shuffle:'<path d="M3 7h4l10 10h4M3 17h4l3-3M14 10l3-3h4M18 4l3 3-3 3M18 14l3 3-3 3"/>',edit:'<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="m13.5 6.5 4 4"/>',trash:'<path d="M4 7h16M9 7V4.5h6V7M6.5 7l1 13h9l1-13"/>',link:'<path d="M10 14a4.5 4.5 0 0 0 6.4 0l3-3a4.5 4.5 0 0 0-6.4-6.4l-1 1"/><path d="M14 10a4.5 4.5 0 0 0-6.4 0l-3 3a4.5 4.5 0 0 0 6.4 6.4l1-1"/>',ext:'<path d="M14 4h6v6M20 4l-8.5 8.5M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>',ok:'<circle cx="12" cy="12" r="8.5"/><path d="m8.5 12.3 2.5 2.5 4.6-5"/>',fail:'<circle cx="12" cy="12" r="8.5"/><path d="m9.2 9.2 5.6 5.6M14.8 9.2l-5.6 5.6"/>',warn:'<path d="M12 4 2.8 19.5h18.4z"/><path d="M12 10v4.5M12 17.2v.3"/>',info:'<circle cx="12" cy="12" r="8.5"/><path d="M12 11v5.5M12 7.8v.3"/>',na:'<circle cx="12" cy="12" r="8.5"/><path d="M8.5 12h7"/>',eye:'<path d="M2.5 12S6 5 12 5s9.5 7 9.5 7-3.5 7-9.5 7-9.5-7-9.5-7z"/><circle cx="12" cy="12" r="3"/>',eyeoff:'<path d="M3 3l18 18M10.6 5.1A9.7 9.7 0 0 1 12 5c6 0 9.5 7 9.5 7a17 17 0 0 1-3 3.8M6.4 6.4C3.9 8.1 2.5 12 2.5 12s3.5 7 9.5 7a9 9 0 0 0 4.3-1.1"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/>',grid:'<rect x="3.5" y="3.5" width="7" height="7" rx="1.8"/><rect x="13.5" y="3.5" width="7" height="7" rx="1.8"/><rect x="3.5" y="13.5" width="7" height="7" rx="1.8"/><rect x="13.5" y="13.5" width="7" height="7" rx="1.8"/>',quote:'<path d="M9.5 7H6a1 1 0 0 0-1 1v4h4.5v5M19 7h-3.5a1 1 0 0 0-1 1v4H19v5"/>',arrowUL:'<path d="M17 17 7 7M7 15V7h8"/>',fol:'<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0M19 8v6M16 11h6"/>',sub:'<path d="M4 6h16M4 12h10M4 18h6"/><circle cx="18" cy="16" r="3"/>',copy:'<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3"/>'};
const I=(k,a='')=>`<svg viewBox="0 0 24 24" aria-hidden="true"${a?' '+a:''}>${P[k]}</svg>`;
const VER='<svg class="ver" viewBox="0 0 24 24" aria-label="Verified"><circle cx="12" cy="12" r="10" fill="currentColor" stroke="none"/><path d="m7.6 12.2 3 3 5.8-6" stroke="#000" stroke-width="2.4"/></svg>';
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const TODAY=new Date(new Date().toDateString()+' 12:00');   // the real date: the catalog's build date made every age drift as the app got older
const DAYM=new Map(),days=p=>{let d=DAYM.get(p);if(d===undefined){d=Math.round((TODAY-new Date(p+'T12:00:00'))/864e5);DAYM.set(p,d)}return d};
// how long ago, the way YouTube says it: "17 hours ago", "9 days ago" (up to 13), "2 weeks ago", "3 months ago"
const agoD=d=>d<=0?'today':d<14?d+(d===1?' day ago':' days ago'):d<30?Math.floor(d/7)+' weeks ago':d<365?(d<60?'1 month ago':Math.floor(d/30)+' months ago'):(d<730?'1 year ago':Math.floor(d/365)+' years ago');
const ago=p=>p?agoD(days(p)):'';
const agoV=v=>{if(v.live)return '';if(v.at){const m=(Date.now()-v.at)/6e4;if(m<60)return Math.max(1,Math.round(m))+(Math.round(m)<=1?' minute ago':' minutes ago');if(m<1440){const h=Math.floor(m/60);return h+(h===1?' hour ago':' hours ago')}return agoD(Math.floor(m/1440))}return ago(v.pub)};
// "17 hours ago" -> when, to the hour (only for under two days: beyond that YouTube's own words are rounded)
const atFromAgo=a=>{const m=String(a||'').match(/(\d+)\s*(second|minute|hour|day)s?\s+ago/);if(!m)return 0;const ms={second:1e3,minute:6e4,hour:36e5,day:864e5}[m[2]]*+m[1];return ms<=2*864e5?Date.now()-ms:0};
const fN=n=>!n?'0':n>=1e9?(n/1e9).toFixed(1).replace('.0','')+'B':n>=1e6?(n/1e6).toFixed(n>=1e7?0:1).replace('.0','')+'M':n>=1e3?(n>=1e4?Math.round(n/1e3):(n/1e3).toFixed(1).replace('.0',''))+'K':''+n;
const nf=n=>Number(n).toLocaleString('en-US');
const clock=s=>{s=Math.round(s);const h=Math.floor(s/3600),m=Math.floor(s%3600/60),x=s%60;return(h?h+':'+String(m).padStart(2,'0'):m)+':'+String(x).padStart(2,'0')};
const hm=s=>{const q=Math.round(s/60),h=Math.floor(q/60),m=q%60;return h?`${h} h ${m} min`:`${m} min`};
const mb=n=>n>=1000?(n/1000).toFixed(1)+' GB':Math.round(n)+' MB';
// downloads on the phone (DlService): their pictures come from the phone, so they show with no connection
const PDL=!!(window.GTNative&&GTNative.dlStart),DLOK=new Set(PDL?(()=>{try{return JSON.parse(GTNative.dlList()).filter(x=>x.state==='done').map(x=>x.id)}catch(e){return[]}})():[]);
const YTI=id=>`https://i.ytimg.com/vi/${id}/hqdefault.jpg`,img=id=>DLOK.has(id)?`/dl/${id}/thumb.jpg`:ST&&ST.set&&ST.set.thumbs==='dearrow'?`https://dearrow-thumb.ajay.app/api/v1/getThumbnail?videoID=${id}`:YTI(id);
document.addEventListener('error',e=>{const el=e.target;if(el.tagName==='IMG'&&el.src.includes('dearrow-thumb')){const m=el.src.match(/videoID=([\w-]+)/);if(m)el.src=YTI(m[1])}},true);
const wide=()=>innerWidth>=1024;
const plural=(n,w)=>`${nf(n)} ${w}${n===1?'':'s'}`;
const fmtDate=p=>new Date(p+'T12:00:00').toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric'});

/* ---------- model (real catalog) ---------- */
const CHS=PD.ch,CID={};CHS.forEach(c=>{CID[c.id]=c;c.short=c.n.replace(/Kurzgesagt.*/,'Kurzgesagt').replace(' with Max Miller','')});
const V=(()=>{const all=PD.v.map(a=>({id:a[0],t:a[1],c:CHS[a[2]],dur:a[3],views:a[4],pub:a[5],s:a[6]}));
  // the same episode uploaded twice by one channel (video and podcast cut): list it once, the more-watched one
  // (the packed catalog says which rows those are, pack-data.py)
  if(PD.rep){const r=new Set(PD.rep);window.__VALL=all;return all.filter((v,i)=>!r.has(i))}
  const best=new Map(),key=v=>v.c.id+'|'+String(v.t).toLowerCase().replace(/\b(podcast|audio|full episode|remastered)\b/g,'').replace(/[^a-z0-9]+/g,'');
  const ks=all.map(key);all.forEach((v,i)=>{const b=best.get(ks[i]);if(!b||v.views>b.views)best.set(ks[i],v)});
  window.__VALL=all;return all.filter((v,i)=>best.get(ks[i])===v)})(),VID={};(window.__VALL||V).forEach(v=>VID[v.id]=v);
const G={};PD.genres.forEach(g=>{G[g.id]=g;g.S={};(g.hs||[]).forEach(s=>g.S[s.id]=s);g.subs.forEach(s=>g.S[s.id]=s)});   // hs: every sub-genre's name, also the ones too small to offer
const subName=(g,s)=>(G[g]&&G[g].S[s]||{}).n||'';
/* videos and channels from outside the catalog: YouTube search, live channel pages, old history */
const secsOf=d=>String(d).split(':').reduce((a,b)=>a*60+(+b||0),0);
function pubFromAgo(a){const m=String(a||'').match(/(\d+)\s*(second|minute|hour|day|week|month|year)/);const n=m?+m[1]:0,u=m?m[2]:'day';const d=new Date(TODAY);d.setDate(d.getDate()-Math.round(n*({second:0,minute:0,hour:1/24,day:1,week:7,month:30.4,year:365}[u])));return d.toISOString().slice(0,10)}
const INVIS=/[\u3164\u115F\u1160\u2800\uFFA0\u200B-\u200F\u2060\uFEFF]/g;const cleanName=t=>String(t||'').replace(INVIS,'').replace(/\s+/g,' ').trim();
const fakeName=t=>{t=String(t||'');return t.replace(INVIS,'')!==t||/[._ ]verified\b|\u2714|\u2713/i.test(t)};
const AVS0=(()=>{try{return JSON.parse(localStorage.getItem('gt.avs')||'{}')||{}}catch(e){return {}}})();   // channel pictures seen anywhere in the app
// the genre you picked for a channel (ST.cg) always wins over the catalog and the server's guess
function userG(id){try{const g=ST.cg&&ST.cg[id];return g&&G[g]?g:''}catch(e){return ''}}
// nobody knows yet what it is about: its g is only the first genre in the list, never something to show or act on
function noG(c){return !!c.unk&&!c.gg&&!userG(c.id)}
function mkCh(o){if(CID[o.id])return CID[o.id];const c={id:o.id,n:cleanName(o.n||o.ch||o.name)||'Channel',h:o.h||o.handle||'',av:o.av||AVS0[o.id]||'',b:o.b||o.banner||'',su:o.su||o.subs||0,nv:o.nv||0,g:userG(o.id)||(o.g&&G[o.g]?o.g:PD.genres[0].id),gg:o.g&&G[o.g]?o.g:'',s:o.s||'',vf:o.vf||o.verified?1:0,v:'u',r:[],d:o.d||o.desc||'',src:[],fol:0,unk:1};c.short=c.n;CID[c.id]=c;return c}
function mkV(o){const at=o.at||atFromAgo(o.ago);if(VID[o.id]){const v=VID[o.id];if(at&&!v.at)v.at=at;if(o.av&&!v.c.av)v.c.av=o.av;if(o.views&&o.views>v.views)v.views=o.views;return v}const c=CID[o.cid]||mkCh({id:o.cid||'UCx'+o.id,n:o.ch,av:o.av,handle:o.handle,g:o.g,s:o.s});if(o.av&&!c.av)c.av=o.av;const v={id:o.id,t:o.t||'Video',c,dur:typeof o.dur==='string'?secsOf(o.dur):(o.dur||0),views:o.views||0,pub:o.pub||pubFromAgo(o.ago),s:o.s||c.s,gg:o.g&&G[o.g]?o.g:'',x:1};if(at)v.at=at;if(o.live)v.live=1;VID[v.id]=v;return v}
function remember(v){if(v&&v.x)ST.vx[v.id]={id:v.id,t:v.t,cid:v.c.id,ch:v.c.n,av:v.c.av,dur:v.dur,views:v.views,pub:v.pub,g:v.c.g,s:v.s}}
const dOf=h=>h.at?Math.max(0,Math.floor((Date.now()-h.at)/864e5)):(h.d||0);
const ghost=id=>({id,t:'Video no longer listed',c:mkCh({id:'UCghost',n:'Unknown channel'}),dur:0,views:0,pub:PD.today,s:''});
const vget=id=>VID[id]||ghost(id);
const KEY='gt.app.v1';
const DEFSET={glow:1,q:'auto',sp:'1',cc:'off',auto:1,resume:1,aisum:1,sb_sponsor:1,sb_selfpromo:1,sb_interaction:1,sb_intro:0,sb_outro:1,sbbar:1,slop:1,shide:1,shorts:1,dearrow:1,why:1,theme:'dark',thumbs:'orig',dens:'comf',uiscale:'1.06',views:1,dq:'720',wifi:1,shortsCap:'15',preview:'wifi',dtap:'10',start:'home',loud:1,home:['cont','new','genres','subs','later','read'],homeOff:['later']};
function seed(){
  const s={v:2,fol:[],lvl:{},gfol:[],sfol:[],mut:[],mutW:[],ni:[],rec:[],hist:[],hpause:0,later:[],fav:[],pls:[],dl:[],notes:[],vx:{},custom:[],set:Object.assign({},DEFSET)};
  try{importOld(s,JSON.parse(localStorage.getItem('genretube.v1')||'null'))}catch(e){}
  return s;
}
// the earlier app kept its library under genretube.v1: bring follows, history, playlists, notes, mutes and settings across once
function importOld(s,k){
  if(!k)return;const p=k.p||{},arr=x=>Array.isArray(x)?x:[];
  const ids=x=>arr(x).map(i=>typeof i==='string'?i:(i&&(i.id||i.v))).filter(i=>typeof i==='string'&&/^[\w-]{11}$/.test(i));
  const cs=arr(k.creators).filter(id=>typeof id==='string'&&/^UC/.test(id));if(cs.length)s.fol=cs;
  const gs=arr(k.follow).filter(g=>G[g]);if(gs.length)s.gfol=gs;
  s.sfol=arr(k.subs).filter(x=>typeof x==='string'&&x.includes('/'));
  s.later=ids(k.saved);s.fav=ids(k.liked);
  const prog=p.prog||{};
  s.hist=arr(p.hist).map((h,i)=>{const id=typeof h==='string'?h:(h&&(h.id||h.v));if(!id||!/^[\w-]{11}$/.test(id))return null;const at=h&&(h.at||h.ts||h.t);let pr=prog[id];if(pr&&typeof pr==='object')pr=pr.p||pr.f||pr.t;const d=(VID[id]||{}).dur;return{id,at:typeof at==='number'&&at>1e12?at:Date.now()-i*36e5,p:typeof pr==='number'?(pr>1?(d?Math.min(1,pr/d):.5):pr):1}}).filter(Boolean);
  Object.entries(p.lists||{}).forEach(([key,l],i)=>{const v=ids(Array.isArray(l)?l:(l&&(l.v||l.ids||l.videos)));const n=(l&&!Array.isArray(l)&&(l.n||l.name))||key;s.pls.push({id:'p'+i,n:String(n),v})});
  Object.entries(p.notes||{}).forEach(([vid,l])=>arr(l).forEach((n,i)=>{const q=typeof n==='string'?n:(n&&(n.q||n.text||n.note||n.txt))||'';if(q&&/^[\w-]{11}$/.test(vid))s.notes.push({id:'n'+vid+i,vid,t:+((n&&(n.t||n.at))||0)||0,q:String(q),n:''})}));
  s.mut=arr(p.mutedCh).filter(x=>typeof x==='string');const kw=arr(p.mutedKw).filter(x=>typeof x==='string');if(kw.length)s.mutW=kw;s.ni=ids(p.hidden);
  s.hpause=p.history===false?1:0;
  const st=s.set;if(p.quality)st.q=String(p.quality).replace('p','');if(p.speed)st.sp=String(p.speed);if(p.captions)st.cc=p.captions==='off'?'off':'on';
  st.auto=p.autoplay===false?0:1;st.resume=p.resume===false?0:1;st.dearrow=p.dearrow===false?0:1;
  if(p.sb)['sponsor','selfpromo','interaction','intro','outro'].forEach(k2=>{if(p.sb[k2])st['sb_'+k2]=p.sb[k2]==='skip'?1:0});
}
let ST;try{ST=JSON.parse(localStorage.getItem(KEY))}catch(e){}
if(!ST||ST.v!==2)ST=seed();
ST.set=Object.assign({},DEFSET,ST.set);if(window.GTLang)GTLang.caps(ST.set);try{const w=JSON.parse(localStorage.getItem('gt.app.set')||'null');if(w){Object.assign(ST.set,w);localStorage.removeItem('gt.app.set')}}catch(e){}   // chosen in Music's Settings before Video was ever opened (settings8.js)
if(ST.set.qm===undefined)ST.set.qm=String(ST.set.q);ST.vx=ST.vx||{};   // mobile data starts at the one quality there was before
if(ST.set.minlen===undefined||ST.set.deflen===undefined){let p={};try{p=(JSON.parse(localStorage.getItem('genretube.v1')||'null')||{}).p||{}}catch(e){}   // chosen in first-run setup before these two were in Settings
  if(ST.set.minlen===undefined)ST.set.minlen=String(+p.minLen||0);if(ST.set.deflen===undefined)ST.set.deflen=p.defLen||'any'}
// another page saved the library (a video watched, Watch later, a playlist made in the Feed): take it in. Without this the
// next save here (a search, a setting) put back the copy this page loaded with, and what was new was gone
let LIBNEW=0;
addEventListener('storage',e=>{if(e.key!==KEY||!e.newValue)return;let s=null;try{s=JSON.parse(e.newValue)}catch(x){return}if(!s||s.v!==2)return;
  const set=Object.assign(ST.set,s.set||{});Object.assign(ST,s,{set});ST.vx=ST.vx||{};ST.ych=ST.ych||{};LIBNEW=1;
  Object.values(ST.vx).forEach(o=>{if(o&&!VID[o.id])try{mkV(o)}catch(x){}});Object.values(ST.ych).forEach(o=>{if(o&&!CID[o.id])try{mkCh(o)}catch(x){}})});
// shown again (the tabs stay loaded): You, History and playlists are drawn from what was watched and saved meanwhile
addEventListener('pageshow',e=>{if(!e.persisted||!LIBNEW)return;LIBNEW=0;if(!sheetOn&&/^#?(you|history|pl|notes|stats)(\/|$)/.test(location.hash))re()});
Object.values(ST.vx).forEach(o=>{try{mkV(o)}catch(e){}});
ST.ych=ST.ych||{};Object.values(ST.ych).forEach(o=>{try{mkCh(o)}catch(e){}});   // channels brought from your YouTube subscriptions: name and picture, kept
function fatSync(o){if(!o.fat){o.fat={};(o.fol||[]).forEach(c=>o.fat[c]=0)}(o.fol||[]).forEach(c=>{if(!(c in o.fat))o.fat[c]=Date.now()});Object.keys(o.fat).forEach(c=>{if(!o.fol.includes(c))delete o.fat[c]})}
Object.entries(ST.cg||{}).forEach(([id,g])=>{if(CID[id]&&G[g])CID[id].g=g});
const origtSync=()=>{try{ST.set.origt?localStorage.setItem('gt.origt','1'):localStorage.removeItem('gt.origt')}catch(e){}};origtSync();   // the engine reads this one
const save=()=>{fatSync(ST);try{(window.gtStore?gtStore.set:(k,v)=>localStorage.setItem(k,v))(KEY,JSON.stringify(ST))}catch(e){}};
save();
// fill in history/playlist videos the catalog doesn't know: fifty in one request (each was a stream lookup of its own, twelve at once)
const NEED=new Set(),ASKED=new Set();
function need(ids){ids.forEach(id=>{if(!VID[id]&&!ASKED.has(id)){ASKED.add(id);NEED.add(id)}});if(NEED.size&&!need.t)need.t=setTimeout(async()=>{need.t=0;const l=[...NEED].slice(0,50);l.forEach(i=>NEED.delete(i));let got=0;await fetch('/api/vmeta?ids='+l.join(',')).then(r=>r.json()).then(d=>{((d&&d.videos)||[]).forEach(m=>{if(!m||!m.id||!m.t)return;const v=mkV({id:m.id,t:m.t,cid:m.cid,ch:m.ch,dur:m.dur});remember(v);got++})}).catch(()=>{});if(got){save();re()}if(NEED.size)need([])},50)}
const RL={politics:'Politics',length:'Long videos',rate:'Upload pace',shorts:'Shorts',likes:'Likes',dislikes:'Dislikes',comments:'Comments',titles:'Title bait',farm:'Compilations and sleep marathons',ai:'“AI reveals” videos',mystery:'Mystery bait',lists:'Numbered lists',aivoice:'AI voice (from comments)',ailabel:'YouTube “Made with AI” label',dearrow:'Titles rewritten by DeArrow users',active:'Still uploading',outrage:'Political outrage',edgy:'Edgelord or brain-rot bait',evidence:'What there is to judge',genre:'Genre',kids:'Made for children',ainame:'“AI” in its name',aidesc:'AI-made (its own description)',marathon:'Sleep marathons',listfarm:'List channel',template:'Templated titles',trained:'Trained slop check'};
// a check that isn't a pass says which kind: slop, mostly short videos, or too little to tell yet
const VD={thin:'Not enough to judge yet',short:'Mostly short videos',nofit:'Not in any genre here'};
// what to call a channel that didn't pass: only a real failure is called slop
const slopLbl=c=>c.vd==='thin'?'not enough to judge yet':c.vd==='short'?'mostly short videos':c.vd==='nofit'?'not in any genre here':'likely slop';
const vdOf=c=>c.v==='p'?'Passed the slop check':VD[c.vd]||'Hidden as likely slop';
const LV={all:['bell','Every upload','Every upload at the top of Home'],home:['home','Home only','On Home, no notifications'],feed:['list','Following only','Only on the Following page']};
const isFol=id=>ST.fol.includes(id);
const lvlOf=id=>ST.lvl[id]||'home';
const prog=id=>{const h=ST.hist.find(x=>x.id===id);return h?h.p:0};
const okV=v=>!ST.mut.includes(v.c.id)&&!ST.ni.includes(v.id)&&!ST.mutW.some(w=>kwHit(v.t,w));
// muted words match whole words (plurals too), not any part of a title
const KWRE=new Map();function kwHit(t,w){w=String(w||'').trim().toLowerCase();if(!w)return false;let r=KWRE.get(w);if(!r){r=new RegExp('(^|[^\\p{L}\\p{N}])'+w.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'(s|es)?(?=$|[^\\p{L}\\p{N}])','iu');KWRE.set(w,r);}return r.test(String(t||''));}
const tog=(arr,x)=>{const i=arr.indexOf(x);if(i>=0)arr.splice(i,1);else arr.push(x);return i<0};

/* ---------- pieces ---------- */
function avi(c,s){s=Math.round(s*.85);return c.av?`<img class="av" src="${c.av}" alt="" width="${s}" height="${s}" loading="lazy" referrerpolicy="no-referrer">`:`<span class="av" style="width:${s}px;height:${s}px;display:grid;place-items:center;background:${G[c.g].c};font-weight:600">${esc(c.n[0])}</span>`}
const cname=c=>esc(c.short)+(c.vf?VER:'');
const gdot=g=>`<span class="gd" style="background:${G[g].c}"></span>`;
const vw=v=>v.live?(v.views?fN(v.views)+' watching':'Live now'):ST.set.views&&v.views?fN(v.views)+' views · ':'';
const DQF={2160:1.94,1440:.97,1080:.39,720:.19,480:.11,audio:.02},dqName=q=>q==='2160'?'4K':q==='audio'?'Audio':q+'p';
function thumb(v,big,extra=''){const p=prog(v.id);return `<a class="th" href="#" data-a="play" data-id="${v.id}" aria-label="Play ${esc(v.t)}"><img src="${img(v.id)}" alt="" loading="lazy" decoding="async">${v.live?'<span class="d lv">LIVE</span>':v.dur?`<span class="d">${clock(v.dur)}</span>`:''}${extra}${p?`<span class="pb"><i style="width:${Math.max(4,Math.round(p*100))}%"></i></span>`:''}</a>`}
const SLOPTAG=`<span class="slt">${'__W__'}Likely slop</span>`;
function card(v,o={}){
  if (!String(v && v.t || '').replace(/[\s\u200b-\u200f\u2060\ufeff]/g, '')) return '';   // a blank title (invisible characters only) would be an empty card
  const c=v.c;
  const meta=o.noav?`${vw(v)}${agoV(v)}${o.note?' · '+o.note:''}`:`<a class="cn" href="#c/${c.id}">${cname(c)}</a><br>${o.g?gdot(c.g)+subName(c.g,v.s)+' · ':vw(v)}${agoV(v)}${o.note?' · '+o.note:''}`;
  return `<article class="vc${o.slop?' is-slop':''}">${thumb(v,1,(o.left&&prog(v.id)<1?`<span class="left">${hm(v.dur*(1-prog(v.id)))} left</span>`:'')+(o.slop?SLOPTAG.replace('__W__',I('warn')):''))}<div class="vm${o.noav?' na':''}">${o.noav?'':`<a class="avb" href="#c/${c.id}" aria-label="${esc(c.n)}">${avi(c,36)}</a>`}<div><a href="#" data-a="play" data-id="${v.id}"><h3>${esc(v.t)}</h3></a><p class="mt">${meta}</p>${o.tag?'<p class="ps">'+o.tag+'</p>':''}${o.vd||''}</div><button class="mo" data-a="vm" data-id="${v.id}" aria-label="More for this video">${I('more')}</button></div></article>`;
}
function row(v,o={}){
  const c=v.c,p=prog(v.id);
  return `<article class="vr2${p>=1&&o.dim?' w':''}${o.slop?' is-slop':''}">${thumb(v,0,o.slop?SLOPTAG.replace('__W__',I('warn')):'')}<div><a href="#" data-a="play" data-id="${v.id}"><h3>${o.ws?hl(v.t,o.ws):esc(v.t)}</h3></a><p class="mt"><a class="cn" href="#c/${c.id}">${cname(c)}</a><br>${o.g?gdot(c.g)+subName(c.g,v.s)+' · ':''}${vw(v)}${o.note||agoV(v)}</p>${o.tag?'<p class="ps">'+o.tag+'</p>':''}${o.vd||''}</div><button class="mo" data-a="vm" data-id="${v.id}" aria-label="More for this video">${I('more')}</button></article>`;
}
function sec(h,p,body,act=''){return body?`<section class="sec"><div class="sh"><div class="t"><h2>${h}</h2>${p?`<p>${p}</p>`:''}</div>${act}</div>${body}</section>`:''}
const seeAll=(href,t='See all')=>`<a class="tl" href="${href}">${t}${I('chevR')}</a>`;
const back=(def)=>`<button class="bk" data-a="back" data-id="${def}" aria-label="Back">${I('back')}</button>`;
function followBtn(c,sm){
  if(isFol(c.id))return `<button class="btn${sm?' sm':''}" data-a="lvl" data-id="${c.id}" aria-label="Following, change how">${I(LV[lvlOf(c.id)][0])}Following${I('chevD')}</button>`;
  return `<button class="btn w${sm?' sm':''}" data-a="follow" data-id="${c.id}">Follow</button>`;
}
const words=q=>q.toLowerCase().split(/[^\p{L}\p{N}']+/u).filter(Boolean);
const wre=w=>new RegExp('(^|[^\\p{L}\\p{N}])'+w.replace(/[.*+?^${}()|[\]\\]/g,'\\$&'),'iu');
function hl(t,ws){let s=esc(t);ws.forEach(w=>{s=s.replace(new RegExp('(^|[^\\p{L}\\p{N}])('+w.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+')','giu'),'$1<mark>$2</mark>')});return s}
const checksOf=c=>{const r=c.r.filter(x=>x[1]!=='na');return{ok:r.filter(x=>x[1]==='ok'||x[1]==='info').length,tot:r.length,warn:r.filter(x=>x[1]==='warn'),fail:r.filter(x=>x[1]==='fail')}};

/* ---------- sheet + snack ---------- */
const scrim=$('#scrim'),sheet=$('#sheet');let sheetOn=false,skipPop=0,PEND=null;
function openSheet(html,anchor,mode){
  const w=wide();sheet.className='sheet';sheet.style.left=sheet.style.top=sheet.style.maxHeight='';
  sheet.innerHTML=(w&&anchor&&mode!=='dlg'?'':'<div class="hdl"></div>')+html;
  if(w&&anchor&&mode!=='dlg'){
    sheet.classList.add('pop');scrim.className='scrim clear on';
    const r=anchor.getBoundingClientRect(),sw=sheet.offsetWidth||272;
    // open under the button: left-aligned for buttons on the left half, right-aligned on the right half
    const x=r.left<innerWidth/2?r.left:r.right-sw;sheet.style.left=Math.min(innerWidth-sw-12,Math.max(12,x))+'px';
    sheet.style.maxHeight='';const h=sheet.offsetHeight,below=innerHeight-r.bottom-18,above=r.top-18;
    if(h<=below||below>=above){sheet.style.top=(r.bottom+6)+'px';if(h>below)sheet.style.maxHeight=below+'px'}
    else{sheet.style.top=Math.max(12,r.top-6-Math.min(h,above))+'px';if(h>above)sheet.style.maxHeight=above+'px'}
  }else{if(w)sheet.classList.add('dlg');scrim.className='scrim on'}
  requestAnimationFrame(()=>sheet.classList.add('on'));
  if(!sheetOn){history.pushState({sheet:1},'');}
  sheetOn=true;hideSnack();
  const f=sheet.querySelector('[autofocus]');if(f&&w)setTimeout(()=>f.focus(),60);
}
function closeSheet(silent){if(!sheetOn)return;sheet.classList.remove('on');scrim.className='scrim';sheetOn=false;if(!silent){skipPop++;history.back();}}
function closeThen(fn){if(!sheetOn){fn();return}sheet.classList.remove('on');scrim.className='scrim';sheetOn=false;skipPop++;const h=()=>{removeEventListener('popstate',h);setTimeout(fn,0)};addEventListener('popstate',h);history.back()}
function resheet(html){const keep=sheet.querySelector('.hdl')?'<div class="hdl"></div>':'';const y=sheet.scrollTop;sheet.innerHTML=keep+html;sheet.scrollTop=y}
addEventListener('popstate',()=>{if(skipPop){skipPop--;return}if(sheetOn)closeSheet(true)});
scrim.addEventListener('click',()=>closeSheet());
addEventListener('keydown',e=>{if(e.key==='Escape'&&sheetOn)closeSheet()});
const snack=$('#snack');let snT,snFn=null;
// share a link: the system share sheet where there is one (the phone app has it), else copy
function shareLink(title,url){if(navigator.share){navigator.share({title,url}).catch(()=>{});return;}if(navigator.clipboard&&navigator.clipboard.writeText)navigator.clipboard.writeText(url).then(()=>say('Link copied'),()=>say(url));else say(url);}
// copy text (the phone app copies through Android's own clipboard): the toast only once it is copied
function cpText(t,msg){if(navigator.clipboard&&navigator.clipboard.writeText)navigator.clipboard.writeText(t).then(()=>say(msg),()=>say('Couldn’t copy here'));else say('Couldn’t copy here');}
// a note's time link: the video on YouTube from that moment
const noteLink=n=>'https://youtu.be/'+n.vid+(n.t?'?t='+Math.floor(n.t):'');
// downloads need the computer version (server.py saves the file); the phone app cannot download yet
const CAN_DL=!window.GTNative||PDL;
function say(msg,fn,label='Undo'){snack.querySelector('span').textContent=msg;const b=snack.querySelector('button');b.textContent=label;b.hidden=!fn;snFn=fn||null;snack.classList.add('on');clearTimeout(snT);snT=setTimeout(hideSnack,4200)}
function hideSnack(){snack.classList.remove('on')}
snack.querySelector('button').addEventListener('click',()=>{const f=snFn;hideSnack();if(f)f()});
function confirmSheet(title,text,ok,fn,anchor){PEND=fn;openSheet(`<div class="shd"><div class="t"><h3>${title}</h3><p>${text}</p></div></div><div class="sft"><button class="btn" data-a="close">Cancel</button><button class="btn w" data-a="pend">${ok}</button></div>`,null,'dlg')}

/* ---------- creator: YouTube's channel page ---------- */
const PASS=()=>CHS.filter(x=>x.v==='p');
function pgCreator(id){
  const c=CID[id]||(/^UC[\w-]{22}$/.test(id)?mkCh({id,n:'Loading…'}):null);if(!c)return nope();const L=liveCh(c);
  const g=G[c.g],pass=c.v==='p',mut=ST.mut.includes(c.id);
  const first=(c.d||'').split('\n').find(l=>l.trim().length>20)||c.d||'';
  // YouTube's tabs: Home, Videos, Shorts, Live, Playlists, Posts (and search)
  const TABS=[['home','Home'],['videos','Videos'],['shorts','Shorts'],['live','Live'],['playlists','Playlists'],['posts','Posts']].filter(x=>x[0]!=='shorts'||!SHOFF());
  if(U.ctab==='shorts'&&SHOFF())U.ctab='home';
  const tabs=U.csrch?`<button class="ib" data-a="csrch" aria-label="Close search">${I('back')}</button><label class="find">${I('search')}<input id="cq" type="search" value="${esc(U.cq)}" placeholder="Search channel" autocomplete="off"></label>`
    :`<div class="yc-tbs">${TABS.map(([k,t])=>`<button class="tb" role="tab" data-a="ctab" data-id="${k}" aria-selected="${U.ctab===k}">${t}</button>`).join('')}</div><button class="ib" data-a="csrch" aria-label="Search this channel">${I('search')}</button>`;
  // one line for where it sits: its genre (or the genres you put it in), then the check only when it says something
  const gs=CID[c.id]?gsOf(c):[];
  const place=gs.length?gs.map(k=>{const[g2,sb]=k.split('/');return G[g2]?`<a href="#g/${g2}${sb?'/'+sb:''}">${esc(G[g2].n)}${sb&&subName(g2,sb)?' › '+esc(subName(g2,sb)):''}</a>`:''}).filter(Boolean).join('<span>·</span>')
    :(c.vd!=='nofit'&&!c.unk&&g?`<a href="#g/${g.id}${c.s?'/'+c.s:''}">${esc(g.n)}${c.s&&subName(g.id,c.s)?' › '+esc(subName(g.id,c.s)):''}</a>`:'');
  const chk=c.v==='u'?`<button data-a="chkch" data-id="${c.id}">${U.chk===c.id?'Checking for slop…':'Not checked yet · Check it'}</button>`:(pass&&!ST.set.why?'':`<button data-a="about" data-id="${c.id}">${vdOf(c)}</button>`);
  const gbtn=CID[c.id]?`<button data-a="cgen" data-id="${c.id}">${place?'Change genre':'Add to a genre'}</button>`:'';
  const line=[place,chk,gbtn].filter(Boolean).join('<span>·</span>');
  const lk=L&&L.links?`<button class="yc-lk" data-a="about" data-id="${c.id}">${I('link')}<span>${esc(L.links)}</span></button>`:'';
  return `<div class="yc-bar">${back('#you')}<span class="t">${esc(c.short)}</span><a class="ib" href="#search" aria-label="Search">${I('search')}</a><button class="ib" data-a="chmenu" data-id="${c.id}" aria-label="More">${I('more')}</button></div>
  ${c.b?`<div class="yc-bn" style="background-image:url('${c.b}')"></div>`:''}
  <div class="yc-hd">${avi(c,72)}<div class="t"><h1>${esc(c.n)}${c.vf?VER:''}</h1><p><span class="yc-hh">${esc(c.h)}</span> · ${c.su?fN(c.su)+' subscribers · ':''}${plural(c.nv,'video')}</p>${window.gtFlagHTML?gtFlagHTML(c.id):''}</div>
    <div class="yc-more">${first?`<button class="yc-ds" data-a="about" data-id="${c.id}"><span>${esc(first)}</span><b>...more</b></button>`:''}${lk}
    ${line?`<p class="yc-ln yc-gs">${line}</p>`:''}
    <div class="yc-acts">${followBtn(c)}${mut?`<button class="btn" data-a="unmute" data-id="${c.id}">Unblock</button>`:''}</div></div></div>
  <div class="yc-tabs" role="tablist">${tabs}</div>
  <div id="crb">${crBody(c)}</div>`;
}
function yshelf(t,l,more){return l.length?`<section class="yc-sh"><div class="yc-shh"><h2>${t}</h2>${more?`<button class="btn ln sm" data-a="ctab" data-id="${more}">View all</button>`:''}</div><div class="yrl">${l.map(v=>card(v,{noav:1})).join('')}</div></section>`:''}
function liveCh(c){if(!/^UC[\w-]{22}$/.test(c.id))return null;if(LIVE.ch[c.id])return LIVE.ch[c.id];const o=LIVE.ch[c.id]={st:'loading',next:{},sorts:{}};
  fetch('/api/channel/'+c.id).then(r=>r.json()).then(d=>{if(d.error)throw 0;
    Object.assign(c,{n:d.name||c.n,av:d.av||c.av,b:d.banner||c.b,su:d.subs||c.su,nv:d.nv||c.nv,vf:d.verified?1:c.vf,d:d.desc||c.d,h:d.handle||c.h});if(c.unk)c.short=c.n;
    if(d.check&&c.v==='u'){c.v=d.check.verdict==='passed'?'p':'r';c.vd=d.check.verdict;if(d.check.g&&G[d.check.g]&&d.check.g_sure!==false&&!userG(c.id)){c.g=d.check.g;c.s=d.check.s||''}}
    o.url=d.url;o.links=d.links;o.new=lvids(d.videos,c);o.next.new=d.next;o.sorts=d.sorts||{};o.st='ok';crRefresh(c)}).catch(()=>{o.st='err';crRefresh(c)});
  return o}
function simCh(c){if(!/^UC[\w-]{22}$/.test(c.id))return{st:'err',l:[]};if(LIVE.sim[c.id])return LIVE.sim[c.id];const o=LIVE.sim[c.id]={st:'loading',l:[]};
  fetch('/api/similar/'+c.id).then(r=>r.json()).then(d=>{if(d.error)throw 0;o.l=(d.channels||[]).filter(x=>/^UC[\w-]{22}$/.test(x.id||'')&&x.id!==c.id&&!ST.mut.includes(x.id)&&!(window.gtNoRec&&gtNoRec(x.id,ST.fol.includes(x.id)))).map(x=>{const k=mkCh({id:x.id,n:x.name,handle:x.handle,su:x.subs,av:x.av,vf:x.verified,g:x.check&&x.check.g});if(k.v==='u'&&x.check&&x.check.verdict){k.v=x.check.verdict==='passed'?'p':'r';k.vd=x.check.verdict}if(!k.su&&x.subs)k.su=x.subs;if(!k.av&&x.av)k.av=x.av;return k});o.st='ok';crRefresh(c)}).catch(()=>{o.st='err';crRefresh(c)});
  return o}
const lvids=(l,c)=>(l||[]).filter(x=>x.id&&!(x.dur>0&&x.dur<61)).map(x=>mkV({...x,cid:c.id,ch:c.n}));
function chMore(c,k){const o=liveCh(c);if(!o||o.busy)return;const tok=o[k]?o.next[k]:o.sorts[{pop:'popular',old:'oldest',new:'latest'}[k]];if(!tok)return;o.busy=1;
  fetch(`/api/channel/${c.id}?c=${encodeURIComponent(tok)}`).then(r=>r.json()).then(d=>{o[k]=(o[k]||[]).concat(lvids(d.videos,c));o.next[k]=d.next;o.busy=0;crRefresh(c)}).catch(()=>{o.busy=0})}
function crRefresh(c){if(cur[0]==='c'&&cur[1]===c.id){const b=$('#crb');if(b&&!U.csrch){const y=scrollY;re();scrollTo(0,y)}}}
// the other tabs (Shorts, Live, Playlists, Posts) and Home's own parts (the featured video, the creator's shelves)
function chTabD(c,tab,sort){const k=c.id+'|'+tab+'|'+(sort||'');if(LIVE.ct[k])return LIVE.ct[k];const o=LIVE.ct[k]={st:'loading',items:[],next:null,sorts:{}};
  let tok=null;if(sort){const b=chTabD(c,tab,'');if(b.st!=='ok'){delete LIVE.ct[k];return {st:'loading',items:[]}}tok=b.sorts[sort];if(!tok){o.st='err';return o}}
  fetch(`/api/chtab/${c.id}?tab=${tab}`+(tok?'&c='+encodeURIComponent(tok):'')).then(r=>r.json()).then(d=>{if(d.error)throw 0;Object.assign(o,d);o.items=(d.items||[]).filter(x=>!x.flag);o.st='ok';crRefresh(c)}).catch(()=>{o.st='err';crRefresh(c)});return o}
function chTabMore(c,tab,sort){const o=chTabD(c,tab,sort);if(o.st!=='ok'||!o.next||o.busy)return;o.busy=1;
  fetch(`/api/chtab/${c.id}?tab=${tab}&c=${encodeURIComponent(o.next)}`).then(r=>r.json()).then(d=>{const have=new Set(o.items.map(x=>x.id));o.items=o.items.concat((d.items||[]).filter(x=>!have.has(x.id)&&!x.flag));o.next=d.next||null;o.busy=0;crRefresh(c)}).catch(()=>{o.busy=0})}
function chAboutD(c){if(!/^UC[\w-]{22}$/.test(c.id))return {st:'err'};if(LIVE.cab[c.id])return LIVE.cab[c.id];const o=LIVE.cab[c.id]={st:'loading'};
  fetch('/api/chabout/'+c.id).then(r=>r.json()).then(d=>{Object.assign(o,d,{st:'ok'});if(sheetOn&&$('.yab-about'))resheet(aboutSheet(c))}).catch(()=>{o.st='err'});return o}
// a compact row, as the YouTube app lists a channel's videos: small picture on the left, title and numbers on the right
function crow(v){return `<article class="yc-r">${thumb(v,0)}<div><a href="#" data-a="play" data-id="${v.id}"><h3>${esc(v.t)}</h3></a><p class="mt">${vw(v)}${agoV(v)}</p></div><button class="mo" data-a="vm" data-id="${v.id}" aria-label="More for this video">${I('more')}</button></article>`}
// Shorts tiles; a tap opens the Shorts player on that list
const SHL={};
// Shorts set to Off (Settings › Home, Feed and Shorts) are gone everywhere: Feed, search, channel pages
const SHOFF=()=>!!(window.gtShorts&&gtShorts.off());
function shTile(x,key){return `<a class="sr-sh" href="shorts.html?v=${x.id}" data-a="shortl" data-id="${key}~${x.id}"><img src="https://i.ytimg.com/vi/${x.id}/oar2.jpg" alt="" loading="lazy" onerror="this.src='https://i.ytimg.com/vi/${x.id}/hqdefault.jpg'"><span class="tx"><b>${esc(x.t||'')}</b>${x.views?`<small>${fN(x.views)} views</small>`:''}</span></a>`}
function shList(key,l){SHL[key]=l;return l}
function plTile(p){return `<a class="yc-pl" href="#ypl/${p.id}"><span class="th">${p.thumb?`<img src="${p.thumb}" alt="" loading="lazy">`:''}<span class="d">${I('list')}${p.n||''}</span></span><span class="tx"><b>${esc(p.t)}</b><small>${p.n?plural(p.n,'video'):'Playlist'}${p.upd?' · '+esc(p.upd):''}</small></span></a>`}
const linkify=t=>t.replace(/(https?:\/\/[^\s<]+)/g,'<a href="$1" target="_blank" rel="noopener">$1</a>').replace(/\n/g,'<br>');
const more1=k=>`<div class="yc-sent" data-more="${k}"><span class="spin7"></span></div>`;
const sortChips=(cur2,act)=>`<div class="yc-chips">${[['','Latest'],['popular','Popular'],['oldest','Oldest']].map(([k2,t2])=>`<button class="chip" data-a="${act}" data-id="${k2}" aria-pressed="${cur2===k2}">${t2}</button>`).join('')}</div>`;
function crBody(c){
  const L=liveCh(c),cat=V.filter(v=>v.c===c),ok=L&&L.st==='ok';
  const vs=ok&&L.new&&L.new.length?L.new:cat;
  const nw=[...vs].sort((a,b)=>(b.at||0)-(a.at||0)||b.pub.localeCompare(a.pub));
  if(U.csrch){const ws=words(U.cq);if(!ws.length)return '';const rs=ws.map(wre),loc=nw.filter(v=>rs.every(r=>r.test(v.t.toLowerCase())));
    const S=LIVE.chq[c.id+'|'+U.cq.trim().toLowerCase()],yl=S&&S.st==='ok'?S.vs.filter(okV):[],l=[...yl,...loc.filter(v=>!yl.includes(v))];
    const st=!S||S.st==='loading'?`<p class="ys-load">Searching all of ${esc(c.short)}’s videos…</p>`:S.st==='err'?`<p class="ys-load">YouTube didn’t answer, so these are only the loaded videos.</p>`:'';
    return st+(l.length?`<div class="yc-rows">${l.map(crow).join('')}</div>`:S&&S.st!=='loading'?`<p class="yc-empty">No videos with “${esc(U.cq)}” on this channel.</p>`:'');}
  const why=c.v==='r'?(c.vd==='thin'?'genretube hasn’t seen enough of this channel to judge it yet, so its videos aren’t in your feeds. Tap “Not enough to judge yet” above to see why.':c.vd==='nofit'?'This channel isn’t slop, it just doesn’t fit any of genretube’s genres, so its videos aren’t in your feeds. You can still follow it.':'genretube doesn’t keep this channel’s videos because it’s likely slop. Tap “Hidden as likely slop” above to see why.'):'';
  const t=U.ctab;
  if(t==='shorts'||t==='live'||t==='playlists'||t==='posts'){
    const srt=t==='shorts'||t==='live'?(U.csort2||''):'';const D=chTabD(c,t,srt);
    if(D.st==='loading'&&!D.items.length)return `<p class="yc-empty">Loading…</p>`;
    if(!D.items.length)return `<p class="yc-empty">${D.st==='err'?'YouTube didn’t answer. Try again in a moment.':{shorts:'No Shorts on this channel.',live:'No past live streams.',playlists:'No playlists.',posts:'No posts.'}[t]}</p>`;
    const mr=D.next?more1(t):'';
    if(t==='shorts'){const key='ch:'+c.id+':'+srt;shList(key,D.items.map(x=>({id:x.id,t:x.t,ch:c.n,cid:c.id,av:c.av,views:x.views})));return sortChips(srt,'csort2')+`<div class="sr-shg">${D.items.map(x=>shTile(x,key)).join('')}</div>`+mr}
    if(t==='live')return sortChips(srt,'csort2')+`<div class="yc-rows">${D.items.map(x=>crow(mkV({...x,cid:c.id,ch:c.n}))).join('')}</div>`+mr;
    if(t==='playlists')return `<div class="yc-pls">${D.items.map(plTile).join('')}</div>`+mr;
    return `<div class="yc-posts">${D.items.map(p=>`<article class="yc-post"><header>${avi(c,32)}<span><b>${esc(c.short)}</b><small>${esc(p.ago||'')}</small></span></header>${p.text?`<p class="tx">${linkify(esc(p.text))}</p>`:''}${p.imgs&&p.imgs.length?`<div class="im n${Math.min(4,p.imgs.length)}">${p.imgs.map(u=>`<img src="${esc(u)}" alt="" loading="lazy" referrerpolicy="no-referrer">`).join('')}</div>`:''}${p.video&&p.video.id?crow(mkV(p.video)):''}${p.poll?`<div class="poll">${p.poll.choices.map(x=>`<span>${esc(x)}</span>`).join('')}${p.poll.n?`<small>${esc(p.poll.n)}</small>`:''}</div>`:''}<footer><span>${I('up')}${p.likes?fN(p.likes):''}</span><span>${I('quote')}${p.comments?fN(p.comments):''}</span></footer></article>`).join('')}</div>`+mr;
  }
  if(!vs.length)return `<p class="yc-empty">${L&&L.st==='loading'?'Loading videos…':why||'No long videos yet.'}</p>`;
  if(t==='home'){
    if(ok&&!L.pop)chMore(c,'pop');
    const H=/^UC[\w-]{22}$/.test(c.id)?chTabD(c,'home'):{st:'err'};
    const pop=ok&&L.pop?L.pop:[...vs].sort((a,b)=>b.views-a.views);
    const feat=H.st==='ok'&&H.featured&&H.featured.id?mkV({...H.featured,cid:c.id,ch:c.n}):nw[0];
    // For you: this channel's videos that fit what you watch (only when you watch or follow it, or its genre)
    const P2=fyProfile();let fyl=[];
    if(P2.has&&(P2.ch.get(c.id)||P2.fol.has(c.id)||P2.g.get(c.g))){const pool=[...new Set([...nw.slice(3),...pop])].filter(v=>v!==feat&&prog(v.id)<.9);
      fyl=pool.map(v=>{let sc=Math.log10(1+v.views)*.4;words(v.t).forEach(w=>{const f=w.length>3&&!FYSTOP.has(w)&&P2.tok.get(w);if(f)sc+=Math.log(1+f)});return {v,sc}}).sort((a,b)=>b.sc-a.sc).slice(0,10).map(x=>x.v)}
    const shelves=H.st==='ok'?(H.shelves||[]).filter(x=>x.kind!=='videos'):[];
    const shelfHTML=shelves.map((x,i)=>{
      const head=`<div class="yc-shh"><h2>${esc(x.t)}</h2>${x.pl?`<a class="btn ln sm" href="#ypl/${x.pl}">View all</a>`:''}</div>${x.sub?`<p class="yc-shs">${esc(x.sub)}</p>`:''}`;
      if(x.videos.length)return `<section class="yc-sh">${head}<div class="yrl">${x.videos.map(v=>mkV({...v,cid:c.id,ch:c.n})).filter(okV).map(v=>card(v,{noav:1})).join('')}</div></section>`;
      if(x.shorts.length){const key='chh:'+c.id+':'+i;shList(key,x.shorts.map(s2=>({id:s2.id,t:s2.t,ch:c.n,cid:c.id,av:c.av,views:s2.views})));return `<section class="yc-sh">${head}<div class="sr-shr">${x.shorts.map(s2=>shTile(s2,key)).join('')}</div></section>`}
      return `<section class="yc-sh">${head}<div class="yrl yc-plr">${x.playlists.map(plTile).join('')}</div></section>`}).join('');
    let l=PASS().filter(x=>x!==c&&!c.unk&&x.g===c.g&&x.s===c.s);if(l.length<6)l=l.concat(PASS().filter(x=>x!==c&&!c.unk&&x.g===c.g&&x.s!==c.s));
    l=l.sort((a,b)=>b.su-a.su);const sm=simCh(c);if(sm.l.length){const seen=new Set(sm.l.map(x=>x.id));l=sm.l.concat(l.filter(x=>!seen.has(x.id)))}l=l.filter(x=>x!==c).slice(0,12);
    return `<div class="yc-feat">${card(feat,{noav:1})}</div>${fyl.length>=3?yshelf('For you',fyl):''}${yshelf('Videos',nw.filter(v=>v!==feat).slice(0,10),'videos')}${shelfHTML}${vs.length>6?yshelf('Popular videos',pop.filter(v=>v!==feat).slice(0,10)):''}
    ${!l.length&&sm.st!=='loading'?'':`<section class="yc-sh"><div class="yc-shh"><h2>Channels like this</h2></div><div class="yc-chs">${l.map(x=>`<div class="yc-ch"><a href="#c/${x.id}">${avi(x,80)}<b>${esc(x.short)}</b><small>${x.v==='r'&&x.vd!=='short'?(VD[x.vd]||'Marked as slop'):x.su?fN(x.su)+' subscribers':''}</small></a>${followBtn(x,1)}</div>`).join('')}${sm.st==='loading'&&!l.length?'<p class="st">Finding channels like this…</p>':''}</div></section>`}`;
  }
  // Videos: compact rows, loading more as you scroll, like YouTube's app
  const k=U.csort;let l=null;
  if(ok){if(L[k])l=L[k];else if(k==='new')l=nw;else chMore(c,k)}
  const live=!!l;
  if(!l)l=[...nw].sort(k==='pop'?(a,b)=>b.views-a.views:k==='old'?(a,b)=>a.pub.localeCompare(b.pub):(a,b)=>b.pub.localeCompare(a.pub));
  const hasMore=live?!!L.next[k]||(k==='new'&&!!L.next.new):false;
  return `<div class="yc-chips">${[['new','Latest'],['pop','Popular'],['old','Oldest']].map(([k2,t2])=>`<button class="chip" data-a="csort" data-id="${k2}" aria-pressed="${k===k2}">${t2}</button>`).join('')}</div>
    <div class="yc-rows">${l.map(crow).join('')}</div>${hasMore?more1('videos'):''}`;
}
// a YouTube playlist (a creator's series): its videos, in its order
function pgYpl(id){
  const o=LIVE.ypl[id]||(LIVE.ypl[id]={st:'loading'});
  if(o.st==='loading'&&!o.go){o.go=1;fetch('/api/playlist?u='+encodeURIComponent(id)).then(r=>r.json()).then(d=>{if(d.error)throw 0;o.t=d.title;o.vs=(d.videos||[]).filter(x=>x.id).map(x=>mkV(x));o.st='ok';if(cur[0]==='ypl'&&cur[1]===id)re()}).catch(()=>{o.st='err';if(cur[0]==='ypl'&&cur[1]===id)re()})}
  const vs=(o.vs||[]).filter(okV);
  return `<div class="yc-bar">${back('#you')}<span class="t">${esc(o.t||'Playlist')}</span></div><div class="ypl-h"><h1>${esc(o.t||'')}</h1>${vs.length?`<p>${plural(vs.length,'video')}${vs[0]?' · '+esc(vs[0].c.short||vs[0].c.n):''}</p><div class="yc-acts"><button class="btn w" data-a="play" data-id="${vs[0].id}">${I('play')}Play</button><button class="btn" data-a="yplsave" data-id="${id}">${I('plus')}Save to my playlists</button></div>`:''}</div>
  ${o.st==='loading'?'<p class="yc-empty">Loading…</p>':o.st==='err'?'<p class="yc-empty">YouTube didn’t answer. Try again in a moment.</p>':`${vs.length>5?plFind(vs.length):''}<div class="yc-rows ypl-rows">${vs.map((v,i)=>`<div class="ypl-n" data-plq="${esc((v.t+' '+(v.c.n||'')).toLowerCase())}"><span class="num">${i+1}</span>${crow(v)}</div>`).join('')}</div>`}`;
}
function aboutSheet(c){
  const ck=checksOf(c),pass=c.v==='p',vs=V.filter(v=>v.c===c),A2=chAboutD(c),F=LIVE.fresh&&LIVE.fresh[c.id];
  const med=vs.length?[...vs].map(v=>v.dur).sort((a,b)=>a-b)[Math.floor(vs.length/2)]:0;
  // a check older than a week is run again now, on this phone, and its report replaces the old one
  const rr=F&&F.st==='ok'?F.r:c.r,when=F&&F.st==='ok'?'just now':PD.built?fmtDate(PD.built):'';
  if(!F&&/^UC[\w-]{22}$/.test(c.id)&&c.v!=='u'&&(!PD.built||days(PD.built)>7)){LIVE.fresh=LIVE.fresh||{};const f=LIVE.fresh[c.id]={st:'loading'};
    fetch('/api/check?c='+c.id+'&fresh=1').then(r=>r.json()).then(d=>{if(!d||!d.rules)throw 0;f.r=Object.entries(d.rules).filter(([k])=>k!=='points').map(([k,v])=>[k,v.status||v[0],v.text||v[1]||'']);f.n=d;f.st='ok';if(sheetOn&&$('.yab-about'))resheet(aboutSheet(c))}).catch(()=>{f.st='err'})}
  const ev=(rr.find(r=>r[0]==='evidence')||[])[2]||'',nUp=(/(\d+) recent uploads read/.exec(ev)||[])[1];
  const rate=(rr.find(r=>r[0]==='rate')||[])[2];
  const order={fail:0,warn:1,info:2,ok:3,na:4};
  const rows=[...rr].filter(r=>r[0]!=='evidence').sort((a,b)=>order[a[1]]-order[b[1]]).map(r=>`<div class="ckr"><span class="st-${r[1]}">${I(r[1]==='ok'?'ok':r[1]==='fail'?'fail':r[1]==='warn'?'warn':r[1]==='info'?'info':'na')}</span><span><b>${RL[r[0]]||r[0]}</b><small>${esc(r[2])}</small></span></div>`).join('');
  const ck2=F&&F.st==='ok'?{ok:rr.filter(r=>r[1]==='ok'||r[1]==='info').length,tot:rr.filter(r=>r[1]!=='na').length}:ck;
  const links=A2.st==='ok'&&A2.links&&A2.links.length?A2.links.map(x=>`<a href="https://${esc(x.u.replace(/^https?:\/\//,''))}" target="_blank" rel="noopener">${I('link')}<span>${x.t?esc(x.t)+'<br><small>'+esc(x.u)+'</small>':esc(x.u)}</span></a>`).join(''):'';
  return `<div class="shd yab-about"><div class="t"><h3>About</h3></div></div>
  <div class="yab"><p class="ab-d">${linkify(esc((A2.st==='ok'&&A2.desc)||c.d||'No description.'))}</p></div>
  ${links?`<div class="yab"><h4>Links</h4></div><div class="yinf">${links}</div>`:''}
  <div class="yab"><h4>Channel details</h4></div><div class="yinf">
    <a href="https://www.youtube.com/channel/${c.id}" target="_blank" rel="noopener">${I('link')}<span>${esc(A2.url||'youtube.com/'+c.h)}</span></a>
    ${(A2.subs||c.su)?`<div>${I('fol')}<span>${nf(A2.subs||c.su)} subscribers</span></div>`:''}
    <div>${I('list')}<span>${nf(A2.videos||c.nv)} videos${vs.length?' · '+vs.length+' long ones kept here':''}</span></div>
    ${A2.views?`<div>${I('eye')}<span>${nf(A2.views)} views</span></div>`:''}
    ${A2.joined?`<div>${I('hist')}<span>Joined ${esc(A2.joined)}</span></div>`:''}
    ${A2.country?`<div>${I('home')}<span>${esc(A2.country)}</span></div>`:''}
    ${med?`<div>${I('later')}<span>Typical video: ${hm(med)}</span></div>`:''}
    ${rate?`<div>${I('hist')}<span>${esc(rate)}</span></div>`:''}
    ${!c.unk&&G[c.g]?`<a href="#g/${c.g}/${c.s}">${I('grid')}<span>${G[c.g].n}${subName(c.g,c.s)?' › '+esc(subName(c.g,c.s)):''}</span></a>`:''}</div>
  <div class="yab"><h4>Slop check</h4><p class="yab-v">${pass?`Passed ${ck2.ok} of ${ck2.tot} checks`:c.vd==='nofit'?'Not slop, but it doesn’t fit any genre here':VD[c.vd]?`${VD[c.vd]}: ${esc(ev.replace(/^[^:]*:\s*/,''))}`:`Hidden: fails ${plural(ck.fail.length,'check')}`}${when?' · checked '+when:''}${nUp?` on its last ${nUp} uploads`:''}${F&&F.st==='loading'?' · checking again now…':''}</p></div>${rows}
  <div class="sft"><a class="btn" href="#settings/slop">Slop filter settings</a><button class="btn w" data-a="close">Close</button></div>`;
}

/* ---------- you ---------- */
function gsOf(c){const x=(ST.cx||{})[c.id]||[];return [...new Set([...(c.vd==='nofit'||(noG(c)&&x.length)?[]:[c.s&&G[c.g]&&G[c.g].S[c.s]?c.g+'/'+c.s:c.g]),...x])]}
function genLine(cid){const t=document.createElement('div');t.innerHTML=pgCreator(cid);const n=t.querySelector('.yc-gs'),o=$('.yc-gs');if(n&&o)o.replaceWith(n)}
function genSheet(cid){const c=CID[cid],x=(ST.cx||{})[cid]||[],m=noG(c)?'':c.g,gs=[...new Set([m,...x.map(k=>k.split('/')[0])])].filter(Boolean);
  return `<div class="shd">${avi(c,40)}<div class="t"><h3>Genres for ${esc(c.short)}</h3><p>A channel can be in more than one genre and sub-genre. Its videos show up in each one.</p></div></div>
  ${window.myAddSec?myAddSec(cid):''}
  <div class="lab">Main genre</div><div class="gch">${PD.genres.map(g=>`<button class="sub" data-a="cgmain" data-id="${cid}|${g.id}" aria-pressed="${m===g.id}">${gdot(g.id)}${g.n}</button>`).join('')}</div>
  <div class="lab">Also in</div><div class="gch">${PD.genres.filter(g=>g.id!==m).map(g=>`<button class="sub" data-a="cgx" data-id="${cid}|${g.id}" aria-pressed="${x.includes(g.id)}">${gdot(g.id)}${g.n}</button>`).join('')}</div>
  ${gs.map(gid=>{const g=G[gid];return g&&g.subs.length?`<div class="lab">Sub-genres in ${g.n}</div><div class="gch">${g.subs.map(sb=>{const own=gid===m&&c.s===sb.id;return `<button class="sub" data-a="cgx" data-id="${cid}|${gid}/${sb.id}" aria-pressed="${own||x.includes(gid+'/'+sb.id)}"${own?' disabled':''}>${esc(sb.n)}</button>`}).join('')}</div>`:''}).join('')}
  <div class="sft"><button class="btn w" data-a="close">Done</button></div>`}
function plGet(id){if(id==='later')return{id,n:'Watch later',v:ST.later,sys:1};if(id==='fav')return{id,n:'Liked videos',v:ST.fav,sys:1};if(id==='dl')return{id,n:'Downloads',v:ST.dl.map(d=>d.id),sys:1,dl:1};return ST.pls.find(p=>p.id===id)}
const ytName=()=>{try{const a=window.GTSignIn&&GTSignIn.account&&GTSignIn.account();return a&&a.n||''}catch(e){return ''}};   // the account chosen after signing in
const ytOn=()=>{try{return !!(GTNative.signedIn&&GTNative.signedIn())}catch(e){return false}};
function subLine(){const j=sjGet();return !j||j.state==='done'?'YouTube, NewPipe or Google Takeout':j.state==='ready'?'The report is ready':`Checking ${Object.keys(j.res||{}).length} of ${j.ch.length}`}
const subShort=()=>{const j=sjGet();return !j||j.state==='done'?'':j.state==='ready'?'Ready':`${Object.keys(j.res||{}).length} of ${j.ch.length}`};   // the same in a word, beside the row's name
/* You, "The wall" (design-lab/you-settings): the videos you watched drift behind the title, then what you keep, line by
   line. Made light from the start, as Music's Library is now: a few small rows the graphics chip moves by itself, a flat
   shade over them (no blur, no mask), still while you can't see them. When something changes, only the lines that changed
   are drawn again (yuRe), so the wall goes on and no picture blinks. */
const imgS=id=>img(id).replace('/hqdefault.jpg','/mqdefault.jpg');   // the same picture, small, for small places
const YU={on:null,hh:0,seen:true,T:0,ob:null,ok:new Map()};
// every video the wall may show: what you watched, newest first, then what you saved. Nothing hidden or blocked
function yuIds(){
  const s=new Set(),T=[],no=new Set(ST.ni),mu=new Set(ST.mut),put=id=>{if(!id||s.has(id)||no.has(id)||VID[id]&&mu.has(VID[id].c.id))return;s.add(id);T.push(id)};
  ST.hist.forEach(h=>put(h.id));ST.later.forEach(put);ST.fav.forEach(put);ST.dl.forEach(d=>put(d.id));ST.pls.forEach(p=>p.v.forEach(put));return T}
const yuN=few=>Math.max(3,Math.ceil((Math.min(innerWidth,1280)+190)/185)+(few||innerWidth>720?0:1));   // pictures across one row
function yuWall(T,n){
  const L=T.slice(0,Math.min(40,n*5));while(L.length<7)L.push('');
  const st=Math.max(1,Math.floor(L.length/5)),still=document.documentElement.classList.contains('gt-lite');   // smooth.js: nothing drifts on a phone that can't keep up
  return [19,16,18,15,17].map((v,r)=>{const h=Array.from({length:n},(_,i)=>{const id=L[(r*(st+(st>1?0:2))+i)%L.length];return id?`<i data-w="${id}"></i>`:'<i></i>'}).join('');return `<div class="yw-r"${still?'':` style="animation-duration:${Math.round(n*185/v)}s"`}>${h}${still?'':h}</div>`}).join('')}
// a row's pictures are shown together, once they're all here (or after a second): one by one, each had the whole row painted again
function yuFill(h){
  $$('.yw-r',h).forEach(r=>{
    const C=$$('i[data-w]',r),U=[...new Set(C.map(i=>i.dataset.w))],ask=U.filter(id=>!YU.ok.has(id));let left=ask.length,t=0,done=false;
    const put=()=>{if(done)return;done=true;clearTimeout(t);const good=U.filter(id=>YU.ok.get(id)!=='');let k=0;C.forEach(i=>{const u=YU.ok.get(i.dataset.w)||(YU.ok.get(i.dataset.w)===''&&good.length?YU.ok.get(good[k++%good.length])||img(good[0]):img(i.dataset.w));i.style.backgroundImage=`url("${u}")`})};
    if(!left){put();return}
    t=setTimeout(put,1000);
    // YouTube answers for a deleted video with a small grey picture: another of the row's stands in for it
    ask.forEach(id=>{const m=new Image(),one=u=>{YU.ok.set(id,u);if(!--left)put()};let again=false;m.onload=()=>one(m.naturalWidth>121?m.src:'');m.onerror=()=>{if(!again&&m.src.includes('dearrow-thumb')){again=true;m.src=YTI(id)}else one('')};m.src=img(id)})})}
// it moves only while it is what you see: not scrolled away, under a menu, on another tab, under Music or a video
const yuCovered=()=>{try{if(window.gtHidden&&gtHidden())return true;for(let w=window;w.parent!==w&&w.frameElement;w=w.parent)if(w.parent.document.body.classList.contains('npo'))return true}catch(e){}return false};
function yuLive(){
  const h=$('#app>.yw-h');if(!h)return;YU.seen=scrollY<YU.hh-50;
  const on=YU.seen&&!document.hidden&&!sheetOn&&!yuCovered();if(h.classList.contains('live')!==on)h.classList.toggle('live',on)}
function yuWatch(on){
  if(!on){if(YU.ob){YU.ob.disconnect();YU.ob=null}return}
  if(YU.ob||!window.MutationObserver)return;
  YU.ob=new MutationObserver(()=>{yuLive();clearTimeout(YU.T);YU.T=setTimeout(yuLive,450)});const o={attributes:true,attributeFilter:['class','style','hidden']};
  YU.ob.observe(sheet,o);try{for(let w=window;w.parent!==w&&w.frameElement;w=w.parent){YU.ob.observe(w.frameElement,o);if(w.frameElement.parentElement)YU.ob.observe(w.frameElement.parentElement,o);YU.ob.observe(w.parent.document.body,o)}}catch(e){}}
addEventListener('scroll',()=>{if(YU.ob&&(scrollY<YU.hh-50)!==YU.seen)yuLive()},{passive:true});
document.addEventListener('visibilitychange',()=>{if(YU.ob)yuLive()});addEventListener('pageshow',()=>{if(YU.ob)yuLive()});
addEventListener('resize',()=>{if(!YU.ob||!YU.on)return;const h=$('#app>.yw-h');if(h)YU.hh=h.offsetHeight;if(!YU.on.fresh&&yuN(YU.on.few)>YU.on.n)re();yuLive()});
function yuMake(){
  need(ST.hist.map(h=>h.id).concat(ST.later,ST.fav));
  const T=yuIds(),fresh=!T.length,few=T.length<12,n=yuN(few),here=window.GTNative?'phone':'device';
  const sec=(id,h,body,r='')=>`<section class="yw-s" id="yw-${id}">${h?`<div class="yw-hd"><h2${id==='history'?' data-l="History (what you watched)"':''}>${h}</h2>${r}</div>`:''}${body}</section>`;
  const row=(h,t,s,p,own)=>`<a class="yw-w" href="${h}">${p}<span class="x"><span class="a"${own?' translate="no"':t==='History'?' data-l="History (what you watched)"':''}>${t}</span>${s?`<small>${s}</small>`:''}</span>${I('chevR')}</a>`;
  const pile=l=>`<span class="yw-p">${l.slice(0,3).reverse().map(id=>`<s><img src="${imgS(id)}" alt="" loading="lazy" decoding="async" width="88" height="50"></s>`).join('')}</span>`,none=k=>`<span class="yw-p no"><s>${I(k)}</s></span>`;
  const line=(h,t,v,a,own)=>`${a?`<button class="yw-l" data-a="${a}" data-id="${h}">`:`<a class="yw-l" href="${h}">`}<span class="a">${t}</span><span class="v"${own?' translate="no"':''}>${v||''}</span>${I('chevR')}${a?'</button>':'</a>'}`;
  // the title's own line: the video you stopped in the middle of, else the last one you watched
  const H=ST.hist.filter(h=>VID[h.id]&&!ST.ni.includes(h.id)&&!ST.mut.includes(VID[h.id].c.id)),un=H.find(h=>h.p>0&&h.p<.95&&!VID[h.id].live),k=un||H[0],kv=k&&VID[k.id],m=un&&kv.dur?Math.max(1,Math.round(kv.dur*(1-un.p)/60)):0;
  const keep=kv?`<div class="yw-k"><a class="tx" href="#" data-a="play" data-id="${kv.id}"><span class="h" data-l="${un?'Keep watching':'Last watched'}">${un?'Keep watching':'Last watched'}</span><small translate="no">${esc(kv.t)}</small>${m?`<small>${m<60?m+' min':hm(m*60)} left</small>`:`<small translate="no">${esc(kv.c.short)}</small>`}</a><button class="go" data-a="play" data-id="${kv.id}" aria-label="${un?'Resume':'Play'}">${I('play')}</button></div>`:'<div class="yw-k"></div>';
  const gear=`<a class="yw-g" href="#settings" aria-label="Video settings">${I('gear')}</a>`;
  const day=new Date().toDateString(),nT=ST.hist.filter(h=>h.at&&new Date(h.at).toDateString()===day).length;
  const wk=[6,5,4,3,2,1,0].map(d=>Object.values((ST.wlog||{})[stDay(d)]||{}).reduce((a,x)=>a+x,0)),top=Math.max(...wk,1),any=Object.keys(ST.wlog||{}).length;
  const bars=`<span class="yw-p w" aria-hidden="true">${wk.map(x=>`<i style="height:${Math.max(4,Math.round(x/top*48))}px"></i>`).join('')}</span>`;
  const seen=H.map(h=>h.id),dlmb=ST.dl.reduce((a,d)=>a+(d.mb||0),0),IC={later:'later',fav:'heart',dl:'dl'};
  const histR=row('#history','History',!ST.hist.length?(ST.hpause?'Paused. New videos aren’t saved':'Nothing watched yet'):ST.hpause?'Paused. New videos aren’t saved':nT?plural(nT,'video')+' today':plural(ST.hist.length,'video'),seen.length?pile(seen):none('hist'))
    +row('#stats','Your stats',any?`${stSum(7)?stT(stSum(7)):'0 min'} this week`:'Counting starts with the next video you play',bars);
  const pls=[plGet('later'),plGet('fav'),...ST.pls,...(CAN_DL?[plGet('dl')]:[])],full=pls.filter(p=>p.v.length),emp=pls.filter(p=>!p.v.length);
  const lists=[...full,...emp].map(p=>row('#pl/'+p.id,esc(p.n),!p.v.length?'Nothing in it yet':plural(p.v.length,'video')+(p.dl?` · ${mb(dlmb)} on this ${here}`:''),p.v.length?pile(p.v):none(IC[p.id]||'list'),!p.sys)).join('');
  const nt=ST.notes[ST.notes.length-1],nv=nt&&vget(nt.vid);
  const note=nt?`<button class="yw-q" data-a="playat" data-id="${nt.vid}|${nt.t}" translate="no"><q>${esc(nt.q||nt.n)}</q><span class="f"><img src="${imgS(nt.vid)}" alt="" loading="lazy" decoding="async" width="78" height="44"><small><span class="a">${esc(nv.t)}</span>${esc(nv.c.short)}</small><em>${I('play')}${clock(nt.t)}</em></span></button>`:'<p class="yw-n">Save a line from any video or its transcript, and it shows up here.</p>';
  const gen=ST.gfol.filter(g=>G[g]),gens=`<div class="yw-gs">${gen.length?gen.map(g=>`<a href="#g/${g}">${gdot(g)}${G[g].n}</a>`).join(''):`<a href="#genres">${I('plus')}Pick genres</a>`}</div>`;
  const kept=line('#settings/slop','Slop filter',`${CH3[ST.set.slop]} · ${nf(PD.slop[['relaxed','balanced','strict'][ST.set.slop]])} channels`)+line('mut','Blocked channels',ST.mut.length?nf(ST.mut.length):'None','taste')+line('words','Muted words',ST.mutW.length?ST.mutW.map(w=>'“'+esc(w)+'”').join(', '):'None','taste',ST.mutW.length)+line('ni','Not interested',ST.ni.length?plural(ST.ni.length,'video'):'None','taste');
  const can=!!(window.GTNative&&GTNative.signIn),inn=can&&ytOn(),nm=inn?ytName():'';
  const act=(t,s,b)=>`<div class="yw-a"><span class="x"><span class="a">${t}</span><small>${s}</small></span>${b}</div>`;
  const acts=(can&&!inn?act('Sign in to YouTube','Optional. Your Feed starts from your recommendations','<button data-a="ytin">Sign in</button>'):'')+act('Bring your subscriptions',subLine(),'<a href="#subs">Choose</a>');
  const acc=line('#settings/data','History and data',`Saved on this ${here}`)
    +(inn?line('#settings/acc','YouTube account',nm?'Signed in as '+esc(nm):'Signed in'):can&&!fresh?line('yt','Sign in to YouTube','Optional','ytin'):'')
    +(fresh?'':line('#subs','Bring your subscriptions',subShort()))
    +(wide()?line('','Open on your phone','','linkdev'):'')
    +`<button class="yw-l" data-a="hpause" role="switch" aria-checked="${!!ST.hpause}"><span class="a">Pause history</span><span class="v"></span><i class="sw"></i></button>`
    +line('','Export my data','','export')
    +(window.GT_UPDATE?line('upd','Check for updates','Version '+esc(GT_UPDATE.version()),'appupd'):'')
    +line('#settings','Video settings','');
  const P1=sec('history','',histR),P2=sec('playlists','Playlists',lists,`<button class="yw-g s" data-a="newpl" aria-label="New playlist">${I('plus')}</button>`),
    P3=sec('notebook','Notebook',note,ST.notes.length?`<a class="yw-all" href="#notes"><span>All</span>${I('chevR')}</a>`:''),P4=sec('genres','Your genres',gens,gen.length?'<a class="yw-all" href="#genres"><span>Edit</span></a>':''),
    P5=sec('kept','Kept away from you',kept),P6=sec('acc','Account and app',acc);
  return {fresh,few,n,T,keep,bare:!kv,gear,here,parts:fresh?[`<section class="yw-s yw-ac">${acts}</section>`,P2,sec('history','History',histR),P4,P5,P3,P6]:[P1,P2,P3,P4,P5,P6]}}
function pgYou(){
  const y=YU.on=yuMake();YU.on.wall=y.fresh?[]:y.T.slice(0,Math.min(40,y.n*5));
  return (y.fresh?`<div class="yw-t0"><div><h1>You</h1><a href="#settings/data"><span>Saved on this ${y.here}</span>${I('chevR')}</a></div>${y.gear}</div>`
    :`<section class="yw-h${y.bare?' sm':''}"><div class="yw-wall" aria-hidden="true">${yuWall(y.T,y.n)}</div><div class="yw-t"><h1>You</h1>${y.gear}</div>${y.keep}</section><nav class="yw-j" aria-label="On this page">${[['history','History'],['playlists','Playlists'],['notebook','Notebook'],['genres','Genres'],['kept','Kept away']].map(([k,t])=>`<button data-a="yjump" data-id="${k}"${k==='history'?' data-l="History (what you watched)"':''}>${t}</button>`).join('')}</nav>`)
    +`<div class="yw-b">${y.parts.join('')}</div>`}
// You again (something was saved, paused, renamed): only what changed. false: the page has to be built anew
function yuRe(){
  const o=YU.on,b=$('#app>.yw-b'),h=$('#app>.yw-h');if(!o||!b||!!h===o.fresh)return false;
  const y=yuMake();if(y.fresh!==o.fresh||y.parts.length!==o.parts.length||b.children.length!==y.parts.length)return false;
  if(h){const all=new Set(y.T);if(!o.wall.every(id=>all.has(id))||o.wall.length<7&&y.T.length>o.wall.length||yuN(o.few)>o.n)return false;
    if(y.keep!==o.keep)$('.yw-k',h).outerHTML=y.keep;if(y.bare!==o.bare){h.classList.toggle('sm',y.bare);YU.hh=h.offsetHeight}}
  y.parts.forEach((p,i)=>{if(p!==o.parts[i])b.children[i].outerHTML=p});
  YU.on=Object.assign(y,{wall:o.wall,n:o.n,few:o.few});return true}
function yuIn(){const h=$('#app>.yw-h');YU.hh=h?h.offsetHeight:0;if(!h){yuWatch(false);return}yuFill(h);yuWatch(true);yuLive();setTimeout(yuLive,600)}
function noteH(n){const v=vget(n.vid);return `<article class="nt"><q>${esc(n.q)}</q>${n.n?`<p class="nn"><b>Your note:</b> ${esc(n.n)}</p>`:''}<div class="row3"><button class="tc" data-a="playat" data-id="${n.vid}|${n.t}">${I('play')}${clock(n.t)}</button><span class="src">${esc(v.t)} · ${esc(v.c.short)}</span><button class="mo" data-a="notemenu" data-id="${n.id}" aria-label="Note options">${I('more')}</button></div></article>`}
function stDay(n){const d=new Date(),p=x=>String(x).padStart(2,'0');d.setHours(12);d.setDate(d.getDate()-n);return `${d.getFullYear()}-${p(d.getMonth()+1)}-${p(d.getDate())}`}
function stSum(days){const lim=days?stDay(days-1):'';let t=0;Object.entries(ST.wlog||{}).forEach(([d,m])=>{if(d>=lim)Object.values(m).forEach(x=>t+=x)});return t}
function stT(s){s=Math.round(s);if(s<60)return s?'under a minute':'none yet';const q=Math.round(s/60),h=Math.floor(q/60),m=q%60;return h?`${h} h ${m} min`:`${m} min`}
function statLine(){const t=stSum(7);return t?`${stT(t)} this week`:''}
function stVid(id){const v=VID[id];if(v)return v;const x=(ST.vx||{})[id];if(!x)return null;const c=CID[x.cid]||{id:x.cid,n:x.ch||'Channel',short:x.ch||'Channel',g:x.g||'history',av:x.av||''};return {id,t:x.t||'Video',c,dur:+x.dur||0}}
const fDate=ts=>new Date(ts).toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric'});
/* Your stats, "Day by day" (design-lab/your-stats): every slice is a video, as tall as the minutes you gave it. A week by
   day, a month as a calendar, all time by week or month; the lists under it follow the time you picked. Drawn in parts, so
   a tap on a day changes that day's videos and nothing else (stRe). */
const SD={on:null};
function stMake(){
  const L=ST.wlog||{},keys=Object.keys(L).sort(),since=keys[0],sum=m=>Object.values(m||{}).reduce((a,x)=>a+x,0),at=k=>new Date(k+'T12:00:00');
  const r=since?U.srange||'w':'a',N=r==='w'?7:r==='m'?30:0,D=n=>L[stDay(n)]||{};
  // all time is never drawn by day (that is Week): by week for five weeks, then by month
  const span=since?Math.round((at(stDay(0))-at(since))/864e5)+1:0,byDay=N;
  if(byDay&&(U.sday==null||U.sday>=byDay)){U.sday=0;for(let n=0;n<byDay;n++)if(sum(D(n))){U.sday=n;break}}
  const day=n=>at(stDay(n)),wd=(d,w)=>d.toLocaleDateString('en-GB',{weekday:w}),t0=x=>x?stT(x):'0 min';
  // one column (W wide), as tall as its minutes: its biggest videos fill it, up to six, none too thin to see
  const slices=(m,h,W)=>{const l=Object.entries(m).filter(x=>x[1]>0).sort((a,b)=>b[1]-a[1]).slice(0,6);if(!l.length)return '';let t=l.reduce((a,x)=>a+x[1],0);
    const room=()=>h-3*(l.length-1);while(l.length>1&&l[l.length-1][1]/t*room()<14)t-=l.pop()[1];
    const pic=(id,big,c)=>`<img${c||''} src="${big?img(id):imgS(id)}" alt="" decoding="async">`;
    // much taller than wide: the picture itself on top, its colours below it (one picture stretched that far shows nothing)
    return l.map(([id,x])=>{const p=Math.max(5,Math.floor(x/t*room())),tall=p>W*1.7;return `<i${tall?' class="t"':''} style="height:${p}px">${pic(id,W>90)}${tall?pic(id,0,` class="c" style="height:${Math.round(W*1.4)}px"`):''}</i>`}).join('')};
  const week=()=>{const T=[6,5,4,3,2,1,0].map(n=>[n,D(n),sum(D(n))]),top=Math.max(...T.map(x=>x[2]),1);
    return `<div class="wt-w">${T.map(([n,m,x])=>`<button data-a="stday" data-id="${n}" aria-label="${wd(day(n),'long')}, ${t0(x)}"><span class="wt-s">${slices(m,x/top*258,42)}</span><small translate="no">${wd(day(n),'short')}</small></button>`).join('')}</div>`};
  // each day is the video it had most of; the more minutes, the brighter
  const month=()=>{const T=Array.from({length:30},(_,k)=>29-k).map(n=>[n,D(n),sum(D(n))]),top=Math.max(...T.map(x=>x[2]),1);
    return `<div class="wt-m">${Array.from({length:7},(_,k)=>`<em translate="no">${wd(new Date(2024,0,1+k),'narrow')}</em>`).join('')}${'<span></span>'.repeat((day(29).getDay()+6)%7)}${T.map(([n,m,x])=>{const b=Object.entries(m).sort((a,c)=>c[1]-a[1])[0];return `<button data-a="stday" data-id="${n}"${x?'':' class="no"'} aria-label="${day(n).toLocaleDateString('en-GB',{weekday:'long',day:'numeric',month:'long'})}, ${t0(x)}">${x?`<img src="${imgS(b[0])}" alt="" decoding="async"><s style="background-color:rgba(0,0,0,${(.62*(1-Math.min(1,x/top*1.25))).toFixed(2)})"></s>`:''}<b translate="no">${day(n).getDate()}</b></button>`}).join('')}</div>`};
  const cols=()=>{const wk=span<=35,o=new Map();for(const k of keys){const d=at(k);if(wk)d.setDate(d.getDate()-(d.getDay()+6)%7);else d.setDate(1);const q=d.getFullYear()*400+d.getMonth()*32+d.getDate(),g=o.get(q)||{d,m:{}};for(const id in L[k])g.m[id]=(g.m[id]||0)+L[k][id];o.set(q,g)}
    const l=[...o.values()].slice(-6),few=l.length<4,W=(325-10*(l.length-1))/l.length,top=Math.max(...l.map(g=>sum(g.m)),1),sh=x=>few?t0(x):x>=3600?Math.round(x/3600)+' h':Math.max(1,Math.round(x/60))+' min';
    const f=(d,o)=>d.toLocaleDateString('en-GB',o),dm={day:'numeric',month:'short'},end=d=>{const e=new Date(d);e.setDate(e.getDate()+6);return e};
    return `<div class="wt-c">${l.map(g=>`<div><b>${sh(sum(g.m))}</b><span class="wt-s">${slices(g.m,sum(g.m)/top*210,W)}</span><small translate="no">${!wk?f(g.d,{month:'short'}):few?f(g.d,dm)+' – '+f(end(g.d),dm):f(g.d,dm)}</small></div>`).join('')}</div>`};
  const mo=v=>VID[v.id]?`<button class="mo" data-a="vm" data-id="${v.id}" aria-label="More for this video">${I('more')}</button>`:'<span></span>';
  const vrow=(v,x)=>`<article class="hrow">${thumb(v)}<div><a href="#" data-a="play" data-id="${v.id}"><h3>${esc(v.t)}</h3></a><p class="mt"><a class="cn" href="#c/${v.c.id}">${esc(v.c.short||v.c.n)}</a>${x?`<br>${x}`:''}</p></div>${mo(v)}</article>`;
  const dayPart=()=>{const n=U.sday,m=D(n),l=Object.entries(m).filter(x=>x[1]>0).sort((a,b)=>b[1]-a[1]).map(([id,x])=>[stVid(id),x]).filter(x=>x[0]);
    return `<section class="wt-d"><h2>${n===0?'Today':n===1?'Yesterday':`<b translate="no">${day(n).toLocaleDateString('en-GB',{weekday:'long',day:'numeric',month:'long'})}</b>`}${sum(m)?`<span>${stT(sum(m))}</span>`:''}</h2>${l.length?`<div class="rows">${l.map(([v,x])=>vrow(v,stT(x))).join('')}</div>`:sum(m)?'':'<p class="wt-n">Nothing watched on this day</p>'}</section>`};
  // the lists: in the time picked above; all time also has who you follow and what you watched before the counting began
  const wt={},vc=ST.vc||{},all=r==='a',lim=N?stDay(N-1):'';for(const k of keys)if(k>=lim)for(const id in L[k])wt[id]=(wt[id]||0)+L[k][id];
  const chs={},ch=c=>chs[c.id]=chs[c.id]||{c,t:0,ids:new Set(),n:0};
  Object.entries(wt).forEach(([id,x])=>{const v=stVid(id);if(v){const o=ch(v.c);o.t+=x;o.ids.add(id)}});
  if(all){ST.hist.forEach(h=>{const v=stVid(h.id);if(v)ch(v.c).ids.add(h.id)});Object.entries(vc).forEach(([id,n])=>{const v=stVid(id);if(v)ch(v.c).n+=n});ST.fol.forEach(id=>{if(CID[id])ch(CID[id])})}
  const fat=ST.fat||{},fs=id=>!ST.fol.includes(id)?'':fat[id]?`following since ${fDate(fat[id])}`:'following',tab=U.stab||'ch',cap=6+40*(U.smore||0);
  const cl=Object.values(chs).sort((a,b)=>b.t-a.t||b.ids.size-a.ids.size),vl=[...new Set([...Object.keys(wt),...(all?Object.keys(vc):[])])].map(id=>({v:stVid(id),t:wt[id]||0,n:vc[id]||0})).filter(x=>x.v).sort((a,b)=>b.t-a.t||b.n-a.n);
  const told=(t,n)=>(all?[n?`Watched ${n===1?'once':n+' times'}`:'',t?stT(t)+' in all':'']:[stT(t),n>1?`Watched ${n} times in all`:'']).filter(Boolean).join(' · ');
  const list=tab==='ch'?`<div class="lst st-l">${cl.slice(0,cap).map(o=>`<a class="lr" href="#c/${o.c.id}"><span class="lr-i">${avi(o.c,40)}</span><span class="lr-t">${esc(o.c.n)}<small>${[o.ids.size?plural(o.ids.size,'video'):'',o.n?plural(o.n,'view'):'',fs(o.c.id)].filter(Boolean).join(' · ')}</small></span>${o.t?`<span class="wt-t">${stT(o.t)}</span>`:''}</a>`).join('')||'<p class="wt-n">Nothing yet.</p>'}</div>`
    :`<div class="rows">${vl.slice(0,cap).map(x=>vrow(x.v,told(x.t,x.n))).join('')||'<p class="wt-n">Nothing yet.</p>'}</div>`;
  const more=(tab==='ch'?cl:vl).length-cap,big=t0(stSum(N)),old=ST.hist.filter(h=>since&&h.at<new Date(since+'T00:00:00').getTime()).length;
  return [`<div class="hd">${back('#you')}<div class="t"><a class="crumb st-cr" href="#you">${I('chevL')}You</a><h1>Your stats</h1>${since?'':'<p>Counting starts with the next video you play</p>'}</div></div>`,
    since?`<div class="wt-top"><p class="wt-big${big.length>10?' l':''}">${big}</p><div class="wt-sg">${[['w','Week'],['m','Month'],['a','All time']].map(([k,t])=>`<button data-a="strange" data-id="${k}" aria-pressed="${r===k}">${t}</button>`).join('')}</div></div>`:'<div></div>',
    since?`<div class="wt-p">${r==='m'?month():byDay?week():cols()}</div>`:'<div></div>',
    since&&byDay?dayPart():'<div></div>',
    `<div class="wt-l"><div class="wt-sw">${[['ch','Channels'],['v','Videos']].map(([k,t])=>`<button data-a="stab" data-id="${k}" aria-pressed="${tab===k}">${t}</button>`).join('')}</div>${list}${more>0?`<div class="more"><button class="btn" data-a="stmore">${more>40?'Show more':'Show all'}</button></div>`:''}</div>`,
    `<div class="wt-f">${since?`<p class="note">Counted on this device since ${fDate(at(since))}</p>`:''}${old?`<p class="note" style="margin-top:8px">${plural(old,'video')} in your history from before ${fDate(at(since))} count as watched, but their watch time wasn’t recorded then.</p>`:''}</div>`]}
function pgStats(){SD.on=stMake();return `<div class="hwrap wts">${SD.on.join('')}</div>`}
function stMark(){$$('#app [data-a=stday]').forEach(b=>{const on=+b.dataset.id===U.sday;b.classList.toggle('on',on);b.setAttribute('aria-pressed',on)})}
function stRe(){const o=SD.on,b=$('#app>.wts');if(!o||!b||b.children.length!==o.length)return false;const y=stMake();y.forEach((p,i)=>{if(p!==o[i])b.children[i].outerHTML=p});SD.on=y;stMark();return true}
function pgHist(){
  const ws=words(U.hq),rs=ws.map(wre);
  const l=ST.hist.map(h=>({h,v:VID[h.id]})).filter(x=>x.v&&rs.every(r=>r.test(x.v.t+' '+x.v.c.n)));
  const grp=[['Today',0,0],['Yesterday',1,1],['Earlier this week',2,6],['Earlier',7,1e9]];
  const body=grp.map(([t,a,b])=>{const g=l.filter(x=>dOf(x.h)>=a&&dOf(x.h)<=b);return g.length?`<section class="hgrp"><h2>${t}</h2><div class="rows">${g.map(({h,v})=>`<article class="hrow">${thumb(v)}<div><a href="#" data-a="play" data-id="${v.id}"><h3>${ws.length?hl(v.t,ws):esc(v.t)}</h3></a><p class="mt"><a class="cn" href="#c/${v.c.id}">${cname(v.c)}</a><br>${h.p>=1?'Watched':`${Math.round(h.p*100)}% watched`}</p></div><button class="mo" data-a="vm" data-id="${v.id}" data-pl="hist" aria-label="More for this video">${I('more')}</button></article>`).join('')}</div></section>`:''}).join('');
  return `<div class="hwrap"><div class="hd">${back('#you')}<div class="t"><a class="crumb st-cr" href="#you">${I('chevL')}You</a><h1 data-l="History (what you watched)">History</h1><p>${plural(ST.hist.length,'video')} · saved on this device</p></div></div>
  <div class="htools"><label class="find">${I('search')}<input id="hq" type="search" value="${esc(U.hq)}" placeholder="Search your history" autocomplete="off"></label>
  <button class="chip" data-a="hpause" aria-pressed="${!!ST.hpause}">${I(ST.hpause?'play':'eyeoff')}${ST.hpause?'Resume history':'Pause history'}</button><button class="chip" data-a="hclear">${I('trash')}Clear all</button></div>
  ${ST.hpause?'<p class="shint">History is paused. New videos you watch aren’t saved, and recommendations don’t use them.</p>':''}
  <div id="hlist">${body||`<div class="emptyb"><b>${ws.length?'Nothing matches':'No history'}</b>${ws.length?'Try another word.':'Videos you watch show up here.'}</div>`}</div></div>`;
}
// search inside a playlist (yours, Watch later, Liked, or a creator's): every word you type must be in the title or
// the channel's name; rows are hidden in place, so the list keeps its numbers and order
function plFind(n){return `<div class="plf"><label class="find">${I('search')}<input id="plq" type="search" placeholder="Search ${n} videos" autocomplete="off" aria-label="Search this playlist"></label><span class="plfn" id="plfn"></span></div>`}
document.addEventListener('input',e=>{if(e.target.id!=='plq')return;const ws=e.target.value.toLowerCase().split(/\s+/).filter(Boolean),rs=[...document.querySelectorAll('[data-plq]')];let n=0;rs.forEach(r=>{const ok=ws.every(w=>r.dataset.plq.includes(w));r.hidden=!ok;if(ok)n++});const c=$('#plfn');if(c)c.textContent=ws.length?`${n} of ${rs.length}`:''});
/* ---------- Watch later rules ----------
   - finished videos can leave by themselves: "finished" is 90% watched, so opening one for a moment, a preview or a
     skim never takes it off the list (off by default: watched videos stay until you remove them)
   - new uploads from channels you pick are added by themselves, newest first; only uploads after you turned it on,
     never Shorts, and a video you removed is never added again */
const WLF=.9;
function wlNote(){const n=Object.keys(ST.wlch||{}).length;return (ST.set.wlDone==='finish'?'Videos leave once you finish them.':'Watched videos stay until you remove them.')+(n?` New uploads from ${plural(n,'channel')} come in by themselves.`:'')}
function wlPrune(){if(ST.set.wlDone!=='finish')return 0;const b=ST.later.length;ST.later=ST.later.filter(id=>prog(id)<WLF);const n=b-ST.later.length;if(n)save();return n}
async function wlAuto(force){
  const ch=ST.wlch||{},ids=Object.keys(ch).filter(c=>/^UC[\w-]{22}$/.test(c));
  if(!ids.length||(!force&&Date.now()-(ST.wlAt||0)<36e5))return;
  ST.wlAt=Date.now();save();
  let l=null;try{l=await fetch('/api/feed?ids='+ids.join(',')).then(r=>r.json())}catch(e){return}
  if(!Array.isArray(l))return;
  const got=new Set(ST.wlGot||[]),add=[];
  for(const x of l){if(!x||!x.id||x.short||got.has(x.id)||ST.later.includes(x.id)||prog(x.id)>.5)continue;const t=Date.parse(x.pub||'');if(!(t>(ch[x.cid]||0)))continue;add.push(x)}
  add.sort((a,b)=>Date.parse(a.pub)-Date.parse(b.pub));
  add.forEach(x=>{ST.later.unshift(x.id);got.add(x.id);if(!VID[x.id]){ST.vx[x.id]={id:x.id,t:x.t,cid:x.cid,ch:x.ch,dur:0,views:x.views||0,pub:(x.pub||'').slice(0,10)};try{mkV(ST.vx[x.id])}catch(e){}}});
  ST.wlGot=[...got].slice(-500);save();
  if(add.length){say(`Added ${plural(add.length,'new video')} to Watch later`);if(cur[0]==='pl'&&cur[1]==='later')re()}
}
function wlSheet(){
  const fol=[...new Set(ST.fol)].map(id=>CID[id]||(ST.ych&&ST.ych[id]?{id,n:ST.ych[id].n||'Channel',av:ST.ych[id].av}:null)).filter(Boolean).sort((a,b)=>(a.n||'').localeCompare(b.n||''));
  const on=ST.wlch||{};
  return `<div class="shd"><div class="t"><h3>Watch later rules</h3></div></div>
  <div class="sg"><div class="lab">When you finish a video</div>${[['keep','Keep it','It stays until you remove it'],['finish','Remove it','Finished means 90% watched. Opening it for a moment, or a preview, never removes it.']].map(([v,t,d])=>`<button class="it" role="radio" aria-checked="${(ST.set.wlDone||'keep')===v}" data-a="wldone" data-id="${v}"><span class="tx">${t}<small>${d}</small></span><span class="rd"></span></button>`).join('')}</div>
  <div class="sg"><div class="lab">Add new uploads by themselves</div>${fol.length?`<div class="wlc">${fol.map(c=>`<button class="wlr" role="switch" aria-checked="${!!on[c.id]}" data-a="wlch" data-id="${c.id}">${avi(c,32)}<span class="wln">${esc(c.n)}</span><span class="tg"></span></button>`).join('')}</div>`:'<p class="note" style="padding:8px 20px">Follow a channel first, then pick it here.</p>'}
  <p class="note" style="padding:8px 20px 4px">Only videos uploaded after you turn a channel on. Never Shorts. A video you remove isn’t added again.</p></div>`;
}
function pgPl(id){
  if(id==='later')wlPrune();
  const p=plGet(id);if(!p)return nope();
  const vs=p.v.map(x=>VID[x]).filter(Boolean),tot=vs.reduce((a,v)=>a+v.dur,0),cv=vs[0]?img(vs[0].id):'';
  const dmb=id=>(ST.dl.find(d=>d.id===id)||{}).mb||0;
  const rows=vs.map((v,i)=>`<article class="pl-r${U.plEdit?' ed':''}" data-i="${i}" data-plq="${esc((v.t+' '+v.c.n).toLowerCase())}"><span class="n num">${i+1}</span>${thumb(v)}<div><a href="#" data-a="plat" data-id="${id}|${v.id}"><h3>${esc(v.t)}</h3></a><p class="mt"><a class="cn" href="#c/${v.c.id}">${cname(v.c)}</a> · ${p.dl?mb(dmb(v.id))+`<span class="dls" data-dls="${v.id}"></span>`:agoV(v)}</p></div>${U.plEdit?`<div class="pl-mv"><button class="ib" data-a="plmv" data-id="${id}|${i}|-1" aria-label="Move up"${i?'':' disabled'}>${I('up')}</button><button class="ib" data-a="plmv" data-id="${id}|${i}|1" aria-label="Move down"${i<vs.length-1?'':' disabled'}>${I('down')}</button><button class="ib" data-a="plrm" data-id="${id}|${i}" aria-label="Remove">${I('x')}</button></div>`:`<button class="mo" data-a="vm" data-id="${v.id}" data-pl="${id}" aria-label="More for this video">${I('more')}</button>`}</article>`).join('');
  const used=ST.dl.reduce((a,d)=>a+d.mb,0);
  return `<div class="plw"><section class="pl-hd${cv?'':' nocv'}"><div class="pl-bg" style="${cv?`background-image:url('${cv}')`:''}"></div>${back('#you')}<a class="crumb st-cr" href="#you">${I('chevL')}You</a>${cv?`<div class="pl-cv"><img src="${cv}" alt=""></div>`:''}<h1>${esc(p.n)}</h1>${vs.length?`<p>${plural(vs.length,'video')} · ${hm(tot)}${p.dl?` · ${mb(used)} saved`:p.sys?'':' · Only you can see it'}</p>`:p.sys?'':'<p>Only you can see it</p>'}
    ${vs.length||!p.sys?`<div class="pl-acts">${vs.length?`<button class="btn w" data-a="plplay" data-id="${id}"${vs.length?'':' disabled'}>${I('play')}Play all</button><button class="btn" data-a="plshuf" data-id="${id}"${vs.length>1?'':' disabled'}>${I('shuffle')}Shuffle</button><button class="btn" data-a="plrev" data-id="${id}"${vs.length>1?'':' disabled'}>${I('rev')}Reverse</button>`:''}<button class="btn ic" data-a="plmenu" data-id="${id}" aria-label="Playlist options">${I('more')}</button></div>`:''}
    ${p.dl&&vs.length?`<div class="lst stor" style="margin-top:16px;background:rgba(255,255,255,.06)"><b>${mb(used)}</b> <span style="color:var(--mute);font-size:13px">used by downloads</span><p>${PDL?'Saved in genretube on this phone, so they play with no internet connection.':'Saved on the computer that runs genretube, so they play with no internet connection.'}</p></div>`:''}
  </section><div>
  ${vs.length>5&&!U.plEdit?plFind(vs.length):''}${vs.length?`<div class="pl-tools"><span>${U.plEdit?'Move with the arrows. Changes save as you go.':p.id==='later'?wlNote():''}</span>${p.id==='later'&&!U.plEdit?`<button class="btn sm" data-a="wlrules">${I('tune')}Rules</button>`:''}<button class="btn sm${U.plEdit?' w':''}" data-a="pledit">${U.plEdit?'Done':`${I('edit')}Edit order`}</button></div>${rows}`
    :`<div class="emptyb"><b>Nothing here yet</b>${p.dl?'Tap ⋮ on any video, then Download. It plays with no internet connection.':'Tap ⋮ on any video to save it here.'}${p.id==='later'?`<br><button class="btn sm" data-a="wlrules" style="margin-top:12px">${I('tune')}Add new uploads by themselves</button>`:''}</div>`}
  </div></div>`;
}
function pgNotes(){
  const by={};ST.notes.forEach(n=>(by[n.vid]=by[n.vid]||[]).push(n));
  return `<div class="hwrap"><div class="hd">${back('#you')}<div class="t"><a class="crumb st-cr" href="#you">${I('chevL')}You</a><h1>Notebook</h1><p>${ST.notes.length?plural(ST.notes.length,'note')+' · highlights':'Highlights'} from what you watched and read</p></div>${ST.notes.length?`<button class="btn" data-a="notescopy">${I('copy')}Copy all</button>`:''}</div>
  ${Object.entries(by).map(([vid,ns])=>{const v=vget(vid);return `<section class="hgrp"><article class="hrow" style="margin-bottom:14px">${thumb(v)}<div><a href="#" data-a="play" data-id="${v.id}"><h3>${esc(v.t)}</h3></a><p class="mt"><a class="cn" href="#c/${v.c.id}">${cname(v.c)}</a><br>${plural(ns.length,'note')}</p></div><span></span></article><div class="nts">${ns.sort((a,b)=>a.t-b.t).map(noteH).join('')}</div></section>`}).join('')||'<div class="emptyb"><b>No notes yet</b>Select text while reading, or tap the quote button on a video’s transcript.</div>'}</div>`;
}

/* ---------- search ---------- */
function hay(v){return v._h||(v._h=(v.t+' | '+v.c.n+' | '+subName(v.c.g,v.s)+' | '+G[v.c.g].n).toLowerCase())}
function runSearch(q){
  const ws=words(q);if(!ws.length)return null;const rs=ws.map(wre),f=U.sf;
  let vs=V.filter(v=>v.c.v==='p'&&rs.every(r=>r.test(hay(v))));
  const all=vs.length;vs=vs.filter(okV);const nmut=all-vs.length;
  if(f.date!=='any'){const lim={week:7,month:31,year:365}[f.date];vs=vs.filter(v=>days(v.pub)<=lim)}
  if(f.len!=='any')vs=vs.filter(v=>f.len==='short'?v.dur<1200:f.len==='mid'?v.dur>=1200&&v.dur<=3600:v.dur>3600);
  vs.forEach(v=>{const t=v.t.toLowerCase();let s=0;rs.forEach(r=>{if(r.test(t))s+=3});if(rs.every(r=>r.test(v.c.n.toLowerCase())))s+=2;v._s=s+Math.log10(1+v.views)*.4-days(v.pub)/500});
  vs.sort(f.sort==='new'?(a,b)=>b.pub.localeCompare(a.pub):f.sort==='views'?(a,b)=>b.views-a.views:(a,b)=>b._s-a._s);
  const chs=CHS.filter(c=>c.v==='p'&&!ST.mut.includes(c.id)&&rs.every(r=>r.test(c.n+' '+c.h))).sort((a,b)=>b.su-a.su);
  const slop=CHS.filter(c=>c.v==='r'&&rs.every(r=>r.test(c.n+' '+c.h+' '+subName(c.g,c.s)+' '+G[c.g].n+' '+(c.d||'').slice(0,300))));
  const subs=[];PD.genres.forEach(g=>g.subs.forEach(s=>{if(rs.every(r=>r.test(s.n+' '+g.n)))subs.push([g,s])}));
  const said=[];
  return{vs,chs,slop,subs,said,nmut,ws};
}
function sugg(t){
  const ws=words(t);if(!ws.length)return[];const rs=ws.map(wre),out=[];
  PD.genres.forEach(g=>g.subs.forEach(s=>{if(out.length<2&&rs.every(r=>r.test(s.n)))out.push({k:'sub',g,s})}));
  CHS.filter(c=>c.v==='p'&&rs.every(r=>r.test(c.n))).sort((a,b)=>b.su-a.su).slice(0,2).forEach(c=>out.push({k:'ch',c}));
  // complete phrases first (the whole title part fits in 6 words); ones cut short only fill what is left
  const seen=new Set(),late=[];
  const FILL=/(\s+(a|an|the|and|or|but|of|to|in|on|at|by|for|from|with|into|about|as|is|are|was|were|be|been|has|have|had|do|does|did|can|will|would|that|this|these|those|its|it’s|isn’t|what’s|your|my|our|their|his|her|you|we|i|how|why|what|almost|too|so|very|entire|every|all|ft\.?))+$/;
  for(const v of [...V].sort((a,b)=>b.views-a.views)){
    if(out.length>=9)break;const tl=v.t.toLowerCase();if(!rs.every(r=>r.test(tl)))continue;
    const seg=tl.split(/\s[|\-–—:•]\s|:\s|[?!()\[\]|"“”]/).find(x=>rs.every(r=>r.test(x)));if(!seg)continue;
    const m=seg.search(rs[0]);const wl=seg.slice(Math.max(0,m)).replace(/^[^\p{L}\p{N}]+/u,'').split(/\s+/).filter(Boolean);
    const cut=wl.length>6;const ph=wl.slice(0,cut?5:6).join(' ').replace(/[^\p{L}\p{N}]+$/u,'').replace(/(\s+#?\d+)+$/,'').replace(FILL,'').trim();
    if(ph.length<3||seen.has(ph))continue;seen.add(ph);
    if(cut)late.push({k:'q',q:ph});else out.push({k:'q',q:ph});
  }
  while(out.length<9&&late.length)out.push(late.shift());
  return out;
}
function pgSearch(q){
  U.sq=q||'';
  return `<div class="sr-top">${back('#you')}<div class="sr-f"><input id="sq" type="search" value="${esc(U.sq)}" placeholder="${SG?'Search in '+esc(sgName()):'Search genretube'}" enterkeyhint="search" autocomplete="off" spellcheck="false" aria-label="${SG?'Search in '+esc(sgName()):'Search'}"><button class="ib" data-a="sqx" aria-label="Clear search"${U.sq?'':' hidden'}>${I('x')}</button></div></div>${SG?`<div class="sr-scope" style="--gc:${G[SG.g].c}"><span>Searching in</span><a class="chip on" href="#g/${SG.g}${SG.s?'/'+SG.s:''}">${esc(sgName())}</a><button class="chip" data-a="sgx" aria-label="Search all genres instead">${I('x')}All genres</button></div>`:''}<div id="srb">${srBody(U.sq)}</div>`;
}
function srBody(text){if(!text.trim())return srEmpty();if(text!==U.sq)return srSugg(text);return srRes(U.sq)}
let TRY=null;
const tryList=()=>{if(TRY)return TRY;const n={};V.forEach(v=>{if(v.c&&v.s){const k=v.c.g+'/'+v.s;n[k]=(n[k]||0)+1;}});
  const subs=PD.genres.flatMap(g=>g.subs.map(x=>({g:g.id,s:x.id,n:x.n,k:n[g.id+'/'+x.id]||0}))).filter(x=>x.k>=20);
  const pick=[],used=new Set();for(const x of subs.sort((a,b)=>b.k-a.k)){if(used.has(x.g))continue;used.add(x.g);pick.push(x);if(pick.length>=8)break;}
  return TRY=pick;};
function srEmpty(){
  const tr=ST.rec.length>=6?[]:tryList();
  return `<div class="sr-e">${ST.rec.map(r=>`<div class="sg"><span style="color:var(--mute);display:grid">${I('hist')}</span><a href="#search/${encodeURIComponent(r)}">${esc(r)}</a><button class="fill" data-a="recrm" data-id="${esc(r)}" aria-label="Remove ${esc(r)} from recent searches">${I('x')}</button></div>`).join('')}${tr.length?`<p class="sr-try">${ST.rec.length?'Or explore a genre':'Explore a genre, or search for a video, creator or topic'}</p>${tr.map(x=>`<div class="sg"><span style="display:grid;place-items:center;width:16px">${gdot(x.g)}</span><a href="#g/${x.g}/${x.s}">${esc(x.n)}</a></div>`).join('')}`:''}</div>`;
}
function srSugg(t){
  const l=sugg(t),ws=words(t),k=t.trim().toLowerCase();let S=LIVE.sg[k];
  if(!S&&k){S=LIVE.sg[k]={st:'loading',l:[]};fetch('/api/suggest?q='+encodeURIComponent(t.trim())).then(r=>r.json()).then(d=>{S.l=Array.isArray(d)?d:[];S.st='ok';LIVE.sgLast=S;const i=$('#sq');if(i&&i.value===t&&cur[0]==='search')$('#srb').innerHTML=srSugg(t)}).catch(()=>{S.st='err'})}
  const yq=(S&&S.st==='ok'?S.l:(LIVE.sgLast?LIVE.sgLast.l.filter(q=>q.startsWith(k)):[])).slice(0,8);
  const items=[...yq.map(q=>({k:'q',q})),...l.filter(s=>s.k!=='q').slice(0,3),...(yq.length?[]:l.filter(s=>s.k==='q'))];
  return `<div class="sr-e">${items.map(s=>s.k==='sub'?`<a class="sg" href="#g/${s.g.id}/${s.s.id}">${I('grid')}<span>${hl(s.s.n,ws)}<span class="k">· sub-genre</span></span><span></span></a>`
    :s.k==='ch'?`<a class="sg" href="#c/${s.c.id}">${avi(s.c,24)}<span>${hl(s.c.short,ws)}<span class="k">· channel</span></span><span></span></a>`
    :`<div class="sg">${I('search')}<a href="#search/${encodeURIComponent(s.q)}">${hl(s.q,ws)}</a><button class="fill" data-a="sfill" data-id="${esc(s.q)}" aria-label="Edit with “${esc(s.q)}”">${I('arrowUL')}</button></div>`).join('')}</div>`;
}
function snip(s,ws){const m=s.search(wre(ws[0]));const a=Math.max(0,m-50);let r=s.slice(a,a+150);if(a>0)r=r.replace(/^\S*\s/,'');if(a+150<s.length)r=r.replace(/\s\S*$/,'');return r}
const LIVE={yt:{},ts:{},ch:{},cs:{},sg:{},chq:{},sim:{},ct:{},cab:{},ypl:{}};
/* search v2 */
// probable slop is marked, not removed; "Hide it" in Filters removes it
function shortWhy(w){w=String(w||'');const m=[[/attack a political side/i,'one-sided political outrage'],[/edgelord|brain-rot/i,'edgelord or brain-rot bait'],[/^shorts only/i,'Shorts only, no long videos'],[/mostly short videos/i,'mostly short videos'],[/too little to judge/i,'too new or small to judge'],[/fake verified/i,'fake “verified” name'],[/labels \d+ of \d+.*made with ai/i,'YouTube labels it “Made with AI”'],[/"ai" is in its name|ai channel name/i,'AI in its name'],[/description says ai/i,'its description says AI makes it'],[/comments say it is ai/i,'comments say AI voice'],[/ai analysed|ai reveals|ai-made/i,'“AI reveals” videos'],[/sleep|marathon|relax/i,'sleep or relax farm'],[/mystery|shock-list/i,'mystery-bait titles'],[/same label|template/i,'mass-produced titles'],[/uploads a week/i,'uploads too fast'],[/title bait|clickbait/i,'clickbait titles'],[/dislike/i,'many dislikes'],[/like per/i,'few likes']];for(const[r,t]of m)if(r.test(w))return t;return w.replace(/\s*[(:].*$/,'').slice(0,40)||'failed a check'}
function slopWhy(x){if(x.flag)return shortWhy(x.flag);const k=x.check;if(k&&k.verdict&&k.verdict!=='passed')return shortWhy(k.why);return ''}
let SG=(()=>{try{return JSON.parse(sessionStorage.getItem('gt.sg')||'null')}catch(e){return null}})();
function setSG(x){SG=x&&G[x.g]?{g:x.g,s:x.s&&subName(x.g,x.s)?x.s:''}:null;try{sessionStorage.setItem('gt.sg',JSON.stringify(SG))}catch(e){}}
const sgName=()=>SG&&G[SG.g]?(SG.s?subName(SG.g,SG.s):G[SG.g].n):'';
// YouTube is asked with the genre's name added (unless the words are already there), then results placed in other genres are dropped
const yq=q=>{if(!SG||!G[SG.g])return q;const add=[SG.s?subName(SG.g,SG.s):'',G[SG.g].n].filter(Boolean).filter(w=>!q.toLowerCase().includes(w.toLowerCase()));return add.length?q+' '+add[0]:q};
const inSG=v=>{if(!SG)return true;if(!v||!v.c)return false;const c=v.c;
  if(!c.unk)return (c.g===SG.g&&(!SG.s||v.s===SG.s||c.s===SG.s))||inGx(c,SG.g,SG.s);
  const gg=v.gg||c.gg;return !gg||gg===SG.g};
const inSGc=c=>!SG||(c.unk?(!c.gg||c.gg===SG.g):(c.g===SG.g&&(!SG.s||c.s===SG.s))||inGx(c,SG.g,SG.s));
const ytKey=q=>[q.toLowerCase(),U.sf.sort,U.sf.date,U.sf.len,SG?SG.g+'/'+SG.s:''].join('|');
function ytParams(){const f=U.sf;return '&sort='+({new:'date',views:'views'}[f.sort]||'')+'&date='+(f.date==='any'?'':f.date)+'&len='+({mid:'long',long:'long'}[f.len]||'')}
// a Short from YouTube's shelves: not from a channel that failed the check or that the trained check rates 99% slop-like
// (Shorts only; videos keep the Balanced rule), not an ad, not a known slop title
const shortBad=x=>{if(ST.mut.includes(x.cid)||ST.ni.includes(x.id))return 1;if(x.flag)return 1;if(x.check&&(x.check.verdict==='rejected'||x.check.doubt))return 1;const c=x.cid&&CID[x.cid];if(c&&!c.unk&&c.v==='r')return 1;return /(^|\s)#ad\b|#sponsored|\bsponsored\b|\bpaid partnership\b/i.test(x.t||'')||(x.bait||0)>=.6};
function ytLoad(o,q,c){
  // a page that hangs gives up after 12 s, so the next scroll can try again (a hung page stopped all loading)
  // after the first page, more results come from YouTube's Videos filter (V:): its pages hold about 20 videos, while
  // the mixed pages after the first hold 25 Shorts and only 4 or 5 videos
  // M: is the mixed stream again, for the Shorts tab (its pages carry the Shorts shelves)
  const vs=c&&c.startsWith('V:'),mx=c&&c.startsWith('M:'),ct=vs||mx?c.slice(2):c;
  Promise.race([fetch('/api/vsearch?q='+encodeURIComponent(yq(q))+ytParams()+(o.live?'&type=live':vs?'&type=video':'')+(ct?'&c='+encodeURIComponent(ct):'')).then(r=>r.json()),new Promise((_,no)=>setTimeout(()=>no('slow'),c?12000:20000))]).then(d=>{if(d.error)throw 0;
    if(c&&(mx?'M:'+o.mnext:o.next)!==c)return;   // a late answer for a page already given up on
    const seen=new Set(o.vs.map(y=>y.v.id));const add=(d.videos||[]).filter(x=>x.id&&((x.dur||0)>=61||o.live)&&!seen.has(x.id)&&seen.add(x.id)).map(x=>({v:mkV(x),check:x.check,flag:x.flag||(fakeName(x.ch)?'fake verified name':null)}));
    o.vs.push(...add);
    // YouTube's Shorts shelves and its channel cards, kept in its order
    o.sh=o.sh||[];(d.shorts||[]).forEach(x=>{if(x.id&&!o.sh.some(y=>y.id===x.id)&&!shortBad(x))o.sh.push(x)});
    if(!c)o.yc=(d.channels||[]).filter(x=>/^UC[\w-]{22}$/.test(x.id||'')).map(x=>({c:mkCh({id:x.id,n:x.name,handle:x.handle,su:x.subs,av:x.av,vf:x.verified,d:x.desc}),su:x.subs,check:x.check,flag:x.flag||(fakeName(x.name)?'fake verified name':null)}));
    (o.yc||[]).forEach(x=>{if(x.su&&!x.c.su)x.c.su=x.su});
    // later pages can be all Shorts or repeats: three empty pages in a row, or the same page again, is the end
    if(mx){o.mnext=d.next&&d.next!==ct?d.next:null;o.more=0;srRefresh(q);setTimeout(srAuto,60);return}
    if(!c)o.mnext=d.next||null;
    o.empty=c&&!add.length?(o.empty||0)+1:0;
    const nx=d.next&&d.next!==ct&&o.empty<3?d.next:null;o.next=o.live?nx:!c?'V:':nx?'V:'+nx:null;o.st='ok';o.more=0;srRefresh(q);if(c)setTimeout(srAuto,60);
    // the second page is fetched right after the first, so scrolling down never waits on YouTube
    if(!c&&o.next)setTimeout(()=>{if(cur[0]==='search'&&o.next&&!o.more){o.more=1;ytLoad(o,q,o.next)}},1500);
    const unk=[...new Set(add.filter(x=>!x.check&&!x.flag).map(x=>x.v.c.id))].filter(id=>/^UC[\w-]{22}$/.test(id));
    if(unk.length)acPoll(o,q,unk.slice(0,60),0);
  }).catch(e=>{if(c){o.more=0;if(e!=='slow')o.next=null}else o.st='err';srRefresh(q)})}
// channels nobody has checked yet are checked now, first in the queue, and marked as each check finishes
function acPoll(o,q,ids,n){
  if(cur[0]!=='search'){o.pend=0;return}
  fetch('/api/autocheck?ids='+ids.join(',')+(n&&n%4?'':'&first=1')).then(r=>r.json()).then(m=>{
    let got=0;o.vs.forEach(x=>{const k=m[x.v.c.id];if(k&&typeof k==='object'&&k.verdict&&!x.check){x.check=k;got++;if(k.g&&G[k.g]&&k.g_sure!==false&&x.v.c.unk){x.v.c.gg=k.g}}});
    o.cs=Object.assign(o.cs||{},m);if(got)srRefresh(q);
    const left=ids.filter(id=>m[id]==='pending');
    o.pend=left.length;
    if(left.length&&n<90&&cur[0]==='search')setTimeout(()=>acPoll(o,q,left,n+1),n<5?2500:5000);
    else{o.pend=0;srRefresh(q)}
  }).catch(()=>{if(n<90&&cur[0]==='search')setTimeout(()=>acPoll(o,q,ids,n+1),5000);else{o.pend=0;srRefresh(q)}})}
function ytSearch(q){const k=ytKey(q);if(LIVE.yt[k])return LIVE.yt[k];const o=LIVE.yt[k]={st:'loading',vs:[],next:null};ytLoad(o,q);return o}
function ytLive(q){const k='live|'+ytKey(q);if(LIVE.yt[k])return LIVE.yt[k];const o=LIVE.yt[k]={st:'loading',vs:[],next:null,live:1};ytLoad(o,q);return o}
// results load by themselves as you scroll (there was a "Show more" button to tap every 20 results); it starts
// two and a half screens before the end, so the next ones are usually there before you get to them
function srAuto(){if(cur[0]!=='search')return;const b=document.querySelector('#srb .more [data-a=smore]:not([disabled])');if(b&&b.getBoundingClientRect().top<innerHeight*2.5)b.click()}
addEventListener('scroll',srAuto,{passive:true});setInterval(()=>{if(!document.hidden)srAuto()},1000);   // also when a page brought nothing new and you're already at the end
function ytMore(q){const o=ytSearch(q);if(o.st!=='ok'||o.more)return;if(U.stype==='shorts'){if(!o.mnext)return;o.more=1;ytLoad(o,q,'M:'+o.mnext);return}if(!o.next)return;o.more=1;ytLoad(o,q,o.next)}
function csSearch(q){const k=q.toLowerCase();if(LIVE.cs[k])return LIVE.cs[k];const o=LIVE.cs[k]={st:'loading',l:[]};
  fetch('/api/csearch?q='+encodeURIComponent(q)).then(r=>r.json()).then(d=>{o.l=(Array.isArray(d)?d:[]).filter(x=>/^UC[\w-]{22}$/.test(x.id||'')).map(x=>({c:mkCh({id:x.id,n:x.name,handle:x.handle,su:x.subs,av:x.av||x.thumb,vf:x.verified,d:x.desc}),check:x.check,flag:x.flag||(fakeName(x.name)?'fake verified name':null)}));o.st='ok';srRefresh(q)}).catch(()=>{o.st='err';srRefresh(q)});
  return o}
// start the searches while the person is still typing, so Enter shows results at once
let preT=0;function prefetch(t){clearTimeout(preT);t=t.trim();if(t.length<2)return;preT=setTimeout(()=>{ytSearch(t);csSearch(t)},350)}
// channel search: the whole channel on YouTube, not only what's loaded
function chq(c,q){const k=c.id+'|'+q.toLowerCase();if(LIVE.chq[k])return LIVE.chq[k];const o=LIVE.chq[k]={st:'loading',vs:[]};
  fetch('/api/channel/'+c.id+'?q='+encodeURIComponent(q)).then(r=>r.json()).then(d=>{o.vs=(d.videos||[]).filter(x=>x.id&&!(typeof x.dur==='number'&&x.dur>0&&x.dur<61)).map(x=>mkV({...x,cid:x.cid||c.id,ch:x.ch||c.n}));o.st='ok';chqRefresh(c,q)}).catch(()=>{o.st='err';chqRefresh(c,q)});
  return o}
function chqRefresh(c,q){if(cur[0]==='c'&&cur[1]===c.id&&U.csrch&&U.cq.trim().toLowerCase()===q.toLowerCase()){const b=$('#crb');if(b)b.innerHTML=crBody(c)}}
let chqT=0;
function tsSearch(q){const k=q.toLowerCase();if(LIVE.ts[k])return LIVE.ts[k];const o=LIVE.ts[k]={st:'loading',hits:[]};
  const ids=[...new Set([...ST.hist.map(h=>h.id),...ST.later,...ST.fav,...ST.pls.flatMap(p=>p.v),...V.filter(v=>isFol(v.c.id)).sort((a,b)=>b.pub.localeCompare(a.pub)).map(v=>v.id)])].slice(0,600);
  fetch('/api/tsearch?q='+encodeURIComponent(q)+'&ids='+ids.join(',')).then(r=>r.json()).then(d=>{o.hits=(d.hits||[]).filter(h=>VID[h.id]&&h.at&&h.at.length);o.st='ok';srRefresh(q)}).catch(()=>{o.st='err';srRefresh(q)});
  return o}
/* For you: the same YouTube results, re-ordered by what this person watches (creators, genres, sub-genres, topics).
   YouTube's order stays the default (All); a second page of results is fetched first so there is more to re-order. */
const FYSTOP=new Set(['with','from','this','that','what','when','your','have','will','about','video','videos','full','part','episode','official','how','why','the','and','for','2023','2024','2025','2026','into','they','them','just','more','most','best','ever','every']);
function fyProfile(){const fav=ST.fav||[],k=ST.hist.length+'|'+ST.fol.length+'|'+ST.gfol.length+'|'+fav.length+'|'+(ST.hist[0]||{}).id;if(fyProfile.k===k)return fyProfile.p;
  const ch=new Map(),g=new Map(),sub=new Map(),tok=new Map();let n=0;
  ST.hist.slice(0,400).forEach((h,i)=>{const v=VID[h.id];if(!v)return;const w=(.5+Math.min(1,h.p||0))*(i<50?1.5:1);n+=w;
    ch.set(v.c.id,(ch.get(v.c.id)||0)+w);g.set(v.c.g,(g.get(v.c.g)||0)+w);const sk=v.c.g+'/'+(v.s||v.c.s);sub.set(sk,(sub.get(sk)||0)+w);
    words(v.t).forEach(t=>{if(t.length>3&&!FYSTOP.has(t))tok.set(t,(tok.get(t)||0)+w)})});
  fav.forEach(id=>{const v=VID[id];if(v){ch.set(v.c.id,(ch.get(v.c.id)||0)+2);g.set(v.c.g,(g.get(v.c.g)||0)+1);n+=1}});
  // how long the videos this person finishes are: a site of long videos assumes 15 min until there is history
  const ds=ST.hist.slice(0,200).map(h=>(VID[h.id]||{}).dur).filter(d=>d>0).sort((a,b)=>a-b),med=ds.length>=5?ds[ds.length>>1]:900;
  const p={ch,g,sub,tok,med,n:Math.max(1,n),fol:new Set(ST.fol),gfol:new Set(ST.gfol),has:n>0||ST.fol.length>0||ST.gfol.length>0};
  fyProfile.k=k;fyProfile.p=p;return p}
function fyRank(list,p,why){const N=Math.max(1,list.length);return list.map((v,i)=>{const c=v.c;let s=2.2*(1-i/N),r='';
    // a channel outside the catalog has only a guess from one title: it counts for half, and no guess counts for nothing
    const cg=c.unk?c.gg:c.g,gm=c.unk?.5:1;
    const cw=p.ch.get(c.id)||0,gs=gm*(p.g.get(cg)||0)/p.n,ss=gm*(p.sub.get(cg+'/'+(v.s||c.s))||0)/p.n;
    if(p.fol.has(c.id)){s+=3;r='A creator you follow'}else if(cw){s+=Math.min(3.5,1.2*Math.log2(1+cw));r='A creator you watch'}
    s+=3*gs+2.5*ss+(p.gfol.has(cg)?.6*gm:0);
    // much shorter than what this person watches (music videos, clips): further down
    if(v.dur&&v.dur<240&&p.med>=480)s-=1.8;else if(v.dur&&v.dur<p.med/4)s-=.6;
    let t=0;words(v.t).forEach(w=>{const f=w.length>3&&!FYSTOP.has(w)&&p.tok.get(w);if(f)t+=Math.log(1+f)});s+=Math.min(2,t*.35);
    if(!r&&(ss>.08||gs>.15)&&G[cg])r='Like the '+G[cg].n+' videos you watch';
    if(!r&&t>1.5)r='Close to topics you watch';
    const pr=prog(v.id);if(pr>=.9){s-=2.5;r='Watched'}else if(pr>0&&!r)r='Started';
    if(why(v))s-=4;return {v,s,r}}).sort((a,b)=>b.s-a.s)}
/* For you, the genretube way (All keeps YouTube's order): niche, slop-checked videos about what you searched, tuned to you.
   From the catalog and from YouTube's results on channels that passed the check, ranked by how well they fit the search,
   then by quality for the channel's size (smaller channels first, the giant mainstream ones last unless you follow them),
   then by what you watch. Two at most from one creator in a row of results. */
function fyNiche(q,R,Y,why){
  const ws=words(q).filter(w=>w.length>1&&!FYSTOP.has(w));if(!ws.length)return [];
  const rs=ws.map(wre),p=fyProfile(),subK=new Set(R.subs.map(([g,s])=>g.id+'/'+s.id));
  const yOkId=new Set();[...Y.vs,...(Y.fy?Y.fy.vs:[])].forEach(x=>{if(x.check&&x.check.verdict==='passed'&&!x.check.doubt&&!x.flag)yOkId.add(x.v.id)});
  const fit=v=>{const t=v.t.toLowerCase(),h=hay(v);let n=0,tn=0;rs.forEach(r=>{if(r.test(t)){n+=1;tn+=1}else if(r.test(h))n+=.6});
    const cg=v.c.unk?v.c.gg:v.c.g;if(subK.has(cg+'/'+(v.s||v.c.s)))n+=.8;return {f:n/rs.length,tn}};
  const cand=new Map();
  // the catalog: every video that fits most of what you typed (not only exact matches), on a channel that passed
  V.forEach(v=>{if(v.c.v!=='p'||!okV(v)||!inSG(v))return;const x=fit(v);if(x.f>=.6&&(x.tn>0||rs.length===1&&x.f>=1))cand.set(v.id,{v,f:x.f})});
  // YouTube's results, only from channels that passed the check
  [...Y.vs,...(Y.fy?Y.fy.vs:[])].forEach(x=>{const v=x.v;if(!v||cand.has(v.id)||!okV(v)||!inSG(v)||(v.dur&&v.dur<61))return;if(!(yOkId.has(v.id)||v.c.v==='p'))return;const f=fit(v).f;cand.set(v.id,{v,f:Math.max(f,.7)})});
  const out=[];
  cand.forEach(({v,f})=>{const c=v.c,su=c.su||0,fol=p.fol.has(c.id);
    if(why(v))return;
    let s=4*f,r='';
    // quality for the channel's size: smaller channels and videos that did well for their audience come first
    const reach=v.views&&su?Math.min(3,v.views/Math.max(su,2e4)):.4;s+=.6*Math.log2(1+reach*2);
    if(!fol){if(su&&su<3e5){s+=.9;r='A deep cut'}else if(su&&su<1e6)s+=.5;else if(su>=5e6)s-=1.6;else if(su>=2e6)s-=.6}
    // what you watch
    const cg=c.unk?c.gg:c.g,gm=c.unk?.5:1,cw=p.ch.get(c.id)||0;
    if(fol){s+=2;r='A creator you follow'}else if(cw){s+=Math.min(2,Math.log2(1+cw));r='A creator you watch'}
    s+=2*gm*(p.g.get(cg)||0)/p.n+2*gm*(p.sub.get(cg+'/'+(v.s||c.s))||0)/p.n+(p.gfol.has(cg)?.5:0);
    let t=0;words(v.t).forEach(w=>{const k=w.length>3&&!FYSTOP.has(w)&&p.tok.get(w);if(k)t+=Math.log(1+k)});s+=Math.min(1.2,t*.25);
    if(!r&&G[cg]&&((p.sub.get(cg+'/'+(v.s||c.s))||0)/p.n>.08))r='Like the '+G[cg].n+' videos you watch';
    if(v.dur&&v.dur<240&&p.med>=480)s-=1.5;
    if(v.pub)s+=.5*Math.max(0,1-days(v.pub)/730);
    const pr=prog(v.id);if(pr>=.9){s-=3;r='Watched'}else if(pr>0&&!r)r='Started';
    out.push({v,s,r:r||(G[cg]?G[cg].n+' › '+subName(cg,v.s||c.s):'')});
  });
  out.sort((a,b)=>b.s-a.s);
  // no creator more than twice in the first 20, and never twice in a row
  const res=[],per={},late=[];
  for(const x of out){const id=x.v.c.id;if(res.length<20&&((per[id]||0)>=2||(res.length&&res[res.length-1].v.c.id===id))){late.push(x);continue}per[id]=(per[id]||0)+1;res.push(x)}
  return res.concat(late);
}
function fyPrep(q,Y){if(Y.st!=='ok'||Y.fy)return;Y.fy={st:'loading',vs:[]};
  const done=()=>{if(Y.fy.st==='ok')return;Y.fy.st='ok';Y.fy.at=performance.now();srRefresh(q)};
  if(!Y.next&&!Y.mnext){setTimeout(done,400);return}
  fetch('/api/vsearch?q='+encodeURIComponent(yq(q))+ytParams()+(Y.mnext?'&c='+encodeURIComponent(Y.mnext):'&type=video')).then(r=>r.json()).then(d=>{Y.fy.vs=(d.videos||[]).filter(x=>x.id&&(x.dur||0)>=61).map(x=>({v:mkV(x),check:x.check,flag:x.flag||(fakeName(x.ch)?'fake verified name':null)}));if(Y.fy.st==='ok'){if(U.stype==='fy')srRefresh(q)}else done()}).catch(done);
  setTimeout(done,1200)}
function fyChip(Y){const ok=!!(Y.fy&&Y.fy.st==='ok'),age=ok?performance.now()-Y.fy.at:0;
  return `<button class="chip fy${ok?'':' fy-wait'}${ok&&age<3400?' fy-glow':''}" data-a="stype" data-id="fy" aria-pressed="${U.stype==='fy'}"${ok?'':' title="Ordering these for you…"'} style="--fyd:-${Math.round(age)}ms">For you</button>`}
function srRefresh(q){const i=$('#sq');if(cur[0]==='search'&&U.sq===q&&i&&i.value===q){const y=scrollY;$('#srb').innerHTML=srRes(q);scrollTo(0,y)}}
function snip(s,ws){s=String(s).replace(/\s+/g,' ');const m=s.search(wre(ws[0]));const a=Math.max(0,m-50);let r=s.slice(a,a+150);if(a>0)r=r.replace(/^\S*\s/,'');if(a+150<s.length)r=r.replace(/\s\S*$/,'');return r}
function srRes(q){
  const R=runSearch(q);if(!R)return srEmpty();
  if(SG){R.vs=R.vs.filter(inSG);R.chs=R.chs.filter(inSGc);R.slop=R.slop.filter(inSGc);R.subs=R.subs.filter(([g])=>g.id===SG.g)}
  if(U.stype==='said')U.stype='all';   // "Said in videos" is gone: it rarely found anything
  const Y=ytSearch(q),C=csSearch(q),TS={st:'off',hits:[]},f=U.sf,hide=!!ST.set.shide,act=f.sort!=='rel'||f.date!=='any'||f.len!=='any'||hide;
  const filt=l=>{if(f.date!=='any'){const lim={week:7,month:31,year:365}[f.date];l=l.filter(v=>days(v.pub)<=lim)}if(f.len!=='any')l=l.filter(v=>!v.dur||(f.len==='short'?v.dur<1200:f.len==='mid'?v.dur>=1200&&v.dur<=3600:v.dur>3600));if(U.stype==='unw')l=l.filter(v=>!prog(v.id));if(U.stype==='recent')l=l.filter(v=>days(v.pub)<=31).sort((a,b)=>b.pub.localeCompare(a.pub));return l};
  // videos: YouTube's own order first, then catalog matches YouTube didn't return
  if(Y.st==='ok'&&!Y.fy)setTimeout(()=>fyPrep(q,Y),0);
  const yWhy=new Map();[...Y.vs,...(Y.fy?Y.fy.vs:[])].forEach(x=>{const w=slopWhy(x);if(w)yWhy.set(x.v.id,w)});
  const why=v=>yWhy.get(v.id)||(v.c.v==='r'&&v.c.vd!=='nofit'?slopLbl(v.c):'');
  const yAll=Y.vs.map(x=>x.v).filter(okV).filter(inSG);
  let list=filt(Y.st==='ok'?[...yAll,...R.vs.filter(v=>!yAll.includes(v))]:R.vs);
  const nslopV=list.filter(why).length;if(hide)list=list.filter(v=>!why(v));
  // every result says where it stands: checked, likely slop (dimmed, with the reason), being checked, or not checked
  const yOk=new Set();[...Y.vs,...(Y.fy?Y.fy.vs:[])].forEach(x=>{if(x.check&&x.check.verdict==='passed')yOk.add(x.v.id)});
  const pendC=new Set(Object.entries(Y.cs||{}).filter(e=>e[1]==='pending').map(e=>e[0])),errC=new Set(Object.entries(Y.cs||{}).filter(e=>e[1]==='error').map(e=>e[0]));
  const ychk=new Map();[...Y.vs,...(Y.fy?Y.fy.vs:[])].forEach(x=>{if(x.check&&x.check.verdict)ychk.set(x.v.id,x.check.verdict)});
  const vdo=v=>{const w=why(v);if(w)return {slop:1,vd:`<p class="vd bad">${I('warn')}<span>${esc(w)}</span></p>`};
    if(Y.pend&&pendC.has(v.c.id))return {vd:`<p class="vd"><span class="spin7"></span><span>Checking this channel…</span></p>`};
    return {}};
  // channels: YouTube's order first, then catalog matches
  const rs=R.ws.map(wre),named=c=>rs.every(r=>r.test((c.n+' '+c.h).toLowerCase()));
  const chW=new Map();const chs=[];const addC=(c,w)=>{if(!c||ST.mut.includes(c.id)||chs.includes(c))return;chs.push(c);if(w)chW.set(c.id,w)};
  const catWhy=c=>c.v==='r'?shortWhy((checksOf(c).fail[0]||['','',''])[2]):'';
  if(C.st==='ok')C.l.filter(x=>inSGc(x.c)).forEach(x=>addC(x.c,catWhy(x.c)||slopWhy(x)));
  R.chs.forEach(c=>addC(c,''));R.slop.filter(named).forEach(c=>addC(c,catWhy(c)||slopLbl(c)));
  const nslopC=chs.filter(c=>chW.get(c.id)).length;const chv=hide?chs.filter(c=>!chW.get(c.id)):chs;
  const T=[['all','All'],...(SHOFF()?[]:[['shorts','Shorts']]),['videos','Videos'],['live','Live'],['channels','Channels'],['unw','Unwatched'],['recent','Recently uploaded']];
  const bar=`<div class="sr-bar"><button class="tune${act?' on':''}" data-a="sfilt" aria-label="Search filters">${I('tune')}<span class="lbl">Filters</span></button><span class="vr"></span>${T.map(([k,t])=>`<button class="chip" data-a="stype" data-id="${k}" aria-pressed="${U.stype===k}">${t}</button>`+(k==='all'?fyChip(Y):'')).join('')}</div>`;
  const vlist=l=>wide()?`<div class="rows">${l.map(v=>row(v,{ws:R.ws,...vdo(v)})).join('')}</div>`:`<div class="cards">${l.map(v=>card(v,vdo(v))).join('')}</div>`;
  const moments=(h,n)=>`<div class="ys-mo">${h.at.slice(0,n).map(a=>`<button data-a="playat" data-id="${h.id}|${Math.floor(a.t)}"><span class="num">${clock(a.t)}</span><span>“…${hl(snip(a.text,R.ws),R.ws)}…”</span></button>`).join('')}</div>`;
  const saidBlock=(h,n)=>`<div class="ys-said">${vlist([VID[h.id]])}${moments(h,n)}${h.at.length>n?`<button class="ys-lnk" data-a="stype" data-id="said">${h.at.length-n} more moments</button>`:''}</div>`;
  const chRow=c=>{const w=chW.get(c.id);return `<div class="ys-ch"><a href="#c/${c.id}">${avi(c,88)}</a><div><a href="#c/${c.id}"><b>${esc(c.n)}${c.vf?VER:''}</b><small>${esc(c.h)}${c.su?' · '+fN(c.su)+' subscribers':''}</small>${c.unk?(c.d?`<small>${esc(c.d.replace(/\s+/g,' ').slice(0,90))}</small>`:''):`<small>${G[c.g].n} › ${esc(subName(c.g,c.s))}</small>`}${w?`<small class="ps">Probable slop · ${esc(w)}</small>`:''}</a>${followBtn(c,1)}</div></div>`};
  const n=U.smore?1e9:20,shown=list.slice(0,n);
  const more=(list.length>n||(Y.st==='ok'&&Y.next))?`<div class="more"><button class="btn" data-a="smore"${Y.more?' disabled':''}>${Y.more?'Loading…':'Show more'}</button></div>`:'';
  const ystat=Y.st==='ok'&&Y.pend?`<p class="ys-load ys-chk"><span class="spin7"></span>Checking ${plural(Y.pend,'new channel')} for slop · marks appear as each finishes</p>`:Y.st==='loading'?`<p class="ys-load">Searching YouTube…</p>`:Y.st==='err'?`<p class="ys-load">YouTube didn’t answer, so these are from genretube only. <button data-a="sretry">Try again</button></p>`:'';
  const saidTop=[],allV=shown;
  // a channel leads the results only as YouTube does it: a known channel, or a sizeable one whose name is what you typed
  const qn=q.toLowerCase().replace(/[^\p{L}\p{N}]+/gu,''),exact=c=>[c.n,c.h].some(x=>String(x||'').toLowerCase().replace(/^@/,'').replace(/[^\p{L}\p{N}]+/gu,'')===qn);
  const cOk=new Set(C.st==='ok'?C.l.filter(x=>x.check&&x.check.verdict==='passed').map(x=>x.c.id):[]);
  const ycOk=x=>x&&!x.flag&&!(x.check&&x.check.verdict==='rejected')&&!ST.mut.includes(x.c.id)&&!(x.c.v==='r'&&!x.c.unk);
  const yc=(Y.yc||[]).filter(ycOk);
  const topC=(yc[0]&&yc[0].c)||chv.find(c=>named(c)&&!chW.get(c.id)&&(!c.unk||c.fol||(exact(c)&&c.su>=2000)||(cOk.has(c.id)&&c.su>=20000)));
  // the creator's other channels (a second channel, clips): further down, as YouTube shows them
  const relC=[...yc.slice(1).map(x=>x.c),...chv.filter(c=>c!==topC&&named(c)&&!chW.get(c.id)&&c.su>=1000)].filter((c,i,a)=>c!==topC&&a.indexOf(c)===i).slice(0,3);
  const shs=(Y.sh||[]).filter(x=>!shortBad(x));
  const shCard=(x,i)=>`<a class="sr-sh" href="shorts.html?v=${x.id}" data-a="short" data-id="${x.id}"><img src="https://i.ytimg.com/vi/${x.id}/oar2.jpg" alt="" loading="lazy" onerror="this.src='https://i.ytimg.com/vi/${x.id}/hqdefault.jpg'"><span class="tx"><b>${esc(x.t||'')}</b>${x.views?`<small>${fN(x.views)} views</small>`:''}</span></a>`;
  const shRow=l=>l.length&&!SHOFF()?`<section class="sr-shs"><h3 class="sr-h">${I('shorts')}Shorts</h3><div class="sr-shr">${l.slice(0,12).map(shCard).join('')}</div></section>`:'';
  const relBlock=relC.length?`<section class="sr-rel">${relC.map(c=>chRow(c)).join('')}</section>`:'';
  let body='';
  if(U.stype==='all')body=(topC?chRow(topC):'')
    +R.subs.slice(0,2).map(([g,s])=>`<a class="yl ys-sub" href="#g/${g.id}/${s.id}">${I('grid')}<span>${esc(s.n)}<small>Sub-genre in ${g.n} · ${nf(s.nv)} videos</small></span></a>`).join('')
    +ystat+saidTop.map(h=>saidBlock(h,2)).join('')
    // as in YouTube's app: a few videos, a row of Shorts, more videos, the creator's other channels, more videos
    +(allV.length?vlist(allV.slice(0,2))+shRow(shs)+vlist(allV.slice(2,6))+relBlock+vlist(allV.slice(6))+more:shRow(shs));
  else if(U.stype==='shorts'&&SHOFF())body='';
  else if(U.stype==='shorts')body=shs.length?`<div class="sr-shg">${shs.map(shCard).join('')}</div>`+(Y.mnext?`<div class="more"><button class="btn" data-a="smore"${Y.more?' disabled':''}>${Y.more?'Loading…':'Show more'}</button></div>`:''):Y.st==='loading'?'<p class="ys-load">Searching YouTube…</p>':'';
  else if(U.stype==='live'){const L=ytLive(q),lv=L.vs.map(x=>x.v).filter(okV).filter(inSG).filter(v=>!(hide&&why(v)));body=lv.length?vlist(lv):L.st==='loading'?'<p class="ys-load">Looking for live streams…</p>':''}
  else if(U.stype==='channels')body=chv.map(chRow).join('')+(C.st==='loading'?`<p class="ys-load">Searching YouTube channels…</p>`:'');
  else if(U.stype==='said'){const hits=TS.hits.filter(h=>okV(VID[h.id])&&inSG(VID[h.id]));body=hits.length?hits.map(h=>saidBlock(h,99)).join(''):TS.st==='loading'?'<p class="ys-load">Searching what’s said in videos…</p>':''}
  else if(U.stype==='fy'){
    const ex=Y.fy?filt(Y.fy.vs.map(x=>x.v).filter(okV).filter(inSG)).filter(v=>!list.includes(v)&&!(hide&&why(v))):[];
    const nic=fyNiche(q,R,Y,why).filter(x=>filt([x.v]).length);
    const rk=(nic.length?nic:fyRank([...list,...ex],fyProfile(),why)).slice(0,U.smore?1e9:30);
    const vlN=l=>wide()?`<div class="rows">${l.map(x=>row(x.v,{ws:R.ws,...vdo(x.v),note:x.r})).join('')}</div>`:`<div class="cards">${l.map(x=>card(x.v,{...vdo(x.v),note:x.r})).join('')}</div>`;
    body=ystat+(rk.length?vlN(rk):'');
  }
  else body=ystat+(shown.length?vlist(shown)+more:'');
  if(!body||body===ystat&&Y.st!=='loading')body=(Y.st==='err'?ystat:'')+`<p class="yc-empty">No results for “${esc(q)}”${SG?' in '+esc(sgName())+'. <button class="ys-lnk" data-a="sgx">Search all genres</button>':act?' with these filters. Try removing one.':'.'}</p>`;
  const nh=U.stype==='channels'?nslopC:nslopV;
  const hid=hide&&nh&&U.stype!=='said'?`<p class="ys-hid">${plural(nh,'probable slop result')} hidden. <button data-a="shide" data-id="0">Show them</button></p>`:'';
  return `<div class="srw sr-res">${bar}<div class="ys-body">${body}</div>${hid}${R.nmut?`<p class="ys-hid">${plural(R.nmut,'video')} hidden by your blocks. <a href="#you">Manage</a></p>`:''}<p class="ys-hid">Can’t find a channel? <button data-a="addcr">Add it</button>, genretube checks it for slop first.</p></div>`;
}
function filtSheet(){
  const grp=(k,lab,opts)=>`<div class="lab">${lab}</div>${opts.map(([v,t])=>`<button class="it" role="radio" aria-checked="${U.sf[k]===v}" data-a="sset" data-id="${k}|${v}"><span class="tx">${t}</span><span class="rd"></span></button>`).join('')}`;
  return `<div class="shd"><div class="t"><h3>Filters</h3></div></div><div class="sg">${grp('sort','Sort by',[['rel','Best match'],['new','Newest'],['views','Most viewed']])}</div><div class="sg">${grp('date','Uploaded',[['any','Any time'],['week','This week'],['month','This month'],['year','This year']])}</div><div class="sg">${grp('len','Length',[['any','Any length'],['short','Under 20 minutes'],['mid','20 to 60 minutes'],['long','Over an hour']])}</div><div class="sg"><div class="lab">Probable slop</div>${[[0,'Mark it'],[1,'Hide it']].map(([v,t])=>`<button class="it" role="radio" aria-checked="${!!ST.set.shide===!!v}" data-a="shide" data-id="${v}"><span class="tx">${t}</span><span class="rd"></span></button>`).join('')}</div><div class="sft"><button class="btn" data-a="sreset">Reset</button><button class="btn w" data-a="close">Show results</button></div>`;
}

/* ---------- genres ---------- */
function tile(g){const f=ST.gfol.includes(g.id);return `<a class="gt-tile" href="#g/${g.id}" style="--gc:${g.c}">${g.art?`<img src="${img(g.art)}" alt="" loading="lazy">`:''}<span class="tx"><b>${gdot(g.id)}${g.n}</b><small>${g.nv?`${nf(g.cr)} creators · ${nf(g.nv)} videos`:plural(g.subs.length,'sub-genre')}</small><small class="sb">${esc(g.subs.slice(0,3).map(s=>s.n).join(', '))}</small></span><button class="gt-add" data-a="gfol" data-id="${g.id}" aria-pressed="${f}" aria-label="${f?'Remove '+esc(g.n)+' from':'Add '+esc(g.n)+' to'} your genres">${I(f?'check':'plus')}</button></a>`}
/* ---------- home ---------- */
function homeTopics(){   // Wikipedia topics from the videos you watched most recently (built by the server, cached)
  const ids=ST.hist.filter(h=>h.p>=.25).slice(0,3).map(h=>h.id);LIVE.tp=LIVE.tp||{};
  ids.forEach(id=>{if(LIVE.tp[id])return;LIVE.tp[id]={st:'loading'};fetch('/api/topics/'+id).then(r=>r.json()).then(d=>{LIVE.tp[id]={st:'ok',d};if(cur[0]==='home')re()}).catch(()=>{LIVE.tp[id]={st:'err'}})});
  const out=[],seen=new Set();ids.forEach(id=>{const x=LIVE.tp[id];if(x&&x.st==='ok'&&x.d&&x.d.topics)x.d.topics.slice(0,6).forEach(tp=>{if(!seen.has(tp.t)){seen.add(tp.t);out.push({tp,vid:id})}})});
  return out.slice(0,12);
}
function pgHome(){
  const mut=new Set(ST.mut),ni=new Set(ST.ni),seenV=new Set();
  const ok=v=>v&&okV(v)&&!mut.has(v.c.id)&&!ni.has(v.id);
  const fresh=v=>!seenV.has(v.id)&&prog(v.id)<.9;
  const take=(l,n)=>{const r=[];for(const v of l){if(r.length>=n)break;if(fresh(v)){r.push(v);seenV.add(v.id)}}return r};
  const spread=(l,n,per=1)=>{const k={},r=[];for(const v of l){if(r.length>=n)break;if(!fresh(v)||(k[v.c.id]||0)>=per)continue;k[v.c.id]=(k[v.c.id]||0)+1;r.push(v);seenV.add(v.id)}return r};
  const newest=(a,b)=>b.pub.localeCompare(a.pub)||b.views-a.views;
  const chip=U.hchip||'all',G1=chip!=='all'&&G[chip]?chip:'';
  const mine=PD.genres.filter(g=>ST.gfol.includes(g.id));
  const bar=`<div class="sr-bar hm-bar"><button class="chip" data-a="hchip" data-id="all" aria-pressed="${!G1}">All</button>${mine.map(g=>`<button class="chip" data-a="hchip" data-id="${g.id}" aria-pressed="${G1===g.id}">${esc(g.n)}</button>`).join('')}<a class="chip" href="#genres">${I('grid')}All genres</a></div>`;
  const inG=v=>!G1||v.c.g===G1;
  const grid=l=>`<div class="cards hm-cards">${l.map(v=>card(v,{g:!G1})).join('')}</div>`;
  const rail=(l,o={})=>`<div class="yrl">${l.map(v=>card(v,o)).join('')}</div>`;
  const shelf=(t,sub,body,more)=>body?`<section class="yc-sh hm-sh"><div class="yc-shh"><h2>${t}${sub?`<small>${sub}</small>`:''}</h2>${more||''}</div>${body}</section>`:'';
  const rows={
    cont(){const l=ST.hist.filter(h=>h.p>0&&h.p<.95&&(h.p>.03||(h.t||0)>=20)).map(h=>vget(h.id)).filter(v=>v&&v.t&&inG(v)&&!seenV.has(v.id)).slice(0,12);l.forEach(v=>seenV.add(v.id));
      return l.length?shelf('Continue watching','',`<div class="yrl">${l.map(v=>card(v,{left:1})).join('')}</div>`,`<a class="btn ln sm" href="#history">History</a>`):''},
    new(){const l=take(V.filter(v=>isFol(v.c.id)&&lvlOf(v.c.id)!=='feed'&&ok(v)&&inG(v)&&days(v.pub)<=14).sort(newest),U.hmore?24:8);
      return l.length?shelf('New from creators you follow',`${plural(l.length,'video')} in the last two weeks`,grid(l),`<a class="btn ln sm" href="following.html">Following</a>`):''},
    genres(){const gs=G1?[G1]:ST.gfol.filter(g=>G[g]);const l=spread(V.filter(v=>gs.includes(v.c.g)&&!isFol(v.c.id)&&ok(v)&&days(v.pub)<=21).sort(newest),U.hmore?24:G1?12:8);
      return l.length?shelf(G1?`New in ${esc(G[G1].n)}`:'Fresh in your genres','From creators you don’t follow yet, each passed the slop check',grid(l),G1?`<a class="btn ln sm" href="#g/${G1}">Open ${esc(G[G1].n)}</a>`:''):''},
    subs(){return ST.sfol.map(k=>{const[g,s]=k.split('/');if(!G[g]||(G1&&g!==G1))return '';const l=take(V.filter(v=>v.c.g===g&&v.s===s&&ok(v)).sort(newest),10);
      return l.length?shelf(esc(subName(g,s)),esc(G[g].n),rail(l),`<a class="btn ln sm" href="#g/${g}/${s}">View all</a>`):''}).join('')},
    later(){const l=ST.later.map(id=>vget(id)).filter(v=>v&&v.t&&inG(v)&&prog(v.id)<.95).slice(0,10);l.forEach(v=>seenV.add(v.id));
      return l.length?shelf('From Watch later','',rail(l),`<a class="btn ln sm" href="#pl/later">View all</a>`):''},
    read(){if(G1)return '';const l=homeTopics();
      return l.length?shelf('Worth reading next','Wikipedia, on topics from videos you watched',`<div class="yrl hm-rd">${l.map(({tp,vid})=>{const v=vget(vid);return `<a class="hm-rc" href="watch.html?v=${vid}&read=${encodeURIComponent(tp.t)}"><span class="hm-rcv">${tp.thumb?`<img src="${esc(tp.thumb)}" alt="" loading="lazy">`:`<b>${esc(tp.t[0])}</b>`}</span><b>${esc(tp.t)}</b><small>${esc(tp.desc||'')}</small><small class="hm-rcf">${window.GTLang?GTLang.f('From {}',esc(v&&v.t?v.t:'a video you watched')):'From '+esc(v&&v.t?v.t:'a video you watched')}</small></a>`}).join('')}</div>`):''}};
  need(ST.hist.slice(0,30).map(h=>h.id).concat(ST.later.slice(0,20)));
  const order=(ST.set.home||Object.keys(HOMES)).filter(k=>rows[k]&&!(ST.set.homeOff||[]).includes(k));
  let body=order.map(k=>rows[k]()).join('');
  // when the chosen rows run dry, keep Home full from the genres you follow
  const fill=spread(V.filter(v=>(G1?v.c.g===G1:ST.gfol.includes(v.c.g))&&ok(v)).sort((a,b)=>b.views-a.views).slice(0,600).sort(()=>Math.random()-.5),U.hmore?24:12,1);
  body+=fill.length?shelf(G1?`More ${esc(G[G1].n)}`:'More to watch','Popular in your genres',grid(fill)):'';
  if(!U.hmore)body+=`<div class="more"><button class="btn" data-a="hmore">Show more</button></div>`;
  if(!ST.gfol.length&&!ST.fol.length)body=`<div class="emptyb"><b>Pick a few genres to fill your Home</b><a class="btn w" href="#genres">Choose genres</a></div>`;
  return `${bar}<div class="hm">${body}</div>`;
}
function pgGenres(){
  const mine=PD.genres.filter(g=>ST.gfol.includes(g.id)),rest=PD.genres.filter(g=>!ST.gfol.includes(g.id));
  return `<div class="hd"><div class="t"><h1>Genres</h1><p>${nf(new Set(PD.v.map(a=>a[2])).size)} creators that passed the slop check · ${nf(PD.v.length)} videos</p></div><button class="btn" data-a="gedit">Edit</button></div>
  ${sec('Your genres',mine.length?`${mine.length} of ${PD.genres.length}`:'',mine.length?`<div class="gt-grid gt-mine">${mine.map(tile).join('')}</div><p class="gt-tip">They fill your Home.</p>`:`<div class="emptyb"><b>Pick a few, they fill your Home.</b>Tap + on any genre below, or Edit.</div>`)}
  ${window.myGenresSec?myGenresSec():''}
  ${rest.length?sec('More to explore','',`<div class="gt-grid gt-rest">${rest.map(tile).join('')}</div>`):''}
  <section class="end gt-end"><h3>That’s all ${PD.genres.length}.</h3><p>Missing one? Make your own from any creators.</p><div><button class="btn w" data-a="mynew">${I('plus')}New genre</button><button class="btn" data-a="gedit">${I('edit')}Edit</button></div></section>`;
}
function inGx(c,gid,sid){const x=(ST.cx||{})[c.id]||[];return sid?x.includes(gid+'/'+sid):x.some(k=>k===gid||k.startsWith(gid+'/'))}
function gVids(gid,sid){return V.filter(v=>((v.c.g===gid&&(!sid||v.s===sid))||inGx(v.c,gid,sid))&&v.c.v==='p'&&okV(v))}
function pgGenre(gid){
  const g=G[gid];if(!g)return nope();
  const f=ST.gfol.includes(gid);gfStart(gid);
  const cust=ST.custom.filter(x=>x.g===gid);
  const subsH=g.subs.map(s=>gSubSec(gid,s)).join('');
  return `<section class="gn-hero" style="--gc:${g.c}">${g.art?`<img src="${img(g.art)}" alt="">`:''}<div class="gn-in"><a class="crumb" href="#genres">${I('chevL')}Genres</a><h1>${g.n}</h1><p>${g.nv?`${nf(g.cr)} creators · ${nf(g.nv)} videos · `:''}${g.subs.length} sub-genres</p><div class="acts"><a class="btn w gn-tv" href="watch.html?list=tv-${gid}">${I('play')}Genre TV</a><button class="btn gn-fol" data-a="gfol" data-id="${gid}" aria-pressed="${f}" aria-label="${f?'In your genres':'Add to your genres'}">${I(f?'check':'plus')}<span>${f?'In your genres':'Add to your genres'}</span></button></div><p class="gn-fl">${f?'In your genres. It fills your Home.':'Not in your genres yet. + adds it to your Home.'}</p><a class="gn-q" href="#search" aria-label="Search in ${esc(g.n)}">${I('search')}<span>Search in ${esc(g.n)}</span></a></div></section>
  ${gChips(gid)}
  ${gNewSec(gid)}
  ${gCrSec(gid)}
  ${subsH}
  <section class="end gn-end"><h3>That’s ${g.n}.</h3><p>${g.subs.length} sub-genres${g.cr?` from ${nf(g.cr)} creators`:''}.</p><div><a class="btn w" href="watch.html?list=tv-${gid}">${I('play')}Genre TV</a><button class="btn" data-a="mysub" data-id="${gid}">${I('plus')}Sub-genre</button></div></section>`;
}
function pgSub(gid,sid){
  const g=G[gid];if(!g)return nope();
  const cu=ST.custom.find(x=>x.id===sid),s=g.S[sid];if(!s&&!cu)return nope();
  let vs,crs;
  if(cu){vs=myVids(cu.cs,cu.w);crs=cu.cs.map(id=>CID[id]).filter(Boolean)}
  else{gfStart(gid,sid);vs=gAll(gid,sid);crs=uniq([...myPlaced(gid,sid),...uniq(vs.map(v=>v.c)).sort((a,b)=>b.su-a.su)])}
  vs.sort(U.gsort==='pop'?(a,b)=>b.views-a.views:U.gsort==='short'?(a,b)=>a.dur-b.dur:U.gsort==='long'?(a,b)=>b.dur-a.dur:(a,b)=>b.pub.localeCompare(a.pub));
  const n=U.gmore?vs.length:12,key=gid+'/'+sid,f=ST.sfol.includes(key);
  const name=cu?cu.n:s.n;
  return `<div class="sg-hd"><div class="hd" style="padding-top:0">${back('#g/'+gid)}<div class="t"><a class="crumb" href="#g/${gid}">${gdot(gid)}${g.n}${I('chevR')}</a><h1>${esc(name)} ${cu?'<span class="pill you">Yours</span>':''}</h1><p>${cu?`${plural(crs.length,'creator')} you picked${cu.w?` · only titles with “${esc(cu.w)}”`:''}`:`${s.nv?nf(s.nv)+' videos in the catalog · ':''}${plural(crs.length,'creator')} shown here`}</p></div></div>
  <div class="acts">${cu?`<a class="btn" href="#mye/${cu.id}">${I('edit')}Edit</a><button class="btn" data-a="cudel" data-id="${cu.id}">${I('trash')}Delete</button>`:`${f?`<button class="btn" data-a="sfolt" data-id="${key}">${I('check')}On your Home</button>`:`<button class="btn w" data-a="sfolt" data-id="${key}">${I('plus')}Add to Home</button>`}<button class="btn" data-a="addcr" data-id="${key}">${I('fol')}Suggest a creator</button>`}</div></div>
  ${crs.length?`<div class="stripw s0" style="margin-top:16px"><div class="strip">${crs.map(c=>`<a class="ca" href="#c/${c.id}" title="${esc(c.n)}"><span class="ring${c.v==='r'?' my-rs':''}">${avi(c,54)}</span><span class="nm">${esc(c.short)}</span></a>`).join('')}</div></div>`:''}
  <div class="cr-ctl" style="margin-top:14px">${[['new','Newest'],['pop','Popular'],['short','Shortest'],['long','Longest']].map(([k,t])=>`<button class="chip" data-a="gsort" data-id="${k}" aria-pressed="${U.gsort===k}">${t}</button>`).join('')}</div>
  ${vs.length?`<div class="cards">${vs.slice(0,n).map(v=>card(v,{slop:cu&&v.c.v==='r'})).join('')}</div>${vs.length>n?`<div class="more"><button class="btn" data-a="gmore">Show ${vs.length-n} more</button></div>`:''}`:`<div class="emptyb"><b>No videos match</b>${cu?'Add creators or loosen the words.':(LIVE.gf[key]&&/wait|loading/.test(LIVE.gf[key].st))?'Finding videos on YouTube…':'Nothing here yet.'}</div>`}
`;
}
const uniq=a=>[...new Set(a)];
function mkHTML(){
  const m=U.mk,g=G[m.g],rs=words(m.q).map(wre);
  const cands=PASS().filter(c=>c.g===m.g&&rs.every(r=>r.test(c.n))).sort((a,b)=>b.su-a.su).slice(0,14);
  const ok=m.n.trim()&&m.cs.length;
  return `<div class="shd"><div class="t"><h3>${m.edit?'Edit your sub-genre':'Make your own sub-genre'}</h3><p>It shows up next to ${g.n}’s sub-genres and can go on your Home.</p></div></div>
  <label class="field">${I('edit')}<input id="mkn" value="${esc(m.n)}" placeholder="Name, like “Roman roads”" autocomplete="off" autofocus></label>
  <div class="lab">Genre</div><div class="gch">${PD.genres.map(x=>`<button class="sub" data-a="mkg" data-id="${x.id}" aria-pressed="${x.id===m.g}">${gdot(x.id)}${x.n}</button>`).join('')}</div>
  <div class="lab">Creators · ${m.cs.length} picked</div>
  <label class="field">${I('search')}<input id="mkq" value="${esc(m.q)}" placeholder="Find a ${g.n.toLowerCase()} creator" autocomplete="off"></label>
  <div class="lst" id="mkl">${cands.map(c=>`<button class="lr" role="checkbox" aria-checked="${m.cs.includes(c.id)}" data-a="mkc" data-id="${c.id}"><span class="lr-i">${avi(c,32)}</span><span class="lr-t">${esc(c.n)}<small>${esc(subName(c.g,c.s))} · ${fN(c.su)}</small></span><span class="chkb">${I('check')}</span></button>`).join('')||'<p class="note" style="padding:10px 20px">No creators match.</p>'}</div>
  <div class="lab">Only titles with these words (optional)</div>
  <label class="field">${I('search')}<input id="mkw" value="${esc(m.w)}" placeholder="roman, rome, empire" autocomplete="off"></label>
  <p class="note">Any word counts. Leave it empty to take every video from the creators you picked.</p>
  <div class="sft"><button class="btn" data-a="close">Cancel</button><button class="btn w" id="mkgo" data-a="mkdo"${ok?'':' disabled style="opacity:.45"'}>${m.edit?'Save':'Create'}</button></div>`;
}
function addRes(){
  const a=U.add,r=a.res;let res='';
  if(r==='none')res=`<div class="sres"><b>Couldn’t find that channel</b><p>Paste the channel’s link (youtube.com/@name) or its @handle exactly.</p></div>`;
  else if(r){const c=CID[r],ck=checksOf(c),pass=c.v==='p';
    res=`<div class="sres"><div class="top2">${avi(c,48)}<div style="min-width:0"><b>${esc(c.n)}</b><p>${esc(c.h)}${c.su?' · '+fN(c.su)+' subscribers':''}${noG(c)?'':` · ${G[c.g].n}${subName(c.g,c.s)?' › '+esc(subName(c.g,c.s)):''}`}</p></div></div>
    <ul>${pass?c.r.filter(x=>x[1]==='ok').slice(0,3).map(x=>`<li><span class="st-ok">${I('ok')}</span>${esc(x[2])}</li>`).join(''):ck.fail.map(x=>`<li><span class="st-fail">${I('fail')}</span>${esc(x[2])}</li>`).join('')}</ul>
    <div class="acts">${pass?`<span style="align-self:center;color:var(--mute);font-size:13px">Passed ${ck.ok} of ${ck.tot} checks</span><span style="flex:1"></span><a class="btn" href="#c/${c.id}">Open</a>${isFol(c.id)?'':`<button class="btn w" data-a="follow" data-id="${c.id}">Follow</button>`}`:`<span style="align-self:center;color:#ff9d94;font-size:13px">Likely slop</span><span style="flex:1"></span><a class="btn" href="#c/${c.id}">See all checks</a>`}</div></div>`;}
  return res;
}
function addHTML(){
  const a=U.add,res=addRes();
  const tryP=CHS.find(c=>c.v==='p'&&!c.fol&&c.h&&c.su>5e5),tryR=CHS.find(c=>c.v==='r'&&c.h);
  return `<div class="shd"><div class="t"><h3>Add a channel</h3><p>Paste a YouTube link or @handle. genretube runs the slop check before anything reaches your feed.</p></div></div>
  <label class="field">${I('link')}<input id="addq" value="${esc(a.q)}" placeholder="youtube.com/@handle" autocomplete="off" autofocus enterkeyhint="go"></label>
  <div class="trychips">${[tryP,tryR].filter(Boolean).map(c=>`<button class="sub" data-a="addtry" data-id="${esc(c.h)}">Try ${esc(c.h)}</button>`).join('')}</div>
  <div id="addres">${res}</div>
  <div class="sft"><button class="btn" data-a="close">Close</button><button class="btn w" data-a="addchk">Check channel</button></div>`;
}

/* ---------- settings ---------- */
const CH3=['Relaxed','Balanced','Strict'];
const QCH=[['auto','Auto','Best for your connection'],['1080','1080p'],['720','720p'],['480','480p'],['360','Data saver','360p, about 0.3 GB an hour']];
const SETS=[
 {id:'playback',n:'Playback',rows:[
  {k:'q',n:'Quality on Wi-Fi',ch:QCH},
  {k:'qm',n:'Quality on mobile data',d:'Changes from the next video',ch:QCH},
  {k:'dtap',n:'Double-tap to skip',d:'Tap twice on the left or right of the video',ch:[['5','5 seconds'],['10','10 seconds'],['15','15 seconds'],['30','30 seconds']]},
  {k:'loud',n:'Level volume',d:'Loud videos turned down and quiet ones up, using YouTube’s own loudness figure for each video'},
  {k:'sp',n:'Default speed',ch:[['0.75','0.75×'],['1','Normal'],['1.25','1.25×'],['1.5','1.5×'],['2','2×']]},
  {k:'cc',n:'Captions',ch:[['off','Off'],['on','On when available'],['tr','On, translated to '+(window.GTLang?GTLang.name:'English')]]},
  {k:'auto',n:'Autoplay next video',d:'Only from your genres, never Shorts'},
  {k:'resume',n:'Resume where you left off'},
  {k:'glow',n:'Ambient glow',d:'A soft light from the video around the player'},
  {k:'aisum',n:'YouTube’s AI summaries',d:'At the top of a video’s description, when YouTube wrote one'},
  {k:'origt',n:'Original video titles',d:'As the creator wrote them, not YouTube’s English translation'},
  ...(window.GTNative&&GTNative.openLinks?[{k:'ytlinks',n:'Open YouTube links here',act:'ytlinks'}]:[])]},
 {id:'skip',n:'Skip segments',note:'Skips parts other viewers marked, using SponsorBlock.',rows:[
  {k:'sb_sponsor',n:'Sponsors',d:'Paid promotions read by the creator'},{k:'sb_selfpromo',n:'Self-promotion',d:'Merch, Patreon, their other channels'},{k:'sb_interaction',n:'“Like and subscribe” reminders'},{k:'sb_intro',n:'Intro animations'},{k:'sb_outro',n:'End cards and credits'},{k:'sbbar',n:'Show skipped parts on the progress bar'}]},
 {id:'slop',n:'Slop filter',x:'slop',rows:[{k:'dearrow',n:'Fix clickbait titles',d:'On the Watch page, shows the title DeArrow users rewrote'},{k:'why',n:'Show why a channel passed',d:'The check card on every creator page'}]},
 {id:'home',n:'Home',x:'home',rows:[
  {k:'minlen',n:'Hide short videos',d:'On Home and in your Feed. Shorts have their own setting below',ch:[['0','Off'],['5','Under 5 minutes'],['10','Under 10 minutes'],['20','Under 20 minutes']]},
  {k:'deflen',n:'How long you usually have',d:'Home’s “How long have you got?” starts on this',ch:[['any','Any length'],['short','Under 20 min'],['mid','20–45 min'],['long','45–90 min'],['xl','Over 90 min']]}]},
 {id:'feed',n:'Feed and Shorts',x:'yt',rows:[
  {k:'shortsCap',n:'Shorts a day',d:'Counted on this phone, starts again at midnight',ch:[['0','Hide forever','No Shorts anywhere: Feed, search, channel pages'],['5','5 a day'],['15','15 a day','Recommended'],['30','30 a day'],['-1','No limit'],['custom','Your own number','Any number from 1 to 500']]},
  {k:'preview',n:'Muted previews in Feed',d:'The video you stop on plays without sound',ch:[['wifi','On Wi-Fi'],['on','Always','Also on mobile data'],['off','Off']]}]},
 {id:'look',n:'Appearance',rows:[
  ...(window.GTLang?(ST.set.lang=GTLang.saved,[{k:'lang',n:'Language',own:1,ch:[['','Same as my phone'],...Object.entries(GTLang.all)]}]):[]),
  {k:'start',n:'Open the app on',d:'When genretube starts',ch:[['home','Home'],['feed','Feed'],['genres','Genres'],['following','Following'],['music','Music']]},
  {k:'theme',n:'Theme',ch:[['dark','Pure black','Saves battery on AMOLED screens'],['grey','Dark grey','Like YouTube’s dark theme']]},
  {k:'thumbs',n:'Thumbnails',ch:[['orig','Original'],['dearrow','DeArrow','Frames from the video, less clickbait']]},
  ...(window.GTNative&&GTNative.setUiScale?(ST.set.uiscale=String(Math.round(GTNative.uiScale()*100)/100),[{k:'uiscale',n:'Size',ch:[['1.06','Default','A little smaller than YouTube'],['1.15','Larger','Text and buttons at YouTube’s size'],['1','Smaller','More on screen']]}]):[]),
  {k:'views',n:'Show view counts'}]},
 {id:'devices',n:'Devices',x:'dev'},
 {id:'downloads',n:'Downloads',x:'dl',rows:[{k:'dq',n:'Download quality',ch:[['2160','4K','About 7 GB an hour, where the video has it'],['1440','1440p','About 3.5 GB an hour'],['1080','1080p','About 1.4 GB an hour'],['720','720p','About 0.7 GB an hour'],['480','480p','About 0.4 GB an hour'],['audio','Audio only']]},{k:'wifi',n:'Download on Wi-Fi only'}]},
 {id:'data',n:'History and data',x:'data'},
 {id:'about',n:'About',x:'about',rows:window.GTNative&&GTNative.setUpdNote?(ST.set.updnote=GTNative.updNote()?1:0,[{k:'updnote',n:'Tell me about updates',d:'A notification when a new version is out'}]):undefined}];
const capOwn=()=>{const v=String(ST.set.shortsCap);return !['0','5','15','30','-1','undefined'].includes(v)};
const chVal=r=>{if(r.k==='shortsCap'&&capOwn())return `${+ST.set.shortsCap} a day`;const o=r.ch.find(x=>x[0]===String(ST.set[r.k]));return o?o[1]:''};
function stRow(r){
  if(r.act==='ytlinks'){const on=!!(GTNative.linksOn&&GTNative.linksOn());return `<button class="lr ni" data-a="ytlinks"><span class="lr-t">${r.n}<small>${on?'YouTube links from other apps open in genretube':'Turn on in Android settings: Open by default, then add the YouTube links'}</small></span><span class="lr-v">${on?'On':'Off'}${I('chevR')}</span></button>`;}
  if(r.ch)return `<button class="lr ni" data-a="choose" data-id="${r.k}"><span class="lr-t">${r.n}${r.d?`<small>${r.d}</small>`:''}</span><span class="lr-v"${r.own&&ST.set[r.k]?' translate="no"':''}>${chVal(r)}${I('chevR')}</span></button>`;
  return `<button class="lr ni" role="switch" aria-checked="${!!ST.set[r.k]}" data-a="tog" data-id="${r.k}"><span class="lr-t">${r.n}${r.d?`<small>${r.d}</small>`:''}</span><span class="tg"></span></button>`;
}
function slopInfo(){
  const i=ST.set.slop,k=['relaxed','balanced','strict'][i],n=PD.slop[k];
  const d=['Hides only channels that fail two or more checks. More shows up, some of it junk.','Hides every channel that fails a check. Recommended.','Also hides channels with a warning, like weak likes or bait-ish titles. Less shows up.'][i];
  const ex=i===0?PD.slop.exBack.map(e=>`<li><b>${esc(e[0])}</b> comes back<small>${esc(e[1])}</small></li>`):i===2?PD.slop.exStrict.map(e=>`<li><b>${esc(e[0])}</b> gets hidden<small>${esc(e[1])}</small></li>`):[];
  return `<div class="sl-top"><b class="sl-n num">${nf(n)}</b><span> of ${nf(PD.nch)} channels hidden</span></div>`+`<p class="sl-d">${d}</p>${ex.length?`<ul class="sl-ex">${ex.slice(0,3).join('')}</ul>`:''}`;
}
const HOMES={cont:'Continue watching',new:'New from creators you follow',genres:'Fresh in your genres',subs:'Sub-genres you added',later:'From Watch later',read:'Worth reading next'};
function stX(x){
  if(x==='slop'){const i=ST.set.slop;return `<div class="lst sl"><div id="slopi">${slopInfo()}</div><input type="range" min="0" max="2" step="1" value="${i}" id="slopr" aria-label="Slop filter strictness" style="--p:${i*50}%"><div class="sl-l">${CH3.map((l,j)=>`<button data-a="slopset" data-id="${j}" aria-pressed="${i===j}">${l}</button>`).join('')}</div></div>`}
  if(x==='yt'){const N=window.GTNative;if(!N||!N.signIn)return '';const on=N.signedIn&&N.signedIn();
    return `<div class="lst">${on?`<div class="lr ni"><span class="lr-t">YouTube account<small>${ytName()?'Signed in as '+esc(ytName()):'Signed in'}. The Feed starts from your YouTube recommendations, slop-checked. The session stays on this phone.</small></span><button class="btn sm" data-a="ytout">Sign out</button></div>${N.setAccount?`<button class="lr ni" data-a="ytacct"><span class="lr-t">Switch account<small>Another channel of yours, or another Google account</small></span><span class="lr-v">${I('chevR')}</span></button>`:''}${(()=>{const j=sjGet(),done=j?Object.keys(j.res||{}).length:0;return `<div class="lr ni"><span class="lr-t">YouTube subscriptions<small>${!j?'Optional. Checked for slop in the background and sorted into genres; you choose what to follow.':j.state==='checking'?`Checking in the background: ${done} of ${j.ch.length}`:j.state==='ready'?'The report is ready':`Done: following ${j.followed||0}`}</small></span>${!j?'<button class="btn sm" data-a="ytsubs">Bring them</button>':j.state==='done'?'<button class="btn sm" data-a="subagain">Again</button>':'<a class="btn sm" href="#subs">See report</a>'}</div>`})()}`:`<div class="lr ni"><span class="lr-t">YouTube account<small>Optional. Sign in on Google’s own page and the Feed starts from your YouTube recommendations, minus the slop.</small></span><button class="btn sm w" data-a="ytin">Sign in</button></div>`}</div>`;}
  if(x==='home'){return `<p class="note" style="padding:0 4px 8px">Reorder Home’s shelves, hide the ones you don’t want and set how many picks it shows.</p><a class="btn w" href="home.html#edit-home">Edit Home</a>`;const h=ST.set.home;return `<p class="note" style="padding:0 4px 8px">Order and pick the rows on your Home.</p><div class="lst">${h.map((k,i)=>{const off=ST.set.homeOff.includes(k);return `<div class="hm-r${off?' off':''}"><span>${HOMES[k]}</span><button class="ib" data-a="hmv" data-id="${i}|-1" aria-label="Move up"${i?'':' disabled'}>${I('up')}</button><button class="ib" data-a="hmv" data-id="${i}|1" aria-label="Move down"${i<h.length-1?'':' disabled'}>${I('down')}</button><button class="tgb" role="switch" aria-checked="${!off}" data-a="hon" data-id="${k}" aria-label="Show ${HOMES[k]}"><span class="tg"></span></button></div>`}).join('')}</div>`}
  if(x==='dev')return `<div class="lst"><div class="lr"><span class="lr-i">${I(wide()?'laptop':'phone')}</span><span class="lr-t">This device<small>${esc(location.host)}</small></span><span class="pill you">This one</span></div><button class="lr" data-a="linkdev"><span class="lr-i">${I('phone')}</span><span class="lr-t">Open on your phone<small>Same Wi-Fi, no account</small></span><span class="lr-v">${I('chevR')}</span></button>${window.GTSync?GTSync.row('video'):''}</div>`;
  if(x==='devOLD')return `<div class="lst">${ST.devs.map(d=>`<div class="lr"><span class="lr-i">${I(d.k)}</span><span class="lr-t">${esc(d.n)}<small>${esc(d.s)}</small></span>${d.me?'<span class="pill you">This one</span>':`<button class="btn sm" data-a="unlink" data-id="${d.id}">Unlink</button>`}</div>`).join('')}<button class="lr" data-a="linkdev"><span class="lr-i">${I('link')}</span><span class="lr-t">Link another device<small>Scan a code. No account, no password.</small></span><span class="lr-v">${I('chevR')}</span></button></div>`;
  if(x==='dl'){const used=ST.dl.reduce((a,d)=>a+d.mb,0);return `<div class="lst"><a class="lr ni" href="#pl/dl"><span class="lr-t">${plural(ST.dl.length,'download')} · ${mb(used)}<small>Plays with no connection</small></span><span class="lr-v">Manage${I('chevR')}</span></a></div>`}
  if(x==='data')return `<div class="lst">${stRow({k:'_hp',n:'Pause watch history',d:'New videos aren’t saved or used for suggestions'}).replace(`aria-checked="false" data-a="tog" data-id="_hp"`,`aria-checked="${!!ST.hpause}" data-a="hpause"`)}<button class="lr ni" data-a="hclear"><span class="lr-t">Clear watch history<small>${plural(ST.hist.length,'video')} on this device</small></span><span class="lr-v">${I('chevR')}</span></button><button class="lr ni" data-a="recclr"><span class="lr-t">Clear search history<small>${nf(ST.rec.length)} recent search${ST.rec.length===1?'':'es'}</small></span><span class="lr-v">${I('chevR')}</span></button><button class="lr ni" data-a="freset"><span class="lr-t">Reset Feed<small>Start it fresh, as if you’d never scrolled it</small></span><span class="lr-v">${I('chevR')}</span></button><button class="lr ni" data-a="export"><span class="lr-t">Export your data<small>History, playlists, notes and follows as one file</small></span><span class="lr-v">${I('dl')}</span></button><button class="lr ni" data-a="import"><span class="lr-t">Import from a file<small>Another device’s export, or subscriptions and playlists from NewPipe or Google Takeout</small></span><span class="lr-v">${I('up')}</span></button></div><p class="note" style="padding:8px 4px 0">Your library is kept on this ${wide()?'device':'phone'}, not on a server of ours.</p>`;
  if(x==='about')return `<div class="lst"><div class="lr ni"><span class="lr-t">Version<small>${esc((window.GTNative&&GTNative.version&&GTNative.version())||'web')}</small></span></div><div class="lr ni"><span class="lr-t">Catalog<small>Built ${fmtDate(PD.built)} · ${nf(PD.nch)} channels checked, ${nf(PD.nch-PD.nrej)} passed · ${nf(PD.nvid)} videos</small></span></div><a class="lr ni" href="legal.html#privacy"><span class="lr-t">Privacy policy<small>Nothing leaves this phone except to the services that show your videos</small></span><span class="lr-v">${I('chevR')}</span></a><a class="lr ni" href="legal.html#license"><span class="lr-t">License and terms</span><span class="lr-v">${I('chevR')}</span></a><a class="lr ni" href="legal.html#credits"><span class="lr-t">Credits<small>Where channels come from, and the projects genretube is built on</small></span><span class="lr-v">${I('chevR')}</span></a><button class="lr ni" data-a="catup"><span class="lr-t">Check for a newer catalog</span><span class="lr-v">${I('chevR')}</span></button><button class="lr ni" data-a="plog"><span class="lr-t">Copy playback log<small>When videos start slowly or stop to load: send this to the developer</small></span><span class="lr-v">${I('chevR')}</span></button>${window.GT_PHONE?'':`<a class="lr" href="/creator-log" target="_blank" rel="noopener"><span class="lr-t">Creator log<small>Who the daily check added, marked or held back, and why</small></span><span class="lr-v">${I('chevR')}</span></a>`}<button class="lr ni danger" data-a="reset"><span class="lr-t">Start over<small>Clears everything saved on this device</small></span></button></div>`;
  return '';
}
/* ---------- your YouTube subscriptions: the report (the check runs in gt-native, kept in gt.subjob) ---------- */
const sjGet=()=>{try{return JSON.parse(localStorage.getItem('gt.subjob')||'null')}catch(e){return null}};
const sjPut=j=>{try{localStorage.setItem('gt.subjob',JSON.stringify(j))}catch(e){}};
function subCatOf(j,cid){if(j.cat&&j.cat[cid])return j.cat[cid];const c=CID[cid];if(c&&!c.unk&&G[c.g])return (ST.cg&&ST.cg[cid]&&G[ST.cg[cid]])?ST.cg[cid]:c.g;const r=(j.res||{})[cid];return r&&r.sure&&G[r.g]?r.g:'others'}
function subOn(j,cid){if(j.sel&&cid in j.sel)return j.sel[cid];const r=(j.res||{})[cid];return !!r&&r.v!=='rejected'}
function subGroups(j){const m=new Map();j.ch.forEach(c=>{const g=subCatOf(j,c.id);if(!m.has(g))m.set(g,[]);m.get(g).push(c)});return [...m.entries()].sort((a,b)=>(a[0]==='others')-(b[0]==='others')||b[1].length-a[1].length)}
// subs-file.js: subscriptions and playlists from another app's export or Google Takeout, read on this device
function impLoad(){return window.GTImport?Promise.resolve():impLoad.p||(impLoad.p=new Promise((ok,no)=>{const s=document.createElement('script');s.src='subs-file.js';s.onload=ok;s.onerror=()=>{impLoad.p=null;no(new Error('Try that again'))};document.head.appendChild(s)}))}
// what a file holds: channels go through the same check and report as YouTube's list, playlists are added to yours
async function impFile(f){
  say('Reading the file…');let r;try{r=await GTImport.read(f)}catch(e){return say(e.message||'That file couldn’t be read')}
  if(r.subs.length&&window.GT_SUBJOB){GT_SUBJOB(r.subs);if(cur[0]==='subs')re();else go('#subs');say(`Checking ${plural(r.subs.length,'channel')} in the background`)}
  if(r.lists.length)plBring(r.lists,!r.subs.length);
}
async function plBring(lists,open){
  const all=[...new Set([].concat(...lists.map(l=>l.ids)))].filter(id=>!VID[id]).slice(0,3000);let miss=0;
  if(all.length)say(`Adding ${plural(lists.length,'playlist')}…`);
  for(let i=0;i<all.length;i+=200){try{const d=await fetch('/api/vmeta?ids='+all.slice(i,i+200).join(',')).then(r=>r.json());(d.videos||[]).forEach(x=>remember(mkV(x)))}catch(e){}}
  let n=0,first='';lists.forEach((l,i)=>{const v=l.ids.filter(id=>VID[id]);miss+=l.ids.length-v.length;if(!v.length)return;v.forEach(id=>remember(VID[id]));
    const sys=/^watch later$/i.test(l.n)?'later':/^(liked videos|favou?rites)$/i.test(l.n)?'fav':'';
    if(sys)ST[sys]=[...new Set(ST[sys].concat(v))];else{let p=ST.pls.find(x=>x.n===l.n);if(!p){p={id:'p'+Date.now()+i,n:l.n,v:[]};ST.pls.push(p)}p.v=[...new Set(p.v.concat(v))];first=first||p.id}n++});
  save();if(open&&n===1&&first)go('#pl/'+first);else re();
  say(n?`Added ${plural(n,'playlist')}${miss?` · ${plural(miss,'video')} no longer on YouTube`:''}`:'Those videos couldn’t be read. Try again in a few minutes.');
}
let subT=0;
function pgSubs(){
  clearTimeout(subT);const j=sjGet(),hd=t=>`<div class="hd">${back('#you')}<div class="t"><a class="crumb st-cr" href="#you">${I('chevL')}You</a><h1>Your subscriptions</h1><p>${t}</p></div></div>`;
  impLoad();const can=!!(window.GTNative&&GTNative.signIn),on=can&&ytOn();
  if(!j)return hd('Optional')+`<div class="st-g sjx"><p class="note" style="padding:0 0 14px">genretube reads the channels you subscribe to, checks each for slop in the background and sorts them into genres. Nothing is followed until you choose here.</p>${can?`<button class="btn w" data-a="${on?'ytsubs':'ytin'}">${on?'Bring them':'Sign in to YouTube'}</button> `:''}<button class="btn${can?'':' w'}" data-a="subsfile">Choose a file</button><p class="note" style="padding:18px 0 0">No account? Use an export from NewPipe, LibreTube or FreeTube, or subscriptions.csv from Google Takeout (the whole .zip works too). Playlists in it come along, and the file never leaves this ${wide()?'device':'phone'}.</p></div>`;
  const N2=j.ch.length,done=Object.keys(j.res||{}).length;
  if(j.state==='checking'){subT=setTimeout(()=>{if(cur[0]==='subs')re()},3000);
    return hd(`${N2} channels`)+`<div class="st-g sjx"><p class="note">Checking for slop: ${done} of ${N2}. This runs in the background: use the app as usual and a note tells you when the report is ready.</p><div style="height:6px;border-radius:3px;background:var(--line,#333);overflow:hidden;margin-top:10px"><i style="display:block;height:100%;width:${Math.round(done/N2*100)}%;background:#3ea6ff"></i></div></div>`}
  if(j.state==='done')return hd(`${N2} channels`)+`<div class="st-g sjx"><p class="note">Done. You follow ${j.followed||0} of them now; their new videos come to Home and the Feed.</p><a class="btn w" href="home.html#following">See Following</a> ${on?'<button class="btn" data-a="subagain">Check again</button> ':''}<button class="btn" data-a="subsfile">Choose a file</button></div>`;
  if(!j.seen){j.seen=true;sjPut(j)}
  const R2=j.res||{},rej=j.ch.filter(c=>(R2[c.id]||{}).v==='rejected').length,fol=j.ch.filter(c=>isFol(c.id)).length,sel=j.ch.filter(c=>subOn(j,c.id)&&!isFol(c.id)).length;
  const stat=c=>{const r=R2[c.id]||{};if(isFol(c.id))return 'You already follow it';if(r.v==='rejected')return `<b style="color:#ff6b6b;font-weight:600">Likely slop</b>${r.why?': '+esc(r.why):''}`;if(r.v==='thin')return 'Too new to judge';if(r.v==='unchecked')return 'Couldn’t be checked yet';return r.cat?'Passed · in genretube’s catalog':'Passed the slop check'};
  const row=c=>{const g=subCatOf(j,c.id),f=isFol(c.id),on=subOn(j,c.id);const av=c.av||AVS0[c.id];return `<div class="lr sjr">${av?`<img src="${esc(av)}" alt="" width="36" height="36" loading="lazy" referrerpolicy="no-referrer">`:`<span class="sjl">${esc((c.name||'?')[0])}</span>`}<span class="lr-t">${esc(c.name)}<small>${stat(c)}</small></span><button class="sub" data-a="subcat" data-id="${c.id}" style="white-space:nowrap">${g==='others'?'Others':gdot(g)+esc(G[g].n)} ▾</button>${f?'':`<button class="tgb" role="switch" aria-checked="${on}" data-a="subsel" data-id="${c.id}" aria-label="Follow ${esc(c.name)}"><span class="tg"></span></button>`}</div>`};
  const groups=subGroups(j).map(([g,cs])=>`<section class="st-g"><h2 style="display:flex;align-items:center;gap:8px">${g==='others'?'Others':gdot(g)+esc(G[g].n)}<span class="note" style="font-weight:400">${cs.length}</span><span style="flex:1"></span><button class="btn sm" data-a="subgrp" data-id="${g}|1">All</button><button class="btn sm" data-a="subgrp" data-id="${g}|0">None</button></h2>${g==='others'?'<p class="note">genretube couldn’t tell their genre. Tap one to give it a genre.</p>':''}<div class="lst">${cs.map(row).join('')}</div></section>`).join('');
  if(!document.getElementById('sjcss')){const st=document.createElement('style');st.id='sjcss';st.textContent='.sjr{display:grid!important;grid-template-columns:36px minmax(0,1fr) auto auto;gap:10px;align-items:center}.sjr img,.sjl{width:36px;height:36px;border-radius:50%;object-fit:cover}.sjl{display:grid;place-items:center;background:#333;font-weight:600}.sjr .lr-t{min-width:0}.sjr .sub{height:30px;padding:0 10px;font-size:12.5px}';document.head.appendChild(st)}
  return hd(`${N2} channels · ${N2-rej} passed · ${rej} likely slop${fol?` · ${fol} you already follow`:''}`)+`<div class="stw" style="display:block;padding-bottom:90px">${groups}</div><div class="sjfoot" style="position:fixed;left:0;right:0;bottom:calc(env(safe-area-inset-bottom,0px) + 56px);z-index:20;display:flex;gap:8px;justify-content:center;padding:10px 16px;background:linear-gradient(transparent,var(--bg,#0f0f0f) 30%)"><button class="btn w" data-a="subgo"${sel?'':' disabled'}>Follow ${sel}</button><button class="btn" data-a="subno">Not now</button></div>`;
}
// Video's Settings (settings8.js): the values it shows as Video's are ST.set here; the rows that are this
// page's own work (your data, subscriptions, the catalog) call A below
const SET8={kind:'video',pd:PD,get:k=>ST.set[k],set:(k,v)=>{ST.set[k]=v;save();if(k==='origt')origtSync();if(k==='theme')document.body.dataset.theme=v},
  hpause:()=>ST.hpause?1:0,histN:()=>ST.hist.length,last:()=>(ST.hist[0]||{}).id,lastv:()=>{const h=ST.hist[0],x=h&&VID[h.id];return x?{id:x.id,t:x.t,c:x.c.short||x.c.n,w:x.views?fN(x.views)+' views':''}:null},
  go:p=>go('#settings'+(p?'/'+p:'')),back:p=>A.back({dataset:{id:p==null||p===''&&!cur[1]?'#you':p?'#settings/'+p:'#settings'}}),
  say:(m,undo)=>say(m,undo),ask:(t,x,ok,fn)=>confirmSheet(t,x,ok,fn),
  video:u=>{const m=/^index\.html(#.+)$/.exec(u);if(m)go(m[1]);else location.href=u},music:h=>{location.href='music.html#'+h},
  act:{hpause:v=>{ST.hpause=v?1:0;save();say(v?'History paused':'History is on again')},hclear:()=>ST.hist.length?A.hclear():say('Your watch history is empty'),recclr:()=>A.recclr(),freset:()=>A.freset(),
    export:()=>A.export(),importv:()=>A.import(),reset:()=>A.reset(),catup:()=>A.catup(),plog:()=>A.plog(),linkdev:()=>A.linkdev(),
    ytsubs:()=>{const j=sjGet();if(j&&j.state==='done')A.subagain();else if(!j&&ytOn())A.ytsubs();else go('#subs')}}};
let s8y=0;
window.gtImpFile=f=>impFile(f);   // a file picked in Music's Settings
function pgSettings(){
  if(window.GTSet)return '<div id="s8"></div>';
  const body=SETS.filter(g=>(CAN_DL||g.id!=='downloads')&&!(window.GT_PHONE&&g.id==='devices')).map(g=>`<section class="st-g" id="st-${g.id}"><h2>${g.n}</h2>${g.note?`<p class="note">${g.note}</p>`:''}${g.x?stX(g.x):''}${g.rows?`<div class="lst">${g.rows.map(stRow).join('')}</div>`:''}</section>`).join('');
  return `<div class="hd">${back('#you')}<div class="t"><a class="crumb st-cr" href="#you">${I('chevL')}You</a><h1>Settings</h1><p>Saved on this device</p></div></div><form class="st-q" role="search">${I('search')}<input id="stq" class="ss-in" type="search" placeholder="Search settings" autocomplete="off" spellcheck="false" enterkeyhint="search" aria-label="Search settings"><button type="button" class="ss-x" aria-label="Clear">${I('x')}</button></form><div class="stw"><nav class="st-nav" aria-label="Settings sections">${SETS.filter(g=>(CAN_DL||g.id!=='downloads')&&!(window.GT_PHONE&&g.id==='devices')).map(g=>`<a href="#settings/${g.id}" data-st="${g.id}">${g.n}</a>`).join('')}</nav><div id="stb">${body}</div></div>`;
}
function qrSVG(seed){let s=seed,r=()=>(s=(s*1103515245+12345)%2147483648)/2147483648;const N=25;let p='';
  const fin=(x,y)=>`<rect x="${x}" y="${y}" width="7" height="7" fill="#000"/><rect x="${x+1}" y="${y+1}" width="5" height="5" fill="#fff"/><rect x="${x+2}" y="${y+2}" width="3" height="3" fill="#000"/>`;
  for(let y=0;y<N;y++)for(let x=0;x<N;x++){if((x<8&&y<8)||(x>16&&y<8)||(x<8&&y>16))continue;if(r()<.48)p+=`<rect x="${x}" y="${y}" width="1" height="1"/>`}
  return `<svg viewBox="0 0 ${N} ${N}" shape-rendering="crispEdges" fill="#000" style="stroke:none">${p}${fin(0,0)}${fin(18,0)}${fin(0,18)}</svg>`}

/* ---------- misc ---------- */
function nope(){return `<div class="emptyb" style="margin-top:40px"><b>Not found</b><a class="btn" href="#you">Go to You</a></div>`}
function vmSheet(id,plid){
  const v=VID[id];if(!v)return '';
  const L=ST.later.includes(id),F=ST.fav.includes(id),Dd=ST.dl.some(d=>d.id===id);
  return `<div class="shd"><span class="th"><img src="${img(id)}" alt=""></span><div class="t"><h3>${esc(v.t)}</h3><p>${esc(v.c.n)} · ${hm(v.dur)}</p></div></div>
  <div class="sg"><button class="it" data-a="qnext" data-id="${id}">${I('qnext')}<span class="tx">Play next</span></button>
  ${(ST.q||[]).includes(id)?`<button class="it" data-a="qrm" data-id="${id}">${I('x')}<span class="tx">Remove from queue</span></button>`:`<button class="it" data-a="qadd" data-id="${id}">${I('qadd')}<span class="tx">Add to queue</span></button>`}</div>
  <div class="sg"><button class="it" data-a="later" data-id="${id}">${I('later')}<span class="tx">${L?'Remove from Watch later':'Save to Watch later'}</span></button>
  <button class="it" data-a="savepl" data-id="${id}">${I('pl')}<span class="tx">Save to playlist…</span></button>
  <button class="it" data-a="fav" data-id="${id}">${I('heart')}<span class="tx">${F?'Remove from Liked videos':'Add to Liked videos'}</span></button>
  ${!CAN_DL&&!Dd?'':`<button class="it" data-a="dl" data-id="${id}">${I(Dd?'trash':'dl')}<span class="tx">${Dd?'Delete download':'Download'}<small>${Dd?mb((ST.dl.find(d=>d.id===id)||{}).mb||0)+' saved':`${dqName(ST.set.dq)} · about ${mb(v.dur*DQF[ST.set.dq]||v.dur*.19)}`}</small></span></button>`}
  ${plid==='hist'?`<button class="it" data-a="hrm" data-id="${id}">${I('trash')}<span class="tx">Remove from history</span></button>`:plid&&!['later','fav','dl'].includes(plid)?`<button class="it" data-a="plrmv" data-id="${plid}|${id}">${I('x')}<span class="tx">Remove from this playlist</span></button>`:''}
  <button class="it" data-a="share" data-id="${id}">${I('share')}<span class="tx">Share</span></button></div>
  <div class="sg"><a class="it" href="#c/${v.c.id}">${avi(v.c,24)}<span class="tx">Go to ${esc(v.c.short)}</span></a>
  <button class="it" data-a="cgen" data-id="${v.c.id}">${I('grid')}<span class="tx">Add ${esc(v.c.short)} to a genre…</span></button>
  <button class="it" data-a="ni" data-id="${id}">${I('x')}<span class="tx">Not interested<small>Hide this video</small></span></button>
  <button class="it" data-a="mute" data-id="${v.c.id}">${I('mute')}<span class="tx">Block ${esc(v.c.short)}<small>Hidden everywhere: Home, Following, search, Up next and comments</small></span></button></div>`;
}
function plPick(id){return `<div class="shd"><div class="t"><h3>Save to playlist</h3><p>${esc(VID[id].t)}</p></div></div><div class="sg">${[{id:'later',n:'Watch later',v:ST.later},{id:'fav',n:'Liked videos',v:ST.fav},...ST.pls].map(p=>`<button class="it" role="checkbox" aria-checked="${p.v.includes(id)}" data-a="pltog" data-id="${p.id}|${id}">${I('list')}<span class="tx">${esc(p.n)}<small>${plural(p.v.length,'video')}</small></span><span class="chkb">${I('check')}</span></button>`).join('')}</div><div class="sg"><button class="it" data-a="newpl" data-id="${id}">${I('plus')}<span class="tx">New playlist</span></button></div>`}
function nameSheet(title,val,go,sub=''){return `<div class="shd"><div class="t"><h3>${title}</h3>${sub?`<p>${sub}</p>`:''}</div></div><label class="field">${I('edit')}<input id="nm" value="${esc(val)}" placeholder="Playlist name" autocomplete="off" autofocus></label><div class="sft"><button class="btn" data-a="close">Cancel</button><button class="btn w" data-a="${go}">Save</button></div>`}
function tasteSheet(k){
  if(k==='mut')return `<div class="shd"><div class="t"><h3>Blocked channels</h3><p>Hidden everywhere: Home, Following, search, Up next and comments.</p></div></div><div class="lst">${ST.mut.map(id=>{const c=CID[id];return c?`<div class="lr"><span class="lr-i">${avi(c,32)}</span><span class="lr-t">${esc(c.n)}<small>${esc(subName(c.g,c.s))}</small></span><button class="btn sm" data-a="unmute" data-id="${c.id}">Unblock</button></div>`:''}).join('')||'<p class="note" style="padding:12px 20px">No blocked channels.</p>'}</div>`;
  if(k==='ni')return `<div class="shd"><div class="t"><h3>Not interested</h3><p>Videos you hid. Bring one back if you change your mind.</p></div></div><div class="lst">${ST.ni.map(id=>{const v=VID[id];return v?`<div class="lr"><span class="lr-i" style="width:64px"><img src="${img(id)}" alt="" style="width:64px;border-radius:6px;aspect-ratio:16/9;object-fit:cover"></span><span class="lr-t">${esc(v.t)}<small>${esc(v.c.short)}</small></span><button class="btn sm" data-a="niback" data-id="${id}">Show</button></div>`:''}).join('')||'<p class="note" style="padding:12px 20px">Nothing hidden.</p>'}</div>`;
  return `<div class="shd"><div class="t"><h3>Muted words</h3><p>Hide any video with these in its title.</p></div></div><div class="gch">${ST.mutW.map(w=>`<button class="sub" aria-pressed="true" data-a="mwrm" data-id="${esc(w)}">${esc(w)}${I('x')}</button>`).join('')||'<span class="note" style="padding:0">No muted words.</span>'}</div><label class="field">${I('plus')}<input id="mw" placeholder="Add a word, like “reaction”" autocomplete="off" autofocus enterkeyhint="done"></label><div class="sft"><button class="btn" data-a="close">Done</button><button class="btn w" data-a="mwadd">Add</button></div>`;
}

/* ---------- actions ---------- */
let U={};
const resetU=p=>{U=Object.assign(U,{hchip:p==='home'?(U.hchip||'all'):'all',hmore:0,ctab:'home',ctopic:'',csort:'new',csort2:'',cq:'',csrch:0,cmore:0,hq:'',plEdit:0,gsort:'new',gmore:0,smore:0,sday:null,sslop:0,stype:U.stype&&p==='search'?U.stype:'all',sf:U.sf||{sort:'rel',date:'any',len:'any'}})};
function openWatch(id,t,list,order){const v=VID[id];if(v)remember(v);save();
  if(window.parent!==window&&typeof parent.openVideo==='function'){parent.openVideo(id);return}   // inside the Watch page's mini-player background
  location.href='watch.html?v='+id+(t?'&t='+Math.floor(t):'')+(list?'&list='+encodeURIComponent(list)+(order?'&order='+order:''):'')}
// back from Google's page: what was fetched signed out is already dropped (GTSignIn, gt-native.js); the Settings row
// changes in place, no reload, then the subscriptions are offered
window.GT_SIGNIN=window.GT_SIGNIN||(ok=>{try{sessionStorage.removeItem('gt.feed.s')}catch(e){}re();if(ok)say(window.GTSignIn&&GTSignIn.word?GTSignIn.word(true):'Signed in to YouTube',()=>A.ytsubs(),'Bring subscriptions');else say('Not signed in');return true});
setTimeout(()=>{try{if(sessionStorage.getItem('gt.justin')){sessionStorage.removeItem('gt.justin');say('Signed in to YouTube',()=>A.ytsubs(),'Bring subscriptions')}}catch(e){}},600);
const A={
  close(){closeSheet()},
  pend(){const f=PEND;PEND=null;closeThen(()=>{if(f)f()})},
  hchip(el,id){U.hchip=id;U.hmore=0;re();scrollTo(0,0)},
  hmore(){U.hmore=1;re()},
  // back goes where you came from: an earlier screen of this page, or the page that opened this one (Home's search
  // button, a channel opened from Feed); only a page opened on its own falls back to its default screen
  back(el){if(stack.length>1||fromUs())history.back();else go(el.dataset.id||'#you')},
  play(el,id){const v=VID[id];if(!v)return;closeSheet();if(!ST.hpause){const h=ST.hist.find(x=>x.id===id);ST.hist=ST.hist.filter(x=>x.id!==id);ST.hist.unshift({id,d:0,p:h&&h.p<1?h.p:.03});save()}
    openWatch(id)},
  playat(el,id){const[v,t]=id.split('|');openWatch(v,+t)},
  vm(el,id){openSheet(vmSheet(id,el.dataset.pl),el)},
  later(el,id){remember(VID[id]);const on=tog(ST.later,id);save();closeSheet();say(on?'Saved to Watch later':'Removed from Watch later',()=>{tog(ST.later,id);save();re()});re()},
  fav(el,id){remember(VID[id]);const on=tog(ST.fav,id);ST.likes=ST.likes||{};if(on)ST.likes[id]=1;else if(ST.likes[id]>0)delete ST.likes[id];save();closeSheet();say(on?'Added to Liked videos':'Removed from Liked videos',()=>{tog(ST.fav,id);save();re()});re()},
  dlretry(el,id){const d=ST.dl.find(x=>x.id===id);dlStart(id,d&&d.q||ST.set.dq);say('Trying again…');setTimeout(dlStatus,900)},
  dl(el,id){const i=ST.dl.findIndex(d=>d.id===id);closeSheet();if(i>=0){const d=ST.dl.splice(i,1)[0];save();if(PDL){dlKill(id);say('Download deleted')}else say('Download deleted',()=>{ST.dl.splice(i,0,d);save();re()})}else{if(PDL&&ST.set.wifi&&GTNative.unmetered&&!GTNative.unmetered()){say('Downloads are set to Wi-Fi only. Connect to Wi-Fi, or change it in Settings.');return}remember(VID[id]);ST.dl.unshift({id,mb:Math.round(VID[id].dur*(DQF[ST.set.dq]||.19))});save();dlStart(id,ST.set.dq);say(PDL?'Downloading…':ST.set.wifi?'Downloading on Wi-Fi…':'Downloading…',()=>{ST.dl=ST.dl.filter(d=>d.id!==id);save();if(PDL)dlKill(id);re()},'Cancel')}re()},
  savepl(el,id){resheet(plPick(id))},
  // the queue Home's menu fills too: Watch plays it after the video on screen
  qset(q,msg){const was=(ST.q||[]).slice();ST.q=q;save();closeSheet();say(msg,()=>{ST.q=was;save()})},
  qnext(el,id){remember(VID[id]);A.qset([id,...(ST.q||[]).filter(x=>x!==id)],'First in your queue')},
  qadd(el,id){remember(VID[id]);const q=[...(ST.q||[]).filter(x=>x!==id),id];A.qset(q,`Added to your queue · ${q.length}`)},
  qrm(el,id){A.qset((ST.q||[]).filter(x=>x!==id),'Removed from queue')},
  pltog(el,x){const[p,id]=x.split('|');remember(VID[id]);const l=p==='later'?ST.later:p==='fav'?ST.fav:ST.pls.find(q=>q.id===p).v;const on=tog(l,id);save();el.setAttribute('aria-checked',on);el.querySelector('small').textContent=plural(l.length,'video');re()},
  newpl(el,id){PEND=id||null;resheetOrOpen(nameSheet('New playlist','', 'mkpl',id?'The video goes in first.':'Give it a name, or paste a YouTube playlist link to copy one.'),el)},
  mkpl(){const n=($('#nm').value||'').trim()||'My playlist';if(/[?&]list=[\w-]+/.test(n)){PEND=null;closeSheet();say('Reading the playlist…');fetch('/api/playlist?u='+encodeURIComponent(n)).then(r=>r.json()).then(d=>{if(d.error||!(d.videos||[]).length)throw 0;A.yplput(d.title,d.videos)}).catch(()=>say('That playlist is empty, private or not on YouTube'));return}const p={id:'p'+Date.now(),n,v:PEND?[PEND]:[]};PEND=null;ST.pls.push(p);save();closeSheet();say(`Made “${n}”`,()=>{ST.pls=ST.pls.filter(x=>x!==p);save();re()});re()},
  plmenu(el,id){const p=plGet(id);openSheet(`<div class="shd"><div class="t"><h3>${esc(p.n)}</h3><p>${plural(p.v.length,'video')}</p></div></div><div class="sg">${id==='later'?`<button class="it" data-a="wlrules">${I('tune')}<span class="tx">Watch later rules<small>Remove finished videos, add new uploads by themselves</small></span></button>`:''}${!p.sys?`<button class="it" data-a="plren" data-id="${id}">${I('edit')}<span class="tx">Rename</span></button>`:''}<button class="it" data-a="pledit2" data-id="${id}">${I('list')}<span class="tx">Edit order</span></button><button class="it" data-a="share">${I('share')}<span class="tx">Share as a list of links</span></button>${id==='later'?`<button class="it" data-a="rmwatched">${I('check')}<span class="tx">Remove watched videos</span></button>`:''}${id==='dl'?`<button class="it danger" data-a="dlall">${I('trash')}<span class="tx">Delete all downloads</span></button>`:''}${!p.sys?`<button class="it danger" data-a="pldel" data-id="${id}">${I('trash')}<span class="tx">Delete playlist</span></button>`:''}</div>`,el)},
  yplput(t,vs){const v=vs.filter(x=>x.id).map(x=>{const y=mkV(x);remember(y);return y.id}),p={id:'p'+Date.now(),n:t||'Playlist',v:[...new Set(v)]};ST.pls.push(p);save();go('#pl/'+p.id);say(`Saved “${p.n}”`,()=>{ST.pls=ST.pls.filter(x=>x!==p);save();go('#you')})},
  yplsave(el,id){const o=LIVE.ypl[id];if(o&&o.vs)A.yplput(o.t,o.vs)},
  subsfile(){impLoad().then(()=>GTImport.pick(impFile)).catch(e=>say(e.message))},
  plren(el,id){resheet(nameSheet('Rename playlist',plGet(id).n,'plren2'));PEND=id;setTimeout(()=>{const i=$('#nm');if(i){i.focus();i.select()}},80)},
  plren2(){const p=plGet(PEND);p.n=($('#nm').value||'').trim()||p.n;save();PEND=null;closeSheet();re()},
  pldel(el,id){closeThen(()=>{const i=ST.pls.findIndex(p=>p.id===id),p=ST.pls[i];ST.pls.splice(i,1);save();if(location.hash==='#pl/'+id)go('#you');else re();say(`Deleted “${p.n}”`,()=>{ST.pls.splice(i,0,p);save();re()})})},
  pledit(){U.plEdit=U.plEdit?0:1;re()},
  pledit2(el,id){closeSheet();U.plEdit=1;if(location.hash!=='#pl/'+id){go('#pl/'+id);setTimeout(()=>{U.plEdit=1;re()},0)}else re()},
  plmv(el,x){const[id,i,d]=x.split('|'),l=plGet(id).v,a=+i,b=a+(+d);if(b<0||b>=l.length)return;
    if(id==='dl'){const t=ST.dl[a];ST.dl[a]=ST.dl[b];ST.dl[b]=t}else{const t=l[a];l[a]=l[b];l[b]=t;plGet(id).oat=Date.now()}save();re();const r=$(`.pl-r[data-i="${b}"]`);if(r){r.classList.add('moved');const f=r.querySelector(`[data-a=plmv][data-id$="|${+d}"]`)||r.querySelector('[data-a=plmv]:not([disabled])');if(f)f.focus()}},
  plrm(el,x){const[id,i]=x.split('|');let back;if(id==='dl'){const d=ST.dl.splice(+i,1)[0];if(PDL)dlKill(d.id);else back=()=>ST.dl.splice(+i,0,d)}else{const l=plGet(id).v,v=l.splice(+i,1)[0];back=()=>l.splice(+i,0,v)}save();re();say('Removed',back?()=>{back();save();re()}:null)},
  plrmv(el,x){const[p,id]=x.split('|'),l=plGet(p).v,i=l.indexOf(id);l.splice(i,1);save();closeSheet();re();say('Removed from playlist',()=>{l.splice(i,0,id);save();re()})},
  plplay(el,id){const p=plGet(id);if(p.v[0])openWatch(p.v[0],0,id)},
  plshuf(el,id){const p=plGet(id);if(!p.v.length)return;try{sessionStorage.removeItem('gt.qo.'+id+'.shuf')}catch(e){}openWatch(p.v[Math.floor(Math.random()*p.v.length)],0,id,'shuf')},   // a new order each time, not the one Watch kept
  wlrules(){openSheet(wlSheet())},
  wldone(el,v){ST.set.wlDone=v;save();const n=wlPrune();resheet(wlSheet());re();if(n)say(`Removed ${plural(n,'finished video')}`)},
  wlch(el,cid){ST.wlch=ST.wlch||{};if(ST.wlch[cid])delete ST.wlch[cid];else ST.wlch[cid]=Date.now();save();resheet(wlSheet());re();if(ST.wlch[cid])say('New uploads will be added to Watch later')},
  rmwatched(){const before=[...ST.later];ST.later=ST.later.filter(id=>prog(id)<WLF);const n=before.length-ST.later.length;save();closeSheet();re();say(n?`Removed ${plural(n,'watched video')}`:'No watched videos to remove',n?()=>{ST.later=before;save();re()}:null)},
  dlall(){closeThen(()=>confirmSheet('Delete all downloads?',`${plural(ST.dl.length,'video')}, ${mb(ST.dl.reduce((a,d)=>a+d.mb,0))}. You can download them again.`,'Delete',()=>{if(PDL)ST.dl.forEach(d=>dlKill(d.id));ST.dl=[];save();re();say('Downloads deleted')}))},
  ni(el,id){ST.ni.push(id);save();closeSheet();re();say('Hidden. You won’t see it again',()=>{ST.ni=ST.ni.filter(x=>x!==id);save();re()})},
  niback(el,id){ST.ni=ST.ni.filter(x=>x!==id);save();resheet(tasteSheet('ni'));re()},
  mute(el,cid){if(!ST.mut.includes(cid))ST.mut.push(cid);save();closeSheet();re();say(`Blocked ${CID[cid].short}`,()=>{ST.mut=ST.mut.filter(x=>x!==cid);save();re()})},
  appupd(){if(window.GT_UPDATE)GT_UPDATE.check(true)},
  unmute(el,cid){ST.mut=ST.mut.filter(x=>x!==cid);save();if(sheetOn)resheet(tasteSheet('mut'));re();say(`Unblocked ${CID[cid].short}`)},
  follow(el,cid){if(!isFol(cid))ST.fol.push(cid);save();const c=CID[cid];if(sheetOn&&U.add&&$('#addres')){U.add.res=cid;$('#addres').innerHTML=addRes()}re();say(`Following ${c.short}. New videos go to Home`,()=>{ST.fol=ST.fol.filter(x=>x!==cid);save();re()})},
  lvl(el,cid){const c=CID[cid];openSheet(`<div class="shd">${avi(c,40)}<div class="t"><h3>${esc(c.n)}</h3><p>How should new videos reach you?</p></div></div><div class="sg">${Object.entries(LV).map(([k,[ic,t,s]])=>`<button class="it" role="radio" aria-checked="${lvlOf(cid)===k}" data-a="setlvl" data-id="${cid}|${k}">${I(ic)}<span class="tx">${t}<small>${s}</small></span><span class="rd"></span></button>`).join('')}</div><div class="sg"><button class="it danger" data-a="unfollow" data-id="${cid}">${I('x')}<span class="tx">Unfollow</span></button></div>`,el)},
  setlvl(el,x){const[cid,k]=x.split('|');ST.lvl[cid]=k;save();closeSheet();re();say(`${CID[cid].short}: ${LV[k][1]}`)},
  unfollow(el,cid){ST.fol=ST.fol.filter(x=>x!==cid);save();closeSheet();re();say(`Unfollowed ${CID[cid].short}`,()=>{ST.fol.push(cid);save();re()})},
  share(el,id){closeSheet();if(id&&VID[id])return shareLink(VID[id].t,`https://youtu.be/${id}`);const c=id&&CID[id];if(c)shareLink(c.n,/^UC[\w-]{22}$/.test(id)?`https://www.youtube.com/channel/${id}`:`https://www.youtube.com/results?search_query=${encodeURIComponent(c.n)}`);},
  checks(el,cid){A.about(el,cid)},
  about(el,cid){openSheet(aboutSheet(CID[cid]),null,'dlg')},
  ctopic(el,s){U.ctopic=s;U.ctab='videos';U.cmore=0;re()},
  cgen(el,cid){openSheet(genSheet(cid),el)},
  cgmain(el,v){const[cid,g]=v.split('|'),c=CID[cid];if(!c||(c.g===g&&!noG(c)))return;ST.cg=ST.cg||{};ST.cg[cid]=g;c.g=g;ST.cx=ST.cx||{};if(ST.cx[cid]){ST.cx[cid]=ST.cx[cid].filter(k=>k!==g&&!k.startsWith(g+'/'));if(!ST.cx[cid].length)delete ST.cx[cid]}save();resheet(genSheet(cid));genLine(cid)},
  cgx(el,v){const[cid,k]=v.split('|');ST.cx=ST.cx||{};let x=ST.cx[cid]||[];if(x.includes(k)){x=x.filter(y=>y!==k&&(k.includes('/')||!y.startsWith(k+'/')))}else x.push(k);if(x.length)ST.cx[cid]=x;else delete ST.cx[cid];save();resheet(genSheet(cid));genLine(cid)},
  plrev(el,id){const p=plGet(id);if(p.v.length)openWatch(p.v[p.v.length-1],0,id,'rev')},
  plat(el,v){const[id,vid]=v.split('|');openWatch(vid,0,id)},
  stab(el,k){U.stab=k;U.smore=0;re()},
  strange(el,k){U.srange=k;U.smore=0;re()},
  stday(el,n){U.sday=+n;re()},
  stmore(){U.smore=(U.smore||0)+1;re()},
  chmenu(el,cid){const c=CID[cid],m=ST.mut.includes(cid);openSheet(`<div class="sg"><button class="it" data-a="share" data-id="${cid}">${I('share')}<span class="tx">Share channel</span></button><button class="it" data-a="about" data-id="${cid}">${I('info')}<span class="tx">About and slop check</span></button><button class="it" data-a="${m?'unmute':'mute'}" data-id="${cid}">${I('mute')}<span class="tx">${m?'Unblock':'Block'} ${esc(c.short)}<small>${m?'Show its videos again':'Hidden everywhere, also in search and comments'}</small></span></button></div>`,el)},
  ctab(el,k){U.ctab=k;U.cmore=0;re();const t=$('#crtabs')||$('.cr-tabs');if(t&&t.getBoundingClientRect().top<0)t.scrollIntoView()},
  csort(el,k){U.csort=k;U.cmore=0;$('#crb').innerHTML=crBody(CID[cur[1]])},
  csort2(el,k){U.csort2=k;$('#crb').innerHTML=crBody(CID[cur[1]]);moreObs()},
  shortl(el,v){const i=v.lastIndexOf('~'),key=v.slice(0,i),id=v.slice(i+1),l=SHL[key]||[];try{sessionStorage.setItem('gt.shorts.list',JSON.stringify(l))}catch(e){}location.href='shorts.html?v='+id},
  cmore(){const c=CID[cur[1]],L=liveCh(c);if(L&&L.st==='ok'&&!U.ctopic&&(L[U.csort]||U.csort==='new')){if(!L[U.csort])L[U.csort]=L.new;chMore(c,U.csort)}U.cmore=1;$('#crb').innerHTML=crBody(c);moreObs()},
  chkch(el,id){const c=CID[id];U.chk=id;re();fetch('/api/check?c='+encodeURIComponent(id)).then(r=>r.json()).then(d=>{U.chk='';if(d&&d.rules){c.r=Object.entries(d.rules).map(([k,r])=>[k,r.status,r.text]);c.v=d.verdict==='passed'?'p':'r';c.vd=d.verdict;if(d.g&&G[d.g]&&d.g_sure!==false){c.g=d.g;c.s=d.s||''}else if(d.g_sure===false){c.s=''}}re()}).catch(()=>{U.chk='';re();say('The slop check didn’t finish. Try again.')})},
  sretry(){delete LIVE.yt[ytKey(U.sq)];delete LIVE.cs[U.sq.toLowerCase()];$('#srb').innerHTML=srRes(U.sq)},
  csrch(){U.csrch=U.csrch?0:1;U.cq='';re();if(U.csrch)setTimeout(()=>{const i=$('#cq');if(i)i.focus()},30)},
  hrm(el,id){const i=ST.hist.findIndex(h=>h.id===id);if(i<0)return;const h=ST.hist.splice(i,1)[0];save();closeSheet();re();say('Removed from history',()=>{ST.hist.splice(i,0,h);save();re()})},
  ytin(){window.GTNative&&GTNative.signIn&&GTNative.signIn()},
  // optional: your YouTube subscriptions, checked in the background (gt-native); the report page decides what to follow
  async ytsubs(){const j=sjGet();if(j&&(j.state==='ready'||j.state==='checking'))return go('#subs');
    say('Reading your subscriptions…');let r=null;try{r=await fetch('/api/ytsubs/start').then(x=>x.json())}catch(e){}
    if(!r||r.state==='error')return say((r&&r.msg)||'Couldn’t read them. Check your connection and try again.');
    re();say(`Checking your ${r.ch.length} subscriptions in the background. You’ll get a note when the report is ready.`,()=>go('#subs'),'Watch')},
  subsel(el,cid){const j=sjGet();if(!j)return;j.sel=j.sel||{};j.sel[cid]=!subOn(j,cid);sjPut(j);re()},
  subgrp(el,v){const[g,on]=v.split('|'),j=sjGet();if(!j)return;j.sel=j.sel||{};subGroups(j).find(x=>x[0]===g)[1].forEach(c=>{if(!isFol(c.id))j.sel[c.id]=on==='1'});sjPut(j);re()},
  subcat(el,cid){const j=sjGet(),c=j&&j.ch.find(x=>x.id===cid);if(!c)return;const cur2=subCatOf(j,cid);
    openSheet(`<div class="shd"><div class="t"><h3>${esc(c.name)}</h3><p>Which genre does it belong to?</p></div></div><div class="gch" style="padding:0 16px 16px">${PD.genres.map(g=>`<button class="sub" data-a="subcatset" data-id="${cid}|${g.id}" aria-pressed="${cur2===g.id}">${gdot(g.id)}${g.n}</button>`).join('')}<button class="sub" data-a="subcatset" data-id="${cid}|others" aria-pressed="${cur2==='others'}">Others</button></div>`)},
  subcatset(el,v){const[cid,g]=v.split('|'),j=sjGet();if(!j)return;j.cat=j.cat||{};j.cat[cid]=g;sjPut(j);closeSheet();re()},
  subgo(){const j=sjGet();if(!j)return;let n=0;ST.cg=ST.cg||{};
    j.ch.forEach(c=>{if(!subOn(j,c.id)||isFol(c.id))return;ST.fol.push(c.id);n++;ST.ych[c.id]={id:c.id,n:c.name,av:c.av,h:c.handle};const g=subCatOf(j,c.id);if(g!=='others'&&(!CID[c.id]||CID[c.id].unk||CID[c.id].g!==g))ST.cg[c.id]=g;if(!CID[c.id])try{mkCh(ST.ych[c.id])}catch(e){}});
    j.state='done';j.seen=true;j.followed=n;sjPut(j);save();re();scrollTo(0,0);say(`Following ${n} of your YouTube channels`)},
  subno(){const j=sjGet();if(j){j.seen=true;sjPut(j)}history.length>1?history.back():go('#settings/acc')},
  subagain(){localStorage.removeItem('gt.subjob');A.ytsubs()},
  ytacct(){say('Asking YouTube for your accounts');GTSignIn.choose().then(r=>{if(r==='none')say('YouTube didn’t send your accounts. Try again in a minute')},()=>say('YouTube didn’t send your accounts. Try again in a minute'))},
  ytout(){if(window.GTNative&&GTNative.signOut)GTNative.signOut();try{sessionStorage.removeItem('gt.feed.s')}catch(e){}setTimeout(re,300);say('Signed out of YouTube')},
  yjump(el,id){const s=$('#yw-'+id),b=$('#gtbar'),j=$('.yw-j');if(s)scrollTo({top:Math.max(0,s.getBoundingClientRect().top+scrollY-(b?b.offsetHeight:0)-(j?j.offsetHeight:0)),behavior:'smooth'})},
  hpause(el){ST.hpause=ST.hpause?0:1;save();if(el&&el.matches&&el.matches('.yw-l')){el.setAttribute('aria-checked',!!ST.hpause);setTimeout(()=>{if(cur[0]==='you'&&!sheetOn)re()},300)}else re();say(ST.hpause?'History paused':'History is on again')},
  freset(){confirmSheet('Reset Feed?','It forgets what you’ve scrolled past and the channels you asked to see less of. Follows, history and saved videos stay.','Reset',()=>{const K=['gt.feed.v1','gt.feed.rel'],old=K.map(k=>localStorage.getItem(k));try{K.forEach(k=>localStorage.removeItem(k));['gt.feed.s','gt.feed.ret','gt.shorts.list'].forEach(k=>sessionStorage.removeItem(k));}catch(e){}say('Feed reset',()=>{K.forEach((k,i)=>{if(old[i]!=null)try{(window.gtStore?gtStore.set:(a,b)=>localStorage.setItem(a,b))(k,old[i])}catch(e){}})})})},
  hclear(){confirmSheet('Clear watch history?',`${plural(ST.hist.length,'video')} on this device. Continue watching empties too.`,'Clear',()=>{const old=ST.hist;ST.hist=[];save();clearDerived();re();say('History cleared',()=>{ST.hist=old;save();re()})})},
  notemenu(el,id){openSheet(`<div class="sg"><button class="it" data-a="notecp" data-id="${id}">${I('copy')}<span class="tx">Copy quote</span></button><button class="it danger" data-a="notedel" data-id="${id}">${I('trash')}<span class="tx">Delete note</span></button></div>`,el)},
  notecp(el,id){const n=ST.notes.find(x=>x.id===id);closeSheet();if(n)cpText(`“${n.q}”\n${noteLink(n)}`,'Quote copied with its time link')},
  notedel(el,id){const i=ST.notes.findIndex(n=>n.id===id),n=ST.notes.splice(i,1)[0];save();closeSheet();re();say('Note deleted',()=>{ST.notes.splice(i,0,n);save();re()})},
  notescopy(){const by={};ST.notes.forEach(n=>(by[n.vid]=by[n.vid]||[]).push(n));
    cpText(Object.entries(by).map(([vid,ns])=>{const v=vget(vid);return v.t+' · '+v.c.n+'\n'+ns.slice().sort((a,b)=>a.t-b.t).map(n=>`${clock(n.t)}  “${n.q}”${n.n?'\n  '+n.n:''}\n  ${noteLink(n)}`).join('\n')}).join('\n\n'),`Copied ${plural(ST.notes.length,'note')} as text, with time links`)},
  taste(el,k){openSheet(tasteSheet(k),el)},
  mwadd(){const i=$('#mw'),w=(i.value||'').trim().toLowerCase();if(!w)return i.focus();if(!ST.mutW.includes(w))ST.mutW.push(w);save();resheet(tasteSheet('words'));re();const n=$('#mw');if(n)n.focus()},
  mwrm(el,w){ST.mutW=ST.mutW.filter(x=>x!==w);save();resheet(tasteSheet('words'));re()},
  linkdev(){const lan=!/^(localhost|127\.)/.test(location.hostname);openSheet(`<div class="shd"><div class="t"><h3>Open genretube on your phone</h3><p>${lan?`On your phone’s browser, on the same Wi-Fi, open <b>${esc(location.host)}</b>.`:'Start the server with <b>python server.py --lan</b>, then open this computer’s address with port 8765 on your phone, on the same Wi-Fi.'}</p></div></div><p class="note" style="padding:4px 20px 8px">To keep history, playlists and follows the same on both, pair them in Settings › Accounts and devices › Phone and laptop.</p><div class="sft"><button class="btn w" data-a="close">OK</button></div>`,null,'dlg')},
  unlink(el,id){const i=ST.devs.findIndex(d=>d.id===id),d=ST.devs.splice(i,1)[0];save();re();say(`Unlinked ${d.n}`,()=>{ST.devs.splice(i,0,d);save();re()})},
  // search
  sgx(){setSG(null);re();const i=$('#sq');if(i&&!U.sq)i.focus()},
  sqx(){const i=$('#sq');i.value='';$('#srb').innerHTML=srEmpty();el2x();i.focus()},
  srun(el,q){commit(q)},
  sfill(el,q){const i=$('#sq');i.value=q+' ';i.focus();$('#srb').innerHTML=srBody(i.value);el2x()},
  recrm(el,q){ST.rec=ST.rec.filter(x=>x!==q);save();$('#srb').innerHTML=srBody($('#sq').value)},
  recclr(){const old=ST.rec;ST.rec=[];save();if($('#srb'))$('#srb').innerHTML=srBody($('#sq').value);else re();say('Search history cleared',()=>{ST.rec=old;save();if($('#srb'))$('#srb').innerHTML=srBody($('#sq').value);else re()})},
  stype(el,k){if(el&&el.getAttribute('aria-disabled')==='true')return;U.stype=k;U.smore=0;$('#srb').innerHTML=srRes(U.sq)},
  // a Short from search: the Shorts player swipes through the search's Shorts, starting at this one
  short(el,id){const Y=ytSearch(U.sq),l=(Y.sh||[]).filter(x=>!shortBad(x)).map(x=>({id:x.id,t:x.t,ch:x.ch,cid:x.cid,av:x.cid&&CID[x.cid]?CID[x.cid].av:'',views:x.views}));try{sessionStorage.setItem('gt.shorts.list',JSON.stringify(l))}catch(e){}location.href='shorts.html?v='+id},
  smore(){U.smore=1;ytMore(U.sq);$('#srb').innerHTML=srRes(U.sq)},
  sslop(){U.sslop=U.sslop?0:1;$('#srb').innerHTML=srRes(U.sq)},
  sfilt(el){openSheet(filtSheet(),el)},
  sset(el,x){const[k,v]=x.split('|');U.sf[k]=v;U.smore=0;resheet(filtSheet());$('#srb').innerHTML=srRes(U.sq)},
  shide(el,v){ST.set.shide=+v?1:0;save();if(sheetOn)resheet(filtSheet());$('#srb').innerHTML=srRes(U.sq)},
  sreset(){U.sf={sort:'rel',date:'any',len:'any'};ST.set.shide=0;save();resheet(filtSheet());$('#srb').innerHTML=srRes(U.sq)},
  sfx(el,k){U.sf[k]=k==='sort'?'rel':'any';$('#srb').innerHTML=srRes(U.sq)},
  // genres
  gfol(el,gid){const on=tog(ST.gfol,gid);save();if(sheetOn)resheet(geditHTML());re();say(on?`${G[gid].n} is now in your genres`:`Removed ${G[gid].n} from your genres`,()=>{tog(ST.gfol,gid);save();if(sheetOn)resheet(geditHTML());re()})},
  gedit(el){openSheet(geditHTML(),el,'dlg')},
  sfolt(el,key){const on=tog(ST.sfol,key);save();re();say(on?'Added to your Home':'Removed from your Home')},
  gsort(el,k){U.gsort=k;U.gmore=0;re()},
  gmore(){U.gmore=1;re()},
  mksub(el,gid){const ed=el.dataset.edit&&ST.custom.find(x=>x.id===el.dataset.edit);U.mk=ed?{edit:ed.id,g:ed.g,n:ed.n,cs:[...ed.cs],w:ed.w,q:''}:{g:gid||cur[1]&&G[cur[1]]&&cur[1]||ST.gfol[0]||'history',n:'',cs:[],w:'',q:''};openSheet(mkHTML(),null,'dlg')},
  mkg(el,g){if(U.mk.g!==g){U.mk.g=g;U.mk.cs=[];U.mk.q=''}resheet(mkHTML())},
  mkc(el,id){const on=tog(U.mk.cs,id);el.setAttribute('aria-checked',on);mkState()},
  mkdo(){const m=U.mk;if(!m.n.trim()||!m.cs.length)return;let x;if(m.edit){x=ST.custom.find(c=>c.id===m.edit);Object.assign(x,{g:m.g,n:m.n.trim(),cs:m.cs,w:m.w.trim()})}else{x={id:'u'+Date.now().toString(36),g:m.g,n:m.n.trim(),cs:m.cs,w:m.w.trim()};ST.custom.push(x)}if(!ST.sfol.includes(x.g+'/'+x.id))ST.sfol.push(x.g+'/'+x.id);save();U.mk=null;closeThen(()=>{go(`#g/${x.g}/${x.id}`);say(m.edit?'Saved':`Made “${x.n}”. It’s on your Home too`)})},
  cudel(el,id){const i=ST.custom.findIndex(x=>x.id===id),x=ST.custom[i];confirmSheet(`Delete “${x.n}”?`,'Only your sub-genre goes. The creators and videos stay.','Delete',()=>{const sk=x.g+'/'+x.id;ST.custom.splice(i,1);ST.sfol=ST.sfol.filter(k=>k!==sk);save();go('#g/'+x.g);say(`Deleted “${x.n}”`,()=>{ST.custom.splice(i,0,x);if(!ST.sfol.includes(sk))ST.sfol.push(sk);save();go(`#g/${x.g}/${x.id}`)})})},
  addcr(el){U.add={q:'',res:null};openSheet(addHTML(),null,'dlg')},
  addtry(el,h){$('#addq').value=h;U.add.q=h;A.addchk()},
  addchk(){const raw=($('#addq').value||'').trim();U.add.q=raw;if(!raw){$('#addq').focus();return}
    const m=raw.match(/@([\w.\-]+)/),h=m?m[1].toLowerCase():'';const c=h&&CHS.find(x=>x.h&&x.h.toLowerCase()==='@'+h);
    if(c){U.add.res=c.id;$('#addres').innerHTML=addRes();return}
    $('#addres').innerHTML='<div class="sres"><p>Checking the channel’s last 30 uploads. This can take up to a minute…</p></div>';
    fetch('/api/check?c='+encodeURIComponent(raw)).then(r=>r.json()).then(d=>{if(!d||d.error||!d.id)throw 0;
      const c2=CID[d.id]||mkCh({id:d.id,n:d.name,handle:d.handle,d:d.desc,g:d.g,s:d.s});c2.r=Object.entries(d.rules||{}).map(([k,r])=>[k,r.status,r.text]);c2.v=d.verdict==='passed'?'p':'r';c2.vd=d.verdict;if(d.g_sure===false)c2.s='';
      (d.videos||[]).forEach(x=>mkV({...x,cid:c2.id,ch:c2.n}));U.add.res=c2.id;if($('#addres'))$('#addres').innerHTML=addRes()})
    .catch(()=>{U.add.res='none';if($('#addres'))$('#addres').innerHTML=addRes()})},
  addq(){closeSheet();say(`Queued “${U.add.q}” for the next catalog run`)},
  // settings
  ytlinks(){GTNative.openLinks();const back=()=>{if(document.visibilityState!=='visible')return;removeEventListener('visibilitychange',back);route();};addEventListener('visibilitychange',back);},
  choose(el,k){const r=SETS.flatMap(g=>g.rows||[]).find(r=>r.k===k);openSheet(`<div class="shd"><div class="t"><h3>${r.n}</h3></div></div><div class="sg">${r.ch.map(([v,t,s])=>`<button class="it" role="radio" aria-checked="${k==='shortsCap'&&v==='custom'?capOwn():String(ST.set[k])===v}" data-a="pick" data-id="${k}|${v}"><span class="tx"${r.own&&v?' translate="no"':''}>${t}${s?`<small>${s}</small>`:''}</span><span class="rd"></span></button>`).join('')}</div>`,el)},
  capset(){const i=document.getElementById('capn'),n=Math.round(+(i&&i.value));if(!(n>=1&&n<=500)){i&&i.focus();return say('Pick a number from 1 to 500');}ST.set.shortsCap=String(n);save();closeSheet();re();},
  pick(el,x){const[k,v]=x.split('|');if(k==='shortsCap'&&v==='custom'){closeSheet();setTimeout(()=>{openSheet(`<div class="shd"><div class="t"><h3>Shorts a day</h3><p>Any number from 1 to 500. Counted on this phone, starts again at midnight.</p></div></div><div style="padding:4px 20px 8px"><input id="capn" type="number" inputmode="numeric" min="1" max="500" value="${capOwn()?+ST.set.shortsCap:''}" placeholder="e.g. 10" style="width:100%;box-sizing:border-box;font:inherit;font-size:17px;padding:12px 14px;border-radius:10px;border:1px solid var(--line,#333);background:var(--card,#1c1c1c);color:inherit"></div><div class="sft"><button class="btn" data-a="close">Cancel</button><button class="btn w" data-a="capset">Save</button></div>`,null,'dlg');const i=document.getElementById('capn');if(i){i.focus();i.addEventListener('keydown',e=>{if(e.key==='Enter')A.capset()})}},60);return;}if(k==='lang'){closeSheet();if(v!==GTLang.saved)GTLang.set(v);return;}ST.set[k]=v;save();closeSheet();if(k==='uiscale'&&window.GTNative&&GTNative.setUiScale){GTNative.setUiScale(+v);location.reload();return;}re();},
  tog(el,k){ST.set[k]=ST.set[k]?0:1;save();el.setAttribute('aria-checked',!!ST.set[k]);if(k==='origt')origtSync();if(k==='updnote'&&window.GTNative&&GTNative.setUpdNote)GTNative.setUpdNote(!!ST.set[k])},
  slopset(el,i){setSlop(+i)},
  hmv(el,x){const[i,d]=x.split('|').map(Number),h=ST.set.home,j=i+d;if(j<0||j>=h.length)return;[h[i],h[j]]=[h[j],h[i]];save();re()},
  hon(el,k){tog(ST.set.homeOff,k);save();re()},
  export(){const txt=JSON.stringify(ST,null,1),name='genretube-data-'+new Date().toISOString().slice(0,10)+'.json';if(window.GTNative&&GTNative.saveText){const at=GTNative.saveText(name,txt);say(at?'Saved to '+at:'Couldn’t save the file');return;}const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([txt],{type:'application/json'}));a.download=name;a.click();say('Saved '+name)},
  import(){impLoad().then(()=>GTImport.pick(async f=>{let d=null;if(f.size<60e6&&!/\.(zip|csv)$/i.test(f.name))try{d=JSON.parse(await f.text())}catch(e){d=null}
    if(d&&d.v===2){window.GTSync&&GTSync.quiet();ST=d;save();re();say('Library imported')}else impFile(f)})).catch(e=>say(e.message))},
  plog(){let t='';try{t=JSON.parse(localStorage.getItem('gt.plog')||'[]').join('\n');}catch(e){}if(!t)return say('Nothing logged yet. Watch a few videos first.');t='genretube '+((window.GTNative&&GTNative.version&&GTNative.version())||'web')+'\n'+t;navigator.clipboard.writeText(t).then(()=>say('Playback log copied'),()=>say('Couldn’t copy here'));},
  catup(){if(window.GTNative)return say(`Catalog built ${fmtDate(PD.built)}. New uploads from channels you follow come in live, on Following. A newer catalog comes with app updates.`);fetch('/api/health').then(r=>r.json()).then(d=>say(`Server is running · catalog built ${fmtDate(PD.built)} · ${nf(d.channels||PD.nch)} channels`)).catch(()=>say('The server isn’t answering'))},
  reset(){confirmSheet('Start over on this device?','Clears history, playlists, notes, follows and settings here. Export first if you want to keep them.','Start over',()=>{window.GTSync&&GTSync.quiet();localStorage.removeItem(KEY);localStorage.removeItem('genretube.v1');ST=seed();save();re();say('Started over')})},
};
function resheetOrOpen(h,el){if(sheetOn)resheet(h);else openSheet(h,el,'dlg');setTimeout(()=>{const i=$('#nm');if(i)i.focus()},60)}
function geditHTML(){return `<div class="shd"><div class="t"><h3>Your genres</h3><p>These fill your Home. Order follows how much you watch.</p></div></div><div class="lst">${PD.genres.map(g=>`<button class="lr" role="checkbox" aria-checked="${ST.gfol.includes(g.id)}" data-a="gfol" data-id="${g.id}"><span class="lr-i">${gdot(g.id)}</span><span class="lr-t">${g.n}<small>${nf(g.cr)} creators · ${g.subs.slice(0,3).map(s=>s.n).join(', ')}</small></span><span class="chkb">${I('check')}</span></button>`).join('')}</div><div class="sft"><button class="btn w" data-a="close">Done</button></div>`}
function mkState(){const m=U.mk,b=$('#mkgo');if(!b)return;const ok=m.n.trim()&&m.cs.length;b.disabled=!ok;b.style.opacity=ok?'':'.45';const l=sheet.querySelectorAll('.lab')[1];if(l)l.textContent=`Creators · ${m.cs.length} picked`}
function setSlop(i){ST.set.slop=i;save();const r=$('#slopr');if(r){r.value=i;r.style.setProperty('--p',i*50+'%')}$$('.sl-l button').forEach((b,j)=>b.setAttribute('aria-pressed',i===j));const s=$('#slopi');if(s)s.innerHTML=slopInfo()}
function el2x(){const i=$('#sq'),x=$('.sr-f [data-a=sqx]');if(i&&x)x.hidden=!i.value}
function commit(q){q=q.trim();if(!q)return;ST.rec=[q,...ST.rec.filter(x=>x!==q)].slice(0,8);save();U.stype='all';U.smore=0;U.sslop=0;const h='#search/'+encodeURIComponent(q);if(location.hash===h){U.sq=q;$('#srb').innerHTML=srRes(q)}else go(h);const i=$('#sq');if(i&&!wide())i.blur()}

document.addEventListener('click',e=>{
  const a=e.target.closest('[data-a]');
  if(a){e.preventDefault();if(a.disabled)return;const f=A[a.dataset.a];if(f)f(a,a.dataset.id,e);return}
  const l=e.target.closest('a[href]');if(l&&l.getAttribute('href')==='#'){e.preventDefault();return}
});
document.addEventListener('input',e=>{
  const t=e.target,id=t.id;
  if(id==='sq'){el2x();$('#srb').innerHTML=srBody(t.value);prefetch(t.value)}
  else if(id==='cq'){U.cq=t.value;const c=CID[cur[1]];$('#crb').innerHTML=crBody(c);clearTimeout(chqT);const q=t.value.trim();if(q.length>=2)chqT=setTimeout(()=>chq(c,q),300)}
  else if(id==='hq'){U.hq=t.value;const y=scrollY,s=t.selectionStart;re();const n=$('#hq');n.focus();n.setSelectionRange(s,s);scrollTo(0,y)}
  else if(id==='mkn'){U.mk.n=t.value;mkState()}
  else if(id==='mkw'){U.mk.w=t.value}
  else if(id==='mkq'){U.mk.q=t.value;const tmp=document.createElement('div');tmp.innerHTML=mkHTML();$('#mkl').innerHTML=tmp.querySelector('#mkl').innerHTML}
  else if(id==='slopr'){setSlop(+t.value)}
});
document.addEventListener('keydown',e=>{
  if(e.key!=='Enter')return;const id=e.target.id;
  if(id==='sq'){e.preventDefault();commit(e.target.value)}
  else if(id==='cq'){e.preventDefault();const c=CID[cur[1]],q=U.cq.trim();if(c&&q){clearTimeout(chqT);chq(c,q);$('#crb').innerHTML=crBody(c)}}
  else if(id==='addq'){e.preventDefault();A.addchk()}
  else if(id==='mw'){e.preventDefault();A.mwadd()}
  else if(id==='nm'){e.preventDefault();const b=sheet.querySelector('.sft .btn.w');if(b)b.click()}
});

/* ---------- router ---------- */
const app=$('#app');let cur=[],curKey=null,stack=[];
const go=h=>{location.hash=h};
// what was worked out from the history goes with it: Home's saved page (its Continue watching and Because you watched
// shelves), the co-watch graph, the Feed's related picks and its saved scroll, and the impression counts
const clearDerived=()=>{try{['gt.homeSnap','gt.cowatch.v1','gt.feed.rel','gt.imp.v1','gt.imp2.v1'].forEach(k=>localStorage.removeItem(k));sessionStorage.removeItem('gt.feed.s');}catch(e){}};
const fromUs=()=>{try{return history.length>1&&/^(?!index\.html)[\w-]+\.html/.test(sessionStorage.getItem('gt.prev')||'')}catch(e){return false}};
function route(fresh){
  if(!location.hash||location.hash==='#home'){location.replace('home.html');return}
  const raw=location.hash.slice(1)||'home',parts=raw.split('/').map(s=>{try{return decodeURIComponent(s)}catch(e){return s}}),p=parts[0];
  if(sheetOn){sheet.classList.remove('on');scrim.className='scrim';sheetOn=false}
  if(raw!==curKey&&p==='search'&&cur.length){if(cur[0]==='g')setSG({g:cur[1],s:cur[2]||''});else if(cur[0]!=='search')setSG(null)}
  if(raw!==curKey)resetU(p);
  cur=parts;document.body.dataset.pg=p==='subs'?'settings':p;document.body.dataset.theme=ST.set.theme;document.body.dataset.dens='comf';
  const R={home:pgHome,ypl:()=>pgYpl(parts[1]),c:()=>pgCreator(parts[1]),you:pgYou,history:pgHist,pl:()=>pgPl(parts[1]),notes:pgNotes,search:()=>pgSearch(parts.slice(1).join('/')),genres:pgGenres,g:()=>!window.gfStart?'':parts[2]?pgSub(parts[1],parts[2]):pgGenre(parts[1]),my:()=>window.pgMy?pgMy(parts[1],parts[2]):'',mye:()=>window.pgMyEdit?pgMyEdit(parts[1]):'',myo:()=>window.pgMyOrg?pgMyOrg(parts[1],parts[2]):'',settings:pgSettings,stats:pgStats,subs:pgSubs};
  s8y=0;const s8=p==='settings'&&window.GTSet;if(window.GTSet&&!s8)GTSet.off();
  if(s8&&raw===curKey&&$('#s8'))GTSet.paint();else if(raw===curKey&&(p==='you'&&yuRe()||p==='stats'&&stRe())){/* only what changed */}else{app.innerHTML=(R[p]||pgHome)();if(s8)s8y=GTSet.draw($('#s8'),parts[1]||'',SET8,raw!==curKey)||0;if(p==='you')yuIn();else yuWatch(false);if(p==='stats')stMark()}
  moreObs();
  if(p==='pl'&&parts[1]==='dl')setTimeout(dlStatus,0);
  const sec2=p==='home'?'home':['genres','g','my','mye','myo'].includes(p)?'genres':['you','history','pl','notes','settings','stats','subs'].includes(p)?'you':'';
  $$('[data-nav]').forEach(a=>a.toggleAttribute('aria-current',a.dataset.nav===sec2));
  document.title=({home:'Home',c:CID[parts[1]]?CID[parts[1]].short:'Creator',you:'You',history:'History',pl:'Playlist',notes:'Notebook',search:'Search',genres:'Genres',g:'Genre',my:'Your genre',mye:'Add creators',myo:'Organise',settings:'Settings',stats:'Your stats',subs:'YouTube subscriptions'}[p]||'You')+' · genretube';
  if(raw!==curKey&&fresh){
    if(p==='search'&&!parts[1]){const i=$('#sq');if(i)setTimeout(()=>i.focus(),50)}
    if(p==='settings'&&parts[1]){const s=$('#st-'+parts[1]);if(s)setTimeout(()=>s.scrollIntoView({block:'start'}),30)}
  }
  curKey=raw;
}
// Downloads: what the server is really doing with each one (progress, ready, or failed with a retry)
let dlT=0;
function dlStart(id,q){q=q||'1080';const x=ST.dl.find(d=>d.id===id);if(x)x.q=q;fetch(`/api/download/${id}?h=${q==='audio'?0:q}`).then(r=>r.json()).then(r=>{if(r.error){say(r.error);if(PDL){ST.dl=ST.dl.filter(d=>d.id!==id);save();re()}}else setTimeout(dlStatus,600)}).catch(()=>{})}
function dlKill(id){DLOK.delete(id);fetch('/api/dldel/'+id).catch(()=>{})}
function dlStatus(){
  clearTimeout(dlT);
  if(!$('[data-dls]'))return;
  fetch('/api/downloads').then(r=>r.json()).then(list=>{
    let busy=false;
    list.forEach(d=>{const el=$(`[data-dls="${d.id}"]`);if(!el)return;
      if(PDL){const x=ST.dl.find(y=>y.id===d.id);if(x&&d.mb&&d.state==='done'&&x.mb!==d.mb){x.mb=d.mb;save()}if(d.state==='done')DLOK.add(d.id)}
      if(d.state==='done')el.innerHTML=' · ready';
      else if(d.state==='failed')el.innerHTML=` · <b style="color:#ff6b6b;font-weight:600">didn’t finish</b> <button class="btn sm" data-a="dlretry" data-id="${d.id}" style="height:26px;padding:0 10px;margin-left:4px">Retry</button>`;
      else{busy=true;el.textContent=` · downloading ${d.pct||0}%`;}
    });
    if(busy)dlT=setTimeout(dlStatus,2000);
  }).catch(()=>{});
}
function re(){const y=scrollY;route(false);scrollTo(0,y)}
// a channel's lists load more as you near the end, as in YouTube's app (no Show more button)
const MIO='IntersectionObserver' in window?new IntersectionObserver(es=>es.forEach(e=>{if(!e.isIntersecting)return;MIO.unobserve(e.target);const k=e.target.dataset.more,c=CID[cur[1]];if(!c||cur[0]!=='c')return;if(k==='videos')A.cmore();else chTabMore(c,k,k==='shorts'||k==='live'?(U.csort2||''):'')}),{rootMargin:'900px'}):null;
function moreObs(){if(MIO)$$('[data-more]').forEach(el=>MIO.observe(el))}
addEventListener('hashchange',()=>{const k=location.hash||'#you';if(stack.length>1&&stack[stack.length-2]===k)stack.pop();else stack.push(k);route(true);if(window.GTSet||!(cur[0]==='settings'&&cur[1]))scrollTo(0,s8y)});
wlPrune();stack.push(location.hash||'#you');route(true);setTimeout(wlAuto,3000);
let W0=wide();addEventListener('resize',()=>{if(wide()!==W0){W0=wide();re()}});
// settings: highlight the section in view (laptop)
addEventListener('scroll',()=>{if(cur[0]!=='settings')return;let on='';$$('.st-g').forEach(s=>{if(s.getBoundingClientRect().top<innerHeight*.35)on=s.id.slice(3)});if(!wide()&&!on){const f=$('.st-g');on=f?f.id.slice(3):''}$$('.st-nav a').forEach(a=>a.toggleAttribute('aria-current',a.dataset.st===on));const n=$('.st-nav'),c=n&&!wide()&&$('.st-nav a[aria-current]');if(c&&c!==n._c){n._c=c;n.scrollTo({left:c.offsetLeft-n.clientWidth/2+c.offsetWidth/2,behavior:'smooth'})}},{passive:true});

/* ---------- a channel's tabs: swipe the page sideways to the next tab (#47.14) ----------
   Home / Videos / Shorts / Live / Playlists / Posts switch with a sideways swipe on the content, not only a tap. The
   content follows the finger and the underline slides toward the tab you're heading to. Up-down scrolling stays the
   browser's (touch-action: pan-y), and rows that scroll sideways on their own keep their own scroll. */
(function(){
  const st=document.createElement('style');
  st.textContent=`@media (max-width:720px){#crb{touch-action:pan-y}.yc-tbs{position:relative}.yc-tbs.drag .tb:after{opacity:0}
.yc-ind{position:absolute;bottom:0;left:0;height:1.5px;border-radius:1.5px;background:#fff;pointer-events:none;will-change:transform,width}}`;
  document.head.appendChild(st);
  const phone=matchMedia('(max-width:720px)');
  // a row that scrolls sideways itself (a shelf, the sort chips): the swipe is its own
  const ownX=el=>{for(let e=el;e&&e.id!=='crb';e=e.parentElement){const o=getComputedStyle(e).overflowX;if((o==='auto'||o==='scroll')&&e.scrollWidth>e.clientWidth+2)return true}return false};
  let S=null,swallow=false;
  const tabs=()=>{const b=$('.yc-tbs');return b?{bar:b,list:$$('.tb[data-a=ctab]',b)}:null};
  const line=b=>{const a=getComputedStyle(b,'::after');const l=parseFloat(a.left)||0,r=parseFloat(a.right)||0;return{x:b.offsetLeft+l,w:b.offsetWidth-l-r}};
  document.addEventListener('pointerdown',e=>{
    swallow=false;
    if(!phone.matches||e.pointerType!=='touch'||cur[0]!=='c')return;
    const body=$('#crb');if(!body||!body.contains(e.target)||ownX(e.target))return;
    const T=tabs();if(!T||T.list.length<2)return;
    const i=T.list.findIndex(b=>b.getAttribute('aria-selected')==='true');if(i<0)return;
    S={x:e.clientX,y:e.clientY,t:performance.now(),id:e.pointerId,body,T,i,dx:0,on:false,w:body.clientWidth||innerWidth};
  },true);
  document.addEventListener('pointermove',e=>{
    if(!S||e.pointerId!==S.id)return;
    const dx=e.clientX-S.x,dy=e.clientY-S.y;
    if(!S.on){if(Math.abs(dx)<10)return;if(Math.abs(dx)<Math.abs(dy)*1.3){S=null;return}
      S.on=true;S.T.bar.classList.add('drag');S.ind=document.createElement('i');S.ind.className='yc-ind';S.T.bar.appendChild(S.ind);S.body.style.transition='none'}
    const j=S.i+(dx<0?1:-1),has=j>=0&&j<S.T.list.length;
    S.dx=has?dx:dx*.25;                       // no tab that way: it gives a little, then stops
    S.body.style.transform=`translate3d(${S.dx}px,0,0)`;S.body.style.opacity=1-Math.min(.35,Math.abs(S.dx)/S.w*.5);
    const a=line(S.T.list[S.i]),b=has?line(S.T.list[j]):a,p=Math.min(1,Math.abs(S.dx)/S.w);
    S.ind.style.width=(a.w+(b.w-a.w)*p)+'px';S.ind.style.transform=`translate3d(${a.x+(b.x-a.x)*p}px,0,0)`;
  },true);
  const end=e=>{
    if(!S||e.pointerId!==S.id)return;const s=S;S=null;if(!s.on)return;
    swallow=true;
    const v=s.dx/Math.max(1,performance.now()-s.t),j=s.i+(s.dx<0?1:-1),has=j>=0&&j<s.T.list.length;
    const go=has&&e.type==='pointerup'&&(Math.abs(s.dx)>s.w*.22||(Math.abs(v)>.45&&Math.abs(s.dx)>40));
    s.body.style.transition='transform .22s cubic-bezier(.2,.8,.2,1),opacity .22s';
    if(!go){s.body.style.transform='';s.body.style.opacity='';s.ind.parentNode&&s.ind.parentNode.removeChild(s.ind);s.T.bar.classList.remove('drag');return}
    const dir=s.dx<0?1:-1;
    s.body.style.transform=`translate3d(${-dir*s.w*.6}px,0,0)`;s.body.style.opacity='.2';
    const b=line(s.T.list[j]);s.ind.style.transition='transform .22s cubic-bezier(.2,.8,.2,1),width .22s';s.ind.style.width=b.w+'px';s.ind.style.transform=`translate3d(${b.x}px,0,0)`;
    setTimeout(()=>{
      swallow=false;
      s.T.list[j].click();                    // the tab's own action: the same as tapping it
      const nb=$('#crb');if(!nb)return;
      nb.style.transition='none';nb.style.transform=`translate3d(${dir*s.w*.35}px,0,0)`;nb.style.opacity='.2';
      requestAnimationFrame(()=>requestAnimationFrame(()=>{nb.style.transition='transform .26s cubic-bezier(.2,.8,.2,1),opacity .26s';nb.style.transform='';nb.style.opacity=''}));
      const nt=$('.yc-tbs .tb[aria-selected=true]');if(nt)nt.scrollIntoView({block:'nearest',inline:'nearest'});
    },170);
  };
  document.addEventListener('pointerup',end,true);
  document.addEventListener('pointercancel',end,true);
  // the tap the browser may send at the end of a swipe opens nothing
  document.addEventListener('click',e=>{if(swallow&&e.isTrusted){swallow=false;e.preventDefault();e.stopPropagation()}},true);
})();
