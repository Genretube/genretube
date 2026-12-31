'use strict';
/* Watch on a phone: the touch gestures YouTube's Android app has.
   - Pull the player down to shrink it into the mini player; pull up to go full screen, pull down to leave it.
   - The mini player floats over the page (not docked to the tab bar). Drag it to any corner,
     push it off the side to tuck it away while the sound keeps going, pinch it to resize, flick it down to close.
   - In full screen, pinch out to zoom the picture to fill the screen, pinch in to fit it again.
   - Small vibrations: hold for 2x, double-tap seek, crossing a chapter while scrubbing, snapping the mini player.
   Loaded after watch-app.js, whose functions it wraps. */
(function () {
  const buzz = ms => { try { if (navigator.vibrate) navigator.vibrate(ms); } catch (e) { /* not allowed */ } };
  const phone = () => !wide();
  const app = $('#app'), mini = $('#mini');

  /* ---------- haptics on what already exists ---------- */
  const _ripple = ripple;
  ripple = function (side) { buzz(8); _ripple(side); };   // eslint-disable-line no-global-assign
  let lastCh = -1;
  const _dragTo = dragTo;
  dragTo = function (x) { const c = chAt(tAtX(x)); if (W.hasCh && lastCh >= 0 && c !== lastCh) buzz(6); lastCh = c; _dragTo(x); };   // eslint-disable-line no-global-assign
  addEventListener('pointerup', () => { lastCh = -1; });
  // the page re-renders the player (render() makes a new #pl and #x2), so every listener here goes through
  // the document and asks for the player that is there now, never the one there was when this file loaded
  new MutationObserver(ms => { if (ms.some(m => m.target.id === 'x2' && !m.target.hidden)) buzz(10); }).observe(app, { attributes: true, attributeFilter: ['hidden'], subtree: true });
  const onPL = (type, fn) => document.addEventListener(type, e => { if (PL && e.target instanceof Node && PL.contains(e.target)) fn(e); }, true);

  /* ---------- the player: pull down to shrink, up for full screen, pinch to fill ---------- */
  // a long press is hold-for-2x: no text selection, image menu or system long-press may take the finger away
  onPL('contextmenu', e => { e.preventDefault(); });
  onPL('selectstart', e => { e.preventDefault(); });
  const pts = new Map();
  let g = null;          // current pull: {x, y, t, dy, kind, startVal}
  let pinch0 = 0, tap2T = 0, bright = 1, hudT = null;
  let nextT = 0;        // "Playing next": the wait before a swipe changes the video
  let pulled = false;   // a pull that started on a button is not a press of that button
  const showHud = txt => { const h = $('#gthud'); if (!h) return; h.textContent = txt; h.hidden = false; clearTimeout(hudT); hudT = setTimeout(() => { h.hidden = true; }, 900); };
  const fsupCards = () => {
    const ids = (typeof unIds === "function" ? unIds() : []).slice(0, 30);
    return ids.length ? ids.map(id => { const v = VD[id]; if (!v) return ''; const vw = v.views && typeof fN === 'function' ? fN(v.views) + ' views · ' : ''; return `<a class="fsuc" href="#" data-v="${id}"><div class="th"><img src="https://i.ytimg.com/vi/${id}/mqdefault.jpg" alt=""><span class="d">${esc(v.dur)}</span></div><b>${esc(v.t)}</b><span>${esc(v.ch)}${vw ? ' · ' + vw.replace(' · ', '') : ''}</span></a>`; }).join('') : '<p style="font-size:12px;color:#ccc;padding:12px 0">Nothing left in this filter.</p>';
  };
  const fsupOpen = on => {
    const f = $('#fsup'); if (!f) return;
    if (!on) { f.hidden = true; return; }
    const chips = (typeof CHIPS !== 'undefined' && Array.isArray(CHIPS) ? CHIPS : []).map(([k, l]) => `<button class="chip" data-fschip="${esc(k)}" aria-pressed="${ST.chip === k}">${esc(l)}</button>`).join('');
    f.innerHTML = `<div class="fsuh"><b>Up next</b><button class="pb" data-fsupclose aria-label="Close">${I('x')}</button></div>${chips ? `<div class="fsucw">${chips}</div>` : ''}<div class="fsur" id="fsur">${fsupCards()}</div>`;
    f.hidden = false; PL.classList.remove('show'); const fr = $('#fsur'); if (fr) fr.scrollLeft = 0;
  };
  window.gtFsup = fsupOpen;
  let fsDown = null;
  document.addEventListener('pointerdown', e => { const f = e.target.closest && e.target.closest('#fsup'); if (f) fsDown = { x: e.clientX, y: e.clientY }; else fsDown = null; }, true);
  document.addEventListener('pointerup', e => {
    if (!fsDown) return;
    const dx = e.clientX - fsDown.x, dy = e.clientY - fsDown.y; fsDown = null;
    if (dy > 38 && Math.abs(dy) > Math.abs(dx) * 1.2) { fsupOpen(false); buzz(8); }
  }, true);
  document.addEventListener('click', e => {
    const ch = e.target.closest && e.target.closest('[data-fschip]');
    if (ch) {
      ST.chip = ch.dataset.fschip;
      document.querySelectorAll('[data-fschip]').forEach(b => b.setAttribute('aria-pressed', b.dataset.fschip === ST.chip));
      document.querySelectorAll('#unc .chip').forEach(b => b.setAttribute('aria-pressed', b.dataset.chip === ST.chip));
      const u = $('#unl'); if (u && typeof unList === 'function') u.innerHTML = unList();
      const r = $('#fsur'); if (r) r.innerHTML = fsupCards();
      return;
    }
    if (e.target.closest('[data-fsupclose]')) { fsupOpen(false); return; }
    if (e.target.closest('#fsup [data-v]')) fsupOpen(false);
  }, true);
  onPL('click', e => { if (pulled) { pulled = false; e.preventDefault(); e.stopImmediatePropagation(); } });
  const reset = (anim) => {
    app.style.transition = anim ? 'transform .28s cubic-bezier(.2,.8,.2,1), opacity .28s' : '';
    app.style.transform = ''; app.style.opacity = '';
    const pw = $('#pw'); if (pw) { pw.style.transition = anim ? 'transform .28s cubic-bezier(.2,.8,.2,1)' : ''; pw.style.transform = ''; }
  };
  /* brightness and volume: the whole range is a bit over half the screen's height, on a phone and on a tablet */
  const FLICK_MS = 260;
  const slideLen = () => Math.max(200, Math.min(480, PL.getBoundingClientRect().height * .55));
  // a slide starts from what the screen is at now: the phone is asked every time (each new video took it for 100%).
  // Counted the way Android's own slider counts, so half way here is half way there; the phone itself wants plain light
  const toLight = v => (v <= .5 ? v * v * 4 : Math.exp((v - .55991073) / .17883277) + .28466892) / 12;
  const toSlider = l => (l * 12 <= 1 ? Math.sqrt(l * 12) * .5 : .17883277 * Math.log(l * 12 - .28466892) + .55991073);
  const brightNow = () => {
    try { const l = window.GTNative && typeof GTNative.brightnessNow === 'function' ? +GTNative.brightnessNow() : -1; if (l >= 0) bright = Math.max(.05, Math.min(1, toSlider(l))); } catch (e) { /* the last one set */ }
    return bright;
  };
  const slideTo = (kind, to) => {
    if (kind === 'bright') {
      bright = Math.max(.05, Math.min(1, to));
      if (window.GTNative && typeof GTNative.brightness === 'function') GTNative.brightness(toLight(bright));
      else { const dim = $('#gtdim'); if (dim) dim.style.opacity = String((1 - bright) * .8); }
      showHud(`Brightness ${Math.round(bright * 100)}%`); return;
    }
    const nv = Math.max(0, Math.min(1, to));
    if (window.GTNative && typeof GTNative.volume === 'function') { showHud(`Volume ${Math.round(GTNative.volume(nv) * 100)}%`); return; }
    ST.vol = nv;
    if (typeof setMute === 'function') setMute(nv === 0);
    else if (E) { EP.vol = nv; E.applyVol(); }
    showHud(`Volume ${Math.round(nv * 100)}%`);
  };
  onPL('pointerdown', e => {
    if (e.pointerType === 'mouse' || ST.mini || ST.locked) return;
    if (e.isPrimary) pts.clear();   // a first finger: any finger still remembered lost its 'up' event and would turn every pull into a pinch
    pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pts.size === 2) {   // second finger: pinch or 2-finger double-tap chapter jump
      const [a, b] = [...pts.values()]; pinch0 = Math.hypot(a.x - b.x, a.y - b.y);
      const now2 = Date.now(), r = PL.getBoundingClientRect(), cx = (a.x + b.x) / 2;
      if (now2 - tap2T < 360 && W.hasCh && CH.length > 1) {
        tap2T = 0; const cur = chAt(ST.t), nx = cx < r.left + r.width / 2 ? Math.max(0, cur - 1) : Math.min(CH.length - 1, cur + 1);
        seek(CH[nx][0]); buzz(10); ptoast(CH[nx][1]);
      } else tap2T = now2;
      clearTimeout(holdT); down = null; g = null; reset(false); return;
    }
    // the seek bar, menus, end-screen and buttons keep their own taps and drags; in full screen a swipe may start on a
    // button too (the big play button sits in the middle, where you swipe up for Up next), and a tap still presses it
    if (e.target.closest('.bar,.pmenu,.pend,.ptoast,.crow,.fsup,input,textarea')) return;
    if (!ST.fs && e.target.closest('button,a')) return;
    // edge: the finger came in from the side of the screen. That is Android's own Back swipe (or the swipe that brings
    // its buttons back in full screen), so it never changes the video
    g = { x: e.clientX, y: e.clientY, t: performance.now(), dy: 0, kind: '', edge: e.clientX < 48 || e.clientX > innerWidth - 48 };
  });
  document.addEventListener('pointermove', e => {
    if (!pts.has(e.pointerId) || ST.locked) return;
    pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pts.size === 2 && pinch0) {
      clearTimeout(holdT); down = null;   // watch-app's own handler saw the second finger as a new press
      const [a, b] = [...pts.values()], r = Math.hypot(a.x - b.x, a.y - b.y) / pinch0;
      if (ST.fs && r > 1.18 && !PL.classList.contains('g-fill')) { PL.classList.add('g-fill'); buzz(8); ptoast('Zoomed to fill'); pinch0 = 0; }
      else if (ST.fs && r < .85 && PL.classList.contains('g-fill')) { PL.classList.remove('g-fill'); buzz(8); ptoast('Original size'); pinch0 = 0; }
      return;
    }
    if (!g) return;
    const dx = e.clientX - g.x, dy = e.clientY - g.y;
    if (!g.kind) {
      if (Math.abs(dy) < 14 || Math.abs(dy) < Math.abs(dx) * 1.4) return;
      const r = PL.getBoundingClientRect(), xr = (g.x - r.left) / Math.max(1, r.width);
      // full screen: a slide down either side is brightness (left) or volume (right). A quick flick is still Up next (up)
      // or leaving full screen (down) wherever it starts, and which of the two it was is settled when the finger lifts:
      // judged by its first few pixels, a slide at normal speed closed full screen
      if (ST.fs && xr < .3) { g.kind = 'bright'; g.startVal = brightNow(); }
      else if (ST.fs && xr > .7) { g.kind = 'vol'; g.startVal = (window.GTNative && typeof GTNative.volume === 'function') ? GTNative.volume(-1) : ST.vol; }
      else g.kind = dy > 0 ? (ST.fs ? 'exitfs' : (phone() ? 'down' : '')) : (ST.fs ? 'fsup' : 'up');
      if (!g.kind) { g = null; return; }
      clearTimeout(holdT); down = null; PL.classList.remove('show');
    }
    g.dy = dy;
    if (g.kind === 'bright' || g.kind === 'vol') {
      // nothing changes while it could still be a flick (fast, and only just started)
      if (!g.on) { const ms = performance.now() - g.t; if (ms < FLICK_MS && Math.abs(dy) / Math.max(1, ms) > .3) return; g.on = true; }
      slideTo(g.kind, g.startVal - dy / slideLen());
    } else if (g.kind === 'down') {   // the page slides down and the player shrinks toward the corner it will land in
      const p = Math.max(0, Math.min(1, dy / (innerHeight * .55)));
      app.style.transition = ''; app.style.transform = `translateY(${dy * .85}px)`; app.style.opacity = String(1 - p * .55);
      const pw = $('#pw'); if (pw) { pw.style.transition = ''; pw.style.transformOrigin = '100% 0'; pw.style.transform = `scale(${1 - p * .45})`; }
    } else if (g.kind === 'exitfs' || g.kind === 'up') {
      const pw = $('#pw'); if (pw) { pw.style.transition = ''; pw.style.transform = `translateY(${dy * .25}px)`; }
    }
  }, true);
  const end = e => {
    if (!pts.has(e.pointerId)) return;
    pts.delete(e.pointerId); if (pts.size < 2) pinch0 = 0;
    if (ST.locked) { g = null; return; }
    // a fast flick can arrive as only down and up (the phone merged the moves): decide the pull from where the finger lifted
    if (g && !g.kind && e.type === 'pointerup') {
      const dx = e.clientX - g.x, dy = e.clientY - g.y;
      // swiping sideways to change video works in fullscreen only (in portrait a sideways brush skipped by accident),
      // and the next video waits 2.5 s with Undo
      if (ST.fs && Math.abs(dx) >= 85 && Math.abs(dx) > Math.abs(dy) * 1.8) {
        if (g.edge) { g = null; return; }
        g = null; pulled = true; setTimeout(() => { pulled = false; }, 350);
        buzz(10);
        if (dx < 0) { const nx = typeof nextId === 'function' && nextId(); if (nx) { clearTimeout(nextT); nextT = setTimeout(() => { if (ST.fs) openVideo(nx); }, 2500); ptoast('Playing next', () => { clearTimeout(nextT); ptoast('Staying on this video'); }); } }
        // a swipe right restarts, or goes to the previous video; it never leaves the page (history.back() opened the mini player)
        else { if (ST.t > 5 || typeof prevVideo !== 'function' || !prevVideo()) { seek(0); ptoast('Restarted'); } else ptoast('Previous video'); }
        return;
      }
      if (Math.abs(dy) >= 40 && Math.abs(dy) >= Math.abs(dx) * 1.4) {
        g.kind = dy > 0 ? (ST.fs ? 'exitfs' : (phone() ? 'down' : '')) : (ST.fs ? 'fsup' : 'up');
        g.dy = dy; clearTimeout(holdT); down = null;
      }
    }
    if (!g || !g.kind) { g = null; return; }
    if (e.type === 'pointerup' && e.clientY) g.dy = e.clientY - g.y;   // a busy page may have sent few moves: go by where the finger lifted
    const ms = performance.now() - g.t, v = g.dy / Math.max(1, ms), dy = g.dy, was = g; let k = g.kind; g = null;
    if (k === 'bright' || k === 'vol') {
      if (e.type === 'pointerup' && Math.abs(dy) > 45 && (ms < FLICK_MS ? Math.abs(v) > .4 : ms < 420 && Math.abs(v) > 1)) {   // it was a flick after all
        if (was.on) slideTo(k, was.startVal);
        k = dy > 0 ? 'exitfs' : 'fsup';
      } else if (!was.on) slideTo(k, was.startVal - dy / slideLen());   // a short, quick nudge still counts
    }
    pulled = true; setTimeout(() => { pulled = false; }, 350);
    if (k === 'bright' || k === 'vol') return;
    if (k === 'fsup' && dy < -50) { buzz(8); fsupOpen(true); return; }
    if (k === 'down' && (dy > innerHeight * .2 || (v > .55 && dy > 60))) { buzz(10); reset(false); minimize(); return; }
    if (k === 'exitfs' && dy > 70) { const f = $('#fsup'); if (f && !f.hidden) { fsupOpen(false); return; } reset(false); setFS(false); return; }
    if (k === 'up' && dy < -60) { reset(false); setFS(true); return; }
    reset(true);
  };
  // wherever the finger is lifted (on the player or not), a finger it was following counts as lifted
  document.addEventListener('pointerup', end, true);
  document.addEventListener('pointercancel', end, true);

  /* ---------- the floating mini player ---------- */
  const KEY = 'gt.mini';
  const M = Object.assign({ w: .56, side: 'r', row: 'b' }, (() => { try { return JSON.parse(localStorage.getItem(KEY) || '{}'); } catch (e) { return {}; } })());
  const keep = () => { try { localStorage.setItem(KEY, JSON.stringify({ w: M.w, side: M.side, row: M.row, fx: M.fx, fy: M.fy })); } catch (e) { /* full */ } };
  const PAD = 10, TOPB = 60, BOTB = 80;   // room for the page's top bar and its floating tab bar
  const size = () => { const w = Math.round(Math.max(150, Math.min(innerWidth - 2 * PAD, innerWidth * M.w))); return { w, h: Math.round(w * 9 / 16) }; };
  // the mini player stays where it is let go (kept as a share of the free space, so it survives a rotation)
  const room = () => { const s = size(); return { x0: PAD, x1: Math.max(PAD, innerWidth - s.w - PAD), y0: TOPB, y1: Math.max(TOPB, innerHeight - s.h - BOTB) }; };
  const spot = () => { const s = size(), r = room();
    if (M.fx != null && M.fy != null) return { x: r.x0 + M.fx * (r.x1 - r.x0), y: r.y0 + M.fy * (r.y1 - r.y0) };
    return { x: M.side === 'l' ? PAD : innerWidth - s.w - PAD, y: M.row === 't' ? TOPB : innerHeight - s.h - BOTB }; };
  let pos = { x: 0, y: 0 }, tucked = '';
  function place(anim) {
    const s = size();
    mini.style.width = s.w + 'px'; mini.style.height = s.h + 'px';
    mini.style.transition = anim ? 'transform .3s cubic-bezier(.2,.8,.2,1), width .2s, height .2s' : 'none';
    mini.style.transform = `translate(${pos.x}px, ${pos.y}px)`;
  }
  function snap(anim) { tucked = ''; mini.classList.remove('g-tuck', 'g-tuck-l', 'g-tuck-r'); pos = spot(); place(anim); }
  function tuck(side) {   // pushed off the side: a strip stays at the edge, the sound keeps going
    const s = size(); tucked = side; M.side = side; M.fx = side === 'l' ? 0 : 1;
    mini.classList.add('g-tuck', side === 'l' ? 'g-tuck-l' : 'g-tuck-r');
    pos = { x: side === 'l' ? -s.w + 26 : innerWidth - 26, y: Math.max(TOPB, Math.min(innerHeight - s.h - BOTB, pos.y)) };
    place(true); buzz(12); ptoastMini('Tucked away. Tap the edge to bring it back');
  }
  function ptoastMini(t) { if (typeof snack === 'function') snack(t); }

  // the page behind (under-mini.js): its messages sit above this player when it rests low on the screen, and it steps
  // aside while a bottom sheet is open there
  window.gtMiniFloats = true;
  window.gtMiniGap = () => (ST.mini && !ST.closed && phone() && !tucked && mini.classList.contains('g-mini') && pos.y + size().h > innerHeight - 190 ? Math.min(innerHeight * .6, innerHeight - pos.y) : 0);
  window.gtMiniAside = on => mini.classList.toggle('g-aside', !!on);
  const _minimize = minimize;
  minimize = function () {   // eslint-disable-line no-global-assign
    const was = ST.mini; _minimize();
    if (was || !ST.mini) return;
    document.body.classList.toggle('g-float', phone());
    if (!phone()) { mini.removeAttribute('style'); return; }
    mini.classList.add('g-mini');
    if (!mini.querySelector('[data-mexp].g-exp')) mini.insertAdjacentHTML('beforeend', `<button class="pb g-exp" data-mexp aria-label="Open the player">${I('chevD')}</button>`);
    snap(false);
    mini.animate([{ opacity: 0, transform: `translate(${pos.x}px, ${pos.y + 40}px) scale(.9)` }, { opacity: 1, transform: `translate(${pos.x}px, ${pos.y}px)` }], { duration: 260, easing: 'cubic-bezier(.2,.8,.2,1)' });
  };
  const _expand = expand;
  expand = function () {   // eslint-disable-line no-global-assign
    ctHide(); md = null; _expand(); mini.classList.remove('g-mini', 'g-tuck', 'g-tuck-l', 'g-tuck-r', 'g-aside'); mini.removeAttribute('style'); tucked = '';
    document.body.classList.remove('g-float');
    app.animate([{ transform: 'translateY(40%)', opacity: .4 }, { transform: 'none', opacity: 1 }], { duration: 260, easing: 'cubic-bezier(.2,.8,.2,1)' });
  };

  let ctgt = null, armed = false;
  const ctShow = () => {
    if (!ctgt) { ctgt = document.createElement('div'); ctgt.className = 'g-close'; ctgt.setAttribute('aria-hidden', 'true'); ctgt.innerHTML = I('x'); document.body.appendChild(ctgt); }
    if (ctgt.classList.contains('on')) return;
    ctgt.style.bottom = (BOTB + 22) + 'px';
    // shown on the next frame only if the finger is still dragging then; before, a quick let-go hid it first and this
    // late "show" put it back, and it stayed on screen (even over the full-size video) until the next drag
    requestAnimationFrame(() => { if (ctgt && md && md.moved && mini.classList.contains('g-mini')) ctgt.classList.add('on'); });
  };
  const ctHide = () => { armed = false; if (ctgt) ctgt.classList.remove('on', 'arm'); };
  const ctNear = () => {
    if (!ctgt) return false;
    const r = ctgt.getBoundingClientRect(), s = size();
    return Math.hypot(pos.x + s.w / 2 - (r.left + r.width / 2), pos.y + s.h / 2 - (r.top + r.height / 2)) < Math.max(80, s.h * .7);
  };
  const mp = new Map();
  let md = null, mpinch = null, swallow = false;
  mini.addEventListener('pointerdown', e => {
    if (!mini.classList.contains('g-mini') || e.button > 0) return;
    mp.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (mp.size === 2) { ctHide(); const [a, b] = [...mp.values()]; mpinch = { d: Math.hypot(a.x - b.x, a.y - b.y), w: M.w }; md = null; return; }
    md = { x: e.clientX, y: e.clientY, px: pos.x, py: pos.y, t: performance.now(), lx: e.clientX, ly: e.clientY, lt: performance.now(), vx: 0, vy: 0, moved: false };
    try { mini.setPointerCapture(e.pointerId); } catch (_) { /* old browser */ }
  });
  mini.addEventListener('pointermove', e => {
    if (!mp.has(e.pointerId)) return;
    mp.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (mpinch && mp.size === 2) {
      const [a, b] = [...mp.values()], r = Math.hypot(a.x - b.x, a.y - b.y) / mpinch.d;
      M.w = Math.max(.4, Math.min(.92, mpinch.w * r)); pos = spot(); place(false); return;
    }
    if (!md) return;
    const dx = e.clientX - md.x, dy = e.clientY - md.y;
    if (!md.moved && Math.hypot(dx, dy) < 7) return;
    md.moved = true;
    const now = performance.now(), dt = Math.max(1, now - md.lt);
    md.vx = (e.clientX - md.lx) / dt; md.vy = (e.clientY - md.ly) / dt; md.lx = e.clientX; md.ly = e.clientY; md.lt = now;
    pos = { x: md.px + dx, y: md.py + dy }; place(false);
    mini.style.opacity = String(Math.max(.35, 1 - Math.max(0, pos.y + size().h - innerHeight) / size().h));
    ctShow();
    const n = ctNear();
    if (n !== armed) { armed = n; ctgt.classList.toggle('arm', n); if (n) buzz(10); }
  });
  const mend = e => {
    mp.delete(e.pointerId);
    if (mpinch) { if (mp.size < 2) { mpinch = null; keep(); snap(true); buzz(6); } return; }
    if (!md) return;
    const d = md, drop = armed; md = null; mini.style.opacity = ''; ctHide();
    if (!d.moved) { if (tucked) { swallow = true; snap(true); buzz(8); } return; }
    swallow = true;
    if (drop && ctgt) {   // dropped on the close target: shrink into it and close
      const r = ctgt.getBoundingClientRect(), s = size();
      buzz(14); mini.style.transition = 'transform .22s cubic-bezier(.4,0,1,1), opacity .22s'; mini.style.opacity = '0';
      mini.style.transform = `translate(${r.left + r.width / 2 - s.w / 2}px, ${r.top + r.height / 2 - s.h / 2}px) scale(.2)`;
      setTimeout(() => { swallow = false; const c = mini.querySelector('[data-mclose]'); if (c) c.click(); }, 200); return;
    }
    const s = size(), x = pos.x + d.vx * 160, y = pos.y + d.vy * 160;
    if (pos.y + s.h > innerHeight - 10 && d.vy > -.2 || d.vy > 1.6) {   // flicked or dragged off the bottom: close
      buzz(14); mini.style.transition = 'transform .2s, opacity .2s'; mini.style.opacity = '0';
      mini.style.transform = `translate(${pos.x}px, ${innerHeight}px)`;
      setTimeout(() => { swallow = false; const c = mini.querySelector('[data-mclose]'); if (c) c.click(); }, 180); return;
    }
    if (d.vy < -1.6 && Math.abs(d.vy) > Math.abs(d.vx)) { buzz(8); expand(); return; }   // flicked up: open it
    if (pos.x + s.w * .55 < 0 || (d.vx < -1.2 && pos.x < PAD)) return tuck('l');
    if (pos.x + s.w * .45 > innerWidth || (d.vx > 1.2 && pos.x + s.w > innerWidth - PAD)) return tuck('r');
    // let go anywhere: it glides a little with the throw and stops there, inside the screen
    const r = room(), cx = Math.max(r.x0, Math.min(r.x1, x)), cy = Math.max(r.y0, Math.min(r.y1, y));
    M.fx = r.x1 > r.x0 ? (cx - r.x0) / (r.x1 - r.x0) : 0; M.fy = r.y1 > r.y0 ? (cy - r.y0) / (r.y1 - r.y0) : 1;
    M.side = cx + s.w / 2 < innerWidth / 2 ? 'l' : 'r'; M.row = cy + s.h / 2 < innerHeight / 2 ? 't' : 'b'; keep();
    snap(true); buzz(6);
  };
  mini.addEventListener('pointerup', mend);
  mini.addEventListener('pointercancel', mend);
  // the finger is gone some other way (the page changed, the app went to the background): never leave the × behind
  mini.addEventListener('lostpointercapture', e => { if (md || mp.has(e.pointerId)) mend(e); else ctHide(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) { md = null; mpinch = null; mp.clear(); mini.style.opacity = ''; ctHide(); } });
  // a drag or a tap on the tucked strip is not a click on what's under the finger
  mini.addEventListener('click', e => { if (swallow) { swallow = false; e.preventDefault(); e.stopImmediatePropagation(); } }, true);
  addEventListener('resize', () => { if (mini.classList.contains('g-mini')) { if (tucked) tuck(tucked); else snap(false); } });

  /* ---------- turn the phone sideways for full screen, upright to leave it ---------- */
  const mq = matchMedia('(orientation: landscape)');
  mq.addEventListener('change', () => {
    if (!phone() && !ST.fs) return;
    if (ST.mini) return;
    // shrinking into the picture-in-picture window (or the app going to the background) is not the phone turning
    if (document.hidden || document.documentElement.classList.contains('gt-pip')) return;
    if (mq.matches && ST.playing && !ST.fs && 'ontouchstart' in window) setFS(true);
    else if (!mq.matches && ST.fs && !document.fullscreenElement) setFS(false);
  });
  // opened with the phone already sideways: full screen from the start (no turn comes to switch it on)
  setTimeout(() => { if (mq.matches && phone() && 'ontouchstart' in window && ST.playing && !ST.fs && !ST.mini && !document.hidden && !document.documentElement.classList.contains('gt-pip')) setFS(true); }, 60);
})();
