'use strict';
/* genretube Music: Studio (approved board design-lab/music/makers.html). The tab between Listen Now and Search: music you
   make. This file is only the page and its shelves; each tool is in its own file and plugs in with GTStudio.add().

   GTStudio.add(id, { shelf, order, render(el, tok) })   a piece of the Studio page. shelf is one of SHELVES below;
       render fills el (its own box on that shelf) and may be async. tok: pass to GTMusic.live(tok) before writing late.
   GTStudio.page(k, title, fn)    a Studio page at #st-<k>/... ; fn(tok, el, args) as GTMusic.page. The Studio tab stays lit.
   GTStudio.data(id)              this tool's saved object, inside Music's own state (ST.studio[id]), so backups and
                                  device sync carry it. Change it, then GTStudio.save().
   GTStudio.shelf(title, sub)     the shelf heading markup, as Listen Now's. */
(function () {
  const M = window.GTMusic; if (!M || !M.page) return;
  const { ST, save, esc } = M;
  // in page order: the top card (your day), then the board's shelves
  const SHELVES = [['top', ''], ['recipes', 'Your recipes'], ['play', 'Play'], ['make', 'Make something'], ['runs', 'Your runs'], ['day', 'On this day']];
  const PARTS = [];
  ST.studio = ST.studio || {};
  const S = window.GTStudio = {
    add(id, o) { const i = PARTS.findIndex(p => p.id === id); if (i >= 0) PARTS.splice(i, 1); PARTS.push(Object.assign({ id, order: 50 }, o)); },
    page(k, title, fn) { M.page('st-' + k, title, fn); },
    data(id) { ST.studio = ST.studio || {}; return ST.studio[id] || (ST.studio[id] = {}); },
    save() { save(); },
    shelf: (t, sub) => `<div class="sh"><h2>${esc(t)}</h2></div>${sub ? `<p class="shp">${esc(sub)}</p>` : ''}`,
    shelves: SHELVES.map(s => s[0]),
  };

  function page(tok, main) {
    main.classList.add('st8');
    main.innerHTML = `<div class="st-hd"><h1>Studio</h1><p>Music you make. Fresh every day.</p></div>`
      + SHELVES.map(([k, t]) => `<section class="st-shelf" data-shelf="${k}" hidden>${t ? S.shelf(t) : ''}<div class="st-in"></div></section>`).join('');
    for (const [k] of SHELVES) {
      const sec = main.querySelector(`[data-shelf="${k}"]`), box = sec.querySelector('.st-in');
      const parts = PARTS.filter(p => p.shelf === k).sort((a, b) => a.order - b.order);
      if (!parts.length) continue;
      sec.hidden = false;
      for (const p of parts) {
        const el = document.createElement('div'); el.className = 'st-part'; el.dataset.part = p.id; box.appendChild(el);
        try { const r = p.render(el, tok); if (r && r.catch) r.catch(e => console.warn('studio', p.id, e)); } catch (e) { console.warn('studio', p.id, e); }
      }
    }
    // a shelf whose parts all came up empty leaves the page
    setTimeout(() => { if (!M.live(tok)) return; main.querySelectorAll('.st-shelf').forEach(s => { if (!s.hidden && ![...s.querySelectorAll('.st-part')].some(p => p.childElementCount || p.textContent.trim())) s.hidden = true; }); }, 2500);
  }
  M.page('studio', 'Studio', page);
  if (/^#(studio|st-)/.test(location.hash)) setTimeout(() => M.render(), 0);   // opened straight there: draw once the tools are in
})();
