/* "Which account?": one Google sign-in can hold several YouTube channels, and a phone can hold several Google
   accounts. Shown right after signing in when there is more than one, and from Settings. The engine (gt-native.js,
   GTSignIn) reads the list and keeps the choice; this file only draws it.
   GTAccount.pick(list, now) -> Promise of an account, 'add' (another Google account) or null (closed) */
(() => {
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const CSS = `
.yac{position:fixed;inset:0;z-index:2147482000;font-family:"Inter",system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;color:#fff;-webkit-tap-highlight-color:transparent}
.yac-b{position:absolute;inset:0;background:rgba(0,0,0,.62);opacity:0;transition:opacity .3s}
.yac-s{position:absolute;left:0;right:0;bottom:0;max-width:560px;margin:0 auto;max-height:84%;display:flex;flex-direction:column;background:#121214;border-radius:26px 26px 0 0;padding:10px 0 calc(16px + env(safe-area-inset-bottom,0px));transform:translateY(102%);transition:transform .45s cubic-bezier(.2,.8,.2,1)}
.yac.on .yac-b{opacity:1}.yac.on .yac-s{transform:none}
.yac-h{width:36px;height:4px;border-radius:9px;background:rgba(255,255,255,.22);margin:0 auto 18px;flex:none}
.yac h2{margin:0 22px;font-size:22px;line-height:1.2;font-weight:750;letter-spacing:-.02em}
.yac p{margin:6px 22px 14px;font-size:14px;line-height:1.4;color:rgba(255,255,255,.58)}
.yac-l{overflow:auto;overscroll-behavior:contain;min-height:0}
.yac-g{padding:14px 22px 4px;font-size:12.5px;font-weight:600;color:rgba(255,255,255,.46);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.yac button{display:flex;align-items:center;gap:14px;width:100%;min-height:66px;padding:9px 22px;border:0;background:none;color:inherit;font:inherit;text-align:left}
.yac button:active{background:rgba(255,255,255,.06)}
.yac-a{width:44px;height:44px;border-radius:50%;flex:none;background:#26262a;display:grid;place-items:center;overflow:hidden;font-size:17px;font-weight:700}
.yac-a img{width:100%;height:100%;object-fit:cover;display:block}
.yac-a svg{width:20px;height:20px}
.yac-t{flex:1;min-width:0}
.yac-t b,.yac-t small{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.yac-t b{font-size:16px;line-height:1.3;font-weight:650}
.yac-t small{margin-top:2px;font-size:13.5px;line-height:1.3;color:rgba(255,255,255,.55)}
.yac-k{width:22px;height:22px;flex:none}
/* the laptop: a dialog in the middle of the window, not a sheet from its edge */
.yac.pc .yac-s{left:50%;right:auto;bottom:auto;top:50%;width:min(440px,calc(100% - 48px));max-height:min(620px,calc(100% - 80px));border-radius:22px;padding:26px 0 12px;box-shadow:0 0 0 1px rgba(255,255,255,.09),0 30px 80px rgba(0,0,0,.6);opacity:0;transform:translate(-50%,-47%) scale(.97);transition:transform .32s cubic-bezier(.2,.8,.2,1),opacity .2s}
.yac.pc.on .yac-s{opacity:1;transform:translate(-50%,-50%)}
.yac.pc .yac-h{display:none}
.yac.pc button{cursor:pointer;min-height:62px;transition:background .15s}
.yac.pc button:hover{background:rgba(255,255,255,.055)}
.yac button:focus-visible{outline:2px solid rgba(255,255,255,.7);outline-offset:-4px;border-radius:14px}
.yac-o{margin-top:6px;border-top:1px solid rgba(255,255,255,.08);padding-top:6px;flex:none}
@media (prefers-reduced-motion:reduce){.yac-b,.yac-s{transition:none}}`;
  const tick = '<svg class="yac-k" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.6 4.6L19 7.5"/></svg>';
  const plus = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>';
  let shut = null;
  function pick(list, now) {
    if (shut) shut(null);
    return new Promise(res => {
      if (!document.getElementById('yac-css')) { const s = document.createElement('style'); s.id = 'yac-css'; s.textContent = CSS; document.head.appendChild(s); }
      const groups = new Set(list.map(a => a.g || '')).size > 1;
      let g = null;
      const rows = list.map((a, i) => {
        const on = !!now && a.u === now.u && a.p === now.p, head = groups && a.g && a.g !== g ? `<div class="yac-g">${esc(a.g)}</div>` : '';
        g = a.g;
        return `${head}<button data-i="${i}"${on ? ' aria-current="true"' : ''}><span class="yac-a">${a.av ? `<img src="${esc(a.av)}" alt="">` : esc((a.n || '?').slice(0, 1).toUpperCase())}</span><span class="yac-t"><b>${esc(a.n)}</b><small>${esc(a.h || 'No channel')}</small></span>${on ? tick : ''}</button>`;
      }).join('');
      const pc = !!window.GT_DESKTOP, el = document.createElement('div'); el.className = pc ? 'yac pc' : 'yac';
      el.innerHTML = `<div class="yac-b"></div><div class="yac-s" role="dialog" aria-modal="true" aria-label="Which account?"><div class="yac-h"></div><h2>Which account?</h2><p>You can change it later in Settings.</p><div class="yac-l">${rows}</div><div class="yac-o"><button data-i="add"><span class="yac-a">${plus}</span><span class="yac-t"><b>Use another Google account</b></span></button></div></div>`;
      const back0 = window.GT_BACK, back = () => { shut(null); return true; };
      shut = v => {
        shut = null; el.classList.remove('on'); setTimeout(() => el.remove(), 420);
        if (window.GT_BACK === back) window.GT_BACK = back0;
        removeEventListener('keydown', keys, true);
        res(v);
      };
      window.GT_BACK = back;   // Back closes it first
      // a keyboard: Escape closes it, the arrows go through the accounts, and nothing reaches the page behind it
      const keys = e => {
        if (!shut || !/^(Escape|ArrowDown|ArrowUp|Tab|Enter| )$/.test(e.key)) { if (pc) e.stopPropagation(); return; }
        e.stopPropagation(); if (e.key === 'Enter' || e.key === ' ') return;
        e.preventDefault(); if (e.key === 'Escape') { shut(null); return; }
        const l = [...el.querySelectorAll('button')], n = l.length, i = l.indexOf(document.activeElement), up = e.key === 'ArrowUp' || (e.key === 'Tab' && e.shiftKey);
        l[(i < 0 ? (up ? n - 1 : 0) : i + (up ? n - 1 : 1)) % n].focus();
      };
      addEventListener('keydown', keys, true);
      el.addEventListener('click', e => {
        const b = e.target.closest('[data-i]');
        if (b && shut) shut(b.dataset.i === 'add' ? 'add' : list[+b.dataset.i]);
        else if (e.target.classList.contains('yac-b') && shut) shut(null);
      });
      document.body.appendChild(el);
      requestAnimationFrame(() => requestAnimationFrame(() => el.classList.add('on')));
    });
  }
  window.GTAccount = { pick };
})();
