/* Channels people add to a genre, for everyone (1.66, the approved board is design-lab/shared). The phone's side is in
   gt-judge.js (shared, sharedCh, share), the counter in cloud/share.
   You are asked once. What leaves the phone is the channel, the genre and a number made for that one pair, so the same
   person isn't counted twice. What comes back is one list for everybody, so nobody learns which genres you open.
   ST.set.share: 1 yes, 0 no, not set = not asked yet. ST.shs: what you shared. ST.shn: what you said doesn't belong. */
ST.shs=ST.shs||{};ST.shn=ST.shn||{};
const SH={st:'',g:{},my:[],q:[],ask:null};
const shOn=()=>ST.set.share===1,shIsMy=g=>g.startsWith('my:');
const ppl=n=>`${nf(n)} ${n===1?'person':'people'}`;

/* two names for the same thing ("Psych Rock", "psych-rock videos") come out the same */
const SHNO=new Set('the a an and of my our best good great cool nice video videos channel channels creator creators youtube stuff content'.split(' '));
const shKey=n=>[...new Set(String(n||'').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g,'').normalize('NFC').split(/[^\p{L}\p{N}]+/u).filter(w=>w&&!SHNO.has(w)).map(w=>w.length>3&&/[^s]s$/.test(w)?w.slice(0,-1):w))].sort().join(' ');
// what a genre of yours is mostly about: the genre most of its creators are in
function shTopic(t){const n={};t.cs.forEach(id=>{const c=CID[id],g=c&&(c.unk?c.gg:c.g);if(g)n[g]=(n[g]||0)+1});const top=Object.keys(n).sort((a,b)=>n[b]-n[a])[0];return top&&n[top]*2>=t.cs.length?top:t.from||''}

/* ---------- the list for everybody, and what this phone's own check says about each channel in it ---------- */
SH.ok={};SH.tries={};   // SH.ok: 'history|UC…' (or '|UC…' in a genre of yours): 'ok', 'no', 'wait', 'later'
// only the part that changed is drawn again, so nothing else on the page moves or blinks
function shDraw(){const put=(el,h)=>{if(!el)return;const t=document.createElement('div');t.innerHTML=h;const n=t.firstElementChild;if(n&&n.innerHTML!==el.innerHTML)el.replaceWith(n)};
  if(cur[0]==='g'&&!cur[2])put($('#gfcr'),gCrSec(cur[1]));else if(cur[0]==='my'&&!cur[2]){const e=$('#shal');if(e)put(e,shAlH(cur[1],!!e.nextElementSibling&&e.nextElementSibling.classList.contains('cards')))}else if(cur[0]==='mye')myPaint()}
function shLoad(){if(SH.st)return;SH.st='loading';fetch('/api/shared').then(r=>r.json()).then(d=>{SH.g=(d&&d.g)||{};SH.my=(d&&d.my)||[];SH.st='ok';if(Object.keys(SH.g).length||SH.my.length)shDraw()}).catch(()=>{SH.st='err'})}
// ask about the ones it doesn't know yet, a few at a time and only for the genre you are looking at
function shAsk(g,ids){const k=g||cur[1]||'',n=SH.tries[k]||0,l=ids.filter(id=>{const x=SH.ok[g+'|'+id];return!x||x==='wait'}).slice(0,8);if(!l.length||SH.asking||n>5)return;SH.asking=1;SH.tries[k]=n+1;
  fetch(`/api/sharedch?g=${g}&ids=${l.join(',')}`).then(r=>r.json()).then(d=>{let got=false,wait=false;
    l.forEach(id=>{const x=(d&&d[id])||{st:'later'};if(x.st==='ok'){const c=mkCh({id,n:x.n,av:x.av,h:x.h,su:x.su,g});if(!c.av&&x.av)c.av=x.av;if(c.v==='u'){c.v='p';c.vd='passed'}if(g&&c.unk&&!userG(id))c.g=c.gg=g;got=true}if(x.st==='wait')wait=true;SH.ok[g+'|'+id]=x.st});
    SH.asking=0;if(got)shDraw();if(wait){const at=cur.join('/');setTimeout(()=>{if(cur.join('/')===at)g?shList(g):shLike(cur[1])},9000)}}).catch(()=>{SH.asking=0})}
const shOkCh=(c,key)=>c&&c.v!=='r'&&!ST.mut.includes(c.id)&&!ST.shn[key+'|'+c.id];
// in a genre of ours: the ones that passed and fit, and aren't in the catalog's genre anyway
function shList(gid){const l=(SH.g[gid]||[]).filter(x=>{const c=CID[x.id];return!(c&&!c.unk&&c.g===gid)&&!ST.shn[gid+'|'+x.id]});shAsk(gid,l.map(x=>x.id));
  return l.filter(x=>SH.ok[gid+'|'+x.id]==='ok'&&shOkCh(CID[x.id],gid)).map(x=>({c:CID[x.id],k:x.k})).sort((a,b)=>b.k-a.k)}
// people whose genre is like yours: the same name, or three creators in common about the same thing. Unsure: not the same
function shLike(id){const t=myTgt(id);if(!t||!SH.my.length)return[];const key=shKey(t.n),top=shTopic(t),mine=new Set(t.cs),by=new Map();
  SH.my.forEach(x=>{if(!(key&&x.keys.includes(key))&&!(top&&x.g===top&&x.l.filter(y=>mine.has(y.id)).length>=3))return;
    x.l.forEach(y=>{if(!mine.has(y.id)&&!ST.shn['my:'+id+'|'+y.id])by.set(y.id,Math.max(y.k,by.get(y.id)||0))})});
  const l=[...by].sort((a,b)=>b[1]-a[1]),known=i=>{const c=CID[i];return c&&!c.unk&&c.v==='p'};shAsk('',l.filter(x=>!known(x[0])).map(x=>x[0]));
  return l.filter(([i])=>(known(i)||SH.ok['|'+i]==='ok')&&shOkCh(CID[i],'my:'+id)).map(([i,k])=>({c:CID[i],k}))}

/* ---------- sharing what you add ---------- */
// where it goes: the genre, or for one of yours its name and what it is about. Kept as it was sent, so taking it back also
// works after you renamed or deleted your genre
const shTo=g=>{const t=shIsMy(g)&&myTgt(g.slice(3));return t?{g:shTopic(t),n:t.n}:{g}};
const shSend=(what,c,to)=>{fetch('/api/share?do='+what+'&c='+c+'&g='+encodeURIComponent(to.g)+(to.n!=null?'&n='+encodeURIComponent(to.n):'')).catch(()=>{})};
const shPut=x=>shSend('add',x.c,ST.shs[x.g+'|'+x.c]=shTo(x.g));
const shStill=x=>{const c=CID[x.c];if(!c||c.v==='r')return false;if(shIsMy(x.g)){const t=myTgt(x.g.slice(3));return!!t&&t.o.sh!==0&&t.cs.includes(x.c)}
  return c.g===x.g||((ST.cx||{})[x.c]||[]).includes(x.g)};
function shAdd(c,g){if(ST.set.share!==0&&!ST.shs[g+'|'+c]&&!SH.q.some(x=>x.c===c&&x.g===g)){SH.q.push({c,g});myCheck(CID[c])}}
function shTake(c,g){SH.q=SH.q.filter(x=>!(x.c===c&&x.g===g));const to=ST.shs[g+'|'+c];if(to){delete ST.shs[g+'|'+c];save();shSend('undo',c,to)}}
function shGo(q){q.forEach(shPut);save();
  say('Shared with others',()=>q.forEach(x=>shTake(x.c,x.g)))}
// after you're done: the first time it asks, later it shares and says so
function shFlush(){if(!SH.q.length||sheetOn||cur[0]==='mye')return;const q=SH.q.filter(shStill);SH.q=[];if(!q.length)return;
  if(shOn())return shGo(q);SH.ask=q;openSheet(shAskHTML(q),null,'dlg')}
function shAskHTML(q){const x=q[0],c=CID[x.c],my=shIsMy(x.g)&&myTgt(x.g.slice(3)),gid=my?'':x.g.split('/')[0],n=my?my.n:(subName(gid,x.g.split('/')[1])||G[gid].n),one=q.length===1;
  const end=my?`<span class="sh-t" style="--gc:${my.c}"><b>${esc(n)}</b></span>`:`<span class="sh-t" style="--gc:${G[gid].c}">${G[gid].art?`<img src="${img(G[gid].art)}" alt="">`:''}<b>${esc(n)}</b></span>`;
  return `<div class="sh-a"><div class="sh-v" aria-hidden="true"><span class="on">${avi(c,62)}</span><span>${I('fol')}</span><span>${I('fol')}</span>${I('chevR')}${end}</div>
  <h3>Help others find ${one?esc(c.short):'these creators'}?</h3>
  <p>Your name and anything about your account won’t be shared.</p>
  <p class="sh-n">Only the ${one?'channel':'channels'}, ${my?'your genre’s name':'the genre'} and a random number are sent. You can change this in Settings.</p></div>
  <div class="sft"><button class="btn" data-a="shoff">Keep private</button><button class="btn w" data-a="shyes">Share</button></div>`}

/* ---------- where it shows ---------- */
function shSec(gid){shLoad();const l=shList(gid);
  return l.length?sec('Added by people',String(l.length),`<div class="stripw s0"><div class="strip">${l.slice(0,20).map(({c,k})=>{const me=ST.shs[gid+'|'+c.id];return `<a class="ca${isFol(c.id)?' new':''}" href="#c/${c.id}" title="${esc(c.n)}"><span class="ring">${avi(c,54)}</span><span class="nm">${esc(c.short)}</span><small class="sh-k">${me?(k>1?`You and ${k-1} more`:'You'):ppl(k)}</small></a>`}).join('')}</div></div>`):''}
{const _=gCrSec;gCrSec=gid=>{let h=_(gid);const m=shSec(gid);if(m)shList(gid).forEach(x=>{h=h.replace(new RegExp(`<a class="ca[^"]*" href="#c/${x.c.id}"[\\s\\S]*?</a>`),'')});return h.slice(0,h.lastIndexOf('</div>'))+m+'</div>'}}

function shRow({c,k},id,i){return `<div class="my-r sh-r" data-cid="${c.id}" style="--i:${i}"><a href="#c/${c.id}" class="my-ra">${avi(c,40)}</a><div class="t"><b>${esc(c.n)}</b><small>${ppl(k)} added this</small></div><button class="sh-x" data-a="shnot" data-id="my:${id}|${c.id}" aria-label="Don’t suggest ${esc(c.n)}">${I('x')}</button><button class="my-add" data-a="shput" data-id="${id}|${c.id}" aria-pressed="false" aria-label="Add ${esc(c.n)}">${I('plus')}${I('check')}</button></div>`}
function shAlso(id){shLoad();const l=shLike(id);if(!l.length)return '';const n=U.shall?l.length:4;
  return sec('Others also added',String(l.length),`<div class="my-lst sh-l">${l.slice(0,n).map((x,i)=>shRow(x,id,i)).join('')}</div>`,l.length>n?`<button class="tl" data-a="shall">All${I('chevR')}</button>`:'')}
// the videos under it get a name of their own then
function shAlH(id,cards){const a=shAlso(id);return `<div id="shal">${a}${a&&cards?'<div class="sh sh-nv"><div class="t"><h2>Newest</h2></div></div>':''}</div>`}
{const _=pgMy;pgMy=(id,sid)=>{const h=_(id,sid);if(sid||!myG(id))return h;const at=h.search(/<div class="(cards my-cards|emptyb)/);return at<0?h:h.slice(0,at)+shAlH(id,h.startsWith('<div class="cards',at))+h.slice(at)}}
// the picker: what others added comes first, and says so
{const _=mySugs;mySugs=t=>{const s=_(t);shLoad();const l=shLike(t.id).slice(0,5),m=new Map(l.map(x=>[x.c.id,x.k]));if(!m.size)return s;
  // the list is on screen already when they come in: on top, once
  const L=U.myL,nw=L&&L.for===t.id&&!U.myWant?[...m.keys()].filter(x=>!/added this$/.test(L.why[x]||'')&&!(U.mySeen||new Set()).has(x)):[];if(nw.length){L.ids=[...nw,...L.ids.filter(x=>!nw.includes(x))].slice(0,MYN);nw.forEach(x=>{L.why[x]=ppl(m.get(x))+' added this'})}
  return{...s,all:[...m.keys(),...s.all.filter(x=>!m.has(x))],why:id=>m.has(id)?`${ppl(m.get(id))} added this`:s.why(id)}}}
// a channel's page: who put it there
{const _=pgCreator;pgCreator=id=>{shLoad();const h=_(id),l=Object.keys(SH.g).filter(g=>SH.g[g].some(x=>x.id===id)&&SH.ok[g+'|'+id]==='ok').map(g=>[g,SH.g[g].find(x=>x.id===id)]).filter(x=>x[1]);if(!l.length)return h;
  return h.replace(/(<p class="yc-ln yc-gs">[\s\S]*?<\/p>)/,(m)=>m+`<p class="yc-ln sh-by">Added to ${l.map(([g,x])=>`${esc(G[g].n)} by ${ppl(x.k)}`).join(', ')}</p>`)}}
// its menu: say that it doesn't belong. Sent only when you share; otherwise it is hidden here and that's all
{const _=A.chmenu;A.chmenu=(el,cid)=>{_(el,cid);const g=Object.keys(SH.g).find(g=>SH.g[g].some(x=>x.id===cid)&&!ST.shn[g+'|'+cid]),s=$('#sheet .sg');if(!g||!s)return;
  s.insertAdjacentHTML('beforeend',`<button class="it" data-a="shno" data-id="${g}|${cid}">${I('eyeoff')}<span class="tx">Doesn’t belong in ${esc(G[g].n)}${shOn()?'<small>If several people say so, it goes for everyone</small>':''}</span></button>`)}}
// a genre of yours can stay private, also when you share the others
{const _=myMenuHTML;myMenuHTML=m=>{const h=_(m);if(!shOn())return h;const at=h.indexOf('<button class="it danger"');
  return h.slice(0,at)+`<button class="it" role="checkbox" aria-checked="${m.sh!==0}" data-a="shgen" data-id="${m.id}">${I('share')}<span class="tx">Share its creators<small>People with a genre like this can find them</small></span><span class="chkb">${I('check')}</span></button>`+h.slice(at)}}
/* "Suggest a creator" and "Add it": search by name too, not only a link or a handle */
const shRef=t=>/^@|^UC[\w-]{22}$|\/|youtu\.?be/i.test(t);
{const _=addHTML;addHTML=()=>_().replace('Paste a YouTube link or @handle. genretube runs the slop check before anything reaches your feed.','Search by name, or paste a link. It goes through the slop check first.').replace('placeholder="youtube.com/@handle"','placeholder="Name, @handle or link"').replace('enterkeyhint="go"','enterkeyhint="search"')}
function shFind(){const i=$('#addq'),o=$('#addres');if(!i||!o)return;const t=i.value.trim();if(t.length<2||shRef(t)){o.innerHTML='';return}
  const ws=words(t).map(wre),loc=ws.length?CHS.filter(c=>c.v==='p'&&ws.every(r=>r.test(c.n))).sort((a,b)=>b.su-a.su).slice(0,4):[],seen=new Set(loc.map(c=>c.id)),S=csSearch(t),
    l=[...loc,...S.l.map(x=>x.c).filter(c=>!seen.has(c.id)&&seen.add(c.id)&&!ST.mut.includes(c.id))].slice(0,8);
  o.innerHTML=l.length?`<div class="my-lst sh-f">${l.map((c,i)=>`<button class="my-r" data-a="shpick" data-id="${c.id}" style="--i:${i}">${avi(c,40)}<span class="t"><b>${esc(c.n)}</b><small>${esc([mySu(c),!c.unk&&G[c.g]?G[c.g].n:''].filter(Boolean).join(' · '))||'&nbsp;'}</small></span>${I('chevR')}</button>`).join('')}</div>`
    :`<p class="note">${S.st==='loading'?'Searching YouTube…':`No creators found for “${esc(t)}”.`}</p>`}
let shT=0;document.addEventListener('input',e=>{if(e.target.id!=='addq')return;clearTimeout(shT);U.add.res=null;shT=setTimeout(shFind,300)});
{const _=srRefresh;srRefresh=q=>{_(q);const i=$('#addq');if(sheetOn&&i&&!U.add.res&&i.value.trim().toLowerCase()===String(q).toLowerCase())shFind()}}
{const _=A.addchk;A.addchk=(...a)=>{const t=($('#addq').value||'').trim();clearTimeout(shT);if(t&&!shRef(t)){U.add.q=t;return shFind()}return _(...a)}}
// a channel that passed can go in, there and then: into the sub-genre you came from, or one you choose
{const _=addRes;addRes=()=>{const h=_(),k=U.add&&U.add.k,c=U.add&&CID[U.add.res];if(!c||c.v!=='p')return h;let b;
  if(k){const[g,s]=k.split('/'),inn=(c.g===g&&c.s===s)||inGx(c,g,s);b=`<button class="btn w" data-a="shsug" data-id="${c.id}|${k}"${inn?' disabled':''}>${inn?'Added':`Add to ${esc(subName(g,s)||G[g].n)}`}</button>`}
  else b=`<button class="btn w" data-a="cgen" data-id="${c.id}">Add to a genre</button>`;
  return h.replace(/<span style="flex:1"><\/span>/,()=>'<span style="flex:1"></span>'+b).replace(/<button class="btn w" data-a="follow"/,'<button class="btn" data-a="follow"')}}

/* ---------- actions ---------- */
{const on=(k,f)=>{const _=A[k];A[k]=(el,v)=>{_(el,v);f(el,v)}};
  on('cgmain',(el,v)=>{const[c,g]=v.split('|');if(CID[c]&&CID[c].g===g)shAdd(c,g)});
  on('cgx',(el,v)=>{const[c,k]=v.split('|');((ST.cx||{})[c]||[]).includes(k)?shAdd(c,k):shTake(c,k)});
  on('addcr',(el,k)=>{U.add.k=G[String(k||'').split('/')[0]]?k:''});
  const mine=(id,c)=>{const t=myTgt(id);t&&t.cs.includes(c)?shAdd(c,'my:'+id):shTake(c,'my:'+id)};
  on('myadd',(el,v)=>mine(...v.split('|')));on('myaddc',(el,v)=>mine(...v.split('|')));on('mytog',(el,c)=>mine(cur[1],c));
  const _rm=A.myrm;A.myrm=(el,c)=>{_rm(el,c);shTake(c,'my:'+cur[1])}}
Object.assign(A,{
  shpick(el,id){const c=CID[id],i=$('#addq');if(!c||!i)return;const n=c.n;if(c.v==='p'){U.add.q=n;U.add.res=id;i.value=n;$('#addres').innerHTML=addRes();return}i.value=id;A.addchk();i.value=n},
  shyes(){const q=SH.ask||[];SH.ask=null;ST.set.share=1;save();closeThen(()=>shGo(q))},
  shoff(){SH.ask=null;SH.q=[];ST.set.share=0;save();closeThen(()=>say('Kept on this phone'))},
  shall(){U.shall=1;const y=scrollY;route(false);scrollTo(0,y)},
  shput(el,v){const[id,cid]=v.split('|'),t=myTgt(id),c=CID[cid];if(!t||!c||t.cs.includes(cid))return;el.setAttribute('aria-pressed','true');t.cs.push(cid);myKeep(c);myCheck(c);shAdd(cid,'my:'+id);SH.q=SH.q.filter(x=>x.c!==cid||shOn());save();
    if(shOn()&&t.o.sh!==0){const q=SH.q.filter(x=>x.c===cid);SH.q=SH.q.filter(x=>x.c!==cid);q.forEach(shPut);save()}
    setTimeout(()=>{if(cur[0]!=='my')return;const y=scrollY;route(false);scrollTo(0,y);say(`Added to ${t.n}`,()=>{t.cs.splice(t.cs.indexOf(cid),1);myForget(cid);shTake(cid,'my:'+id);save();const y2=scrollY;route(false);scrollTo(0,y2)})},420)},
  shnot(el,v){ST.shn[v]=1;save();const r=el.closest('.sh-r');if(r)r.classList.add('go');setTimeout(()=>{const y=scrollY;route(false);scrollTo(0,y);say('Not suggested again',()=>{delete ST.shn[v];save();const y2=scrollY;route(false);scrollTo(0,y2)})},260)},
  shno(el,v){const[g,c]=v.split('|');ST.shn[v]=1;save();shTake(c,g);const tell=shOn();if(tell)shSend('not',c,{g});closeThen(()=>{const y=scrollY;route(false);scrollTo(0,y);say(`Hidden in ${G[g].n}`,()=>{delete ST.shn[v];save();if(tell)shSend('unnot',c,{g});const y2=scrollY;route(false);scrollTo(0,y2)})})},
  shgen(el,id){const m=myG(id);if(!m)return;m.sh=m.sh===0?1:0;if(m.sh)delete m.sh;else m.cs.forEach(c=>shTake(c,'my:'+id));save();resheet(myMenuHTML(m))},
  shsug(el,v){const[c,k]=v.split('|'),x=CID[c];if(!x)return;if(k.split('/')[0]===x.g&&x.unk&&!x.s)x.s=k.split('/')[1]||'';ST.cx=ST.cx||{};const l=ST.cx[c]||[];if(!l.includes(k))ST.cx[c]=[...l,k];save();plPut(c);shAdd(c,k);const r=$('#addres');if(r)r.innerHTML=addRes()},
  shback(){const l=Object.keys(ST.shs);if(!l.length)return say('You haven’t shared any channels');confirmSheet('Take back what you shared?','What you added stops counting for others. It stays in your own genres.','Take back',()=>{l.forEach(k=>{const i=k.lastIndexOf('|');shTake(k.slice(i+1),k.slice(0,i))});re();say('Taken back')})}
});
// a sheet closed, or you left the picker: that is when it asks
{const _=closeSheet;closeSheet=s=>{_(s);if(SH.q.length)setTimeout(shFlush,430)}}
addEventListener('hashchange',()=>{if(SH.q.length)setTimeout(shFlush,480)});
shDraw();

SET8.act.shback=()=>A.shback();
