/* genretube Music: the sound engine. The song's <audio> runs through Web Audio on this phone:
   volume levelling (YouTube's own loudness figure for each song), a 10-band equaliser, reverb, pitch, fades,
   crossfades between songs, and a meter the players use to pulse on the beat. Nothing leaves the phone.
   The graph is made only once a setting that needs it is on (FX.enabled, set by music.js), and never torn down;
   until then the song plays as a plain <audio> and music.js levels it with the player's volume. */
'use strict';
(function () {
  const BANDS = [32, 64, 125, 250, 500, 1000, 2000, 4000, 8000, 16000];
  let ctx = null, main = null, eqIn = null, fade = null, lvl = null, out = null, an = null, wet = null, dry = null, conv = null, pitchN = null;
  let filters = [], fbuf = null, tbuf = null, energyAvg = 0, beat = 0, quietFor = 0, lastQ = 0;
  const el = () => document.getElementById('au');

  function impulse(sec, decay) {
    const n = Math.round(ctx.sampleRate * sec), b = ctx.createBuffer(2, n, ctx.sampleRate);
    for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, decay); }
    return b;
  }
  // a pitch shifter: two delay lines read at a changing speed, crossfaded (good for a few semitones either way)
  const PITCH = `class P extends AudioWorkletProcessor{static get parameterDescriptors(){return[{name:'r',defaultValue:1}]}
  constructor(){super();this.n=4096;this.b=[new Float32Array(this.n),new Float32Array(this.n)];this.w=0;this.p=0}
  process(i,o,pr){const r=pr.r[0],inp=i[0],out=o[0];if(!inp||!inp.length)return true;const n=this.n,W=2048;
  for(let k=0;k<inp[0].length;k++){for(let c=0;c<out.length;c++){const s=(inp[c]||inp[0])[k];this.b[c][this.w]=s}
  if(r===1){for(let c=0;c<out.length;c++)out[c][k]=(inp[c]||inp[0])[k]}else{
  this.p=(this.p+1-r+W)%W;const d1=this.p,d2=(this.p+W/2)%W,g1=Math.sin(Math.PI*d1/W),g2=Math.sin(Math.PI*d2/W);
  for(let c=0;c<out.length;c++){const B=this.b[c],a=(this.w-d1+n)%n,b2=(this.w-d2+n)%n,ia=a|0,ib=b2|0,fa=a-ia,fb=b2-ib;
  const s1=B[ia]*(1-fa)+B[(ia+1)%n]*fa,s2=B[ib]*(1-fb)+B[(ib+1)%n]*fb;out[c][k]=s1*g1+s2*g2}}
  this.w=(this.w+1)%n}return true}}registerProcessor('gtp',P)`;

  // Once the song's <audio> is joined to Web Audio its sound comes out ONLY through the graph (a stalled or broken graph
  // is a silent song whose clock keeps going), and the graph is rendered live, which a phone in the background or with
  // the screen off can starve (choppy sound). So it is made only when a setting that needs it is on (FX.enabled), and
  // the <audio> asks for its files in CORS mode from the start: joining it mid-song to a file fetched without CORS
  // would give silence (every file the app serves carries the CORS header).
  { const a0 = el(); if (a0 && !a0.crossOrigin) a0.crossOrigin = 'anonymous'; }
  let raw = false, lastF = null, convOn = false, convOffT = 0;
  const wake = () => { if (ctx && ctx.state !== 'running' && ctx.state !== 'closed') ctx.resume().catch(() => { }); };
  function build() {
    if (ctx || !window.AudioContext) return !!ctx && !raw;
    const a = el(); if (!a) return false;
    try {
      ctx = new AudioContext({ latencyHint: 'playback' });
      if (!a.crossOrigin) a.crossOrigin = 'anonymous';
      main = ctx.createMediaElementSource(a);
      try {
        lvl = ctx.createGain();            // levelling, this song
        eqIn = ctx.createGain();           // the crossfade's outgoing song joins here too
        filters = BANDS.map((f, i) => { const b = ctx.createBiquadFilter(); b.type = i === 0 ? 'lowshelf' : i === BANDS.length - 1 ? 'highshelf' : 'peaking'; b.frequency.value = f; b.Q.value = 1.1; b.gain.value = 0; return b; });
        dry = ctx.createGain(); wet = ctx.createGain(); wet.gain.value = 0;
        fade = ctx.createGain();           // fade on pause, sleep timer
        out = ctx.createDynamicsCompressor(); out.threshold.value = -1.5; out.knee.value = 0; out.ratio.value = 20; out.attack.value = .003; out.release.value = .25;   // a limiter, so boosts never clip
        an = ctx.createAnalyser(); an.fftSize = 1024; an.smoothingTimeConstant = .6;
        fbuf = new Uint8Array(an.frequencyBinCount); tbuf = new Uint8Array(an.fftSize);
        main.connect(lvl); lvl.connect(eqIn);
        let n = eqIn; for (const f of filters) { n.connect(f); n = f; }
        lastF = n;
        // the reverb (a 2.6 s convolver, the heaviest thing here) joins only while Reverb is on: see apply()
        n.connect(dry); wet.connect(fade);
        dry.connect(fade); fade.connect(out); out.connect(an); an.connect(ctx.destination);
      } catch (e) {
        // the element is already joined: never leave it silent, send it straight out
        raw = true; try { main.disconnect(); } catch (x) { /* none */ } main.connect(ctx.destination);
      }
      // keep the graph running whenever the song plays: on play, when the page comes back, and if Android stops it
      a.addEventListener('play', wake); a.addEventListener('playing', wake);
      document.addEventListener('visibilitychange', wake);
      ctx.addEventListener('statechange', () => { if (!a.paused) wake(); });
      wake();
      if (raw) return false;
      if (ctx.audioWorklet) {
        const u = URL.createObjectURL(new Blob([PITCH], { type: 'application/javascript' }));
        ctx.audioWorklet.addModule(u).then(() => { FX.ready2 = true; if (FX._semi) FX.pitch(FX._semi); }).catch(() => { });
      }
      apply();
      return true;
    } catch (e) { if (ctx && !main) { ctx.close().catch(() => { }); ctx = null; } return false; }
  }
  // the first tap builds it if a setting needs it (sound can't start before one anyway); later, turning such a setting on builds it
  const first = () => { if (FX.enabled()) { build(); removeEventListener('pointerdown', first, true); } };
  addEventListener('pointerdown', first, true);

  function apply() {
    const S = FX.S; if (!FX.on) return;
    const g = S.eqOn ? S.eq : BANDS.map(() => 0), hp = S.eqOn && S.hp;
    // the reverb's convolver works on every sample even at zero volume: join it only while Reverb is on, and let
    // go of it a few seconds after (once its tail has faded)
    clearTimeout(convOffT);
    if (S.verb && !convOn) {
      try { if (!conv) { conv = ctx.createConvolver(); conv.buffer = impulse(2.6, 2.4); conv.connect(wet); } lastF.connect(conv); convOn = true; } catch (e) { /* no reverb */ }
    } else if (!S.verb && convOn) convOffT = setTimeout(() => { if (!FX.S.verb && convOn) { try { lastF.disconnect(conv); } catch (e) { /* gone */ } convOn = false; } }, 3500);
    // a headphone profile from AutoEQ is ten peaking filters at Q 1.41 with a preamp, exactly as published
    filters.forEach((f, i) => { f.type = hp || (i > 0 && i < BANDS.length - 1) ? 'peaking' : i === 0 ? 'lowshelf' : 'highshelf'; f.Q.value = hp ? 1.41 : 1.1; f.gain.setTargetAtTime(+g[i] || 0, ctx.currentTime, .05); });
    eqIn.gain.setTargetAtTime(hp ? Math.pow(10, (+S.pre || 0) / 20) : 1, ctx.currentTime, .05);
    wet.gain.setTargetAtTime(S.verb ? .32 : 0, ctx.currentTime, .1);
    dry.gain.setTargetAtTime(S.verb ? .85 : 1, ctx.currentTime, .1);
  }

  const FX = {
    BANDS,
    S: { eqOn: false, eq: BANDS.map(() => 0), verb: false, level: true },
    enabled: () => true,
    get on() { return !!ctx && !raw; },
    build, apply,
    // for Automix (music-mix.js): the graph's own parts, so it can play the two ends of a handover into the same chain
    _g: () => ctx && !raw ? { ctx, main, lvl, eqIn, fade } : null,
    // the levelling gain for a loudness figure (as level() sets it)
    levelGain: ld => Math.pow(10, (FX.S.level && ld != null && isFinite(ld) ? Math.max(-12, Math.min(6, -ld)) : 0) / 20),
    // while Automix plays a handover itself, the player's own level waits (the new song plays silently underneath)
    _hold: false, _held: null,
    // YouTube's loudness figure for the song (dB above its reference): turn loud songs down, quiet ones up a little
    level(ld) {
      if (!FX.on) return;
      if (FX._hold) { FX._held = FX.levelGain(ld); return; }
      lvl.gain.setTargetAtTime(FX.levelGain(ld), ctx.currentTime, .2);
    },
    // fade the whole output to v over sec seconds; resolves when done
    fadeTo(v, sec) {
      if (!FX.on) return Promise.resolve();
      const t = ctx.currentTime; fade.gain.cancelScheduledValues(t); fade.gain.setValueAtTime(fade.gain.value, t);
      fade.gain.linearRampToValueAtTime(v, t + sec);
      return new Promise(r => setTimeout(r, sec * 1000 + 20));
    },
    snap(v) { if (FX.on) { fade.gain.cancelScheduledValues(ctx.currentTime); fade.gain.setValueAtTime(v, ctx.currentTime); } },
    // crossfade: the song now playing carries on in a second player, fading out, while the next one fades in
    ghost(sec) {
      const a = el(); if (!FX.on || !a || !a.src || a.paused) return false;
      const g = new Audio(); g.crossOrigin = 'anonymous'; g.preload = 'auto'; g.src = a.src;
      const s = ctx.createMediaElementSource(g), gg = ctx.createGain(); gg.gain.value = lvl.gain.value;
      s.connect(gg); gg.connect(eqIn);
      const t0 = a.currentTime, at = performance.now();
      g.addEventListener('loadedmetadata', () => { try { g.currentTime = t0 + (performance.now() - at) / 1000; } catch (e) { /* fine */ } }, { once: true });
      g.play().then(() => {
        const t = ctx.currentTime; gg.gain.setValueAtTime(gg.gain.value, t); gg.gain.linearRampToValueAtTime(0, t + sec);
        setTimeout(() => { g.pause(); g.removeAttribute('src'); g.load(); try { s.disconnect(); gg.disconnect(); } catch (e) { /* gone */ } }, sec * 1000 + 300);
      }).catch(() => { try { s.disconnect(); } catch (e) { /* gone */ } });
      // the incoming song rises from silence
      const t = ctx.currentTime; lvl.gain.cancelScheduledValues(t); const keep = lvl.gain.value; lvl.gain.setValueAtTime(0, t);
      FX._rise = { to: keep, sec };
      return true;
    },
    rise() {   // called when the next song starts playing
      const r = FX._rise; if (!FX.on || !r || FX._hold) return; FX._rise = null;
      const t = ctx.currentTime; lvl.gain.cancelScheduledValues(t); lvl.gain.setValueAtTime(0, t); lvl.gain.linearRampToValueAtTime(r.to, t + Math.max(1.5, r.sec * .6));
    },
    pitch(semi) {
      FX._semi = semi;
      if (!FX.on || !FX.ready2) return;
      if (!pitchN && semi) {
        pitchN = new AudioWorkletNode(ctx, 'gtp', { outputChannelCount: [2] });
        try { out.disconnect(an); } catch (e) { /* first */ }
        out.connect(pitchN); pitchN.connect(an);
      }
      if (pitchN) pitchN.parameters.get('r').setValueAtTime(Math.pow(2, semi / 12), ctx.currentTime);
    },
    // 0..1, how hard the low end is hitting right now compared to the last second or so
    pulse() {
      if (!FX.on) return 0;
      an.getByteFrequencyData(fbuf);
      const hz = ctx.sampleRate / an.fftSize; let e = 0, n = 0;
      for (let i = Math.max(1, Math.floor(40 / hz)); i <= Math.ceil(160 / hz); i++) { e += fbuf[i]; n++; }
      e = n ? e / n / 255 : 0;
      energyAvg = energyAvg * .94 + e * .06;
      const hit = Math.max(0, e - energyAvg * 1.08) * 4;
      beat = Math.max(hit, beat * .86);
      return Math.min(1, beat);
    },
    // for Studio's Energy arc: the low end, the top end and the overall level right now, 0..1 (only reads; changes nothing)
    meter() {
      if (!FX.on) return null;
      const f = new Uint8Array(an.frequencyBinCount), w = new Uint8Array(an.fftSize);
      an.getByteFrequencyData(f); an.getByteTimeDomainData(w);
      const hz = ctx.sampleRate / an.fftSize, band = (a, b) => { let e = 0, n = 0; for (let i = Math.max(1, Math.floor(a / hz)); i <= Math.min(f.length - 1, Math.ceil(b / hz)); i++) { e += f[i]; n++; } return n ? e / n / 255 : 0; };
      let s = 0; for (let i = 0; i < w.length; i++) { const v = (w[i] - 128) / 128; s += v * v; }
      return { low: band(40, 160), high: band(4000, 12000), rms: Math.sqrt(s / w.length) };
    },
    // a whole second near silence (for skipping the quiet tail of a song)
    quiet() {
      if (!FX.on) return false;
      an.getByteTimeDomainData(tbuf);
      let m = 0; for (let i = 0; i < tbuf.length; i += 4) m = Math.max(m, Math.abs(tbuf[i] - 128));
      const now = performance.now(), dt = lastQ ? Math.min(500, now - lastQ) : 0; lastQ = now;
      quietFor = m < 2 ? quietFor + dt : 0;
      return quietFor > 1200;
    },
    // the 10 bands as the equaliser screen draws them
    curve(gains) {
      if (!FX.on) return null;
      const N = 64, fr = new Float32Array(N), mag = new Float32Array(N), ph = new Float32Array(N), tot = new Float32Array(N);
      for (let i = 0; i < N; i++) fr[i] = 20 * Math.pow(1000, i / (N - 1));
      filters.forEach((f, k) => { const g = f.gain.value; f.gain.value = +gains[k] || 0; f.getFrequencyResponse(fr, mag, ph); f.gain.value = g; for (let i = 0; i < N; i++) tot[i] += 20 * Math.log10(mag[i]); });
      return [...tot];
    }
  };
  window.GTFX = FX;
})();
