'use strict';
/* Home: the Genre TV row, a channel for every genre (yours first, then the one you were last on), just above Made for you.
   A channel you've been watching shows what's on it now; the rest show the genre's own frame. */
(function () {
  if (typeof mfyShelf !== 'function') return;
  const st = () => { try { return JSON.parse(localStorage.getItem('gt.tv.v1') || '{}') || {}; } catch (e) { return {}; } };
  function tvTile(g, q) {
    const cur = q && Date.now() - q.at < 12 * 3600e3 && q.cur && vid(q.cur), pic = cur ? cur.id : ART[g.id];
    const line = cur ? `Now on: ${esc(cur.t)}` : 'Press play and it keeps going';
    return `<a class="tvt" href="watch.html?list=tv-${g.id}" style="--tv:${g.hue || g.color}" aria-label="${esc(g.name)} TV${cur ? ', now on ' + esc(cur.t) : ''}">`
      + `<span class="th">${pic ? `<img src="${img(pic)}" alt="" loading="lazy">` : ''}<span class="pl">${I('play', 1)}</span>${cur ? '<span class="oa"><i></i>On air</span>' : ''}</span>`
      + `<b><i></i>${esc(g.name)}</b><small>${line}</small></a>`;
  }
  function tvShelf() {
    const gs = [...GENRES.filter(g => S.follow.has(g.id)), ...GENRES.filter(g => !S.follow.has(g.id))], q = st();
    // the channel you were last on comes first
    gs.sort((a, b) => ((q[b.id] && q[b.id].at) || 0) - ((q[a.id] && q[a.id].at) || 0) || (S.follow.has(b.id) - S.follow.has(a.id)));
    return `<section class="sec col">${sh('Genre TV', { sub: 'One channel per genre, a different creator each time' })}<div class="plg tvg" style="--k:${Math.max(3, Math.min(5, gs.length))}">${gs.map(g => tvTile(g, q[g.id])).join('')}</div></section>`;
  }
  const _m = mfyShelf;
  mfyShelf = function () { return tvShelf() + _m(); };   // eslint-disable-line no-global-assign
  const css = document.createElement('style');
  css.textContent = `
.tvg{grid-template-columns:none;grid-auto-flow:column;grid-auto-columns:calc((100% - (var(--k) - 1) * var(--gap)) / var(--k));overflow-x:auto;scrollbar-width:none}
.tvg::-webkit-scrollbar{display:none}
.tvt{display:block;color:inherit;text-decoration:none;min-width:0}
.tvt .th{position:relative;display:block;aspect-ratio:16/9;border-radius:12px;overflow:hidden;background:#141414}
.tvt img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;transition:transform .5s cubic-bezier(.2,.7,.2,1)}
.tvt .pl{position:absolute;right:10px;bottom:10px;width:36px;height:36px;border-radius:50%;background:rgba(0,0,0,.6);color:#fff;display:grid;place-items:center;backdrop-filter:blur(8px)}
.tvt .pl svg{width:16px;height:16px;margin-left:2px}
.tvt .oa{position:absolute;left:10px;top:10px;display:inline-flex;align-items:center;gap:6px;padding:4px 9px 4px 8px;border-radius:6px;background:rgba(0,0,0,.66);color:#fff;font-size:11px;line-height:14px;font-weight:700;letter-spacing:.03em;backdrop-filter:blur(8px)}
.tvt .oa i{width:7px;height:7px;border-radius:50%;background:var(--tv);animation:tvoa 2.4s ease-in-out infinite}
@keyframes tvoa{50%{opacity:.35}}
@media (prefers-reduced-motion:reduce){.tvt .oa i{animation:none}}
.tvt b{display:flex;align-items:center;gap:8px;margin-top:10px;font-size:16px;line-height:22px;font-weight:700}
.tvt b i{width:8px;height:8px;border-radius:50%;background:var(--tv);flex:none}
.tvt small{display:block;margin-top:2px;font-size:13px;line-height:18px;color:var(--muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
@media (hover:hover){.tvt:hover img{transform:scale(1.04)}}
.tvt:focus-visible{outline:none}.tvt:focus-visible .th{outline:2px solid #fff;outline-offset:2px}
@media (max-width:720px){.tvg{grid-auto-columns:72%}}`;
  document.head.appendChild(css);
})();
