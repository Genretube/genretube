// Following page data: built from the real catalog (gt-data.js) and the library saved on this device (gt.app.v1)
const GTKEY='gt.app.v1';
const SH=(()=>{let s=null;try{s=JSON.parse(localStorage.getItem(GTKEY)||'null')}catch(e){}
  if(!s||s.v!==2)s={v:2,fol:[],lvl:{},gfol:[],sfol:[],mut:[],mutW:[],ni:[],rec:[],hist:[],hpause:0,later:[],fav:[],pls:[],dl:[],notes:[],vx:{},custom:[],set:{}};
  s.seen=s.seen||[];s.soff=s.soff||[];s.cg=s.cg||{};s.lvl=s.lvl||{};return s})();
function fatSync(o){if(!o.fat){o.fat={};(o.fol||[]).forEach(c=>o.fat[c]=0)}(o.fol||[]).forEach(c=>{if(!(c in o.fat))o.fat[c]=Date.now()});Object.keys(o.fat).forEach(c=>{if(!o.fol.includes(c))delete o.fat[c]})}
function shSave(){fatSync(SH);try{const cur=JSON.parse(localStorage.getItem(GTKEY)||'null');const o=cur&&cur.v===2?cur:SH;
  ['fol','lvl','gfol','mut','seen','soff','cg','later','cx','fat'].forEach(k=>{if(SH[k]!==undefined)o[k]=SH[k]});(window.gtStore?gtStore.set:(k,v)=>localStorage.setItem(k,v))(GTKEY,JSON.stringify(o))}catch(e){}}
// another page saved the library: what this page would write back is taken from it first (Watch later lost what was
// saved from the player, on the next tap here)
addEventListener('storage',e=>{if(e.key!==GTKEY||!e.newValue)return;let s=null;try{s=JSON.parse(e.newValue)}catch(x){return}if(!s||s.v!==2)return;['later','cx','cg','pls','q','vx'].forEach(k=>{if(s[k]!==undefined)SH[k]=s[k]})});
const D=(()=>{
  const p2=n=>String(n).padStart(2,'0'),now=new Date(),today=`${now.getFullYear()}-${p2(now.getMonth()+1)}-${p2(now.getDate())}`;
  const dur=s=>{s=+s||0;const h=Math.floor(s/3600),m=Math.floor(s%3600/60),x=s%60;return h?`${h}:${p2(m)}:${p2(x)}`:`${m}:${p2(x)}`};
  const noon=+new Date(today+'T12:00:00'),AGO=new Map(),ago=p=>{let d=AGO.get(p);if(d===undefined){d=Math.round((noon-new Date(p+'T12:00:00'))/864e5);AGO.set(p,d)}return d};   // each date is read once
  const G={};PD.genres.forEach(g=>G[g.id]=g);
  const gOf=c=>SH.cg[c.id]&&G[SH.cg[c.id]]?SH.cg[c.id]:c.g;
  // only what this page shows: the channels you follow, and everyone's last month
  const mine=new Set(SH.fol),byCh={};PD.v.forEach(r=>{const c=PD.ch[r[2]];if(!c||(!mine.has(c.id)&&ago(r[5])>31))return;(byCh[c.id]=byCh[c.id]||[]).push({id:r[0],t:r[1],dur:dur(r[3]),views:r[4],pub:r[5],s:r[6]})});
  const recent=PD.v.filter(r=>ago(r[5])<=7);
  const gen=g=>({id:g.id,name:g.n,color:g.c,count:g.nv,creators:g.cr,new:recent.filter(r=>PD.ch[r[2]]&&gOf(PD.ch[r[2]])===g.id).length,art:g.art,subs:(g.subs||[]).map(s=>[s.id,s.n,s.nv])});
  const fol=new Set(SH.fol);
  const creators=PD.ch.filter(c=>fol.has(c.id)&&G[gOf(c)]).map(c=>({id:c.id,name:c.n,g:gOf(c),gname:G[gOf(c)].n,color:G[gOf(c)].c,note:c.d||'',av:c.av||'',subs:c.su||0,verified:!!c.vf,banner:c.b||'',videos:byCh[c.id]||[]}));
  const haveC=new Set(creators.map(c=>c.id));
  (SH.custom||[]).forEach(c=>{if(!c||!c.id||!fol.has(c.id)||haveC.has(c.id))return;haveC.add(c.id);const gg=G[SH.cg[c.id]||c.g]? (SH.cg[c.id]||c.g) : PD.genres[0].id;const vs=(c.videos||[]).map(v=>({id:v.id,t:v.t||'',dur:typeof v.dur==='number'?dur(v.dur):v.dur||'0:00',views:v.views||0,pub:v.pub||today,s:v.s||''}));
    creators.push({id:c.id,name:c.n||c.name||'Channel',g:gg,gname:G[gg].n,color:G[gg].c,note:c.d||'',av:c.av||'',subs:c.su||0,verified:!!c.vf,banner:c.b||'',videos:vs});});
  fol.forEach(cid=>{if(haveC.has(cid))return;const vxVids=Object.values(SH.vx||{}).filter(x=>x&&x.cid===cid);if(!vxVids.length)return;haveC.add(cid);const x0=vxVids[0],gg=G[x0.g]?x0.g:PD.genres[0].id;
    creators.push({id:cid,name:x0.ch||'Channel',g:gg,gname:G[gg].n,color:G[gg].c,note:'',av:'',subs:0,verified:false,banner:'',videos:vxVids.map(v=>({id:v.id,t:v.t||'',dur:typeof v.dur==='number'?dur(v.dur):v.dur||'0:00',views:v.views||0,pub:v.pub||today,s:v.s||''}))});});
  // uploads in the last month from passed creators you don't follow, in genres you follow
  const gf=new Set(SH.gfol);
  const extra=[];PD.ch.forEach(c=>{if(fol.has(c.id)||c.v!=='p'||!G[gOf(c)])return;(byCh[c.id]||[]).forEach(v=>{if(ago(v.pub)<=31)extra.push({...v,why:'',g:gOf(c),cid:c.id,ch:c.n,av:c.av||'',subs:c.su||0,verified:!!c.vf})})});
  const genres=PD.genres.map(gen);
  return {today,genres,creators,extra,fgenres:genres.filter(g=>gf.has(g.id)),more:genres.filter(g=>!gf.has(g.id)),hq:[]};
})();
