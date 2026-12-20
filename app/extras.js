'use strict';
/* Notes page, real downloads in the Library, and the description that opens when you click it (like YouTube). */
function notesPage() {
  const all = Object.entries(S.p.notes || {}).flatMap(([id, l]) => l.map(n => ({ ...n, id }))).sort((a, b) => b.at - a.at);
  if (!all.length) return ptitle('Notes', 'Press n while a video plays (or use Notes under it) to save a thought at that moment.') + `<div class="col sec"><div class="empty">No notes yet.</div></div>` + foot();
  const by = new Map(); all.forEach(n => (by.get(n.id) || by.set(n.id, []).get(n.id)).push(n));
  return ptitle('Notes', `${all.length} note${all.length === 1 ? '' : 's'} on ${by.size} video${by.size === 1 ? '' : 's'} · saved on this device`)
    + `<div class="col">${[...by.entries()].map(([id, l]) => {
      const v = vid(id) || { t: l[0].title || id, ch: l[0].ch || '' };
      return `<section class="sec nsec"><a class="nvh" href="#watch/${id}"><img src="${img(id)}" alt="" loading="lazy"><span><b>${esc(v.t)}</b><span>${esc(v.ch)}</span></span></a>
        <ol class="nl">${l.sort((a, b) => a.t - b.t).map(n => `<li><a class="ts" href="#watch/${id}" data-at="${Math.floor(n.t)}">${clock(Math.floor(n.t))}</a><span>${esc(n.x)}</span><button class="btn g icon sm" data-ndel2="${id}|${n.at}" aria-label="Delete note">${I('x')}</button></li>`).join('')}</ol></section>`;
    }).join('')}</div>` + foot();
}
ROUTES.notes = [() => notesPage(), 'library', 'you', 'Notes'];
document.addEventListener('click', e => {
  const d = e.target.closest('[data-ndel2]');
  if (d) { const [id, at] = d.dataset.ndel2.split('|'); S.p.notes[id] = (S.p.notes[id] || []).filter(n => String(n.at) !== at); if (!S.p.notes[id].length) delete S.p.notes[id]; save(); rerender(); return; }
  const ts = e.target.closest('a[data-at]');
  if (ts) { const t = +ts.dataset.at, id = ts.getAttribute('href').split('/')[1]; S.jumpTo = { id, t }; }
  // the description opens when you click anywhere on it, like YouTube's
  const desc = e.target.closest('#desc');
  if (desc && !desc.classList.contains('open') && !e.target.closest('a, button')) { desc.classList.add('open'); const m = desc.querySelector('[data-more]'); if (m) { m.textContent = 'Show less'; m.setAttribute('aria-expanded', 'true'); } }
}, true);
// jump to a note's moment once the watch page opens
const _open = player.open;
player.open = function (wd) { _open(wd); if (S.jumpTo && S.jumpTo.id === wd.id) { const t = S.jumpTo.t; S.jumpTo = null; setTimeout(() => seek(t), 50); } };

// Library: notes, and the downloads this computer really has (the mock showed three sample videos)
const _lib = libraryPage;
libraryPage = function () {   // eslint-disable-line no-global-assign
  const n = Object.values(S.p.notes || {}).reduce((k, l) => k + l.length, 0);
  let h = _lib();
  h = h.replace(/<section class="sec">(?:(?!<section)[^])*?Downloads(?:(?!<section)[^])*?<\/section>/, `<section class="sec">${sh('Downloads', { sub: 'Saved to your Downloads/genretube folder' })}<div class="row" id="dlrow"><div class="empty">Checking…</div></div></section>`);
  if (n) h = h.replace('<div class="col">', `<div class="col"><section class="sec">${sh('Notes', { href: '#notes', sub: `${n} note${n === 1 ? '' : 's'} at moments in videos` })}</section>`);
  setTimeout(loadDownloads, 0);
  return h;
};
function loadDownloads() {
  const row = document.getElementById('dlrow'); if (!row) return;
  fetch(`${API}/api/downloads`).then(r => r.json()).then(list => {
    if (!document.getElementById('dlrow')) return;
    row.innerHTML = list.length ? list.map(d => {
      const v = vid(d.id) || extVideo({ id: d.id, t: d.title, ch: '', dur: 0 });
      return card(v, { noGenre: true, extra: d.state === 'done' ? ` · ${d.h}p` : d.state === 'failed' ? ' · failed' : ` · ${d.pct}%` });
    }).join('') : '<div class="empty">Nothing downloaded yet. Use Download under a video.</div>';
  }).catch(() => { row.innerHTML = '<div class="empty">The genretube server is not running.</div>'; });
}
