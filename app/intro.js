/* The opening animation: the website's prism intro (site/index.html .prism), played over Home on a cold start.
   The app opens home.html?intro=1 only when it is launched fresh; Home loads underneath and shows when this fades.
   Every moving part is its own layer animated only by transform and opacity, so the GPU runs it on its own thread:
   Home's scripts load at the same moment and would make an SVG animation stutter. */
(function () {
  if (!/[?&]intro=1/.test(location.search)) return;
  // Settings > Open the app on: only on a cold start (the app opens home.html?intro=1 only when launched fresh), never
  // when Home is opened from inside the app
  try {
    var go = { feed: 'feed.html', genres: 'index.html#genres', following: 'following.html', music: 'music.html' }[((JSON.parse(localStorage.getItem('gt.app.v1') || 'null') || {}).set || {}).start];
    if (go) { document.documentElement.style.background = '#000'; location.replace(go); return; }
  } catch (e) { }
  try { history.replaceState(history.state, '', location.pathname + location.hash); } catch (e) { }
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  var B = 512, pct = function (v) { return (v / B * 100).toFixed(3) + '%'; };
  var OX = pct(236), OY = pct(256);
  var css = '#gtintro{position:fixed;inset:0;z-index:2147483000;background:#000;display:grid;place-items:center;will-change:opacity;animation:gtiOut .26s 2.08s cubic-bezier(.4,0,.2,1) forwards;contain:strict}'
    + '@keyframes gtiOut{to{opacity:0;visibility:hidden}}'
    + '#gtintro .pw{position:relative;width:42vmin;max-width:220px;aspect-ratio:1;will-change:transform,opacity;animation:gtiShrink .2s 1.88s cubic-bezier(.4,0,1,1) forwards}'
    // the logo leaves first, then the black lifts: the logo never sits over Home
    + '@keyframes gtiShrink{to{transform:scale(.9);opacity:0}}'
    + '#gtintro .l{position:absolute;inset:0;will-change:transform,opacity;backface-visibility:hidden}'
    + '#gtintro .l svg{position:absolute;inset:0;width:100%;height:100%;overflow:visible}'
    + '#gtintro .glow{inset:20% -10% 20% 45%;background:radial-gradient(closest-side,rgba(62,166,255,.55),rgba(232,105,74,.25) 60%,transparent);filter:blur(28px);opacity:0;animation:gtiGlow 1s 1.1s cubic-bezier(.2,.7,.1,1) forwards}'
    + '@keyframes gtiGlow{to{opacity:.55}}'
    + '#gtintro .tri{transform-origin:' + pct(150) + ' ' + OY + ';opacity:0;transform:scale(.6);animation:gtiTri .65s .1s cubic-bezier(.34,1.45,.5,1) forwards}'
    + '@keyframes gtiTri{to{opacity:1;transform:scale(1)}}'
    // the ray: x -160..100, y 251..261 of the 512 box
    + '#gtintro .ray{left:' + pct(-160) + ';width:' + pct(260) + ';top:' + pct(251) + ';height:' + pct(10) + ';right:auto;bottom:auto;border-radius:99px;background:linear-gradient(90deg,rgba(255,255,255,0),rgba(255,255,255,.85));transform-origin:0 50%;transform:scaleX(0);animation:gtiRay .5s .38s cubic-bezier(.2,.7,.1,1) forwards}'
    + '@keyframes gtiRay{to{transform:scaleX(1)}}'
    + '#gtintro .w{transform-origin:' + OX + ' ' + OY + ';transform:rotate(var(--a0)) scaleX(0);animation:gtiFan 1.05s .7s cubic-bezier(.65,0,.2,1) forwards}'
    + '@keyframes gtiFan{0%{transform:rotate(var(--a0)) scaleX(0)}40%{transform:rotate(var(--a0)) scaleX(1)}100%{transform:rotate(0deg) scaleX(1)}}'
    + '#gtintro .flash{left:' + pct(180) + ';top:' + pct(196) + ';width:' + pct(120) + ';height:' + pct(120) + ';right:auto;bottom:auto;border-radius:50%;background:radial-gradient(closest-side,#fff,rgba(255,255,255,0));opacity:0;transform:scale(.3);animation:gtiFlash .85s .74s ease-out forwards}'
    + '@keyframes gtiFlash{0%{opacity:0;transform:scale(.3)}25%{opacity:1}100%{opacity:0;transform:scale(2.4)}}';
  var R = 215, rad = function (a) { return a * Math.PI / 180; };
  var pt = function (a) { return (236 + R * Math.cos(rad(a))).toFixed(1) + ' ' + (256 + R * Math.sin(rad(a))).toFixed(1); };
  var wedgeD = function (a0, a1) { return 'M236 256 L' + pt(a0) + ' A215 215 0 0 1 ' + pt(a1) + ' Z'; };
  var svg = function (inner) { return '<svg viewBox="0 0 512 512">' + inner + '</svg>'; };
  // each colour fades in from the tip, like the website's mask
  var wedge = function (i, a0, a1, c, rot) {
    return '<div class="l w" style="--a0:' + rot + 'deg">' + svg('<defs><radialGradient id="gti' + i + '" gradientUnits="userSpaceOnUse" cx="236" cy="256" r="215">'
      + '<stop offset="0" stop-color="' + c + '" stop-opacity=".25"/><stop offset=".48" stop-color="' + c + '"/></radialGradient></defs>'
      + '<path fill="url(#gti' + i + ')" d="' + wedgeD(a0, a1) + '"/>') + '</div>';
  };
  var html = '<div class="pw"><div class="l glow"></div>'
    + '<div class="l ray"></div>'
    + wedge(1, -30, -15, '#3EA6FF', 22.5) + wedge(2, -15, 0, '#2BB3A6', 7.5) + wedge(3, 0, 15, '#E8B04A', -7.5) + wedge(4, 15, 30, '#E8694A', -22.5)
    + '<div class="l w" style="--a0:0deg">' + svg('<defs><linearGradient id="gtiW" gradientUnits="userSpaceOnUse" x1="236" y1="0" x2="345" y2="0"><stop offset="0" stop-color="#fff" stop-opacity=".95"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient></defs>'
      + '<path fill="url(#gtiW)" d="' + wedgeD(-30, 30) + '"/>') + '</div>'
    + '<div class="l tri">' + svg('<polygon points="84,160 84,352 222,256" fill="#fff" stroke="#fff" stroke-width="40" stroke-linejoin="round"/>') + '</div>'
    + '<div class="l flash"></div></div>';
  var st = document.createElement('style'); st.textContent = css;
  var el = document.createElement('div'); el.id = 'gtintro'; el.setAttribute('aria-hidden', 'true'); el.innerHTML = html;
  var root = document.documentElement; root.appendChild(st); root.appendChild(el);
  setTimeout(function () { el.remove(); st.remove(); }, 2400);
})();
