/* Every scene on this page moves by itself and keeps moving while you touch it: a push only adds to its speed.
   Nothing follows the scroll, and a sideways push never holds the page. */
(() => {
'use strict';
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const still = matchMedia('(prefers-reduced-motion:reduce)').matches, mod = (a, n) => ((a % n) + n) % n;
const ss = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
const EL = (h) => { const t = document.createElement('template'); t.innerHTML = h.trim(); return t.content.firstChild; };

/* one clock; only scenes on screen get it */
const L = []; let raf = 0, last = 0;
const tick = now => { raf = 0; const d = Math.min(.05, last ? (now - last) / 1000 : .016); last = now; let any = 0; for (const s of L) if (s.on) { any = 1; s.fn(d, now / 1000); } if (any) raf = requestAnimationFrame(tick); else last = 0; };
const io = new IntersectionObserver(es => { for (const e of es) for (const s of L) if (s.el === e.target) { s.on = e.isIntersecting; if (s.see) s.see(s.on); } if (!raf) raf = requestAnimationFrame(tick); }, { rootMargin: '60px' });
const live = (el, fn, see) => { L.push({ el, fn, see, on: false }); io.observe(el); };

/* a sideways push. The scene never waits for the finger. */
function push(el, on) {
  let id = null, x = 0, y = 0, go = false, v = 0, tm = 0;
  el.addEventListener('pointerdown', e => { if (e.button) return; id = e.pointerId; x = e.clientX; y = e.clientY; go = false; v = 0; tm = e.timeStamp; });
  el.addEventListener('pointermove', e => { if (e.pointerId !== id) return; const dx = e.clientX - x; if (!go && Math.abs(dx) < 7) return; if (!go) { go = true; try { el.setPointerCapture(id); } catch (_) {} } const dt = Math.max(1, e.timeStamp - tm); v = v * .6 + (dx / dt) * .4; tm = e.timeStamp; x = e.clientX; on(dx, 0); });
  const end = e => { if (e.pointerId !== id) return; id = null; if (go && e.timeStamp - tm < 90) on(0, v * 1000); };
  el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end); el.addEventListener('dragstart', e => e.preventDefault());
}
/* a carousel's place: slow when something is in front, quick in between, never at rest */
function drift(period) {
  const s0 = 1 / (period * .447); let x = 0, v = 0, goal = null;
  return { get x() { return x; }, add(d) { x += d; goal = null; }, fling(u) { v = Math.max(-5, Math.min(5, u)); }, to(k, n) { let g = Math.floor(x + .35); while (mod(g, n) !== k || g < x + .12) g++; goal = g; },
    step(d) { const s = Math.sin(Math.PI * x); if (goal != null) { x += (goal - x) * Math.min(1, d * 4.2) + d * .06; if (goal - x < .02) goal = null; } else x += s0 * (.1 + 1.9 * s * s) * d + v * d; v *= Math.exp(-d * 3.2); return x; } };
}
/* the light behind a scene: two layers that take turns, so only their opacity moves */
function glow(sec) { const g = [0, 1].map(() => { const e = EL('<i class="glw" aria-hidden="true"></i>'); sec.prepend(e); return e; }); let a = 0; return (x, y) => { a ^= 1; g[a].style.setProperty('--c1', x); g[a].style.setProperty('--c2', y); g[a].classList.toggle('on', true); g[a ^ 1].classList.toggle('on', false); }; }
const pick = (list, k) => list.forEach((e, i) => e.classList.toggle('on', i === k));

/* ---------- the top bar, the dock, things that rise in ---------- */
{
  const nav = $('#nav'), dock = $('#dock'), S = { hero: true, ins: false }; const set = () => { nav.classList.toggle('on', !S.hero); dock.classList.toggle('on', !S.hero && !S.ins); };
  new IntersectionObserver(e => { S.hero = e[0].isIntersecting; set(); }, { threshold: .12 }).observe($('.hero'));
  new IntersectionObserver(e => { S.ins = e[0].isIntersecting || e[0].boundingClientRect.top < 0; set(); }, { rootMargin: '0px 0px -40% 0px' }).observe($('#install'));
  const r = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('vis'); r.unobserve(e.target); } }), { rootMargin: '0px 0px -8% 0px' }); $$('.rv').forEach(e => r.observe(e));
}

/* ---------- the genre wall ---------- */
{
  const G = [['history', 'History', '#B4532F'], ['computing', 'Computing', '#2F5D8A'], ['engineering', 'Engineering & Making', '#5B6B2E'], ['essays', 'Video Essays', '#7A3B6E'], ['comedy', 'Comedy', '#A33B4C'], ['science', 'Science', '#1F7A72'], ['ideas', 'Ideas', '#8A6A1F'], ['games', 'Games', '#3D4FA0'], ['docs', 'Documentaries', '#5E4A3A'], ['food', 'Food & cooking', '#9A5A2B'], ['outdoors', 'Outdoors & travel', '#3F6E4E'], ['music', 'Music', '#7A2F4A'], ['sports', 'Sports', '#2F6A8A'], ['plants', 'Plants & gardening', '#4C7A2F'], ['art', 'Art & design', '#8A4F7D'], ['health', 'Health & fitness', '#3F7A6A'], ['money', 'Money & business', '#7A7A2F'], ['learn', 'Languages & learning', '#4A5AA0'], ['home', 'Home & DIY', '#7A5A3A'], ['cars', 'Cars & vehicles', '#5A5A6A'], ['animals', 'Animals & pets', '#6A7A3A']];
  $('#pl').innerHTML = [0, 1, 2, 3, 4, 5].map(r => { const h = G.slice(r * 4 % 21).concat(G.slice(0, r * 4 % 21)).slice(0, 12).map(g => `<div class="gt" style="--g:${g[2]}"><img src="img/genres/${g[0]}.webp" alt="" width="480" height="270" loading="lazy" decoding="async"><b>${g[1]}</b></div>`).join(''); return `<div class="wr" style="--d:${74 + r * 11}s">${h}${h}</div>`; }).join('');
}

/* ---------- the check: made-up videos, the app's real reasons. Each one is judged as it reaches the middle ---------- */
{
  const K = $('#ck'), D = [['yawn', 'Sleep marathons', 'The description says AI'], ['g-wave', 'Viewers praise it', 'Comments go into detail', 'Art & design'], ['desperate', 'Mystery bait titles', 'The same title formula, again'], ['mona', 'YouTube labels it “Made with AI”', 'Fourteen uploads a week'], ['g-pearl', 'A clear, written script', 'Far more likes than most', 'Art & design'], ['fruit', 'Titles made to scare', 'Comments call it clickbait'], ['g-wanderer', 'Viewers praise it', 'A clear, written script', 'Video Essays'], ['scream', 'Mystery bait titles', 'Its viewers dislike it']];
  K.innerHTML = D.map((d, i) => `<div class="ct"><img src="img/slop/${d[0]}.webp" alt="" width="960" height="540" ${i > 2 ? 'loading="lazy"' : ''} decoding="async" draggable="false"></div>`).join('');
  $('#cv').innerHTML = D.map(d => `<div class="${d[3] ? 'ok' : 'no'}"><span>${d[1]}</span><span>${d[2]}</span><b>${d[3] ? 'In. ' + d[3] : 'Likely slop'}</b></div>`).join('');
  const it = $$('.ct', K), tx = $$('#cv>div'), N = D.length, m = drift(4.6), cls = (e, c, y) => { if (e.classList.contains(c) !== y) e.classList.toggle(c, y); }; m.add(-.12);
  push(K, (dx, v) => { const u = it[0].offsetWidth * 1.05; if (dx) m.add(-dx / u); if (v) m.fling(-v / u); });
  const put = () => { const T = m.x; for (let i = 0; i < N; i++) { let d = mod(i - T, N); if (d > N / 2) d -= N; const s = it[i].style, n = Math.abs(d), bad = !D[i][3], jd = d < -.035; cls(it[i], 'no', bad && jd);
      const near = n < .46; cls(tx[i], 'r1', near && d < .13); cls(tx[i], 'r2', near && d < .055); cls(tx[i], 'r3', near && jd);
      if (n > 2.2) { s.visibility = 'hidden'; continue; } s.visibility = ''; const k = ss(0, 1, n); s.transform = `translate3d(${(d * 104).toFixed(2)}%,0,0) scale(${(1 - k * .12).toFixed(4)})`; s.opacity = (1 - k * (bad && d < 0 ? .72 : .5)).toFixed(3); } };
  live(K, d => { if (!still) m.step(d); put(); }); if (still) m.add(.2); put();
}

/* ---------- videos: flying through the app ---------- */
{
  const F = $('#fly'), ph = $$('.ph', F), dk = ph.map(p => $('.dk', p)), N = ph.length, cap = $$('#cap>div'), vl = $$('#vl li'), lit = glow($('#videos')), C = [['#1c4fae', '#6b3fa0'], ['#5b2f9a', '#1f7a72'], ['#a8431f', '#8a6a1f'], ['#24527f', '#a8391f'], ['#4a4a58', '#2f5d8a'], ['#146a62', '#1c4fae']], m = drift(3.5); let cur = -1; m.add(.02);
  push(F, (dx, v) => { const u = F.clientWidth < 700 ? 190 : 260; if (dx) m.add(-dx / u); if (v) m.fling(-v / u); });
  $$('#vl button').forEach((b, i) => b.addEventListener('click', () => m.to(i, N)));
  const put = () => { const T = m.x, big = F.clientWidth > 600 || innerWidth >= 900; for (let i = 0; i < N; i++) { let d = mod(i - T, N); if (d > N - 1) d -= N; const s = ph[i].style; let o, z, y, x = 0, r = 0, b;
      if (d < 0) { const p = -d; z = p * 760; y = p * 150; x = 0; o = 1 - ss(.2, .6, p); b = 0; r = -p * 10; } else { z = -d * 230; y = -d * (big ? 108 : 86); o = 1 - ss(3.2, 4.4, d); b = Math.min(.86, d * .34); }
      if (o <= .001) { s.visibility = 'hidden'; continue; } s.visibility = ''; s.opacity = o; s.zIndex = 60 - Math.round(d * 8); s.transform = `translate3d(${x}px,${y}px,${z}px) rotateX(${r}deg)`; dk[i].style.opacity = b; }
    const k = mod(Math.round(T), N); if (k !== cur) { cur = k; pick(cap, k); pick(vl, k); lit(C[k][0], C[k][1]); } };
  live(F, d => { if (!still) m.step(d); put(); }); put();
}

/* ---------- music: one phone, turning; each turn brings another player ---------- */
{
  const S = $('#spw'), sp = $('#sp'), im = $$('.ph img', sp), wd = $$('.bgw span', S), nm = $$('#pn button'), lit = glow($('#music')), m = drift(4.4), C = [['#1f7f96', '#c0672a'], ['#8a1f2c', '#3a1218'], ['#b0701c', '#6b1c1c'], ['#b5521c', '#6f2a14']]; let cur = -1;
  for (let z = -8; z <= 8; z += 2) sp.prepend(EL(`<span class="ed" style="transform:translateZ(${z}px)"></span>`));
  push(S, (dx, v) => { if (dx) m.add(-dx / 420); if (v) m.fling(-v / 420); }); nm.forEach((b, i) => b.addEventListener('click', () => m.to(i, 4)));
  const put = () => { const x = m.x, k = mod(Math.floor(x + .5), 4); sp.style.transform = `rotateX(${3 + Math.sin(x * 6.283) * 3}deg) rotateY(${(-360 * x).toFixed(2)}deg) rotateZ(${(Math.sin(x * 6.283) * 2).toFixed(2)}deg)`; if (k !== cur) { cur = k; pick(im, k); pick(wd, k); pick(nm, k); lit(C[k][0], C[k][1]); } };
  const fit = () => wd.forEach(w => { w.style.fontSize = ''; if (innerWidth < 900) w.style.fontSize = Math.min(118, innerWidth * .93 * parseFloat(getComputedStyle(w).fontSize) / w.offsetWidth) + 'px'; }); fit(); addEventListener('resize', fit, { passive: true }); if (document.fonts) document.fonts.ready.then(fit);
  live(S, d => { if (!still) m.step(d); put(); }); put();
}

/* ---------- the moving row ---------- */
{
  const R = $('#row'), t = $('.rt', R); [...t.children].forEach(e => { const c = e.cloneNode(true); c.setAttribute('aria-hidden', 'true'); t.append(c); });
  let x = 0, v = 0, half = 1; const size = () => half = t.scrollWidth / 2; size(); new ResizeObserver(size).observe(t);
  push(R, (dx, u) => { if (dx) x -= dx; if (u) v = -u; });
  const cs = $$('canvas', t), cx = cs.map(c => c.getContext('2d')), A = new Image(), B = new Image(); A.src = 'lock/rec/starry.webp'; B.src = 'lock/rec/kiss.webp';
  live(R, (d, now) => { if (!still) { x += 38 * d + v * d; v *= Math.exp(-d * 2.6); } t.style.transform = `translate3d(${-mod(x, half)}px,0,0)`; cs.forEach((c, i) => { const b = c.getBoundingClientRect(); if (b.right > -20 && b.left < innerWidth + 20) mix(cx[i], c.width, c.height, still ? 4.5 : now); }); });
  /* Automix, drawn: two songs, their beats lining up, then the fader crossing over */
  const wv = (n, s) => .22 + .78 * Math.abs(Math.sin(n * .37 + s) * Math.cos(n * .113 + s * 2)) * (n % 8 < 1 ? 1 : .72);
  function mix(g, W, H, now) {
    const P = 9, t = now % (P * 2), flip = t >= P, p = (t % P) / P, f = ss(.42, .8, p), al = 1 - ss(.12, .4, p), u = W / 270; g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#000'; g.fillRect(0, 0, W, H); g.scale(u, u);
    const mixc = f < .5 ? '#e8b04a' : '#3ea6ff'; g.fillStyle = '#fff'; g.font = '700 27px Inter'; g.fillText('Automix', 20, 76); g.font = '500 12.5px Inter'; g.fillStyle = '#8b8b91'; g.fillText(p < .4 ? 'Matching the tempo' : p < .8 ? 'Mixing on the beat' : 'Into the next song', 20, 98);
    const deck = (y, im, name, bpm, on, col, off, sd) => { g.globalAlpha = .35 + .65 * on; g.save(); g.beginPath(); g.roundRect(20, y, 58, 58, 12); g.clip(); if (im.complete && im.naturalWidth) g.drawImage(im, 20, y, 58, 58); g.restore(); g.fillStyle = '#fff'; g.font = '650 16px Inter'; g.fillText(name, 92, y + 25); g.fillStyle = '#9a9aa0'; g.font = '500 13px Inter'; g.fillText(bpm.toFixed(0) + ' BPM', 92, y + 45);
      const my = y + 116, sx = now * 62 + off; for (let i = -1; i < 56; i++) { const n = Math.floor(sx / 5) + i, x = i * 5 - (sx % 5), h = 40 * wv(n, sd); g.fillStyle = x < 135 ? col : 'rgba(255,255,255,.26)'; g.fillRect(x, my - h, 3, h * 2); if (mod(n, 8) === 0) { g.fillStyle = 'rgba(255,255,255,.85)'; g.fillRect(x + .5, my - 54, 1.6, 7); g.fillRect(x + .5, my + 47, 1.6, 7); } } g.globalAlpha = 1; };
    const a = ['Night Bus Home', A, 118, 1.3], b = ['Gold Leaf', B, 121, 4.1], [X, Y] = flip ? [b, a] : [a, b], bp = X[2] + (Y[2] - X[2]) * ss(.12, .4, p);
    deck(128, X[1], X[0], bp, 1 - f, flip ? '#3ea6ff' : '#e8b04a', 0, X[3]); deck(326, Y[1], Y[0], Y[2], .25 + f * .75, flip ? '#e8b04a' : '#3ea6ff', al * 19, Y[3]);
    g.fillStyle = '#fff'; g.fillRect(134, 188, 2, 112); g.fillRect(134, 386, 2, 112); g.fillStyle = 'rgba(255,255,255,.2)'; g.beginPath(); g.roundRect(40, 543, 190, 4, 2); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(40 + 190 * f, 545, 11, 0, 7); g.fill(); g.fillStyle = mixc;
  }
}

/* ---------- lock screens ---------- */
{
  const R = $('#rg'), rr = $('.rr', R), lit = glow($('#lock')), ln = $('#ln'), LK = [['poster', 'Poster', '#a8443c', '#2f5d6b'], ['depth', 'Depth', '#7d8aa3', '#3d3a55'], ['words', 'Words first', '#2f56a8', '#6b7a35'], ['vinyl', 'Record', '#37577a', '#5a5348'], ['glass', 'Glass', '#b08a24', '#6b3f5e'], ['side', 'Clock on the side', '#a8391f', '#1f3f6b'], ['quiet', 'Quiet', '#2a2a30', '#1a1a1e'], ['today', 'Today', '#3f8278', '#2d5a63'], ['mine', 'Your own', '#b0406b', '#b8902f']], N = LK.length, st = 360 / N, m = drift(3.3);
  rr.innerHTML = LK.map(l => `<div class="lk"><img src="lock/rec/p-${l[0]}.webp" alt="" width="540" height="1200" loading="lazy" decoding="async"><video muted loop playsinline preload="none" tabindex="-1"></video><i class="dk"></i></div>`).join(''); ln.innerHTML = LK.map(l => `<span>${l[1]}</span>`).join('');
  const it = $$('.lk', rr), vs = it.map(e => $('video', e)), dk = it.map(e => $('.dk', e)), nm = $$('span', ln), on = Array(N).fill(false); let cur = -1, r = 400; const size = () => r = it[0].offsetWidth * 1.56; size(); addEventListener('resize', size, { passive: true });
  push(R, (dx, v) => { const u = r * .66; if (dx) m.add(-dx / u); if (v) m.fling(-v / u); });
  const play = (i, y) => { if (on[i] === y) return; on[i] = y; const v = vs[i]; if (y) { if (!v.src) v.src = `lock/rec/${LK[i][0]}.mp4`; const p = v.play(); if (p) p.catch(() => {}); } else v.pause(); };
  const put = () => { const T = m.x; for (let i = 0; i < N; i++) { let d = mod(i - T, N); if (d > N / 2) d -= N; const a = d * st, c = Math.cos(a * Math.PI / 180), s = it[i].style; if (c < .02) { s.visibility = 'hidden'; if (!still) play(i, false); continue; } s.visibility = ''; s.transform = `translateZ(${-r}px) rotateY(${a.toFixed(2)}deg) translateZ(${r}px)`; s.zIndex = Math.round(c * 50); dk[i].style.opacity = ((1 - c) * 1.15).toFixed(3); if (!still) play(i, Math.abs(d) < 1.45); }
    const k = mod(Math.round(T), N); if (k !== cur) { cur = k; pick(nm, k); lit(LK[k][2], LK[k][3]); } };
  live(R, d => { if (!still) m.step(d); put(); }, y => { if (!y) for (let i = 0; i < N; i++) play(i, false); }); put();
}

/* ---------- everything else, going by, taken from the full list ---------- */
{
  const n = $$('.lst b').map(b => b.textContent), k = Math.ceil(n.length / 3); $('#tk').innerHTML = [0, 1, 2].map(i => { const h = n.slice(i * k, i * k + k).map(t => `<span>${t}</span>`).join(''); const l = n.slice(i * k, i * k + k).length % 2 ? h : h; return `<div style="--d:${64 + i * 12}s">${l}${l}</div>`; }).join('');
}

/* ---------- install ---------- */
{
  const P = $('#inst'), sc = $$('.ascr', P), stp = $$('#steps .step'), sw = $('#sw'), dlg = $('#dlg'); let seen = false, wake = null;
  const show = (i, s) => { pick(sc, i); stp.forEach((e, k) => { e.classList.toggle('on', k === s); e.classList.toggle('past', k < s); }); };
  if (still) show(3, 2); else { new IntersectionObserver(e => { seen = e[0].isIntersecting; if (seen && wake) { wake(); wake = null; } }).observe(P);
    const w = async ms => { await new Promise(r => setTimeout(r, ms)); if (!seen) await new Promise(r => wake = r); };
    (async () => { for (;;) { sw.classList.remove('on'); dlg.classList.remove('go'); show(0, 0); await w(2600); show(1, 1); await w(1100); sw.classList.add('on'); await w(1500); show(2, 2); await w(1500); dlg.classList.add('go'); await w(1700); show(3, 2); await w(2200); } })(); }
}
})();
