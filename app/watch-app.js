
const $=(s,r=document)=>r.querySelector(s),$$=(s,r=document)=>[...r.querySelectorAll(s)];
const P={
play:'<path d="M8 5.2v13.6L19 12z" fill="currentColor" stroke="none"/>',
pause:'<path d="M7 5h3.6v14H7zM13.4 5H17v14h-3.6z" fill="currentColor" stroke="none"/>',
next:'<path d="M6 5.5v13l9.5-6.5z" fill="currentColor" stroke="none"/><path d="M18.3 5.5v13" stroke-width="2.4"/>',
prev:'<path d="M18 5.5v13L8.5 12z" fill="currentColor" stroke="none"/><path d="M5.7 5.5v13" stroke-width="2.4"/>',
chevD:'<path d="m6 9.5 6 6 6-6"/>',chevR:'<path d="m9.5 6 6 6-6 6"/>',chevL:'<path d="m14.5 6-6 6 6 6"/>',up:'<path d="m6 15 6-6 6 6"/>',down:'<path d="m6 9 6 6 6-6"/>',
cc:'<rect x="3" y="5.5" width="18" height="13" rx="2.5"/><path d="M10.6 10.2a2.4 2.4 0 1 0 0 3.6M17.1 10.2a2.4 2.4 0 1 0 0 3.6"/>',
gear:'<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
full:'<path d="M4 9V5a1 1 0 0 1 1-1h4M15 4h4a1 1 0 0 1 1 1v4M20 15v4a1 1 0 0 1-1 1h-4M9 20H5a1 1 0 0 1-1-1v-4"/>',
fullx:'<path d="M9 4v4a1 1 0 0 1-1 1H4M20 9h-4a1 1 0 0 1-1-1V4M15 20v-4a1 1 0 0 1 1-1h4M4 15h4a1 1 0 0 1 1 1v4"/>',
theater:'<rect x="2.5" y="6.5" width="19" height="11" rx="2"/>',
mini:'<rect x="3" y="4.5" width="18" height="15" rx="2.5"/><rect x="11.5" y="11.5" width="7" height="5.5" rx="1" fill="currentColor" stroke="none"/>',
vol:'<path d="M11 5 6.5 9H3.5v6h3L11 19z" fill="currentColor"/><path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13"/>',
volx:'<path d="M11 5 6.5 9H3.5v6h3L11 19z" fill="currentColor"/><path d="m22 9-6 6M16 9l6 6"/>',
note:'<path d="M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16z"/><path d="m13.5 6.5 4 4"/>',
like:'<path d="M7 10v10H4.5a1 1 0 0 1-1-1v-8a1 1 0 0 1 1-1zM7 10l3.8-6.6a2.4 2.4 0 0 1 2.7 2.9L12.8 10h5.6a2 2 0 0 1 2 2.4l-1.2 6A2 2 0 0 1 17.2 20H7"/>',
dislike:'<path d="M17 14V4h2.5a1 1 0 0 1 1 1v8a1 1 0 0 1-1 1zM17 14l-3.8 6.6a2.4 2.4 0 0 1-2.7-2.9l.7-3.7H5.6a2 2 0 0 1-2-2.4l1.2-6A2 2 0 0 1 6.8 4H17"/>',
save:'<path d="M4 6h11M4 11h11M4 16h7"/><path d="M18 13v7M14.5 16.5h7"/>',
share:'<path d="M14 5l6 6-6 6"/><path d="M20 11H10a6 6 0 0 0-6 6v2"/>',
dl:'<path d="M12 4v11M7 10.5l5 5 5-5M5 20h14"/>',
dots:'<circle cx="5.5" cy="12" r="1.6" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.6" fill="currentColor" stroke="none"/><circle cx="18.5" cy="12" r="1.6" fill="currentColor" stroke="none"/>',
more:'<circle cx="12" cy="5.5" r="1.6" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.6" fill="currentColor" stroke="none"/><circle cx="12" cy="18.5" r="1.6" fill="currentColor" stroke="none"/>',
head:'<path d="M4 15v-3a8 8 0 0 1 16 0v3"/><rect x="3" y="14" width="5" height="7" rx="2"/><rect x="16" y="14" width="5" height="7" rx="2"/>',
learn:'<path d="M2.5 9 12 4.5 21.5 9 12 13.5z"/><path d="M6.5 11v5c0 1.5 2.5 3 5.5 3s5.5-1.5 5.5-3v-5M21.5 9v6"/>',
book:'<path d="M4 5.5A1.5 1.5 0 0 1 5.5 4H11v16H5.5A1.5 1.5 0 0 1 4 18.5zM20 5.5A1.5 1.5 0 0 0 18.5 4H13v16h5.5a1.5 1.5 0 0 0 1.5-1.5z"/>',
x:'<path d="M6 6l12 12M18 6 6 18"/>',check:'<path d="m5 12.5 4.5 4.5L19 7.5"/>',plus:'<path d="M12 5v14M5 12h14"/>',minus:'<path d="M5 12h14"/>',
search:'<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
bell:'<path d="M6 9a6 6 0 1 1 12 0c0 6 2.5 8 2.5 8h-17S6 15 6 9"/><path d="M10 20.5a2.2 2.2 0 0 0 4 0"/>',
home:'<path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1z"/>',
list:'<path d="M8 6h12M8 12h12M8 18h12"/><circle cx="4" cy="6" r=".8" fill="currentColor"/><circle cx="4" cy="12" r=".8" fill="currentColor"/><circle cx="4" cy="18" r=".8" fill="currentColor"/>',
chap:'<path d="M9 6h11M9 12h11M9 18h11"/><path d="M4.5 6h.01M4.5 12h.01M4.5 18h.01" stroke-width="2.8"/>',
trn:'<rect x="4" y="3.5" width="16" height="17" rx="2.5"/><path d="M8 8.5h8M8 12h8M8 15.5h5"/>',
people:'<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><path d="M16 4.6a3.5 3.5 0 0 1 0 6.8M18.5 14a6.5 6.5 0 0 1 3 6"/>',
person:'<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
pin:'<path d="M9 4h6l-1 5 3 3v2H7v-2l3-3zM12 14v6"/>',
heart:'<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z" fill="currentColor"/>',
hd:'<rect x="3" y="5.5" width="18" height="13" rx="2.5"/><path d="M7.5 9.5v5M7.5 12h3.4M10.9 9.5v5M14 9.5v5h1.4a2.5 2.5 0 0 0 0-5z"/>',
speed:'<path d="M12 20a8 8 0 1 1 8-8"/><path d="m12 12 4.2-4.2"/><circle cx="12" cy="12" r="1.2" fill="currentColor"/>',
audio:'<path d="M9 18V6l11-2v12"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="17.5" cy="16" r="2.5"/>',
eq:'<path d="M5 20v-6M5 10V4M12 20v-9M12 7V4M19 20v-4M19 12V4M3 14h4M10 7h4M17 16h4"/>',
moon:'<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/>',
repeat:'<path d="M17 3l3 3-3 3"/><path d="M4 11V9a3 3 0 0 1 3-3h13M7 21l-3-3 3-3"/><path d="M20 13v2a3 3 0 0 1-3 3H4"/>',
kb:'<rect x="2.5" y="6" width="19" height="12" rx="2"/><path d="M6 10h.01M10 10h.01M14 10h.01M18 10h.01M7 14h10"/>',
shield:'<path d="M12 3 4.5 6v5.5c0 4.5 3.2 8 7.5 9.5 4.3-1.5 7.5-5 7.5-9.5V6z"/><path d="m8.8 12 2.2 2.2 4.4-4.4"/>',
warn:'<path d="M12 4 2.8 19.5h18.4z"/><path d="M12 10v4.5M12 17.2v.3"/>',
flag:'<path d="M5 21V4.5M5 4.5h11l-2 4 2 4H5"/>',
replay:'<path d="M3.5 12a8.5 8.5 0 1 0 2.6-6.1"/><path d="M3.5 4v4.5H8"/>',
rw:'<path d="M11 6 5 12l6 6M18 6l-6 6 6 6"/>',ff:'<path d="m13 6 6 6-6 6M6 6l6 6-6 6"/>',
later:'<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
link:'<path d="M10 14a4.5 4.5 0 0 0 6.4 0l3-3a4.5 4.5 0 0 0-6.4-6.4l-1 1"/><path d="M14 10a4.5 4.5 0 0 0-6.4 0l-3 3a4.5 4.5 0 0 0 6.4 6.4l1-1"/>',
mute:'<path d="M11 5 6.5 9H3v6h3.5L11 19z"/><path d="m22 9-6 6M16 9l6 6"/>',
eyeoff:'<path d="M3 3l18 18M10.6 5.1A9.7 9.7 0 0 1 12 5c6 0 9.5 7 9.5 7a17 17 0 0 1-3 3.8M6.4 6.4C3.9 8.1 2.5 12 2.5 12s3.5 7 9.5 7a9 9 0 0 0 4.3-1.1"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/>',
ch:'<rect x="3" y="5" width="18" height="14" rx="3"/><path d="m10 9.5 4.5 2.5-4.5 2.5z" fill="currentColor"/>',
unf:'<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0M16 11h6"/>',
lock:'<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
peak:'<path d="M3 17l5-6 4 3 5-8 4 5"/>',
ext:'<path d="M14 4h6v6M20 4l-8.5 8.5M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>'};
const I=(k,a='')=>`<svg viewBox="0 0 24 24" aria-hidden="true"${a?' '+a:''}>${P[k]||''}</svg>`;
const VER='<svg class="ver" viewBox="0 0 24 24" aria-label="Verified"><circle cx="12" cy="12" r="10" fill="currentColor" stroke="none"/><path d="m7.6 12.2 3 3 5.8-6" stroke="#000" stroke-width="2.4"/></svg>';
const TODAY=new Date(new Date().toDateString()+' 12:00');
const days=p=>Math.round((TODAY-new Date(p+'T12:00:00'))/864e5);
// an upload less than a day old: how many minutes or hours, not "today"
const agoV=v=>v&&v.at&&Date.now()-v.at<864e5?(t=>{const m=Math.max(1,Math.round((Date.now()-t)/6e4));return m<60?m+(m===1?' minute ago':' minutes ago'):Math.round(m/60)+(Math.round(m/60)===1?' hour ago':' hours ago')})(v.at):ago(v&&v.pub);
const ago=p=>{if(!p)return'';const d=days(p);return d<=0?'today':d<14?d+(d===1?' day ago':' days ago'):d<30?Math.floor(d/7)+' weeks ago':d<365?(d<60?'1 month ago':Math.floor(d/30)+' months ago'):(d<730?'1 year ago':Math.floor(d/365)+' years ago')};
const fN=n=>!n?'':n>=1e9?(n/1e9).toFixed(1).replace('.0','')+'B':n>=1e6?(n/1e6).toFixed(n>=1e7?0:1).replace('.0','')+'M':n>=1e4?Math.round(n/1e3)+'K':n>=1e3?(n/1e3).toFixed(1).replace('.0','')+'K':''+n;
const clock=s=>{s=Math.max(0,Math.floor(s));const h=Math.floor(s/3600),m=Math.floor(s%3600/60),x=s%60;return(h?h+':'+String(m).padStart(2,'0'):m)+':'+String(x).padStart(2,'0')};
const secs=d=>String(d).split(':').reduce((a,b)=>a*60+(+b),0);
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const MON=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const fmtDate=p=>{const [y,m,d]=p.split('-');return `${MON[+m-1]} ${+d}, ${y}`};
let _wide=innerWidth>=1024;addEventListener("resize",()=>{_wide=innerWidth>=1024},true);const wide=()=>_wide;   // read once per resize: innerWidth forces a layout when the page has changed
const agoS=s=>{const m=String(s).match(/(\d+)\s*(second|minute|hour|day|week|month|year)/);return m?+m[1]*{second:1,minute:60,hour:3600,day:86400,week:604800,month:2592000,year:31536000}[m[2]]:0};

/* ---------- data ---------- */
const G=GN[W.g],SUB=(G.subs||{})[W.s]||'',CH=W.chapters,D=W.dur;
const chEnd=i=>(CH[i+1]||[D])[0];
const chAt=t=>{let i=0;for(let k=0;k<CH.length;k++)if(CH[k][0]<=t+.01)i=k;return i};
const FR=[`https://i.ytimg.com/vi/${W.id}/maxresdefault.jpg`];const FRB=`https://i.ytimg.com/vi/${W.id}/hqdefault.jpg`;
const frameFor=t=>FR[0];
const TG=[];{let cur=null;for(const [a,,x] of CUES){if(!cur)cur={t:a,x:x};else cur.x+=' '+x;if(/[.!?]["”’)]?$/.test(x)||cur.x.length>120){TG.push(cur);cur=null}}if(cur)TG.push(cur)}
const tgAt=t=>{let lo=0,hi=TG.length-1,r=0;while(lo<=hi){const m=(lo+hi)>>1;if(TG[m].t<=t+.05){r=m;lo=m+1}else hi=m-1}return r};
const cueAt=t=>{let lo=0,hi=CUES.length-1,r=-1;while(lo<=hi){const m=(lo+hi)>>1;if(CUES[m][0]<=t){r=m;lo=m+1}else hi=m-1}return r>=0&&t<CUES[r][1]+.5?r:-1};
const CHIPS=GT_CHIPS;
const LV={all:['bell','Every upload','Notify me and put it on Home'],home:['home','Home only','On Home, no notifications'],feed:['list','Following only','Only on the Following page']};
const SPEEDS=[.25,.5,.75,1,1.25,1.5,1.75,2,2.5,3];
const ACTS=[['data-save','save','Save'],['data-panel="read"','book','Read'],['data-share','share','Share']];
// in the ⋮ sheet (the row holds only the everyday ones, as on YouTube)
const PDL=!!(window.GTNative&&GTNative.dlStart);
const ACTX=[['data-panel="notes"','note','Notes'],['data-listen','head','Listen'],['data-panel="learn"','learn','Learn'],['data-dl','dl','Download']];
const PN={desc:'Description',chapters:'Chapters',transcript:'Transcript',notes:'Notes',learn:'Learn',read:'Read',comments:'Comments',together:'Watch together'};
const GROUP=['chapters','transcript','notes','learn','read'];
const ST={t:0,playing:false,started:false,rate:1,hold:false,cc:false,ccSize:1,ccBg:'box',muted:false,vol:1,listen:false,loop:false,autoplay:true,glow:true,autoPip:true,quality:'auto',sleep:0,sleepAt:0,sleepEnd:false,sleepCh:-1,locked:false,bedtime:false,ab:null,level:false,silence:false,voice:false,liked:0,saved:new Set(),follow:'home',panel:'',fs:false,mini:false,chip:'For you',cmSort:'top',cmOpen:false,descOpen:false,trQ:'',noteAt:null,
  notes:[],
  room:'',hid:new Set(),hidCh:new Set(),ended:false,shareAt:false,dlq:'1080',clikes:new Set()};

/* ---------- the library on this device (shared with every genretube page) ---------- */
// Settings: a quality for Wi-Fi and one for mobile data, read when each video opens (never changed mid-video)
function onMobile(){try{if(window.GTNative&&GTNative.unmetered)return !GTNative.unmetered();}catch(e){}const c=navigator.connection;return !!(c&&c.type==='cellular');}
// Settings > Double-tap to skip: 5, 10, 15 or 30 seconds (10 before there was a choice)
const DTAP=[5,10,15,30].includes(+SH.set.dtap)?+SH.set.dtap:10;
(function stLoad(){
  const fol=SH.fol.includes(W.cid);ST.follow=fol?(SH.lvl[W.cid]||'home'):'';
  ST.liked=SH.likes[W.id]||0;
  if(SH.later.includes(W.id))ST.saved.add('later');if(SH.fav.includes(W.id))ST.saved.add('fav');SH.pls.forEach(p=>{if((p.v||[]).includes(W.id))ST.saved.add('p:'+p.id)});
  ST.notes=SH.notes.filter(n=>n.vid===W.id).map(n=>({id:n.id,t:+n.t||0,x:n.n||n.q,q:n.n?n.q:undefined,kind:n.kind,src:n.src,hid:n.hid,said:n.said}));
  const s=SH.set;ST.autoplay=s.auto!==0;ST.qk=onMobile()?'qm':'q';const qv=ST.qk==='qm'&&s.qm!=null?s.qm:s.q;ST.quality=qv&&qv!=='auto'?String(qv):'auto';if(window.GTLang)GTLang.caps(s);ST.cc=!!s.cc&&s.cc!=='off'&&!!W.cap;
  // Settings › Captions › On, translated to …: this video's own captions in that language, or a translation
  if(ST.cc&&s.cc==='tr'&&window.GTLang){const k=GTLang.cap(W.caps);if(k==='')ST.cc=false;else if(k!==null&&k!==W.cap)W.capWant=k;}
  const sp=SH.wset.sp&&SH.wset.sp[W.cid];ST.rate=sp||+s.sp||1;
  ['vol','muted','level','silence','voice','glow','autoPip','ccSize','ccBg'].forEach(k=>{if(SH.wset[k]!==undefined)ST[k]=SH.wset[k]});
  if(s.glow!==undefined)ST.glow=!!s.glow;document.body.classList.toggle('noglow',!ST.glow);   // Settings › Playback has the same switch
})();
const SKIPC=new Set(['sponsor','selfpromo','interaction','intro','outro'].filter(k=>SH.set['sb_'+k]));
const SBN={sponsor:'sponsor',selfpromo:'self-promotion',interaction:'a reminder to subscribe',intro:'the intro',outro:'the end cards'};
function notesSave(){SH.notes=SH.notes.filter(n=>n.vid!==W.id).concat(ST.notes.map((n,i)=>({id:n.id||('n'+W.id+Date.now().toString(36)+i),vid:W.id,t:Math.floor(n.t||0),q:n.q||n.x,n:n.q?(n.x||''):'',kind:n.kind,src:n.src,hid:n.hid,said:n.said})));}
function syncAll(){
  const i=SH.fol.indexOf(W.cid);if(ST.follow){if(i<0)SH.fol.push(W.cid);SH.lvl[W.cid]=ST.follow;}else if(i>=0)SH.fol.splice(i,1);
  if(ST.liked)SH.likes[W.id]=ST.liked;else delete SH.likes[W.id];
  notesSave();SH.set.auto=ST.autoplay?1:0;SH.set.glow=ST.glow?1:0;
  ['vol','muted','level','silence','voice','glow','autoPip','ccSize','ccBg'].forEach(k=>SH.wset[k]=ST[k]);
  shSave();
}
let everPlayed=false;
function saveProg(){
  if(!E||SH.hpause)return;
  if(!everPlayed&&!ST.ended)return;
  const t=E.t||ST.t;if(t<3&&!ST.ended)return;
  const p=ST.ended?1:Math.min(1,t/(D||1)),i=SH.hist.findIndex(h=>h.id===W.id);if(i>=0)SH.hist.splice(i,1);
  SH.hist.unshift({id:W.id,at:Date.now(),p:+p.toFixed(3),t:Math.floor(t)});if(SH.hist.length>3000)SH.hist.length=3000;
  if(!(window.__pdIds||(window.__pdIds=new Set(PD.v.map(r=>r[0])))).has(W.id)&&W.t){
    SH.vx[W.id]={id:W.id,t:W.t,cid:W.cid,ch:W.ch,dur:D||W.dur,views:W.views,pub:W.pub,g:W.g,s:W.s,tags:(W.tags||[]).slice(0,12)};
    const ks=Object.keys(SH.vx);if(ks.length>300)delete SH.vx[ks[0]];
  }
  syncAll();
}
let syncT=0;document.addEventListener('click',()=>{clearTimeout(syncT);syncT=setTimeout(syncAll,500);});
addEventListener('pagehide',()=>{saveProg();syncAll();try{if(window.__gtNav)sessionStorage.setItem('gt.fs',ST.fs?'1':'0');}catch(e){}});
/* recap and questions picked from the transcript (same code as the app's Learn) */
const LSTOP = new Set('about above after again against also although always among another anything around because been before being below between both but came come could does doing done down during each either else even ever every first from further going gonna gotta have having here hers herself himself however into itself just know like look made make many maybe more most much must myself need never next once only other ours ourselves over own really right same said says seen should since some something still such sure take than that thats their theirs them themselves then there these they thing things think this those though through thus together too under until upon very want wanna well were what whatever when where whether which while will with within without would yeah your yours yourself okay actually basically going kind sort lot lots pretty quite little bit back even way also one two three get got let lets see saw say yes'.split(' '));
function learnMake(cues) {
  if (!cues || cues.length < 20) return null;
  const units = []; let cur = { t: cues[0][0], x: [] };
  cues.forEach(c => { cur.x.push(c[2]); const n = cur.x.join(' ').split(/\s+/).length; if (n >= 28 || /[.!?]["”]?$/.test(c[2]) && n >= 12) { units.push({ t: cur.t, x: cur.x.join(' ').replace(/\s+/g, ' ').trim() }); cur = { t: c[1], x: [] }; } });
  if (cur.x.length) units.push({ t: cur.t, x: cur.x.join(' ').trim() });
  const words = s => (s.toLowerCase().match(/[a-z][a-z'-]{3,}/g) || []).filter(w => !LSTOP.has(w));
  const tf = new Map(); units.forEach(u => words(u.x).forEach(w => tf.set(w, (tf.get(w) || 0) + 1)));
  const top = [...tf.entries()].sort((a, b) => b[1] - a[1]);
  const score = u => { const ws = [...new Set(words(u.x))]; return ws.reduce((a, w) => a + Math.log(1 + (tf.get(w) || 0)), 0) / Math.pow(Math.max(8, u.x.split(' ').length), .55); };
  const end = units[units.length - 1].t || 1, parts = 5, recap = [];
  for (let k = 0; k < parts; k++) {
    const seg = units.filter(u => u.t >= end * k / parts && u.t < end * (k + 1) / parts && u.x.split(' ').length >= 10);
    if (!seg.length) continue;
    const best = seg.reduce((a, b) => (score(b) > score(a) ? b : a));
    recap.push({ t: best.t, x: best.x.charAt(0).toUpperCase() + best.x.slice(1).replace(/[,;:\s]*$/, '') + (/[.!?]$/.test(best.x) ? '' : '.') });
  }
  const qs = recap.filter((_, i) => i % 2 === 0).slice(0, 3).map(r => {
    const ws = [...new Set(words(r.x))].filter(w => (tf.get(w) || 0) >= 2 && w.length >= 5);
    const num = r.x.match(/\b\d[\d,.]*\b/);
    const ans = num ? num[0] : ws.sort((a, b) => (tf.get(b) || 0) - (tf.get(a) || 0))[0];
    if (!ans) return null;
    const rx = new RegExp(`\\b${ans.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i');
    return { t: r.t, q: r.x.replace(rx, '_____'), a: (r.x.match(rx) || [ans])[0] };
  }).filter(Boolean);
  const terms = top.slice(0, 12).map(x => x[0]).filter(w => w.length >= 5).slice(0, 4);
  return { recap, qs, terms };
}
let LM;

/* ---------- markup ---------- */
function seg(i){
  const a=CH[i][0],b=chEnd(i),L=b-a;
  return `<span class="seg" style="flex:${L} 1 0"><i class="pl"></i>${sbHTML(i)}</span>`;
}
// the parts that skip themselves, on the progress bar (Settings › Skip segments › Show skipped parts)
function sbHTML(i){
  if(SH.set.sbbar===0)return '';
  const a=CH[i][0],b=chEnd(i),L=b-a;
  return SBSEG.filter(s=>SKIPC.has(s.c)&&s.b>a&&s.a<b).map(s=>`<b class="sbm" style="left:${(Math.max(s.a,a)-a)/L*100}%;width:${(Math.min(s.b,b)-Math.max(s.a,a))/L*100}%"></b>`).join('');
}
// segments that came after the bar was drawn
function sbMarks(){$$('#trk .seg').forEach((el,i)=>{el.querySelectorAll('.sbm').forEach(x=>x.remove());if(CH[i])el.insertAdjacentHTML('beforeend',sbHTML(i));});}
function heatPath(){const h=W.heat,n=h.length;if(!n)return '';return `M0,40 L0,${(40-h[0]*38).toFixed(1)} `+h.map((v,i)=>`L${((i+.5)/n*1000).toFixed(1)},${(40-v*38).toFixed(1)}`).join(' ')+` L1000,${(40-h[n-1]*38).toFixed(1)} L1000,40 Z`;}
function playerHTML(){
  return `<div class="pw" id="pw"><div class="amb" id="amb" style="background-image:url('${FR[0]}')"></div>
  <div class="player idle show" id="pl" tabindex="0" role="region" aria-label="Video player">
    <img class="fr" id="fr" src="${FR[0]}" alt="" style="background:#000 url('${FRB}') center/cover no-repeat" onload="this.style.background=''" onerror="this.onerror=null;this.src=FRB"><div class="vbox" id="vbox"></div>
    <div class="gtdim" id="gtdim"></div>
    <div class="lsn" id="lsn" hidden></div>
    <div class="ccb" id="ccb" hidden><span id="cct"></span></div>
    <div class="rip l" id="ripl"><span>${I('rw')}${DTAP} seconds</span></div><div class="rip r" id="ripr"><span>${I('ff')}${DTAP} seconds</span></div>
    <div class="x2" id="x2" hidden>2× ${I('ff')}</div>
    <div class="gthud" id="gthud" hidden></div>
    <div class="gtlock" id="gtlock" hidden><button class="btn w sm" data-unlock>${I('lock')}Tap to unlock</button></div>
    <div class="ov" id="ov">
      <div class="ptop">
        <button class="pb ph" data-k="mini" aria-label="Mini player">${I('chevD')}</button>
        <p class="ptt">${esc(W.t)}</p><span class="sp"></span>
        ${W.heat&&W.heat.length?`<button class="pill" data-k="peak" title="Jump to most replayed">${I('peak')}<span>Peak</span></button>`:''}
        <button class="pill" data-panel="chapters" aria-pressed="false"${W.hasCh?'':' hidden'}>${I('chap')}<span>Chapters</span></button>
        <button class="pill" data-panel="read" aria-pressed="false">${I('book')}<span>Read</span></button>
        <button class="pb ph" data-k="lock" aria-label="Lock screen">${I('lock')}</button>
        <button class="pb ph" data-k="cc" aria-label="Captions" aria-pressed="false">${I('cc')}</button>
        <button class="pb ph" data-k="set" aria-label="Settings">${I('gear')}</button>
      </div>
      <div class="pmid"><button class="pb sm" data-k="prev" aria-label="Previous video"${VSTACK.length<2?' disabled':''}>${I('prev')}</button><button class="pb big" data-k="play" aria-label="Play (k)">${I('play')}</button><button class="pb sm" data-k="next" aria-label="Next video">${I('next')}</button></div>
      <div class="crow">
        <button class="pb dk" data-k="play" aria-label="Play (k)" title="Play (k)">${I('play')}</button>
        <button class="pb dk" data-k="next" aria-label="Next (shift+n)" title="Next (shift+n)">${I('next')}</button>
        <span class="vol dk"><button class="pb" data-k="mute" aria-label="Mute (m)" title="Mute (m)">${I('vol')}</button><input type="range" id="vol" min="0" max="1" step="0.02" value="1" aria-label="Volume"></span>
        <span class="tm num"><span id="tc">0:00</span><span class="td"> / ${clock(D)}</span></span>
        <button class="chp" data-panel="chapters" aria-label="Chapters" title="Chapters"${W.hasCh?'':' hidden style="display:none"'}><span id="chn">${esc(CH[0][1])}</span>${I('chevR')}</button>
        <span class="sp"></span>
        <button class="pb dk" data-k="note" aria-label="Add a note here (n)" title="Add a note here (n)">${I('note')}</button>
        <button class="pb dk" data-k="cc" aria-label="Captions (c)" title="Captions (c)" aria-pressed="false">${I('cc')}</button>
        <button class="pb dk" data-k="set" aria-label="Settings" title="Settings">${I('gear')}</button>
        <button class="pb dk" data-k="mini" aria-label="Mini player (i)" title="Mini player (i)">${I('mini')}</button>
        <button class="pb dk" data-k="theater" aria-label="Theater mode (t)" title="Theater mode (t)">${I('theater')}</button>
        <button class="pb" data-k="fs" aria-label="Full screen (f)" title="Full screen (f)">${I('full')}</button>
      </div>
    </div>
    <div class="bar" id="bar" role="slider" tabindex="0" aria-label="Seek" aria-valuemin="0" aria-valuemax="${D}" aria-valuenow="0" aria-valuetext="0:00 of ${clock(D)}">
      <svg class="heat" viewBox="0 0 1000 40" preserveAspectRatio="none" aria-hidden="true"><path d="${heatPath()}"/></svg>
      <div class="trk" id="trk">${CH.map((c,i)=>seg(i)).join('')}</div>
      <span class="knob" id="knob"></span>
      <div class="prv" id="prv"><span class="pim" id="pim"></span><b id="pvc"></b><span class="num" id="pvt"></span></div>
    </div>
    <div class="ptoast" id="ptoast" role="status"><span></span><button data-pundo hidden>Undo</button></div>
    <div class="pmenu" id="pmenu" role="menu" hidden></div>
    <div class="pend" id="pend" hidden></div>
    <div class="fsup" id="fsup" hidden></div>
  </div>
  <aside class="fsp" id="fsp" aria-label="Side panel"></aside></div>`;
}
const avImg=(src,s)=>src?`<img class="av" src="${src}" alt="" width="${s}" height="${s}" loading="lazy" referrerpolicy="no-referrer">`:`<span class="av" style="width:${s}px;height:${s}px"></span>`;
function folBtn(){return ST.follow?`<button class="btn sm fol" data-cs aria-haspopup="dialog">${I('bell')}Following${I('chevD','class="cv"')}</button>`:`<button class="btn sm w fol" data-follow>Follow</button>`;}
function lkHTML(){return `<span class="lk"><button data-like="1" aria-pressed="${ST.liked===1}" aria-label="Like, ${fN(W.likes)}">${I('like')}<span>${fN(W.likes+(ST.liked===1?1:0))}</span></button><button data-like="-1" aria-pressed="${ST.liked===-1}" aria-label="Dislike, about ${fN(W.dislikes)}">${I('dislike')}<span>${fN(W.dislikes)}</span></button></span>`;}
function actsHTML(){
  return lkHTML()+ACTS.map(([a,ic,l],i)=>(a==='data-share'?`<button class="btn ic" ${a} data-fit="${i+1}" aria-label="Share">${I(ic)}`:`<button class="btn" ${a} data-fit="${i+1}"${a==='data-listen'?` aria-pressed="${ST.listen}"`:''}>${I(ic)}${l}`)+`${l==='Notes'?`<span class="cnt" id="ncnt">${ST.notes.length||''}</span>`:''}</button>`).join('')+`<button class="btn ic" data-more aria-label="More actions">${I('dots')}</button>`;
}
function linkify(s){return esc(s).replace(/(https?:\/\/[^\s<]+)/g,'<a href="$1" target="_blank" rel="noopener">$1</a>').replace(/(^|\s)(\d{1,2}:\d{2}(?::\d{2})?)(?=\s|$)/gm,(m,a,b)=>`${a}<button class="tsl" data-seek="${secs(b)}">${b}</button>`);}
function whyBox(){if(W.verdict!=='passed')return '';const L=[W.why,...W.passed].filter(Boolean);return `<div class="why"><button class="whyr" data-slopck>${I('shield')}<span>Passed the slop check</span><small>Why</small>${I('chevR')}</button><h4>${I('shield')}Passed the slop check</h4><ul>${L.map(x=>`<li>${esc(x)}</li>`).join('')}</ul></div>`;}
function trCta(){return `<div class="trc"><div><b>Transcript</b><p>Follow along with what’s said, or search it.</p></div><button class="btn" data-panel="transcript">${I('trn')}Show transcript</button></div>`;}
function creatorCard(){return `<div class="ccd">${avImg(W.av,48)}<div class="t"><b>${esc(W.ch)}${W.verified?VER:''}</b><span>${fN(W.subs)} subscribers</span></div><button class="btn" data-chan>Videos</button><button class="btn" data-chan>About</button><button class="btn vch" data-chan>View channel</button></div>`;}
function gpath(){if(W.gsure===false)return '';return `<a href="#" class="gp" data-genre><span class="gd" style="background:${G.color}"></span>${G.name}${SUB?' › '+esc(SUB):''}</a>`;}
// YouTube's own AI-written summary, labelled as such; the setting (or Hide) turns it off everywhere
function aisumHTML(){return W.aisum&&SH.set.aisum!==0?`<div class="aisum"><p class="ash"><b>Summary</b><span>Written by YouTube’s AI, can be wrong</span><button data-aisumoff>Hide</button></p><p>${esc(W.aisum)}</p></div>`:'';}
function dboxHTML(){
  const o=ST.descOpen;
  return `<p class="dm"><span>${o?`${W.views.toLocaleString('en')} views${W.pub?' · '+fmtDate(W.pub):''}`:`${fN(W.views)} views${W.pub?' · '+agoV(W):''}`}</span>${gpath()}${W.verdict==='passed'?`<button class="ok" data-slopck>${I('shield')}Passed the slop check${I('chevR')}</button>`:W.verdict==='unchecked'?`<button class="ok un" data-slopck>Not checked for slop yet · check now${I('chevR')}</button>`:W.verdict==='thin'||W.verdict==='short'?`<button class="ok un" data-slopck>${W.verdict==='thin'?'Not enough to judge its channel yet':'Its channel posts mostly short videos'}${I('chevR')}</button>`:`<button class="ok bad" data-slopck>Its channel is likely slop${I('chevR')}</button>`}</p>
  ${window.gtFlagHTML?gtFlagHTML(W.cid):''}${o?aisumHTML():''}<div class="dt">${linkify(W.desc)}</div>
  ${o?`${whyBox()}${trCta()}${creatorCard()}`:''}
  <button class="dmore" data-dmore>${o?'Show less':'…more'}</button>`;
}
/* replies under a comment: loaded when asked, a page at a time, from YouTube's own replies page */
const RPL={};   // comment index -> {open, list, next, busy, err}
function rplOne(c){return `<div class="cm rp">${avImg(c.av,24)}<div class="cmb"><p class="cmh"><a href="#" class="cu${c.creator?' cr':''}" data-chan="${esc(c.cid||'')}">${esc(c.u)}${c.verified?VER:''}</a><span>${esc(c.ago||'')}</span></p><p class="cmx" data-cmx>${linkify(c.x||'')}</p><div class="cma"><span class="cbt" aria-label="Likes">${I('like')}<span>${esc(c.likesText||(c.likes?String(c.likes):''))}</span></span>${c.hearted?`<span class="hrt">${I('heart')}</span>`:''}</div></div></div>`;}
function rplList(i){const r=RPL[i];if(!r||!r.open)return'';
  return r.list.filter(c=>!SH.mut.includes(c.cid)).map(rplOne).join('')+(r.busy?`<p class="rpw">Loading replies…</p>`:r.err?`<button class="rpl" data-rpl="${i}" data-rmore>Couldn’t load. Try again</button>`:r.next?`<button class="rpl" data-rpl="${i}" data-rmore>${I('down')}Show more replies</button>`:'');}
function rplPaint(i){$$('#rps'+i).forEach(b=>{b.innerHTML=rplList(i);});$$(`[data-rpl="${i}"]:not([data-rmore])`).forEach(b=>{const o=!!(RPL[i]&&RPL[i].open);b.setAttribute('aria-expanded',o);b.classList.toggle('on',o);});}
async function rplLoad(i,more){const c=CM.list[i];if(!c||!c.rtok)return;let r=RPL[i];
  if(!r)r=RPL[i]={open:false,list:[],next:c.rtok,busy:false,err:false};
  if(!more&&(r.list.length||r.open)){r.open=!r.open;rplPaint(i);return;}
  if(r.busy||!r.next)return;r.open=true;r.busy=true;r.err=false;rplPaint(i);
  try{const x=await fetch('/api/comments/'+VID0+'?c='+encodeURIComponent(r.next)).then(q=>{if(!q.ok)throw new Error(q.status);return q.json();});
    r.list=r.list.concat(x.list||[]);r.next=x.next||null;if(!(x.list||[]).length&&!r.list.length)r.err=true;}
  catch(e){r.err=true;}
  r.busy=false;rplPaint(i);}
function cmSortChips(){return `<div class="cms"><button class="chip" data-cmsort="top" aria-pressed="${ST.cmSort==='top'}">Top</button><button class="chip" data-cmsort="new" aria-pressed="${ST.cmSort==='new'}">Newest</button></div>`;}
// more comments, a page at a time, from YouTube's own continuation; "Newest" asks YouTube for its newest-first order
// (it only re-sorted the first 20 by their "x days ago" text before), and Top comes back from what was loaded
const CMX={busy:false,err:false,top:null};
async function cmMore(){if(CMX.busy||!CM.next)return;CMX.busy=true;CMX.err=false;cmRepaint();
  try{const x=await fetch('/api/comments/'+VID0+'?c='+encodeURIComponent(CM.next)).then(q=>{if(!q.ok)throw 0;return q.json();});CM.list=CM.list.concat(gtCmMap(x.list));CM.next=x.next||null;}catch(e){CMX.err=true;}
  CMX.busy=false;cmRepaint();}
async function cmSort(k){if(ST.cmSort===k)return;const tok=(CM.sorts||[]).find(s=>k==='new'?/new/i.test(s.name):/top/i.test(s.name));ST.cmSort=k;CMX.err=false;
  if(k==='top'&&CMX.top){CM.list=CMX.top.list;CM.next=CMX.top.next;CMX.top=null;cmRepaint();return;}
  if(k==='new'&&tok&&tok.token){if(!CMX.top)CMX.top={list:CM.list,next:CM.next};CMX.busy=true;cmRepaint();
    try{const x=await fetch('/api/comments/'+VID0+'?c='+encodeURIComponent(tok.token)).then(q=>{if(!q.ok)throw 0;return q.json();});CM.list=gtCmMap(x.list);CM.next=x.next||null;}catch(e){CMX.err=true;}
    CMX.busy=false;}
  cmRepaint();}
// repaint only the list (the panel keeps its scroll position), and the Top / Newest chips
function cmRepaint(){$$('[data-cmsort]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.cmsort===ST.cmSort)));
  const l=$('#cmL');if(l){l.outerHTML=cmList();return;}
  if(ST.panel==='comments')mountPanel('comments');else{const w=$('#cmw');if(w)w.innerHTML=cmBlock();}}
function cmList(){
  const L=CM.list.map((c,i)=>Object.assign({i},c));if(ST.cmSort==='new'&&!(CM.sorts||[]).some(s=>/new/i.test(s.name)))L.sort((a,b)=>agoS(a.ago)-agoS(b.ago));
  return '<div id="cmL">'+L.map(c=>`<div class="cm">${avImg(c.av,32)}<div class="cmb">${c.pinned?`<p class="pin">${I('pin')}Pinned by ${esc(W.handle)}</p>`:''}<p class="cmh"><a href="#" class="cu${c.creator?' cr':''}" data-chan="${esc(c.cid||'')}">${esc(c.u)}${c.verified?VER:''}</a><span>${esc(c.ago)}</span></p><p class="cmx" data-cmx>${linkify(c.x)}</p><div class="cma"><button class="cbt" disabled aria-pressed="false" aria-label="Like this comment">${I('like')}<span>${esc(c.likes||'')}</span></button><button class="cbt" aria-label="Dislike this comment" data-toast="Dislikes on comments stay private">${I('dislike')}</button>${c.hearted?`<span class="hrt" title="Hearted by ${esc(W.ch)}">${I('heart')}</span>`:''}</div>${c.replies?(c.rtok?`<button class="rpl" data-rpl="${c.i}" aria-expanded="${!!(RPL[c.i]&&RPL[c.i].open)}">${I('down')}${c.replies.toLocaleString('en')} ${c.replies===1?'reply':'replies'}</button><div class="rps" id="rps${c.i}">${rplList(c.i)}</div>`:`<span class="rpl rpl-n">${c.replies.toLocaleString('en')} ${c.replies===1?'reply':'replies'}</span>`):''}</div></div>`).join('')+(CMX.busy?'<p class="rpw">Loading comments…</p>':CMX.err?'<button class="rpl" data-cmmore>Couldn’t load. Try again</button>':CM.next?'<button class="rpl" data-cmmore>'+I('down')+'Show more comments</button>':'')+'</div>';
}
function cmBlock(){
  const top=CM.list&&CM.list[0];
  const prev=top?`<span class="cmp" style="display:flex;align-items:center;gap:8px;width:100%;margin-top:6px;font-size:12.5px;color:#d0d0d0;overflow:hidden"><span style="flex:1;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(String(top.x||'').replace(/\s+/g,' ').slice(0,90))}</span></span>`:'';
  return `<button class="cmt" data-panel="comments" style="${top?'flex-wrap:wrap':''}"><span class="t"><b>Comments</b><span class="n">${window.gtCmWait&&!CM.list.length?'':esc(CM.count)}</span>${window.gtCmWait&&!CM.list.length?'<small>Loading…</small>':''}</span>${I('chevR')}${prev}</button>
  <div class="cmd"><div class="cmdh"><h2>${esc(CM.count)} Comments</h2>${ST.cmOpen?cmSortChips():''}<span class="sp"></span><button class="btn" data-cmshow>${ST.cmOpen?'Hide comments':'Show comments'}</button></div>${ST.cmOpen?`<div class="cml">${cmList()}</div>`:`<p class="cmn">Hidden so they don’t pull you out of the video.</p>`}</div>`;
}
// the slop verdict as one small mark beside the creator: the row stays on one line; tap for the check, rule by rule
function cvdBtn(){const v=W.verdict,un=v==='unchecked'||v==='thin'||v==='short';return `<button class="cvd${v==='passed'?'':un?' un':' bad'}" data-slopck aria-label="${v==='passed'?'Passed the slop check':v==='unchecked'?'Not checked for slop yet':v==='thin'?'Not enough to judge its channel yet':v==='short'?'Its channel posts mostly short videos':'Its channel is likely slop'}">${I(v==='passed'?'shield':v==='unchecked'?'shield':'warn')}</button>`}
function infoHTML(){
  return `<h1 class="wt" data-desc>${esc(W.t)}</h1>
  <button class="wmeta" data-panel="desc">${fN(W.views)} views${W.pub?' · '+agoV(W):''} · <span class="gd" style="background:${G.color}"></span>${G.name}${SUB?' › '+esc(SUB):''}<b>…more</b></button>
  <div class="wbar">
    <div class="cr"><a href="#" class="cav" data-chan aria-label="${esc(W.ch)}, open the channel">${avImg(W.av,40)}</a>
      <a href="#" class="cnm" data-chan><b>${esc(W.ch)}${W.verified?VER:''}</b><span>${fN(W.subs)}<span class="dk2"> subscribers</span></span></a>${cvdBtn()}
      <span id="folw">${folBtn()}</span></div>
    <div class="acts" id="acts">${actsHTML()}</div>
  </div>
  <div class="dbox" id="dbox">${dboxHTML()}</div>
  <div id="cmw">${cmBlock()}</div>`;
}
function urow(id){
  const v=VD[id],c=CR[v.cid]||{};
  return `<div class="ur"><a class="th" href="#" data-v="${id}" aria-label="${esc(v.t)}"><img src="https://i.ytimg.com/vi/${id}/mqdefault.jpg" alt="" loading="lazy" decoding="async"><span class="d">${esc(v.dur)}</span></a><a class="ut" href="#" data-v="${id}"><h3>${esc(v.t)}</h3><span class="mt">${esc(v.ch)}${c.verified?VER:''}<br>${[v.views?fN(v.views)+' views':'',agoV(v)].filter(Boolean).join(' · ')}</span></a><button class="mo" data-vm="${id}" aria-label="More actions">${I('more')}</button></div>`;
}
// a video whose title came back blank (only invisible characters) would show as an empty row: left out
const blankT=t=>!String(t||'').replace(/[\s\u200b-\u200f\u2060\ufeff]/g,'');
const unIds=()=>(NX[ST.chip]||[]).filter(id=>VD[id]&&!blankT(VD[id].t)&&id!==W.id&&!ST.hid.has(id)&&!ST.hidCh.has(VD[id].cid)&&!(VD[id].s&&(SH.msub||[]).includes(VD[id].s)));   // msub: sub-genres muted on Home
function unList(){const ids=unIds();return ids.length?ids.map(urow).join(''):`<p class="emp">Nothing left here. Try another filter.</p>`;}
function upNextHTML(){
  return `<section class="un" id="un" aria-label="Up next"><div class="unh"><h2>Up next</h2><span class="sp"></span><span class="apl" id="apl">Autoplay</span><button class="tgb" role="switch" aria-checked="${ST.autoplay}" aria-labelledby="apl" data-autoplay><span class="tg"></span></button></div>
  <div class="chw" id="chw"><button class="sa l" data-csa="-1" aria-label="Scroll filters left">${I('chevL')}</button><div class="chips" id="unc">${CHIPS.map(([k,l])=>`<button class="chip" data-chip="${esc(k)}" aria-pressed="${ST.chip===k}">${esc(l)}</button>`).join('')}</div><button class="sa r" data-csa="1" aria-label="Scroll filters right">${I('chevR')}</button></div>
  <div class="unl" id="unl">${unList()}</div></section>`;
}

/* ---------- panels ---------- */
function panelHTML(k){
  const head=GROUP.includes(k)?`<div class="ptabs" role="tablist" aria-label="Study tools">${GROUP.filter(x=>x!=='chapters'||W.hasCh||k==='chapters').map(x=>`<button role="tab" aria-selected="${x===k}" data-panel="${x}">${PN[x]}${x==='notes'&&ST.notes.length?`<span class="n">${ST.notes.length}</span>`:''}</button>`).join('')}</div>`:`<h2>${PN[k]}</h2>${k==='comments'?`<span class="n">${esc(CM.count)}</span>`:''}`;
  return `<div class="pn" data-kind="${k}"><div class="pnh">${k==='read'?'<span class="rv-grab" aria-hidden="true"></span>':''}${head}${GROUP.includes(k)?'':'<span class="sp"></span>'}<button class="pcl" data-pclose aria-label="Close">${I('x')}</button></div>${k==='transcript'?trSearch():''}<div class="pnb" id="pnb">${panelBody(k)}</div></div>`;
}
function panelBody(k){
  if(k==='desc')return `<div class="dsc"><h3 class="dtt">${esc(W.t)}</h3><div class="stats"><div><b>${fN(W.likes)}</b><span>Likes</span></div><div><b>${W.views.toLocaleString('en')}</b><span>Views</span></div><div><b>${fmtDate(W.pub).replace(/, \d+$/,'')}</b><span>${W.pub.slice(0,4)}</span></div></div>${gpath()}${whyBox()}${aisumHTML()}<div class="dt">${linkify(W.desc)}</div>${trCta()}${creatorCard()}</div>`;
  if(k==='chapters')return CH.map((c,i)=>`<button class="chi" data-seek="${c[0]}" data-ci="${i}"><span class="cth" data-sbt="${c[0]}"><i class="cpb"><i></i></i></span><span><b>${esc(c[1])}</b><span class="ct"><span class="ts">${clock(c[0])}</span>${Math.max(1,Math.round((chEnd(i)-c[0])/60))} min</span></span></button>`).join('');
  if(k==='transcript')return trList();
  if(k==='notes')return notesBody();
  if(k==='learn')return learnBody();
  if(k==='read')return rvSkimHTML();
  if(k==='comments')return window.gtCmWait&&!CM.list.length?`<p class="emp" style="padding:24px 14px;color:var(--mute,#aaa)">Loading comments…</p>`:cmSortChips()+cmList();
  if(k==='together'){
    const start=`<div class="sft"><button class="btn" data-wtjoin>Join with a code</button><button class="btn w" data-wtstart>${I('people')}Start a room</button></div>`;
    if(WT.err)return `<div class="wtg"><p class="wtn">${esc(WT.err)}</p>${start}</div>`;
    if(ST.room){const on=WT.peer&&WT.peer.open,n=WT.conns.length;
      return `<div class="wtg wt-room"><p class="wtl">${WT.host?'Room code':'Room'}</p><p class="wcode num">${[...ST.room].map(c=>`<span>${esc(c)}</span>`).join('')}</p>${on&&n?`<div class="wt-who"><span class="wt-dots" aria-hidden="true">${Array.from({length:Math.min(n+1,6)},(_,i)=>`<i style="--c:${['#ff6b5a','#5aa9ff','#c38bff','#3fcf8e','#ffb340','#ff5fa2'][i]}">${I('person')}</i>`).join('')}</span><p class="wtn"><b>${n+1} people watching</b><span class="wt-p">.</span> <span>Play, pause and seeking stay in step for everyone.</span></p></div>`:`<p class="wt-live${on&&WT.host?' is-open':''}"><i></i>${!on?'Connecting…':WT.host?'Room open':'Joining the room…'}</p>${on&&WT.host?'<p class="wtn">On their own device, friends open genretube, choose Watch together and type this code. Play, pause and seeking stay in step for everyone.</p>':''}`}<div class="sft"><button class="btn" data-wtleave>Leave</button>${WT.host?`<button class="btn w" data-copy="${esc(location.origin+'/watch.html?v='+W.id+'&room='+ST.room)}">${I('link')}Copy invite</button>`:''}</div></div>`;}
    return `<div class="wtg"><p class="wtn">Watch this with friends on their own devices. <span>Everyone’s video stays in step.</span></p>${start}</div>`;
  }
  return '';
}
const reEsc=s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
function trSearch(){return `<div class="trs"><label class="find">${I('search')}<input id="trq" type="search" placeholder="Search the transcript" value="${esc(ST.trQ)}" autocomplete="off" aria-label="Search the transcript"></label><span class="trc2" id="trc2"></span><button class="trcp" data-trcopy aria-label="Copy the transcript">${I('copy')}<span>Copy</span></button><button class="trcp" data-trcopyt aria-label="Copy the transcript with timestamps"><span>+ times</span></button></div>`;}
// one tap copies the whole transcript as paragraphs, with the video's title and link on top; the note that follows
// offers the same with a time before each paragraph
let spSaveT=0;
function spDraw(fromSlider){const v=$('#ratev');if(v)v.textContent=ST.rate.toFixed(2)+'×';const r=$('#rate');if(r&&!fromSlider)r.value=ST.rate;document.querySelectorAll('.spc [data-ps]').forEach(b=>b.setAttribute('aria-pressed',Math.abs(+b.dataset.ps.split(':')[1]-ST.rate)<.001));}
function trText(times){const head=`${W.t}\n${W.ch} · https://youtu.be/${W.id}\n\n`;const one=x=>x.replace(/\s+/g,' ').trim();if(times)return head+TG.map(g=>`[${clock(g.t)}] ${one(g.x)}`).join('\n');const ps=[];let cur='';for(const g of TG){cur+=(cur?' ':'')+one(g.x);if(cur.length>420){ps.push(cur);cur='';}}if(cur)ps.push(cur);return head+ps.join('\n\n');}
function trCopy(times){const t=trText(times),ok=()=>say(times?'Transcript copied with timestamps':'Transcript copied'),no=()=>say('Couldn’t copy here');if(!CUES.length){say('No transcript to copy');return;}const old=()=>{const ta=document.createElement('textarea');ta.value=t;ta.style.cssText='position:fixed;opacity:0';document.body.appendChild(ta);ta.select();let r=false;try{r=document.execCommand('copy')}catch(x){}ta.remove();r?ok():no();};try{navigator.clipboard.writeText(t).then(ok,old);}catch(e){old();}}
function trList(){
  const q=ST.trQ.trim().toLowerCase();let h='';
  TG.forEach((g,i)=>{let tx=esc(g.x);if(q){if(!g.x.toLowerCase().includes(q))return;tx=tx.replace(new RegExp(reEsc(esc(q)),'gi'),m=>`<mark>${m}</mark>`);}h+=`<button class="trr" data-seek="${g.t}" data-gi="${i}"><span class="ts">${clock(g.t)}</span><span>${tx}</span></button>`;});
  return h||`<p class="emp">${q?`No line says “${esc(ST.trQ)}”.`:window.gtTrWait?'Loading the transcript…':window.gtTrErr?'The transcript didn’t load.':'This video has no transcript.'}</p>${!q&&!window.gtTrWait&&window.gtTrErr?'<div class="sft"><button class="btn" data-trretry>Try again</button></div>':''}`;
}
const trCount=()=>{const q=ST.trQ.trim().toLowerCase();if(!q)return '';const n=TG.filter(g=>g.x.toLowerCase().includes(q)).length;return n+(n===1?' line':' lines');};
function notesBody(){
  const L=ST.notes.map((n,i)=>Object.assign({i},n)).sort((a,b)=>a.t-b.t);
  return `<div class="ncmp"><p class="nat">Note at <b class="num" id="nat">${clock(ST.noteAt??ST.t)}</b></p><textarea id="ntx" rows="2" placeholder="What’s worth remembering here?" aria-label="Note"></textarea><div class="nbt"><span class="nh">${wide()?'Enter saves · Shift+Enter adds a line':''}</span><button class="btn w sm" data-nadd>Add note</button></div></div>
  ${L.length?L.map(n=>`<div class="nr${n.kind==='recap'?' rc':''}${n.kind==='wiki'&&!n.q?' wk':''}"><button class="ts num" data-seek="${n.t}">${clock(n.t)}</button><p>${n.q?`<q class="rv-nq">${esc(n.q)}</q>`:''}${esc(n.x)}${n.src?`<span class="rv-ns"><button class="rv-nsb" data-rvsrc="${esc(n.src)}" data-rvhid="${esc(n.hid||'')}">${I('book')}${esc(n.src)}</button>${n.said!=null?`<button class="rv-nsb said" data-seek="${n.said}">${I('play')}Said at ${clock(n.said)}</button>`:''}</span>`:''}</p><button class="mo" data-ndel="${n.i}" aria-label="Delete note">${I('x')}</button></div>`).join(''):`<p class="emp">No notes yet. Each note keeps its time, so a tap takes you back to the moment.</p>`}
  <button class="tl nall" data-go="index.html#notes">All my notes${I('chevR')}</button>`;
}
function learnBody(){
  LM=LM||learnMake(CUES);
  if(!LM)return `<p class="emp">This video has no transcript to learn from.</p>`;
  return `<div class="lrn"><p class="ln">Lines picked from the transcript, not written by AI.</p><h3>Recap</h3><ol class="lrl">${LM.recap.map(r=>`<li><button class="ts" data-seek="${Math.floor(r.t)}">${clock(r.t)}</button><span>${esc(r.x)}</span></li>`).join('')}</ol>
  ${LM.qs.length?`<h3>Check yourself</h3>${LM.qs.map(q=>`<div class="lq"><p>${esc(q.q).replace('_____','<span class="gap">_____</span>')}</p><details><summary>Show the answer</summary><p><b>${esc(q.a)}</b> · <button class="lnk" data-seek="${Math.floor(q.t)}">hear it at ${clock(q.t)}</button></p></details></div>`).join('')}`:''}
  <h3>Read next</h3><div class="lrw"><button class="chip" data-panel="read">${I('book')}About this video</button>${LM.terms.map(t=>`<button class="chip" data-wkq="${esc(t)}">${esc(t)}</button>`).join('')}</div>
  <button class="btn w lsv" data-lsave>${I('plus')}Save the recap to my notes</button></div>`;
}

/* ---------- settings ---------- */
const qLabel=()=>ST.quality==='auto'?'Auto'+(E&&E.q?' · '+E.q+'p':''):ST.quality==='audio'?'Audio only':ST.quality+'p';
function setHTML(pg){
  const row=(k,l,v,ic)=>`<button class="it" role="menuitem" data-pm="${k}">${ic?I(ic):''}<span class="tx">${l}</span><span class="v">${v}</span>${I('chevR','class="cv"')}</button>`;
  const rad=(k,v,l,on,sub)=>`<button class="it" role="menuitemradio" aria-checked="${on}" data-ps="${k}:${v}"><span class="tx">${l}${sub?`<small>${sub}</small>`:''}</span><span class="rd"></span></button>`;
  const sw=(k,l,on,sub)=>`<button class="it" role="menuitemcheckbox" aria-checked="${on}" data-pt="${k}"><span class="tx">${l}${sub?`<small>${sub}</small>`:''}</span><span class="tg"></span></button>`;
  const back=t=>`<button class="it ph" data-pm="">${I('chevL')}<span class="tx"><b>${t}</b></span></button>`;
  if(!pg)return `<h3 class="sph">Playback</h3><div class="sg0">${row('quality','Quality',qLabel(),'hd')}${row('speed','Speed',ST.rate===1?'Normal':ST.rate+'×','speed')}${row('cc','Captions',ST.cc?capName(W.cap):'Off','cc')}${W.audios.length>1?row('audio','Audio track',audName(),'audio'):''}${window.GT_PHONE?'':row('sound','Sound',[ST.level&&'Stable volume',ST.silence&&'Skip silences',ST.voice&&'Voice'].filter(Boolean).join(' · ')||'Normal','eq')}${row('sleep','Sleep timer',ST.sleep?(ST.sleep===-2?'End of chapter':ST.sleep<0?'End of video':ST.sleep+' min'):'Off','moon')}${row('ab','A–B repeat',ST.ab?(ST.ab.b!=null?`${clock(ST.ab.a)}–${clock(ST.ab.b)}`:`from ${clock(ST.ab.a)}`):'Off','repeat')}</div>
    <div class="sg">${sw('bedtime','Bedtime audio',ST.bedtime,'Audio only + Voice boost + dimmed screen')}${sw('lock','Lock screen',ST.locked,'Prevent accidental taps')}${sw('loop','Loop this video',ST.loop)}${sw('autoplay','Autoplay next',ST.autoplay)}${sw('glow','Ambient glow',ST.glow,'A soft light from the video around the player')}${sw('autoPip','Picture in picture when you leave',ST.autoPip,'Keeps playing in a small window')}</div>
    ${wide()?`<div class="sg">${window.GT_PHONE?'':row('keys','Keyboard shortcuts','','kb')}</div>`:''}`;
  // speed: steps of 0.05 with − and +, the slider, and the usual speeds one tap away (the menu stays open while you tune)
  if(pg==='speed')return back('Speed')+`<div class="spd"><button data-ps="spstep:-0.05" aria-label="Slower by 0.05">${I('minus')}</button><b class="num" id="ratev">${ST.rate.toFixed(2)}×</b><button data-ps="spstep:0.05" aria-label="Faster by 0.05">${I('plus')}</button></div><div class="pmsl"><input type="range" min="0.25" max="4" step="0.05" value="${ST.rate}" id="rate" aria-label="Speed"></div><div class="spc">${[.5,.75,1,1.1,1.2,1.25,1.5,1.75,2,2.5,3].map(v=>`<button class="chip" data-ps="spset:${v}" aria-pressed="${Math.abs(ST.rate-v)<.001}">${v===1?'Normal':v+'×'}</button>`).join('')}</div><p class="note">Remembered for ${esc(W.ch)}. Hold the video for 2×.</p>`;
  if(pg==='quality')return back('Quality')+rad('quality','auto','Auto','auto'===ST.quality,'Picks the best your connection allows')+W.quals.filter(h=>h>=360).map(h=>rad('quality',h,h+'p'+(h>=2160?' · 4K':h>=1440?' · QHD':h>=720?' · HD':''),String(h)===String(ST.quality))).join('')+rad('quality','audio','Audio only',ST.quality==='audio','Saves data, keeps the transcript');
  if(pg==='cc')return back('Captions')+rad('cc','off','Off',!ST.cc)+capList().map(c=>rad('cc',c.key,c.name,ST.cc&&W.cap===c.key,c.auto?'Made automatically by YouTube':'Written by the creator')).join('')+(W.caps.length?`<div class="sg">${row('cctr','Auto-translate',ST.cc&&String(W.cap).startsWith('t-')?trName(W.cap.slice(2)):'Off','')}</div>`:'')+`<div class="sg">${row('ccsize','Size',Math.round(ST.ccSize*100)+'%','')}${row('ccbg','Background',ST.ccBg==='box'?'Dark box':'None','')}</div>`;
  if(pg==='ccsize')return back('Caption size')+[.75,1,1.25,1.5,2].map(s=>rad('ccsize',s,Math.round(s*100)+'%',ST.ccSize===s)).join('');
  if(pg==='ccbg')return back('Caption background')+rad('ccbg','box','Dark box',ST.ccBg==='box')+rad('ccbg','shadow','None, outlined text',ST.ccBg==='shadow');
  if(pg==='cctr')return back('Auto-translate')+`<p class="note" style="padding:4px 14px 8px">Google Translate turns this video’s captions into the language you pick.</p>`+TRL.map(([c,n])=>rad('cc','t-'+c,n,ST.cc&&W.cap==='t-'+c)).join('');
  if(pg==='audio')return back('Audio track')+W.audios.map(a=>rad('audio',a.lang||'',a.name+(a.original?' · original':''),(E&&E.curA()&&E.curA().lang)===a.lang,a.original?'The creator’s own voice':'Dubbed')).join('');
  if(pg==='sound')return back('Sound')+sw('level','Stable volume',ST.level,'Evens out loud and quiet parts, and loud and quiet videos')+sw('silence','Skip silences',ST.silence,'Speeds through pauses in talks')+sw('voice','Voice boost',ST.voice,'Clearer speech, less rumble');
  if(pg==='sleep')return back('Sleep timer')+[[0,'Off'],[10,'10 minutes'],[20,'20 minutes'],[30,'30 minutes'],[60,'1 hour'],[-2,'End of this chapter'],[-1,'End of this video']].map(([n,l])=>rad('sleep',n,l,ST.sleep===n)).join('');
  if(pg==='ab')return back('A–B repeat')+`<button class="it" data-ps="ab:a"><span class="tx">Set A here</span><span class="v num">${clock(ST.t)}</span></button>${ST.ab?`<button class="it" data-ps="ab:b"><span class="tx">Set B here and repeat</span><span class="v num">${clock(ST.t)}</span></button><button class="it" data-ps="ab:off"><span class="tx">Turn off</span></button>`:''}<p class="note">${wide()?'Keys: [ sets A, ] sets B, \\ turns it off.':'Repeats one part, for practice or a tricky bit.'}</p>`;
  if(pg==='keys')return back('Keyboard shortcuts')+[['k or Space','Play or pause'],['j / l','Back or forward 10 seconds'],['← / →','Back or forward 5 seconds'],['0–9','Jump to 0%–90%'],['f','Full screen'],['t','Theater mode'],['i','Mini player'],['c','Captions'],['n','Add a note here'],['m','Mute'],['Shift+N','Next video']].map(([k,l])=>`<div class="it kb"><span class="tx">${l}</span><kbd>${k}</kbd></div>`).join('');
  return '';
}
let pmOpen=false;
function openSet(pg=''){
  const html=setHTML(pg);
  if(pmOpen||((wide()||ST.fs)&&!(sheetOn&&$('#sheet').dataset.kind==='set'))){const m=$('#pmenu');m.innerHTML=html;m.hidden=false;pmOpen=true;PL.classList.add('pm-on');showCtl();clearTimeout(hideT);return;}
  $('#sheet').dataset.kind='set';openSheet(html,null);
}
function closePm(){if(!pmOpen)return;$('#pmenu').hidden=true;pmOpen=false;PL.classList.remove('pm-on');armHide();}
function pset(k,v){
  if(k==='spstep'||k==='spset'){ST.rate=Math.max(.25,Math.min(4,Math.round((k==='spset'?+v:ST.rate+ +v)*100)/100));if(E)E.setRate(ST.rate);SH.wset.sp=SH.wset.sp||{};SH.wset.sp[W.cid]=ST.rate;shSave();spDraw();return;}
  if(k==='speed'){ST.rate=+v;if(E)E.setRate(ST.rate);SH.wset.sp=SH.wset.sp||{};SH.wset.sp[W.cid]=ST.rate;shSave();ptoast(+v===1?'Normal speed':v+'×');return openSet('');}
  if(k==='quality'){const was=ST.quality;ST.quality=v;if(E&&v!=='audio'){EP.quality=String(v);E.muxFallback=false;const t=E.t,w=E.want;E.load(t);if(w)E.play();SH.set[ST.qk||'q']=String(v);shSave();}if(v==='audio'){if(!ST.listen)setListen(true);}else{if(was==='audio'&&ST.listen)setListen(false);ptoast(v==='auto'?'Quality: Auto':v+'p');}return openSet('');}
  if(k==='cc'){if(v!=='off'&&v!==W.cap)trCap(v);setCC(v!=='off');SH.set.cc=v==='off'?'off':window.GTLang&&GTLang.on&&v==='t-'+GTLang.cur?'tr':'on';shSave();return openSet('cc');}
  if(k==='ccsize'){ST.ccSize=+v;$('#pl').style.setProperty('--ccs',v);SH.wset.ccSize=ST.ccSize;shSave();return openSet('cc');}
  if(k==='ccbg'){ST.ccBg=v;$('#ccb').classList.toggle('sh',v==='shadow');SH.wset.ccBg=ST.ccBg;shSave();return openSet('cc');}
  if(k==='audio'){if(E){E.alang=v;const t=E.t,w=E.want;E.load(t);if(w)E.play();}return openSet('');}
  if(k==='sleep'){ST.sleep=+v;ST.sleepEnd=+v===-1;ST.sleepCh=+v===-2?chAt(ST.t):-1;ST.sleepAt=+v>0?performance.now()+v*60000:0;ptoast(+v>0?`Pausing in ${v} minutes`:+v===-2?'Stops at the end of this chapter':+v<0?'Stops at the end of this video':'Sleep timer off');return openSet('');}
  if(k==='ab'){if(v==='a'){ST.ab={a:ST.t,b:null};ptoast('A set at '+clock(ST.t));}else if(v==='b'&&ST.ab){if(ST.t>ST.ab.a+1){ST.ab.b=ST.t;ptoast(`Repeating ${clock(ST.ab.a)}–${clock(ST.ab.b)}`);}else ptoast('B must come after A');}else{ST.ab=null;ptoast('A–B repeat off');}return openSet('ab');}
}
function setLock(on){
  ST.locked=!!on;
  PL.classList.toggle('locked',ST.locked);
  const lk=$('#gtlock');if(lk)lk.hidden=!ST.locked;
  if(ST.locked){closePm();PL.classList.remove('show');ptoast('Screen locked');}
  else{showCtl();ptoast('Screen unlocked');}
}
function ptog(k){
  if(k==='autoplay'){ST.autoplay=!ST.autoplay;syncAuto();}
  else if(k==='glow'){ST.glow=!ST.glow;document.body.classList.toggle('noglow',!ST.glow);}
  else if(k==='lock'){setLock(!ST.locked);return;}
  else if(k==='bedtime'){
    ST.bedtime=!ST.bedtime;
    ST.voice=ST.bedtime;ST.silence=ST.bedtime;EP.voice=ST.voice;EP.silence=ST.silence;
    EP.audioOnly=ST.bedtime;ST.quality=ST.bedtime?'audio':'auto';EP.quality=ST.quality;
    if(E&&E.setAudioOnly)E.setAudioOnly(ST.bedtime);
    const dim=$('#gtdim');if(dim)dim.style.opacity=ST.bedtime?'0.55':'0';
    ptoast(ST.bedtime?'Bedtime audio on':'Bedtime audio off');
  }
  else{ST[k]=!ST[k];if(['level','silence','voice'].includes(k)){EP[k]=ST[k];if(E&&!E.fx())ptoast('This sound effect needs the sound to pass through this computer');}}
  openSet(['level','silence','voice'].includes(k)?'sound':'');
}
function syncAuto(){$$('[data-autoplay]').forEach(b=>b.setAttribute('aria-checked',ST.autoplay));}

/* ---------- sheets (bottom sheet on a phone, popover on a laptop) ---------- */
let sheetOn=false,skipPop=0,atWatch=false,panelHist=false;
function back(){skipPop++;history.back();}
function openSheet(html,anchor,mode){
  const sh=$('#sheet'),wd=wide();
  const was=sheetOn&&sh.classList.contains('on');
  sh.innerHTML=`<div class="hdl"></div>${html}`;
  sh.className='sheet'+(was?' on':'');sh.style.cssText='';
  if(wd&&anchor&&mode!=='dlg'){
    sh.classList.add('pop');
    const r=anchor.getBoundingClientRect(),h=Math.min(sh.scrollHeight,innerHeight*.8,560),w=320;
    const lim=anchor.closest('.info')?anchor.closest('.info').getBoundingClientRect().right:innerWidth-12;let left=r.left+w<=lim?r.left:r.right-w;left=Math.max(12,Math.min(left,innerWidth-w-12));
    let top=r.bottom+6;if(top+h>innerHeight-12){const up=r.top-h-6;top=up>=12?up:Math.max(12,innerHeight-h-12);}
    sh.style.left=left+'px';sh.style.top=top+'px';
    sh.style.transformOrigin=(top<r.top?'bottom ':'top ')+(left+300>r.right?'right':'left');
    $('#scrim').className='scrim clear'+(was?' on':'');
  }else{if(wd){sh.classList.add('pop');sh.style.left='50%';sh.style.top='50%';sh.style.transform='translate(-50%,-50%)';}$('#scrim').className='scrim'+(was?' on':'');}
  $$('.mo.open').forEach(b=>b.classList.remove('open'));
  if(anchor&&anchor.classList.contains('mo'))anchor.classList.add('open');
  if(!was){void sh.offsetHeight;sh.classList.add('on');$('#scrim').classList.add('on');}
  if(!sheetOn)history.pushState({sheet:1},'');
  sheetOn=true;
}
function closeSheet(fromPop){
  if(!sheetOn)return;sheetOn=false;
  const sh=$('#sheet');sh.classList.remove('on');$('#scrim').classList.remove('on');sh.dataset.kind='';
  $$('.mo.open').forEach(b=>b.classList.remove('open'));
  if(!fromPop)back();
}
function creatorSheet(a){
  $('#sheet').dataset.kind='cr';
  openSheet(`<div class="shd">${avImg(W.av,48)}<div class="t"><h3>${esc(W.ch)}${W.verified?VER:''}</h3><p>${fN(W.subs)} subscribers · ${G.name}</p></div></div>
  <div class="sg"><button class="it" data-chan>${I('ch')}<span class="tx">View channel</span></button></div>
  <div class="sg"><div class="lab">When it uploads</div>${Object.entries(LV).map(([k,[ic,n,s]])=>`<button class="it" role="radio" aria-checked="${ST.follow===k}" data-lvl="${k}">${I(ic)}<span class="tx">${n}<small>${s}</small></span><span class="rd"></span></button>`).join('')}</div>
  <div class="sg"><button class="it" data-cmute>${I('mute')}<span class="tx">Mute for 30 days<small>Hide it everywhere, keep following</small></span></button><button class="it danger" data-unf>${I('unf')}<span class="tx">Unfollow</span></button></div>`,a);
}
function saveSheet(a){
  $('#sheet').dataset.kind='save';
  const L=[['later','later','Watch later'],['fav','heart','Liked videos'],...SH.pls.map(p=>['p:'+p.id,'list',p.n])];
  openSheet(`<div class="shd"><div class="t"><h3>Save to…</h3></div></div><div class="sg">${L.map(([k,ic,l])=>`<button class="it" role="checkbox" aria-checked="${ST.saved.has(k)}" data-sv="${esc(k)}">${I(ic)}<span class="tx">${esc(l)}</span><span class="cb">${I('check')}</span></button>`).join('')}</div>
  <div class="sg"><button class="it" data-newpl>${I('plus')}<span class="tx">New playlist</span></button></div>`,a);
}
// after a dislike: what was it? Only "The creator" pushes the creator down; by default just this video goes
function disSheet(){
  $('#sheet').dataset.kind='dis';
  const tn=(()=>{try{const g=(window.PD&&PD.genres||[]).find(x=>x.id===W.g),x=g&&(g.subs||[]).find(y=>y.id===W.s);return x?x.n:'';}catch(e){return'';}})();
  const R=[['video','eyeoff','Just this video','Nothing else changes'],['creator','person','The creator',`Show less from ${W.ch}`],['topic','list','This topic',tn?`Fewer videos about ${tn}`:'Fewer videos like this'],['bait','flag','Misleading title or thumbnail',''],['seen','replay','Already seen it','']];
  openSheet(`<div class="shd"><div class="t"><h3>What didn’t you like?</h3></div></div><div class="sg">${R.map(([k,ic,l,sub])=>`<button class="it" data-disr="${k}">${I(ic)}<span class="tx">${esc(l)}${sub?`<small>${esc(sub)}</small>`:''}</span></button>`).join('')}</div>`,$('[data-like="-1"]'));
}
function svList(k){return k==='later'?SH.later:k==='fav'?SH.fav:((SH.pls.find(p=>'p:'+p.id===k)||{}).v||null);}
function svName(k){return k==='later'?'Watch later':k==='fav'?'Liked videos':((SH.pls.find(p=>'p:'+p.id===k)||{}).n||'the playlist');}
function shareSheet(a){
  $('#sheet').dataset.kind='share';
  const url=`https://youtu.be/${W.id}${ST.shareAt?'?t='+Math.floor(ST.t):''}`;
  openSheet(`<div class="shd"><div class="t"><h3>Share</h3><p>${url}</p></div></div>
  <div class="sg"><button class="it" role="switch" aria-checked="${ST.shareAt}" data-shat><span class="tx">Start at ${clock(ST.t)}</span><span class="tg"></span></button></div>
  <div class="sft"><button class="btn" data-sysshare>Share to…</button><button class="btn w" data-copy="${url}">Copy link</button></div>`,a);
}
function dlSheet(a){
  $('#sheet').dataset.kind='dl';
  const L=[...(PDL?[['2160','4K','Sharpest, where the video has it. About 7 GB an hour'],['1440','1440p','About 3.5 GB an hour']]:[]),['1080','1080p','Best for a TV or laptop'],['720','720p','Good on a phone, half the space'],['480','480p','Smallest video'],['audio','Audio only','For listening, with the transcript']];
  openSheet(`<div class="shd"><div class="t"><h3>Download</h3><p>${PDL?'Saved in genretube on this phone, with captions and chapters. Plays with no connection.':'Saved on the computer that runs genretube, with captions and chapters.'}</p></div></div><div class="sg">${L.map(([k,l,s])=>`<button class="it" role="radio" aria-checked="${ST.dlq===k}" data-dlq="${k}"><span class="tx">${l}<small>${s}</small></span><span class="rd"></span></button>`).join('')}</div>
  <div class="sft"><button class="btn" data-close>Cancel</button><button class="btn w" data-dlgo>Download</button></div>`,a);
}
function moreSheet(a){
  $('#sheet').dataset.kind='more';
  const hid=ACTS.filter((x,i)=>{const b=$(`#acts [data-fit="${i+1}"]`);return b&&b.hidden;});
  const one=([at,ic,l])=>`<button class="it" ${at}>${I(ic)}<span class="tx">${at==='data-listen'&&ST.listen?'Stop listening':l}${l==='Notes'&&ST.notes.length?`<small>${ST.notes.length} in this video</small>`:''}${at==='data-listen'&&!ST.listen?'<small>Sound only, saves data and battery</small>':''}</span></button>`;
  const x=k=>one(ACTX.find(r=>r[0].includes(k))||['','','']);
  // four groups: play it another way; study it; share from this moment; less of this (the Watch board, 24 Dec)
  openSheet(`<div class="sg0">${hid.map(one).join('')}${x('listen')}${x('data-dl')}<button class="it" data-panel="together">${I('people')}<span class="tx">Watch together</span></button></div>
  <div class="sg">${x('notes')}<button class="it" data-gbm><svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4h10v16l-5-3.5L7 20z"/></svg><span class="tx">Bookmark ${clock(ST.t)}</span></button>${x('learn')}<button class="it" data-panel="transcript">${I('trn')}<span class="tx">Open transcript</span></button><button class="it" data-panel="chapters">${I('chap')}<span class="tx">All chapters</span></button></div>
  ${window.GTNative&&GTNative.share&&ST.t>5?`<div class="sg"><button class="it" data-sharet>${I('share')}<span class="tx">Share from ${clock(ST.t)}</span></button></div>`:''}
  <div class="sg"><button class="it" data-slopch>${I('flag')}<span class="tx">Block this channel<small>Slop or not for you: hidden everywhere, also in search, Up next and comments</small></span></button></div>`,a);
}
function vmSheet(id,a){
  $('#sheet').dataset.kind='vm';
  const v=VD[id];
  openSheet(`<div class="shd"><span class="th"><img src="https://i.ytimg.com/vi/${id}/mqdefault.jpg" alt=""><span class="d">${esc(v.dur)}</span></span><div class="t"><h3>${esc(v.t)}</h3><p>${esc(v.ch)}</p></div></div>
  <div class="sg"><button class="it" data-pnext="${id}">${I('next')}<span class="tx">Play next</span></button></div><div class="sg"><button class="it" data-vlater="${id}">${I('later')}<span class="tx">${SH.later.includes(id)?'Remove from Watch later':'Save to Watch later'}</span></button><button class="it" data-copy="https://youtu.be/${id}">${I('link')}<span class="tx">Copy link</span></button></div>
  <div class="sg"><button class="it" data-hide="${id}">${I('eyeoff')}<span class="tx">Not interested</span></button><button class="it" data-hidech="${v.cid}">${I('mute')}<span class="tx">Don’t suggest ${esc(v.ch)}</span></button></div>`,a);
}

/* ---------- snackbar and player toast ---------- */
let undo=null,snT,ptT,pundo=null;
function snack(t,u,lbl){const s=$('#snack');s.querySelector('span').textContent=t;s.querySelector('button').textContent=lbl||'Undo';s.querySelector('button').style.display=u?'':'none';undo=u||null;s.classList.add('on');clearTimeout(snT);snT=setTimeout(()=>s.classList.remove('on'),5000);}
function ptoast(t,u){const p=$('#ptoast');if(!p)return;p.querySelector('span').textContent=t;p.querySelector('button').hidden=!u;pundo=u||null;p.classList.add('on');clearTimeout(ptT);ptT=setTimeout(()=>p.classList.remove('on'),u?5000:1800);}
const say=(t,u,lbl)=>ST.fs?ptoast(t,u):snack(t,u,lbl);

/* ---------- render ---------- */
let PL,BAR,KNOB,TC,CHN,CCB,CCT,PRV,PIM,PVC,PVT,X2,LSN,SEGS=[],CPB=[];
function render(){
  $('#app').innerHTML=`<div class="wg">${playerHTML()}<section class="info">${infoHTML()}</section><aside class="side"><div class="sidepn" id="sidepn" hidden></div>${upNextHTML()}</aside></div>`;
  PL=$('#pl');BAR=$('#bar');KNOB=$('#knob');TC=$('#tc');CHN=$('#chn');CCB=$('#ccb');CCT=$('#cct');PRV=$('#prv');PIM=$('#pim');PVC=$('#pvc');PVT=$('#pvt');X2=$('#x2');LSN=$('#lsn');
  // the caption size and background picked once are kept: put them on every video from its first caption
  PL.style.setProperty('--ccs',ST.ccSize||1);CCB.classList.toggle('sh',ST.ccBg==='shadow');
  SEGS=$$('#trk .seg').map(el=>({el,pl:el.querySelector('.pl'),f:-1}));
  paintThumbs(document);bindPlayer();
  $('#unc').addEventListener('scroll',unArrows,{passive:true});
  unWatch();
}
/* Up next keeps going: a marker after the list asks for more as it nears the screen (playlists and Genre TV keep their order) */
let unIO=null;
function unGrow(){const k=ST.chip,l=$('#unl'),s=$('#unend');if(!l||!s||!window.gtUnMore||/^(Playlist|Genre TV): /.test(k))return;const cur=NX[k]||(NX[k]=[]);const add=gtUnMore(cur.concat([W.id]),20);if(!add.length)return;cur.push(...add);const e=l.querySelector('.emp');if(e)e.remove();l.insertAdjacentHTML('beforeend',add.map(urow).join(''));unIO.unobserve(s);unIO.observe(s);}
function unWatch(){const l=$('#unl');if(!l||!('IntersectionObserver' in window))return;let s=$('#unend');if(!s){s=document.createElement('div');s.id='unend';s.style.height='1px';l.after(s);}if(!unIO)unIO=new IntersectionObserver(es=>{if(es.some(e=>e.isIntersecting))unGrow();},{rootMargin:'0px 0px 1500px 0px'});unIO.disconnect();unIO.observe(s);}
function paintThumbs(root){$$('[data-sbt]',root).forEach(el=>sbFrame(el,+el.dataset.sbt+4));}
function sbFrame(el,t){
  const sb=W.sb;let acc=0;if(!sb||!sb.frags||!sb.frags.length)return;
  for(let k=0;k<sb.frags.length;k++){const f=sb.frags[k];
    if(t<acc+f.d||k===sb.frags.length-1){const per=f.d>=250?10:10,n=Math.max(1,Math.ceil(f.d/per)),idx=clamp(Math.floor((t-acc)/per),0,n-1),cols=sb.cols,rows=Math.max(1,Math.ceil(Math.min(n,cols*sb.rows)/cols)),c=idx%cols,r=Math.floor(idx/cols);
      el.style.backgroundImage=`url("${f.url}")`;el.style.backgroundSize=`${cols*100}% ${rows*100}%`;el.style.backgroundPosition=`${c/(cols-1)*100}% ${rows>1?r/(rows-1)*100:0}%`;return;}
    acc+=f.d;}
}
// every action stays on the row (never move Share or the others into ⋯). They fit a 341px phone with counts like
// "79K | 659"; when longer counts don't fit, the row scrolls sideways under ⋯, which stays pinned at the right end
// over a soft fade (.ovf). The counts arrive after the row is drawn, so this runs again whenever the row changes (#47.12)
function wireFit(row){row.__fit=1;let q=0;const again=()=>{if(q)return;q=requestAnimationFrame(()=>{q=0;fitActs();});};const ro=new ResizeObserver(again);const obs=()=>[...row.children].forEach(c=>{if(!c.__ro){c.__ro=1;ro.observe(c);}});obs();new MutationObserver(()=>{obs();again();}).observe(row,{childList:true,subtree:true,characterData:true});}
function fitActs(){const row=$('#acts');if(!row||!row.clientWidth)return;if(!row.__fit)wireFit(row);$$('[data-fit][hidden]',row).forEach(x=>x.hidden=false);row.classList.toggle('ovf',row.scrollWidth>row.clientWidth+1);}
function unArrows(){const s=$('#unc'),w=$('#chw');if(!s||!w)return;w.classList.toggle('s0',s.scrollLeft<4);w.classList.toggle('s1',s.scrollLeft+s.clientWidth>=s.scrollWidth-4);}
function measure(){if(!PL||ST.fs)return;const h=PL.getBoundingClientRect().height;if(h)document.documentElement.style.setProperty('--ph',h+'px');fitActs();unArrows();}

/* ---------- playback (simulated in this mock: real chapters, captions, sponsor skips and frames) ---------- */
let lastT=-1,lastCh=-1,lastCue=-2,lastTg=-1,lastFr='',lastClock='',trUser=0,trJump=false,chJump=false;
function paint(){
  const t=ST.t;
  if(t!==lastT){
    lastT=t;
    for(let i=0;i<SEGS.length;i++){const a=CH[i][0],b=chEnd(i),f=t>=b?1:t<=a?0:(t-a)/(b-a);if(SEGS[i].f!==f){SEGS[i].f=f;SEGS[i].pl.style.transform=`scaleX(${f})`;}}
    KNOB.style.left=(t/D*100)+'%';
    const c=clock(t);if(c!==lastClock){lastClock=c;TC.textContent=c;BAR.setAttribute('aria-valuenow',Math.floor(t));BAR.setAttribute('aria-valuetext',`${c} of ${clock(D)}`);const na=$('#nat');if(na&&ST.noteAt==null)na.textContent=c;}
    const ci=chAt(t);if(ci!==lastCh){lastCh=ci;onChapter(ci);}
    const f=(t-CH[ci][0])/(chEnd(ci)-CH[ci][0]);CPB.forEach(x=>x.style.transform=`scaleX(${clamp(f,0,1)})`);
    const fr=frameFor(t);if(fr!==lastFr){lastFr=fr;setFrame(fr);}
    const g=tgAt(t);if(g!==lastTg){lastTg=g;onLine(g);}
    const mp=$('#mpb i');if(mp)mp.style.transform=`scaleX(${t/D})`;
  }
  if(ST.cc){const k=cueAt(t);if(k!==lastCue){lastCue=k;CCT.textContent=k>=0?CUES[k][2]:'';CCB.hidden=k<0;}}
}
function onChapter(ci){
  CHN.textContent=CH[ci][1];
  $$('[data-ci]').forEach(el=>el.classList.toggle('on',+el.dataset.ci===ci));
  CPB=$$(`[data-ci="${ci}"] .cpb i`);
  const card=$(`#chr2 [data-ci="${ci}"]`),rail=$('#chr2');
  if(card&&rail&&ST.started){const l=card.offsetLeft-rail.offsetLeft-(wide()?0:16);if(l<rail.scrollLeft||l+card.offsetWidth>rail.scrollLeft+rail.clientWidth)rail.scrollTo({left:l,behavior:'smooth'});}
  if(ST.panel==='chapters'){const r=$(`#pnb [data-ci="${ci}"]`),b=$('#pnb');if(r&&b&&(chJump||Date.now()-trUser>4000))b.scrollTo({top:r.offsetTop-12,behavior:chJump?'auto':'smooth'});chJump=false;}
}
function onLine(g){
  if(ST.listen)lsnDraw();
  if(ST.panel==='transcript'&&!ST.trQ.trim()){const b=$('#pnb');if(!b)return;const o=$('.trr.on',b);if(o)o.classList.remove('on');const cur=$(`.trr[data-gi="${g}"]`,b);if(cur){cur.classList.add('on');if(trJump||Date.now()-trUser>4000)b.scrollTo({top:cur.offsetTop-b.clientHeight*.3,behavior:trJump?'auto':'smooth'});}trJump=false;}
}
function setFrame(fr){$('#fr').src=fr;const a=$('#amb');if(a)a.style.backgroundImage=`url('${fr}')`;const m=$('#mini img');if(m)m.src=fr;if(ST.listen)lsnDraw();}
let lastTs=0,lastSave=0;
let lastIdle=0;
function tick(ts){
  lastTs=ts;
  if(ST.playing||dragging||ts-lastIdle>250){lastIdle=ts;rules(ts);paint();}
  requestAnimationFrame(tick);
}
setInterval(()=>{if(document.hidden)rules(performance.now());},1000);
function rules(ts){
  if(E&&!E.dead){
    if(!dragging)ST.t=E.t;
    if(ST.playing){
      if(ST.ab&&ST.ab.b!=null&&ST.t>=ST.ab.b)seek(ST.ab.a);
      for(const s of SBSEG)if(SKIPC.has(s.c)&&!s.done&&ST.t>=s.a&&ST.t<s.b-.4){s.done=1;seek(s.b);ptoast('Skipped '+SBN[s.c],()=>seek(s.a+.05));break;}
      if(ST.sleepAt&&ts>=ST.sleepAt){ST.sleepAt=0;ST.sleep=0;setPlaying(false);ptoast('Sleep timer: paused');}
      if(ST.sleep===-2&&ST.sleepCh>=0&&chAt(ST.t)!==ST.sleepCh){ST.sleep=0;ST.sleepCh=-1;setPlaying(false);ptoast('Sleep timer: paused at end of chapter');}
      if(ts-lastSave>15000){lastSave=ts;saveProg();}
    }
  }
}
let endT=null;
// Home's queue (⋮ Play next, Add to queue; q in the library): its first video plays after this one, unless Play next here picked one
let QNEXT=null;Object.defineProperty(ST,'qnext',{get:()=>QNEXT||(SH.q||[]).find(id=>id!==W.id&&!ST.hid.has(id)&&(window.gtQV?gtQV(id):!!VD[id]))||null,set:v=>{QNEXT=v;},configurable:true});
let nextId=()=>ST.qnext||unIds()[0]||(NX['For you']||[])[0];
function onEnd(){
  ST.ended=true;showCtl();
  if(ST.sleepEnd){ST.sleepEnd=false;ST.sleep=0;ptoast('Sleep timer: stopped');}
  const id=nextId(),v=VD[id],pe=$('#pend');let n=8;
  const draw=()=>{const ph=window.GTPW&&GTPW.end(id,n,!!endT);if(ph){pe.innerHTML=ph;return;}pe.innerHTML=`<div class="pe"><a class="th" href="#" data-v="${id}"><img src="https://i.ytimg.com/vi/${id}/mqdefault.jpg" alt=""><span class="d">${esc(v.dur)}</span></a><div><small>${endT?`Up next in ${n}`:'Up next'}</small><h3>${esc(v.t)}</h3><p>${esc(v.ch)}</p><div class="bt">${endT?`<button class="btn sm" data-endcancel>Cancel</button>`:`<button class="btn sm" data-replay>${I('replay')}Replay</button>`}<button class="btn sm w" data-v="${id}">Play now</button></div></div></div>`;};
  clearInterval(endT);endT=null;
  if(ST.autoplay&&ST.sleep!==-1){endT=setInterval(()=>{n--;if(n<=0){clearInterval(endT);endT=null;draw();openVideo(id);return;}draw();},1000);}
  draw();pe.hidden=false;
}
// the next video's page as it will first look (black, its picture where the player goes) covers this one at once: while
// the app swaps pages, the page behind the mini player went black first and left the mini player and the page's glow
// showing for a moment (#47.7)
function openCover(id){if(innerWidth>=1024||!/^[\w-]{11}$/.test(id||'')||document.querySelector('.wcover'))return;const c=document.createElement('div');c.className='wcover';c.setAttribute('aria-hidden','true');c.innerHTML='<div class="wload"><div class="wload-p" style="background:url(https://i.ytimg.com/vi/'+id+'/hqdefault.jpg) center/cover no-repeat,url(https://i.ytimg.com/vi/'+id+'/hq720.jpg) center/cover no-repeat #111"></div><div class="wload-l"></div><div class="wload-l s"></div></div>';document.body.appendChild(c);setTimeout(()=>c.remove(),8000);}
addEventListener('pageshow',e=>{if(e.persisted)document.querySelectorAll('.wcover').forEach(c=>c.remove());});
function openVideo(id){if(!id)return;window.__gtNav=true;saveProg();openCover(id);const u='watch.html?v='+id+(WT.code?'&room='+WT.code+(WT.host?'&host=1':''):'');const go=()=>location.replace(u);if(WT.host&&WT.conns.length){WT.conns.forEach(c=>c.open&&c.send({k:'st',id,t:0,p:true,r:ST.rate,sent:Date.now()}));setTimeout(go,250);}else go();}
function seek(t){
  ST.t=clamp(t,0,D);if(E)E.seek(ST.t);SBSEG.forEach(s=>{if(ST.t<s.a-.5)s.done=0});wtSend();
  if(ST.ended&&ST.t<D-.5){ST.ended=false;clearInterval(endT);endT=null;$('#pend').hidden=true;}
  if(!ST.started){ST.started=true;PL.classList.remove('idle');}
  lastT=-1;
}
const seekBy=n=>seek(ST.t+n);
function setPlaying(on){
  if(on&&ST.t>=D-.3){ST.t=0;if(E)E.seek(0);}
  ST.playing=on;if(E){if(on)E.play();else{E.pause();saveProg();}}
  if(on){ST.started=true;PL.classList.remove('idle');$('#pend').hidden=true;ST.ended=false;clearInterval(endT);endT=null;}
  setPlayIcon();lastT=-1;showCtl();
}
const togglePlay=()=>setPlaying(!ST.playing);
function setPlayIcon(){const k=ST.playing?'pause':'play';$$('[data-k=play]').forEach(b=>{if(b.dataset.ic!==k){b.dataset.ic=k;b.innerHTML=I(k);b.setAttribute('aria-label',(ST.playing?'Pause':'Play')+(b.closest('.mini')?'':' (k)'));}});}
let hideT=null;
// a tapped button counts as "hovered" on a touch screen until something else is tapped: only a real mouse resting on the bar keeps the controls up
let ptrKind='';['pointerdown','pointermove'].forEach(ev=>addEventListener(ev,e=>{ptrKind=e.pointerType||'';},{capture:true,passive:true}));
function hideCtl(){if(!PL)return;clearTimeout(hideT);PL.classList.remove('show');}
function showCtl(){if(!PL)return;PL.classList.add('show');PL.classList.remove('hidec');armHide();}
function armHide(){clearTimeout(hideT);hideT=setTimeout(()=>{const over=ptrKind==='mouse'&&($('.crow').matches(':hover')||BAR.matches(':hover'));if(ST.playing&&!dragging&&!pmOpen&&!over&&!ST.ended){PL.classList.remove('show');if(wide())PL.classList.add('hidec');}},wide()?2600:3200);}
function setCC(on){if(on&&!W.cap){ptoast('This video has no captions');return;}ST.cc=on;$$('[data-k=cc]').forEach(b=>b.setAttribute('aria-pressed',on));lastCue=-2;if(!on)CCB.hidden=true;ptoast(on?'Captions: '+capName(W.capWant||W.cap):'Captions off');}
function setMute(on){ST.muted=on;EP.muted=on;EP.vol=ST.vol;if(E)E.applyVol();$$('[data-k=mute]').forEach(b=>{b.innerHTML=I(on?'volx':'vol');b.setAttribute('aria-label',on?'Unmute (m)':'Mute (m)');});const v=$('#vol');if(v)v.value=on?0:(ST.vol||1);}
function setListen(on){if(E){EP.audioOnly=on;E.setAudioOnly(on);}ST.listen=on;PL.classList.toggle('is-listen',on);$$('[data-listen]').forEach(b=>b.setAttribute('aria-pressed',on));LSN.hidden=!on;if(on)lsnDraw();if(!on&&ST.quality==='audio')ST.quality='auto';say(on?'Listening: audio only, with the transcript':'Video back on');}
function lsnDraw(){
  if(!ST.listen)return;const g=tgAt(ST.t),fr=lastFr||FR[0];
  const line=(k,c)=>`<p class="${c}">${TG[k]?esc(TG[k].x):''}</p>`;
  LSN.innerHTML=`<div class="lsnbg" style="background-image:url('${fr}')"></div><div class="lsnin"><img src="${fr}" alt=""><div><p class="lsk">${I('head')}Listening · audio only</p><div class="lsl">${line(g-1,'p')}${line(g,'c')}${line(g+1,'n')}</div></div></div>`;
}
function ripple(side,n){const el=side<0?$('#ripl'):$('#ripr');const sp=el.querySelector('span');if(sp)sp.innerHTML=I(side<0?'rw':'ff')+(n||DTAP)+' seconds';el.classList.add('on');PL.classList.add('is-rip');clearTimeout(el._t);el._t=setTimeout(()=>{el.classList.remove('on');PL.classList.remove('is-rip');},520);}
function setTheater(on){document.body.classList.toggle('theater',on);$$('[data-k=theater]').forEach(b=>b.setAttribute('aria-pressed',on));requestAnimationFrame(()=>{measure();if(ST.panel)mountPanel(ST.panel);});}
function setFS(on){
  if(on===ST.fs){if(!on&&window.GTNative&&GTNative.fs)GTNative.fs(false);return;}const pw=$('#pw');ST.fs=on;pw.classList.toggle('fs',on);document.documentElement.classList.toggle('gtfs',on);
  // in the phone app Android does full screen itself: always landscape, no system bars (the web way can be refused and stay upright)
  if(window.GTNative&&GTNative.fs)GTNative.fs(on);
  else if(on){if(pw.requestFullscreen&&!document.fullscreenElement)pw.requestFullscreen().then(()=>{if(!wide()&&screen.orientation&&screen.orientation.lock)screen.orientation.lock('landscape').catch(()=>{});}).catch(()=>{});}
  else if(document.fullscreenElement)document.exitFullscreen().catch(()=>{});
  $$('[data-k=fs]').forEach(b=>{b.innerHTML=I(on?'fullx':'full');b.setAttribute('aria-label',on?'Exit full screen (f)':'Full screen (f)');b.title=b.getAttribute('aria-label');});
  closePm();if(ST.panel)mountPanel(ST.panel);requestAnimationFrame(measure);showCtl();
}
const toggleFS=()=>setFS(!ST.fs);
document.addEventListener('fullscreenchange',()=>{if(!document.fullscreenElement&&ST.fs)setFS(false);});

/* panels */
function openPanel(k,o={}){
  if(wide()&&!ST.fs&&k==='comments'){ST.cmOpen=true;$('#cmw').innerHTML=cmBlock();$('#cmw').scrollIntoView({behavior:'smooth',block:'start'});return;}
  if(wide()&&!ST.fs&&k==='desc'){ST.descOpen=true;renderDbox();return;}
  if(ST.panel===k&&!o.tab&&!o.force){closePanel();return;}
  if(ST.panel==='read'&&k!=='read'){const n=rvUnwind();if(n){skipPop++;history.go(-n);}}
  const was=ST.panel;ST.panel=k;mountPanel(was);if(ST.fs&&ptrKind!=='mouse'&&ST.playing)hideCtl();
  if(!was&&!wide()&&!ST.fs){if(!o.reuse)history.pushState({panel:1},'');panelHist=true;}
  if(k==='notes'&&o.focus)setTimeout(()=>{const t=$('#ntx');if(t)t.focus();},80);
}
function mountPanel(prev){
  const k=ST.panel,pp=$('#pp'),sp=$('#sidepn'),fsp=$('#fsp'),pw=$('#pw');
  const host=!k?null:ST.fs?fsp:wide()?sp:pp;
  [pp,sp,fsp].forEach(h=>{if(!h||h===host)return;if(h===pp){if(pp.classList.contains('on')){pp.classList.remove('on');setTimeout(()=>{if(!pp.classList.contains('on'))pp.innerHTML='';},420);}}else h.innerHTML='';});
  if(sp)sp.hidden=host!==sp;
  pw.classList.toggle('fsopen',host===fsp);
  $$('.pill').forEach(b=>b.setAttribute('aria-pressed',b.dataset.panel===k));
  if(!host)return;
  const ob=$('#pnb',host),keep=prev===k&&ob?ob.scrollTop:0;
  host.innerHTML=panelHTML(k);
  if(host===pp&&!pp.classList.contains('on')){void pp.offsetHeight;pp.classList.add('on');}
  const b=$('#pnb',host);if(b&&keep)b.scrollTop=keep;
  paintThumbs(host);if(k==='read')rvMounted(host);
  lastCh=-1;lastTg=-1;lastT=-1;
  if(k==='transcript'){trJump=!keep;const n=$('#trc2');if(n)n.textContent=trCount();}
  if(k==='chapters')chJump=!keep;
  if(b)['wheel','touchmove'].forEach(ev=>b.addEventListener(ev,()=>{trUser=Date.now();},{passive:true}));
  const tb=$('.ptabs',host);if(tb){const st=$('[aria-selected=true]',tb);if(st){const r=st.getBoundingClientRect(),q=tb.getBoundingClientRect();if(r.left<q.left)tb.scrollLeft+=r.left-q.left-28;else if(r.right>q.right)tb.scrollLeft+=r.right-q.right+28;}tabFade(tb);tb.addEventListener('scroll',()=>tabFade(tb),{passive:true});}
}
function tabFade(tb){const m=tb.scrollWidth-tb.clientWidth;tb.classList.toggle('fade-l',tb.scrollLeft>2);tb.classList.toggle('fade-r',tb.scrollLeft<m-2);}
function closePanel(fromPop){if(!ST.panel)return;const rvn=ST.panel==='read'?rvUnwind():0;ST.panel='';mountPanel();if(panelHist){panelHist=false;if(!fromPop){skipPop++;history.go(-1-rvn);}}else if(rvn&&!fromPop){skipPop++;history.go(-rvn);}rvAlongRefresh();}
function renderDbox(){const d=$('#dbox');d.className='dbox'+(ST.descOpen?' open':'');d.innerHTML=dboxHTML();}
function noteNow(){ST.noteAt=ST.t;if(ST.panel==='notes'){const n=$('#nat');if(n)n.textContent=clock(ST.noteAt);const t=$('#ntx');if(t)t.focus();}else openPanel('notes',{focus:true,force:true});}
function noteCounts(){const n=$('#ncnt');if(n)n.textContent=ST.notes.length||'';}
function addNote(){const ta=$('#ntx'),x=(ta&&ta.value||'').trim();if(!x){if(ta)ta.focus();return;}const t=ST.noteAt??ST.t;ST.notes.push({t,x});ST.noteAt=null;noteCounts();mountPanel('notes');say(`Note saved at ${clock(t)}`);}

/* mini player over the page you came from */
function miniHTML(){return `<div class="mv" data-mexp><img src="${lastFr||FR[0]}" alt=""><i class="mpb"><i style="transform:scaleX(${ST.t/D})"></i></i></div><div class="mtx" data-mexp><b>${esc(W.t)}</b><span>${esc(W.ch)}</span></div><button class="pb" data-k="play" aria-label="${ST.playing?'Pause':'Play'}">${I(ST.playing?'pause':'play')}</button><button class="pb" data-mclose aria-label="Close the player">${I('x')}</button>`;}
function minimize(){
  if(ST.mini)return;if(ST.fs)setFS(false);
  // whatever closes here takes its Back steps with it: left behind, each one cost a Back press that did nothing, or
  // reopened the reader over the page (GitHub #28)
  let n=0;
  if(sheetOn){closeSheet(true);n++;}
  if(RV.mode==='deep')rvLeaveDeep();
  n+=rvUnwind();
  if(ST.panel){if(panelHist)n++;panelHist=false;ST.panel='';mountPanel();}
  if(n&&!window.__gtNav){skipPop++;history.go(-n);}
  closePm();
  ST.mini=true;const b=$('#behind');preBehind();
  b.hidden=false;const m=$('#mini');m.innerHTML=miniHTML();m.hidden=false;document.body.classList.add('minimized');
  // the page behind now owns the status bar strip: Home's colour, black anywhere else (liquid.js, #47.9)
  setTimeout(()=>{try{if(window.gtTopTint)window.gtTopTint();}catch(e){}},0);if(E&&!ST.listen)E.mount($('#mini .mv'));
  $$('.mini [data-k=play]').forEach(x=>x.dataset.ic=ST.playing?'pause':'play');
}
// the page behind the mini player is loaded quietly while the video plays, so shrinking it is instant (it used to
// load the whole page at that moment: a few seconds of black)
// a page opened from the video (its channel, its genre, your notes) opens under the mini player and the video keeps
// playing, as on YouTube. It used to load over the Watch page, which stayed in the history: Back later replayed it.
function goBehind(p){if(!/^[\w-]+\.html([?#].*)?$/.test(p))return;preBehind();const f=$('#bf');let tabs=false;try{const w=f.contentWindow;tabs=!!(w&&w.gtTabsGo&&w.gtTabsGo(p));}catch(e){}/* Video's tab frames: the page opens in its tab there */if(!tabs&&f.getAttribute('src')!==p)f.src=p;if(sheetOn)closeSheet(true);if(!ST.mini){atWatch=false;minimize();}}
// any other link of genretube's on this page (the header, a description link to a page of ours) does the same
document.addEventListener('click',e=>{const a=e.target.closest&&e.target.closest('a[href]');if(!a||a.target==='_blank'||e.defaultPrevented)return;let u;try{u=new URL(a.href,location.href);}catch(x){return;}if(u.origin!==location.origin)return;const f=u.pathname.split('/').pop();if(!/\.html$/.test(f)||f==='watch.html')return;e.preventDefault();e.stopPropagation();goBehind(f+u.search+u.hash);},true);
function preBehind(){const b=$('#behind');if(b.dataset.ok)return;b.dataset.ok=1;const f=$('#bf');f.addEventListener('load',()=>{BF.loads++;},{});f.src=backTo();}
const BF={loads:0,closedLen:0};
// closing the mini player keeps that page: the player goes, nothing reloads (it used to navigate to it again)
function closeInPlace(){setPlaying(false);saveProg();ST.closed=true;BF.closedLen=history.length;BF.loads0=BF.loads;
  $('#mini').hidden=true;document.body.classList.add('wclosed');try{if(E)E.pause();if('mediaSession' in navigator){navigator.mediaSession.metadata=null;navigator.mediaSession.playbackState='none';}}catch(e){}
  try{document.title=$('#bf').contentDocument.title||document.title;}catch(e){}}
function expand(){if(!ST.mini)return;if(ST.closed){ST.closed=false;document.body.classList.remove('wclosed');}ST.mini=false;setTimeout(mountVideo,0);$('#behind').hidden=true;$('#mini').hidden=true;try{if(window.gtTopTint)window.gtTopTint();}catch(e){}document.body.classList.remove('minimized');if(!atWatch){if(!window.GTNative&&!(history.state&&history.state.w))history.pushState({w:1},'');atWatch=true;}requestAnimationFrame(measure);}

/* ---------- player input: tap, double tap, hold for 2×, drag to seek ---------- */
let down=null,holdT=null,held=false,lastTap=null,tapT=null,lastClick=0,dragging=false;
const SKIP='button,a,input,textarea,.bar,.pmenu,.pend,.ptoast,.crow,.ptop';
function bindPlayer(){
  PL.addEventListener('pointerdown',e=>{if(e.button>0||ST.locked||e.target.closest(SKIP))return;down={x:e.clientX,y:e.clientY,type:e.pointerType};held=false;clearTimeout(holdT);holdT=setTimeout(()=>{if(down&&ST.playing){held=true;ST.hold=true;X2.hidden=false;if(E)E.setRate(Math.max(2,ST.rate*2));}},450);});
  PL.addEventListener('pointermove',e=>{if(down&&Math.hypot(e.clientX-down.x,e.clientY-down.y)>12)clearTimeout(holdT);if(e.pointerType==='mouse'&&!ST.mini&&!ST.locked)showCtl();});
  PL.addEventListener('pointercancel',()=>{clearTimeout(holdT);if(held){held=false;ST.hold=false;X2.hidden=true;if(E)E.setRate(ST.rate);}down=null;});
  PL.addEventListener('mouseleave',()=>{if(ST.playing&&!pmOpen&&!dragging){clearTimeout(hideT);hideT=setTimeout(()=>{PL.classList.remove('show');},500);}});
  let fine0=null;
  BAR.addEventListener('pointerdown',e=>{if(e.button>0||ST.locked)return;e.preventDefault();dragging=true;fine0=null;try{BAR.setPointerCapture(e.pointerId);}catch(_){}PL.classList.add('drag');showCtl();dragTo(e.clientX,e.clientY);});
  BAR.addEventListener('pointermove',e=>{if(dragging)dragTo(e.clientX,e.clientY);else if(e.pointerType==='mouse')prevAt(e.clientX);});
  BAR.addEventListener('pointerup',()=>{if(!dragging)return;dragging=false;fine0=null;PL.classList.remove('drag');PRV.classList.remove('on');armHide();});
  BAR.addEventListener('pointercancel',()=>{dragging=false;fine0=null;PL.classList.remove('drag');PRV.classList.remove('on');});
  BAR.addEventListener('pointerleave',()=>{if(!dragging)PRV.classList.remove('on');});
  BAR.addEventListener('keydown',e=>{if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();e.stopPropagation();seekBy(e.key==='ArrowLeft'?-5:5);showCtl();}});
}
addEventListener('pointerup',e=>{
  clearTimeout(holdT);
  if(held){held=false;ST.hold=false;X2.hidden=true;if(E)E.setRate(ST.rate);down=null;return;}
  if(ST.locked&&PL&&PL.contains(e.target)&&!e.target.closest('[data-unlock]')){const lk=$('#gtlock');if(lk){lk.classList.remove('pulse');void lk.offsetWidth;lk.classList.add('pulse');}down=null;return;}
  if(!down)return;const d=down;down=null;
  if(!PL.contains(e.target)||e.target.closest(SKIP))return;
  if(d.type!=='mouse'&&Math.hypot(e.clientX-d.x,e.clientY-d.y)>24)return;   // a swipe is never a tap
  if(pmOpen){closePm();return;}
  onTap(e,d);
});
// with the controls showing, a double tap in the middle lands on the play button itself: the second tap must not undo the first
let midT=0;
document.addEventListener('click',e=>{const b=e.target.closest&&e.target.closest('.pmid .big');if(!b||!e.isTrusted||e.detail===0||e.pointerType==='mouse')return;const n=Date.now();if(n-midT<320){midT=0;e.preventDefault();e.stopImmediatePropagation();return;}midT=n;},true);
function onTap(e,d){
  const r=PL.getBoundingClientRect(),x=(e.clientX-r.left)/r.width,side=x<.35?-1:x>.65?1:0,now=Date.now();
  if(d.type==='mouse'){togglePlay();if(now-lastClick<300){lastClick=0;toggleFS();}else lastClick=now;return;}
  if(lastTap&&now-lastTap.t<320&&side&&side===lastTap.side){clearTimeout(tapT);seekBy(side*DTAP);ripple(side);lastTap={t:now,side};return;}
  if(lastTap&&now-lastTap.t<320&&!side&&!lastTap.side){lastTap=null;midT=now;togglePlay();return;}   // twice in the middle: play or pause
  lastTap={t:now,side};clearTimeout(tapT);
  tapT=setTimeout(()=>{if(side)lastTap=null;if(PL.classList.contains('show')&&!ST.ended&&ST.started){clearTimeout(hideT);PL.classList.remove('show');}else showCtl();},side?300:0);
}
const tAtX=x=>{const r=$('#trk').getBoundingClientRect();return clamp((x-r.left)/r.width,0,1)*D;};
let _fineAnchor=null;
function dragTo(x,y){
  const r=BAR.getBoundingClientRect();
  const dy=y!=null?r.top-y:0;
  let t;
  if(dy>36){
    if(!_fineAnchor)_fineAnchor={x,t:ST.t};
    const dt=(x-_fineAnchor.x)/Math.max(1,r.width)*D*0.25;
    t=clamp(_fineAnchor.t+dt,0,D);
    prevAt(x,t,true);
  }else{
    _fineAnchor=null;
    t=tAtX(x);
    prevAt(x,t,false);
  }
  seek(t);
}
function prevAt(x,t=tAtX(x),fine=false){const r=BAR.getBoundingClientRect(),w=PRV.offsetWidth||172;PRV.style.transform=`translateX(${clamp(x-r.left-w/2,-4,r.width-w+4)}px)`;PVC.textContent=(fine?'Fine 0.25× · ':'')+CH[chAt(t)][1];PVT.textContent=clock(t);sbFrame(PIM,t);PRV.classList.add('on');}

/* ---------- clicks ---------- */
document.addEventListener('click',e=>{
  if(rvClick(e))return;
  if(e.target.closest('[data-trcopyt]')){trCopy(true);return;}
  if(e.target.closest('[data-trcopy]')){trCopy(false);return;}
  if(e.target.closest('[data-trretry]')){window.gtTrWait=true;mountPanel('transcript');fetch('/api/transcript/'+W.id).then(r=>r.json()).catch(()=>({error:1})).then(t=>{const c=(t&&t.cues)||[];CUES.splice(0,CUES.length,...c.map(x=>[+x[0],+x[1],String(x[2])]));if(t&&t.key)W.trKey=t.key;window.gtTrErr=!!(t&&t.error&&!c.length);window.gtTrWait=false;tgBuild();LM=null;lastCue=-2;lastTg=-1;if(ST.panel==='transcript')mountPanel('transcript');});return;}
  if(e.target.closest('.dbox')&&!ST.descOpen&&!e.target.closest('a,button')){ST.descOpen=true;renderDbox();return;}
  const t=e.target.closest('button,a,[data-desc],[data-cmx],[data-mexp]');if(!t)return;
  const d=t.dataset;if(t.tagName==='A'&&!t.target)e.preventDefault();
  if('undo' in d){undo&&undo();undo=null;$('#snack').classList.remove('on');return;}
  if('pundo' in d){pundo&&pundo();pundo=null;$('#ptoast').classList.remove('on');return;}
  if('close' in d){closeSheet();return;}
  if(d.go){saveProg();goBehind(d.go);return;}
  if('unlock' in d){setLock(false);return;}
  if(d.k){const k=d.k;
    if(k==='play')return togglePlay();
    if(k==='next')return openVideo(nextId());
    if(k==='lock')return setLock(!ST.locked);
    if(k==='peak'&&W.heat&&W.heat.length){let bi=0;W.heat.forEach((v,i)=>{if(v>W.heat[bi])bi=i;});seek((bi+.5)/W.heat.length*D);ptoast('Jumped to most replayed');return;}
    if(k==='prev'){if(ST.t>5){seek(0);return;}prevVideo();return;}
    if(k==='cc')return setCC(!ST.cc);
    if(k==='set'){if(pmOpen)return closePm();return openSet('');}
    if(k==='mute')return setMute(!ST.muted);
    if(k==='mini')return ST.mini?expand():minimize();
    if(k==='theater')return setTheater(!document.body.classList.contains('theater'));
    if(k==='fs')return toggleFS();
    if(k==='note')return noteNow();
  }
  if(d.panel!==undefined&&d.panel){const k=d.panel;
    if(sheetOn){if(!wide()&&!ST.fs){closeSheet(true);openPanel(k,{reuse:!ST.panel});}else{closeSheet();openPanel(k);}return;}
    if(pmOpen)closePm();
    openPanel(k,{tab:t.getAttribute('role')==='tab'});return;}
  if('pclose' in d){closePanel();return;}
  if(d.seek!==undefined){seek(+d.seek);if(!ST.playing)setPlaying(true);else showCtl();if(t.classList.contains('trr'))trUser=0;return;}
  if('desc' in d){if(!wide())openPanel('desc');return;}
  if('slopck' in d){e.stopPropagation();slopSheet(t,'again' in d);return;}
  if('aisumoff' in d){e.stopPropagation();SH.set.aisum=0;shSave();$$('.aisum').forEach(x=>x.hidden=true);say('AI summaries hidden. Turn them back on in Settings > Playback');return;}
  if('dmore' in d){e.stopPropagation();ST.descOpen=!ST.descOpen;renderDbox();if(!ST.descOpen)$('#dbox').scrollIntoView({block:'nearest'});return;}
  if('cmx' in d){t.classList.add('open');return;}
  if('cmshow' in d){ST.cmOpen=!ST.cmOpen;$('#cmw').innerHTML=cmBlock();return;}
  if(d.cmsort){cmSort(d.cmsort);return;}
  if('cmmore' in d){cmMore();return;}
  if(d.cl!==undefined&&0){const i=+d.cl;ST.clikes.has(i)?ST.clikes.delete(i):ST.clikes.add(i);t.setAttribute('aria-pressed',ST.clikes.has(i));return;}
  if(d.like){const v=+d.like;ST.liked=ST.liked===v?0:v;$('.lk').outerHTML=lkHTML();
    const fi=SH.fav.indexOf(W.id);if(ST.liked===1){if(fi<0)SH.fav.unshift(W.id);ST.saved.add('fav');}else if(fi>=0){SH.fav.splice(fi,1);ST.saved.delete('fav');}
    if(ST.liked!==-1&&SH.disr)delete SH.disr[W.id];
    if(ST.liked)SH.likes[W.id]=ST.liked;else delete SH.likes[W.id];shSave();
    if(ST.liked===1)snack('Added to Liked videos');else if(ST.liked===-1)disSheet();return;}
  if(d.disr){SH.disr=SH.disr||{};SH.disr[W.id]=d.disr;shSave();closeSheet();
    snack({video:'Got it. This video won’t be suggested again',creator:`Got it. You’ll see less from ${W.ch}`,topic:'Got it. You’ll see fewer videos like this',bait:'Thanks. That helps spot misleading videos',seen:'Got it. It won’t be suggested again'}[d.disr]||'Got it');return;}
  if('listen' in d){if(sheetOn)closeSheet();setListen(!ST.listen);return;}
  if('save' in d){saveSheet(t);return;}
  if(d.sv){ST.saved.has(d.sv)?ST.saved.delete(d.sv):ST.saved.add(d.sv);const on=ST.saved.has(d.sv),l=svList(d.sv);if(l){const i=l.indexOf(W.id);if(on&&i<0)l.unshift(W.id);if(!on&&i>=0)l.splice(i,1);}shSave();saveSheet($('[data-save]:not([hidden])')||null);snack(on?`Saved to ${svName(d.sv)}`:`Removed from ${svName(d.sv)}`);return;}
  if('newpl' in d){openSheet(`<div class="shd"><div class="t"><h3>New playlist</h3><p>This video goes in first</p></div></div><input class="wtin" id="npl" maxlength="60" style="text-transform:none;letter-spacing:0;text-align:left;padding:0 14px;font-size:16px" placeholder="Name" aria-label="Playlist name"><div class="sft"><button class="btn" data-close>Cancel</button><button class="btn w" data-nplgo>Create</button></div>`,null,'dlg');setTimeout(()=>{const x=$('#npl');x&&x.focus()},60);return;}
  if('nplgo' in d){const n=(($('#npl')||{}).value||'').trim();if(!n){$('#npl').focus();return;}const id='p'+Date.now().toString(36);SH.pls.push({id,n,v:[W.id]});ST.saved.add('p:'+id);shSave();closeSheet();snack(`Saved to ${n}`);return;}
  if('share' in d){if(window.GTNative&&GTNative.share){closeSheet();GTNative.share(`${W.t}\nhttps://youtu.be/${W.id}`);}else shareSheet(t);return;}
  if('sharet' in d){closeSheet();GTNative.share(`${W.t}\nhttps://youtu.be/${W.id}?t=${Math.floor(ST.t)}`);return;}
  if('shat' in d){ST.shareAt=!ST.shareAt;shareSheet($('[data-share]:not([hidden])'));return;}
  if(d.copy){if(navigator.clipboard)navigator.clipboard.writeText(d.copy).catch(()=>{});closeSheet();snack('Link copied');return;}
  if('sysshare' in d){closeSheet();if(navigator.share)navigator.share({title:W.t,url:`https://youtu.be/${W.id}`}).catch(()=>{});else snack('Your system share menu opens here');return;}
  if('dl' in d){dlSheet(t);return;}
  if(d.dlq){ST.dlq=d.dlq;dlSheet($('[data-dl]:not([hidden])'));return;}
  if('dlgo' in d){closeSheet();const q=ST.dlq,ql=q==='audio'?'audio only':q==='2160'?'4K':q+'p';if(PDL&&SH.set.wifi&&GTNative.unmetered&&!GTNative.unmetered()){snack('Downloads are set to Wi-Fi only. Connect to Wi-Fi, or change it in Settings.');return;}fetch(`/api/download/${W.id}?h=${q==='audio'?0:q}`).then(r=>r.json()).then(x=>{if(x.error)throw new Error(x.error);SH.dl=SH.dl.filter(y=>y.id!==W.id);SH.dl.unshift({id:W.id,mb:Math.round(D*(q==='audio'?.016:q==='480'?.09:q==='720'?.19:q==='1440'?.97:q==='2160'?1.94:.36)),q});shSave();snack(PDL?`Downloading in ${ql}. It’s in You, Downloads.`:`Downloading in ${ql} to your Downloads folder`);}).catch(e=>snack(PDL&&e&&e.message?e.message:'The download didn’t start. Try again.'));return;}
  if('more' in d){moreSheet(t);return;}
  if('cs' in d){creatorSheet(t);return;}
  if(d.lvl){const was=ST.follow;ST.follow=d.lvl;$('#folw').innerHTML=folBtn();creatorSheet($('[data-cs]'));snack(`${W.ch}: ${LV[d.lvl][1]}`,()=>{ST.follow=was;$('#folw').innerHTML=folBtn();});return;}
  if('cmute' in d){closeSheet();if(!SH.mut.includes(W.cid))SH.mut.push(W.cid);shSave();snack(`${W.ch} muted: its videos won’t show up anywhere`,()=>{SH.mut=SH.mut.filter(x=>x!==W.cid);shSave();});return;}
  if('slopch' in d){closeSheet();if(!SH.mut.includes(W.cid))SH.mut.push(W.cid);shSave();snack(`${W.ch} hidden as slop`,()=>{SH.mut=SH.mut.filter(x=>x!==W.cid);shSave();});return;}
  if(d.pnext){ST.qnext=d.pnext;closeSheet();say('Plays after this video');return;}
  if(d.vlater){const id=d.vlater,i=SH.later.indexOf(id);if(i>=0)SH.later.splice(i,1);else SH.later.unshift(id);if(i<0&&!PD.v.some(r=>r[0]===id)&&VD[id])SH.vx[id]={id,t:VD[id].t,cid:VD[id].cid,ch:VD[id].ch,dur:secs(VD[id].dur),views:VD[id].views,pub:VD[id].pub,g:VD[id].g,s:VD[id].s};shSave();closeSheet();say(i>=0?'Removed from Watch later':'Saved to Watch later');return;}
  if('wtjoin' in d){openSheet(`<div class="shd"><div class="t"><h3>Join a room</h3><p>Type the code a friend gave you</p></div></div><input class="wtin" id="wtcode" maxlength="6" autocomplete="off" aria-label="Room code"><div class="sft"><button class="btn" data-close>Cancel</button><button class="btn w" data-wtgo>Join</button></div>`,null,'dlg');setTimeout(()=>{const x=$('#wtcode');x&&x.focus()},60);return;}
  if('wtgo' in d){const c=(($('#wtcode')||{}).value||'').trim().toUpperCase();if(c.length<4){$('#wtcode').focus();return;}closeSheet();wtStart(c);if(ST.panel!=='together')openPanel('together');return;}
  if('unf' in d){const was=ST.follow;ST.follow='';$('#folw').innerHTML=folBtn();closeSheet();snack(`Unfollowed ${W.ch}`,()=>{ST.follow=was;$('#folw').innerHTML=folBtn();});return;}
  if('follow' in d){ST.follow='home';$('#folw').innerHTML=folBtn();snack(`Following ${W.ch}`,()=>{ST.follow='';$('#folw').innerHTML=folBtn();});return;}
  if('chan' in d){const cid=d.chan||W.cid;if(!cid)return;saveProg();goBehind('index.html#c/'+cid);return;}
  if('genre' in d){saveProg();goBehind('index.html#g/'+W.g+(W.s&&SUB?'/'+W.s:''));return;}
  if(d.chip){ST.chip=d.chip;$$('#unc .chip').forEach(c=>c.setAttribute('aria-pressed',c.dataset.chip===ST.chip));$('#unl').innerHTML=unList();unWatch();const c=$('#unc'),r=t.getBoundingClientRect(),cr=c.getBoundingClientRect();if(r.left<cr.left||r.right>cr.right)c.scrollBy({left:r.left-cr.left-40,behavior:'smooth'});return;}
  if(d.csa){const c=$('#unc');c.scrollBy({left:(+d.csa)*c.clientWidth*.7,behavior:'smooth'});return;}
  if('autoplay' in d){ST.autoplay=!ST.autoplay;syncAuto();say(ST.autoplay?'Autoplay on':'Autoplay off');return;}
  if(d.v){if(sheetOn)closeSheet(true);openVideo(d.v);return;}
  if(d.vm){vmSheet(d.vm,t);return;}
  if(d.hide){const id=d.hide;ST.hid.add(id);SH.ni.push(id);shSave();closeSheet();$('#unl').innerHTML=unList();snack('Removed. You’ll see less like this',()=>{ST.hid.delete(id);SH.ni=SH.ni.filter(x=>x!==id);shSave();$('#unl').innerHTML=unList();});return;}
  if(d.hidech){const c=d.hidech;ST.hidCh.add(c);if(!SH.mut.includes(c))SH.mut.push(c);shSave();closeSheet();$('#unl').innerHTML=unList();snack(`${(CR[c]||{}).name||'This creator'} won’t be suggested`,()=>{ST.hidCh.delete(c);SH.mut=SH.mut.filter(x=>x!==c);shSave();$('#unl').innerHTML=unList();});return;}
  if('rpl' in d){rplLoad(+d.rpl,'rmore' in d);return;}
  if(d.toast){if(sheetOn)closeSheet();say(d.toast);return;}
  if(d.pm!==undefined){openSet(d.pm);return;}
  if(d.ps){const i=d.ps.indexOf(':');pset(d.ps.slice(0,i),d.ps.slice(i+1));return;}
  if(d.pt){ptog(d.pt);return;}
  if('nadd' in d){addNote();return;}
  if(d.ndel!==undefined){const n=ST.notes.splice(+d.ndel,1)[0];noteCounts();mountPanel('notes');say('Note deleted',()=>{ST.notes.push(n);noteCounts();if(ST.panel==='notes')mountPanel('notes');});return;}
  if('lsave' in d){LM=LM||learnMake(CUES);if(!LM)return;LM.recap.forEach(r=>ST.notes.push({t:Math.floor(r.t),x:r.x,kind:'recap'}));noteCounts();say('Recap saved to your notes',()=>{ST.notes=ST.notes.filter(n=>n.kind!=='recap');noteCounts();});return;}
  if(d.wkq){rvOpenQuery(d.wkq);return;}
  if(d.wiki){rvOpen(d.wiki);return;}
  if('wtstart' in d){wtStart('');return;}
  if('wtleave' in d){wtLeave();mountPanel('together');say('You left the room');return;}
  if('mexp' in d){expand();return;}
  if('mclose' in d){if($('#behind').dataset.ok&&BF.loads)closeInPlace();else{setPlaying(false);saveProg();location.href=backTo();}return;}
  if('endcancel' in d){clearInterval(endT);endT=null;onEndRedraw();return;}
  if('replay' in d){seek(0);setPlaying(true);return;}
});
function onEndRedraw(){const id=nextId(),v=VD[id];const ph=window.GTPW&&GTPW.end(id,0,false);if(ph){$('#pend').innerHTML=ph;return;}$('#pend').innerHTML=`<div class="pe"><a class="th" href="#" data-v="${id}"><img src="https://i.ytimg.com/vi/${id}/mqdefault.jpg" alt=""><span class="d">${esc(v.dur)}</span></a><div><small>Up next</small><h3>${esc(v.t)}</h3><p>${esc(v.ch)}</p><div class="bt"><button class="btn sm" data-replay>${I('replay')}Replay</button><button class="btn sm w" data-v="${id}">Play now</button></div></div></div>`;}
document.addEventListener('input',e=>{
  if(e.target.id==='trq'){ST.trQ=e.target.value;const b=$('#pnb');b.innerHTML=trList();b.scrollTop=0;$('#trc2').textContent=trCount();lastTg=-1;lastT=-1;}
  if(e.target.id==='vol'){ST.vol=+e.target.value;setMute(ST.vol===0);}
  if(e.target.id==='rate'){ST.rate=+(+e.target.value).toFixed(2);if(E)E.setRate(ST.rate);SH.wset.sp=SH.wset.sp||{};SH.wset.sp[W.cid]=ST.rate;clearTimeout(spSaveT);spSaveT=setTimeout(shSave,400);spDraw(true);}
});
document.addEventListener('focusin',e=>{if(e.target.id==='ntx'&&ST.noteAt==null){ST.noteAt=ST.t;const n=$('#nat');if(n)n.textContent=clock(ST.noteAt);}});
document.addEventListener('keydown',e=>{if(e.target.id==='ntx'&&e.key==='Enter'&&!e.shiftKey){e.preventDefault();addNote();}},true);
$('#scrim').addEventListener('click',()=>closeSheet());
document.addEventListener('pointerdown',e=>{if(pmOpen&&!e.target.closest('.pmenu,[data-k=set]'))closePm();},true);
addEventListener('keydown',e=>{
  if(e.target.closest('input,textarea')||e.ctrlKey||e.metaKey||e.altKey)return;
  const k=e.key;
  if(k==='Escape'){if(pmOpen)return closePm();if(sheetOn)return closeSheet();if(ST.panel)return closePanel();return;}
  if(ST.mini&&k!=='i')return;
  if(k===' '&&e.target.closest('button,a'))return;
  const go=f=>{e.preventDefault();f();showCtl();};
  if(k===' '||k==='k')return go(togglePlay);
  if(k==='j')return go(()=>{seekBy(-10);ripple(-1,10);});
  if(k==='l')return go(()=>{seekBy(10);ripple(1,10);});
  if((k==='ArrowLeft'||k==='ArrowRight')&&!e.target.closest('.chips,[role=tablist]'))return go(()=>seekBy(k==='ArrowLeft'?-5:5));
  if(k==='f')return go(toggleFS);
  if(k==='t'&&wide())return go(()=>setTheater(!document.body.classList.contains('theater')));
  if(k==='i')return go(()=>ST.mini?expand():minimize());
  if(k==='c')return go(()=>setCC(!ST.cc));
  if(k==='n')return go(noteNow);
  if(k==='m')return go(()=>setMute(!ST.muted));
  if(k==='N')return go(()=>openVideo(nextId()));
  if(k==='['||k===']'||k==='\\')return go(()=>pset('ab',k==='['?'a':k===']'?'b':'off'));
  if(/^[0-9]$/.test(k))return go(()=>seek(D*(+k)/10));
});
addEventListener('popstate',()=>{
  if(window.__gtNav)return;
  if(skipPop>0){skipPop--;return;}
  if(sheetOn){closeSheet(true);return;}
  if(rvPop())return;
  if(ST.panel&&panelHist){panelHist=false;closePanel(true);return;}
  if(ST.mini){atWatch=false;return;}
  atWatch=false;minimize();
});
addEventListener('resize',()=>{measure();if(ST.panel)mountPanel(ST.panel);if(sheetOn&&!wide())$('#sheet').classList.remove('pop');});

/* ---------- the real player: picture and sound from server.py, the sound is the clock ---------- */
const EP=GTEngine.P;let E=null;
function backTo(){try{const f=sessionStorage.getItem('gt.from');if(f&&/^[\w-]+\.html(\?[^#]*)?(#.*)?$/.test(f))return f;}catch(e){}try{const r=document.referrer&&new URL(document.referrer);if(r&&r.origin===location.origin&&!/watch\.html/.test(r.pathname))return r.pathname.replace(/^\//,'')+r.hash;}catch(e){}return 'home.html';}
function mountVideo(){const b=$('#vbox');if(E&&b&&E.v.parentNode!==b)E.mount(b);}
// languages YouTube can translate captions into, the most spoken first
const TRL=[['en','English'],['hi','Hindi'],['bn','Bengali'],['mr','Marathi'],['te','Telugu'],['ta','Tamil'],['gu','Gujarati'],['ur','Urdu'],['kn','Kannada'],['ml','Malayalam'],['pa','Punjabi'],['es','Spanish'],['pt','Portuguese'],['fr','French'],['de','German'],['it','Italian'],['ar','Arabic'],['ru','Russian'],['uk','Ukrainian'],['tr','Turkish'],['id','Indonesian'],['vi','Vietnamese'],['th','Thai'],['ja','Japanese'],['ko','Korean'],['zh-Hans','Chinese (Simplified)'],['zh-Hant','Chinese (Traditional)'],['nl','Dutch'],['pl','Polish'],['sv','Swedish'],['fa','Persian'],['he','Hebrew'],['el','Greek'],['ne','Nepali'],['si','Sinhala'],['sw','Swahili']];
if(window.GTLang&&GTLang.on)TRL.unshift(...TRL.splice(TRL.findIndex(x=>x[0]===GTLang.cur),1));   // the reader's own language first
const trName=c=>(TRL.find(x=>x[0]===c)||[c,c])[1];
function capList(){const c=W.caps.filter(x=>!x.tr),mine=c.filter(x=>!x.auto),auto=c.filter(x=>x.auto&&/^en/.test(x.lang)).slice(0,1);return [...mine.slice(0,12),...auto];}
function capName(k){const c=W.caps.find(x=>x.key===k);return c?c.name+(c.auto?' (auto)':''):'Off';}
function audName(){const a=E&&E.curA();return a?a.name+(a.original?' · original':''):'Original';}
function tgBuild(){TG.length=0;let cur=null;for(const [a,,x] of CUES){if(!cur)cur={t:a,x:x};else cur.x+=' '+x;if(/[.!?]["”’)]?$/.test(x)||cur.x.length>120){TG.push(cur);cur=null}}if(cur)TG.push(cur);}
// a translation joins the video's list of captions, then loads
function trCap(k,quiet){if(k.startsWith('t-')&&!W.caps.some(c=>c.key===k))W.caps.push({key:k,lang:k.slice(2),name:trName(k.slice(2))+' (auto-translated)',auto:true,tr:1});loadCap(k,quiet);}
function loadCap(k,quiet){fetch(`/api/cues/${W.id}/${encodeURIComponent(k)}`).then(r=>r.json()).then(c=>{if(!Array.isArray(c))throw 0;CUES.splice(0,CUES.length,...c.map(x=>[+x[0],+x[1],String(x[2])]));W.cap=k;W.capWant='';tgBuild();LM=null;lastCue=-2;lastTg=-1;if(ST.panel==='transcript')mountPanel('transcript');}).catch(()=>{W.capWant='';if(!quiet)ptoast('Those captions didn’t load')});}
function engineStart(){
  Object.assign(EP,{quality:ST.quality==='audio'||ST.quality==='auto'?'auto':String(ST.quality),audioOnly:ST.quality==='audio',vol:ST.vol,muted:ST.muted,level:ST.level,silence:ST.silence,voice:ST.voice,loud:SH.set.loud!==0});
  E=new GTEngine.Engine({id:W.id,t:W.t},GT_SRC);
  E.on('state',()=>{if(ST.playing!==E.want){ST.playing=E.want;setPlayIcon();if(ST.playing){ST.started=true;PL.classList.remove('idle');}}wtSend();});
  E.on('started',()=>{ST.started=true;PL.classList.remove('idle');});
  E.on('started',()=>{everPlayed=true;});
  E.on('started',()=>{if(window.__gtPre)return;window.__gtPre=1;setTimeout(()=>(window.requestIdleCallback||(f=>setTimeout(f,0)))(preBehind,{timeout:4000}),5000);});
  E.on('ended',()=>{everPlayed=true;if(ST.loop){E.seek(0);E.play();return;}ST.playing=false;setPlayIcon();ST.t=D;saveProg();onEnd();});
  E.on('wait',on=>{if(PL)PL.classList.toggle('is-wait',!!on&&ST.playing);});
  E.on('blocked',()=>{ST.playing=false;setPlayIcon();showCtl();});
  E.on('toast',t=>ptoast(t));
  E.on('error',err=>{PL.classList.remove('is-wait');const now=Date.now();if(now-ERR.at>60000)ERR.n=0;ERR.at=now;ERR.n++;ERR.msg=err&&err.message||'network problem';if(ERR.n>3){playFail();return;}ptoast('The video stopped: '+ERR.msg+'. Trying again…');const t=E.t;setTimeout(()=>fetch('/api/play/'+W.id+'?fresh=1').then(r=>r.json()).then(s=>{if(s.error)throw new Error(s.error);Object.assign(GT_SRC,s);E.src=GT_SRC;E.load(t);if(ST.playing)E.play();}).catch(e=>{ERR.msg=e&&e.message||ERR.msg;if(ERR.n>=3)playFail();}),700*ERR.n);});
  E.setRate(ST.rate);E.load(ST.t||0);mountVideo();
  // nothing playing after 9 s: the saved stream addresses may have stopped working (a new network, or YouTube refused
  // them), so ask once for fresh ones instead of waiting out every retry
  setTimeout(()=>{if(everPlayed||!ST.playing||!E||GT_SRC.offline||GT_SRC.isLive)return;const t=E.t||ST.t||0;fetch('/api/play/'+W.id+'?fresh=1').then(r=>r.json()).then(s=>{if(s.error||everPlayed)return;Object.assign(GT_SRC,s);E.src=GT_SRC;E.load(t);if(ST.playing)E.play();}).catch(()=>{});},9000);
  if('mediaSession' in navigator){try{navigator.mediaSession.metadata=new MediaMetadata({title:W.t,artist:W.ch,artwork:[{src:FRB,sizes:'480x360',type:'image/jpeg'}]});
    [['play',()=>setPlaying(true)],['pause',()=>setPlaying(false)],['seekbackward',()=>seekBy(-10)],['seekforward',()=>seekBy(10)],['nexttrack',()=>openVideo(nextId())]].forEach(([a,f])=>navigator.mediaSession.setActionHandler(a,f));}catch(e){}}
}
document.addEventListener('visibilitychange',()=>{if(document.hidden){saveProg();if(!window.GTNative&&!window.__gtNav&&ST.autoPip&&ST.playing&&E&&(E.v.getAttribute('src')||E.v.currentSrc)&&document.pictureInPictureEnabled&&!document.pictureInPictureElement)E.v.requestPictureInPicture().catch(()=>{});}});
const WT={peer:null,conns:[],code:'',host:false,err:'',applying:0,last:null,tries:0};
function wtLoad(){if(window.Peer)return Promise.resolve();return new Promise((res,rej)=>{const s=document.createElement('script');s.src='vendor/peerjs.min.js';s.onload=res;s.onerror=()=>rej(new Error('Couldn’t load the connection library.'));document.head.appendChild(s);});}
function wtDraw(){if(ST.panel==='together')mountPanel('together');}
async function wtStart(code,asHost){
  wtLeave();WT.err='';ST.room=code||'…';wtDraw();
  try{await wtLoad();}catch(e){WT.err=e.message;ST.room='';wtDraw();return;}
  WT.host=!code||!!asHost;WT.code=code||Math.random().toString(36).slice(2,8).toUpperCase().replace(/[O0]/g,'X');ST.room=WT.code;
  const p=WT.peer=new window.Peer(WT.host?'genretube-'+WT.code:undefined);
  p.on('open',()=>{WT.tries=0;if(!WT.host)wtConn(p.connect('genretube-'+WT.code,{reliable:true}));wtDraw();});
  p.on('connection',wtConn);
  p.on('error',e=>{if(e.type==='unavailable-id'&&asHost&&WT.tries++<5){setTimeout(()=>wtStart(code,true),2500);return;}if(e.type==='peer-unavailable'&&!WT.host&&WT.tries++<6){setTimeout(()=>{if(WT.peer===p)wtConn(p.connect('genretube-'+WT.code,{reliable:true}));},2500);return;}WT.err=e.type==='peer-unavailable'?'No room with that code.':e.type==='unavailable-id'?'That code is taken. Start again.':'Connection problem ('+(e.type||e.message)+').';ST.room='';wtDraw();});
  wtDraw();
}
function wtConn(c){c.on('open',()=>{WT.conns.push(c);wtDraw();if(WT.host)wtSend(true);ptoast(WT.host?'Someone joined':'Joined the room');});c.on('data',m=>wtRecv(m,c));c.on('close',()=>{WT.conns=WT.conns.filter(x=>x!==c);wtDraw();if(!WT.host&&WT.peer&&WT.tries++<6)setTimeout(()=>{if(WT.peer&&!WT.conns.length)wtConn(WT.peer.connect('genretube-'+WT.code,{reliable:true}));},2500);});}
function wtLeave(){if(WT.peer){try{WT.peer.destroy();}catch(e){}}Object.assign(WT,{peer:null,conns:[],code:'',host:false,err:''});ST.room='';}
function wtSend(force){if(!WT.conns.length||!E)return;const m={k:'st',id:W.id,t:E.t,p:E.want,r:E.rate,sent:Date.now()},L=WT.last;if(!force&&L&&Date.now()<WT.applying&&L.id===m.id&&L.p===m.p&&L.r===m.r&&Math.abs(L.t-m.t)<2)return;WT.conns.forEach(c=>c.open&&c.send(m));}
function wtRecv(m,from){if(!m||m.k!=='st'||typeof m.id!=='string'||!/^[\w-]{11}$/.test(m.id)||!isFinite(m.t)||m.t<0||m.t>86400||!isFinite(m.r)||m.r<.25||m.r>4||!isFinite(m.sent))return;m={k:'st',id:m.id,t:+m.t,p:!!m.p,r:+m.r,sent:+m.sent};if(WT.host)WT.conns.forEach(c=>c!==from&&c.open&&c.send(m));WT.applying=Date.now()+900;const t=m.t+(m.p?Math.min(3,Math.max(0,(Date.now()-m.sent)/1000)):0);WT.last={id:m.id,p:m.p,r:m.r,t};
  if(m.id!==W.id){saveProg();location.href='watch.html?v='+m.id+'&room='+encodeURIComponent(WT.code);return;}
  if(Math.abs(E.t-t)>1.2){ST.t=t;E.seek(t);}if(E.rate!==m.r&&!ST.hold){ST.rate=m.r;E.setRate(m.r);}if(m.p&&!ST.playing)setPlaying(true);else if(!m.p&&ST.playing)setPlaying(false);}
setInterval(()=>{if(WT.host&&E&&E.want)wtSend(true);},4000);
// chapters that arrive after the page is up go into the player that is there. Drawing the whole page again made a new
// player without its full screen: held sideways, the upright layout then filled the wide screen (the picture far too big)
function lateChapters(){
  const tr=$('#trk');if(!tr)return;
  tr.innerHTML=CH.map((c,i)=>seg(i)).join('');SEGS=$$('#trk .seg').map(el=>({el,pl:el.querySelector('.pl'),f:-1}));
  $$('.pill[data-panel=chapters],.chp').forEach(b=>{b.hidden=false;b.style.display='';});
  CHN.textContent=CH[chAt(ST.t)][1];lastT=-1;lastCh=-1;
  if(GROUP.includes(ST.panel))mountPanel(ST.panel);
}
function latePeak(){const c=$('.pill[data-panel=chapters]');if(c&&W.heat.length&&!$('.pill[data-k=peak]'))c.insertAdjacentHTML('beforebegin',`<button class="pill" data-k="peak" title="Jump to most replayed">${I('peak')}<span>Peak</span></button>`);}
// chapters, likes and the heatmap can arrive after the page is up
window.gtLate=x=>{
  let ch=(x.chapters||[]).map(c=>[Math.round(c.start||0),c.title||'']).filter(c=>c[1]),re2=false;
  // the upload date often comes after the page is drawn (the page waits only 120 ms for it): draw it in place
  if(x.upload_date&&!W.pub&&/^\d{8}$/.test(x.upload_date)){W.pub=x.upload_date.replace(/(\d{4})(\d\d)(\d\d)/,'$1-$2-$3');if(x.upload_at)W.at=+x.upload_at;if($('#dbox'))renderDbox();const wm=$('.wmeta'),en=e=>window.GTLang?GTLang.src(e):e.textContent;if(wm&&!/ago|today|yesterday/.test(en(wm)))wm.firstChild.textContent=en(wm.firstChild).replace(/views/,'views · '+agoV(W));}
  if(typeof x.summary==='string'&&x.summary&&!W.aisum){W.aisum=x.summary;if($('#dbox')&&ST.descOpen)renderDbox();if(ST.panel==='desc')mountPanel('desc');}
  if(x.likes&&!W.likes){W.likes=+x.likes;const l=$('.lk');if(l)l.outerHTML=lkHTML();}
  if(Array.isArray(x.heatmap)&&x.heatmap.length&&!W.heat.length&&x.heatmap.every(v=>typeof v==='number'&&isFinite(v))){W.heat=x.heatmap;const hp=$('.heat path');if(hp)hp.setAttribute('d',heatPath());latePeak();}
  if(ch.length>1&&!W.hasCh){CH.splice(0,CH.length,...ch);W.hasCh=true;re2=true;}
  if(x.comments&&!W.ncomments){W.ncomments=+x.comments;CM.count=W.ncomments.toLocaleString('en');}
  if(re2){lateChapters();const cw=$('#cmw');if(cw&&!ST.cmOpen)cw.innerHTML=cmBlock();}
};
/* ---------- the videos watched this session, newest last: Previous and a swipe right go back one ---------- */
const VSTACK=(()=>{let a=[];try{a=JSON.parse(sessionStorage.getItem('gt.vstack')||'[]');}catch(e){}if(!Array.isArray(a))a=[];if(a[a.length-1]!==W.id)a.push(W.id);a=a.slice(-50);try{sessionStorage.setItem('gt.vstack',JSON.stringify(a));}catch(e){}return a;})();
function prevVideo(){if(VSTACK.length<2)return false;VSTACK.pop();const p=VSTACK[VSTACK.length-1];try{sessionStorage.setItem('gt.vstack',JSON.stringify(VSTACK));}catch(e){}openVideo(p);return true;}
/* ---------- a video that keeps failing: say so, offer a way out ---------- */
const ERR={n:0,at:0,msg:''};
function playFail(){if(!PL||$('#pfail'))return;ST.playing=false;setPlayIcon();const d=document.createElement('div');d.id='pfail';d.className='pfail';d.innerHTML=`<div><b>This video keeps stopping</b><p>${esc(ERR.msg)}</p><div class="bt"><button class="btn sm w" data-pfretry>Try again</button>${nextId()?'<button class="btn sm" data-pfnext>Play next</button>':''}${window.GTNative&&GTNative.openExternal?'<button class="btn sm" data-pfyt>Open in YouTube</button>':''}</div></div>`;d.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;e.stopPropagation();if('pfretry' in b.dataset){d.remove();ERR.n=0;const t=E.t;fetch('/api/play/'+W.id+'?fresh=1').then(r=>r.json()).then(s=>{if(s.error)throw new Error(s.error);Object.assign(GT_SRC,s);E.src=GT_SRC;E.load(t);setPlaying(true);}).catch(er=>{ERR.msg=er&&er.message||ERR.msg;ERR.n=4;playFail();});}else if('pfnext' in b.dataset)openVideo(nextId());else if('pfyt' in b.dataset)GTNative.openExternal('https://www.youtube.com/watch?v='+W.id+(E&&E.t>5?'&t='+Math.floor(E.t)+'s':''));});PL.appendChild(d);}
/* ---------- start ---------- */
render();
if(!window.GTNative&&!(history.state&&history.state.w))history.pushState({w:1},'');atWatch=true;
// Android Back: close what is open (sheets, panels and the reader keep their own history entries), then shrink
// into the mini player; false lets the app go back to the previous page
window.GT_BACK=()=>{
  // player closed: back belongs to the page that stayed. Its own sheets and screens first; then the history it made
  // since; at its first screen, skip this watch page's own entry so that page doesn't load a second time
  if(ST.closed){let w=null;try{w=$('#bf').contentWindow;}catch(e){}
    try{if(w&&w.GT_BACK&&w.GT_BACK())return true;}catch(e){}
    if(history.length>BF.closedLen||BF.loads>BF.loads0)return false;
    if(history.length>2){history.go(-2);return true;}return false;}
  if(sheetOn||RV.hist.length||(ST.panel&&panelHist)){history.back();return true;}if(ST.panel){closePanel();return true;}if(ST.fs){setFS(false);return true;}if(!ST.mini){atWatch=false;minimize();return true;}
  // the mini player over the page this video came from, and nothing open on it: Back leaves the two together, to the
  // page before (the app used to load that same page again under a fade, and one more Back was needed to leave).
  // Pages opened under the player go back one by one first, as before.
  try{const w=$('#bf').contentWindow;if(w.GT_BACK&&w.GT_BACK())return true;}catch(e){}
  try{const w=$('#bf').contentWindow,L=w.location,u=L.pathname.split('/').pop()+L.search+L.hash,s=backTo();
    const same=u===s||(!s.includes('#')&&u.split('#')[0]===s);
    const open=(w.history.state&&Object.keys(w.history.state).length)||w.document.querySelector('.sheet.on,.scrim.on,dialog[open]');
    if(same&&!open)return 'skip:'+s;}catch(e){}
  return false;};
requestAnimationFrame(()=>{measure();requestAnimationFrame(tick);});
(function startPlayback(){
  const h=SH.hist.find(x=>x.id===W.id),at=T0||(SH.set.resume!==0&&h&&h.p<.95&&h.t>20?h.t-2:0);
  ST.t=at;if(at){ST.started=true;PL.classList.remove('idle');}
  engineStart();setPlaying(true);
  if(at&&!T0)ptoast('Resumed from '+clock(at),()=>seek(0));
  if(ST.cc){if(W.capWant)trCap(W.capWant,1);setCC(true);}
  const q=new URLSearchParams(location.search);if(ROOM0)wtStart(ROOM0,q.get('host')==='1');
})();
(function(){let fs=null;try{fs=sessionStorage.getItem('gt.fs');sessionStorage.removeItem('gt.fs');}catch(e){}if(fs==='1')setTimeout(()=>setFS(true),0);else if(window.GTNative&&GTNative.fs)GTNative.fs(false);})();
if(document.fonts)document.fonts.ready.then(()=>measure());
new ResizeObserver(()=>measure()).observe(PL);


/* ===================== Read under the video (design D) =====================
   Three depths, and the video stays the main thing:
   Peek    tap a link for a small card; the video keeps playing.
   Skim    the article sits in the panel under the playing video.
   Detail  the article takes the screen; the video drops into a mini player and pauses (a setting).
   Back goes up one level at a time. Every article keeps your place. Highlights go to this video's
   notes with the time in the video, and passages the video quotes get a "said at" chip. */
P.hl='<path d="M7 15.5 11.2 4h1.6L17 15.5M8.6 11.2h6.8"/><path d="M4 20h16" stroke-width="3"/>';
P.copy='<rect x="8.5" y="8.5" width="11.5" height="11.5" rx="2"/><path d="M15.5 8.5v-3a1.5 1.5 0 0 0-1.5-1.5H5.5A1.5 1.5 0 0 0 4 5.5V14a1.5 1.5 0 0 0 1.5 1.5h3"/>';
P.expand='<path d="M14 4h6v6M10 20H4v-6M20 4l-7 7M4 20l7-7"/>';

const RAPI='';
const RVF={lit:'"Literata",Georgia,serif',inter:'"Inter",system-ui,sans-serif',atk:'"Atkinson Hyperlegible","Inter",sans-serif'};
const RVLH={t:1.5,n:1.7,l:1.9};
const RVTH={dark:'Dark',black:'Black',sepia:'Sepia'};
const RVCV=['#34405a','#46395a','#2f4a40','#5a3e30','#4a4630','#2e4a54','#58303e','#3d4a2e'];
/* how each topic is said in this video (comes with the topics, like the rest of rdata) */
const RVAL={};
const RVT=RT.topics,RVI=Object.fromEntries(RVT.map((t,i)=>[t.t,i]));
const RV={mode:'',view:'art',art:null,want:'',err:'',stack:[],hist:[],deepStack:0,auto:false,reuse:false,pk:null,pkN:0,sum:{},q:'',qN:0,
  selR:null,selBody:null,selTxt:'',noteR:null,noteBody:null,clean:{},said:{},mT:0,svT:0,tk:0,lastSec:-1,goHl:'',hovT:0,lastY:0,
  pref:{size:0,font:'lit',theme:'dark',sp:'n',pause:true,side:true},pos:{},hl:{},later:[],read:{}};
try{for(const k of ['pref','pos','hl','later','read']){const v=JSON.parse(localStorage.getItem('gt.rv.'+k)||'null');if(!v)continue;if(k==='pref')Object.assign(RV.pref,v);else RV[k]=v;}}catch(e){}
const rvStore=()=>{try{for(const k of ['pref','pos','hl','later','read'])localStorage.setItem('gt.rv.'+k,JSON.stringify(RV[k]));}catch(e){}};
const rvSaveSoon=()=>{clearTimeout(RV.svT);RV.svT=setTimeout(rvStore,700);};

/* ---------- helpers ---------- */
const rvHash=s=>{let h=7;for(const c of String(s))h=(h*31+c.charCodeAt(0))>>>0;return h;};
const rvURL=u=>!u?'':String(u).startsWith('//')?'https:'+u:String(u);
const rvDiag=u=>/\.svg[/.]/i.test(u||'');
const rvBig=u=>String(u).replace(/\/(\d+)px-([^/?#]+)/,(m,w,f)=>+w<960?`/960px-${f}`:m);
const rvStrip=h=>String(h||'').replace(/<[^>]+>/g,'').replace(/&nbsp;/g,' ').replace(/&amp;/g,'&').replace(/&quot;/g,'"').replace(/&#0?39;/g,"'").replace(/&lt;/g,'<').replace(/&gt;/g,'>');
const rvClip=(s,n)=>{s=String(s||'').replace(/\s+/g,' ').trim();return s.length>n?s.slice(0,n).replace(/\s+\S*$/,'')+'…':s;};
const rvCap=s=>s?String(s).charAt(0).toUpperCase()+String(s).slice(1):'';
const rvMin=w=>Math.max(1,Math.round(w/230));
const rvLocal=t=>{if(!t)return null;if(RA[t])return RA[t];const l=String(t).toLowerCase().replace(/_/g,' ');const k=Object.keys(RA).find(x=>x.toLowerCase()===l);return k?RA[k]:null;};
const rvTopic=t=>RVI[t]!=null?RVT[RVI[t]]:null;
const rvLede=a=>{for(const m of String(a.html).matchAll(/<p[^>]*>([\s\S]*?)<\/p>/g)){const t=rvStrip(m[1]).replace(/\s+/g,' ').trim();if(t.length>40)return t;}return '';};
const rvFine=()=>matchMedia('(hover:hover) and (pointer:fine)').matches;
const rvSize=()=>RV.pref.size||(wide()?20:18);
const rvF=t=>{const p=RV.pos[t];return p&&p.f?p.f:0;};
const rvLeftTxt=(t,m)=>{const f=rvF(t);return f>.97?'Finished':f>.02?`${Math.max(1,Math.round(m*(1-f)))} min left`:`${m} min read`;};
function rvProg(t){const f=rvF(t);return f>.97?`<i class="rv-ck" title="Finished">${I('check')}</i>`:f>.02?`<i class="rv-pr"><i style="width:${Math.round(f*100)}%"></i></i>`:'';}
function rvCover(t,thumb,cls,big){
  const u=rvURL(thumb);
  return `<span class="rv-cv ${cls}${u?(rvDiag(u)?' is-diag':''):' is-type'}" style="--cv:${RVCV[rvHash(t)%RVCV.length]}" aria-hidden="true">${u?`<img src="${esc(u)}" alt="" loading="lazy" onerror="rvCvErr(this)">`:''}<span class="rv-cvt">${esc(big?t:String(t).replace(/^(the|a|an)\s+/i,'').charAt(0).toUpperCase())}</span></span>`;
}
function rvCvErr(im){const c=im.parentNode;c.classList.remove('is-diag');c.classList.add('is-type');im.remove();}
function rvImgErr(im){if(im.dataset.fb){const f=im.dataset.fb;im.dataset.fb='';im.src=f;return;}(im.closest('figure')||im).classList.add('is-gone');}
async function rvFetch(u){const c=new AbortController(),tm=setTimeout(()=>c.abort(),7000);try{const r=await fetch(u,{signal:c.signal});if(!r.ok)throw new Error('HTTP '+r.status);return await r.json();}finally{clearTimeout(tm);}}
function rvSnack(t,label,fn){snack(t,fn);const b=$('#snack button');if(b&&fn)b.textContent=label;}
function rvSheet(html,anchor,kind,mode){const s=$('#snack');if(s)s.classList.remove('on');openSheet(html,anchor,mode);$('#sheet').dataset.kind=kind;}   // a sheet never sits under the snackbar
function rvCopy(t){const ok=()=>say('Copied'),no=()=>say('Couldn’t copy here');try{navigator.clipboard.writeText(t).then(ok,no);}catch(e){no();}}

/* ---------- where things are said in the video ---------- */
const rvCleanQ=s=>String(s).replace(/^\s*-\s*/,'').replace(/\s+-\s+/g,' ').replace(/\((?:\w+ )?laughs?\)|\(\w+ laughs\)/gi,'').replace(/\s{2,}/g,' ').trim();
function rvAlias(t){if(RVAL[t])return new RegExp(RVAL[t],'i');const b=String(t).replace(/\s*\([^)]*\)\s*/g,' ').trim();return b.length<4?null:new RegExp('\\b'+reEsc(b).replace(/\s+/g,'\\s+')+'\\b','i');}
function rvSaid(t){if(RV.said[t])return RV.said[t];const re=rvAlias(t),L=[];if(re)for(const g of TG)if(re.test(g.x))L.push([Math.floor(g.t),rvCleanQ(g.x)]);return RV.said[t]=L;}
let RVQ=null;
const rvWords=s=>String(s).toLowerCase().replace(/[‘’]/g,"'").match(/[a-z0-9']+/g)||[];
function rvQuoteAt(text){   // is this passage said in the video? Five words in a row, several times over
  if(!RVQ){RVQ=new Map();const f=[];for(const g of TG)for(const w of rvWords(rvCleanQ(g.x)))f.push([w,g.t]);for(let i=0;i+5<=f.length;i++){const k=f.slice(i,i+5).map(x=>x[0]).join(' ');if(!RVQ.has(k))RVQ.set(k,f[i][1]);}}
  const w=rvWords(text),n=w.length-4;if(n<1)return null;let hit=null,c=0;
  for(let i=0;i<n;i++){const t=RVQ.get(w.slice(i,i+5).join(' '));if(t!=null){c++;if(hit==null)hit=t;}}
  return c>=Math.min(3,n)&&c/n>=.4?Math.floor(hit):null;
}

/* ---------- where the video explains a passage: one-minute stretches of the transcript, compared by their telling words ---------- */
const RVSTOP=new Set('the a an and or but if of to in on at by for with from as is are was were be been being it its this that these those there their they them he his she her we our you your i me my not no so than then too very can could would should will just also into about over after before more most other some such only own same both each few all any how what when where which who whom why while because until again further once here up down out off under above below between through during against among within without per via upon may might must shall do does did doing have has had having one two three said says say like get got make made well much many even still ever every yet thus hence however although though whether either neither whose itself himself herself themselves let lot gonna yeah okay right know think thing things really going want see way actually people something mean kind sort time look come take go goes went put used use called call new first second another example case cases ways often since given based known part term terms instead rather'.split(' '));
const rvStem=w=>{w=w.replace(/'s?$/,'').replace(/(xes|ches|shes|sses)$/,m=>m.slice(0,-2)).replace(/ies$/,'y').replace(/([^s])s$/,'$1');return w.length>6?w.slice(0,6):w;};
const rvToks=s=>(String(s).toLowerCase().replace(/[‘’]/g,"'").replace(/\$?1,000,000\b/g,' million ').replace(/\$?1,000\b/g,' thousand ').match(/[a-z][a-z']+/g)||[]).filter(w=>w.length>2&&!RVSTOP.has(w)).map(rvStem).filter(w=>!RVSTOP.has(w));
const rvTf=L=>{const m=new Map();for(const w of L)m.set(w,(m.get(w)||0)+1);return m;};
let RVW=null;
function rvWin(){
  if(RVW)return RVW;
  const W=[],end=TG.length?TG[TG.length-1].t+10:0;
  for(let a=0;a<end;a+=15){const gs=TG.filter(g=>g.t>=a&&g.t<a+60);if(gs.length)W.push({t:Math.floor(gs[0].t),tf:rvTf(rvToks(gs.map(g=>g.x).join(' ')))});}
  const df=new Map();for(const w of W)for(const k of w.tf.keys())df.set(k,(df.get(k)||0)+1);
  const idf=k=>Math.log((W.length+1)/((df.get(k)||0)+1));
  const vec=m=>{const v=new Map();let n=0;for(const [k,c] of m){const x=(1+Math.log(c))*idf(k);v.set(k,x);n+=x*x;}return {v,n:Math.sqrt(n)};};
  W.forEach(w=>Object.assign(w,vec(w.tf)));
  return RVW={W,vec};
}
function rvMatch(txt){   // a time only when one stretch clearly fits: similar enough, ahead of the rest, on several shared words
  const {W,vec}=rvWin(),sv=vec(rvTf(rvToks(txt)));if(!sv.n||!W.length)return null;
  const sc=W.map(w=>{let d=0,n=0;for(const [k,x] of sv.v){const y=w.v.get(k);if(y){d+=x*y;n++;}}return {s:d/(sv.n*w.n||1),t:w.t,n};}).sort((x,y)=>y.s-x.s);
  const b=sc[0],b2=sc.find(x=>Math.abs(x.t-b.t)>120),r=b2&&b2.s?b.s/b2.s:9;
  return b.s>=.1&&r>=1.3&&b.n>=6?b.t:null;
}

/* ---------- an article, cleaned for a phone once and kept ---------- */
const RVJUNK=/^(notes?|references?|sources|citations|bibliography|further reading|external links|see also|footnotes|works cited|notes and references|references and notes|explanatory notes|general (and cited )?(references|sources))$/i;
function rvClean(a){
  if(RV.clean[a.title])return RV.clean[a.title];
  const doc=document.implementation.createHTMLDocument(''),b=doc.createElement('div'),q=s=>[...b.querySelectorAll(s)];
  b.innerHTML=String(a.html).replace(/\(\s*[;,]\s*/g,'(').replace(/\s*\(\s*\)/g,'');
  [...b.childNodes].forEach(n=>{if((n.nodeType===3&&n.data.trim())||n.nodeName==='BR')n.remove();});
  q(':scope > h2,:scope > h3').forEach(h=>{
    if(!h.isConnected)return;const nm=h.textContent.trim()||(h.id||'').replace(/^w-/,'').replace(/_/g,' ');
    if(!RVJUNK.test(nm))return;const lv=+h.tagName[1];let n=h.nextElementSibling;h.remove();
    while(n&&!(/^H[1-6]$/.test(n.tagName)&&+n.tagName[1]<=lv)){const x=n.nextElementSibling;n.remove();n=x;}
  });
  q(':scope > li').forEach(n=>n.remove());
  q('ul,ol').forEach(l=>{const it=[...l.children];if(it.length&&it.every(li=>li.querySelector('cite')))l.remove();});
  q('dd > math').forEach(m=>{const d=m.parentElement;if(d.textContent.length-m.textContent.length<=3)m.setAttribute('display','block');});
  q('p,h2,h3,h4').forEach(p=>{if(!p.textContent.trim()&&!p.querySelector('img,math'))p.remove();});
  q(':scope > h2,:scope > h3').forEach(h=>{if(!h.textContent.trim())h.textContent=(h.id||'').replace(/^w-/,'').replace(/_/g,' ');});
  q('[id]').forEach(x=>x.removeAttribute('id'));
  q('img').forEach(im=>{const s=rvURL(im.getAttribute('src'));if(!s){(im.closest('figure')||im).remove();return;}if(rvDiag(s))im.classList.add('is-diag');const big=rvBig(s);im.setAttribute('src',big);if(big!==s)im.dataset.fb=s;im.setAttribute('loading','lazy');im.setAttribute('decoding','async');im.setAttribute('alt',im.getAttribute('alt')||'');im.setAttribute('onerror','rvImgErr(this)');});
  q('a[href]').forEach(x=>{if(x.dataset.wiki===undefined&&/^https?:/i.test(x.getAttribute('href'))){x.target='_blank';x.rel='noopener';}});
  const lede=[...b.children].find(e=>e.tagName==='P'&&e.textContent.trim().length>40);
  if(lede){
    lede.classList.add('rv-lede');
    const facts=(a.facts||[]).map(([k,v])=>[k,String(v).replace(/\s*\(\d{4}-\d{2}-\d{2}\)\s*/g,' ').replace(/\s*;\s*/g,' · ').replace(/\s{2,}/g,' ').trim()]).filter(x=>x[0]&&x[1]);
    if(facts.length)lede.insertAdjacentHTML('afterend',`<aside class="rv-facts"><dl>${facts.map(([k,v])=>`<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl></aside>`);
  }
  const K=[...b.children],secs=[{name:'Beginning',lvl:2,i0:0,w:0,t:null}],cw=[],secOf=[];let tw=0;
  K.forEach((el,i)=>{
    if(/^H[23]$/.test(el.tagName)){secs.push({name:el.textContent.trim(),lvl:+el.tagName[1],i0:i,w:0,t:null});el.dataset.s=secs.length-1;}
    const w=/^(FIGURE|ASIDE)$/.test(el.tagName)?0:(el.textContent.match(/\S+/g)||[]).length;
    cw.push(tw);tw+=w;secs[secs.length-1].w+=w;secOf.push(secs.length-1);
  });
  /* which part of the video explains a section: the minute of the transcript that shares the most telling words with it */
  const own=rvTopic(a.title);if(own)secs[0].t=own.at;
  secs.forEach((s,k)=>{
    if(s.lvl!==2||(!k&&own))return;
    const i0=k?s.i0:0;let txt='';for(let i=i0;i<K.length;i++){if(i>i0&&K[i].tagName==='H2')break;txt+=' '+K[i].textContent;}
    const t=rvMatch(txt);if(t==null)return;s.t=t;
    if(k)K[s.i0].insertAdjacentHTML('beforeend',`<button class="rv-tc rv-htc" data-rvwatch="${t}" data-tl="${clock(t)}" aria-label="Explained at ${clock(t)} in the video">${I('play')}</button>`);
  });
  return RV.clean[a.title]={html:b.innerHTML,secs,cw,secOf,tw};
}

/* ---------- pieces ---------- */
function rvHead(a){
  const tp=rvTopic(a.title),img=rvURL(a.image),said=tp?null:rvSaid(a.title)[0];
  const chip=tp?`<button class="rv-tc" data-rvwatch="${tp.at}">${I('play')}Comes up at ${clock(tp.at)}</button>`:said?`<button class="rv-tc" data-rvwatch="${said[0]}">${I('play')}Said at ${clock(said[0])}</button>`:'';
  return `<header class="rv-hd${img&&rvDiag(img)?' is-flat':''}">${img?`<figure class="rv-lead"><img src="${esc(rvBig(img))}" data-fb="${esc(img)}" alt=""${rvDiag(img)?' class="is-diag"':''} onerror="rvImgErr(this)"></figure>`:''}<h1 class="rv-h1">${esc(a.title)}</h1>${a.desc?`<p class="rv-dsc">${esc(rvCap(a.desc))}</p>`:''}<p class="rv-mt"><span>${a.minutes||rvMin(a.words||0)} min read · Wikipedia</span>${chip}</p></header>`;
}
function rvLic(a){return `<p class="rv-lic">${esc(a.license||'Text from Wikipedia, CC BY-SA 4.0')}${a.url?` · <a href="${esc(a.url)}" target="_blank" rel="noopener">Open on Wikipedia</a>`:''}</p>`;}
function rvNext(title){const i=RVI[title];if(i!=null)for(let k=i+1;k<RVT.length;k++)if(rvF(RVT[k].t)<.97)return RVT[k];return RVT.find(t=>t.t!==title&&rvF(t.t)<.97)||null;}
function rvMore(title,nx){const tp=rvTopic(title),at=tp?tp.at:ST.t;return RVT.filter(t=>t.t!==title&&(!nx||t.t!==nx.t)).sort((x,y)=>((rvF(x.t)>=.97)-(rvF(y.t)>=.97))||Math.abs(x.at-at)-Math.abs(y.at-at)).slice(0,3);}
function rvNextCard(nx){return `<button class="rv-nx" data-rvnx="${esc(nx.t)}">${rvCover(nx.t,nx.thumb,'rv-nxc')}<span class="rv-nxt"><small>Next from this video · comes up at ${clock(nx.at)}</small><b>${esc(nx.t)}</b><i>${esc(rvCap(nx.desc||''))}</i><em>${rvLeftTxt(nx.t,nx.minutes||1)}</em></span></button>`;}
function rvEndStats(a){const s=Math.round((RV.read[a.title]||0)/60),h=(RV.hl[a.title]||[]).length,L=[];if(s>=1)L.push(`You read for ${s} minute${s===1?'':'s'}`);if(h)L.push(`${h} highlight${h===1?'':'s'} saved to Notes`);return L.join(' · ')||'Written by Wikipedia’s volunteer editors';}
function rvEndHTML(a){
  const nx=rvNext(a.title),more=rvMore(a.title,nx);
  return `<section class="rv-end"><span class="rv-orn"></span><p class="rv-ek">End of article</p><h2 class="rv-eh">${esc(a.title)}</h2><p class="rv-es" id="rves">${rvEndStats(a)}</p>
  <button class="btn w rv-eb" data-rvup>${I('play')}<span id="rvet">Back to the video at ${clock(ST.t)}</span></button>
  ${nx?rvNextCard(nx):''}
  ${more.length?`<p class="rv-mh">More from this video</p>${more.map(t=>`<div class="rv-mr">${rvCover(t.t,t.thumb,'rv-mrc')}<div class="rv-mrt"><b>${esc(t.t)}</b><span>${esc(rvCap(t.desc||''))}</span></div><button class="rv-tc sm" data-rvwatch="${t.at}">${I('play')}${clock(t.at)}</button><button class="rv-hit" data-rvnx="${esc(t.t)}" aria-label="Read ${esc(t.t)}"></button></div>`).join('')}`:''}
  ${rvLic(a)}</section>`;
}
function rvStateHTML(){
  const t=RV.want||'';
  if(RV.err)return `<div class="rv-state"><b>${esc(t)}</b><span>${navigator.onLine===false?'You’re offline. The topics from this video still open.':'Couldn’t load this article right now. The topics from this video still open offline.'}</span><div class="rv-stb"><button class="btn sm" data-rvretry="${esc(t)}">Try again</button><a class="btn sm" href="https://en.wikipedia.org/wiki/${encodeURIComponent(t.replace(/ /g,'_'))}" target="_blank" rel="noopener">${I('ext')}Wikipedia</a></div></div>`;
  return `<div class="rv-state"><span class="spin"></span><span>Opening “${esc(t)}”…</span></div>`;
}

/* ---------- the watch page: a "Read along" row ---------- */
function rvAlongCards(){return RVT.map(t=>`<button class="rv-ac rv-tx" data-rvo="${esc(t.t)}"><b>${esc(t.t)}</b><span class="rv-ad">${esc(t.desc||'')}</span><em>${t.t===RT.main?'Main topic':t.at!=null?'Comes up at '+clock(t.at):'Wikipedia'}</em><span class="rv-acw">${rvProg(t.t)}</span></button>`).join('');}
function rvAlongRefresh(){const r=$('#rvalr');if(r){const x=r.scrollLeft;r.innerHTML=rvAlongCards();r.scrollLeft=x;}}

/* ---------- skim: the Read tab under the video ---------- */
function rvRailHTML(){const cur=RV.art?RV.art.title:RV.want;return `<div class="rv-railw"><button class="rv-rc all" data-rvall aria-label="All ${RVT.length} ${RVT.length===1?'topic':'topics'} from this video">${I('list')}<span>All</span></button><span class="rv-rdv" aria-hidden="true"></span><div class="rv-rail" id="rvrail">${RVT.map(t=>`<button class="rv-rc${t.t===cur?' on':''}" data-rvo="${esc(t.t)}" aria-pressed="${t.t===cur}">${rvCover(t.t,t.thumb,'rv-rcv')}<span>${esc(t.t)}</span>${rvProg(t.t)}</button>`).join('')}</div></div>`;}
function rvSkimHTML(){
  if(!RVT.length)return `<p class="emp">${RT.done?'No Wikipedia topics found in this video.':'Finding the topics this video covers…'}</p>`;
  if(RV.view==='all')return rvAllHTML();
  if(!RV.art&&!RV.want)RV.art=rvLocal(RT.main);
  const a=RV.art,n=RV.stack.length;
  const back=n?`<button class="rv-bk" data-rvback>${I('chevL')}<span>Back to <b>${esc(RV.stack[n-1])}</b></span></button>`:'';
  if(!a)return `<div class="rv-sk">${rvRailHTML()}${back}${rvStateHTML()}</div>`;
  const m=a.minutes||1,f=rvF(a.title),left=f>.02&&f<.97?`${Math.max(1,Math.round(m*(1-f)))} min left`:`${m} min`;
  const nx=rvNext(a.title);
  return `<div class="rv-sk">${rvRailHTML()}${back}<article class="rv-art rv-skim">${rvHead(a)}<div class="rv-body" lang="en">${rvClean(a).html}</div><section class="rv-ske">${nx?rvNextCard(nx):''}${rvLic(a)}</section></article><div class="rv-gow"><button class="rv-go" data-rvdeep>${I('expand')}<span>Read in detail</span><em>${left}</em></button></div></div>`;
}
function rvAllHTML(){
  const back=RV.art?`<button class="rv-bk" data-rvallx>${I('chevL')}<span>Back to <b>${esc(RV.art.title)}</b></span></button>`:'';
  return `<div class="rv-all">${back}<div class="rv-allh"><h3>Read along</h3><p>${RVT.length} ${RVT.length===1?'topic':'topics'} from this video, in the order they come up. They come with the video, so they open offline.</p></div><label class="find rv-q">${I('search')}<input id="rvq" type="search" placeholder="Search Wikipedia" value="${esc(RV.q)}" autocomplete="off" enterkeyhint="search" aria-label="Search Wikipedia"></label><div id="rvres">${RV.q.trim()?'':rvAllList()}</div></div>`;
}
function rvAllList(){
  const later=RV.later.map(t=>rvRow(rvTopic(t)||{t,desc:(RV.sum[t]||rvLocal(t)||{}).desc||'',thumb:(RV.sum[t]||{}).thumb})).join('');
  const main=RVT.find(t=>t.t===RT.main),rest=RVT.filter(t=>t!==main).sort((x,y)=>(x.at==null?9e9:x.at)-(y.at==null?9e9:y.at));
  return `${later?`<div class="rv-lh"><b>Saved for later</b></div>${later}`:''}${main?`<div class="rv-lh"><b>Main topic</b></div>${rvRow(main,'big')}`:''}${rest.length?`<div class="rv-lh"><b>${main?'As they come up':'In this video'}</b></div><div class="rv-tline">${rest.map(t=>rvRow(t,'tl')).join('')}</div>`:''}<p class="rv-src">Picked from this video’s chapters and the words said in it, then matched to Wikipedia. Written by Wikipedia’s editors, shared under CC BY-SA 4.0.</p>`;
}
function rvRow(t,k){
  const tp=rvTopic(t.t),a=rvLocal(t.t),m=t.minutes||(a&&a.minutes)||0;
  const how=tp?(tp.t===RT.main?'Main topic':tp.src==='chapter'?tp.how:tp.n>1?`Said ${tp.n} times`:'Said once'):'';
  return `<div class="rv-row${k?' is-'+k:''}">${k==='tl'?`<span class="rv-tlw">${tp&&tp.at!=null?`<button class="rv-tl" data-rvwatch="${tp.at}" aria-label="Watch it at ${clock(tp.at)}">${clock(tp.at)}</button>`:''}</span>`:''}${rvCover(t.t,t.thumb||(a&&a.image),'rv-rwc')}<div class="rv-rwt"><b>${esc(t.t)}</b><span>${esc(rvCap(t.desc||''))}</span><span class="rv-rwm">${tp?`<button class="rv-tc sm" data-rvwatch="${tp.at}">${I('play')}${clock(tp.at)}</button>`:''}<em>${[how,m?rvLeftTxt(t.t,m):''].filter(Boolean).join(' · ')}</em></span></div><button class="rv-hit" data-rvo="${esc(t.t)}" aria-label="Read ${esc(t.t)}"></button></div>`;
}
function rvSearch(q){
  RV.q=q;const box=$('#rvres');if(!box)return;const s=q.trim(),n=++RV.qN;clearTimeout(RV.qT);
  if(!s){box.innerHTML=rvAllList();return;}
  const ql=s.toLowerCase(),loc=RVT.filter(t=>(t.t+' '+(t.desc||'')).toLowerCase().includes(ql));
  box.innerHTML=rvResHTML(loc,'wait');
  RV.qT=setTimeout(async()=>{
    let r='off';
    try{const x=await rvFetch('https://en.wikipedia.org/w/rest.php/v1/search/title?limit=8&q='+encodeURIComponent(s));r=(x.pages||[]).map(p=>({title:p.title,desc:p.description,thumb:p.thumbnail&&p.thumbnail.url}));}
    catch(e){try{const y=await rvFetch(RAPI+'/api/wiki/search?q='+encodeURIComponent(s));if(Array.isArray(y))r=y;}catch(e2){}}
    if(n!==RV.qN)return;const b=$('#rvres');if(b)b.innerHTML=rvResHTML(loc,r);
  },320);
}
function rvResHTML(loc,r){
  let h=loc.length?`<div class="rv-lh"><b>In this video</b></div>${loc.map(t=>rvRow(t)).join('')}`:'';
  h+=`<div class="rv-lh"><b>On Wikipedia</b></div>`;
  if(r==='wait')return h+`<p class="rv-wait"><span class="spin"></span>Searching…</p>`;
  if(r==='off')return h+`<p class="emp">Wikipedia search isn’t reachable right now. The topics from this video still open offline.</p>`;
  const L=r.filter(x=>x&&x.title&&!/may refer to|disambiguation|same term/i.test(x.desc||'')&&!loc.some(t=>t.t===x.title));
  return h+(L.length?L.map(x=>`<div class="rv-row">${rvCover(x.title,x.thumb,'rv-rwc')}<div class="rv-rwt"><b>${esc(x.title)}</b><span>${esc(rvCap(x.desc||''))}</span></div><button class="rv-hit" data-rvo="${esc(x.title)}" aria-label="Read ${esc(x.title)}"></button></div>`).join(''):`<p class="emp">Nothing on Wikipedia matches “${esc(RV.q.trim())}”.</p>`);
}
function rvSkSc(){if(ST.panel!=='read')return null;const host=ST.fs?$('#fsp'):wide()?$('#sidepn'):$('#pp');return host?$('#pnb',host):null;}
function rvMounted(host){
  const sc=$('#pnb',host);if(!sc)return;sc.onscroll=null;
  if(host.id==='sidepn'){   // laptop: the panel sits beside the player at the top; bring both into view
    const r=host.getBoundingClientRect(),bar=parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--bar'))||64;
    if(r.top<bar||r.top>innerHeight*.5)scrollTo({top:Math.max(0,scrollY+r.top-bar-16),behavior:'smooth'});
  }
  const rail=$('#rvrail',host);if(rail){const on=$('.rv-rc.on',rail);if(on)rail.scrollLeft=Math.max(0,on.offsetLeft-12);}
  if(RV.view!=='art'||!RV.art)return;
  rvMarkAll(sc);
  if(RV.goHl){const m=$(`mark[data-h="${RV.goHl}"]`,sc);RV.goHl='';if(m){const r=m.getBoundingClientRect(),s=sc.getBoundingClientRect();sc.scrollTop+=r.top-s.top-sc.clientHeight*.3;}else rvRestore(sc,RV.pos[RV.art.title]);}
  else rvRestore(sc,RV.pos[RV.art.title]);
  RV.lastY=sc.scrollTop;sc.onscroll=()=>rvOnScroll('skim');
}

/* ---------- your place in an article ---------- */
function rvAnchor(sc){
  const body=sc&&$('.rv-body',sc),a=RV.art;if(!body||!a)return null;const c=rvClean(a);
  const sr=sc.getBoundingClientRect(),top=sr.top+8,K=body.children;
  let i=-1;for(let k=0;k<K.length;k++){const r=K[k].getBoundingClientRect();if(!r.height)continue;if(r.top<=top)i=k;else break;}
  const atEnd=sc.scrollTop>0&&sc.scrollTop+sc.clientHeight>=sc.scrollHeight-4;
  const endEl=RV.mode==='deep'&&$('.rv-end',sc),endIn=endEl&&endEl.getBoundingClientRect().top<sr.bottom-60;
  if(i<0)return {i:-1,o:0,f:atEnd||endIn?1:0};
  const r=K[i].getBoundingClientRect(),o=clamp((top-r.top)/Math.max(1,r.height),0,1);
  const w=(i+1<c.cw.length?c.cw[i+1]:c.tw)-c.cw[i];
  const f=atEnd||endIn?1:c.tw?clamp((c.cw[i]+o*w)/c.tw,0,1):0;
  return {i,o:+o.toFixed(3),f:+f.toFixed(4)};
}
function rvRestore(sc,an){
  if(!an||an.i<0){sc.scrollTop=0;return;}
  const body=$('.rv-body',sc),el=body&&body.children[an.i];if(!el){sc.scrollTop=0;return;}
  const r=el.getBoundingClientRect(),s=sc.getBoundingClientRect();sc.scrollTop+=r.top-(s.top+8)+an.o*r.height;
}
function rvKeep(){if(!RV.art||RV.view!=='art')return;const sc=RV.mode==='deep'?$('#rvscr'):rvSkSc();if(!sc||!$('.rv-body',sc))return;const an=rvAnchor(sc);if(an){RV.pos[RV.art.title]=an;rvSaveSoon();}}
let rvScT=0;
function rvOnScroll(mode){
  if(mode==='skim'){   // the topic rail steps out of the way while you read down, and comes back when you scroll up
    const sc=rvSkSc(),rw=sc&&$('.rv-railw',sc);if(rw){const y=sc.scrollTop,dy=y-RV.lastY;RV.lastY=y;if(y<80||dy<-6)rw.classList.remove('is-up');else if(dy>6)rw.classList.add('is-up');}
  }
  if(RV.pk&&RV.pk.float)rvPkClose();if($('#rvsel.on')&&!RV.hlMenu){const s=getSelection();if(!s||s.isCollapsed)rvSelHide();}if(rvScT)return;rvScT=requestAnimationFrame(()=>{rvScT=0;rvTrack(mode);});}
function rvTrack(mode){
  const sc=mode==='deep'?$('#rvscr'):rvSkSc();if(!sc||!RV.art)return;
  const an=rvAnchor(sc);if(!an)return;RV.pos[RV.art.title]=an;rvSaveSoon();
  if(mode==='deep')rvTopInfo(an);
}
function rvSecAt(sc){   // the section being read: the last block above a line near the top third of the screen
  const a=RV.art,body=sc&&$('.rv-body',sc);if(!a||!body)return 0;
  const c=rvClean(a),line=sc.getBoundingClientRect().top+Math.min(260,sc.clientHeight*.4),K=body.children;
  let i=-1;for(let k=0;k<K.length;k++){const r=K[k].getBoundingClientRect();if(!r.height)continue;if(r.top<=line)i=k;else break;}
  return i<0?0:c.secOf[i];
}
function rvTopInfo(an){
  const a=RV.art;if(!a)return;const c=rvClean(a),m=a.minutes||rvMin(c.tw),k=rvSecAt($('#rvscr'));
  let s=c.secs[k]||c.secs[0];if(s.lvl===3)for(let j=k;j>=0;j--)if(c.secs[j].lvl===2){s=c.secs[j];break;}
  $('#rvts').textContent=an.f>=.97?`Finished · ${m} min`:`${s.name} · ${Math.max(1,Math.round(m*(1-an.f)))} min left`;
  $('#rvpg').style.transform=`scaleX(${an.f})`;
  if(wide()&&RV.lastSec!==k){RV.lastSec=k;rvSide();}
}

/* ---------- highlights ---------- */
function rvTextNodes(body){const L=[];const w=document.createTreeWalker(body,NodeFilter.SHOW_TEXT);let n,o=0;while((n=w.nextNode())){L.push([n,o]);o+=n.data.length;}return L;}
function rvOffsets(r,body){
  if(!r.intersectsNode(body))return null;const L=rvTextNodes(body);if(!L.length)return null;const last=L[L.length-1],total=last[1]+last[0].data.length;
  const pos=(c,o)=>{if(c.nodeType===3){const f=L.find(x=>x[0]===c);if(f)return f[1]+o;}const b=document.createRange();b.setStart(c,o);for(const [n,off] of L)if(b.comparePoint(n,0)<=0)return off;return total;};
  let s=body.contains(r.startContainer)?pos(r.startContainer,r.startOffset):0,e=body.contains(r.endContainer)?pos(r.endContainer,r.endOffset):total;
  const tx=body.textContent;while(s<e&&/\s/.test(tx[s]))s++;while(e>s&&/\s/.test(tx[e-1]))e--;
  const wd=ch=>/[\p{L}\p{N}'’-]/u.test(ch||'');while(s>0&&wd(tx[s-1])&&wd(tx[s]))s--;while(e<tx.length&&wd(tx[e])&&wd(tx[e-1]))e++;   // whole words
  return e>s?[s,e]:null;
}
function rvMark(body,h){
  const segs=[];for(const [n,o] of rvTextNodes(body)){const a=Math.max(h.s,o),b=Math.min(h.e,o+n.data.length);if(b>a&&n.data.slice(a-o,b-o).trim())segs.push([n,a-o,b-o]);}
  let last=null;
  for(const [n,a,b] of segs){let t=n;if(a>0)t=t.splitText(a);if(b-a<t.data.length)t.splitText(b-a);const m=document.createElement('mark');m.className='rv-hl';m.dataset.h=h.id;t.parentNode.insertBefore(m,t);m.appendChild(t);last=m;}
  if(last&&h.said!=null)last.insertAdjacentHTML('afterend',`<button class="rv-qc" data-rvwatch="${h.said}" data-tl="said at ${clock(h.said)}" aria-label="Said at ${clock(h.said)} in the video">${I('play')}</button>`);
}
function rvMarkAll(scope){const body=$('.rv-body',scope);if(!body||!RV.art)return;for(const h of RV.hl[RV.art.title]||[])rvMark(body,h);}
const rvHlFind=id=>{for(const t in RV.hl){const h=(RV.hl[t]||[]).find(x=>x.id===id);if(h)return h;}return null;};
function rvHighlight(nt){
  const r=RV.selR,body=RV.selBody,a=RV.art;if(!r||!body||!a)return;
  const off=rvOffsets(r,body);if(!off){say('Only the article text can be highlighted');return;}
  const text=body.textContent.slice(off[0],off[1]).replace(/\s+/g,' ').trim();if(!text)return;
  const said=rvQuoteAt(text),h={id:'h'+Date.now().toString(36),s:off[0],e:off[1],text,said,t:Math.floor(ST.t)};
  rvMark(body,h);(RV.hl[a.title]=RV.hl[a.title]||[]).push(h);
  ST.notes.push(nt?{t:h.t,x:nt,q:rvClip(text,420),kind:'wiki',src:a.title,hid:h.id,said}:{t:h.t,x:'“'+rvClip(text,420)+'”',kind:'wiki',src:a.title,hid:h.id,said});
  noteCounts();rvStore();
  try{getSelection().removeAllRanges();}catch(e){}rvSelHide();RV.selR=null;
  rvSnack(`${nt?'Note':'Highlight'} saved to Notes with ${clock(h.t)} in the video`,'Undo',()=>rvUnhl(h.id));
}
function rvUnhl(id){
  $$(`mark.rv-hl[data-h="${id}"]`).forEach(m=>{const n=m.nextElementSibling;if(n&&n.classList.contains('rv-qc'))n.remove();const p=m.parentNode;while(m.firstChild)p.insertBefore(m.firstChild,m);p.removeChild(m);p.normalize();});
  for(const t in RV.hl)RV.hl[t]=(RV.hl[t]||[]).filter(x=>x.id!==id);
  ST.notes=ST.notes.filter(n=>n.hid!==id);noteCounts();if(ST.panel==='notes')mountPanel('notes');rvStore();
}
function rvNoteSheet(){
  const txt=RV.selTxt;if(!txt||!RV.selR)return;RV.noteR=RV.selR;RV.noteBody=RV.selBody;rvSelHide();
  rvSheet(`<div class="rv-nt"><div class="rv-shh"><b>Note</b><span>at ${clock(ST.t)} in the video</span></div><q class="rv-ntq">${esc(rvClip(txt,240))}</q><textarea id="rvntx" rows="3" placeholder="What do you want to remember?" aria-label="Your note"></textarea><div class="rv-ntb"><button class="btn" data-close>Cancel</button><button class="btn w" data-rvntsave>Save note</button></div></div>`,null,'rvnote','dlg');
  setTimeout(()=>{const x=$('#rvntx');if(x)x.focus();},150);
}
function rvNoteSave(){const x=(($('#rvntx')||{}).value||'').trim();RV.selR=RV.noteR;RV.selBody=RV.noteBody;closeSheet();rvHighlight(x);}

/* ---------- selection: highlight, note, look up, copy ---------- */
function rvSelEl(){let b=$('#rvsel');if(!b){document.body.insertAdjacentHTML('beforeend','<div class="rv-sel" id="rvsel" role="toolbar" aria-label="Selected text"></div>');b=$('#rvsel');}return b;}
const rvBodyOf=n=>{const e=n&&(n.nodeType===1?n:n.parentElement);return e&&e.closest('.rv-body');};
function rvSelCheck(){
  if(sheetOn)return;
  const s=getSelection();if(!s||!s.rangeCount||s.isCollapsed){if(!RV.hlMenu)rvSelHide();return;}
  const r=s.getRangeAt(0),body=rvBodyOf(r.commonAncestorContainer)||rvBodyOf(r.startContainer);if(!body||!body.contains(r.endContainer)){rvSelHide();return;}
  const txt=s.toString().replace(/\s+/g,' ').trim();if(txt.length<2){rvSelHide();return;}
  RV.selR=r.cloneRange();RV.selBody=body;RV.selTxt=txt;RV.hlMenu='';
  rvSelShow(`<button data-rvhl>${I('hl')}Highlight</button><button data-rvnote>${I('note')}Note</button><button data-rvlook>${I('search')}Look up</button><button data-rvcopy>${I('copy')}Copy</button>`,r.getBoundingClientRect());
}
function rvSelShow(html,rc){
  const b=rvSelEl();b.innerHTML=html;b.classList.add('on');
  const w=b.offsetWidth,h=b.offsetHeight,coarse=matchMedia('(pointer:coarse)').matches;
  const x=clamp(rc.left+rc.width/2-w/2,10,innerWidth-w-10);let y=coarse?rc.bottom+14:rc.top-h-10;
  if(coarse&&y+h>innerHeight-10)y=rc.top-h-64;if(!coarse&&y<10)y=rc.bottom+10;
  b.style.left=x+'px';b.style.top=clamp(y,8,innerHeight-h-8)+'px';
}
function rvSelHide(){const b=$('#rvsel');if(b)b.classList.remove('on');RV.hlMenu='';}

/* ---------- peek: a small card for a link; on a laptop it opens on hover ---------- */
function rvPkEl(){
  let pk=$('#rvpk');if(pk)return pk;
  document.body.insertAdjacentHTML('beforeend','<div class="rv-pks" id="rvpks"></div><div class="rv-pk" id="rvpk" role="dialog" aria-label="Preview"></div>');
  pk=$('#rvpk');pk.addEventListener('mouseenter',()=>clearTimeout(RV.hovT));pk.addEventListener('mouseleave',()=>{if(RV.pk&&RV.pk.float)RV.hovT=setTimeout(()=>rvPkClose(),280);});return pk;
}
async function rvSummary(q,o={}){
  const key=(o.search?'?':'')+q;if(RV.sum[key])return RV.sum[key];
  const loc=rvLocal(q);
  if(loc){const tp=rvTopic(loc.title);return RV.sum[key]={title:loc.title,desc:loc.desc,extract:rvLede(loc),thumb:(tp&&tp.thumb)||loc.image,url:loc.url,local:1};}
  const ok=s=>s&&s.extract&&!/may refer to:?$/i.test(s.extract.trim())&&s.type!=='disambiguation';
  const rest=async t=>{const r=await rvFetch('https://en.wikipedia.org/api/rest_v1/page/summary/'+encodeURIComponent(String(t).replace(/ /g,'_')));return {title:r.title,desc:r.description,extract:r.extract,thumb:r.thumbnail&&r.thumbnail.source,url:r.content_urls&&r.content_urls.desktop&&r.content_urls.desktop.page,type:r.type};};
  let s=null;
  try{s=await rest(q);}catch(e){try{s=await rvFetch(RAPI+'/api/wiki/summary?t='+encodeURIComponent(q));}catch(e2){}}
  if(!ok(s)&&o.search){try{const x=await rvFetch('https://en.wikipedia.org/w/rest.php/v1/search/title?limit=3&q='+encodeURIComponent(q));const f=(x.pages||[]).find(p=>!/disambiguation|same term/i.test(p.description||''));if(f)s=await rest(f.title);}catch(e){}}
  if(!ok(s))return null;
  return RV.sum[key]=s;
}
function rvPkHTML(s,q,float){
  const h=float?'':'<span class="hdl"></span>',x=float?'':`<button class="rv-ib sm" data-rvpkx aria-label="Close">${I('x')}</button>`;
  if(!s)return `<div class="rv-pkc">${h}<div class="rv-pkh"><div class="rv-pkht"><b>${esc(rvClip(q,60))}</b></div>${x}</div><p class="rv-pkx">${navigator.onLine===false?'You’re offline, so this can’t be looked up.':'No Wikipedia article found for this right now.'}</p></div>`;
  const said=rvSaid(s.title),saved=RV.later.includes(s.title),here=RV.art&&RV.art.title===s.title;
  const sv=said.length?`<div class="rv-pkv"><button class="rv-tc" data-rvwatch="${said[0][0]}">${I('play')}${clock(said[0][0])}</button><q>${esc(rvClip(said[0][1],150))}</q></div>${said.length>1?`<p class="rv-pkn">Said ${said.length} times in this video</p>`:''}`:'';
  return `<div class="rv-pkc">${h}<div class="rv-pkh">${rvCover(s.title,s.thumb,'rv-pkcv')}<div class="rv-pkht"><b>${esc(s.title)}</b>${s.desc?`<span>${esc(rvCap(s.desc))}</span>`:''}</div>${x}</div>
  <p class="rv-pkx">${esc(rvClip(s.extract,float?320:260))}</p>${sv}
  <div class="rv-pka">${here?'':`<button class="btn w sm" data-rvopen="${esc(s.title)}">${I('book')}Open article</button>`}<button class="btn sm" data-rvlater="${esc(s.title)}">${I(saved?'check':'plus')}${saved?'Saved':'Save for later'}</button></div></div>`;
}
async function rvPeek(q,anchor,o={}){
  const pk=rvPkEl(),float=wide()&&rvFine(),n=++RV.pkN;
  if(RV.pk&&RV.pk.q===q&&RV.pk.anchor===anchor)return;
  const was=RV.pk;RV.pk={q,anchor,float};
  pk.className='rv-pk'+(float?' is-pop':'');
  pk.innerHTML=`<div class="rv-pkc">${float?'':'<span class="hdl"></span>'}<div class="rv-pkw"><span class="spin"></span>${o.look?'Looking up':'Opening'} “${esc(rvClip(q,60))}”…</div></div>`;
  rvPkPlace();
  if(!float){const s=$('#rvpks');s.style.top=!wide()&&RV.mode!=='deep'?'var(--ph)':'0px';s.classList.add('on');if(!was||was.float)rvPush('pk');}
  requestAnimationFrame(()=>pk.classList.add('on'));
  const s=await rvSummary(q,{search:!!o.look});
  if(n!==RV.pkN||!RV.pk)return;
  pk.innerHTML=rvPkHTML(s,q,float);rvPkPlace();
}
function rvPkPlace(){
  const pk=$('#rvpk');if(!pk||!RV.pk)return;
  if(!RV.pk.float){pk.style.left=pk.style.top='';return;}
  const a=RV.pk.anchor,r=a&&a.getBoundingClientRect?a.getBoundingClientRect():a;if(!r)return;
  const w=360,h=pk.offsetHeight||220,left=clamp(r.left+r.width/2-w/2,12,innerWidth-w-12);let top=r.bottom+8;if(top+h>innerHeight-12)top=Math.max(12,r.top-h-8);
  pk.style.left=left+'px';pk.style.top=top+'px';
}
function rvPkClose(how){   // how: 'pop' when Back already took the entry away, 'swap' when the next step reuses it
  if(!RV.pk)return;const was=RV.pk;RV.pk=null;RV.pkN++;clearTimeout(RV.hovT);
  const pk=$('#rvpk');if(pk)pk.classList.remove('on');const s=$('#rvpks');if(s)s.classList.remove('on');
  if(was.float||how==='pop'||RV.hist[RV.hist.length-1]!=='pk')return;
  RV.hist.pop();if(how==='swap')RV.reuse=true;else back();
}
function rvLater(t,btn,quiet){
  const i=RV.later.indexOf(t);if(i>=0)RV.later.splice(i,1);else RV.later.unshift(t);rvStore();
  const on=RV.later.includes(t);if(btn&&btn.isConnected)btn.innerHTML=`${I(on?'check':'plus')}${on?'Saved':'Save for later'}`;
  if(!quiet)rvSnack(on?'Saved for later, under Read › All':'Removed from Saved for later','Undo',()=>rvLater(t,btn,true));
}

/* ---------- history: Back goes up one level ---------- */
function rvPush(kind){if(RV.reuse){RV.reuse=false;history.replaceState({rv:kind},'');}else history.pushState({rv:kind},'');RV.hist.push(kind);}
function rvPop(){   // a Back press, after the sheets
  if(!RV.hist.length)return false;
  const k=RV.hist.pop();
  if(k==='pk'){rvPkClose('pop');return true;}
  if(k==='art'){rvPrevArt();return true;}
  if(k==='deep'){rvLeaveDeep();return true;}
  return true;
}
function rvUnwind(){const n=RV.hist.length;RV.hist=[];RV.stack=[];if(RV.pk)rvPkClose('pop');return n;}
function rvPrevArt(){
  if(!RV.stack.length)return;rvKeep();
  const t=RV.stack.pop();RV.view='art';RV.want=t;RV.err='';RV.art=rvLocal(t);
  if(RV.mode==='deep')rvDeepRender();else if(ST.panel==='read')mountPanel('read');
  if(!RV.art)rvFetchArt(t);
}
function rvBackUI(){if(!RV.stack.length)return;if(RV.hist[RV.hist.length-1]==='art'){RV.hist.pop();back();}rvPrevArt();}

/* ---------- opening articles ---------- */
async function rvFetchArt(t){
  RV.err='';
  try{const x=await rvFetch(RAPI+'/api/wiki/page?t='+encodeURIComponent(t));if(!x||!x.html)throw 0;RA[x.title||t]=x;if(x.title!==t)RA[t]=x;if(RV.want!==t)return;RV.art=x;}
  catch(e){if(RV.want!==t)return;RV.err='x';}
  rvRefresh();
}
function rvRefresh(){if(RV.mode==='deep')rvDeepRender();else if(ST.panel==='read')mountPanel('read');}
function rvOpen(title,o={}){
  if(!title)return;rvSelHide();
  if(RV.art&&RV.view==='art')rvKeep();
  const same=RV.art&&RV.art.title===title&&RV.view==='art',willPush=!!(o.push&&RV.art&&!same);
  if(RV.pk)rvPkClose(willPush?'swap':undefined);
  if(willPush){RV.stack.push(RV.art.title);rvPush('art');}
  RV.view='art';RV.want=title;RV.err='';
  const a=rvLocal(title);RV.art=a||null;if(o.hl)RV.goHl=o.hl;
  if(RV.mode==='deep')rvDeepRender();
  else if(ST.panel!=='read')openPanel('read',{force:true});
  else mountPanel('read');
  if(!a)rvFetchArt(title);
}
async function rvOpenQuery(q){
  const lq=String(q).toLowerCase(),t=RVT.find(x=>x.t.toLowerCase()===lq)||RVT.find(x=>x.t.toLowerCase().includes(lq)||lq.includes(x.t.toLowerCase()));
  if(t)return rvOpen(t.t);
  const s=await rvSummary(q,{search:true});if(s&&s.title)return rvOpen(s.title);
  say(`Couldn’t find “${q}” on Wikipedia`);
}
function rvWatch(t){   // a time chip: watch that moment
  t=+t;
  if(RV.mode==='deep')rvUp();else if(RV.pk)rvPkClose();
  seek(t);setPlaying(true);
}

/* ---------- read in detail ---------- */
function rvEl(){
  let el=$('#rv');if(el)return el;
  document.body.insertAdjacentHTML('beforeend',`<div class="rv" id="rv" role="dialog" aria-label="Reader" hidden>
  <header class="rv-top"><button class="rv-ib rv-dn" id="rvdn" data-rvdown></button><div class="rv-tt"><b id="rvtt"></b><span id="rvts"></span></div><button class="rv-ib" data-rvtoc aria-label="Contents">${I('list')}</button><button class="rv-ib rv-aab" data-rvaa aria-label="Text and page"><span>A<small>a</small></span></button><i class="rv-pg"><i id="rvpg"></i></i></header>
  <div class="rv-main"><nav class="rv-side" id="rvside" aria-label="Contents"></nav><div class="rv-scr" id="rvscr" tabindex="-1"><article class="rv-art rv-dp" id="rvart"></article></div></div>
  <div class="rv-mp" id="rvmp"></div></div>`);
  el=$('#rv');$('#rvscr').addEventListener('scroll',()=>rvOnScroll('deep'),{passive:true});return el;
}
function rvApply(){const el=rvEl(),p=RV.pref;el.style.setProperty('--rv-fs',rvSize()+'px');el.style.setProperty('--rv-ff',RVF[p.font]||RVF.lit);el.style.setProperty('--rv-lh',RVLH[p.sp]||1.7);el.dataset.theme=RVTH[p.theme]?p.theme:'dark';el.classList.toggle('no-side',!p.side);}
function rvTopBar(){
  const b=$('#rvdn'),n=RV.stack.length>RV.deepStack,prev=RV.stack[RV.stack.length-1];
  b.innerHTML=`${I(n?'chevL':'chevD')}<span>${n?esc(rvClip(prev,28)):'Back to the video'}</span>`;b.setAttribute('aria-label',n?`Back to ${prev}`:'Back to the video');
  $('#rvtt').textContent=RV.art?RV.art.title:RV.want;
}
function rvSide(){const s=$('#rvside');if(!s)return;s.innerHTML=RV.art?`<p class="rv-sdh">Contents</p>${rvTocRows()}<p class="rv-sdn">${I('play')}A time means the video explains it too</p>`:'';const on=$('.rv-tcr.on',s);if(on){const r=on.getBoundingClientRect(),q=s.getBoundingClientRect();if(r.top<q.top+40||r.bottom>q.bottom-40)s.scrollTop+=r.top-q.top-q.height/3;}}
function rvDeepRender(){
  const art=$('#rvart'),sc=$('#rvscr');RV.lastSec=-1;rvTopBar();
  if(!RV.art){art.innerHTML=rvStateHTML();$('#rvside').innerHTML='';$('#rvts').textContent='Wikipedia';$('#rvpg').style.transform='scaleX(0)';return;}
  art.innerHTML=`${rvHead(RV.art)}<div class="rv-body" lang="en">${rvClean(RV.art).html}</div>${rvEndHTML(RV.art)}`;
  rvMarkAll(art);rvSide();
  if(RV.goHl){const m=$(`mark[data-h="${RV.goHl}"]`,art);RV.goHl='';if(m){sc.scrollTop=0;const r=m.getBoundingClientRect(),s=sc.getBoundingClientRect();sc.scrollTop+=r.top-s.top-sc.clientHeight*.3;}else rvRestore(sc,RV.pos[RV.art.title]);}
  else rvRestore(sc,RV.pos[RV.art.title]);
  rvTrack('deep');
}
function rvDeep(){
  if(RV.mode==='deep'||!RV.art)return;
  rvKeep();if(ST.fs)setFS(false);if(pmOpen)closePm();
  if(sheetOn){closeSheet(true);RV.reuse=true;}
  if(RV.pk)rvPkClose('swap');rvSelHide();
  RV.mode='deep';RV.deepStack=RV.stack.length;rvPush('deep');
  const el=rvEl();rvApply();el.hidden=false;document.body.classList.add('rv-deep');
  const mp=$('#rvmp');mp.classList.remove('is-off');
  rvDeepRender();void el.offsetWidth;el.classList.add('on');
  RV.auto=false;
  if(ST.playing&&RV.pref.pause){setPlaying(false);RV.auto=true;rvSnack('Video paused while you read','Keep playing',()=>{setPlaying(true);RV.auto=false;rvMini();});}
  rvMini();clearInterval(RV.mT);RV.mT=setInterval(rvMini,250);
  setTimeout(()=>{const s=$('#rvscr');if(s&&RV.mode==='deep')s.focus({preventScroll:true});},60);
}
function rvUp(){   // the ⌄ button, the mini player, "Back to the video": leave detail in one step
  if(RV.mode!=='deep')return;
  let n=0;if(sheetOn){closeSheet(true);n++;}
  if(RV.pk)rvPkClose('pop');
  const k=RV.hist.lastIndexOf('deep');if(k>=0){n+=RV.hist.length-k;RV.hist.length=k;}
  if(n){skipPop++;history.go(-n);}
  rvLeaveDeep();
}
function rvLeaveDeep(){
  if(RV.mode!=='deep')return;
  rvKeep();RV.mode='';if(RV.stack.length>RV.deepStack)RV.stack.length=RV.deepStack;
  clearInterval(RV.mT);if(RV.pk)rvPkClose('pop');rvSelHide();if(sheetOn)closeSheet(true);
  const el=rvEl();el.classList.remove('on');document.body.classList.remove('rv-deep');
  setTimeout(()=>{if(RV.mode!=='deep')el.hidden=true;},400);
  rvStore();
  if(ST.panel==='read')mountPanel('read');else openPanel('read',{force:true});
  if(RV.auto&&!ST.playing)setPlaying(true);RV.auto=false;
  rvAlongRefresh();
}
function rvMini(){
  if(RV.mode!=='deep')return;
  const mp=$('#rvmp');if(!mp)return;
  if(!mp.dataset.on){mp.dataset.on=1;mp.innerHTML=`<button class="rv-mpv" data-rvup aria-label="Back to the video"><img id="rvmpi" alt=""><i class="rv-mpb"><i id="rvmpp"></i></i><span class="rv-mpx">${I('expand')}</span></button><button class="rv-mpt" data-rvup><b>${esc(W.t)}</b><span id="rvmps"></span></button><button class="rv-mpbt" data-k="play" aria-label="Play"></button><button class="rv-mpbt" data-rvmpx aria-label="Close the video">${I('x')}</button>`;}
  const im=$('#rvmpi'),fr=lastFr||FR[0];if(im.getAttribute('src')!==fr)im.src=fr;
  $('#rvmpp').style.transform=`scaleX(${ST.t/D})`;
  const st=`${ST.playing?'Playing':'Paused'} · ${clock(ST.t)} / ${clock(D)}`,se=$('#rvmps');if(se.textContent!==st)se.textContent=st;
  const pb=$('#rvmp [data-k=play]'),k=ST.playing?'pause':'play';if(pb.dataset.ic!==k){pb.dataset.ic=k;pb.innerHTML=I(k);pb.setAttribute('aria-label',ST.playing?'Pause':'Play');}
  const et=$('#rvet');if(et){const x='Back to the video at '+clock(ST.t);if(et.textContent!==x)et.textContent=x;}
  if(RV.art&&document.visibilityState==='visible'){RV.read[RV.art.title]=(RV.read[RV.art.title]||0)+.25;const es=$('#rves');if(es&&++RV.tk%8===0){const x=rvEndStats(RV.art);if(es.textContent!==x)es.textContent=x;}if(RV.tk%40===0)rvStore();}
}

/* ---------- contents, and text and page ---------- */
function rvTocRows(){
  const a=RV.art;if(!a)return '';const c=rvClean(a),an=RV.pos[a.title]||{i:-1,f:0},cur=an.f>=.97?c.secs.length:rvSecAt(RV.mode==='deep'?$('#rvscr'):rvSkSc());
  return c.secs.map((s,k)=>{if(!k&&!s.w)return '';const done=k<cur;
    return `<div class="rv-tcr${s.lvl===3?' l3':''}${k===cur?' on':done?' done':''}"><button class="rv-tcn" data-rvsec="${k}">${esc(s.name)}</button>${s.t!=null?`<button class="rv-tc sm" data-rvwatch="${s.t}" aria-label="Watch it at ${clock(s.t)}">${I('play')}${clock(s.t)}</button>`:''}<span class="rv-tcm">${done?'Read':rvMin(s.w)+' min'}</span></div>`;}).join('');
}
function rvToc(btn){
  const a=RV.art;if(!a)return;
  if(wide()){RV.pref.side=!RV.pref.side;rvApply();rvStore();if(RV.pref.side)rvSide();return;}
  const c=rvClean(a),f=rvF(a.title),any=c.secs.some(s=>s.t!=null);
  rvSheet(`<div class="rv-toc"><div class="rv-shh"><b>Contents</b><span>${a.minutes||rvMin(c.tw)} min · ${Math.round(f*100)}% read</span></div>${any?`<p class="rv-shn">${I('play')}Sections with a time are also explained in the video</p>`:''}${rvTocRows()}</div>`,btn,'rvtoc');
  const on=$('#sheet .rv-tcr.on');if(on)on.scrollIntoView({block:'center'});
}
function rvJump(k){
  if(sheetOn)closeSheet();
  const sc=RV.mode==='deep'?$('#rvscr'):rvSkSc();if(!sc)return;
  const el=+k===0?null:$(`.rv-body > [data-s="${k}"]`,sc);
  if(+k===0){const b=$('.rv-body',sc);sc.scrollTo({top:b?b.offsetTop-12:0,behavior:'smooth'});return;}
  if(!el)return;const r=el.getBoundingClientRect(),s=sc.getBoundingClientRect();sc.scrollTo({top:sc.scrollTop+r.top-s.top-12,behavior:'smooth'});
}
function rvAaHTML(){
  const p=RV.pref,seg=(k,o)=>`<div class="rv-seg">${o.map(([v,l,ff])=>`<button data-rvset="${k}:${v}" aria-pressed="${p[k]===v}"${ff?` style="font-family:${ff}"`:''}>${l}</button>`).join('')}</div>`;
  return `<div class="rv-aa"><div class="rv-shh"><b>Text and page</b></div>
  <div class="rv-st"><span class="rv-stl">Size</span><div class="rv-sz"><button data-rvset="size:-1" aria-label="Smaller text">A</button><input type="range" id="rvsize" min="15" max="26" step="1" value="${rvSize()}" aria-label="Text size"><button class="big" data-rvset="size:+1" aria-label="Bigger text">A</button></div></div>
  <div class="rv-st"><span class="rv-stl">Font</span><div class="rv-seg rv-fonts">${[['lit','Literata','Literata,serif'],['inter','Inter','Inter,sans-serif'],['atk','Atkinson','"Atkinson Hyperlegible",sans-serif']].map(([v,l,ff])=>`<button data-rvset="font:${v}" aria-pressed="${p.font===v}" style="font-family:${ff}"><b>Aa</b><span>${l}</span></button>`).join('')}</div></div>
  <div class="rv-st"><span class="rv-stl">Page</span><div class="rv-th">${Object.entries(RVTH).map(([v,l])=>`<button class="t-${v}" data-rvset="theme:${v}" aria-pressed="${p.theme===v}">${l}</button>`).join('')}</div></div>
  <div class="rv-st"><span class="rv-stl">Spacing</span>${seg('sp',[['t','Tight'],['n','Normal'],['l','Loose']])}</div>
  <button class="rv-sw" role="switch" aria-checked="${p.pause}" data-rvset="pause:${p.pause?0:1}"><span><b>Pause the video while I read</b><small>Turn off to keep listening while you read.</small></span><span class="rv-tg"></span></button></div>`;
}
function rvAa(btn){rvSheet(rvAaHTML(),btn,'rvaa');}
function rvSet(k,v){
  const p=RV.pref,sc=$('#rvscr'),keep=RV.mode==='deep'&&RV.art&&/^(size|font|sp)$/.test(k),an=keep?rvAnchor(sc):null;
  if(k==='size')p.size=clamp(v==='-1'?rvSize()-1:v==='+1'?rvSize()+1:+v,15,26);
  else if(k==='pause'){p.pause=v==='1';
    if(RV.mode==='deep'){if(!p.pause&&RV.auto&&!ST.playing){setPlaying(true);RV.auto=false;}else if(p.pause&&ST.playing){setPlaying(false);RV.auto=true;}}}
  else p[k]=v;
  rvStore();rvApply();if(an)rvRestore(sc,an);
  const sh=$('#sheet');if(sheetOn&&sh.dataset.kind==='rvaa'&&k!=='range'){const st=sh.scrollTop;sh.innerHTML='<div class="hdl"></div>'+rvAaHTML();sh.scrollTop=st;}
}
function rvSetSize(v){const sc=$('#rvscr'),an=RV.mode==='deep'&&RV.art?rvAnchor(sc):null;RV.pref.size=clamp(+v,15,26);rvApply();if(an)rvRestore(sc,an);rvSaveSoon();}

/* ---------- clicks (called first by the page's click handler) ---------- */
function rvClick(e){
  const t=e.target.closest('[data-rvo],[data-rvopen],[data-rvnx],[data-rvdeep],[data-rvup],[data-rvdown],[data-rvback],[data-rvall],[data-rvall2],[data-rvallx],[data-rvwatch],[data-rvtoc],[data-rvaa],[data-rvset],[data-rvsec],[data-rvpkx],[data-rvlater],[data-rvmpx],[data-rvhl],[data-rvnote],[data-rvntsave],[data-rvlook],[data-rvcopy],[data-rvunhl],[data-rvhlcopy],[data-rvsrc],[data-rvretry],.rv-art a[data-wiki],#rvpk a[data-wiki],mark.rv-hl,#rvpks');
  if(!t)return false;
  const d=t.dataset;
  if(t.id==='rvpks'){rvPkClose();return true;}
  if(t.matches('a[data-wiki]')){e.preventDefault();clearTimeout(RV.hovT);if(wide()&&rvFine()){if(RV.pk)rvPkClose();rvOpen(d.wiki,{push:true});}else rvPeek(d.wiki,t);return true;}
  if(t.matches('mark.rv-hl')){const s=getSelection();if(s&&!s.isCollapsed)return true;RV.hlMenu=d.h;rvSelShow(`<button data-rvunhl="${d.h}">${I('x')}Remove highlight</button><button data-rvhlcopy="${d.h}">${I('copy')}Copy</button>`,t.getBoundingClientRect());return true;}
  if(d.rvo!==undefined){rvOpen(d.rvo);return true;}
  if(d.rvopen!==undefined){rvOpen(d.rvopen,{push:true});return true;}
  if(d.rvnx!==undefined){rvOpen(d.rvnx,{push:true});return true;}
  if('rvdeep' in d){rvDeep();return true;}
  if('rvup' in d){rvUp();return true;}
  if('rvdown' in d){if(RV.stack.length>RV.deepStack)rvBackUI();else rvUp();return true;}
  if('rvback' in d){rvBackUI();return true;}
  if('rvall' in d){rvKeep();RV.view='all';mountPanel('read');return true;}
  if('rvall2' in d){rvKeep();RV.view='all';if(ST.panel!=='read')openPanel('read',{force:true});else mountPanel('read');return true;}
  if('rvallx' in d){RV.view='art';mountPanel('read');return true;}
  if(d.rvwatch!==undefined){rvWatch(d.rvwatch);return true;}
  if('rvtoc' in d){rvToc(t);return true;}
  if('rvaa' in d){rvAa(t);return true;}
  if(d.rvset){const i=d.rvset.indexOf(':');rvSet(d.rvset.slice(0,i),d.rvset.slice(i+1));return true;}
  if(d.rvsec!==undefined){rvJump(d.rvsec);return true;}
  if('rvpkx' in d){rvPkClose();return true;}
  if(d.rvlater!==undefined){rvLater(d.rvlater,t);return true;}
  if('rvmpx' in d){const was=ST.playing;setPlaying(false);RV.auto=false;$('#rvmp').classList.add('is-off');rvSnack('Video closed. Back to the video from the top left','Undo',()=>{$('#rvmp').classList.remove('is-off');if(was)setPlaying(true);});return true;}
  if('rvhl' in d){rvHighlight('');return true;}
  if('rvnote' in d){rvNoteSheet();return true;}
  if('rvntsave' in d){rvNoteSave();return true;}
  if('rvlook' in d){const q=RV.selTxt,rc=RV.selR&&RV.selR.getBoundingClientRect();try{getSelection().removeAllRanges();}catch(x){}rvSelHide();rvPeek(rvClip(q,80),rc,{look:true});return true;}
  if('rvcopy' in d){rvCopy(RV.selTxt);try{getSelection().removeAllRanges();}catch(x){}rvSelHide();return true;}
  if(d.rvunhl!==undefined){rvUnhl(d.rvunhl);rvSelHide();say('Highlight removed');return true;}
  if(d.rvhlcopy!==undefined){const h=rvHlFind(d.rvhlcopy);if(h)rvCopy(h.text);rvSelHide();return true;}
  if(d.rvsrc!==undefined){rvOpen(d.rvsrc,{hl:d.rvhid||''});return true;}
  if(d.rvretry!==undefined){RV.err='';rvRefresh();rvFetchArt(d.rvretry);return true;}
  return false;
}

/* ---------- input ---------- */
document.addEventListener('input',e=>{if(e.target.id==='rvq')rvSearch(e.target.value);if(e.target.id==='rvsize')rvSetSize(e.target.value);});
document.addEventListener('selectionchange',()=>{clearTimeout(RV.selT);RV.selT=setTimeout(rvSelCheck,140);});
document.addEventListener('mouseover',e=>{
  if(!rvFine()||!wide())return;const a=e.target.closest&&e.target.closest('.rv-art a[data-wiki]');if(!a)return;
  clearTimeout(RV.hovT);if(RV.pk&&RV.pk.anchor===a)return;RV.hovT=setTimeout(()=>rvPeek(a.dataset.wiki,a,{hover:true}),380);
});
document.addEventListener('mouseout',e=>{
  if(!rvFine())return;const a=e.target.closest&&e.target.closest('.rv-art a[data-wiki]');if(!a||(e.relatedTarget&&a.contains(e.relatedTarget)))return;
  clearTimeout(RV.hovT);if(RV.pk&&RV.pk.float)RV.hovT=setTimeout(()=>{const p=$('#rvpk');if(!p||!p.matches(':hover'))rvPkClose();},280);
});
document.addEventListener('pointerdown',e=>{if(RV.pk&&RV.pk.float&&!e.target.closest('#rvpk'))rvPkClose();if(RV.hlMenu&&!e.target.closest('#rvsel'))rvSelHide();},true);
addEventListener('keydown',e=>{
  const typing=e.target&&e.target.closest&&e.target.closest('input,textarea');
  if(e.key==='Escape'&&!sheetOn){
    if(RV.pk){e.stopImmediatePropagation();rvPkClose();return;}
    if($('#rvsel.on')){e.stopImmediatePropagation();rvSelHide();return;}
    if(RV.mode==='deep'){e.stopImmediatePropagation();if(RV.stack.length>RV.deepStack)rvBackUI();else rvUp();return;}
    return;
  }
  if(RV.mode==='deep'&&!typing&&!sheetOn)e.stopImmediatePropagation();   // keys scroll the article, not the video
},true);
/* pull the Read panel up to read in detail (phone) */
let rvPull=null;
document.addEventListener('pointerdown',e=>{if(wide()||ST.panel!=='read'||RV.mode||RV.view!=='art'||!RV.art||!e.target.closest('#pp .pnh'))return;rvPull={y:e.clientY,id:e.pointerId};$('#pp').classList.add('rv-pulling');},true);
document.addEventListener('pointermove',e=>{if(!rvPull||e.pointerId!==rvPull.id)return;const dy=e.clientY-rvPull.y;if(dy<-56){rvPull=null;$('#pp').classList.remove('rv-pulling');rvDeep();}},true);
['pointerup','pointercancel'].forEach(t=>document.addEventListener(t,()=>{if(rvPull){rvPull=null;$('#pp').classList.remove('rv-pulling');}},true));
addEventListener('resize',()=>{if(RV.mode==='deep'){rvApply();rvTrack('deep');}if(RV.pk)rvPkPlace();});

/* ---------- start: the Read along row under the description ---------- */
function rvInit(){
  if(!RVT.length)return;
  RV.art=rvLocal(RT.main);
  // (the "In this video" row under the description is gone: the topics are in Read)
}
window.gtTopics=t=>{
  if(!t){RT.done=1;if(ST.panel==='read')mountPanel('read');return;}
  RT.main=t.main;RVT.push(...t.topics);RVT.forEach((x,i)=>{RVI[x.t]=i;const a=(x.alias||x.t.replace(/\s*\(.*?\)/,'')).toLowerCase().replace(/[.*+?^${}()|[\]\\]/g,'\\$&');RVAL[x.t]=a;});RT.done=1;
  if(!RV.art)rvInit();
  if(ST.panel==='read')mountPanel('read');
  const rq=new URLSearchParams(location.search).get('read');if(rq&&!RT.opened){RT.opened=1;openPanel('read');setTimeout(()=>rvOpen(rq),50);}
};


/* ---------- the slop check, rule by rule (for any verdict: passed, failed or not checked yet) ---------- */
const SLOPCK={};   // cid -> {st:'loading'|'ok'|'err', d}
const SLOPNAME={length:'Video length',rate:'Upload rate',likes:'Likes per view',dislikes:'Dislikes',comments:'Comments',titles:'Title bait',farm:'Sleep and compilation farms',
  ai:'"AI reveals" titles',mystery:'Mystery bait',lists:'List titles',outrage:'Outrage',politics:'Politics',edgy:'Edgelord bait',aivoice:'Comments about AI voices',ailabel:'YouTube "Made with AI" label',
  aidesc:'Description says AI-made',ainame:'"AI" in the name',dearrow:'Titles rewritten by DeArrow',kids:'Kids content farm',marathon:'Marathon format',listfarm:'List channel',
  template:'Templated titles',shorts:'Shorts',active:'Activity',evidence:'What was read',genre:'Genre',quiet:'Quiet audience'};
function slopRows(rules){
  const ord={fail:0,warn:1,ok:2,info:3,na:4};
  return Object.entries(rules||{}).map(([k,r])=>Array.isArray(r)?[k,r[0],r[1]]:[k,r.status,r.text]).sort((a,b)=>(ord[a[1]]??5)-(ord[b[1]]??5));
}
function slopSheetHTML(){
  const c=SLOPCK[W.cid]||{};
  const head=`<div class="sck-h"><b>Slop check · ${esc(W.ch)}</b><p>One failed rule, or two warnings, marks a channel as likely slop. Marked channels stay visible, with a badge.</p></div>`;
  if(c.st==='loading')return head+`<p class="sck-l">Checking ${esc(W.ch)}: uploads, likes, comments, titles, YouTube's AI label…</p>`;
  if(c.st==='err')return head+`<p class="sck-l">The check didn't finish (${esc(c.err||'no answer')}).</p><div class="sck-f"><button class="btn" data-slopck data-again>Try again</button></div>`;
  const d=c.d||{},v=d.verdict||W.verdict;
  const verdict=v==='passed'?['ok','Passed']:v==='rejected'?['bad','Likely slop']:v==='short'?['un','Mostly short videos']:v==='thin'?['un','Too little to judge yet']:['un','Not checked'];
  const rows=slopRows(d.rules).filter(r=>r[1]!=='na');
  return head+`<p class="sck-v ${verdict[0]}">${I(v==='passed'?'shield':'flag')}${verdict[1]}${d.why?` · ${esc(d.why)}`:''}</p>
    <ul class="sck">${rows.map(([k,st,t])=>`<li class="${st}"><i></i><div><b>${esc(SLOPNAME[k]||k)}</b><span>${esc(t||'')}</span></div></li>`).join('')}</ul>
    <div class="sck-f"><button class="btn" data-slopck data-again>Check again</button></div>`;
}
function slopSheet(anchor,again){
  if(!W.cid){say('No channel to check');return;}
  const have=SLOPCK[W.cid];
  if(again||!have||have.st==='err'){
    SLOPCK[W.cid]={st:'loading'};
    fetch('/api/check?c='+encodeURIComponent(W.cid)+(again?'&fresh=1':'')).then(r=>r.json()).then(d=>{
      if(!d||d.error||!d.rules)throw new Error(d&&d.error||'no result');
      SLOPCK[W.cid]={st:'ok',d};
      if(d.verdict&&d.verdict!==W.verdict&&W.verdict==='unchecked'){W.verdict=d.verdict==='passed'?'passed':d.verdict==='rejected'?'rejected':W.verdict;renderDbox();}
    }).catch(e=>{SLOPCK[W.cid]={st:'err',err:String(e.message||e)};}).finally(()=>{if(sheetOn&&$('#sheet .sck-h'))openSheet(slopSheetHTML(),anchor);});
  }
  openSheet(slopSheetHTML(),anchor);
}

/* chapters and "In this video" start folded to one line (they crowded the page); a tap opens them */
(function(){const st=document.createElement('style');st.textContent='.sectog{display:flex;align-items:center;gap:8px;background:none;border:0;color:inherit;padding:0;font:inherit;cursor:pointer;text-align:left}.sectog h2{margin:0}.sectog svg{width:18px;height:18px;opacity:.7;transition:transform .2s}.sectog[aria-expanded=true] svg{transform:rotate(180deg)}.rv-al.shut .rv-alr,.chs.shut>:not(.chh){display:none!important}';document.head.appendChild(st);
document.addEventListener('click',e=>{const b=e.target.closest('[data-sectog]');if(!b)return;e.preventDefault();e.stopPropagation();const sec=b.closest('section');const open=sec.classList.toggle('shut')===false;b.setAttribute('aria-expanded',String(open));if(open&&sec.id==='rval'&&typeof rvAlongRefresh==='function')try{rvAlongRefresh()}catch(err){}},true);})();
