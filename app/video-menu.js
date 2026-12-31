'use strict';
/* genretube Video: Play next, Add to queue and Save to playlist in the ⋮ menus of the Feed and Following, the same
   actions Home's menu has. Every change is read from the library, made and saved in one go, so nothing another page
   saved meanwhile is lost. The page keeps its own sheet: mount() gets how to show and close it, and what a video is. */
window.GTVM = (function () {
  const K = 'gt.app.v1';
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const P = {
    next: '<path d="M6 5.5 15 12l-9 6.5zM18 5.5v13"/>', queue: '<path d="M4 6.5h16M4 11.5h16M4 16.5h8M15.5 14.5v6l5-3z"/>',
    x: '<path d="M6 6l12 12M18 6 6 18"/>', pl: '<path d="M4 6.5h11M4 11.5h11M4 16.5h7M17.5 14v6.5M14.25 17.25h6.5"/>',
    list: '<path d="M8 6h12M8 12h12M8 18h12"/><circle cx="4" cy="6" r=".8" fill="currentColor"/><circle cx="4" cy="12" r=".8" fill="currentColor"/><circle cx="4" cy="18" r=".8" fill="currentColor"/>',
    check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>', plus: '<path d="M12 5v14M5 12h14"/>' };
  const I = k => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${P[k]}</svg>`;
  const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
  const lib = () => {
    let s = null; try { s = JSON.parse(localStorage.getItem(K) || 'null'); } catch (e) { s = null; }
    if (!s || s.v !== 2) s = { v: 2, fol: [], lvl: {}, gfol: [], sfol: [], mut: [], mutW: [], ni: [], rec: [], hist: [], hpause: 0, later: [], fav: [], pls: [], dl: [], notes: [], vx: {}, custom: [], set: {} };
    ['q', 'later', 'fav', 'pls'].forEach(k => { if (!Array.isArray(s[k])) s[k] = []; }); s.vx = s.vx || {};
    return s;
  };
  const sec = d => typeof d === 'number' ? d : String(d || '').split(':').reduce((a, x) => a * 60 + (+x || 0), 0);

  // o: {sheet, show(html), close(), snack(text, undo), video(id) -> {id, t, ch, cid, av, dur, views, pub, g, s, cat}, changed(library)}
  function mount(o) {
    const save = s => { try { (window.gtStore ? gtStore.set : (k, v) => localStorage.setItem(k, v))(K, JSON.stringify(s)); } catch (e) { /* full: gtStore says so */ } o.changed(s); };
    // a video the catalog doesn't have: what Watch and the You page need to show it
    const keep = (s, id) => { const v = o.video(id); if (v && !v.cat && v.t && !s.vx[id]) s.vx[id] = { id, t: v.t, cid: v.cid, ch: v.ch, av: v.av, dur: sec(v.dur), views: v.views, pub: v.pub, g: v.g, s: v.s }; };
    const listOf = (s, k) => k === 'later' ? s.later : k === 'fav' ? s.fav : (s.pls.find(p => p.id === k) || {}).v;
    const row = (a, ic, t, id) => `<button class="it" data-vq="${a}" data-id="${esc(id)}">${I(ic)}<span class="tx">${t}</span></button>`;
    const queueRows = id => row('next', 'next', 'Play next', id) + (lib().q.includes(id) ? row('drop', 'x', 'Remove from queue', id) : row('add', 'queue', 'Add to queue', id));
    const listRow = id => row('lists', 'pl', 'Save to playlist…', id);
    const head = (t, p) => `<div class="shd"><div class="t"><h3>${t}</h3><p>${esc(p)}</p></div></div>`;
    function lists(id) {
      const s = lib(), v = o.video(id) || {};
      const all = [{ id: 'later', n: 'Watch later', v: s.later }, { id: 'fav', n: 'Liked videos', v: s.fav }, ...s.pls.filter(p => p && p.id && p.n && !p.sys)];
      o.show(head('Save to playlist', v.t) + '<div class="vm-l">' + all.map(p => `<button class="it" role="checkbox" aria-checked="${(p.v || []).includes(id)}" data-vq="flip" data-pl="${esc(p.id)}" data-id="${esc(id)}">${I('list')}<span class="tx">${esc(p.n)}<small>${plural((p.v || []).length, 'video')}</small></span><span class="chkb">${I('check')}</span></button>`).join('') + '</div>'
        + `<button class="it vm-n" data-vq="name" data-id="${esc(id)}">${I('plus')}<span class="tx">New playlist</span></button>`);
    }
    function make(id) {
      const i = o.sheet.querySelector('#vmn'), n = ((i && i.value) || '').trim() || 'My playlist', s = lib(), p = { id: 'p' + Date.now(), n, v: [id] };
      keep(s, id); s.pls.push(p); save(s); o.close();
      o.snack(`Made “${n}”`, () => { const u = lib(); u.pls = u.pls.filter(x => x.id !== p.id); save(u); });
    }
    const setQ = q => { const s = lib(); s.q = q; save(s); };
    o.sheet.addEventListener('click', e => {
      const b = e.target.closest('[data-vq]'); if (!b) return;
      e.stopPropagation();
      const a = b.dataset.vq, id = b.dataset.id;
      if (a === 'lists') { lists(id); return; }
      if (a === 'name') {
        o.show(head('New playlist', 'The video goes in first.') + `<label class="field">${I('plus')}<input id="vmn" data-id="${esc(id)}" placeholder="Playlist name" autocomplete="off" enterkeyhint="done"></label><div class="sft"><button class="btn" data-vq="lists" data-id="${esc(id)}">Back</button><button class="btn w" data-vq="make" data-id="${esc(id)}">Save</button></div>`);
        const i = o.sheet.querySelector('#vmn'); if (i) i.focus({ preventScroll: true });
        return;
      }
      if (a === 'make') { make(id); return; }
      const s = lib();
      if (a === 'flip') {
        const l = listOf(s, b.dataset.pl); if (!l) return;
        const i = l.indexOf(id); if (i >= 0) l.splice(i, 1); else if (b.dataset.pl === 'later') l.unshift(id); else l.push(id);
        keep(s, id); save(s);
        b.setAttribute('aria-checked', i < 0); b.querySelector('small').textContent = plural(l.length, 'video');
        return;
      }
      const was = s.q.slice(), rest = was.filter(x => x !== id);
      s.q = a === 'next' ? [id, ...rest] : a === 'add' ? [...rest, id] : rest;
      if (a !== 'drop') keep(s, id);
      save(s); o.close();
      o.snack(a === 'next' ? 'First in your queue' : a === 'add' ? `Added to your queue · ${s.q.length}` : 'Removed from queue', () => setQ(was));
    });
    o.sheet.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.id === 'vmn') { e.preventDefault(); make(e.target.dataset.id); } });
    // another page saved the library: this one takes it in, or its next save would put the older lists back
    addEventListener('storage', e => { if (e.key !== K || !e.newValue) return; let s = null; try { s = JSON.parse(e.newValue); } catch (x) { return; } if (s && s.v === 2) o.changed(s); });
    return { queueRows, listRow };
  }
  return { mount };
})();
