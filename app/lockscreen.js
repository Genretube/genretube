/* genretube lock-screen player: the page LockPlayerActivity shows over the keyguard while a song plays.
   The looks are the ones on the lock-screen design board (design-lab/lock), drawn here with the song that is playing:
   its words and timing come from what the Music page already sends for the widgets, its picture and play state from
   the playing-now notification. All of it arrives through window.GTLock (LockPlayerActivity.Bridge); nothing here
   goes to the network.
   Touch: play, skip, swipe the song sideways, tap a line of words, double-tap the cover to like, hold the clock to
   change the look. Swipe up to unlock is the activity's own. */
(() => {
  'use strict';
  const N = window.GTLock || null;
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const two = n => String(n).padStart(2, '0');
  const call = (f, ...a) => { try { return N && typeof N[f] === 'function' ? N[f](...a) : null; } catch (e) { return null; } };
  const root = document.documentElement;

  // ---------- the song now, as the app last told it ----------
  const S = {
    key: '', t: '', a: '', img: '', av: '', cut: null, cv: '', lyv: '', ly: [], d: 0, on: false, base: 0, at: 0, rate: 1,
    lk: false, h24: false, look: 'poster', mine: null, opts: {}, pick: false, dir: 0, dirAt: 0, flip: null, ready: false
  };
  const now = () => {
    if (!S.on) return S.base;
    const t = S.base + (performance.now() - S.at) / 1000 * S.rate;
    return S.d ? Math.min(S.d, t) : t;
  };
  let INS = { t: 36, b: 20 };

  // ---------- icons (the app's own lock-screen shapes) ----------
  const P = {
    play: 'M7 4.9v14.2c0 .8.9 1.3 1.6.9l11-7.1a1 1 0 0 0 0-1.8l-11-7.1C7.9 3.6 7 4.1 7 4.9z',
    pause: 'M6.5 4.5h3.6a.9.9 0 0 1 .9.9v13.2a.9.9 0 0 1-.9.9H6.5a.9.9 0 0 1-.9-.9V5.4a.9.9 0 0 1 .9-.9zM13.9 4.5h3.6a.9.9 0 0 1 .9.9v13.2a.9.9 0 0 1-.9.9h-3.6a.9.9 0 0 1-.9-.9V5.4a.9.9 0 0 1 .9-.9z',
    next: 'M2.8 6.4v11.2c0 .7.8 1.1 1.4.7l7.6-5.6v4.9c0 .7.8 1.1 1.4.7l8-5.6a.9.9 0 0 0 0-1.4l-8-5.6c-.6-.4-1.4 0-1.4.7v4.9L4.2 5.7c-.6-.4-1.4 0-1.4.7z',
    prev: 'M21.2 6.4v11.2c0 .7-.8 1.1-1.4.7l-7.6-5.6v4.9c0 .7-.8 1.1-1.4.7l-8-5.6a.9.9 0 0 1 0-1.4l8-5.6c.6-.4 1.4 0 1.4.7v4.9l7.6-5.6c.6-.4 1.4 0 1.4.7z',
    heart: 'M12 20.5s-7.5-4.6-9.3-9.4C1.4 7.6 3.8 4 7.3 4c2 0 3.6 1.1 4.7 2.7C13.1 5.1 14.7 4 16.7 4c3.5 0 5.9 3.6 4.6 7.1-1.8 4.8-9.3 9.4-9.3 9.4z'
  };
  const ic = k => `<svg viewBox="0 0 24 24"><path d="${P[k]}"/></svg>`;
  const PP = (cls = '') => `<button class="btn pp ${cls}" data-pp aria-label="Play or pause">${ic('pause')}</button>`;
  const SK = (k, cls = '') => `<button class="btn sk ${cls}" data-${k === 'prev' ? 'pv' : 'nx'} aria-label="${k === 'prev' ? 'Previous' : 'Next'}">${ic(k)}</button>`;
  const SONG = () => `<img class="cv" data-art alt=""><div><div class="tt" data-tt></div><div class="ar" data-ar></div></div>`;
  const FOOT = `<div class="lkf"><div class="grab"></div><div class="unl">Swipe up to unlock</div></div>`;
  const FOOT0 = `<div class="lkf"><div class="grab"></div></div>`;
  const LY2 = (cls = '') => `<div class="ly ly2 ${cls}" data-ly data-mode="two"><p class="c"></p><p class="n"></p></div>`;
  const LY1 = (cls = '') => `<div class="ly ly1 ${cls}" data-ly data-mode="one"><p></p></div>`;
  const LYW = `<div class="ly lyw" data-ly data-mode="wall"><div class="wl"></div></div>`;
  const BLUR = `<img class="blur" data-art alt=""><div class="shade"></div>`;
  const AMB = `<div class="amb"><i></i><i></i><i></i><i></i></div><div class="shade"></div>`;

  // ---------- the looks ----------
  const LOOKS = {
    today: {
      name: 'Today', bg: BLUR,
      html: () => `<div class="col"><div class="clk" data-clock></div><div class="dt" data-date></div>
        <div class="mid">${LY2('nofill')}<img class="cv big" data-art alt=""></div>
        <div class="song">${SONG()}</div><div class="bar"><i data-bar></i></div>
        <div class="ctl">${SK('prev')}${PP()}${SK('next')}</div><div class="grab" style="align-self:center"></div><div class="unl" style="align-self:center">Swipe up to unlock</div></div>`
    },
    depth: {
      name: 'Depth', bg: BLUR,
      html: () => `<div class="dwall"><img class="cv" data-art alt=""></div><div class="dt" data-date></div><div class="clk" data-clock></div>
        <div class="dcut"><img data-cut alt=""></div>${LY1()}
        <div class="song"><div class="tt" data-tt></div><div class="ar" data-ar></div></div>
        <div class="prog"><div class="bar"><i data-bar></i></div><div class="tm"><span data-el></span><span data-rm></span></div></div>
        <div class="ctl">${SK('prev')}${PP()}${SK('next')}</div>${FOOT0}`
    },
    words: {
      name: 'Words first', bg: AMB,
      html: () => `<div class="top"><div class="clk" data-clock></div><div class="dt" data-date="short"></div></div>${LYW}
        <div class="row">${SONG()}${PP()}${SK('next')}</div><div class="prog"><div class="bar"><i data-bar></i></div></div>${FOOT0}`
    },
    side: {
      name: 'Clock on the side', bg: BLUR,
      html: () => `<div class="clk" data-clock></div><div class="dt" data-date="two"></div>${LY2()}<img class="cv big" data-art alt="">
        <div class="song">${SONG()}</div><div class="prog"><div class="bar"><i data-bar></i></div></div>
        <div class="ctl">${SK('prev')}${PP()}${SK('next')}</div>${FOOT0}`
    },
    poster: {
      name: 'Poster', bg: '',
      html: () => `<div class="art"><img class="cv" data-art alt=""></div><div class="clk" data-clock="stack"></div><div class="dt" data-date="two"></div>${LY2()}
        <div class="row"><div><div class="tt" data-tt></div><div class="ar" data-ar></div></div>${SK('prev')}${PP()}${SK('next')}</div>
        <div class="prog"><div class="bar"><i data-bar></i></div></div>${FOOT0}`
    },
    vinyl: {
      name: 'Record', bg: BLUR,
      html: () => `<div class="clk" data-clock></div><div class="dt" data-date></div>${LY2()}<img class="cv big" data-art alt="">
        <div class="song"><div class="tt" data-tt></div><div class="ar" data-ar></div>${SK('prev', 'pv')}${SK('next', 'nx')}</div>
        <div class="rec" data-rec><div class="disc"></div><div class="sheen"></div><div class="lab"><img class="cv" data-art alt=""></div></div>
        <svg class="arm" viewBox="0 0 70 170"><circle cx="52" cy="16" r="13" fill="#2a2a2d"/><circle cx="52" cy="16" r="5" fill="#8e8e93"/><path d="M52 16 L48 120 L30 150" stroke="#c7c7cc" stroke-width="4" fill="none" stroke-linecap="round" stroke-linejoin="round"/><rect x="18" y="146" width="20" height="13" rx="3" transform="rotate(-30 28 152)" fill="#e5e5ea"/></svg>
        <div class="ppm">${ic('play')}</div>${FOOT0}`
    },
    quiet: {
      name: 'Quiet', bg: '',
      html: () => `<div class="clk" data-clock></div><div class="dt" data-date></div>${LY1('nofill')}
        <div class="ctl">${SK('prev')}${PP()}${SK('next')}</div>
        <div class="song"><img class="cv" data-art alt=""><span data-ttar></span></div><div class="tap">Tap for the buttons</div>`
    },
    glass: {
      name: 'Glass', bg: `<img class="full" data-art alt=""><div class="shade"></div>`,
      html: () => `<div class="dt" data-date></div><div class="clk" data-clock></div>
        <div class="pane">${LY2()}<img class="cv big" data-art alt=""><div class="song">${SONG()}</div>
        <svg class="wave" data-wave viewBox="0 0 297 16" preserveAspectRatio="none"><path class="rest" stroke="rgba(255,255,255,.22)" stroke-width="3"/><path class="done" stroke="#fff" stroke-width="3"/><circle r="6" fill="#fff" cy="8"/></svg>
        <div class="ctl">${SK('prev')}${PP()}${SK('next')}</div></div>${FOOT0}`
    },
    mine: {
      name: 'Yours', bg: `<img class="blur" data-art alt=""><img class="full" data-art alt="">${AMB}`,
      html: () => `${['tl', 'tc', 'mid', 'bot', 'side'].map(k => `<div class="ghost" data-g="${k}"></div>`).join('')}
        <div class="clkbox"><div class="clk" data-clock="mine"></div><div class="dt" data-date></div></div>
        <div class="lyz">${LY2()}<img class="cv big" data-art alt=""></div>
        <div class="low"><div class="song">${SONG()}${PP('sm')}</div><div class="bar"><i data-bar></i></div>
        <div class="ctl">${SK('prev')}${PP()}${SK('next')}</div>${FOOT}</div>`
    }
  };
  const ORDER = ['today', 'depth', 'words', 'side', 'poster', 'vinyl', 'quiet', 'glass', 'mine'];
  const MINE0 = { pos: 'tl', sty: 'bold', size: 112, col: 'white', bg: 'blur', words: 'word', ctl: 'full' };
  const MINEV = { pos: ['tl', 'tc', 'mid', 'bot', 'side'], sty: ['bold', 'thin', 'outline', 'stack', 'serif'], col: ['white', 'cover'], bg: ['blur', 'amb', 'cover', 'black'], words: ['word', 'line', 'off'], ctl: ['full', 'small'] };
  // the ready-made looks made yours: words, buttons, the song's name, the date and the progress, each can go
  const BIG = ['today', 'side', 'vinyl', 'glass'];   // these show the cover where the words were
  const POPTS = look => [
    look !== 'words' && ['words', 'Words', [['on', 'On'], ['off', BIG.includes(look) ? 'Off, show the cover' : 'Off']]],
    look !== 'quiet' && ['ctl', 'Buttons', [['on', 'Show'], ['off', 'Hide, tap to show']]],
    ['song', 'Song name', [['on', 'Show'], ['off', 'Hide']]],
    ['date', 'Date', [['on', 'Show'], ['off', 'Hide']]],
    look !== 'quiet' && ['bar', 'Progress', [['on', 'Show'], ['off', 'Hide']]]
  ].filter(Boolean);
  function optsFrom(s) {
    let o = {}; try { o = JSON.parse(s || '{}') || {}; } catch (e) { o = {}; }
    const out = {};
    for (const k of ORDER) {
      if (k === 'mine' || !o[k] || typeof o[k] !== 'object') continue;
      const x = {}; for (const q of ['words', 'ctl', 'song', 'date', 'bar']) if (o[k][q] === 'off') x[q] = 'off';
      out[k] = x;
    }
    return out;
  }
  const optOf = (look, k) => look !== 'mine' && S.opts[look] && S.opts[look][k] === 'off' ? 'off' : 'on';
  function mineFrom(s) {
    let o = {}; try { o = JSON.parse(s || '{}') || {}; } catch (e) { o = {}; }
    const m = { ...MINE0 };
    for (const k in MINEV) if (MINEV[k].includes(o[k])) m[k] = o[k];
    if (Number.isFinite(+o.size)) m.size = Math.max(64, Math.min(150, Math.round(+o.size)));
    return m;
  }

  // ---------- the words: the lines the Music page sent, timed by line ----------
  const lineAt = (L, ms) => { let lo = 0, hi = L.length - 1, r = -1; while (lo <= hi) { const m = (lo + hi) >> 1; if (L[m][0] <= ms) { r = m; lo = m + 1; } else hi = m - 1; } return r; };
  const DOTS = '<span class="dots"><i></i><i></i><i></i></span>';
  const wordsOf = tx => tx ? tx.split(/\s+/).filter(Boolean).map(w => `<span class="w" data-w="${esc(w)}">${esc(w)}</span>`).join(' ') : DOTS;

  // ---------- colour from the cover ----------
  const ACC = {};
  function accent() {
    const k = S.av, src = S.img;
    if (!src) return Promise.resolve('#e8e8e8');
    if (ACC[k]) return Promise.resolve(ACC[k]);
    return new Promise(res => {
      const im = new Image(); im.onload = () => {
        try {
          const c = document.createElement('canvas'); c.width = c.height = 32; const x = c.getContext('2d'); x.drawImage(im, 0, 0, 32, 32);
          const d = x.getImageData(0, 0, 32, 32).data; let best = null, bs = 0;
          for (let i = 0; i < d.length; i += 4) {
            const r = d[i], g = d[i + 1], b = d[i + 2], mx = Math.max(r, g, b), mn = Math.min(r, g, b), s = mx ? (mx - mn) / mx : 0, v = mx / 255;
            const sc = s * s * v * (v > .35 ? 1 : .2); if (sc > bs) { bs = sc; best = [r, g, b]; }
          }
          ACC[k] = bs > .08 && best ? `rgb(${best.join(',')})` : '#e8e8e8';
        } catch (e) { ACC[k] = '#e8e8e8'; }
        res(ACC[k]);
      };
      im.onerror = () => res(ACC[k] = '#e8e8e8'); im.src = src;
    });
  }

  // ---------- the clock (the phone's 12 or 24 hours, its language for the date) ----------
  let CLK = {}, clkMin = -1;
  function clockNow() {
    const d = new Date(), mk = d.getHours() * 60 + d.getMinutes() + (S.h24 ? 10000 : 0);
    if (mk === clkMin) return; clkMin = mk;
    const H = d.getHours(), h = S.h24 ? H : (H % 12 || 12), m = two(d.getMinutes());
    const f = o => d.toLocaleDateString(undefined, o), day = d.getDate(), wd = f({ weekday: 'long' }), mon = f({ month: 'long' });
    CLK = { t: `${h}:${m}`, h: two(h), hh: String(h), m, long: `${wd} ${day} ${mon}`, wd, dm: `${day} ${mon}`, short: `${f({ weekday: 'short' })} ${day} ${f({ month: 'short' })}`, key: `${h}:${m}` };
  }
  clockNow();

  // ---------- the screen ----------
  const fmt = s => `${Math.floor(s / 60)}:${two(Math.floor(s % 60))}`;
  let MAIN = null;
  class Phone {
    constructor(host, look, o = {}) {
      this.host = host; this.look = look; this.o = o; this.still = !!o.still; this.amp = 0;
      this.build();
    }
    build() {
      const L = LOOKS[this.look] || LOOKS.today;
      this.mineLay = this.mineApply = null;
      this.host.innerHTML = `<div class="ls L-${this.look}${S.on ? '' : ' off'}${this.o.main ? ' main' : ''}${this.still ? ' still' : ''}"><div class="bgx">${L.bg}</div><div class="lk">${L.html()}</div></div>`;
      this.ls = $('.ls', this.host);
      this.lk = $('.lk', this.ls);
      this.fit();
      this.applyOpts();
      this.lyHost = $('[data-ly]', this.ls);
      this.mode = this.lyHost ? this.lyHost.dataset.mode : '';
      this.fill = this.lyHost ? !this.lyHost.classList.contains('nofill') : false;
      this.ck = ''; this.sec = -1;
      this.paintSong(0);
      this.paintArt(false);
      this.lyReset();
      this.paintPlay();
      if (this.look === 'mine') this.mine();
      if (!this.still) this.wire();
      this.paint(true);
    }
    // clear of the status bar and the gesture bar: the looks were drawn for a 36 dp status bar and 20 dp under the foot
    fit() {
      this.lk.style.top = Math.max(0, Math.round(INS.t - 36)) + 'px';
      this.lk.style.bottom = Math.max(0, Math.round(INS.b - 20)) + 'px';
    }
    applyOpts() {
      for (const k of ['words', 'ctl', 'song', 'date', 'bar']) this.ls.classList.toggle('o-no' + k, optOf(this.look, k) === 'off');
    }
    paintSong(dir) {
      $$('[data-tt]', this.ls).forEach(e => e.textContent = S.t);
      $$('[data-ar]', this.ls).forEach(e => e.textContent = S.a);
      $$('[data-ttar]', this.ls).forEach(e => e.textContent = S.a ? `${S.t} · ${S.a}` : S.t);
      if (dir) $$('.lk img[data-art], .lk img[data-cut], [data-tt], [data-ar], [data-ttar]', this.ls).forEach(e => { e.classList.remove('slide-l', 'slide-r'); void e.offsetWidth; e.classList.add(dir > 0 ? 'slide-l' : 'slide-r'); });
    }
    paintArt(fade) {
      const src = S.img, set = e => { if (src) e.src = src; else e.removeAttribute('src'); };
      $$('.lk img[data-art]', this.ls).forEach(set);
      if (fade) {
        // the new cover's colour fades in over the old
        const old = $('.bgx', this.ls), nu = old.cloneNode(true);
        nu.style.opacity = 0; old.after(nu);
        $$('img[data-art]', nu).forEach(set);
        nu.style.setProperty('--art', src ? `url(${src})` : 'none');
        requestAnimationFrame(() => requestAnimationFrame(() => { nu.style.opacity = 1; }));
        setTimeout(() => old.remove(), 950);
      } else {
        $$('.bgx img[data-art]', this.ls).forEach(set);
        $('.bgx', this.ls).style.setProperty('--art', src ? `url(${src})` : 'none');
      }
      this.depth();
      accent().then(a => this.ls.style.setProperty('--a', a));
    }
    // depth: the cover's subject (found on the phone) stands in front of the clock, its top crossing the numerals' feet
    depth() {
      if (this.look !== 'depth') return;
      const c = S.cut, ls = this.ls;
      let ok = false, sz = 420, dy = 0, dx = 0;
      if (c && c.ar > .02 && c.ar < .8) {
        // the approved board: the AM soundwave's top at 178, just over the feet of the numerals (76 to 193)
        dy = Math.round(Math.max(-80, Math.min(90, 175 - c.y * sz)));
        dx = Math.round(Math.max(-60, Math.min(60, (.5 - (c.x + c.w / 2)) * sz)));
        const top = dy + c.y * sz;
        ok = top >= 112 && top <= 192;
        if (!ok) { dx = 0; }
      }
      const im = $('img[data-cut]', ls);
      if (im) { if (ok) im.src = c.u; else im.removeAttribute('src'); }
      ls.classList.toggle('hascut', ok);
      ls.classList.toggle('ko', ok && c.b > .6);   // a bright subject: a clean black gap where it crosses the numerals
      ls.style.setProperty('--dy', dy + 'px'); ls.style.setProperty('--ds', sz + 'px'); ls.style.setProperty('--dx', dx + 'px');
    }
    paintPlay() {
      this.ls.classList.toggle('off', !S.on);
      $$('[data-pp]', this.ls).forEach(b => { b.innerHTML = ic(S.on ? 'pause' : 'play'); });
    }

    // ----- the words -----
    lyReset() {
      this.shown = -2; this.jump = true; this.fillEl = null;
      const L = S.ly, none = !L.length || optOf(this.look, 'words') === 'off';
      this.ls.classList.toggle('nol', none);
      if (this.look === 'mine' && this.mineLay && !this.still) this.mineLay();
      if (!this.lyHost) return;
      if (this.mode === 'wall') {
        const wl = $('.wl', this.lyHost);
        // before the first line: three dots where the words will start
        wl.innerHTML = L.length ? `<p class="gap intro">${DOTS}</p>` + L.map((l, k) => `<p data-k="${k}" class="${l[1] ? '' : 'gap'}">${wordsOf(l[1])}</p>`).join('') : '';
        wl.style.transition = 'none'; wl.style.transform = 'translateY(40px)'; void wl.offsetWidth; wl.style.transition = '';
      } else if (this.mode === 'two') {
        $('.c', this.lyHost).innerHTML = DOTS; $('.n', this.lyHost).innerHTML = '';
      } else { $('p', this.lyHost).innerHTML = L.length ? DOTS : ''; }
    }
    lyPaint(t) {
      const L = S.ly; if (!this.lyHost || !L.length) return;
      const ms = t * 1000, k = lineAt(L, ms), tx = j => j >= 0 && j < L.length ? L[j][1] : '';
      if (k !== this.shown) {
        const was = this.shown, jump = this.jump || was === -2 || this.still; this.jump = false; this.shown = k;
        if (this.mode === 'two') {
          const c = $('.c', this.lyHost), n = $('.n', this.lyHost);
          if (!jump && k === was + 1) {
            const rise = n.offsetTop - c.offsetTop;
            clearTimeout(this.lyT);
            c.style.transition = n.style.transition = 'transform .42s var(--ease),opacity .42s var(--ease)';
            c.style.transform = 'translateY(-26px)'; c.style.opacity = 0;
            n.style.transform = `translateY(${-rise}px) scale(1)`; n.style.opacity = 1;
            this.lyT = setTimeout(() => {
              c.style.transition = n.style.transition = 'none';
              c.innerHTML = wordsOf(tx(k)); n.innerHTML = k + 1 < L.length ? (tx(k + 1) ? esc(tx(k + 1)) : '') : '';
              c.style.transform = c.style.opacity = n.style.transform = n.style.opacity = '';
              void c.offsetWidth; c.style.transition = n.style.transition = '';
              this.fillEl = c; this.fillK = k;
            }, 430);
          } else {
            c.innerHTML = wordsOf(tx(k)); n.innerHTML = k + 1 < L.length && tx(k + 1) ? esc(tx(k + 1)) : '';
            this.fillEl = c; this.fillK = k;
          }
        } else if (this.mode === 'one') {
          const p = $('p', this.lyHost);
          clearTimeout(this.lyT);
          if (jump) { p.innerHTML = wordsOf(tx(k)); p.style.opacity = 1; this.fillEl = p; this.fillK = k; }
          else {
            p.style.opacity = 0; this.fillEl = null;
            this.lyT = setTimeout(() => { p.innerHTML = wordsOf(tx(this.shown)); p.style.opacity = 1; this.fillEl = p; this.fillK = this.shown; }, 200);
          }
        } else {
          const ps = $$('p', this.lyHost);   // ps[0] is the dots before the first line
          ps.forEach((p, j) => { p.classList.toggle('on', j === k + 1); p.classList.toggle('past', j < k + 1); });
          const tgt = ps[k + 1], wl = $('.wl', this.lyHost);
          if (tgt) wl.style.transform = `translateY(${Math.round(this.lyHost.clientHeight * .3 - tgt.offsetTop - tgt.offsetHeight / 2)}px)`;
          this.fillEl = k >= 0 ? ps[k + 1] : null; this.fillK = k;
          $$('.w', this.lyHost).forEach(w => { if (!this.fillEl || !this.fillEl.contains(w)) { w.style.removeProperty('--p'); w._p = -1; } });
        }
      }
      // the words fill across the line's time (the lyric source times lines, not words)
      if (this.fill && this.fillEl && this.fillK >= 0 && this.fillK < L.length) {
        const st = L[this.fillK][0] / 1000, nx = this.fillK + 1 < L.length ? L[this.fillK + 1][0] / 1000 : st + 6;
        const ws = $$('.w', this.fillEl); if (!ws.length) return;
        const chars = ws.reduce((a, w) => a + w.dataset.w.length + 1, 0);
        const dur = Math.max(.8, Math.min(nx - st - .2, Math.max(1.4, chars * .075)));
        let c0 = 0;
        for (const w of ws) {
          const c1 = c0 + w.dataset.w.length + 1, a = st + dur * c0 / chars, b = st + dur * c1 / chars;
          const p = Math.round(Math.max(0, Math.min(1, (t - a) / (b - a))) * 100);
          if (w._p !== p) { w._p = p; w.style.setProperty('--p', p + '%'); }
          c0 = c1;
        }
      }
    }

    // ----- each frame -----
    paint(force) {
      if (this.ck !== CLK.key || force) {
        this.ck = CLK.key;
        $$('[data-clock]', this.ls).forEach(e => {
          const f = e.dataset.clock;
          e.innerHTML = f === 'stack' ? `<b>${CLK.h}</b><b>${CLK.m}</b>` : f === 'mine' ? (this.ls.classList.contains('s-stack') ? `<b>${CLK.h}</b><b>${CLK.m}</b>` : `<b>${CLK.hh}</b><i>:</i><b>${CLK.m}</b>`) : CLK.t;
        });
        $$('[data-date]', this.ls).forEach(e => { const f = e.dataset.date; e.innerHTML = f === 'two' ? `${esc(CLK.wd)}<br>${esc(CLK.dm)}` : esc(f === 'short' ? CLK.short : CLK.long); });
      }
      const t = now(), d = S.d, f = d ? Math.min(1, t / d) : 0;
      $$('[data-bar]', this.ls).forEach(b => { b.style.transform = `scaleX(${f.toFixed(4)})`; });
      const sec = Math.floor(t);
      if (sec !== this.sec || force) {
        this.sec = sec;
        $$('[data-el]', this.ls).forEach(e => e.textContent = d ? fmt(t) : '');
        $$('[data-rm]', this.ls).forEach(e => e.textContent = d ? '-' + fmt(Math.max(0, d - t)) : '');
      }
      const wv = $('[data-wave]', this.ls);
      if (wv) {
        this.amp = this.still ? (S.on ? 3.2 : 0) : this.amp + ((S.on ? 3.2 : 0) - this.amp) * .12;
        const W = 297, x = 6 + (W - 12) * f, ph = performance.now() / 1000 * 5.5;
        let p = 'M0 8';
        for (let k = 2; k <= x; k += 2) p += ` L${k} ${(8 + Math.sin(k / 22 * Math.PI * 2 - ph) * this.amp).toFixed(2)}`;
        $('.done', wv).setAttribute('d', p);
        $('.rest', wv).setAttribute('d', `M${x.toFixed(1)} 8 L${W} 8`);
        $('circle', wv).setAttribute('cx', x.toFixed(1));
      }
      this.lyPaint(t);
    }

    // ----- touch -----
    toggle() {
      S.base = now(); S.at = performance.now(); S.on = !S.on; S.flip = { to: S.on, at: performance.now() };
      this.paintPlay(); call('act', 'toggle');
    }
    step(dir) { S.dir = dir; S.dirAt = performance.now(); call('act', dir > 0 ? 'next' : 'prev'); }
    seek(t) { S.base = Math.max(0, t); S.at = performance.now(); this.jump = true; call('seek', Math.round(S.base * 1000)); this.paint(true); }
    wire() {
      const ls = this.ls;
      let lastTap = null;
      ls.addEventListener('click', e => {
        if (this.moved || e.target.closest('.gal')) return;
        if (document.body.classList.contains('edit') && !e.target.closest('[data-pp],[data-pv],[data-nx]')) return;
        if (e.target.closest('[data-pp]')) { this.toggle(); return; }
        if (e.target.closest('[data-pv]')) { this.step(-1); return; }
        if (e.target.closest('[data-nx]')) { this.step(1); return; }
        const r = ls.getBoundingClientRect(), z = r.width / 361, x = (e.clientX - r.left) / z, y = (e.clientY - (r.top + this.lk.offsetTop * z)) / z;
        // double-tap the cover (depth: the cover fills the top) to like
        const likeZone = e.target.closest('img.cv, [data-rec], .art') || (this.look === 'depth' && y > 60 && y < 440);
        if (likeZone) {
          const t0 = performance.now();
          if (lastTap && t0 - lastTap.t < 340 && Math.hypot(x - lastTap.x, y - lastTap.y) < 50) { lastTap = null; this.like(x, y); return; }
          lastTap = { t: t0, x, y };
        }
        if (e.target.closest('[data-rec]')) { setTimeout(() => { if (lastTap && performance.now() - lastTap.t >= 330) this.toggle(); }, 350); return; }
        const line = e.target.closest('.lyw p[data-k]');
        if (line) { const L = S.ly, k = +line.dataset.k; if (L[k]) this.seek(L[k][0] / 1000 + .02); return; }
        // Quiet, or buttons you hid: a tap brings them up for a few seconds
        if (this.look === 'quiet' || ls.classList.contains('o-noctl')) { ls.classList.add('show'); clearTimeout(this.qT); this.qT = setTimeout(() => ls.classList.remove('show'), 4500); }
      });
      // swipe the song left or right to skip; hold the clock for the looks
      let sx = 0, sy = 0, down = false, held = null;
      ls.addEventListener('pointerdown', e => {
        if (e.target.closest('.gal')) return;
        if (document.body.classList.contains('edit')) return;   // Yours: the clock is dragged
        down = true; this.moved = false; sx = e.clientX; sy = e.clientY;
        if (e.target.closest('[data-clock], .clkbox')) held = setTimeout(() => { held = null; down = false; call('haptic'); gallery(); }, 480);
      });
      ls.addEventListener('pointermove', e => {
        if (!down) return;
        const dx = e.clientX - sx, dy = e.clientY - sy;
        if (Math.abs(dx) > 8 || Math.abs(dy) > 8) { clearTimeout(held); held = null; }
        if (Math.abs(dx) > 10) this.moved = true;
      });
      const up = e => {
        clearTimeout(held); held = null;
        if (!down) return; down = false;
        const dx = e.clientX - sx, dy = e.clientY - sy;
        if (e.type === 'pointerup' && Math.abs(dx) > 56 && Math.abs(dx) > Math.abs(dy) * 1.4) { this.step(dx < 0 ? 1 : -1); this.moved = true; setTimeout(() => this.moved = false, 50); }
        else this.moved = false;
      };
      ls.addEventListener('pointerup', up); ls.addEventListener('pointercancel', up);
    }
    like(x, y) {
      const h = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      h.setAttribute('viewBox', '0 0 24 24'); h.classList.add('heart'); h.innerHTML = `<path d="${P.heart}"/>`;
      h.style.left = x + 'px'; h.style.top = (y + this.lk.offsetTop) + 'px';
      this.ls.appendChild(h); setTimeout(() => h.remove(), 1000);
      call('haptic');
      if (!S.lk) { S.lk = true; call('like'); }
    }

    // ----- Yours: the clock where you put it -----
    mine() {
      const ls = this.ls, box = $('.clkbox', ls), lyz = $('.lyz', ls), low = $('.low', ls);
      const W = 361, H = () => this.lk.clientHeight || 794;
      const apply = (anim = true) => {
        const M = S.mine;
        ls.className = ls.className.replace(/\b[psckbw]-\S+/g, '').trim();
        ls.classList.add('p-' + M.pos, 's-' + M.sty, 'c-' + M.col, 'b-' + M.bg, 'w-' + (M.words === 'off' ? 'off' : 'on'), 'k-' + M.ctl);
        this.fill = M.words === 'word';
        $('[data-ly]', ls).classList.toggle('nofill', !this.fill);
        ls.style.setProperty('--cs', M.size + 'px');
        this.ck = ''; this.paint(true);
        box.classList.toggle('c', M.pos === 'tc' || M.pos === 'mid');
        if (!anim) { box.style.transition = 'none'; lyz.style.transition = 'none'; }
        lay();
        if (!anim) { void box.offsetWidth; box.style.transition = ''; lyz.style.transition = ''; }
        this.lyReset();
      };
      const anchors = (cw, ch, vw, vh) => {
        const h = H(), lowTop = h - 30 - low.offsetHeight;
        return {
          tl: [24, 54, cw, ch], tc: [(W - cw) / 2, 54, cw, ch], mid: [(W - cw) / 2, Math.max(54, Math.round(h * .34 - ch / 2)), cw, ch],
          bot: [24, lowTop - ch - 22, cw, ch], side: [8, 50, vw, vh], lowTop
        };
      };
      const dims = () => {
        const r = box.getBoundingClientRect(), z = ls.getBoundingClientRect().width / W;
        const cw = r.width / z, ch = r.height / z;
        // the clock's size where it is, and its size the other way round (up the side, or across)
        return S.mine.pos === 'side' ? [ch, cw + 30, cw, ch] : [cw, ch, Math.max(40, ch - 34), cw];
      };
      const lay = () => {
        const M = S.mine;
        // a big clock that would run off the screen is made to fit
        ls.style.setProperty('--cs', M.size + 'px');
        let [cw, ch, vw, vh] = dims();
        const room = M.pos === 'side' ? H() - 30 - low.offsetHeight - 80 : W - 44, run = M.pos === 'side' ? vh : cw;
        if (run > room) { ls.style.setProperty('--cs', Math.floor(M.size * room / run) + 'px'); [cw, ch, vw, vh] = dims(); }
        const A = anchors(cw, ch, vw, vh), a = A[M.pos], lowTop = A.lowTop;
        box.style.transform = `translate(${a[0]}px,${a[1]}px)`;
        let z;
        if (M.pos === 'bot') z = { l: 24, t: 70, w: W - 48, h: a[1] - 26 - 70 };
        else if (M.pos === 'side') z = { l: a[0] + a[2] + 12, t: 130, w: W - (a[0] + a[2] + 12) - 22, h: lowTop - 24 - 130 };
        else z = { l: 24, t: a[1] + a[3] + 30, w: W - 48, h: lowTop - 24 - (a[1] + a[3] + 30) };
        if (M.words === 'off' || ls.classList.contains('nol')) { const sq = Math.max(80, Math.min(z.w, z.h, 300)); z.l = M.pos === 'side' ? z.l : (W - sq) / 2; z.t = z.t + Math.max(0, (z.h - sq) / 2); z.w = z.h = sq; }
        Object.assign(lyz.style, { left: z.l + 'px', top: z.t + 'px', width: z.w + 'px', height: Math.max(60, z.h) + 'px' });
        for (const k of ['tl', 'tc', 'mid', 'bot', 'side']) { const g = $(`[data-g="${k}"]`, ls), q = A[k]; Object.assign(g.style, { left: q[0] - 6 + 'px', top: q[1] - 6 + 'px', width: q[2] + 12 + 'px', height: q[3] + 12 + 'px' }); }
      };
      this.mineApply = apply; this.mineLay = lay;
      if (!this.still) {
        // while editing: drag the clock, it follows the finger and lands on the nearest spot
        let drag = null;
        box.addEventListener('pointerdown', e => {
          if (!document.body.classList.contains('edit')) return;
          e.preventDefault(); e.stopPropagation(); box.setPointerCapture(e.pointerId);
          const m = box.style.transform.match(/translate\(([-\d.]+)px,\s*([-\d.]+)px\)/) || [0, 0, 0];
          drag = { x: e.clientX, y: e.clientY, bx: +m[1], by: +m[2], z: ls.getBoundingClientRect().width / W, near: S.mine.pos };
          box.classList.add('drag'); ls.classList.add('dragging');
        });
        box.addEventListener('pointermove', e => {
          if (!drag) return;
          const nx = drag.bx + (e.clientX - drag.x) / drag.z, ny = drag.by + (e.clientY - drag.y) / drag.z;
          box.style.transform = `translate(${nx}px,${ny}px)`;
          const [cw, ch, vw, vh] = dims(), A = anchors(cw, ch, vw, vh), cx = nx + cw / 2, cy = ny + ch / 2;
          let best = S.mine.pos, bd = 1e9;
          for (const k of ['tl', 'tc', 'mid', 'bot', 'side']) { const q = A[k], dd = Math.hypot(q[0] + q[2] / 2 - cx, q[1] + q[3] / 2 - cy); if (dd < bd) { bd = dd; best = k; } }
          if (best !== drag.near) call('haptic');
          drag.near = best; $$('.ghost', ls).forEach(g => g.classList.toggle('near', g.dataset.g === best));
        });
        const end = () => {
          if (!drag) return; const k = drag.near; drag = null;
          box.classList.remove('drag'); ls.classList.remove('dragging');
          S.mine.pos = k; apply(); syncOpts(); saveMine();
        };
        box.addEventListener('pointerup', end); box.addEventListener('pointercancel', end);
      }
      apply(false);
      if (!this.still && document.fonts) document.fonts.ready.then(() => { if (this.ls === ls) apply(false); });
    }
  }

  // ---------- hold the clock: every look in a row, this song in each; tap one and it stays ----------
  let GAL = null;
  function gallery() {
    if (!MAIN) return;
    let g = GAL;
    if (!g) {
      g = GAL = document.createElement('div'); g.className = 'gal';
      g.innerHTML = `<div class="gt">Choose a look</div><div class="gr">${ORDER.map(k => `<div class="gi" data-look="${k}"></div>`).join('')}</div><div class="gn"></div><button class="ged">Edit</button>`;
      $('#lk').appendChild(g);
      const gr = $('.gr', g), gn = $('.gn', g);
      const mark = () => {
        const mid = gr.scrollLeft + gr.clientWidth / 2; let best = null, bd = 1e9;
        $$('.gi', g).forEach(el => { const c = el.offsetLeft + el.offsetWidth / 2, dd = Math.abs(c - mid); if (dd < bd) { bd = dd; best = el; } });
        if (best !== g._cur && g._cur) call('tick');
        $$('.gi', g).forEach(el => el.classList.toggle('cur', el === best)); gn.textContent = best ? LOOKS[best.dataset.look].name : '';
        g._cur = best;
      };
      gr.addEventListener('scroll', () => requestAnimationFrame(mark), { passive: true });
      g.addEventListener('click', e => {
        if (e.target.closest('.ged')) { if (g._cur) choose(g._cur.dataset.look, true); return; }
        const it = e.target.closest('.gi');
        if (it) choose(it.dataset.look, false);
        else if (!e.target.closest('.gr')) closeGallery();
      });
      g._mark = mark;
    }
    // the row shows this moment of the song, this look in the middle
    g._ph = {};
    $$('.gi', g).forEach(el => { el.innerHTML = ''; g._ph[el.dataset.look] = new Phone(el, el.dataset.look, { still: true }); });
    const me = $(`.gi[data-look="${MAIN.look}"]`, g) || $('.gi', g), gr = $('.gr', g);
    g._cur = null;
    gr.scrollLeft = me.offsetLeft - (gr.clientWidth - me.offsetWidth) / 2; g._mark();
    g.classList.add('on');
    call('hold', true);
    if (!S.cut) wantCut();   // the depth look's cut-out, if the phone has not found it yet
  }
  function closeGallery() {
    if (!GAL) return;
    GAL.classList.remove('on');
    if (!document.body.classList.contains('edit')) call('hold', false);
    setTimeout(() => { if (GAL && !GAL.classList.contains('on')) $$('.gi', GAL).forEach(el => { el.innerHTML = ''; }); }, 400);
  }
  function choose(k, andEdit) {
    if (!LOOKS[k]) return;
    closeGallery();
    if (k === MAIN.look) { if (andEdit) edit(true); return; }
    S.look = k; call('setLook', k);
    if (k === 'depth') wantCut();
    setTimeout(() => {
      MAIN.look = k; MAIN.build();
      MAIN.lk.animate([{ opacity: .2, transform: 'scale(.96)' }, { opacity: 1, transform: 'none' }], { duration: 480, easing: 'cubic-bezier(.16,1,.3,1)' });
      if (andEdit) edit(true);   // the choices for the look now on screen
    }, 260);
  }

  // ---------- Yours: the screen shrinks to the top, the choices below ----------
  const OPTS = [
    ['pos', 'Where the clock sits', [['tl', 'Top left'], ['tc', 'Top centre'], ['mid', 'Middle'], ['bot', 'Low'], ['side', 'Side']], 'Or drag the clock: it lands on the nearest spot.'],
    ['sty', 'Clock style', [['bold', 'Bold'], ['thin', 'Thin'], ['outline', 'Outline'], ['stack', 'Stacked'], ['serif', 'Serif']]],
    ['size', 'Clock size', 'range'],
    ['col', 'Clock colour', [['white', 'White'], ['cover', 'From the cover']]],
    ['bg', 'Behind it', [['blur', 'Blurred cover'], ['amb', 'Moving colour'], ['cover', 'The cover'], ['black', 'Black']]],
    ['words', 'Words', [['word', 'Word by word'], ['line', 'Line by line'], ['off', 'Off, show the cover']]],
    ['ctl', 'Buttons', [['full', 'Full'], ['small', 'Just play']]]
  ];
  let ED = null, saveT = 0, saveP = 0;
  const saveMine = () => { clearTimeout(saveT); saveT = setTimeout(() => call('setMine', JSON.stringify(S.mine)), 250); };
  const saveOpts = () => { clearTimeout(saveP); saveP = setTimeout(() => call('setOpts', JSON.stringify(S.opts)), 250); };
  function syncOpts() {
    if (!ED) return; const M = S.mine, look = MAIN ? MAIN.look : 'mine';
    $$('[data-o]', ED).forEach(b => b.classList.toggle('on', String(M[b.dataset.o]) === b.dataset.v));
    $$('[data-q]', ED).forEach(b => b.classList.toggle('on', optOf(look, b.dataset.q) === b.dataset.v));
    const r = $('input[type=range]', ED); if (r) r.value = M.size;
  }
  const segs = (attr, rows) => rows.map(([k, label, vals, note]) => `<div class="opt"><h4>${label}</h4>${vals === 'range' ? `<input type="range" min="64" max="150" step="1" value="112" aria-label="${label}">` : `<div class="seg">${vals.map(([v, n]) => `<button data-${attr}="${k}" data-v="${v}">${n}</button>`).join('')}</div>`}${note ? `<p class="note">${note}</p>` : ''}</div>`).join('');
  function edLayout() {
    const H = innerHeight, ey = Math.max(30, INS.t + 8), es = Math.max(.4, Math.min(.56, (H - ey - 330) / H));
    root.style.setProperty('--es', es.toFixed(4));
    root.style.setProperty('--ex', ((361 - 361 * es) / 2).toFixed(1) + 'px');
    root.style.setProperty('--ey', ey + 'px');
    root.style.setProperty('--et', Math.round(ey + H * es + 10) + 'px');
  }
  function edit(on) {
    if (on && !ED) {
      ED = document.createElement('div'); ED.className = 'ed';
      document.body.appendChild(ED);
      ED.addEventListener('click', e => {
        if (e.target.closest('.done')) { edit(false); return; }
        const b = e.target.closest('[data-o]');
        if (b) {
          S.mine[b.dataset.o] = b.dataset.v; call('tick');
          if (MAIN.look === 'mine' && MAIN.mineApply) MAIN.mineApply();
          syncOpts(); saveMine(); return;
        }
        const q = e.target.closest('[data-q]');
        if (q && MAIN.look !== 'mine') {
          const o = S.opts[MAIN.look] || (S.opts[MAIN.look] = {});
          if (q.dataset.v === 'off') o[q.dataset.q] = 'off'; else delete o[q.dataset.q];
          call('tick');
          MAIN.applyOpts(); MAIN.lyReset(); MAIN.paint(true);
          syncOpts(); saveOpts();
        }
      });
      ED.addEventListener('input', e => { const r = e.target.closest('input[type=range]'); if (!r) return; S.mine.size = +r.value; if (MAIN.mineLay) MAIN.mineLay(); saveMine(); });
    }
    // the choices for the look on screen: Yours has its own; the others can lose their words, buttons, name, date, progress
    if (on) {
      const look = MAIN.look;
      ED.innerHTML = `<div class="eh"><b>${esc((LOOKS[look] || LOOKS.today).name)}</b><button class="done">Done</button></div>` + (look === 'mine' ? segs('o', OPTS) : segs('q', POPTS(look)));
      ED.scrollTop = 0;
    }
    edLayout();
    document.body.classList.toggle('edit', !!on);
    call('hold', !!on);
    if (on) syncOpts();
    // the clock's spots are worked out on the shrunk screen too: once it has shrunk, lay it out again
    setTimeout(() => { if (MAIN && MAIN.mineLay) MAIN.mineLay(); }, 600);
  }

  // ---------- the app's side: what plays, polled once a second and when the app says something changed ----------
  let pollT = 0, raf = 0, dark = false;
  const needCut = () => S.look === 'depth' || (GAL && GAL.classList.contains('on'));
  function wantCut() { S.cv = ''; poll(); }
  function poll() {
    clearTimeout(pollT);
    if (!N) return;
    let st = null; try { st = JSON.parse(N.state()); } catch (e) { st = null; }
    if (st) take(st);
    if (!dark && !document.hidden) pollT = setTimeout(poll, 1000);
  }
  function take(st) {
    const first = !S.ready, t0 = performance.now();
    if (S.h24 !== !!st.h24) { S.h24 = !!st.h24; clockNow(); }
    const ins = { t: +st.it || 36, b: +st.ib || 20 };
    const insMoved = ins.t !== INS.t || ins.b !== INS.b; INS = ins;
    root.style.setProperty('--ib', INS.b + 'px');
    S.d = Math.max(0, (+st.dur || 0) / 1000); S.rate = +st.r > 0 ? +st.r : 1;
    let on = !!st.p;
    if (S.flip && t0 - S.flip.at < 2500 && on !== S.flip.to) on = S.flip.to; else S.flip = null;
    S.base = Math.max(0, (+st.pos || 0) / 1000); S.at = t0;
    const playMoved = on !== S.on; S.on = on;
    S.lk = !!st.lk;
    if (first) { S.look = LOOKS[st.look] ? st.look : 'poster'; S.mine = mineFrom(st.mine); S.opts = optsFrom(st.opts); S.pick = !!st.pick; }
    const key = (st.t || '') + '\u0001' + (st.a || '');
    const songMoved = key !== S.key;
    if (songMoved) { S.key = key; S.t = st.t || ''; S.a = st.a || ''; }
    let artMoved = false, lyMoved = false, cutMoved = false;
    if (String(st.av) !== S.av) { S.av = String(st.av); S.img = st.av && st.av !== '0' ? (call('art') || '') : ''; S.cut = null; S.cv = ''; artMoved = true; }
    if (String(st.lyv) !== S.lyv) {
      S.lyv = String(st.lyv);
      let L = []; try { L = JSON.parse(call('lyrics') || '[]'); } catch (e) { L = []; }
      S.ly = Array.isArray(L) ? L.filter(l => Array.isArray(l) && Number.isFinite(l[0])).map(l => [l[0], String(l[1] || '')]) : [];
      lyMoved = true;
    }
    if (needCut() && String(st.cv) !== S.cv) {
      S.cv = String(st.cv);
      const c = call('cut');
      let nc = null; if (c && c !== 'none') { try { nc = JSON.parse(c); } catch (e) { nc = null; } }
      if (JSON.stringify(nc && [nc.x, nc.y, nc.w, nc.h]) !== JSON.stringify(S.cut && [S.cut.x, S.cut.y, S.cut.w, S.cut.h])) cutMoved = true;
      S.cut = nc;
    }
    if (first) {
      S.ready = true;
      MAIN = new Phone($('#lkm'), S.look, { main: true });
      call('ready');
      if (S.pick) setTimeout(gallery, 350);
      frame();
      return;
    }
    if (!MAIN) return;
    if (insMoved) { MAIN.fit(); if (MAIN.mineLay) MAIN.mineLay(); }
    const dir = songMoved && t0 - S.dirAt < 4000 ? S.dir : 0;
    if (songMoved) { S.dir = 0; MAIN.paintSong(dir); }
    if (artMoved) MAIN.paintArt(true);
    else if (cutMoved) MAIN.depth();
    if (cutMoved && GAL && GAL._ph && GAL._ph.depth && GAL.classList.contains('on')) GAL._ph.depth.depth();
    if (songMoved || lyMoved) MAIN.lyReset();
    if (playMoved) MAIN.paintPlay();
    MAIN.paint(songMoved || lyMoved);
  }
  function frame() {
    raf = 0;
    if (dark || document.hidden || !MAIN) return;
    clockNow();
    MAIN.paint(false);
    raf = requestAnimationFrame(frame);
  }
  function wake() { if (!raf && !dark && !document.hidden) raf = requestAnimationFrame(frame); }

  window.LK = {
    poke() { poll(); },
    gallery() { if (MAIN) gallery(); },
    // the screen went off or came on: nothing moves while it is off
    screen(on) {
      dark = !on;
      document.body.classList.toggle('dark', dark);
      if (on) { clkMin = -1; clockNow(); if (MAIN) MAIN.paint(true); poll(); wake(); }
      else { clearTimeout(pollT); if (raf) { cancelAnimationFrame(raf); raf = 0; } }
    },
    back() {
      if (document.body.classList.contains('edit')) { edit(false); return true; }
      if (GAL && GAL.classList.contains('on')) { closeGallery(); return true; }
      return false;
    }
  };
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { poll(); wake(); } });
  addEventListener('resize', () => {
    root.style.setProperty('--H', innerHeight + 'px');
    if (document.body.classList.contains('edit')) edLayout();
    if (MAIN && MAIN.mineLay) MAIN.mineLay();
  });
  root.style.setProperty('--H', innerHeight + 'px');
  poll();
})();
