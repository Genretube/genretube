'use strict';
/* genretube player v3. Streams come from server.py (yt-dlp on this computer): no ads, no YouTube player.
   YouTube serves high quality as separate picture and sound files. The SOUND is the clock: it keeps playing in a
   background tab, in the mini player and in picture-in-picture; the picture follows it and catches up when you look.
   One Engine per open video. It survives page changes (that is the mini player) and is destroyed exactly once.

   Keys (same as YouTube): k/space play · j/l ∓10 s · ←/→ ∓5 s · ↑/↓ volume · m mute · f full screen · t theater
   i mini player · c captions · +/- caption size · shift+n next · shift+p previous · </> speed · 0–9 jump · ,/. frame
   ctrl+←/→ chapter · Home/End · / search · ? all shortcuts.  Extra: n note · [ ] A–B repeat · \ clear it · b caption background */
const API = location.protocol === 'file:' ? 'http://127.0.0.1:8765' : '';
const SPEEDS = [0.25, 0.5, 0.75, 1, 1.25, 1.5, 1.75, 2, 2.5, 3];
window.player = (() => {
  const $ = id => document.getElementById(id);
  const fmt = s => clock(Math.max(0, Math.floor(s || 0)));
  const touch = matchMedia('(pointer: coarse)').matches;
  const P = new Proxy({}, { get: (_, k) => S.p[k], set: (_, k, v) => { S.p[k] = v; return true; } });   // always the live settings
  async function j(url) {
    const r = await fetch(url);
    const body = await r.json().catch(() => ({ error: `HTTP ${r.status}` }));
    if (!r.ok || body.error) throw new Error(body.error || `HTTP ${r.status}`);
    return body;
  }
  const svg = (d, fill) => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true"${fill ? ' fill="currentColor" stroke="none"' : ''}>${d}</svg>`;
  const IC = {
    cc: svg('<rect x="3" y="5" width="18" height="14" rx="3"/><path d="M10.5 10.2a2.2 2.2 0 1 0 0 3.6M17 10.2a2.2 2.2 0 1 0 0 3.6"/>'),
    pip: svg('<rect x="3" y="5" width="18" height="14" rx="2"/><rect x="12" y="11" width="7" height="6" rx="1" fill="currentColor"/>'),
    mini: svg('<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M13 15h6v-4"/><path d="M19 15l-5-4"/>'),
    chp: svg('<path d="M6 5v14"/><path d="M18 6l-8 6 8 6z" fill="currentColor"/>'),
    chn: svg('<path d="M18 5v14"/><path d="M6 6l8 6-8 6z" fill="currentColor"/>'),
    note: svg('<path d="M6 3h9l4 4v14H6z"/><path d="M14 3v5h5M9 13h7M9 17h5"/>'),
    tr: svg('<path d="M4 6h16M4 10h10M4 14h16M4 18h8"/>'),
    kb: svg('<rect x="2" y="6" width="20" height="12" rx="2"/><path d="M6 10h.01M10 10h.01M14 10h.01M18 10h.01M7 14h10"/>'),
    sun: svg('<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>'),
  };
  let E = null, tok = 0, miniBox = null, idleT = null, endT = null, sleepT = null, sleepEnd = false, lastHash = '#home', panel = null;
  const FRESH = new Set(); let RESUME_WANT = null;
  const PRE = new Map();   // video id -> { at, p: Promise } (prefetched /api/play)
  const META = new Map();  // video id -> { segs } from SponsorBlock
  const PRECON = new Set();
  // YouTube throttles a whole-file download to ~200 KB/s; server.py fetches it in bounded pieces at full speed
  const MEDIA = `${location.protocol === 'https:' ? 'https:' : 'http:'}//${location.hostname || '127.0.0.1'}:${(+(location.port || (API.split(':')[2])) || 8765) + 1}`;
  const viaServer = u => window.GT_PHONE ? u : `${MEDIA}/api/media?u=${encodeURIComponent(u)}`;
  function getPlay(id) {
    const hit = PRE.get(id);
    if (hit && Date.now() - hit.at < 3 * 3600e3) return hit.p;
    const p = j(`${API}/api/play/${id}`); p.catch(() => PRE.delete(id));
    // open the connections to YouTube's media servers while the viewer is still deciding
    p.then(src => { [(src.qualities || [])[0], (src.audios || [])[0]].forEach(x => { try { const o = new URL(x.url).origin; if (!PRECON.has(o)) { PRECON.add(o); const l = document.createElement('link'); l.rel = 'preconnect'; l.href = o; document.head.appendChild(l); } } catch (_) { /* no url */ } }); }).catch(() => {});
    PRE.set(id, { at: Date.now(), p }); return p;
  }

  // ================= engine =================
  class Engine {
    constructor(w, src) {
      Object.assign(this, { w, src, useHls: src.mode === 'hls', dead: false, want: false, stalled: false, fast: false, rate: 1, D: src.duration || 0, segs: [], cues: null, cc: null,
        alang: null, q: null, ab: null, direct: false, saved: 0, moveAt: 0, ownV: 0, pausedAt: 0, ctx: null, ev: {}, at: null, timers: [] });
      this.chapters = (src.chapters || []).length > 1 ? src.chapters.map(c => [Math.round(c.start), c.title]) : [[0, w.t]];
      const v = this.v = document.createElement('video');
      v.className = 'vid'; v.playsInline = true; v.preload = 'auto'; v.muted = true;
      this.on2(v, 'loadedmetadata', () => { if (!this.a) this.ready(); else this.syncVideo(true); });
      // a picture that stalls only briefly catches up by itself; the sound waits only if it stays stuck
      this.on2(v, 'waiting', () => {
        if (!this.split) { this.emit('wait', true); return; }
        clearTimeout(this.waitT);
        this.waitT = setTimeout(() => { if (this.want && !this.small && !document.hidden && !P.audioOnly && v.readyState < 3 && !this.dead && v.isConnected) { this.stalled = Date.now(); this.a.pause(); this.emit('wait', true); } }, 1200);
      });
      this.on2(v, 'playing', () => { clearTimeout(this.waitT); this.emit('started'); this.unstall(); if (!this.split) this.emit('wait', false); });
      this.on2(v, 'canplay', () => { clearTimeout(this.waitT); this.unstall(); });
      // learn how far ahead to aim a catch-up seek (decoding after a seek takes a moment)
      this.lead = .1;
      this.on2(v, 'seeked', () => { if (this.a && this.want && !this.a.paused && this.aimed) { const d = v.currentTime - this.a.currentTime; this.lead = Math.max(0, Math.min(.8, this.lead - d * .8)); } this.aimed = false; });
      this.on2(v, 'timeupdate', () => { if (!this.a) this.tick(); });
      this.on2(v, 'ended', () => { if (!this.a) this.emit('ended'); });
      this.on2(v, 'error', () => { if (v.getAttribute('src') && !this.hV) this.fail('video'); });
      // picture-in-picture window buttons act on the video element
      this.on2(v, 'pause', () => { if (this.split && document.pictureInPictureElement === v && this.want && Date.now() - this.ownV > 400) this.pause(); });
      this.on2(v, 'play', () => { if (this.split && document.pictureInPictureElement === v && !this.want && Date.now() - this.ownV > 400) this.play(); });
      this.timers.push(setInterval(() => { if (this.stalled && Date.now() - this.stalled > 6000) this.unstall(true); this.syncVideo(); }, 250));
    }
    on2(el, ev, f) { el.addEventListener(ev, f); }
    on(ev, f) { (this.ev[ev] = this.ev[ev] || []).push(f); return this; }
    emit(ev, x) { if (!this.dead) (this.ev[ev] || []).forEach(f => f(x)); }
    get m() { return this.a || this.v; }
    get t() { return this.m.currentTime || 0; }
    get rateNow() { return this.fast ? Math.min(4, Math.max(this.rate * 2.5, 2.5)) : this.rate; }
    curQ() { const qs = (this.useHls ? this.src.hls.video : this.src.qualities) || [], want = P.quality === 'auto' ? (innerWidth * devicePixelRatio > 1920 ? 1440 : 1080) : parseInt(P.quality); return qs.find(q => q.h <= want) || qs[qs.length - 1]; }
    curA() { const as = this.src.audios || []; return as.find(x => x.lang === this.alang) || as[0]; }
    // YouTube refuses the direct files of some videos (403, shown as an expired link): switch to its HLS copy
    hlsOK() { const h = this.src.hls; return !!(h && h.audio && h.video && h.video.length); }
    fail(what) {
      if (this.dead) return;
      if (!this.useHls && this.hlsOK()) {
        this.useHls = true; const t = this.t || this.at || 0, w = this.want;
        this.load(t); if (w) this.play(); return;
      }
      // a fast lookup carries no HLS copy yet: get it, then switch
      if (this.src.fast && !this.fetchedFull) {
        this.fetchedFull = true;
        fetch(`${API}/api/vmeta/${this.w.id}`).then(r => r.json()).then(x => { if (this.dead) return; Object.assign(this.src, x || {}); delete this.src.fast; this.fail(what); })
          .catch(() => this.emit('error', new Error(what)));
        return;
      }
      this.emit('error', new Error(what));
    }
    attachHls(el, url, key, at) {
      const u = `${API}/api/hls?u=${encodeURIComponent(url)}`;
      if (window.Hls && Hls.isSupported()) {
        const h = this[key] = new Hls({ startPosition: at || 0, maxBufferLength: 40, maxMaxBufferLength: 120, enableWorker: true });
        let tries = 0;
        h.on(Hls.Events.ERROR, (_, d) => {
          if (!d.fatal || this.dead || this[key] !== h) return;
          if (d.type === Hls.ErrorTypes.NETWORK_ERROR && tries++ < 3) h.startLoad();
          else if (d.type === Hls.ErrorTypes.MEDIA_ERROR && tries++ < 3) h.recoverMediaError();
          else this.emit('error', new Error('hls ' + d.details));
        });
        h.loadSource(u); h.attachMedia(el);
      } else el.src = u;
    }
    killHls() { for (const k of ['hA', 'hV']) if (this[k]) { try { this[k].destroy(); } catch (_) { /* gone */ } this[k] = null; } }
    load(at) {
      this.killHls();
      if (this.useHls) {
        const q = this.curQ(); this.split = true; this.at = at || 0;
        if (!this.a || this.direct) { this.direct = false; this.newAudio(); }
        this.attachHls(this.a, this.src.hls.audio, 'hA', at);
        if (P.audioOnly) this.v.removeAttribute('src'); else this.attachHls(this.v, q.url, 'hV', at);
        this.v.muted = true; this.q = q.h;
        this.applyVol(); this.applyRate(); return;
      }
      const q = this.curQ(), au = this.curA();
      this.split = !!(q && au); this.at = at || 0;
      if (this.split) {
        if (!this.a || this.direct) this.newAudio();
        this.a.src = this.direct ? au.url : viaServer(au.url);
        if (P.audioOnly) this.v.removeAttribute('src'); else this.v.src = viaServer(q.url);
        this.v.muted = true; this.q = q.h;
      } else {
        if (this.a) { this.a.pause(); this.a.removeAttribute('src'); this.a = null; }
        this.v.src = this.src.muxed; this.q = null;
      }
      this.applyVol(); this.applyRate();
    }
    newAudio() {
      if (this.a) { this.a.pause(); this.a.removeAttribute('src'); this.a.load(); }
      if (this.ctx) { this.ctx.close().catch(() => {}); this.ctx = null; }
      const a = this.a = new Audio(); a.preload = 'auto';
      if (!this.direct && !window.GT_PHONE) a.crossOrigin = 'anonymous';   // the phone app plays YouTube's files directly
      const mine = () => this.a === a && !this.dead;
      a.addEventListener('loadedmetadata', () => mine() && this.ready());
      a.addEventListener('timeupdate', () => mine() && this.tick());
      a.addEventListener('waiting', () => mine() && this.emit('wait', true));
      a.addEventListener('playing', () => { if (!mine()) return; this.emit('wait', false); this.emit('started'); this.syncVideo(true); });
      a.addEventListener('ended', () => mine() && this.emit('ended'));
      a.addEventListener('play', () => { if (mine() && !this.want) { this.want = true; this.emit('state'); } });
      a.addEventListener('pause', () => { if (mine() && this.want && !this.stalled && !a.ended && Date.now() - this.moveAt > 600) { this.want = false; this.emit('state'); } });
      a.addEventListener('error', () => {
        if (!mine() || this.hA) return;
        if (!this.useHls && this.hlsOK()) { this.fail('audio'); return; }
        if (!this.direct && !this.viaProxy) { this.direct = true; const t = this.t || this.at; this.load(t); if (this.want) this.play(); this.emit('toast', 'Sound effects are off: the sound could not go through this computer'); }
        else if (!this.viaProxy) { this.viaProxy = true; this.direct = false; const t = this.t || this.at; this.newAudio(); this.load(t); if (this.want) this.play(); }
        else this.emit('error', new Error('audio'));
      });
      if (P.level || P.silence || P.voice) this.fx();
    }
    ready() {
      if (this.dead) return;
      if (this.m.duration && isFinite(this.m.duration)) this.D = this.m.duration;
      if (this.at) { this.m.currentTime = this.at; if (this.a && this.v.getAttribute('src')) this.v.currentTime = this.at; }
      this.at = null;
      this.applyRate(); this.emit('ready');
      if (this.want) this.play();
    }
    unstall(force) {
      if (!this.stalled) return;
      if (!force && this.v.readyState < 3) return;
      this.stalled = false; this.emit('wait', false);
      if (this.want && this.a) this.a.play().catch(() => {});
    }
    play() {
      if (this.dead) return;
      this.want = true; this.emit('state');
      if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
      if (this.pausedAt && Date.now() - this.pausedAt > 60e3 && this.t > 5) this.seek(this.t - 3);   // smart resume: a little context after a long pause
      this.pausedAt = 0;
      const m = this.m;
      if (!m.getAttribute('src') || m.readyState === 0 && this.at !== null) return;   // ready() will start it
      const p = m.play();
      if (p) p.then(() => { if (this.dead) { m.pause(); return; } this.syncVideo(true); })
        .catch(err => { if (this.dead || err.name === 'AbortError') return; if (err.name === 'NotAllowedError') { this.want = false; this.emit('state'); this.emit('blocked'); } else this.emit('error', err); });
    }
    pause() {
      this.want = false; this.pausedAt = Date.now(); this.stalled = false;
      this.m.pause(); if (this.a) { this.ownV = Date.now(); this.v.pause(); }
      this.emit('state');
    }
    seek(t) {
      t = Math.max(0, Math.min((this.D || 1e9) - .1, t));
      if (this.m.readyState === 0) { this.at = t; return; }
      this.m.currentTime = t; if (this.a && this.v.getAttribute('src')) this.v.currentTime = t;
      this.emit('time');
    }
    syncVideo(force) {
      if (!this.split || this.dead || P.audioOnly || !this.v.getAttribute('src') || document.hidden && document.pictureInPictureElement !== this.v) return;
      const a = this.a, v = this.v;
      if (v.readyState < 1) return;
      if (!this.want || a.paused) { if (!v.paused && !this.stalled) { this.ownV = Date.now(); v.pause(); } if (Math.abs(v.currentTime - a.currentTime) > .15 && !this.stalled) v.currentTime = a.currentTime; return; }
      if (v.readyState < 3 && !force) { if (v.paused && !v.ended) { this.ownV = Date.now(); v.play().catch(() => {}); } return; }
      const d = v.currentTime - a.currentTime, r = this.rateNow;
      if (force || Math.abs(d) > .4) { if (Math.abs(d) > .08) { const run = this.want && !a.paused; v.currentTime = a.currentTime + (run ? this.lead * r : 0); this.aimed = run; } v.playbackRate = r; }
      else if (Math.abs(d) > .03) v.playbackRate = r * (1 - Math.max(-.15, Math.min(.15, d * 1.2)));
      else v.playbackRate = r;
      if (v.paused && !v.ended) { this.ownV = Date.now(); v.play().catch(() => {}); }
    }
    tick() { this.emit('time'); }
    applyRate() { const r = this.rateNow; if (this.a) this.a.playbackRate = r; this.v.playbackRate = r; }
    setRate(r) { this.rate = r; this.applyRate(); }
    applyVol() {
      const el = this.a || this.v, vol = P.vol ?? 1;
      el.volume = Math.min(1, vol); el.muted = !!P.muted;
      if (this.a) this.v.muted = true;
    }
    setAudioOnly(on) {
      if (!this.split) return false;
      if (on) { if (this.hV) { this.hV.destroy(); this.hV = null; } this.v.removeAttribute('src'); this.v.load(); }
      else if (this.useHls) this.attachHls(this.v, this.curQ().url, 'hV', this.t);
      else { this.v.src = viaServer(this.curQ().url); }
      return true;
    }
    // Web Audio: voice boost, volume leveling, skip silences (the sound comes through server.py so the page may read it)
    fx() {
      const need = P.level || P.silence || P.voice;
      // the sound streams straight from YouTube (fastest); it goes through server.py only while an effect is on
      if (this.a && this.direct && need && !this.useHls && this.split && !window.GT_PHONE) {
        // swap only the sound: the picture keeps going and catches the new sound up when it is ready
        const t = this.t || this.at || 0, au = this.curA(), w = this.want;
        this.moveAt = Date.now();   // the old sound's pause is ours, not the viewer's
        this.direct = false; this.newAudio(); this.at = t; this.want = w;
        this.a.src = viaServer(au.url);
        return true;
      }
      if (!this.a || this.direct || window.GT_PHONE) return !need;
      if (!need && !this.ctx) return true;
      if (!this.ctx) {
        const C = window.AudioContext || window.webkitAudioContext; if (!C) return false;
        const c = this.ctx = new C();
        this.n = { src: c.createMediaElementSource(this.a), hp: c.createBiquadFilter(), pk: c.createBiquadFilter(), comp: c.createDynamicsCompressor(), mk: c.createGain(), an: c.createAnalyser() };
        const n = this.n; n.hp.type = 'highpass'; n.pk.type = 'peaking'; n.pk.frequency.value = 2800; n.pk.Q.value = .9; n.an.fftSize = 2048;
        n.src.connect(n.hp); n.hp.connect(n.pk); n.pk.connect(n.comp); n.comp.connect(n.mk); n.mk.connect(n.an); n.an.connect(c.destination);
        this.buf = new Float32Array(n.an.fftSize);
      }
      const n = this.n;
      n.hp.frequency.value = P.voice ? 110 : 10; n.pk.gain.value = P.voice ? 5 : 0;
      if (P.level) { n.comp.threshold.value = -32; n.comp.knee.value = 12; n.comp.ratio.value = 6; n.comp.attack.value = .004; n.comp.release.value = .3; n.mk.gain.value = 2.1; }
      else { n.comp.threshold.value = 0; n.comp.ratio.value = 1; n.mk.gain.value = 1; }
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
      clearInterval(this.silT);
      if (P.silence) {
        let quiet = 0, last = performance.now();
        this.silT = setInterval(() => {
          if (this.dead || !this.want || this.a.paused) return;
          const now = performance.now(), dt = now - last; last = now;
          n.an.getFloatTimeDomainData(this.buf);
          let s = 0; for (let i = 0; i < this.buf.length; i += 4) s += this.buf[i] * this.buf[i];
          const rms = Math.sqrt(s / (this.buf.length / 4));
          if (rms < .006) { quiet += dt; if (quiet > 350 && !this.fast) { this.fast = true; this.applyRate(); } }
          else if (rms > .01) { quiet = 0; if (this.fast) { this.fast = false; this.applyRate(); } }
          if (this.fast) this.saved += dt / 1000 * (1 - this.rate / this.rateNow);
        }, 60);
      } else if (this.fast) { this.fast = false; this.applyRate(); }
      return true;
    }
    mount(box) { this.moveAt = Date.now(); box.appendChild(this.v); if (this.want) { this.syncVideo(true); if (!this.a) this.v.play().catch(() => {}); } }
    detach() { this.moveAt = Date.now(); this.v.remove(); }
    destroy() {
      if (this.dead) return;
      this.dead = true; this.want = false;
      this.timers.forEach(clearInterval); clearInterval(this.silT); clearTimeout(this.waitT); this.killHls();
      for (const m of [this.v, this.a]) if (m) { try { m.pause(); m.removeAttribute('src'); m.load(); } catch (_) { /* gone */ } }
      if (this.ctx) this.ctx.close().catch(() => {});
      this.v.remove(); this.a = null; this.ev = {};
    }
  }

  // ================= markup =================
  function shell(wd) {
    return `<canvas class="glow" id="pglow" width="48" height="27" aria-hidden="true"${P.glow ? '' : ' hidden'}></canvas><div class="player" id="pl" tabindex="0" aria-label="Video player">
      <img class="poster" src="${img(wd.id, true)}" alt="" onerror="this.onerror=null;this.src='${thumb(wd.id)}'">
      <div class="aonly" id="paonly" hidden>${I('vol')}<span>Audio only</span></div>
      <div class="ccbox" id="pcap" aria-live="off"></div>
      <div class="spin" id="pspin" hidden></div>
      <div class="badge2x" id="p2x" hidden>2× ${I('next')}</div>
      <div class="ghud" id="ghud" hidden><span id="ghi"></span><i><b id="ghb"></b></i></div>
      <div class="rip l" id="ripl"><span></span></div><div class="rip r" id="ripr"><span></span></div>
      <button class="big" data-pk="toggle" aria-label="Play">${I('play', 1)}</button>
      <div class="toast" id="toast" role="status"></div>
      <div class="pmsg" id="pmsg" role="status" hidden></div>
      <div class="pnext" id="pend" hidden></div>
      <div class="pc" id="pc">
        <div class="pbar" id="pbar" role="slider" tabindex="0" aria-label="Seek" aria-valuemin="0" aria-valuemax="${Math.round(PS.D)}" aria-valuenow="0">
          <svg class="heat" id="pheat" viewBox="0 0 1000 40" preserveAspectRatio="none" aria-hidden="true"><path/></svg>
          <div class="segs" id="psegs">${segs()}</div><span class="abr" id="pab" hidden></span><span class="marks" id="pmarks"></span><span class="knob" id="knob"></span>
          <div class="prev" id="prev"><div class="pimg" id="pimg" hidden></div><span id="ptxt"></span></div></div>
        <div class="crow">
          <span class="gp"><button data-pk="toggle" id="pp" aria-label="Play (k)">${I('play', 1)}</button><button data-pk="next" aria-label="Next (shift+n)">${I('next')}</button>
            <span class="chb" id="pchb" hidden><button data-pk="chprev" aria-label="Previous chapter (ctrl+←)">${IC.chp}</button><button data-pk="chnext" aria-label="Next chapter (ctrl+→)">${IC.chn}</button></span>
            <span class="vol"><button data-pk="mute" id="pmute" aria-label="Mute (m)">${I('vol')}</button><input type="range" id="pvol" min="0" max="1" step="0.02" value="${P.vol ?? 1}" aria-label="Volume"></span></span>
          <span class="gp"><span class="num" id="tm">0:00 / ${fmt(PS.D)}</span></span>
          <span class="gp dk" id="pchw" hidden><button data-pk="chapters" id="pch"></button></span>
          <span class="gp wtp" id="pwt" hidden><button data-pk="together" id="pwtb"></button></span>
          <span class="sp"></span>
          <span class="gp"><button class="dk" data-pk="note" aria-label="Add a note here (n)">${IC.note}</button><button data-pk="cc" id="pcc" aria-label="Captions (c)" aria-pressed="false">${IC.cc}</button>
            <button data-pk="menu" aria-label="Settings" aria-haspopup="menu" id="pset">${I('set')}<span class="qb" id="pqb"></span></button>
            <button class="dk" data-pk="pip" aria-label="Picture in picture">${IC.pip}</button>
            <button class="dk" data-pk="theater" aria-label="Theater mode (t)">${I('theater')}</button>
            <button data-pk="fs" aria-label="Full screen (f)">${I('full')}</button></span>
        </div>
      </div>
      <div class="pmenu" id="pmenu" role="menu" hidden></div>
    </div>`;
  }
  const chaps = () => (E && E.w.id === (PS && PS.w.id) ? E.chapters : PS ? PS.w.chapters : []);
  function segs() {
    const D = PS.D, ch = chaps().length ? chaps() : [[0, '']];
    const sg = E && E.w.id === PS.w.id ? E.segs : [];
    return ch.map(([s], i) => {
      const e = (ch[i + 1] || [D])[0];
      const sp = sg.filter(x => P.sb[x.c] !== 'off' && x.b > s && x.a < e)
        .map(x => `<i class="${x.c}" style="left:${(Math.max(x.a, s) - s) / (e - s) * 100}%;width:${(Math.min(x.b, e) - Math.max(x.a, s)) / (e - s) * 100}%"></i>`).join('');
      return `<span class="sg" style="--w:${Math.max(1, e - s)}" data-s="${s}" data-e="${e}"><u></u><b></b>${sp}</span>`;
    }).join('');
  }
  function redrawBar() {
    const b = $('psegs'); if (!b || !PS) return;
    b.innerHTML = segs();
    const heat = E && E.src.heatmap;
    if (heat && heat.length > 4 && $('pheat')) {
      const n = heat.length, pts = heat.map((h, i) => `${(i + .5) / n * 1000},${40 - h * 38}`);
      $('pheat').querySelector('path').setAttribute('d', `M0,40 L0,${40 - heat[0] * 38} L${pts.join(' L')} L1000,${40 - heat[n - 1] * 38} L1000,40 Z`);
    }
    const ch = chaps(); $('pchb').hidden = ch.length < 2;
    paint();
  }
  // ================= painting =================
  function xOf(t) {
    const all = [...document.querySelectorAll('#psegs .sg')], bar = $('pbar').getBoundingClientRect();
    for (const s of all) { const A = +s.dataset.s, E2 = +s.dataset.e; if (t <= E2 || s === all[all.length - 1]) { const r = s.getBoundingClientRect(); return r.left - bar.left + Math.min(1, Math.max(0, (t - A) / (E2 - A))) * r.width; } }
    return 0;
  }
  function tAt(x) {
    for (const s of document.querySelectorAll('#psegs .sg')) { const r = s.getBoundingClientRect(); if (x <= r.right + 1.5) return +s.dataset.s + Math.min(1, Math.max(0, (x - r.left) / r.width)) * (+s.dataset.e - +s.dataset.s); }
    return PS.D;
  }
  const onPage = () => !!(E && PS && PS.w.id === E.w.id && $('pl'));
  function paint() {
    if (!PS || !$('pl')) return;
    if (onPage() && !scrub) { PS.t = E.t; PS.playing = E.want; PS.D = E.D || PS.D; }
    const t = PS.t, D = PS.D;
    let buf = t;
    const bm = onPage() ? (E.a && !P.audioOnly ? E.v : E.m) : null;
    if (bm && bm.buffered.length) for (let i = 0; i < bm.buffered.length; i++) if (bm.buffered.start(i) <= t + 1) buf = Math.max(buf, bm.buffered.end(i));
    document.querySelectorAll('#psegs .sg').forEach(s => { const A = +s.dataset.s, E2 = +s.dataset.e, f = x => Math.min(100, Math.max(0, (x - A) / (E2 - A) * 100)) + '%'; s.children[0].style.width = f(buf); s.children[1].style.width = f(t); });
    $('knob').style.left = xOf(t) + 'px';
    const bar = $('pbar'); bar.setAttribute('aria-valuenow', Math.round(t)); bar.setAttribute('aria-valuetext', fmt(t)); bar.setAttribute('aria-valuemax', Math.round(D));
    $('tm').textContent = `${fmt(t)} / ${fmt(D)}`;
    const chs = chaps();
    // only touch a button's insides when they change: replacing them under the pointer swallows the click
    if (chs.length > 1) { const ci = chIndex(t), pch = $('pch'); $('pchw').hidden = false; if (pch._ci !== ci + '|' + chs.length) { pch._ci = ci + '|' + chs.length; pch.innerHTML = esc(chs[ci][1]) + I('chevR'); document.querySelectorAll('.chl button').forEach((b, i) => b.setAttribute('aria-current', i === ci)); } }
    $('pl').classList.toggle('playing', !!PS.playing);
    const pp = $('pp'); if (pp._on !== !!PS.playing) { pp._on = !!PS.playing; pp.innerHTML = I(PS.playing ? 'pause' : 'play', 1); pp.setAttribute('aria-label', PS.playing ? 'Pause (k)' : 'Play (k)'); }
    const m = !!P.muted; $('pmute').classList.toggle('off', m); $('pvol').value = m ? 0 : (P.vol ?? 1);
    $('pcc').setAttribute('aria-pressed', !!(E && E.cc));
    const ab = E && E.ab, pab = $('pab');
    if (ab && ab.b != null) { const x1 = xOf(ab.a), x2 = xOf(ab.b); pab.hidden = false; pab.style.left = x1 + 'px'; pab.style.width = Math.max(2, x2 - x1) + 'px'; } else pab.hidden = true;
    $('paonly').hidden = !(onPage() && P.audioOnly && E.split);
    drawCaption(t);
    if (panel === 'transcript') hiTranscript(t);
  }
  const chIndex = t => chaps().reduce((k, c, i) => (t >= c[0] ? i : k), 0);
  function drawMarks() {
    const box = $('pmarks'); if (!box || !PS) return;
    const ns = P.notes[PS.w.id] || [];
    box.innerHTML = ns.map(n => `<i style="left:${xOf(n.t)}px" title="${esc(n.x)}"></i>`).join('');
  }
  // ================= captions: drawn by us, from clean cues =================
  let capLast = null;
  function cueAt(t) {
    const c = E && E.cues; if (!c || !c.length) return null;
    let lo = 0, hi = c.length - 1, k = -1;
    while (lo <= hi) { const mid = (lo + hi) >> 1; if (c[mid][0] <= t) { k = mid; lo = mid + 1; } else hi = mid - 1; }
    return k >= 0 && t < c[k][1] + .25 ? k : null;
  }
  function drawCaption(t) {
    const box = $('pcap'); if (!box) return;
    const pl = $('pl'), k = onPage() && E.cc ? cueAt(t) : null;
    const h = pl.clientHeight || 360, size = Math.max(13, Math.min(46, h * .046 * (P.ccSize || 1)));
    box.style.setProperty('--ccs', size + 'px');
    box.classList.toggle('shadow', P.ccBg === 'shadow');
    const key = k === null ? '' : k + '|' + E.cc.key;
    if (key === capLast) return; capLast = key;
    box.innerHTML = k === null ? '' : E.cues[k][2].split('\n').map(l => `<span>${esc(l)}</span>`).join('');
  }
  async function setCaptions(c, quiet) {
    if (!E) return;
    E.cc = c || null; E.cues = null; capLast = null;
    if (c) {
      const my = E;
      try { const cues = await j(`${API}/api/cues/${E.w.id}/${encodeURIComponent(c.key)}`); if (my !== E || E.cc !== c) return; E.cues = cues; if (!E.tcues) { E.tcues = cues; E.tkey = c.key; } }
      catch (e) { if (!quiet) toast('Couldn’t load captions'); E.cc = null; }
      if (panel === 'transcript') renderPanel();
    }
    if (!quiet) toast(E.cc ? `Captions: ${E.cc.name}` : 'Captions off');
    paint();
  }
  function bestCC() { const cs = (E && E.src.captions) || []; return cs.find(c => /^en/.test(c.lang) && !c.auto) || cs.find(c => /^en/.test(c.lang)) || cs[0] || null; }
  function toggleCC() {
    if (!E || !E.src.captions.length) { toast(E ? 'No captions for this video' : 'Captions load with the video'); return; }
    setCaptions(E.cc ? null : bestCC());
    P.captions = E.cc ? 'on' : 'off'; save();
  }
  function ccSize(d) { const steps = [.75, 1, 1.25, 1.5, 2, 2.5]; let i = steps.indexOf(P.ccSize); if (i < 0) i = 1; P.ccSize = steps[Math.max(0, Math.min(steps.length - 1, i + d))]; save(); capLast = null; paint(); toast(`Caption size ${Math.round(P.ccSize * 100)}%`); }

  // ================= panels beside the video: transcript, notes, watch together =================
  function openPanel(kind) { panel = panel === kind ? null : kind; renderPanel(); if (panel) $('wpanel')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }
  function renderPanel() {
    const box = $('wpanel'); if (!box) return;
    if (!panel || !PS) { box.innerHTML = ''; box.hidden = true; return; }
    box.hidden = false;
    const head = (t, extra = '') => `<div class="wph"><h2>${t}</h2>${extra}<button class="btn g icon sm" data-panel="" aria-label="Close">${I('x')}</button></div>`;
    if (panel === 'transcript') {
      if (!E) { box.innerHTML = head('Transcript') + '<p class="wpe">Loading the video…</p>'; return; }
      const cs = E.src.captions || [];
      if (!cs.length) { box.innerHTML = head('Transcript') + '<p class="wpe">This video has no transcript.</p>'; return; }
      if (!E.tcues) {
        box.innerHTML = head('Transcript') + '<p class="wpe">Loading the transcript…</p>';
        const c = E.cc || bestCC(), my = E;
        j(`${API}/api/cues/${E.w.id}/${encodeURIComponent(c.key)}`).then(cu => { if (my !== E) return; E.tcues = cu; E.tkey = c.key; renderPanel(); }).catch(() => { box.innerHTML = head('Transcript') + '<p class="wpe">Couldn’t load the transcript.</p>'; });
        return;
      }
      const sel = cs.length > 1 ? `<select class="wps" data-tlang aria-label="Transcript language">${cs.map(c => `<option value="${esc(c.key)}"${c.key === E.tkey ? ' selected' : ''}>${esc(c.name)}</option>`).join('')}</select>` : '';
      box.innerHTML = head('Transcript', sel) + `<input class="wpq" type="search" placeholder="Search the transcript" data-tq aria-label="Search the transcript">
        <ol class="trl" id="trl">${E.tcues.map((c, i) => `<li><button data-seek="${Math.floor(c[0])}" data-ti="${i}"><span class="t num">${fmt(c[0])}</span><span class="x">${esc(c[2])}</span></button></li>`).join('')}</ol>`;
      trLast = -1; hiTranscript(PS.t);
    } else if (panel === 'notes') {
      const ns = (P.notes[PS.w.id] || []).slice().sort((a, b) => a.t - b.t);
      box.innerHTML = head('Notes') + `<form class="nform" data-nform><span class="num" id="nat">${fmt(PS.t)}</span><input type="text" id="ntext" placeholder="Add a note at this moment" aria-label="Note" maxlength="300"><button class="btn w sm" type="submit">Save</button></form>
        ${ns.length ? `<ol class="nl">${ns.map(n => `<li><button class="ts" data-seek="${Math.floor(n.t)}">${fmt(n.t)}</button><span>${esc(n.x)}</span><button class="btn g icon sm" data-ndel="${n.at}" aria-label="Delete note">${I('x')}</button></li>`).join('')}</ol>` : '<p class="wpe">Notes are saved on this device. All of them are in <a href="#notes">Library › Notes</a>.</p>'}`;
    } else if (panel === 'together') {
      const n = WT.conns.length;
      box.innerHTML = head('Watch together') + (WT.peer ? `<div class="wtbox">${WT.code ? `<p>Room code</p><b class="wtcode num">${WT.code}</b><p class="wpe">Your friend opens genretube, goes to Watch together and types this code. Play, pause, seeking and the video you open stay in sync.</p>` : ''}
          <p class="wtst">${WT.err ? esc(WT.err) : n ? `${n + 1} people watching` : WT.code ? 'Waiting for someone to join…' : 'Connecting…'}</p><button class="btn g" data-wt="leave">Leave</button></div>`
        : `<div class="wtbox"><button class="btn w" data-wt="host">Start a room</button><form class="nform" data-wtjoin><input type="text" id="wtcode" placeholder="Or type a friend's code" aria-label="Room code" maxlength="8" autocapitalize="characters"><button class="btn g sm" type="submit">Join</button></form>
          <p class="wpe">No account. Each of you streams the video on your own computer; only play, pause and position travel between you (through PeerJS's free relay to connect, then directly).</p></div>`);
    }
  }
  let trLast = -1, trUserScroll = 0;
  function hiTranscript(t) {
    if (!E || !E.tcues) return;
    let k = -1; for (let i = 0; i < E.tcues.length; i++) { if (E.tcues[i][0] <= t) k = i; else break; }
    if (k === trLast) return;
    const l = $('trl'); if (!l) return;
    l.querySelector('[aria-current]')?.removeAttribute('aria-current');
    const b = l.querySelector(`[data-ti="${k}"]`); trLast = k;
    if (b) { b.setAttribute('aria-current', 'true'); if (Date.now() - trUserScroll > 4000) l.scrollTo({ top: b.parentElement.offsetTop - l.clientHeight / 3, behavior: 'smooth' }); }
  }
  function addNote(text) {
    if (!PS) return;
    const t = PS.t; text = (text || '').trim(); if (!text) return;
    const L = P.notes[PS.w.id] = P.notes[PS.w.id] || [];
    L.push({ t, x: text, at: Date.now(), title: PS.w.t, ch: PS.w.ch }); save(); drawMarks(); toast(`Note saved at ${fmt(t)}`);
    panel = 'notes'; renderPanel();
  }

  // ================= watch together (PeerJS, no account) =================
  const WT = { peer: null, conns: [], code: null, host: false, applying: 0, err: '', pending: null };
  function wtLoad() {
    if (window.Peer) return Promise.resolve();
    return new Promise((res, rej) => { const s = document.createElement('script'); s.src = 'vendor/peerjs.min.js'; s.onload = res; s.onerror = () => rej(new Error('Could not load the connection library. Are you online?')); document.head.appendChild(s); });
  }
  async function wtStart(code) {
    wtLeave(); WT.err = ''; panel = 'together'; renderPanel();
    try { await wtLoad(); } catch (e) { WT.err = e.message; renderPanel(); return; }
    WT.host = !code; WT.code = code ? null : Math.random().toString(36).slice(2, 8).toUpperCase().replace(/[O0]/g, 'X');
    WT.peer = new window.Peer(WT.host ? 'genretube-' + WT.code : undefined);
    WT.peer.on('open', () => { if (code) wtConn(WT.peer.connect('genretube-' + code.toUpperCase(), { reliable: true })); renderPanel(); wtPill(); });
    WT.peer.on('connection', wtConn);
    WT.peer.on('error', e => { WT.err = e.type === 'peer-unavailable' ? 'No room with that code.' : e.type === 'unavailable-id' ? 'That code is taken, start again.' : `Connection problem (${e.type || e.message})`; renderPanel(); });
    renderPanel();
  }
  function wtConn(c) {
    c.on('open', () => { WT.conns.push(c); renderPanel(); wtPill(); if (WT.host) wtSend(true); toast('Someone joined Watch together'); });
    c.on('data', m => wtRecv(m, c));
    c.on('close', () => { WT.conns = WT.conns.filter(x => x !== c); renderPanel(); wtPill(); });
  }
  function wtLeave() { if (WT.peer) { try { WT.peer.destroy(); } catch (_) { /* closed */ } } Object.assign(WT, { peer: null, conns: [], code: null, host: false, err: '' }); wtPill(); }
  function wtPill() { const p = $('pwt'); if (!p) return; p.hidden = !WT.peer; $('pwtb').textContent = WT.conns.length ? `Together · ${WT.conns.length + 1}` : 'Together'; }
  function wtSend(force) {
    if (!WT.conns.length || !E) return;
    const m = { k: 'st', id: E.w.id, t: E.t, p: E.want, r: E.rate, sent: Date.now() };
    const L = WT.last;   // don't bounce back the state we were just told
    if (!force && L && Date.now() < WT.applying && L.id === m.id && L.p === m.p && L.r === m.r && Math.abs(L.t - m.t) < 2) return;
    WT.conns.forEach(c => c.open && c.send(m));
  }
  function wtRecv(m, from) {
    if (!m || m.k !== 'st') return;
    if (WT.host) WT.conns.forEach(c => c !== from && c.open && c.send(m));   // the host relays to everyone else
    WT.applying = Date.now() + 900;
    const t = m.t + (m.p ? Math.min(3, Math.max(0, (Date.now() - m.sent) / 1000)) : 0);
    WT.last = { id: m.id, p: m.p, r: m.r, t };
    if (!E || E.w.id !== m.id) { WT.pending = { ...m, t, at: Date.now() }; if (!location.hash.startsWith('#watch/' + m.id)) location.hash = '#watch/' + m.id; return; }
    if (Math.abs(E.t - t) > 1.2) E.seek(t);
    if (E.rate !== m.r) E.setRate(m.r);
    if (m.p && !E.want) E.play(); else if (!m.p && E.want) E.pause();
  }
  setInterval(() => { if (WT.host && E && E.want) wtSend(true); }, 4000);

  // ================= misc helpers =================
  let sbLoaded = null;
  function preloadBoard() { if (!E || !E.src.storyboard || sbLoaded === E.w.id) return; sbLoaded = E.w.id; E.src.storyboard.frags.forEach(f => { const im = new Image(); im.src = f.url; }); }
  function msg(html) { const m = $('pmsg'); if (!m) return; m.innerHTML = html || ''; m.hidden = !html; }
  const ytLink = id => `<a href="https://www.youtube.com/watch?v=${id}" target="_blank" rel="noopener">Open on YouTube</a>`;
  function explain(e) {
    const t = String(e.message || e);
    if (/429|too many/i.test(t)) return 'YouTube is limiting this computer for a while (too many requests). Try again later.';
    if (/bot|sign in/i.test(t)) return 'YouTube asked this computer to prove it is not a bot. Try again later.';
    if (/Failed to fetch|NetworkError|network/i.test(t)) return 'The genretube server is not running. Start it with <code>python server.py</code>.';
    return esc(t.slice(0, 160));
  }
  function idle() {
    const pl = $('pl'); if (!pl) return;
    pl.classList.remove('idle'); clearTimeout(idleT);
    idleT = setTimeout(() => { const m = $('pmenu'); if (PS && PS.playing && (!m || m.hidden) && !scrub) pl.classList.add('idle'); }, 2600);
  }
  let lastSave = 0, counted = null;
  function remember(force) {
    if (!E || !P.history || !E.D) return;
    const now = Date.now(); if (!force && now - lastSave < 5000) return; lastSave = now;
    P.prog[E.w.id] = Math.min(1, E.t / E.D);
    if (counted !== E.w.id && E.t > 20) { counted = E.w.id; P.hist = [[E.w.id, now]].concat(P.hist.filter(h => h[0] !== E.w.id)).slice(0, 500); }
    save();
  }
  const SBNAME = { sponsor: 'sponsor', selfpromo: 'self-promotion', interaction: 'reminder to subscribe', intro: 'intro', outro: 'end cards', preview: 'preview', music_offtopic: 'non-music part', filler: 'filler' };
  let posAt = 0;
  function onTime() {
    if (!E) return;
    const t = E.t;
    const seg = E.segs.find(s => P.sb[s.c] === 'skip' && t >= s.a && t < s.b - .4);
    if (seg) { E.seek(seg.b); say(`Skipped ${SBNAME[seg.c] || seg.c}, ${fmt(seg.b - seg.a)}`); }
    if (E.ab && E.ab.b != null && t >= E.ab.b) E.seek(E.ab.a);
    remember();
    if ('mediaSession' in navigator && Date.now() - posAt > 1000 && E.D) { posAt = Date.now(); try { navigator.mediaSession.setPositionState({ duration: E.D, playbackRate: E.rate, position: Math.min(t, E.D) }); } catch (_) { /* bad state */ } }
    if (onPage()) { if (!scrub) paint(); } else paintMini();
  }
  const say = m => (onPage() ? toast(m) : null);
  function onState() {
    if (!E) return;
    if ('mediaSession' in navigator) navigator.mediaSession.playbackState = E.want ? 'playing' : 'paused';
    if (!E.want) remember(true);
    if (onPage()) { PS.playing = E.want; paint(); idle(); } else paintMini();
    wtSend();
  }
  function ended() {
    if (!E) return;
    if (PS && PS.loopOne) { E.seek(0); E.play(); return; }
    E.want = false; remember(true); if (E.D) { P.prog[E.w.id] = 1; save(); }
    if (sleepEnd) { sleepEnd = false; say('Sleep timer: stopped'); onState(); return; }
    onState();
    if (!onPage()) { if (P.autoplay) { const n = nextUp(); if (n) location.hash = '#watch/' + n.id; } return; }
    const n = P.autoplay && nextUp(); if (!n) return;
    const nv = vid(n.id); if (!nv) return;
    let k = 8; const box = $('pend'); box.hidden = false;
    const draw = () => { box.innerHTML = `<p>Up next in <b class="num">${k}</b></p><a class="pnx" href="#watch/${nv.id}"><img src="${img(nv.id)}" alt=""><span><b>${esc(nv.t)}</b><span>${esc(nv.ch)} · ${nv.dur}</span></span></a><div class="pnb"><button class="btn g" data-pk="cancelnext">Cancel</button><button class="btn w" data-pk="playnext">Play now</button></div>`; };
    draw(); clearInterval(endT);
    endT = setInterval(() => { k--; if (k <= 0) { clearInterval(endT); goNext(); } else draw(); }, 1000);
  }
  function mediaSession() {
    if (!('mediaSession' in navigator) || !E) return;
    const ms = navigator.mediaSession;
    try { ms.metadata = new MediaMetadata({ title: E.w.t, artist: E.w.ch, album: 'genretube', artwork: [{ src: `https://i.ytimg.com/vi/${E.w.id}/hqdefault.jpg`, sizes: '480x360', type: 'image/jpeg' }] }); } catch (_) { /* old browser */ }
    const set = (a, f) => { try { ms.setActionHandler(a, f); } catch (_) { /* unsupported action */ } };
    set('play', () => E && E.play()); set('pause', () => E && E.pause());
    set('seekbackward', d => E && E.seek(E.t - ((d && d.seekOffset) || 10))); set('seekforward', d => E && E.seek(E.t + ((d && d.seekOffset) || 10)));
    set('seekto', d => E && E.seek(d.seekTime)); set('nexttrack', () => goNext()); set('previoustrack', prev);
    set('stop', () => closeMini());
    // Chrome opens picture-in-picture by itself when you switch tabs if this handler exists
    set('enterpictureinpicture', P.autoPip ? () => { if (E && E.split && !P.audioOnly && E.v.isConnected) E.v.requestPictureInPicture().catch(() => {}); } : null);
  }
  function prefetch(id) { if (!id || (E && E.w.id === id) || PRE.has(id)) return; getPlay(id).catch(() => {}); }

  // ================= open / close =================
  function wireEngine(e) {
    e.on('time', onTime).on('state', onState).on('ended', ended)
      .on('wait', on => { const s = $('pspin'); if (s && onPage()) s.hidden = !on; })
      .on('started', () => { const pl = $('pl'); if (pl && onPage()) pl.classList.add('started'); msg(''); })
      .on('ready', () => { if (onPage()) { msg(''); $('pspin').hidden = !e.want; redrawBar(); drawMarks(); } })
      .on('blocked', () => { if (onPage()) { idle(); toast('Press play to start'); } })
      .on('toast', m => say(m))
      .on('error', err => {
        if (!FRESH.has(e.w.id) && E === e) {   // one quiet retry with brand-new links before saying anything
          FRESH.add(e.w.id); const t = e.t || PS.t, w = e.want;
          PRE.set(e.w.id, { at: Date.now(), p: j(`${API}/api/play/${e.w.id}?fresh=1`) });
          killE(); open(PS.w); PS.t = t; if (E) E.at = t; RESUME_WANT = w; return;
        }
        if (onPage()) msg(`The stream didn't load; its link may have expired. <button class="btn g sm" data-pk="reload">Try again</button> ${ytLink(e.w.id)}`); console.warn(err); });
  }
  function killE() { if (E) { remember(true); E.destroy(); E = null; } clearInterval(endT); if ('mediaSession' in navigator) { navigator.mediaSession.metadata = null; navigator.mediaSession.playbackState = 'none'; } }
  function open(wd) {
    clearInterval(endT);
    if (E && E.w.id === wd.id) { adopt(); return; }
    killE(); removeMini();
    const my = ++tok; panel = panel === 'together' ? panel : null;
    PS.rate = +(P.chSpeed || {})[wd.ch] || +P.speed || 1;
    PS.t = P.resume && PROG[wd.id] > .02 && PROG[wd.id] < .95 ? PROG[wd.id] * PS.D : 0;
    const wt = WT.pending && WT.pending.id === wd.id ? WT.pending : null; WT.pending = null;
    if (wt) PS.t = wt.t + (wt.p ? (Date.now() - wt.at) / 1000 : 0);
    paint(); idle(); renderPanel();
    if (!META.has(wd.id)) {
      META.set(wd.id, { segs: [] });
      fetch(`https://sponsor.ajay.app/api/skipSegments?videoID=${wd.id}&categories=${encodeURIComponent(JSON.stringify(Object.keys(P.sb)))}`)
        .then(r => (r.ok ? r.json() : [])).then(list => { META.get(wd.id).segs = list.map(s => ({ a: s.segment[0], b: s.segment[1], c: s.category })); if (E && E.w.id === wd.id) { E.segs = META.get(wd.id).segs; if (onPage()) redrawBar(); } }).catch(() => {});
    }
    fetch(`https://returnyoutubedislikeapi.com/votes?videoId=${wd.id}`).then(r => (r.ok ? r.json() : null)).then(d => {
      if (!d || my !== tok) return; const vv = vid(wd.id); if (!vv) return; vv.likes = d.likes; vv.dislikes = d.dislikes;
      const el = $('ld'); if (el) el.outerHTML = rateBtns(wd.id);
    }).catch(() => {});
    msg(''); $('pspin').hidden = false;
    const slow = setTimeout(() => { if (my === tok && !E) msg('Getting the video from YouTube…'); }, 2500);
    getPlay(wd.id).then(src => {
      clearTimeout(slow);
      if (my !== tok || !PS || PS.w.id !== wd.id) return;
      const e = E = new Engine(wd, src);
      e.rate = PS.rate; e.segs = (META.get(wd.id) || {}).segs || [];
      wireEngine(e);
      if (src.duration) PS.D = e.D = src.duration;
      PS.w.chapters = e.chapters;
      if (e.chapters.length > 1) { chStrip(e.chapters); const box = $('wch'); if (box) box.innerHTML = `<div class="chwrap"><h2>Chapters</h2><ol class="chl">${e.chapters.map(([t, n]) => `<li><button data-seek="${t}"><span class="t">${clock(t)}</span>${esc(n)}</button></li>`).join('')}</ol></div>`; }
      const sum = $('wsum'); if (sum && src.description) sum.innerHTML = linkify(src.description);
      $('desc')?.classList.toggle('long', !!(src.description && src.description.length > 220) || e.chapters.length > 1);
      e.load(PS.t);
      e.mount($('pl')); $('pl').insertBefore(e.v, $('pcap'));
      $('pqb').textContent = e.q >= 2160 ? '4K' : e.q >= 1080 ? 'HD' : '';
      if (P.captions === 'on' || (P.captions === 'foreign' && src.language && !/^en/.test(src.language))) setCaptions(bestCC(), true);
      if (P.autoStart !== false || wt) { if (!wt || wt.p) e.play(); }
      mediaSession(); redrawBar(); drawMarks(); renderPanel(); wtPill();
      if (panel === 'together' && WT.conns.length) wtSend(true);
      // comments after the video has started, so they don't slow it down
      setTimeout(() => loadComments(wd, my), 2500);
      // the fast lookup leaves out the heatmap, YouTube's own chapter list and the HLS backup: they follow a moment later
      if (src.fast) fetch(`${API}/api/vmeta/${wd.id}`).then(r => r.json()).then(x => {
        if (!x || my !== tok || E !== e) return;
        Object.assign(src, x); delete src.fast;
        if ((x.chapters || []).length > 1 && e.chapters.length <= 1) {
          e.chapters = PS.w.chapters = x.chapters.map(c => [Math.round(c.start), c.title]);
          chStrip(e.chapters); const box = $('wch'); if (box) box.innerHTML = `<div class="chwrap"><h2>Chapters</h2><ol class="chl">${e.chapters.map(([t, n]) => `<li><button data-seek="${t}"><span class="t">${clock(t)}</span>${esc(n)}</button></li>`).join('')}</ol></div>`;
        }
        if (onPage()) { redrawBar(); drawMarks(); }
      }).catch(() => {});
      setTimeout(() => { if (my === tok) { const n = nextUp(); if (n) prefetch(n.id); } }, 5000);
    }).catch(err => { clearTimeout(slow); if (my === tok) { $('pspin').hidden = true; msg(`${explain(err)} ${ytLink(wd.id)}`); } });
  }
  function loadComments(wd, my) {
    if (P.comments === 'off' || P.comments === 'hidden' || my !== tok || COMS[wd.id]) return;
    j(`${API}/api/comments/${wd.id}`).then(c => {
      if (my !== tok || (COMS[wd.id] && !COMS[wd.id].error)) return; COMS[wd.id] = c;   // never replace comments v4 already loaded
      const box = $('cmts'); if (box) { const o = box.classList.contains('open'); box.outerHTML = commentsBlock(PS.w); if (o) $('cmts').classList.add('open'); }
    }).catch(e => { if (my !== tok || COMS[wd.id]) return; COMS[wd.id] = { error: explain(e).replace(/<[^>]+>/g, ''), list: [] }; const l = $('cml'); if (l) l.innerHTML = commentList(PS.w); });
  }
  function linkify(text) {
    return withTimes(text.split('\n').slice(0, 60).join('\n'))
      .replace(/(https?:\/\/[^\s<]+)/g, u => `<a href="${u}" target="_blank" rel="noopener">${u.length > 60 ? u.slice(0, 57) + '…' : u}</a>`).replace(/\n/g, '<br>');
  }
  // back on the watch page with the same video (from the mini player, or a re-render)
  function adopt() {
    removeMini(); E.small = false;
    PS.w.chapters = E.chapters; PS.D = E.D; PS.rate = E.rate;
    const pl = $('pl'); E.mount(pl); pl.insertBefore(E.v, $('pcap')); pl.classList.add('started');
    $('pqb').textContent = E.q >= 2160 ? '4K' : E.q >= 1080 ? 'HD' : '';
    if (E.chapters.length > 1) { chStrip(E.chapters); const box = $('wch'); if (box) box.innerHTML = `<div class="chwrap"><h2>Chapters</h2><ol class="chl">${E.chapters.map(([t, n]) => `<li><button data-seek="${t}"><span class="t">${clock(t)}</span>${esc(n)}</button></li>`).join('')}</ol></div>`; }
    const sum = $('wsum'); if (sum && E.src.description) sum.innerHTML = linkify(E.src.description);
    $('desc')?.classList.toggle('long', !!(E.src.description && E.src.description.length > 220) || E.chapters.length > 1);
    counted = E.w.id; capLast = null; redrawBar(); drawMarks(); renderPanel(); idle(); wtPill();
    if (COMS[E.w.id]) { const box = $('cmts'); if (box) box.outerHTML = commentsBlock(PS.w); } else loadComments(PS.w, tok);
  }
  function setPlaying(on) {
    if (on === undefined) on = E && onPage() ? !E.want : !(PS && PS.playing);   // toggle from the engine's own state
    clearInterval(endT); if ($('pend')) $('pend').hidden = true;
    if (!E) { PS.playing = !!on; if (on) { msg('Getting the video from YouTube…'); P.autoStart = true; } paint(); return; }
    if (on) E.play(); else E.pause();
  }
  function seek(t) { if (!PS) return; t = Math.max(0, Math.min(PS.D - .1, t)); PS.t = t; if (E && onPage()) E.seek(t); paint(); wtSend(); }
  function rate(r) { PS.rate = r; if (E) E.setRate(r); wtSend(); }
  function setVol(x) { P.vol = x; P.muted = x === 0; if (E) E.applyVol(); save(); paint(); }
  function toggleMute() { P.muted = !P.muted; if (!P.muted && (P.vol ?? 1) === 0) P.vol = .5; if (E) E.applyVol(); save(); paint(); toast(P.muted ? 'Muted' : `Volume ${Math.round((P.vol ?? 1) * 100)}%`); return P.muted; }
  function stop() { killE(); removeMini(); }

  // ================= settings menu =================
  function menu(page) {
    const m = $('pmenu'); if (!m) return;
    if (page === undefined && !m.hidden) { m.hidden = true; return; }
    const src = E && E.src;
    const row = (k, label, val) => `<button role="menuitem" data-pm="${k}"><span>${label}</span><span class="v">${val}</span>${I('chevR')}</button>`;
    const opt = (key, val, label, on) => `<button role="menuitemradio" aria-checked="${on}" data-pset="${key}" data-val="${esc(String(val))}">${on ? I('check') : '<i></i>'}<span>${label}</span></button>`;
    const tog = (key, label, on, sub) => `<button role="menuitemcheckbox" aria-checked="${on}" data-pset="${key}" data-val=""><span>${label}${sub ? `<small>${sub}</small>` : ''}</span><span class="tg${on ? ' on' : ''}"></span></button>`;
    const act = (key, label, val) => `<button role="menuitem" data-pset="${key}" data-val=""><span>${label}</span><span class="v">${val || ''}</span></button>`;
    const back = t => `<button class="pmh" data-pm="">${I('chevL')}<span>${t}</span></button>`;
    let h = '';
    if (!page) {
      const au = src && E.curA();
      h = row('speed', 'Speed', PS.rate === 1 ? 'Normal' : PS.rate + '×')
        + (src && src.qualities.length ? row('quality', 'Quality', P.audioOnly ? 'Audio only' : P.quality === 'auto' ? `Auto · ${E.q || '?'}p` : P.quality) : '')
        + (src && src.audios.length > 1 ? row('audio', 'Audio track', esc(au ? au.name.replace(/\s*\(default\)/, '') : '')) : '')
        + (src && src.captions.length ? row('cc', 'Captions', E.cc ? esc(E.cc.name) : 'Off') : '')
        + row('sound', 'Sound', [P.level && 'Level', P.silence && 'Skip silences', P.voice && 'Voice'].filter(Boolean).join(' · ') || 'Normal')
        + row('ab', 'A–B repeat', E && E.ab ? (E.ab.b != null ? `${fmt(E.ab.a)}–${fmt(E.ab.b)}` : `from ${fmt(E.ab.a)}`) : 'Off')
        + row('sleep', 'Sleep timer', sleepT || sleepEnd ? 'On' : 'Off')
        + `<div class="pmsep"></div>`
        + act('panel:transcript', `${IC.tr} Transcript`) + act('panel:notes', `${IC.note} Notes`, (P.notes[PS.w.id] || []).length || '') + act('panel:together', 'Watch together', WT.conns.length ? `${WT.conns.length + 1} people` : '')
        + `<div class="pmsep"></div>`
        + tog('loop', 'Loop this video', !!PS.loopOne) + tog('autoplay', 'Autoplay next', !!P.autoplay)
        + tog('glow', 'Ambient glow', !!P.glow) + tog('autoPip', 'Picture-in-picture when you switch tabs', !!P.autoPip)
        + act('keys', `${IC.kb} Keyboard shortcuts`, '?');
    } else if (page === 'speed') {
      h = back('Speed') + `<div class="pmsl"><input type="range" min="0.25" max="4" step="0.05" value="${PS.rate}" data-rate aria-label="Speed"><b class="num" id="pmrv">${PS.rate.toFixed(2)}×</b></div>`
        + SPEEDS.map(s => opt('speed', s, s === 1 ? 'Normal' : s + '×', PS.rate === s)).join('')
        + `<p class="pnote">Remembered for ${esc(PS.w.ch)}. Hold the video for 2×.</p>`;
    } else if (page === 'quality') {
      h = back('Quality') + opt('quality', 'auto', 'Auto', P.quality === 'auto' && !P.audioOnly)
        + src.qualities.map(q => opt('quality', q.h + 'p', `${q.h}p${q.fps > 30 ? q.fps : ''}${q.h >= 2160 ? ' · 4K' : q.h >= 1440 ? ' · QHD' : q.h >= 720 ? ' · HD' : ''}`, P.quality === q.h + 'p' && !P.audioOnly)).join('')
        + (E.split ? opt('quality', 'audio', 'Audio only <em>saves data</em>', !!P.audioOnly) : '');
    } else if (page === 'audio') {
      const cur = E.curA();
      h = back('Audio track') + src.audios.map(x => opt('audio', x.lang, esc(x.name.replace(/\s*\(default\)|\s*original/gi, '')) + (x.original ? ' <em>original</em>' : ''), x === cur)).join('');
    } else if (page === 'cc') {
      h = back('Captions') + opt('cc', '', 'Off', !E.cc) + src.captions.map(c => opt('cc', c.key, esc(c.name), !!(E.cc && E.cc.key === c.key))).join('')
        + `<div class="pmsep"></div>` + row('ccsize', 'Size', Math.round(P.ccSize * 100) + '%') + row('ccbg', 'Background', P.ccBg === 'shadow' ? 'None (outline)' : 'Dark box');
    } else if (page === 'ccsize') {
      h = back('Caption size') + [.75, 1, 1.25, 1.5, 2, 2.5].map(s => opt('ccsize', s, Math.round(s * 100) + '%', P.ccSize === s)).join('') + `<p class="pnote">Keys: + and −</p>`;
    } else if (page === 'ccbg') {
      h = back('Caption background') + opt('ccbg', 'box', 'Dark box', P.ccBg !== 'shadow') + opt('ccbg', 'shadow', 'None, outlined text', P.ccBg === 'shadow');
    } else if (page === 'sound') {
      h = back('Sound') + tog('level', 'Volume leveling', !!P.level, 'Quiet and loud videos play at a similar volume')
        + tog('silence', 'Skip silences', !!P.silence, E && E.saved > 1 ? `Saved ${fmt(E.saved)} on this video` : 'Speeds through pauses in talks')
        + tog('voice', 'Voice boost', !!P.voice, 'Clearer speech, less rumble');
    } else if (page === 'ab') {
      const ab = E && E.ab;
      h = back('A–B repeat') + act('abA', `Set A here`, fmt(PS.t)) + (ab ? act('abB', 'Set B here and repeat', fmt(PS.t)) : '') + (ab ? act('abX', 'Turn off') : '')
        + `<p class="pnote">Keys: [ sets A, ] sets B, \\ turns it off.</p>`;
    } else if (page === 'sleep') {
      h = back('Sleep timer') + [[0, 'Off'], [10, '10 minutes'], [20, '20 minutes'], [30, '30 minutes'], [60, '1 hour'], [-1, 'End of this video']].map(([n, l]) => opt('sleep', n, l, (PS.sleep || 0) === n)).join('');
    }
    m.innerHTML = h; m.hidden = false;
  }
  function pset(key, val) {
    if (key === 'speed') { rate(+val); P.chSpeed = Object.assign(P.chSpeed || {}, { [PS.w.ch]: +val }); save(); toast(+val === 1 ? 'Normal speed' : `${val}×`); }
    if (key === 'quality' && E) {
      if (val === 'audio') { P.audioOnly = true; E.setAudioOnly(true); toast('Audio only'); }
      else { const was = P.audioOnly, same = P.quality === val; P.audioOnly = false; P.quality = val; if (was && same) E.setAudioOnly(false); else { const t = E.t, on = E.want; E.load(t); if (on) E.play(); } }
      save(); $('pqb').textContent = E.q >= 2160 ? '4K' : E.q >= 1080 ? 'HD' : '';
    }
    if (key === 'audio' && E) { E.alang = val; const t = E.t, on = E.want; E.load(t); if (on) E.play(); }
    if (key === 'cc' && E) setCaptions(E.src.captions.find(c => c.key === val) || null);
    if (key === 'ccsize') { P.ccSize = +val; save(); capLast = null; }
    if (key === 'ccbg') { P.ccBg = val; save(); capLast = null; }
    if (key === 'loop') PS.loopOne = !PS.loopOne;
    if (key === 'autoplay') { P.autoplay = !P.autoplay; save(); const sw = document.querySelector('[data-auto]'); if (sw) sw.setAttribute('aria-checked', P.autoplay); }
    if (key === 'glow') { P.glow = !P.glow; save(); const g = $('pglow'); if (g) g.hidden = !P.glow; }
    if (key === 'autoPip') { P.autoPip = !P.autoPip; save(); mediaSession(); }
    if (key === 'level' || key === 'silence' || key === 'voice') {
      P[key] = !P[key]; save();
      if (E && !E.fx()) toast(E.split ? 'Sound effects aren’t available for this video' : 'Sound effects need the HD stream');
      menu('sound'); paint(); return;
    }
    if (key === 'abA' && E) { E.ab = { a: PS.t, b: null }; toast(`A set at ${fmt(PS.t)}`); }
    if (key === 'abB' && E && E.ab) { if (PS.t > E.ab.a + .5) { E.ab.b = PS.t; E.seek(E.ab.a); toast(`Repeating ${fmt(E.ab.a)}–${fmt(E.ab.b)}`); } else toast('B must be after A'); }
    if (key === 'abX' && E) { E.ab = null; toast('A–B repeat off'); }
    if (key.startsWith('panel:')) { $('pmenu').hidden = true; openPanel(key.slice(6)); return; }
    if (key === 'keys') { $('pmenu').hidden = true; keysHelp(); return; }
    if (key === 'sleep') {
      if (sleepT) clearTimeout(sleepT); sleepT = null; sleepEnd = false; PS.sleep = +val;
      if (+val > 0) { sleepT = setTimeout(() => { if (E) E.pause(); say('Sleep timer: paused'); sleepT = null; }, +val * 60000); toast(`Pausing in ${val} minutes`); }
      if (+val === -1) { PS.loopOne = false; sleepEnd = true; toast('Stops at the end of this video'); }
    }
    menu('');
    paint();
  }
  // ================= keyboard shortcuts overlay =================
  function keysHelp() {
    if ($('kbd')) { $('kbd').remove(); return; }
    const K = [['Playback', [['k / space', 'Play or pause'], ['j / l', 'Back / forward 10 s'], ['← / →', 'Back / forward 5 s'], [', / .', 'One frame (while paused)'], ['0 – 9', 'Jump to 0–90%'], ['Home / End', 'Start / end'], ['< / >', 'Slower / faster'], ['ctrl + ← / →', 'Previous / next chapter'], ['shift + n', 'Next video'], ['shift + p', 'Previous video']]],
      ['Sound and view', [['↑ / ↓', 'Volume up / down'], ['m', 'Mute'], ['f', 'Full screen'], ['t', 'Theater mode'], ['i', 'Mini player'], ['c', 'Captions on or off'], ['+ / −', 'Caption size'], ['b', 'Caption background']]],
      ['genretube extras', [['n', 'Add a note here'], ['[ / ]', 'Set A / set B for repeat'], ['\\', 'Turn A–B repeat off'], ['/', 'Search'], ['?', 'This list']]]];
    const d = document.createElement('div'); d.className = 'kbd'; d.id = 'kbd'; d.setAttribute('role', 'dialog'); d.setAttribute('aria-label', 'Keyboard shortcuts');
    d.innerHTML = `<div class="kbdc"><div class="wph"><h2>Keyboard shortcuts</h2><button class="btn g icon sm" data-kbdx aria-label="Close">${I('x')}</button></div><div class="kbg">${K.map(([h, l]) => `<section><h3>${h}</h3><dl>${l.map(([k, x]) => `<div><dt>${k.split(' / ').map(s => `<kbd>${s}</kbd>`).join(' ')}</dt><dd>${x}</dd></div>`).join('')}</dl></section>`).join('')}</div></div>`;
    d.addEventListener('click', e => { if (e.target === d || e.target.closest('[data-kbdx]')) d.remove(); });
    document.body.appendChild(d);
  }
  // ================= pointer: hold for 2×, double-tap, phone gestures, seek bar =================
  let holdT = null, holding = false, prevRate = 1, suppressClick = 0, holdingSeek = false, scrub = false;
  let tapT = null, tapN = 0, gest = null;
  const pts = new Map();
  function ripple(side, n) { const r = $(side < 0 ? 'ripl' : 'ripr'); if (!r) return; r.querySelector('span').textContent = `${side < 0 ? '−' : '+'}${n} s`; r.classList.remove('on'); void r.offsetWidth; r.classList.add('on'); }
  function hud(icon, label, frac) { const h = $('ghud'); if (!h) return; h.hidden = false; $('ghi').innerHTML = icon + `<span>${label}</span>`; $('ghb').style.width = Math.round((frac ?? 0) * 100) + '%'; $('ghb').parentElement.hidden = frac == null; clearTimeout(h._t); h._t = setTimeout(() => { h.hidden = true; }, 700); }
  function onDown(e) {
    if (!PS || !e.target.closest || !e.target.closest('#pl')) return;
    const bar = e.target.closest('#pbar');
    if (bar) { holdingSeek = true; scrub = true; PS.t = tAt(e.clientX); paint(); try { bar.setPointerCapture(e.pointerId); } catch (_) { /* fine */ } return; }
    if (e.target.closest('.pc button, .pc input, .pmenu, .pnext, .pmsg, .big')) return;
    if (e.pointerType === 'touch') {
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pts.size === 2) { const [p1, p2] = [...pts.values()]; gest = { kind: 'pinch', d0: Math.hypot(p1.x - p2.x, p1.y - p2.y) }; clearTimeout(holdT); return; }
      const r = $('pl').getBoundingClientRect();
      gest = { x0: e.clientX, y0: e.clientY, fx: (e.clientX - r.left) / r.width, w: r.width, h: r.height, t0: PS.t, vol0: P.vol ?? 1, br0: P.bright || 1, kind: null };
    }
    clearTimeout(holdT);
    holdT = setTimeout(() => { if (!E || !E.want || (gest && gest.kind)) return; holding = true; prevRate = E.rate; E.setRate(2); $('p2x').hidden = false; }, 420);
  }
  function onMove(e) {
    if (!PS || !$('pl')) return;
    if (pts.has(e.pointerId)) pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (gest && e.pointerType === 'touch' && !holdingSeek) {
      if (gest.kind === 'pinch' && pts.size === 2) {
        const [p1, p2] = [...pts.values()], r = Math.hypot(p1.x - p2.x, p1.y - p2.y) / gest.d0;
        if (r > 1.18 && !$('pl').classList.contains('fill')) { $('pl').classList.add('fill'); hud(IC.mini, 'Zoomed to fill'); }
        if (r < .85 && $('pl').classList.contains('fill')) { $('pl').classList.remove('fill'); hud(IC.mini, 'Original size'); }
        return;
      }
      const dx = e.clientX - gest.x0, dy = e.clientY - gest.y0;
      if (!gest.kind && Math.hypot(dx, dy) > 16) { clearTimeout(holdT); gest.kind = Math.abs(dx) > Math.abs(dy) ? 'seek' : gest.fx < .3 ? 'bright' : gest.fx > .7 ? 'vol' : 'swipe'; }
      if (gest.kind === 'seek') { scrub = true; PS.t = Math.max(0, Math.min(PS.D, gest.t0 + dx / gest.w * Math.min(PS.D, 180))); paint(); hud('', `${fmt(PS.t)} <small>${dx > 0 ? '+' : '−'}${fmt(Math.abs(PS.t - gest.t0))}</small>`); }
      if (gest.kind === 'vol') { const v = Math.max(0, Math.min(1, gest.vol0 - dy / (gest.h * .8))); P.vol = v; P.muted = v === 0; if (E) E.applyVol(); hud(I('vol'), 'Volume', v); }
      if (gest.kind === 'bright') { const b = Math.max(.25, Math.min(1.6, gest.br0 - dy / (gest.h * .8))); P.bright = b; $('pl').style.setProperty('--bright', b); hud(IC.sun, 'Brightness', (b - .25) / 1.35); }
      return;
    }
    if (e.target.closest && e.target.closest('#pl')) idle();
    const bar = holdingSeek ? $('pbar') : (e.target.closest && e.target.closest('#pbar')); if (!bar) return;
    const r = bar.getBoundingClientRect(), t = tAt(e.clientX);
    preloadBoard();
    if (holdingSeek) { PS.t = t; paint(); }
    const ch = chaps().length > 1 ? chaps()[chIndex(t)][1] : '';
    $('ptxt').textContent = fmt(t) + (ch ? ' · ' + ch : '');
    const sb = E && E.src.storyboard, pi = $('pimg');
    if (sb && sb.frags.length) {
      let acc = 0, fi = 0; while (fi < sb.frags.length - 1 && acc + (sb.frags[fi].d || 0) <= t) { acc += sb.frags[fi].d || 0; fi++; }
      const per = sb.rows * sb.cols, f = sb.frags[fi], k = Math.max(0, Math.min(per - 1, Math.floor((t - acc) / ((f.d || 1) / per))));
      const W = 168, H = Math.round(W * sb.h / sb.w), sc = W / sb.w;
      pi.style.cssText = `width:${W}px;height:${H}px;background-image:url("${f.url}");background-size:${sb.cols * sb.w * sc}px ${sb.rows * sb.h * sc}px;background-position:-${(k % sb.cols) * W}px -${Math.floor(k / sb.cols) * H}px`;
      pi.hidden = false;
    } else pi.hidden = true;
    $('prev').style.left = Math.max(90, Math.min(r.width - 90, e.clientX - r.left)) + 'px';
  }
  function onUp(e) {
    pts.delete(e.pointerId);
    if (holdingSeek) { holdingSeek = false; scrub = false; seek(PS.t); return; }
    clearTimeout(holdT);
    if (holding) { holding = false; if (E) E.setRate(prevRate); $('p2x').hidden = true; suppressClick = Date.now() + 400; }
    if (gest && e.pointerType === 'touch') {
      const g = gest; gest = pts.size ? gest : null;
      if (g.kind) {
        suppressClick = Date.now() + 400;
        if (g.kind === 'seek') { scrub = false; seek(PS.t); }
        if (g.kind === 'vol') save();
        if (g.kind === 'bright') save();
        if (g.kind === 'swipe') {
          const dy = e.clientY - g.y0;
          if (dy < -50 && !document.fullscreenElement) fullscreen();
          else if (dy > 50 && document.fullscreenElement) document.exitFullscreen();
          else if (dy > 50) toMini();
        }
      }
    }
  }
  function onSurfaceClick(e) {
    if (Date.now() < suppressClick) { suppressClick = 0; return; }
    const pl = $('pl'), r = pl.getBoundingClientRect(), x = e.clientX - r.left;
    if (touch) {
      tapN++; clearTimeout(tapT);
      if (tapN >= 2) {
        const side = x < r.width / 3 ? -1 : x > r.width * 2 / 3 ? 1 : 0;
        if (side) { seek(PS.t + side * 10); ripple(side, 10 * (tapN - 1)); } else play();
        tapT = setTimeout(() => { tapN = 0; }, 500); return;
      }
      tapT = setTimeout(() => { if (tapN === 1) { if (pl.classList.contains('idle')) idle(); else if (PS.playing) pl.classList.add('idle'); else idle(); } tapN = 0; }, 260);
      return;
    }
    play();
  }
  // ================= keyboard (YouTube's keys) =================
  function onKey(e) {
    if (e.target.matches && e.target.matches('input:not([type=range]), textarea, select, [contenteditable]')) return;
    if ($('kbd') && e.key === 'Escape') { $('kbd').remove(); return; }
    const dlg = $('dlg'); if (dlg && !dlg.hidden) return;
    const k = e.key;
    if (k === '/' && !e.ctrlKey && !e.metaKey) { const q = document.querySelector('header input[type=search], .sbox input, input[type=search]'); if (q) { e.preventDefault(); q.focus(); } return; }
    if (k === '?' ) { e.preventDefault(); keysHelp(); return; }
    if (!$('pl')) {   // other pages: the mini player answers a few keys
      if (!E || !miniBox || e.ctrlKey || e.metaKey || e.altKey) return;
      if (k === 'k' || (k === ' ' && !e.target.closest('button, a, [role=button]'))) { e.preventDefault(); E.want ? E.pause() : E.play(); }
      else if (k === 'i') { e.preventDefault(); location.hash = '#watch/' + E.w.id; }
      else if (k === 'm') { e.preventDefault(); P.muted = !P.muted; E.applyVol(); save(); }
      else if (k === 'N' && e.shiftKey) { e.preventDefault(); goNext(); }
      return;
    }
    if (!PS || e.metaKey || e.altKey) return;
    const D = PS.D;
    const go = f => { e.preventDefault(); e.stopImmediatePropagation(); f(); idle(); };
    if (e.ctrlKey) {
      if (k === 'ArrowLeft' || k === 'ArrowRight') return go(() => chapterJump(k === 'ArrowRight' ? 1 : -1));
      return;
    }
    if (k === 'k' || (k === ' ' && !e.target.closest('button, a, [role=button]'))) return go(() => play());
    if (k === 'j') return go(() => { seek(PS.t - 10); ripple(-1, 10); });
    if (k === 'l') return go(() => { seek(PS.t + 10); ripple(1, 10); });
    if (k === 'ArrowLeft' && !e.target.closest('.chips, .row, .seg, .trl')) return go(() => { seek(PS.t - 5); ripple(-1, 5); });
    if (k === 'ArrowRight' && !e.target.closest('.chips, .row, .seg, .trl')) return go(() => { seek(PS.t + 5); ripple(1, 5); });
    if ((k === 'ArrowUp' || k === 'ArrowDown') && (e.target.closest('#pl') || document.fullscreenElement || scrollY < 200)) return go(() => { setVol(Math.max(0, Math.min(1, (P.vol ?? 1) + (k === 'ArrowUp' ? .05 : -.05)))); toast(`Volume ${Math.round(P.vol * 100)}%`); });
    if (k === 'm') return go(toggleMute);
    if (k === 'f') return go(fullscreen);
    if (k === 't') return go(theater);
    if (k === 'i') return go(toMini);
    if (k === 'c') return go(toggleCC);
    if (k === '+' || k === '=') return go(() => ccSize(1));
    if (k === '-' || k === '_') return go(() => ccSize(-1));
    if (k === 'b') return go(() => { P.ccBg = P.ccBg === 'shadow' ? 'box' : 'shadow'; save(); capLast = null; paint(); toast(P.ccBg === 'shadow' ? 'Captions: outlined' : 'Captions: dark box'); });
    if (k === 'N' && e.shiftKey) return go(goNext);
    if (k === 'P' && e.shiftKey) return go(prev);
    if (k === 'n') return go(() => { panel = 'notes'; renderPanel(); setTimeout(() => $('ntext')?.focus(), 30); });
    if (k === '[') return go(() => pset('abA'));
    if (k === ']') return go(() => pset('abB'));
    if (k === '\\') return go(() => pset('abX'));
    if (k === '>' || k === '<') return go(() => { const i = SPEEDS.indexOf(PS.rate); const n = SPEEDS[Math.max(0, Math.min(SPEEDS.length - 1, (i < 0 ? 3 : i) + (k === '>' ? 1 : -1)))]; pset('speed', n); $('pmenu').hidden = true; });
    if (/^[0-9]$/.test(k)) return go(() => seek(D * +k / 10));
    if ((k === ',' || k === '.') && !PS.playing) return go(() => seek(PS.t + (k === '.' ? 1 / 30 : -1 / 30)));
    if (k === 'Home') return go(() => seek(0));
    if (k === 'End') return go(() => seek(D - 1));
    if (k === 'Escape' && !$('pmenu').hidden) return go(() => { $('pmenu').hidden = true; });
  }
  function chapterJump(d) {
    const ch = chaps(); if (ch.length < 2) { toast('No chapters in this video'); return; }
    const i = chIndex(PS.t);
    const j2 = d > 0 ? i + 1 : (PS.t - ch[i][0] > 3 ? i : i - 1);
    if (j2 >= ch.length) { toast('Last chapter'); return; }
    seek(ch[Math.max(0, j2)][0]); toast(ch[Math.max(0, j2)][1]);
  }
  function prev() {
    if (PS && PS.list) { const L = PS.list, i = L.ids.indexOf(PS.w.id); if (i > 0) { location.hash = '#watch/' + L.ids[i - 1] + '/' + L.key; return; } }
    const h = P.hist.find(([id]) => id !== (E ? E.w.id : PS && PS.w.id));
    if (h) location.hash = '#watch/' + h[0];
  }
  function fullscreen() { const pl = $('pl'); if (document.fullscreenElement) document.exitFullscreen(); else if (pl.requestFullscreen) pl.requestFullscreen().catch(() => {}); }
  function theater() { document.body.classList.toggle('theater'); requestAnimationFrame(() => { paint(); drawMarks(); }); }
  function pip() { if (!E) return; if (P.audioOnly) { toast('Turn off Audio only first'); return; } if (document.pictureInPictureElement) document.exitPictureInPicture(); else if (E.v.requestPictureInPicture) E.v.requestPictureInPicture().catch(err => toast(err.message)); }
  function toMini() { if (!E) return; location.hash = lastHash && !lastHash.startsWith('#watch') ? lastHash : '#home'; }

  // ================= mini player: keeps playing while you browse =================
  function beforeRoute(next) {
    if (miniBox) miniBox.remove();   // the page body is rebuilt; we put the mini player back afterwards
    if (!E) return;
    const nextId = (location.hash.match(/^#watch\/([\w-]{11})/) || [])[1];
    if (next === 'watch' && nextId === E.w.id) { E.detach(); return; }
    if (next !== 'watch' && (E.want || E.t > 1)) { remember(true); E.detach(); clearInterval(endT); return; }
    killE(); removeMini();
  }
  function afterRoute(r) {
    if (r !== 'watch') lastHash = location.hash || '#home';
    if (r === 'watch' || !E) { if (r !== 'watch' && miniBox) removeMini(); return; }
    if (!miniBox) {
      miniBox = document.createElement('div'); miniBox.className = 'mini'; miniBox.id = 'mini';
      miniBox.setAttribute('role', 'region'); miniBox.setAttribute('aria-label', 'Mini player');
    }
    miniBox.innerHTML = `<div class="mv"><button class="mexp" data-mini="open" aria-label="Back to the video (i)">${IC.mini}</button></div><div class="mbar"><i id="mprog"></i></div><div class="mi"><a href="#watch/${E.w.id}"><b>${esc(E.w.t)}</b><span>${esc(E.w.ch)}</span></a>
      <div class="mb"><button data-mini="toggle" id="mtog" aria-label="${E.want ? 'Pause' : 'Play'}">${I(E.want ? 'pause' : 'play', 1)}</button><button data-mini="next" aria-label="Next">${I('next')}</button><button data-mini="close" aria-label="Close the mini player">${I('x')}</button></div></div>`;
    document.body.appendChild(miniBox);
    E.small = true; E.mount(miniBox.querySelector('.mv'));
    E.v.onclick = () => { location.hash = '#watch/' + E.w.id; };
    paintMini();
  }
  function paintMini() {
    if (!miniBox || !E) return;
    const p = miniBox.querySelector('#mprog'); if (p) p.style.width = (E.D ? E.t / E.D * 100 : 0) + '%';
    const b = miniBox.querySelector('#mtog'); if (b && b._on !== E.want) { b._on = E.want; b.innerHTML = I(E.want ? 'pause' : 'play', 1); b.setAttribute('aria-label', E.want ? 'Pause' : 'Play'); }
  }
  function removeMini() { if (miniBox) { miniBox.remove(); miniBox = null; } if (E) E.v.onclick = null; }
  function closeMini() { killE(); removeMini(); }

  // ================= ambient glow =================
  setInterval(() => {
    const c = $('pglow');
    if (!c || c.hidden || !onPage() || document.hidden || P.audioOnly || E.v.readyState < 2) return;
    const g = c.getContext('2d'); g.globalAlpha = .35;
    try { g.drawImage(E.v, 0, 0, c.width, c.height); } catch (_) { /* not ready */ }
  }, 220);

  // ================= events =================
  document.addEventListener('click', e => {
    const mb = e.target.closest('[data-mini]');
    if (mb && E) {
      const k = mb.dataset.mini;
      if (k === 'close') closeMini(); else if (k === 'open') location.hash = '#watch/' + E.w.id;
      else if (k === 'next') goNext(); else { E.want ? E.pause() : E.play(); }
      return;
    }
    const pn = e.target.closest('[data-panel]'); if (pn) { if (pn.dataset.panel) openPanel(pn.dataset.panel); else { panel = null; renderPanel(); } return; }
    const nd = e.target.closest('[data-ndel]'); if (nd && PS) { P.notes[PS.w.id] = (P.notes[PS.w.id] || []).filter(n => String(n.at) !== nd.dataset.ndel); save(); renderPanel(); drawMarks(); return; }
    const wt = e.target.closest('[data-wt]'); if (wt) { if (wt.dataset.wt === 'host') wtStart(); else { wtLeave(); renderPanel(); } return; }
    if (!PS || !$('pl')) return;
    const m = $('pmenu'), b = e.target.closest('[data-pk]');
    if (m && !m.hidden && !e.target.closest('#pmenu') && !(b && b.dataset.pk === 'menu')) m.hidden = true;
    const pm = e.target.closest('[data-pm]'); if (pm) { menu(pm.dataset.pm); return; }
    const ps = e.target.closest('[data-pset]'); if (ps) { pset(ps.dataset.pset, ps.dataset.val); return; }
    if (b) {
      const k = b.dataset.pk;
      if (k === 'toggle') play(); else if (k === 'next') goNext(); else if (k === 'mute') toggleMute(); else if (k === 'fs') fullscreen();
      else if (k === 'theater') theater(); else if (k === 'pip') pip(); else if (k === 'cc') toggleCC(); else if (k === 'menu') menu();
      else if (k === 'mini') toMini(); else if (k === 'note') { panel = 'notes'; renderPanel(); setTimeout(() => $('ntext')?.focus(), 30); }
      else if (k === 'chprev') chapterJump(-1); else if (k === 'chnext') chapterJump(1);
      else if (k === 'together') openPanel('together');
      else if (k === 'chapters') document.getElementById('wch')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      else if (k === 'reload') { const t = PS.t; PRE.delete(PS.w.id); killE(); open(PS.w); PS.t = t; }
      else if (k === 'cancelnext') { clearInterval(endT); $('pend').hidden = true; }
      else if (k === 'playnext') { clearInterval(endT); goNext(); }
      return;
    }
    if (e.target.closest('#pl') && (e.target.matches('video, .poster, .ccbox, .ccbox span, .aonly') || e.target.id === 'pl')) onSurfaceClick(e);
  });
  document.addEventListener('submit', e => {
    if (e.target.matches('[data-nform]')) { e.preventDefault(); addNote($('ntext').value); }
    else if (e.target.matches('[data-wtjoin]')) { e.preventDefault(); const c = $('wtcode').value.trim(); if (c) wtStart(c); }
  }, true);
  document.addEventListener('input', e => {
    if (e.target.id === 'pvol') setVol(+e.target.value);
    else if (e.target.matches('[data-rate]')) { const r = Math.round(+e.target.value * 100) / 100; $('pmrv').textContent = r.toFixed(2) + '×'; rate(r); P.chSpeed = Object.assign(P.chSpeed || {}, { [PS.w.ch]: r }); save(); }
    else if (e.target.matches('[data-tq]')) { const q = e.target.value.toLowerCase().trim(); document.querySelectorAll('#trl li').forEach(li => { li.hidden = !!q && !li.textContent.toLowerCase().includes(q); }); }
  });
  document.addEventListener('change', e => { if (e.target.matches('[data-tlang]') && E) { const c = E.src.captions.find(x => x.key === e.target.value); E.tcues = null; E.tkey = c.key; j(`${API}/api/cues/${E.w.id}/${encodeURIComponent(c.key)}`).then(cu => { E.tcues = cu; renderPanel(); }).catch(() => {}); } });
  document.addEventListener('wheel', e => { if (e.target.closest && e.target.closest('#trl')) trUserScroll = Date.now(); }, { passive: true });
  document.addEventListener('touchmove', e => { if (e.target.closest && e.target.closest('#trl')) trUserScroll = Date.now(); }, { passive: true });
  document.addEventListener('dblclick', e => { if (!touch && PS && e.target.closest && e.target.closest('#pl') && e.target.matches('video, .poster, .ccbox, .ccbox span')) { fullscreen(); play(); } });
  document.addEventListener('pointerdown', onDown);
  document.addEventListener('pointerup', onUp);
  document.addEventListener('pointercancel', onUp);
  document.addEventListener('pointermove', onMove);
  document.addEventListener('keydown', onKey, true);
  document.addEventListener('contextmenu', e => { if (e.target.closest && e.target.closest('#pl video')) e.preventDefault(); });
  // prefetch the video's stream links when you point at (or touch) a card, so opening it is quick
  let hoverT = null;
  const idOf = el => { const a = el && el.closest && el.closest('a[href^="#watch/"]'); return a ? (a.getAttribute('href').match(/^#watch\/([\w-]{11})/) || [])[1] : null; };
  document.addEventListener('pointerover', e => { const id = idOf(e.target); clearTimeout(hoverT); if (id) hoverT = setTimeout(() => prefetch(id), 140); });
  document.addEventListener('touchstart', e => { const id = idOf(e.target); if (id) prefetch(id); }, { passive: true });
  document.addEventListener('visibilitychange', () => { if (!document.hidden && E) { E.syncVideo(true); if (onPage()) paint(); } else remember(true); });
  document.addEventListener('fullscreenchange', () => requestAnimationFrame(() => { capLast = null; paint(); drawMarks(); }));
  addEventListener('pagehide', () => remember(true));
  addEventListener('resize', () => { if (PS && $('pl')) { capLast = null; paint(); drawMarks(); } });
  // a smooth caption/progress clock while the page is visible (timeupdate alone is ~4 per second)
  (function raf() { const on = onPage() && !document.hidden; if (on && E.want && !scrub) { PS.t = E.t; drawCaption(PS.t); } on ? requestAnimationFrame(raf) : setTimeout(raf, 300); })();
  return { shell, open, setPlaying, seek, rate, toggleMute, stop, paint, beforeRoute, afterRoute, idle, prefetch, openPanel, keysHelp, _E: () => E, _mini: () => miniBox };
})();
