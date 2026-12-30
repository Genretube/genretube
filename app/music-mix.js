/* genretube Music: Automix. When one song runs into the next, the two are mixed the way a DJ would, instead of a plain
   crossfade. Both songs are listened to first (tempo, beats and bars, where the sound really starts and ends, how loud
   each part is, where the singing is), then the moment the first song can leave and the second can come in is picked,
   and the handover is played on the Web Audio clock, to the sample.
   - Tempos close together: a beat-matched blend. The outgoing song is eased onto the new tempo over its last beats,
     the downbeats land together (every beat is kept locked, not only the first), and the bass swaps on a bar line, so
     the two low ends never stack.
   - Tempos far apart: the outgoing song echoes out on its last downbeat, or cuts on the downbeat with a short echo
     tail, or a filter sweep carries it out; a song ending in a long fade gets a soft, long crossfade.
   - Songs from the same album (with "Never across an album" on) join with no gap at all, as made.
   - Until both songs have been listened to, the plain crossfade runs as before.
   Nothing here can stop a song playing: every step falls back to the song's own <audio>, which keeps playing
   underneath (silently) the whole time.
   How the pieces fit: the next song's file is fetched once and the player then plays from that same copy, so nothing
   is downloaded twice. It is decoded, a short piece of its start and of its end is kept, and a worker listens to it.
   During a handover the two ends play from those pieces; the player's <audio> takes over again once the new song has
   fully come in, lined up to within a few milliseconds by matching its sound against the piece. */
'use strict';
(function () {
  const FX = window.GTFX; if (!FX) return;

  /* ---------------- the listening (in a worker, off the main thread) ---------------- */
  const WORK = `'use strict';
const N=512,HOP=128,SR=11025,FPS=SR/HOP;
const rev=new Uint16Array(N),cs=new Float32Array(N/2),sn=new Float32Array(N/2),win=new Float32Array(N);
(function(){const b=Math.log2(N);for(let i=0;i<N;i++){let r=0;for(let k=0;k<b;k++)r|=((i>>k)&1)<<(b-1-k);rev[i]=r}for(let i=0;i<N/2;i++){cs[i]=Math.cos(-2*Math.PI*i/N);sn[i]=Math.sin(-2*Math.PI*i/N)}for(let i=0;i<N;i++)win[i]=.5-.5*Math.cos(2*Math.PI*i/N)})();
function fft(re,im){for(let i=0;i<N;i++){const j=rev[i];if(i<j){let t=re[i];re[i]=re[j];re[j]=t;t=im[i];im[i]=im[j];im[j]=t}}
for(let s=2;s<=N;s<<=1){const h=s>>1,st=N/s;for(let i=0;i<N;i+=s)for(let k=0;k<h;k++){const w=k*st,wr=cs[w],wi=sn[w],a=i+k,b=a+h,xr=re[b]*wr-im[b]*wi,xi=re[b]*wi+im[b]*wr;re[b]=re[a]-xr;im[b]=im[a]-xi;re[a]+=xr;im[a]+=xi}}}
function pct(a,p){const s=Float32Array.from(a).sort();return s.length?s[Math.min(s.length-1,Math.max(0,Math.floor(p*(s.length-1))))]:0}
function norm(v){const n=v.length,R=Math.round(.35*FPS),ps=new Float64Array(n+1);for(let i=0;i<n;i++)ps[i+1]=ps[i]+v[i];const o=new Float32Array(n);let mx=0;
for(let i=0;i<n;i++){const a=Math.max(0,i-R),b=Math.min(n,i+R+1),m=(ps[b]-ps[a])/(b-a),y=Math.max(0,v[i]-1.08*m);o[i]=y;if(y>mx)mx=y}
if(mx>0)for(let i=0;i<n;i++)o[i]=Math.sqrt(o[i]/mx);return o}
function analyse(x){
const dur=x.length/SR;
const rms=w=>{const n=Math.floor(x.length/w),o=new Float32Array(n);for(let i=0;i<n;i++){let s=0;const b=i*w;for(let k=0;k<w;k++){const v=x[b+k];s+=v*v}o[i]=Math.sqrt(s/w)}return o};
const r25=rms(Math.round(SR*.25)),r10=rms(Math.round(SR*.1));
const noise=pct(r25,.05),ref=Math.max(1e-4,pct(r25,.85)),thr=Math.max(.0025,Math.min(noise*2.6,ref*.28),ref*.1);
let aStart=0;for(let i=0;i+6<=r25.length;i++){let act=0,pk=0;for(let k=0;k<6;k++){if(r25[i+k]>=thr)act++;if(r25[i+k]>pk)pk=r25[i+k]}if(act>=4&&pk>=thr*1.45){aStart=Math.max(0,i*.25-.1);break}}
const sil=Math.max(.0015,Math.min(thr*.25,ref*.04));let cEnd=dur;{let i=r25.length-1;while(i>0&&r25[i]<sil)i--;if((r25.length-1-i)*.25>=.35)cEnd=Math.min(dur,(i+1)*.25+.1)}
let lEnd=cEnd;{let i=Math.min(r10.length-1,Math.floor(cEnd*10));while(i>0&&r10[i]<ref*.2)i--;lEnd=Math.min(cEnd,(i+1)*.1)}
// the spectrum, every 11.6 ms: onsets (all and low end), and the bands for the singing guess
const F=Math.max(0,Math.floor((x.length-N)/HOP)+1),full=new Float32Array(F),low=new Float32Array(F),eL=new Float32Array(F),eM=new Float32Array(F),eH=new Float32Array(F),fl=new Float32Array(F);
const re=new Float32Array(N),im=new Float32Array(N);let prev=new Float32Array(N/2+1),cur=new Float32Array(N/2+1);
for(let f=0;f<F;f++){const b=f*HOP;for(let k=0;k<N;k++){re[k]=x[b+k]*win[k];im[k]=0}fft(re,im);let sf=0,sl=0,pl=0,pm=0,ph=0,lg=0;
for(let k=1;k<=N/2;k++){const p=re[k]*re[k]+im[k]*im[k],m=Math.log1p(Math.sqrt(p)*10);cur[k]=m;const d=m-prev[k];if(d>0){sf+=d;if(k<=7)sl+=d}if(k<=11)pl+=p;else if(k<=185){pm+=p;lg+=Math.log(p+1e-12)}else ph+=p}
full[f]=sf;low[f]=sl;eL[f]=pl;eM[f]=pm;eH[f]=ph;fl[f]=pm>0?Math.exp(lg/174)/(pm/174):0;const t=prev;prev=cur;cur=t}
const on=norm(full),onL=norm(low),env=new Float32Array(F);for(let i=0;i<F;i++)env[i]=on[i]+.5*onL[i];
// tempo: autocorrelation of the onsets from the first sound, for up to 200 s
let bpm=0,conf=0,beats=new Float32Array(0),db=0;
const a0f=Math.floor(aStart*FPS),e0=Math.min(F,a0f+Math.round(200*FPS)),n=e0-a0f;
if(n>FPS*20){
const seg=env.subarray(a0f,e0);let mean=0;for(let i=0;i<n;i++)mean+=seg[i];mean/=n;const y=new Float32Array(n);for(let i=0;i<n;i++)y[i]=seg[i]-mean;
const LMAX=Math.ceil(2*60*FPS/60)+2,c=new Float32Array(LMAX+1);for(let l=0;l<=LMAX;l++){let s=0;for(let i=0;i+l<n;i++)s+=y[i]*y[i+l];c[l]=s/(n-l)}const c0=c[0]||1;for(let l=0;l<=LMAX;l++)c[l]/=c0;
const ci=l=>{const i=Math.floor(l),f=l-i;return i+1<=LMAX?c[i]*(1-f)+c[i+1]*f:0};
const lo=Math.floor(60*FPS/200),hi=Math.ceil(60*FPS/70),sc=new Float32Array(hi+2);let L=lo,bs=-1e9;
for(let l=lo;l<=hi;l++){const b=60*FPS/l;sc[l]=c[l]+.42*ci(2*l)+.08*Math.exp(-.5*Math.pow((b-118)/75,2));if(sc[l]>bs){bs=sc[l];L=l}}
let ru=-1e9;for(let l=lo;l<=hi;l++)if(Math.abs(l-L)>2&&sc[l]>ru)ru=sc[l];
let Lf=L;if(L>lo&&L<hi){const a=sc[L-1],b=sc[L],cc=sc[L+1],den=a-2*b+cc;if(den<0)Lf=L+.5*(a-cc)/den}
// which level of the beat: half, as found, or double (a 150 BPM song otherwise comes back at 75)
let T=Lf,bv=-1e9;for(const m of [.5,1,2]){const l=Lf*m,b=60*FPS/l;if(b<60||b>220||l>LMAX-1)continue;const v=ci(l)*Math.exp(-.5*Math.pow(Math.log2(b/120)/.7,2));if(v>bv){bv=v;T=l}}
// where the beats fall: a comb over the first 30 s, then a phase-locked tracker over the whole song, twice
const at=(i)=>{const k=Math.floor(i),f=i-k;return k>=0&&k+1<F?env[k]*(1-f)+env[k+1]*f:0};
const comb=(T0,from)=>{let bp=0,bv2=-1;for(let p=0;p<T0;p+=.25){let s=0;for(let t=from+p;t<Math.min(F,from+30*FPS);t+=T0)s+=at(t);if(s>bv2){bv2=s;bp=p}}return from+bp};
const track=(T0,start)=>{let T1=T0,t=start;const o=[];let hits=0;while(t<F-1){const w=Math.max(1,Math.round(.25*T1)),r0=Math.round(t);let bi=-1,bv3=0;for(let k=Math.max(0,r0-w);k<=Math.min(F-1,r0+w);k++)if(env[k]>bv3){bv3=env[k];bi=k}
if(bi>=0&&bv3>.15){let p=bi;if(bi>0&&bi<F-1){const a=env[bi-1],b=env[bi],cc=env[bi+1],den=a-2*b+cc;if(den<0)p=bi+.5*(a-cc)/den}const err=p-t;t+=.2*err;T1+=.01*err;T1=Math.min(T0*1.03,Math.max(T0*.97,T1));hits++}o.push(t);t+=T1}return{o,hits}};
let p1=track(T,comb(T,a0f));
if(p1.o.length>16){const iv=[];for(let i=1;i<p1.o.length;i++)iv.push(p1.o[i]-p1.o[i-1]);iv.sort((a,b)=>a-b);const Tm=iv[iv.length>>1];if(Math.abs(Tm-T)/T<.03)T=Tm}
const p2=track(T,comb(T,a0f));
const bias=(N/2)/SR;beats=new Float32Array(p2.o.length);for(let i=0;i<p2.o.length;i++)beats[i]=p2.o[i]/FPS+bias;
bpm=60*FPS/T;
const hit=p2.o.length?p2.hits/p2.o.length:0,sep=bs>0?Math.max(0,Math.min(1,(bs-ru)/Math.abs(bs)*3)):0;conf=Math.max(0,Math.min(1,.6*hit+.4*sep));
// the downbeat: of the four places in a bar, the one where the low end (the kick) hits hardest
let bS=-1;for(let o=0;o<4;o++){let s=0,cnt=0;for(let k=o;k<Math.min(p2.o.length,256);k+=4){const f=Math.round(p2.o[k]);let m=0,mf=0;for(let q=-2;q<=2;q++){const ix=f+q;if(ix>=0&&ix<F){if(onL[ix]>m)m=onL[ix];if(on[ix]>mf)mf=on[ix]}}s+=m+.4*mf;cnt++}s/=Math.max(1,cnt);if(s>bS){bS=s;db=o}}
}
// loudness at 10 Hz, the low end at 10 Hz, the singing guess at 2 Hz (relative to the song's own loud level)
const e10=new Uint8Array(r10.length);for(let i=0;i<r10.length;i++)e10[i]=Math.min(255,Math.round(r10[i]/ref*100));
const fpb=FPS/10,nb=Math.floor(F/fpb),lo10=new Float32Array(nb);for(let i=0;i<nb;i++){let s=0;const a=Math.floor(i*fpb),b=Math.floor((i+1)*fpb);for(let k=a;k<b;k++)s+=eL[k];lo10[i]=Math.sqrt(s/Math.max(1,b-a))}
const lref=Math.max(1e-9,pct(lo10,.85)),lo8=new Uint8Array(nb);for(let i=0;i<nb;i++)lo8[i]=Math.min(255,Math.round(lo10[i]/lref*100));
const fph=FPS/2,nv=Math.floor(F/fph),voc=new Uint8Array(nv);for(let i=0;i<nv;i++){let a=0,b=0,cc=0,f=0;const s0=Math.floor(i*fph),s1=Math.floor((i+1)*fph);for(let k=s0;k<s1;k++){a+=eL[k];b+=eM[k];cc+=eH[k];f+=fl[k]}const tot=a+b+cc;if(tot<=0)continue;
const mid=b/tot,lr=a/tot,flt=f/Math.max(1,s1-s0);let v=1/(1+Math.exp(-(-2.4+5.2*mid-.8*lr+.6*flt)));const ri=Math.min(r25.length-1,Math.floor(i*2));if(r25[ri]<=ref*.25)v*=.3;voc[i]=Math.round(v*255)}
// the shape: where the intro ends, where the outro starts, and a sudden drop near the end (an energy cliff)
const bt=bpm?60/bpm:0,ph=bt?32*bt:16;const db0=beats.length>db?beats[db]:aStart;
const winAvg=(t0,t1)=>{const a=Math.max(0,Math.floor(t0*4)),b=Math.min(r25.length,Math.ceil(t1*4));let s=0;for(let i=a;i<b;i++)s+=r25[i];return b>a?s/(b-a):0};
const snap=t=>{if(!beats.length)return t;let best=t,bd=1e9;for(let k=db;k<beats.length;k+=4){const d=Math.abs(beats[k]-t);if(d<bd){bd=d;best=beats[k]}}return best};
let introEnd=db0+ph;for(let t=aStart;t<Math.min(dur-4,60);t+=.25)if(winAvg(t,t+4)>=ref*.62){introEnd=Math.max(introEnd,t);break}introEnd=Math.min(48,snap(introEnd));
let outroStart=0;for(let t=Math.max(introEnd,cEnd*.6);t<cEnd-4;t+=.25){if(winAvg(t,t+4)<ref*.68&&winAvg(t,cEnd)<ref*.72){let rec=false;for(let u=t+4;u<cEnd-3;u+=.5)if(winAvg(u,u+3)>ref*.9){rec=true;break}if(!rec){outroStart=snap(t);break}}}
let cliff=0;for(let t=cEnd-4;t>cEnd*.55;t-=.1){const before=winAvg(t-4,t),after=winAvg(t,t+4);if(before>=ref*.75&&after<before*.45){cliff=snap(t);break}}
return{v:1,dur,bpm,conf,beats,db,e10,lo8,voc,aStart,cEnd,lEnd,introEnd,outroStart,cliff,loud:20*Math.log10(ref)}}
onmessage=e=>{try{postMessage({n:e.data.n,ok:1,a:analyse(new Float32Array(e.data.x))})}catch(err){postMessage({n:e.data.n,ok:0,err:String(err&&err.stack||err)})}};`;

  let H = null;                        // what music.js lends (init)
  const LOG = [];
  const log = (...a) => { LOG.push([Math.round(performance.now()), ...a]); if (LOG.length > 500) LOG.shift(); };
  const R = new Map();                 // song id -> { a: analysis, head, tail, blob, burl, raw, ld }
  const FAIL = new Map();              // song id -> when listening to it failed (tried again after 10 minutes)
  let DONE = new WeakSet();            // the songs (as played this time) whose ending is handled
  let QUEUE = [], BUSY = null, PLAN = null, MIX = null, WK = null, TAP = null, TAPBUF = null;
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  // decoding a song takes about 90 MB for a few seconds: phones that report under 2 GB don't do it (they crossfade),
  // 2 GB ones only for songs up to five and a half minutes
  const memOK = () => { const m = navigator.deviceMemory; return !m || m >= 2; };
  const lenCap = () => { const m = navigator.deviceMemory; return !m || m >= 4 ? 600 : 330; };
  let doneId = '';
  const isDone = cur => DONE.has(cur) || doneId === cur.id;
  const setDone = cur => { DONE.add(cur); doneId = cur.id; };
  const unblob = u => setTimeout(() => URL.revokeObjectURL(u), 30000);   // late: a crossfade may still be reading it
  const g = () => FX._g();

  function worker() {
    if (WK) return WK;
    const u = URL.createObjectURL(new Blob([WORK], { type: 'application/javascript' }));
    WK = new Worker(u); URL.revokeObjectURL(u); WK.q = new Map(); WK.n = 0;
    WK.onmessage = e => { const r = WK.q.get(e.data.n); if (!r) return; WK.q.delete(e.data.n); if (e.data.ok) r.ok(e.data.a); else r.no(new Error(e.data.err)); };
    WK.onerror = e => { for (const r of WK.q.values()) r.no(new Error('worker ' + (e.message || ''))); WK.q.clear(); try { WK.terminate(); } catch (x) { /* gone */ } WK = null; };
    return WK;
  }
  const analyse = x => new Promise((ok, no) => { const w = worker(), n = ++w.n; w.q.set(n, { ok, no }); w.postMessage({ n, x: x.buffer }, [x.buffer]); });

  // a piece of the decoded song, kept small (16-bit, both channels)
  function cut(buf, t0, t1) {
    const sr = buf.sampleRate, i0 = Math.max(0, Math.floor(t0 * sr)), i1 = Math.min(buf.length, Math.ceil(t1 * sr)), n = Math.max(0, i1 - i0), ch = [];
    for (let c = 0; c < 2; c++) {
      const src = buf.getChannelData(Math.min(c, buf.numberOfChannels - 1)), o = new Int16Array(n);
      for (let i = 0; i < n; i++) { const v = src[i0 + i]; o[i] = v >= 1 ? 32767 : v <= -1 ? -32768 : (v * 32767) | 0; }
      ch.push(o);
    }
    return { sr, t0: i0 / sr, t1: i1 / sr, ch };
  }
  function toBuf(ctx, p) {
    const n = p.ch[0].length, b = ctx.createBuffer(2, n, p.sr);
    for (let c = 0; c < 2; c++) { const f = b.getChannelData(c), s = p.ch[c]; for (let i = 0; i < n; i++) f[i] = s[i] / 32768; }
    return b;
  }

  // listen to one song: fetch it (the player will play this same copy), decode, keep its two ends, analyse
  async function listen(tr, role) {
    const id = tr.id, G = g(); if (!G) throw new Error('no graph');
    const lim = lenCap();
    if (tr.d && tr.d > lim) throw new Error('too long');
    const info = await H.src(tr); if (!info || !info.u) throw new Error('no source');
    if (role === 'cur' && !info.off && H.metered()) throw new Error('metered: not fetching the song twice');
    const t0 = performance.now();
    const res = await fetch(info.u); if (!res.ok) throw new Error('fetch ' + res.status);
    const ab = await res.arrayBuffer(), kb = Math.round(ab.byteLength / 1024);
    const blob = info.off || role === 'cur' ? null : new Blob([ab], { type: res.headers.get('content-type') || 'audio/webm' });
    const t1 = performance.now();
    const buf = await G.ctx.decodeAudioData(ab);
    if (buf.duration > lim) throw new Error('too long');
    const oc = new OfflineAudioContext(1, Math.ceil(buf.duration * 11025), 11025), s = oc.createBufferSource();
    s.buffer = buf; s.connect(oc.destination); s.start();
    const mono = await oc.startRendering();
    const t2 = performance.now();
    const a = await analyse(new Float32Array(mono.getChannelData(0)));
    a.id = id;
    const rec = { id, a, blob, burl: null, raw: info.raw, ld: info.ld, off: info.off,
      head: cut(buf, 0, Math.min(buf.duration, 80, Math.max(50, a.aStart + 42))),
      tail: cut(buf, Math.max(0, buf.duration - 46), buf.duration) };
    log('listened', id, { role, kb, fetch: Math.round(t1 - t0), decode: Math.round(t2 - t1), analyse: Math.round(performance.now() - t2), bpm: +a.bpm.toFixed(2), conf: +a.conf.toFixed(2), aStart: +a.aStart.toFixed(2), cEnd: +a.cEnd.toFixed(2), lEnd: +a.lEnd.toFixed(2), dur: +a.dur.toFixed(2), beats: a.beats.length });
    return rec;
  }
  function want(tr, role) {
    if (!tr || R.has(tr.id) || (BUSY && BUSY.id === tr.id) || QUEUE.some(q => q.tr.id === tr.id)) return;
    const f = FAIL.get(tr.id); if (f && Date.now() - f < 600000) return;
    QUEUE.push({ tr, role }); pump();
  }
  async function pump() {
    if (BUSY || !QUEUE.length) return;
    const job = QUEUE.shift(); BUSY = job.tr;
    try {
      const keep = new Set([H.cur() && H.cur().id, H.nextUp() && H.nextUp().id]);
      if (keep.has(job.tr.id)) { const r = await listen(job.tr, job.role); R.set(r.id, r); trim(); }
    } catch (e) { FAIL.set(job.tr.id, Date.now()); log('listen failed', job.tr.id, String(e && e.message || e)); }
    BUSY = null; setTimeout(pump, 50);
  }
  // keep only what the songs playing now and next need (a song's start is let go once it has come in)
  function trim() {
    const cur = H.cur(), nx = H.nextUp(), keep = new Set([cur && cur.id, nx && nx.id]);
    if (MIX) { keep.add(MIX.P.A); keep.add(MIX.P.B); }
    for (const [id, r] of R) if (!keep.has(id)) { if (r.burl) unblob(r.burl); R.delete(id); }
    QUEUE = QUEUE.filter(q => keep.has(q.tr.id));
  }

  /* ---------------- the plan: when the first song leaves, how the second comes in ---------------- */
  const hash = s => { let h = 5381; for (let i = 0; i < s.length; i++) h = (h * 33 + s.charCodeAt(i)) >>> 0; return h; };
  const avg = (arr, hz, t0, t1, scale) => { const i0 = Math.max(0, Math.floor(t0 * hz)), i1 = Math.min(arr.length, Math.ceil(t1 * hz)); let s = 0; for (let i = i0; i < i1; i++) s += arr[i]; return i1 > i0 ? s / (i1 - i0) / scale : 0; };
  // a beat grid at another tempo level: every second beat, starting on a downbeat
  function grid(a, half) {
    if (!half) return { bs: a.beats, db: a.db };
    const o = []; for (let i = a.db % 2; i < a.beats.length; i += 2) o.push(a.beats[i]);
    return { bs: o, db: Math.floor(a.db / 2) % 4 };
  }
  const isDown = (i, db) => ((i - db) % 4 + 4) % 4 === 0;
  const beatAt = (bs, i) => i + 1 < bs.length ? bs[i + 1] - bs[i] : bs[i] - bs[i - 1];

  function blendPlan(a, b, tA0, hB1, endMax, shortest) {
    const r0 = b.bpm / a.bpm, opts = [[r0, 0, 0], [r0 * 2, 0, 1], [r0 / 2, 1, 0]].map(([r, ha, hb]) => ({ r, ha, hb, d: Math.abs(Math.log(r)) })).sort((x, y) => x.d - y.d);
    const best = opts[0]; if (best.d > Math.log(1.06)) return null;
    const A = grid(a, best.ha), B = grid(b, best.hb), bt = 60 / a.bpm * (best.ha ? 2 : 1);
    for (const K of [32, 16, 8]) {
      if (K * bt > Math.min(28, shortest * .25)) continue;
      // the latest bar line (a phrase line if one is near) where K beats of overlap still end before the song does
      let iM = -1;
      for (let i = A.bs.length - 1 - K; i >= 5; i--) {
        if (!isDown(i, A.db)) continue;
        if (A.bs[i + K] > endMax) continue;
        if (A.bs[i - 4] - 1.6 < tA0) break;
        iM = i; break;
      }
      if (iM < 0) continue;
      for (let i = iM; i >= iM - 12 && i >= 5; i -= 4) if (((i - A.db) % 16 + 16) % 16 === 0 && A.bs[i - 4] - 1.6 >= tA0) { iM = i; break; }
      // the second song comes in on its first downbeat
      let jS = -1;
      for (let j = 0; j < B.bs.length - K - 1; j++) { if (!isDown(j, B.db) || B.bs[j] < b.aStart - .05) continue; jS = j; break; }
      if (jS < 0 || B.bs[jS + K] > hB1 || B.bs[jS] > 30) continue;
      // every beat of the overlap locked: the first song's speed, beat by beat
      const rates = []; let bad = false;
      for (let k = 0; k < K; k++) { const r = (A.bs[iM + k + 1] - A.bs[iM + k]) / (B.bs[jS + k + 1] - B.bs[jS + k]); if (!(Math.abs(r - 1) <= .08)) { bad = true; break; } rates.push(r); }
      if (bad) continue;
      // singing over singing: a shorter overlap
      const va = avg(a.voc, 2, A.bs[iM], A.bs[iM + K], 255), vb = avg(b.voc, 2, B.bs[jS], B.bs[jS + K], 255);
      if (K > 8 && va > .58 && vb > .58) continue;
      return { k: 'blend', K, Tm: A.bs[iM], pre: Array.from(A.bs.slice(iM - 4, iM + 1)), aB: Array.from(A.bs.slice(iM, iM + K + 1)), bB: Array.from(B.bs.slice(jS, jS + K + 1)), b0: B.bs[jS], rates, r: best.r, va: +va.toFixed(2), vb: +vb.toFixed(2) };
    }
    return null;
  }
  function lastDown(a, tMax, tMin) {
    if (!a.beats.length) return null;
    let iL = -1; for (let i = a.beats.length - 2; i >= 1; i--) { if (!isDown(i, a.db)) continue; if (a.beats[i] <= tMax) { iL = i; break; } }
    if (iL < 0 || a.beats[iL] < tMin) return null;
    for (let i = iL; i >= iL - 16 && i >= 1; i -= 4) if (((i - a.db) % 16 + 16) % 16 === 0 && a.beats[i] >= tMin) return i;
    return iL;
  }
  function plan(ra, rb, same) {
    const a = ra.a, b = rb.a, P = { A: a.id, B: b.id };
    const tA0 = ra.tail.t0 + .4, hB1 = rb.head.t1 - 7, shortest = Math.min(a.dur, b.dur);
    if (b.dur < 45 || a.dur < 45) return null;
    if (same) {
      // same album: no gap, as made; only long dead air is skipped
      const jA = a.dur - a.cEnd > 2 ? a.cEnd + .4 : a.dur - .08, jB = b.aStart > 2 ? b.aStart - .25 : 0;
      if (jA - 1.6 < tA0) return null;
      return Object.assign(P, { k: 'seam', Tm: jA, b0: jB, mH: jA - 1.5 });
    }
    const C = .45, okA = a.conf >= C && a.beats.length > 64, okB = b.conf >= C && b.beats.length > 64;
    const endMax = Math.min(a.cEnd - .25, a.lEnd + 2);
    if (okA && okB) { const bl = blendPlan(a, b, tA0, hB1, endMax, shortest); if (bl) return Object.assign(P, bl, { mH: bl.pre[0] - 1.5 }); }
    const hs = hash(a.id + ':' + b.id);
    const endLoud = avg(a.e10, 10, a.lEnd - 5, a.lEnd - 1, 100), startLoud = avg(b.e10, 10, b.aStart, b.aStart + 2, 100);
    const C2 = [];
    const bFirst = () => { if (!okB) return null; for (let j = 0; j < b.beats.length; j++) if (isDown(j, b.db) && b.beats[j] >= b.aStart - .05) return b.beats[j] - b.aStart < 1.5 ? b.beats[j] : null; return null; };
    if (okA) {
      const iE = lastDown(a, Math.min(a.lEnd, a.cEnd - 1), tA0 + 3.5);
      if (iE != null) {
        const Tm = a.beats[iE], bt = beatAt(a.beats, iE), bf = bFirst();
        if (Tm - bt - 1.5 >= tA0) {
          C2.push([{ k: 'echo', Tm, bt, b0: bf != null ? bf : Math.max(0, b.aStart - .02), strong: startLoud > .6, btB: okB ? 60 / b.bpm : .5, dl: hs & 1 ? .75 : .5, mH: Tm - bt - 1.5 }, 2]);
          if (bf != null && startLoud > .7 && endLoud > .6) C2.push([{ k: 'cut', Tm, bt, b0: bf, mH: Tm - bt - 1.5 }, 1.5]);
        }
      }
    }
    const soft = endLoud < .45 && startLoud < .55;
    {
      let L = Math.min(soft ? 11 : 8, shortest * .25), Tm = Math.min(a.lEnd + (soft ? 3 : 1), a.cEnd) - L;
      if (Tm - 1.5 < tA0) { Tm = tA0 + 1.5; L = Math.min(a.cEnd, a.lEnd + 3) - Tm; }
      const b0 = Math.max(0, b.aStart - .1);
      if (L >= 3 && b0 + L + 7 <= rb.head.t1) C2.push([{ k: soft ? 'soft' : 'filter', Tm, L, b0, mH: Tm - 1.5 }, soft ? 3 : 1]);
    }
    if (!C2.length) return null;
    const tot = C2.reduce((s, c) => s + c[1], 0); let x = (hs % 1000) / 1000 * tot;
    for (const [p, w] of C2) { if ((x -= w) <= 0) return Object.assign(P, p); }
    return Object.assign(P, C2[C2.length - 1][0]);
  }

  /* ---------------- where the player really is: its sound matched against the decoded piece ---------------- */
  function tapOn() {
    const G = g(); if (!G) return false;
    if (!TAP) { TAP = G.ctx.createAnalyser(); TAP.fftSize = 32768; TAPBUF = new Float32Array(TAP.fftSize); }
    if (!TAP.__on) { G.main.connect(TAP); TAP.__on = true; }
    return true;
  }
  function tapOff() { if (TAP && TAP.__on) { try { g().main.disconnect(TAP); } catch (e) { /* gone */ } TAP.__on = false; } }
  function capture() {
    const ctx = g().ctx;
    for (let k = 0; k < 4; k++) { const c1 = ctx.currentTime; TAP.getFloatTimeDomainData(TAPBUF); const c2 = ctx.currentTime; if (c1 === c2) return c2; }
    return null;
  }
  // guess(c): roughly what media time the player is at, at Web Audio time c. Returns { c, m, q }: at time c it was at m
  function locate(reg, guess, span) {
    const c = capture(); if (c == null) return null;
    const sr = g().ctx.sampleRate; if (reg.sr !== sr) return null;
    const W = 8192, D = 8, S = Math.round((span || .25) * sr), cap = TAPBUF.subarray(TAPBUF.length - W);
    let ce = 0; for (let i = 0; i < W; i++) ce += cap[i] * cap[i]; if (ce / W < 1e-7) return null;   // silence: nothing to match
    const mEnd = guess(c), i0 = Math.round((mEnd - reg.t0) * sr) - W - S, L = reg.ch[0], Rr = reg.ch[1];
    if (i0 < 0 || i0 + W + 2 * S + 2 >= L.length) return null;
    const w = W / D, s = Math.floor(S / D), capD = new Float32Array(w), nr = Math.floor((W + 2 * S) / D), refD = new Float32Array(nr), ps = new Float64Array(nr + 1);
    for (let i = 0; i < w; i++) { let v = 0; for (let k = 0; k < D; k++) v += cap[i * D + k]; capD[i] = v; }
    for (let i = 0; i < nr; i++) { let v = 0; for (let k = 0; k < D; k++) { const j = i0 + i * D + k; v += L[j] + Rr[j]; } refD[i] = v / 65536; ps[i + 1] = ps[i] + refD[i] * refD[i]; }
    let ec = 0; for (let i = 0; i < w; i++) ec += capD[i] * capD[i];
    let best = -2, bl = 0, second = -2;
    const nc = new Float32Array(2 * s + 1);
    for (let l = 0; l <= 2 * s; l++) { let dot = 0; for (let i = 0; i < w; i++) dot += refD[l + i] * capD[i]; const er = ps[l + w] - ps[l]; const v = dot / Math.sqrt(er * ec + 1e-12); nc[l] = v; if (v > best) { best = v; bl = l; } }
    for (let l = 0; l <= 2 * s; l++) if (Math.abs(l - bl) > 3 && nc[l] > second) second = nc[l];
    // fine: every sample around the best
    let fb = -2, fl = 0; const fv = {};
    for (let l = bl * D - D; l <= bl * D + D; l++) {
      if (l < 0 || l + W + i0 >= L.length) continue;
      let dot = 0, er = 0; for (let i = 0; i < W; i++) { const r = (L[i0 + l + i] + Rr[i0 + l + i]) / 65536; dot += r * cap[i]; er += r * r; }
      const v = dot / Math.sqrt(er * ce + 1e-12); fv[l] = v; if (v > fb) { fb = v; fl = l; }
    }
    let sub = 0; if (fv[fl - 1] != null && fv[fl + 1] != null) { const a = fv[fl - 1], b = fv[fl], cc = fv[fl + 1], den = a - 2 * b + cc; if (den < 0) sub = .5 * (a - cc) / den; }
    return { c, m: reg.t0 + (i0 + fl + sub + W) / sr, q: fb, sep: best - second };
  }
  // three readings that agree (to 4 ms, or tol), or the best there was
  async function fix(reg, guess, tries, span, tol) {
    const got = [];
    for (let k = 0; k < (tries || 8); k++) {
      const l = locate(reg, guess, span);
      if (l && l.q > .5) {
        got.push(l);
        const ok = got.filter(x => Math.abs((x.m - x.c) - (l.m - l.c)) < (tol || .004));
        if (ok.length >= 3) { ok.sort((x, y) => (x.m - x.c) - (y.m - y.c)); return Object.assign({ good: true }, ok[1]); }
      }
      await sleep(140);
    }
    got.sort((x, y) => y.q - x.q);
    return got[0] ? Object.assign({ good: false }, got[0]) : null;
  }

  /* ---------------- the handover itself ---------------- */
  function chain(ctx, bus, buf) {
    const s = ctx.createBufferSource(); s.buffer = buf;
    const gn = ctx.createGain(); gn.gain.value = 0;
    const ls = ctx.createBiquadFilter(); ls.type = 'lowshelf'; ls.frequency.value = 220; ls.gain.value = 0;
    const pk = ctx.createBiquadFilter(); pk.type = 'peaking'; pk.frequency.value = 1000; pk.Q.value = .8; pk.gain.value = 0;
    const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 10; hp.Q.value = .707;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = Math.min(22000, ctx.sampleRate / 2 - 100); lp.Q.value = .707;
    const send = ctx.createGain(); send.gain.value = 0;
    s.connect(gn); gn.connect(ls); ls.connect(pk); pk.connect(hp); hp.connect(lp); lp.connect(bus); lp.connect(send);
    return { s, gn, ls, pk, hp, lp, send, nodes: [s, gn, ls, pk, hp, lp, send] };
  }
  function echo(ctx, bus, delay, fbk) {
    const d = ctx.createDelay(2); d.delayTime.value = delay;
    const fb = ctx.createGain(); fb.gain.value = fbk;
    const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 300;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 3500;
    const out = ctx.createGain(); out.gain.value = .8;
    d.connect(lp); lp.connect(hp); hp.connect(fb); fb.connect(d); hp.connect(out); out.connect(bus);
    return { inp: d, out, nodes: [d, fb, hp, lp, out] };
  }
  const curve = (f, n = 96) => { const c = new Float32Array(n); for (let i = 0; i < n; i++) c[i] = Math.max(0, f(i / (n - 1))); return c; };
  const sets = (p, v, t) => { p.cancelScheduledValues(t); p.setValueAtTime(v, t); };

  async function start(P) {
    const cur = H.cur(), au = H.au(), G = g();
    const ra = R.get(P.A), rb = R.get(P.B);
    if (!G || !ra || !rb || !ra.tail || !rb.head || !cur || cur.id !== P.A) return false;
    const ctx = G.ctx, src0 = au.currentSrc || au.src;
    setDone(cur);
    MIX = { P, phase: 'cal', T: [], nodes: [], cur, srcA: src0, t0: performance.now(), au, ctx };
    if (!tapOn()) { MIX = null; return false; }
    // 1. where the player is, to the sample
    const c0 = ctx.currentTime, m0 = au.currentTime;
    const loc = await fix(ra.tail, c => m0 + (c - c0), 8, .25);
    if (!MIX || MIX.P !== P) return false;
    if (MIX.dirty || au.paused || (au.currentSrc || au.src) !== src0 || H.cur() !== cur || !H.ok() || !(H.nextUp() && H.nextUp().id === P.B)) { log('cancelled', 'the player changed while lining up'); MIX = null; tapOff(); return false; }
    let mAt;
    if (loc) mAt = c => loc.m + (c - loc.c);
    else { const c1 = ctx.currentTime, m1 = au.currentTime; mAt = c => m1 + (c - c1); }
    const xA = loc && loc.good ? .02 : loc ? .06 : .09;
    const tH = ctx.currentTime + Math.max(.25, P.mH - mAt(ctx.currentTime));
    const tHmin = ctx.currentTime + .2;
    if (P.mH - mAt(ctx.currentTime) < .2 || tH < tHmin) { log('cancelled', 'too late'); MIX = null; tapOff(); return false; }
    log('located', { good: !!(loc && loc.good), q: loc ? +loc.q.toFixed(3) : 0, sep: loc ? +loc.sep.toFixed(3) : 0, vsPlayer: loc ? Math.round((loc.m - (m0 + (loc.c - c0))) * 1000) : null, inS: +(tH - ctx.currentTime).toFixed(2) });
    // 2. the two ends, on the Web Audio clock (from here on, abort() undoes every step)
    const LA = G.lvl.gain.value > .01 ? G.lvl.gain.value : FX.levelGain(ra.ld), LB = FX.levelGain(rb.ld);
    const bufA = toBuf(ctx, ra.tail), bufB = toBuf(ctx, rb.head);
    Object.assign(MIX, { phase: 'run', LA, LB, tH });
    const bus = ctx.createGain(); MIX.nodes.push(bus); bus.connect(G.eqIn);
    const A = chain(ctx, bus, bufA), B = chain(ctx, bus, bufB);
    MIX.A = A; MIX.B = B; MIX.nodes.push(...A.nodes, ...B.nodes);
    FX._hold = true; FX._held = LB;
    // the first song moves from the player to its piece: the same sound, crossed in 20 ms
    const mH = mAt(tH);
    A.s.start(tH, Math.max(0, mH - ra.tail.t0));
    sets(A.gn.gain, 0, tH); A.gn.gain.linearRampToValueAtTime(LA, tH + xA);
    const lv = G.lvl.gain; lv.cancelScheduledValues(ctx.currentTime); lv.setValueAtTime(lv.value, ctx.currentTime); lv.setValueAtTime(lv.value, tH); lv.linearRampToValueAtTime(0, tH + xA);
    // the first song's place over time (for putting the player back if anything stops the mix)
    const segs = [{ c: tH, m: mH, r: 1 }];
    const rateAt = (c, r) => { const L = segs[segs.length - 1]; segs.push({ c, m: L.m + (c - L.c) * L.r, r }); A.s.playbackRate.setValueAtTime(r, c); };
    MIX.mA = c => { let s = segs[0]; for (const x of segs) if (x.c <= c) s = x; return s.m + (c - s.c) * s.r; };
    let tM, tE, tB, tN, uiOn, uiOff, b0 = P.b0;
    const k = P.k;
    if (k === 'blend') {
      // eased onto the new tempo over the last four beats before the overlap, then locked beat by beat
      let t = tH + (P.pre[0] - mH);
      const r0 = P.rates[0];
      for (let q = 0; q < 4; q++) { const r = 1 + (r0 - 1) * (q + 1) / 5; rateAt(t, r); t += (P.pre[q + 1] - P.pre[q]) / r; }
      tM = t; const bAt = [tM];
      for (let q = 0; q < P.K; q++) { rateAt(t, P.rates[q]); t += P.bB[q + 1] - P.bB[q]; bAt.push(t); }
      tE = t; tB = tM;
      const half = P.K / 2, tS = bAt[half], qb = (bAt[half + 1] - bAt[half]) / 4, dur = tE - tM;
      const trim = x => 1 - .22 * Math.sin(Math.PI * x);   // a curve can't share its start with another step: each starts from where the last one left it
      A.gn.gain.setValueCurveAtTime(curve(x => (x < .45 ? 1 : Math.cos((x - .45) / .55 * Math.PI / 2)) * trim(x) * LA), tM, dur);
      B.gn.gain.setValueCurveAtTime(curve(x => (x > .55 ? 1 : Math.sin(x / .55 * Math.PI / 2)) * trim(x) * LB), tM, dur);
      // the bass swap, on the middle downbeat
      sets(B.ls.gain, -26, tM - .01); B.ls.gain.setValueAtTime(-26, tS - qb); B.ls.gain.linearRampToValueAtTime(0, tS);
      A.ls.gain.setValueAtTime(0, tS - qb); A.ls.gain.linearRampToValueAtTime(-26, tS);
      sets(B.pk.gain, -4, tM - .01); B.pk.gain.setValueAtTime(-4, tS); B.pk.gain.linearRampToValueAtTime(0, tS + 8 * qb);
      A.hp.frequency.setValueAtTime(10, tE - 8 * qb); A.hp.frequency.exponentialRampToValueAtTime(260, tE);
      A.s.stop(tE + .1);
      tN = tS - .05; uiOn = tM; uiOff = tE;
      MIX.check = { swapAt: +(tS - tM).toFixed(3), overlap: +dur.toFixed(3) };
    } else if (k === 'echo' || k === 'cut') {
      tM = tH + (P.Tm - mH);
      const bt = P.bt, ec = echo(ctx, bus, k === 'cut' ? bt / 2 : bt * P.dl, k === 'cut' ? .42 : .55); MIX.nodes.push(...ec.nodes);
      A.send.connect(ec.inp);
      sets(A.send.gain, 0, tH); A.send.gain.setValueAtTime(0, tM - (k === 'cut' ? bt / 2 : bt)); A.send.gain.linearRampToValueAtTime(k === 'cut' ? .7 : .85, tM); A.send.gain.setValueAtTime(k === 'cut' ? .7 : .85, tM + bt * .5); A.send.gain.linearRampToValueAtTime(0, tM + bt);
      A.gn.gain.setValueAtTime(LA, tM); A.gn.gain.linearRampToValueAtTime(0, tM + (k === 'cut' ? .015 : bt * .5));
      A.s.stop(tM + bt * 1.2);
      ec.out.gain.setValueAtTime(.8, tM + 5); ec.out.gain.linearRampToValueAtTime(0, tM + 7);
      tB = k === 'cut' ? tM : tM + bt; tE = tB + (k === 'cut' ? .05 : 2);
      const rise = k === 'cut' ? .008 : P.strong ? .012 : 1.5;
      B.gn.gain.setValueAtTime(0, tB); B.gn.gain.linearRampToValueAtTime(LB, tB + rise);
      if (k === 'echo') { B.lp.frequency.setValueAtTime(900, tB); B.lp.frequency.exponentialRampToValueAtTime(Math.min(22000, ctx.sampleRate / 2 - 100), tB + 2 * (P.btB || .5)); }
      tN = tB; uiOn = tM - bt; uiOff = tB + 2;
      MIX.T.push(setTimeout(() => { for (const x of ec.nodes) try { x.disconnect(); } catch (e) { /* gone */ } }, (tM + 8 - ctx.currentTime) * 1000));
    } else if (k === 'filter' || k === 'soft') {
      tM = tH + (P.Tm - mH); const L = P.L; tE = tM + L; tB = tM;
      A.gn.gain.setValueCurveAtTime(curve(x => Math.cos(x * Math.PI / 2) * LA), tM, L);
      B.gn.gain.setValueCurveAtTime(curve(x => Math.sin(x * Math.PI / 2) * LB), tM, L);
      if (k === 'filter') {
        A.hp.frequency.setValueAtTime(10, tM); A.hp.frequency.exponentialRampToValueAtTime(1500, tE);
        B.lp.frequency.setValueAtTime(500, tM); B.lp.frequency.exponentialRampToValueAtTime(Math.min(22000, ctx.sampleRate / 2 - 100), tM + L * .7);
      }
      A.s.stop(tE + .1);
      tN = tM + L / 2; uiOn = tM; uiOff = tE;
    } else {   // seam: no gap
      tM = tH + (P.Tm - mH); tB = tM; tE = tM + .03;
      A.gn.gain.setValueAtTime(LA, tM); A.gn.gain.linearRampToValueAtTime(0, tM + .03);
      B.gn.gain.setValueAtTime(0, tM); B.gn.gain.linearRampToValueAtTime(LB, tM + .03);
      A.s.stop(tM + .1);
      tN = tM - .3;
    }
    B.s.start(tB, Math.max(0, b0 - rb.head.t0));
    B.gn.gain.setValueAtTime(LB, tE + .002);
    // if the player hasn't taken the new song over by the end of its piece: it takes over anyway (never silence)
    const tSafe = tB + (rb.head.t1 - b0) - .4;
    B.gn.gain.setValueAtTime(LB, tSafe); B.gn.gain.linearRampToValueAtTime(0, tSafe + .12);
    lv.setValueAtTime(0, tSafe); lv.linearRampToValueAtTime(LB, tSafe + .12);
    B.s.stop(tSafe + .3);
    const segB = [{ c: tB, m: b0, r: 1 }];
    Object.assign(MIX, { phase: 'run', A, B, bus, ctx, tH, tM, tE, tB, b0, LB, tSafe, segB, au,
      posB: c => { let s = segB[0]; for (const x of segB) if (x.c <= c) s = x; return s.m + (c - s.c) * s.r; } });
    log('scheduled', { k, inS: +(tH - ctx.currentTime).toFixed(2), handA: +mH.toFixed(3), outAt: +P.Tm.toFixed(3), inAt: +b0.toFixed(3), overlap: +(tE - tM).toFixed(2), next: +(tN - tH).toFixed(2), check: MIX.check || null, rates: P.rates ? [Math.min(...P.rates).toFixed(4), Math.max(...P.rates).toFixed(4)] : null });
    const at = (t, f) => MIX.T.push(setTimeout(f, Math.max(0, (t - ctx.currentTime) * 1000)));
    if (uiOn) { at(uiOn, () => ui(true)); at(uiOff, () => ui(false)); }
    at(tN, () => doNext(P));
    at(tSafe + .5, () => { if (MIX && MIX.P === P) { log('took over at the end of the piece'); finish(); } });
    MIX.watch = setInterval(watch, 250);
    return true;
  }
  function ui(on) { MIXING = !!on; try { H.mixUI(MIXING); } catch (e) { /* page */ } }
  let MIXING = false;
  function doNext(P) {
    const M = MIX; if (!M || M.P !== P || M.moved) return;
    const nx = H.nextUp();
    if (H.cur() !== M.cur || !nx || nx.id !== P.B) { abort('the queue changed', true); return; }
    M.expect = performance.now(); M.moved = true;
    H.next();
    afterNext();
  }
  const seeked = (au, ms) => new Promise(r => { let done = false; const f = () => { if (done) return; done = true; au.removeEventListener('seeked', f); r(); }; au.addEventListener('seeked', f); setTimeout(f, ms); });
  // the new song is on the player (silent): put it where its piece is at once (so the time shown is right), line it up
  // to a few milliseconds while the piece plays, and hand over once the mix has finished
  async function afterNext() {
    const M = MIX; if (!M || M.an) return; M.an = true;
    const P = M.P, au = M.au, ctx = M.ctx, rb = R.get(P.B), live = () => MIX === M;
    for (let i = 0; i < 80 && live(); i++) { if (H.cur() && H.cur().id === P.B && !au.paused && au.readyState >= 3 && performance.now() - (M.expect || 0) > 150) break; await sleep(100); }
    if (!live()) return;
    M.expect = 0; M.srcB = au.currentSrc || au.src;
    if (!rb || !rb.head) { log('the new song had no piece'); return; }
    // 1. coarse: the player is sent to where the piece is. A seek takes a moment, and how long depends on where the
    //    song comes from, so the lead is learned from each try
    let lead = .03, seeks = 0, last = null;
    const place = async () => {
      M.ourSeek = true;
      try { au.currentTime = Math.max(0, M.posB(ctx.currentTime + lead)); } catch (e) { /* not ready */ }
      await seeked(au, 2500); M.ourSeek = false; await sleep(200);
    };
    const measure = async () => {
      const c0 = ctx.currentTime, m0 = au.currentTime, l = await fix(rb.head, c => m0 + (c - c0), 5, .3, .0025);
      if (!l || !live()) return null;
      last = l.m - M.posB(l.c);   // > 0: the player is ahead of the piece
      log('lining up', { ms: Math.round(last * 10000) / 10, q: +l.q.toFixed(3), good: l.good, lead: Math.round(lead * 1000) });
      return l;
    };
    await place();
    while (live() && ctx.currentTime < M.tSafe - 2) {
      const l = await measure(); if (!live()) return;
      if (!l) { await sleep(200); continue; }
      if (Math.abs(last) <= .03 && l.good) break;
      if (seeks++ >= 6) break;
      lead = Math.max(0, Math.min(.6, lead - last)); await place();
    }
    if (!live()) return;
    // 2. fine: once the mix is over, the piece itself (the sound you hear) runs up to 1% fast or slow, too little to
    //    hear, for just long enough to meet the player to the sample. Its speed is exact; the player's isn't.
    for (let k = 0; k < 3 && live(); k++) {
      const w = M.tE + .05 - ctx.currentTime; if (w > 0) { await sleep(w * 1000); if (!live()) return; }
      const l = await measure(); if (!live()) return;
      if (!l) { await sleep(150); continue; }
      if (Math.abs(last) <= .0025 && l.good) return finish(.02, last);
      if (Math.abs(last) > .04) break;
      const room = M.tSafe - 1 - ctx.currentTime - .2; if (room < .5) break;
      const dr = Math.min(.01, Math.max(.006, Math.abs(last) / room)), T = Math.abs(last) / dr;
      const t1 = ctx.currentTime + .05, t2 = t1 + T, r = last > 0 ? 1 + dr : 1 - dr, S = M.segB;
      const at = c => { const L = S[S.length - 1]; return L.m + (c - L.c) * L.r; };
      S.push({ c: t1, m: at(t1), r }); S.push({ c: t2, m: at(t2), r: 1 });
      M.B.s.playbackRate.setValueAtTime(r, t1); M.B.s.playbackRate.setValueAtTime(1, t2);
      log('easing the piece', { ms: Math.round(last * 10000) / 10, rate: +r.toFixed(4), s: +T.toFixed(2) });
      await sleep((t2 - ctx.currentTime + .25) * 1000);
    }
    if (!live()) return;
    const wait = M.tE + .12 - ctx.currentTime; if (wait > 0) await sleep(wait * 1000);
    if (live()) finish(.1, last);
  }
  // the player has the new song again, aloud; the pieces go
  function finish(x, d) {
    const M = MIX; if (!M) return;
    MIX = null; clearInterval(M.watch); M.T.forEach(clearTimeout);
    const G = g(), ctx = M.ctx, now = ctx.currentTime, t = now + .03, L = FX._held != null ? FX._held : M.LB, X = x || .03;
    if (G && M.B) {
      const lv = G.lvl.gain; lv.cancelScheduledValues(now); lv.setValueAtTime(lv.value, now); lv.setValueAtTime(lv.value, t); lv.linearRampToValueAtTime(L, t + X);
      const gb = M.B.gn.gain; gb.cancelScheduledValues(now); gb.setValueAtTime(gb.value, now); gb.setValueAtTime(gb.value, t); gb.linearRampToValueAtTime(0, t + X);
      if (M.A) { const ga = M.A.gn.gain; ga.cancelScheduledValues(now); ga.setValueAtTime(ga.value, now); ga.linearRampToValueAtTime(0, t + .03); }
    }
    FX._hold = false;
    setTimeout(() => drop(M), (X + .3) * 1000);
    tapOff(); ui(false);
    const rb = R.get(M.P.B); if (rb) rb.head = null;   // its start has come in: let it go
    log('done', { k: M.P.k, lastMs: d != null ? Math.round(d * 10000) / 10 : null, cross: X, total: Math.round(performance.now() - M.t0) });
    trim();
  }
  function drop(M) { for (const n of M.nodes) { try { if (n.stop) n.stop(); } catch (e) { /* done */ } try { n.disconnect(); } catch (e) { /* gone */ } } }
  // something stopped the mix (a pause, a seek, another song, a setting): the player takes over at once, where the music was
  function abort(why, fixPos) {
    const M = MIX; if (!M) return;
    MIX = null; clearInterval(M.watch); M.T.forEach(clearTimeout);
    const G = g(), au = M.au;
    log('abort', why, M.phase);
    if (M.phase === 'run' && G) {
      const ctx = M.ctx, now = ctx.currentTime, s = au.currentSrc || au.src, onA = !M.moved && s === M.srcA;
      if (fixPos) try {
        if (onA && M.mA && now > M.tH) au.currentTime = Math.max(0, M.mA(now));
        else if (!onA && M.srcB && s === M.srcB && M.posB && now >= M.tB) au.currentTime = Math.max(0, M.posB(now));
      } catch (e) { /* fine */ }
      const L = onA ? M.LA : FX._held != null ? FX._held : M.LB;
      const lv = G.lvl.gain; lv.cancelScheduledValues(now); lv.setValueAtTime(lv.value, now); lv.linearRampToValueAtTime(L, now + .04);
      for (const c of [M.A, M.B]) if (c) { const gg = c.gn.gain; gg.cancelScheduledValues(now); gg.setValueAtTime(gg.value, now); gg.linearRampToValueAtTime(0, now + .04); }
      setTimeout(() => drop(M), 200);
      // you moved back inside the same song: it can still be mixed when its end comes round again
      if (why === 'seek' && onA) { DONE.delete(M.cur); doneId = ''; }
    }
    FX._hold = false; tapOff(); ui(false);
  }
  function watch() {
    const M = MIX; if (!M || M.phase !== 'run') return;
    if (!H.ok()) return abort('a setting changed', true);
    if (!M.moved) { const nx = H.nextUp(); if (!nx || nx.id !== M.P.B || H.cur() !== M.cur) abort('the queue changed', true); }
  }
  // the player's own events while a mix runs: ours are expected, anything else from you stops the mix
  function hookPlayer(au) {
    const endish = () => au.ended || (au.duration && au.currentTime >= au.duration - .25);
    au.addEventListener('pause', () => { const M = MIX; if (M && M.phase === 'run' && !M.expect && !endish()) abort('paused', true); });
    au.addEventListener('seeking', () => { const M = MIX; if (!M || M.ourSeek || M.expect) return; if (M.phase === 'cal') M.dirty = true; else abort('seek', false); });
    au.addEventListener('emptied', () => { const M = MIX; if (!M || M.expect) return; if (M.phase === 'cal') M.dirty = true; else abort('another song', false); });
    // the first song ran out before its time to hand over came (a late timer): the player has moved on by itself
    au.addEventListener('ended', () => { const M = MIX; if (M && M.phase === 'run' && !M.moved) { M.expect = performance.now(); M.moved = true; log('the first song ended on the player'); afterNext(); } });
  }

  /* ---------------- every quarter second while a song plays (from music.js) ---------------- */
  function tick(t, d, n) {
    if (!H || !memOK() || !H.ok()) return false;
    if (MIX) return true;
    const cur = H.cur(); if (!cur || !d) return false;
    if (doneId && doneId !== cur.id) doneId = '';
    const left = d - t;
    if (!R.has(cur.id) && t > 4 && left > 40) want(cur, 'cur');
    if (n && n.id !== cur.id && left < 150) want(n, 'next');
    if (!n || n.id === cur.id || isDone(cur)) return false;
    const ra = R.get(cur.id), rb = R.get(n.id);
    if (!ra || !rb || !ra.tail || !rb.head) return false;
    if (!PLAN || PLAN.cur !== cur || PLAN.B !== n.id) {
      let p = null; try { p = plan(ra, rb, H.same(cur, n)); } catch (e) { log('plan failed', String(e && e.stack || e)); }
      PLAN = p ? Object.assign(p, { cur }) : { cur, B: n.id, none: true };
      if (p) log('plan', { k: p.k, A: p.A, B: p.B, out: +p.Tm.toFixed(2), handA: +p.mH.toFixed(2), in: +p.b0.toFixed(2), K: p.K || null, r: p.r ? +p.r.toFixed(4) : null, bpm: [+ra.a.bpm.toFixed(1), +rb.a.bpm.toFixed(1)], conf: [+ra.a.conf.toFixed(2), +rb.a.conf.toFixed(2)] });
      else log('no plan', cur.id, n.id);
      mark();
    }
    if (PLAN.none) return false;
    if (t > PLAN.mH - .7) { setDone(cur); log('too late for the plan', { t: +t.toFixed(2), mH: +PLAN.mH.toFixed(2) }); mark(); return false; }
    if (t >= PLAN.mH - 4.5) {
      const P = PLAN;
      start(P).then(ok => { if (!ok) { setDone(cur); if (MIX && MIX.P === P && MIX.phase !== 'run') { MIX = null; tapOff(); } } },
        e => { log('start failed', String(e && e.stack || e)); setDone(cur); if (MIX && MIX.P === P) abort('error', true); });
      return true;
    }
    if (NPmark && !document.querySelector('#np [data-scrub] .mxw')) mark();
    return left < 40;
  }
  // on the seek bar: where the next song will come in
  let NPmark = false;
  function mark() {
    const r = document.querySelector('#np [data-scrub]'); NPmark = false;
    const o = r && r.querySelector('.mxw');
    const P = PLAN && !PLAN.none && H.cur() === PLAN.cur ? PLAN : null, dur = P && R.get(P.A) ? R.get(P.A).a.dur : 0;
    if (!r || !P || !dur || P.k === 'seam') { if (o) o.remove(); return; }
    NPmark = true;
    const s = P.k === 'blend' ? P.Tm : P.k === 'echo' || P.k === 'cut' ? P.Tm - P.bt : P.Tm, e = P.k === 'blend' ? P.aB[P.aB.length - 1] : P.k === 'filter' || P.k === 'soft' ? P.Tm + P.L : P.Tm + P.bt;
    const st = `left:${(s / dur * 100).toFixed(2)}%;width:${Math.max(.6, (e - s) / dur * 100).toFixed(2)}%`;
    if (o) o.setAttribute('style', st); else r.insertAdjacentHTML('beforeend', `<i class="mxw" style="${st}" aria-hidden="true"></i>`);
  }

  // the player plays a song Automix already fetched from that copy (nothing downloaded twice)
  function blobFor(id, raw) {
    const r = R.get(id); if (!r || !r.blob || r.raw !== raw) return null;
    if (!r.burl) r.burl = URL.createObjectURL(r.blob);
    log('plays the fetched copy', id);
    return r.burl;
  }

  { const st = document.createElement('style');
    st.textContent = '.tms .q.mixq{color:#fff!important;animation:gtmixq 1.8s ease-in-out infinite}@keyframes gtmixq{0%,100%{opacity:.5}50%{opacity:1}}'
      + '.tms.hasbp .q.mixq{display:inline}.tms.hasbp:has(.mixq) .bpl{display:none}'
      + '.mxw{position:absolute;top:50%;height:12px;margin-top:-6px;border-radius:6px;background:linear-gradient(90deg,transparent,rgba(255,255,255,.22) 35%,rgba(255,255,255,.22) 65%,transparent);pointer-events:none;z-index:1}'
      + '@media (prefers-reduced-motion:reduce){.tms .q.mixq{animation:none;opacity:1}}';
    document.head.appendChild(st); }

  window.GTMIX = {
    init(h) { H = h; hookPlayer(h.au()); },
    tick, blobFor, mark,
    get mixing() { return MIXING; },
    can: memOK,
    abort: () => abort('asked', true),
    _log: LOG, _R: R, _plan: () => PLAN, _mix: () => MIX, _listen: (tr, role) => listen(tr, role || 'next').then(r => { R.set(r.id, r); return r; }), _planFor: (a, b, same) => plan(R.get(a), R.get(b), !!same)
  };
})();
