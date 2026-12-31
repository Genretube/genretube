'use strict';
/* genretube playback engine, lifted unchanged from player.js (lines 53-282).
   YouTube serves high quality as separate picture and sound files. The SOUND is the clock; the picture follows it.
   P holds the live settings the engine reads (the Watch page writes them). */
const GTEngine = (() => {
  const API = '';
  const P = { quality: 'auto', audioOnly: false, vol: 1, muted: false, level: false, silence: false, voice: false, loud: false };
  const MEDIA = location.protocol + '//' + location.hostname + ':' + ((+location.port || 8765) + 1);
  // a short playback log on this phone (start time, stalls, retries, fallbacks), to copy from Settings > About
  const PLOG = s => { try { const a = JSON.parse(localStorage.getItem('gt.plog') || '[]'); a.push(new Date().toTimeString().slice(0, 8) + ' ' + s); localStorage.setItem('gt.plog', JSON.stringify(a.slice(-200))); } catch (e) { } };
  window.GT_PLOG = () => { try { return JSON.parse(localStorage.getItem('gt.plog') || '[]').join('\n'); } catch (e) { return ''; } };
  const viaServer = u => window.GT_PHONE || String(u).charAt(0) === '/' ? u : MEDIA + '/api/media?u=' + encodeURIComponent(u);   // a download (/dl/...) is the app's own file
  class Engine {
    constructor(w, src) {
      Object.assign(this, { w, src, useHls: src.mode === 'hls', dead: false, want: false, stalled: false, fast: false, rate: 1, D: src.duration || 0, segs: [], cues: null, cc: null,
        alang: null, q: null, ab: null, direct: false, saved: 0, moveAt: 0, ownV: 0, pausedAt: 0, ctx: null, ev: {}, at: null, timers: [] });
      this.born = Date.now();
      this.chapters = (src.chapters || []).length > 1 ? src.chapters.map(c => [Math.round(c.start), c.title]) : [[0, w.t]];
      const v = this.v = document.createElement('video');
      v.className = 'vid'; v.playsInline = true; v.preload = 'auto'; v.muted = true;
      this.on2(v, 'loadedmetadata', () => { if (!this.a) this.ready(); else this.syncVideo(true); });
      // a picture that stalls only briefly catches up by itself; the sound waits only if it stays stuck
      this.on2(v, 'waiting', () => {
        if (!this.split) { this.emit('wait', true); return; }
        clearTimeout(this.waitT);
        this.waitT = setTimeout(() => { if (this.want && !this.small && !document.hidden && !P.audioOnly && v.readyState < 3 && !this.dead && v.isConnected) { this.stalled = Date.now(); this.a.pause(); this.emit('wait', true); (this.stalls = (this.stalls || []).filter(x => Date.now() - x < 45000)).push(Date.now()); if (this.stalls.length >= 2) { this.stalls = []; this.downshift(); } } }, 1200);
      });
      this.on2(v, 'playing', () => { clearTimeout(this.waitT); this.emit('started'); this.unstall(); if (!this.split) this.emit('wait', false); });
      this.on2(v, 'canplay', () => { clearTimeout(this.waitT); this.unstall(); });
      // learn how far ahead to aim a catch-up seek (decoding after a seek takes a moment)
      this.lead = .1;
      this.on2(v, 'seeked', () => { if (this.a && this.want && !this.a.paused && this.aimed) { const d = v.currentTime - this.a.currentTime; this.lead = Math.max(0, Math.min(.8, this.lead - d * .8)); } this.aimed = false; });
      this.watchPic();
      this.on2(v, 'timeupdate', () => { if (!this.a) this.tick(); });
      this.on2(v, 'ended', () => { if (!this.a) this.emit('ended'); });
      // Shaka attaches its stream without a src attribute: useDash counts as having one
      this.on2(v, 'error', () => { if ((v.getAttribute('src') || this.useDash) && !this.hV) this.fail('video'); });
      // picture-in-picture window buttons act on the video element
      this.on2(v, 'pause', () => { if (this.split && document.pictureInPictureElement === v && this.want && Date.now() - this.ownV > 400) this.pause(); });
      this.on2(v, 'play', () => { if (this.split && document.pictureInPictureElement === v && !this.want && Date.now() - this.ownV > 400) this.play(); });
      this.timers.push(setInterval(() => { if (this.stalled && Date.now() - this.stalled > 6000) this.unstall(true); this.syncVideo(); }, 250));
    }
    on2(el, ev, f) { el.addEventListener(ev, f); }
    on(ev, f) { (this.ev[ev] = this.ev[ev] || []).push(f); return this; }
    emit(ev, x) { if (!this.dead) { this.plog(ev, x); (this.ev[ev] || []).forEach(f => f(x)); } }
    plog(ev, x) {
      try {
        const id = this.w && this.w.id, how = () => (this.useDash ? 'dash' : this.useHls ? 'hls' : 'files') + ' q' + (this.q || '?') + (this.sp ? ' ' + (this.sp.getStats().estimatedBandwidth / 1e6).toFixed(1) + 'Mbit/s' : '');
        if (ev === 'started' && !this.first) { this.first = Date.now(); PLOG(`${id} first frame after ${((this.first - this.born) / 1000).toFixed(1)}s, ${how()}${this.src.fast ? ', fast lookup' : ''}`); }
        else if (ev === 'wait' && this.first) {
          if (x && !this.wAt) this.wAt = Date.now();
          else if (!x && this.wAt) { const ms = Date.now() - this.wAt; this.wAt = 0; if (ms > 500) PLOG(`${id} stalled ${(ms / 1000).toFixed(1)}s at ${Math.round(this.t || 0)}s, ${how()}`); }
        } else if (ev === 'quality' && this.first) PLOG(`${id} quality now ${x}p`);
        else if (ev === 'error') PLOG(`${id} ERROR ${x && x.message}`);
      } catch (e) { }
    }
    get m() { return this.a || this.v; }
    get t() { return this.m.currentTime || 0; }
    get rateNow() { return this.fast ? Math.min(4, Math.max(this.rate * 2.5, 2.5)) : this.rate; }
    // auto on a phone: 720p (as YouTube's own app picks), smooth on any connection
    curQ() { const qs = (this.useHls ? this.src.hls.video : this.src.qualities) || [], want = P.quality === 'auto' ? (Math.min(innerWidth, innerHeight) < 600 ? 720 : innerWidth * devicePixelRatio > 1920 ? 1440 : 1080) : parseInt(P.quality); return qs.find(q => q.h <= Math.min(want, P.quality === 'auto' ? this.capH || 1e9 : 1e9)) || qs[qs.length - 1]; }
    // two stalls within 45 s on Auto: the picture steps down one quality (the sound is untouched and keeps the clock)
    downshift() {
      if (P.quality !== 'auto' || !this.split || this.useHls || this.dead) return;
      const qs = this.src.qualities || [], cur = this.curQ(), lower = qs.find(q => q.h < cur.h && q.h >= 240);
      if (!lower) return;
      this.capH = lower.h; const t = this.a.currentTime;
      this.v.src = viaServer(lower.url); try { this.v.currentTime = t; } catch (e) { }
      this.emit('toast', `Playing at ${lower.h}p while the connection is slow`);
    }
    curA() { const as = this.src.audios || []; return as.find(x => x.lang === this.alang) || as[0]; }
    // YouTube refuses the direct files of some videos (403, shown as an expired link): switch to its HLS copy
    hlsOK() { const h = this.src.hls; return !!(h && h.audio && h.video && h.video.length); }
    fail(what) {
      if (this.dead) return;
      PLOG(`${this.w && this.w.id} switching: ${what} failed (${this.useDash ? 'dash' : this.useHls ? 'hls' : 'files'})`);
      if (this.useDash) {   // adaptive streaming failed: the old two-file path takes over for this video
        try { console.warn('gt-engine: dash failed, ' + what); } catch (e) { }
        const t = this.t || this.from || 0, w = this.want;   // failed before it began: from where it was asked to start, not 0:00
        this.noDash = true; this.killDash();
        this.load(t); if (w) this.play(); return;
      }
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
      if (this.split && this.src.muxed && !this.muxFallback) {
        this.muxFallback = true;
        const t = this.t || this.at || 0, w = this.want;
        if (this.a) { this.a.pause(); this.a.removeAttribute('src'); this.a = null; }
        this.split = false; this.at = t;
        this.v.muted = P.muted; this.v.src = this.src.muxed; this.q = null;
        this.applyVol(); this.applyRate();
        if (w) this.play();
        // say so: it used to drop to 360p for the rest of the video without a word
        this.emit('toast', 'Playing in lower quality: the HD stream didn’t start. Pick a quality to try HD again');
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
    // a live stream: YouTube's HLS copy (picture and sound together) in the one <video>, kept near the live edge
    loadLive() {
      // hls.js is on the page only for the computer version: the phone fetches it the first time a live stream plays
      if (!window.Hls && !this.hlsWait) {
        this.hlsWait = true;
        const sc = document.createElement('script'); sc.src = 'vendor/hls.min.js';
        sc.onload = () => { this.hlsWait = false; if (!this.dead) { this.loadLive(); if (this.want) this.play(); } };
        sc.onerror = () => { this.hlsWait = false; this.emit('error', new Error('live player missing')); };
        document.head.appendChild(sc); return;
      }
      if (this.hlsWait) return;
      this.killDash();
      if (this.a) { this.a.pause(); this.a.removeAttribute('src'); this.a = null; }
      this.split = false; this.useHls = true; this.q = null;
      const v = this.v, u = this.src.live;
      if (window.Hls && Hls.isSupported()) {
        // the Windows app (Rust build) can't add the CORS answer googlevideo.com leaves out: its playlists and pieces come
        // through the app's media server instead (the Electron build adds the answer itself; the phone needs neither)
        const via = window.GT_PROXYLIVE ? { xhrSetup: (x, url) => { if (/^https:\/\/[^/]*googlevideo\.com\//.test(url)) x.open('GET', viaServer(url), true); } } : {};
        const h = this.hV = new Hls(Object.assign({ liveSyncDurationCount: 3, liveMaxLatencyDurationCount: 10, maxBufferLength: 30, backBufferLength: 30, enableWorker: true, capLevelToPlayerSize: true }, via));
        let tries = 0;
        h.on(Hls.Events.ERROR, (_, d) => {
          if (!d.fatal || this.dead || this.hV !== h) return;
          if (d.type === Hls.ErrorTypes.NETWORK_ERROR && tries++ < 5) setTimeout(() => { if (this.hV === h) h.startLoad(); }, 800 * tries);
          else if (d.type === Hls.ErrorTypes.MEDIA_ERROR && tries++ < 5) h.recoverMediaError();
          else this.emit('error', new Error('live ' + d.details));
        });
        h.on(Hls.Events.LEVEL_SWITCHED, (_, d) => { const l = h.levels[d.level]; if (l && l.height && this.q !== l.height) { this.q = l.height; this.emit('quality', l.height); } });
        h.loadSource(u); h.attachMedia(v);
      } else v.src = u;
      v.muted = P.muted;
      this.applyVol(); this.applyRate();
    }
    killHls() { for (const k of ['hA', 'hV']) if (this[k]) { try { this[k].destroy(); } catch (_) { /* gone */ } this[k] = null; } }
    load(at) {
      this.killHls();
      if (this.src.live) { this.loadLive(); return; }
      if (this.dashOK()) { this.loadDash(at); return; }
      this.killDash();
      // Shaka lets go of the <video> asynchronously and clears its source when done: set ours only after that
      if (this.dashDying) { const d = this.dashDying; d.then(() => { if (this.dashDying === d) this.dashDying = null; if (!this.dead) { this.load(at); if (this.want) this.play(); } }); return; }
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
        clearTimeout(this.bootT);
        this.bootT = setTimeout(() => {
          if (!this.dead && this.split && this.want && this.a && this.a.readyState < 2 && this.src.muxed && !this.muxFallback) {
            this.fail('timeout');
          }
        }, 7000);
      } else {
        if (this.a) { this.a.pause(); this.a.removeAttribute('src'); this.a = null; }
        this.v.src = this.src.muxed; this.q = null;
      }
      this.applyVol(); this.applyRate();
    }
    /* ---------- adaptive streaming (DASH through Shaka, in this one <video>) ----------
       The way YouTube's own players work: one element plays picture and sound from one clock (no catching up), the
       player measures the connection and moves quality up or down as it goes, and keeps 40 s fetched ahead in
       pieces. Used when Shaka is on the page (watch.html) and YouTube described its formats' indexes; anything it
       can't play falls back to the two-file path above (fail). */
    dashOK() { const d = this.src.dash; return !!(window.shaka && !this.noDash && !this.useHls && d && d.video && d.video.length && d.audio && d.audio.length && GTEngine.dashSupported()); }
    mpd() {
      const d = this.src.dash, D = this.D || this.src.duration || 0, x = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
      // one sound track: the one picked, else the original (dubbed videos carry dozens)
      const lang = this.alang || (this.curA() || {}).lang, mine = d.audio.filter(a => (a.lang || 'und') === (lang || 'und'));
      const audios = mine.length ? mine : d.audio.filter(a => !a.track) .length ? d.audio.filter(a => !a.track) : d.audio;
      // H.264 is decoded in hardware on every phone: use it wherever YouTube has it, other codecs only above its top height
      const avc = d.video.filter(r => /^avc1/.test(r.codecs)), top = Math.max(0, ...avc.map(r => r.h));
      const videos = avc.length ? avc.concat(d.video.filter(r => !/^avc1/.test(r.codecs) && r.h > top)) : d.video;
      const sets = [];
      const group = (list, kind) => { const by = {}; for (const r of list) { const k = r.mime + '|' + (kind === 'audio' ? (r.track || r.lang || 'und') : ''); (by[k] = by[k] || []).push(r); } return Object.values(by); };
      const rep = r => `<Representation id="${x(r.id)}" codecs="${x(r.codecs)}" bandwidth="${r.bw | 0}"${r.h ? ` width="${r.w | 0}" height="${r.h | 0}"${r.fps ? ` frameRate="${r.fps | 0}"` : ''}` : ''}${r.sr ? ` audioSamplingRate="${r.sr | 0}"` : ''}><BaseURL>${x(viaServer(r.url))}</BaseURL><SegmentBase indexRange="${r.index}"><Initialization range="${r.init}"/></SegmentBase></Representation>`;
      if (!P.audioOnly) for (const g of group(videos, 'video')) sets.push(`<AdaptationSet contentType="video" mimeType="${x(g[0].mime)}" subsegmentAlignment="true">${g.map(rep).join('')}</AdaptationSet>`);
      for (const g of group(audios, 'audio')) sets.push(`<AdaptationSet contentType="audio" mimeType="${x(g[0].mime)}" lang="${x(g[0].lang || 'und')}" subsegmentAlignment="true">${g.map(rep).join('')}</AdaptationSet>`);
      return `<?xml version="1.0" encoding="UTF-8"?><MPD xmlns="urn:mpeg:dash:schema:mpd:2011" type="static" profiles="urn:mpeg:dash:profile:isoff-on-demand:2011" minBufferTime="PT1.5S" mediaPresentationDuration="PT${D || 1}S"><Period>${sets.join('')}</Period></MPD>`;
    }
    // Auto: up to 1080p on a phone (1440p on a tablet), and only as high as the measured speed carries
    autoCap() { return Math.min(this.decCap || 1e9, Math.min(innerWidth, innerHeight) < 600 ? 1080 : 1440); }
    // Auto, one quality lower from here on: this phone's decoder can't carry the one that plays
    lighter() {
      if (!this.sp || !this.useDash || P.quality !== 'auto') return false;
      const ts = (this.sp.getVariantTracks() || []).filter(v => v.height), cur = ts.find(v => v.active); if (!cur) return false;
      const low = ts.filter(v => v.height < cur.height && v.height >= 480).sort((a, b) => b.height - a.height || b.bandwidth - a.bandwidth)[0]; if (!low) return false;
      this.decCap = low.height;
      this.sp.configure({ abr: { enabled: false } }); this.sp.selectVariantTrack(low, true, 3); this.sp.configure(this.dashCfg()); this.dashQ();
      return true;
    }
    dashCfg() {
      const auto = P.quality === 'auto' || P.quality === 'audio';
      let est = 0; try { est = +localStorage.getItem('gt.bw') || 0; } catch (e) { }
      return {
        // Auto measures only the real downloads: Shaka's default also reads navigator.connection, which in the phone's
        // WebView reports a rough, often low guess and fires "change" often, and Shaka then threw its measurement away
        // and switched at once (quality jumping about, mostly down). Slower averages and 12 s between switches stop a
        // brief dip from dropping the picture.
        abr: { enabled: auto, useNetworkInformation: false, defaultBandwidthEstimate: est || 1.5e6, switchInterval: 12, bandwidthUpgradeTarget: .85, bandwidthDowngradeTarget: .95, restrictions: { maxHeight: auto ? this.autoCap() : Infinity },
          advanced: { minTotalBytes: 128e3, minBytes: 16e3, fastHalfLife: 4, slowHalfLife: 12, droppedFramesThreshold: .15, droppedFramesInterval: 2, droppedFramesBanDuration: 30 } },
        streaming: { bufferingGoal: 40, rebufferingGoal: 1.2, bufferBehind: 20, stallSkip: .1, retryParameters: { maxAttempts: 5, baseDelay: 400, backoffFactor: 2, timeout: 20000 } },
      };
    }
    dashQ() { if (!this.sp) return; const t = (this.sp.getVariantTracks() || []).find(v => v.active); if (t && t.height) { if (this.q !== t.height) { this.q = t.height; this.emit('quality', t.height); } } }
    pickQ() {
      if (!this.sp || P.quality === 'auto' || P.quality === 'audio') return;
      const want = parseInt(P.quality), ts = (this.sp.getVariantTracks() || []).filter(v => v.height);
      const best = ts.filter(v => v.height <= want).sort((a, b) => b.height - a.height || b.bandwidth - a.bandwidth)[0] || ts.sort((a, b) => a.height - b.height)[0];
      // the picture already fetched for the next 3 s plays on while the new quality loads: clearing it all froze the
      // picture with the sound going on (on a phone, for many seconds)
      if (best) this.sp.selectVariantTrack(best, true, 3);
    }
    async loadDash(at) {
      const sig = [this.alang || '', P.audioOnly ? 1 : 0].join('|');
      // same video, same sound track, picture on or off unchanged: a quality change needs no reload
      if (this.sp && this.useDash && this.dashSig === sig) { this.sp.configure(this.dashCfg()); this.pickQ(); this.dashQ(); if (at != null && Math.abs(this.v.currentTime - at) > 1) this.seek(at); return; }
      this.useDash = true; this.split = false; this.dashSig = sig;
      if (this.a) { this.a.pause(); this.a.removeAttribute('src'); this.a = null; }
      const v = this.v; v.muted = !!P.muted; this.at = null; this.q = null; this.from = at || 0;
      const gen = this.dashGen = (this.dashGen || 0) + 1;
      try {
        if (!this.sp) {
          const sp = this.sp = new shaka.Player();
          await sp.attach(v);
          sp.addEventListener('error', e => { if (this.sp === sp && !this.dead) { const er = e.detail || {}; if (er.severity === 2 || er.severity === undefined) this.fail('dash ' + (er.code || '')); } });
          sp.addEventListener('adaptation', () => this.dashQ());
          try { sp.getNetworkingEngine().addEventListener('retry', e => { const er = e.error || {}, d = er.data || []; PLOG(`${this.w && this.w.id} retry: code ${er.code || '?'}${d[1] ? ' http ' + d[1] : ''} at ${Math.round(this.t || 0)}s`); }); } catch (e) { }
          sp.addEventListener('variantchanged', () => this.dashQ());
          sp.addEventListener('buffering', e => { if (this.sp === sp) this.emit('wait', !!e.buffering && this.want); });
          // remember the speed this phone gets, so the next video starts at the right quality straight away
          this.timers.push(setInterval(() => { try { const bw = sp.getStats().estimatedBandwidth; if (bw > 0 && isFinite(bw)) localStorage.setItem('gt.bw', String(Math.round(bw))); } catch (e) { } }, 15000));
        }
        this.sp.configure(this.dashCfg());
        if (this.blobUrl) URL.revokeObjectURL(this.blobUrl);
        this.blobUrl = URL.createObjectURL(new Blob([this.mpd()], { type: 'application/dash+xml' }));
        await this.sp.load(this.blobUrl, at || 0, 'application/dash+xml');
        if (gen !== this.dashGen || this.dead) return;
        this.from = 0; this.pickQ(); this.dashQ(); this.applyVol(); this.applyRate();
        if (this.want) this.play();
      } catch (e) {
        if (gen !== this.dashGen || this.dead) return;
        if (e && e.code === 7000) return;   // LOAD_INTERRUPTED: a newer load took over
        this.fail('dash ' + (e && e.code || e));
      }
    }
    killDash() {
      this.useDash = false; this.dashSig = null;
      if (this.sp) { const sp = this.sp; this.sp = null; this.dashDying = sp.destroy().catch(() => {}); }
      if (this.blobUrl) { URL.revokeObjectURL(this.blobUrl); this.blobUrl = null; }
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
        if (!this.direct && !this.viaProxy) { this.direct = true; const t = this.t || this.at; this.load(t); if (this.want) this.play(); if (!window.GT_PHONE) this.emit('toast', 'Sound effects are off for this video'); }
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
      if (!(m.getAttribute('src') || this.useDash) || m.readyState === 0 && this.at !== null) return;   // ready() will start it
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
    /* ---------- picture and sound, held together ----------
       Every frame that is shown says which moment of the video it belongs to. A decoder that fell behind (a heavy stretch,
       coming back to the app) goes on showing old frames while the sound runs ahead, and never makes it up by itself.
       Off by .15 s or more for a second and a half: the same moment is loaded again, which empties the decoder, and the
       two start together. Again within two minutes on Auto: one quality lower too. Never more than five times in two
       minutes, and three times without any good coming of it is the end of it. */
    watchPic() {
      const v = this.v; if (!v.requestVideoFrameCallback) return;
      let bad = 0, good = 0, fixes = [], vain = 0;
      const on = (now, m) => {
        if (this.dead) return;
        v.requestVideoFrameCallback(on);
        const t = Date.now(), off = v.currentTime - m.mediaTime;
        if (!this.want || v.paused || v.seeking || this.stalled || P.audioOnly || this.src.live) { bad = 0; return; }
        if (Math.abs(off) < .15 * Math.max(1, v.playbackRate)) { if (!good) good = t; if (t - good > 300) bad = vain = 0; return; }
        good = 0;
        if (!bad) { bad = t; return; }
        fixes = fixes.filter(x => t - x < 120e3);
        if (t - bad < 1500 || vain > 2 || fixes.length > 4 || fixes.length && t - fixes[fixes.length - 1] < 8000) return;
        bad = 0; vain++; fixes.push(t);
        const less = fixes.length > 1 && this.lighter();
        PLOG(`${this.w && this.w.id} picture ${off.toFixed(2)}s off the sound at ${Math.round(this.t || 0)}s, lined up${less ? ', ' + this.decCap + 'p from here' : ''}`);
        if (this.split && this.a) { v.currentTime = this.a.currentTime + this.lead * this.rateNow; this.aimed = true; this.lastHard = t; }
        else v.currentTime = v.currentTime;   // eslint-disable-line no-self-assign
      };
      v.requestVideoFrameCallback(on);
    }
    // two files: the sound stands still at its place, the picture is taken there, and both go on together (unstall)
    meet() {
      const a = this.a, v = this.v;
      this.chase = 0; this.offAt = 0; this.lastHard = this.stalled = Date.now();
      PLOG(`${this.w && this.w.id} picture ${(v.currentTime - a.currentTime).toFixed(1)}s off at ${Math.round(a.currentTime)}s, the sound waits for it`);
      a.pause(); v.playbackRate = this.rateNow; v.currentTime = a.currentTime; this.emit('wait', true);
    }
    syncVideo(force) {
      if (!this.split || this.dead || P.audioOnly || !this.v.getAttribute('src') || document.hidden && document.pictureInPictureElement !== this.v) return;
      const a = this.a, v = this.v;
      if (v.readyState < 1) return;
      if (!this.want || a.paused) { if (!v.paused && !this.stalled) { this.ownV = Date.now(); v.pause(); } if (Math.abs(v.currentTime - a.currentTime) > .15 && !this.stalled) v.currentTime = a.currentTime; return; }
      if (v.readyState < 3 && !force) { if (v.paused && !v.ended) { this.ownV = Date.now(); v.play().catch(() => {}); } return; }
      const d = v.currentTime - a.currentTime, r = this.rateNow;
      const now = Date.now();
      if (Math.abs(d) < .2) { this.offAt = 0; this.chase = 0; } else if (!this.offAt) this.offAt = now;
      // far off, or still off after 5 s of running a little faster or slower: jump to the sound
      const hard = force || ((Math.abs(d) > 1.5 || this.offAt && now - this.offAt > 5000) && now - (this.lastHard || 0) > 4000);
      if (window.requestAnimationFrame) requestAnimationFrame(() => { this.drawn = Date.now(); });   // only a page on the screen draws
      // two jumps didn't do it: the picture needs longer to load than the sound gives it, so it would run after it for good
      if (hard && !force) { this.offAt = now; this.chase = (this.chase || 0) + 1; if (this.chase > 2 && now - (this.drawn || 0) < 1500) { this.meet(); return; } }
      if (hard) { if (Math.abs(d) > .08) { const run = this.want && !a.paused; v.currentTime = a.currentTime + (run ? this.lead * r : 0); this.aimed = run; this.lastHard = now; } v.playbackRate = r; }
      else if (Math.abs(d) > .03) v.playbackRate = r * (1 - Math.max(-.25, Math.min(.25, d * .8)));
      else v.playbackRate = r;
      if (v.paused && !v.ended) { this.ownV = Date.now(); v.play().catch(() => {}); }
    }
    tick() { this.emit('time'); }
    applyRate() { const r = this.rateNow; if (this.a) this.a.playbackRate = r; this.v.playbackRate = r; }
    setRate(r) { this.rate = r; this.applyRate(); }
    // volume levelling: YouTube's loudness figure for the video (dB above its reference) as a plain volume change, as
    // Music does for songs: loud videos turned down, quiet ones up a little (never past the viewer's own volume of 100%).
    // No Web Audio, so it works on the phone too and can never silence a video
    loudDb() {
      const s = this.src || {}; let ld = s.loudness;
      if (ld == null) { const a = this.curA && this.curA(), d = s.dash && s.dash.audio; ld = a && a.ld != null ? a.ld : d && d.length ? (d.find(x => x.ld != null) || {}).ld : null; }
      return ld != null && isFinite(ld) ? +ld : null;
    }
    loudGain() { const ld = P.loud ? this.loudDb() : null; return ld == null ? 1 : Math.pow(10, Math.max(-12, Math.min(6, -ld)) / 20); }
    applyVol() {
      const el = this.a || this.v, vol = (P.vol ?? 1) * this.loudGain();
      el.volume = Math.max(0, Math.min(1, vol)); el.muted = !!P.muted;
      if (this.a) this.v.muted = true;
    }
    setAudioOnly(on) {
      if (this.useDash) { const t = this.t, w = this.want; this.loadDash(t); if (w) this.play(); return true; }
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
      this.killDash();
      for (const m of [this.v, this.a]) if (m) { try { m.pause(); m.removeAttribute('src'); m.load(); } catch (_) { /* gone */ } }
      if (this.ctx) this.ctx.close().catch(() => {});
      this.v.remove(); this.a = null; this.ev = {};
    }
  }
  let dashSup = null;
  const dashSupported = () => { if (dashSup === null) { try { shaka.polyfill.installAll(); dashSup = shaka.Player.isBrowserSupported(); } catch (e) { dashSup = false; } } return dashSup; };
  return { Engine, P, dashSupported };
})();
