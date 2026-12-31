/* Feed's filters: any number of genres at once, how long (under, over or between minutes you type or drag to), and how
   new. One piece for both apps: the phone shows it in a bottom sheet, Windows in a panel under the button.
   The state is { g: Set of genres, age: days or 0, mode, a, b }: a to b in minutes, 0 = no limit on that side. */
(function () {
  if (window.gtFF) return;
  const AGES = [[0, 'Any time'], [2, 'Today'], [7, 'This week'], [31, 'This month'], [365, 'This year']];
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const state = () => ({ g: new Set(), age: 0, mode: 'under', a: 0, b: 0 });
  const lenOn = f => !!(f.a || f.b), only20 = f => f.b === 20 && !f.a;
  const count = f => f.g.size + (f.age ? 1 : 0) + (lenOn(f) ? 1 : 0);
  const lenT = f => f.a && f.b ? `${f.a} to ${f.b} min` : f.b ? `Under ${f.b} min` : `Over ${f.a} min`;
  const list = a => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1];
  // "History and Science · under 12 min"
  const text = (f, name) => {
    const gs = [...f.g].map(name).filter(Boolean), p = [];
    if (gs.length) p.push(gs.length > 3 ? gs.length + ' genres' : list(gs));
    if (lenOn(f)) p.push(lenT(f).toLowerCase());
    if (f.age) p.push(AGES.find(a => a[0] === f.age)[1].toLowerCase());
    const s = p.join(' · '); return s ? s[0].toUpperCase() + s.slice(1) : '';
  };
  // does a video fit: its genre, its age in days, its length in seconds (mine: the creators in genres you made)
  const ok = (f, g, days, sec, mine) => (!f.g.size || f.g.has(g) || !!mine) && (!f.age || days <= f.age)
    && (!lenOn(f) || (sec > 0 && (!f.b || sec < f.b * 60 + (f.a ? 60 : 0)) && (!f.a || sec >= f.a * 60)));
  const pack = f => ({ g: [...f.g], age: f.age, mode: f.mode, a: f.a, b: f.b });
  const fill = (f, o) => { o = o || {}; f.g.clear(); (o.g || []).forEach(k => f.g.add(k)); f.age = AGES.some(a => a[0] === o.age) ? o.age : 0; f.a = +o.a || 0; f.b = +o.b || 0; f.mode = o.mode || (f.a && f.b ? 'between' : f.a ? 'over' : 'under'); return f; };
  const key = f => JSON.stringify([[...f.g].sort(), f.age, f.a, f.b]);
  const SVG = { f: '<svg viewBox="0 0 24 24"><path d="M4 8h16M4 16h16"/><circle cx="9" cy="8" r="2.6"/><circle cx="15" cy="16" r="2.6"/></svg>', c: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/></svg>', x: '<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18"/></svg>' };
  // the two buttons in front of the chips: every filter, and the length on its own
  const buttons = f => { const n = count(f), l = lenOn(f) && !only20(f);
    return `<button class="fbtn${n ? ' on' : ''}" data-open="all" aria-label="Filters${n ? ', ' + n + ' on' : ''}">${SVG.f}<b>${n || ''}</b></button>`
      + `<button class="chip len" data-open="len" aria-pressed="${l}">${SVG.c}${l ? `<span>${lenT(f)}</span><span class="x" data-lx role="button" aria-label="Any length">${SVG.x}</span>` : 'Length'}</button>`; };

  // the sheet's contents. o: genres [{ id, n, c }], close()
  function mount(root, f, o) {
    const MAX = 180, W = 10, $ = s => root.querySelector(s), has = !!root.querySelector('.hdl');
    root.classList.add('fs');
    root.innerHTML = (has ? '<div class="hdl"></div>' : '') + `<section class="fl0"><div class="hd"><h3>Length</h3><div class="md"></div></div><div class="num"></div>
      <div class="rul" data-nopull><div class="sc0"><div class="tr"><div class="sn"><i style="flex-basis:calc(50% - 905px);scroll-snap-align:none"></i>${'<i></i>'.repeat(MAX + 1)}</div><div class="tk dm"></div><div class="tk lt"></div><div class="lb">${[...Array(MAX / 10 + 1).keys()].map(i => `<button data-to="${i * 10}" tabindex="-1" style="left:${i * 100}px">${i ? i * 10 : 'Any'}</button>`).join('')}</div></div></div><div class="nd"></div></div></section>
      <section><div class="hd"><h3>Posted</h3></div><div class="pk ps"></div></section>
      <section><div class="hd"><h3>Genres<i class="gn"></i></h3></div><div class="pk gs"></div></section>
      <div class="ft0"><button class="cl">Clear</button><button class="go">Show videos</button></div>`;
    const rs = $('.sc0');
    let end = 'b', by = false, t = 0, moved = false;   // which end the ruler moves; by = it is being moved from here, not by a finger
    const inp = k => `<input data-k="${k}" inputmode="numeric" pattern="[0-9]*" maxlength="3" autocomplete="off" enterkeyhint="done" placeholder="${f.mode === 'between' ? '0' : 'Any'}" value="${f[k] || ''}" aria-label="${k === 'a' ? 'From' : 'To'}, minutes">`;
    const box = () => $(`.num input[data-k=${end}]`);
    function size() {
      root.querySelectorAll('.num input').forEach(i => { const v = i.value || i.placeholder; i.style.setProperty('--w', v === 'Any' ? '2.05em' : `calc(${v.length} * .6em + .04em)`); i.classList.toggle('dim', f.mode === 'between' && i.dataset.k !== end); });
      $('.num').classList.toggle('any', f.mode !== 'between' && !lenOn(f));
      const a = Math.min(f.a, MAX), b = f.b ? Math.min(f.b, MAX) : MAX, lt = $('.lt');
      lt.style.setProperty('--a', a * W); lt.style.setProperty('--b', Math.max(a, b) * W + 2);
      $('.cl').disabled = !count(f); $('.gn').textContent = f.g.size || '';
    }
    const to = (v, sm) => { by = true; clearTimeout(t); t = setTimeout(() => { by = false; }, sm ? 700 : 120); rs.scrollTo({ left: Math.min(v, MAX) * W, behavior: sm ? 'smooth' : 'auto' }); };
    function len(sm) {
      $('.md').innerHTML = [['under', 'Under'], ['over', 'Over'], ['between', 'Between']].map(([k, n]) => `<button data-md="${k}" aria-pressed="${f.mode === k}">${n}</button>`).join('');
      $('.num').innerHTML = f.mode === 'between' ? `${inp('a')}<span class="to">to</span>${inp('b')}<em>min</em>` : `${inp(end)}<em>min</em>`;
      size(); to(f[end], sm);
    }
    function rest() {
      $('.ps').innerHTML = AGES.map(([k, n]) => `<button class="chip" data-age="${k}" aria-pressed="${f.age === k}">${n}</button>`).join('');
      $('.gs').innerHTML = o.genres().map(g => `<button class="chip" data-g="${esc(g.id)}" aria-pressed="${f.g.has(g.id)}">${g.c ? `<i class="gd" style="--g:${g.c}"></i>` : ''}${esc(g.n)}</button>`).join('');
    }
    $('.go').onclick = () => o.close();
    $('.cl').onclick = () => { fill(f); end = 'b'; rest(); len(true); };
    $('.md').onclick = e => {
      const b = e.target.closest('[data-md]'); if (!b || b.dataset.md === f.mode) return; const v = f.b || f.a; f.mode = b.dataset.md;
      if (f.mode === 'under') { f.a = 0; f.b = v; end = 'b'; } else if (f.mode === 'over') { f.a = v; f.b = 0; end = 'a'; } else { f.a = v && v < 20 ? v : 10; f.b = v > f.a ? v : f.a + 20; end = 'b'; }
      len(true);
    };
    const num = $('.num');
    num.addEventListener('input', e => { const i = e.target; i.value = i.value.replace(/\D/g, '').replace(/^0+/, ''); end = i.dataset.k; f[end] = +i.value || 0; size(); to(f[end], true); });
    num.addEventListener('focusin', e => { if (!e.target.dataset.k) return; end = e.target.dataset.k; size(); to(f[end], true); });
    num.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); o.close(); } });
    num.onclick = e => { if (e.target.tagName !== 'INPUT') { const i = box(); i.focus(); i.select(); } };
    rs.addEventListener('scroll', () => { if (by) return; const v = Math.max(0, Math.min(MAX, Math.round(rs.scrollLeft / W))); if (v === f[end]) return; f[end] = v; const i = box(); if (i) i.value = v || ''; size(); }, { passive: true });
    rs.addEventListener('touchstart', () => { by = false; }, { passive: true });
    $('.lb').onclick = e => { const b = e.target.closest('[data-to]'); if (!b || moved) return; f[end] = +b.dataset.to; const i = box(); i.value = f[end] || ''; size(); to(f[end], true); };
    $('.ps').onclick = e => { const b = e.target.closest('[data-age]'); if (b) { f.age = +b.dataset.age; rest(); size(); } };
    $('.gs').onclick = e => { const b = e.target.closest('[data-g]'); if (!b) return; const k = b.dataset.g; f.g.has(k) ? f.g.delete(k) : f.g.add(k); b.setAttribute('aria-pressed', f.g.has(k)); size(); };
    // a mouse drags the ruler like a finger does, and its wheel turns it
    let x0 = null, s0 = 0;
    rs.addEventListener('pointerdown', e => { if (e.pointerType !== 'mouse') return; x0 = e.clientX; s0 = rs.scrollLeft; moved = false; by = false; });
    addEventListener('pointermove', e => { if (x0 == null) return; if (Math.abs(e.clientX - x0) > 4) { moved = true; rs.classList.add('drag'); } if (moved) rs.scrollLeft = s0 - (e.clientX - x0); });
    addEventListener('pointerup', () => { if (x0 == null) return; x0 = null; if (moved) { const v = Math.round(rs.scrollLeft / W); rs.classList.remove('drag'); to(v, true); } setTimeout(() => { moved = false; }, 0); });
    rs.addEventListener('wheel', e => { if (Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return; by = false; e.preventDefault(); const v = Math.max(0, Math.min(MAX, f[end] + (e.deltaY > 0 ? 1 : -1))); f[end] = v; box().value = v || ''; size(); to(v); }, { passive: false });
    return {
      // just: only the length, with the number ready to type
      open(just) { end = f.mode === 'over' ? 'a' : 'b'; root.classList.toggle('just', !!just); root.scrollTop = 0; rest(); len(); if (just) { const i = box(); i.focus({ preventScroll: true }); i.select(); } },
      place: () => to(f[end]),
      // both ends typed the wrong way round are swapped
      done() { if (f.a && f.b && f.a > f.b) { const x = f.a; f.a = f.b; f.b = x; } if (f.mode === 'between' && !(f.a && f.b)) f.mode = f.a ? 'over' : 'under'; if (root.contains(document.activeElement)) document.activeElement.blur(); }
    };
  }
  window.gtFF = { AGES, state, count, lenOn, only20, lenT, text, ok, pack, fill, key, buttons, mount };
})();
