/* genretube Music: "Never play this artist" and "Keep AI-made music out".
   Never play: the ··· menu puts an artist in ST.never (music.js); rested() then keeps them out of every mix, radio,
   queue fill and suggestion, for good. AI-made: android/gt-music.js keeps out acts on the public list (music-ai.js),
   acts whose own page says so, and songs that say so (SET.aiart). "Not AI, play it" puts the artist in SET.aiok and
   wins over all of it. This file: the button on what was kept out, the note on an artist's page, and the
   settings page (#kept) where both can be undone. */
(function () {
  const M = window.GTMusic; if (!M) return;
  const { ST, SET, esc } = M;
  const $ = s => document.querySelector(s);
  // what "Not AI" remembers for a song: its first artist with a channel, else its first name, else the song
  const okKey = x => { const a = (x.a || []).find(y => y.id) || (x.a || [])[0]; return a ? (a.id || 'n:' + String(a.n || '').normalize('NFKC').toLowerCase()) : 't:' + x.id; };
  const okName = x => { const a = (x.a || []).find(y => y.id) || (x.a || [])[0]; return a ? a.n : x.t; };
  const setOk = (key, n) => { SET.aiok = (SET.aiok || []).filter(k => k !== key).concat(key); SET.aion = Object.assign({}, SET.aion, { [key]: n || '' }); M.saveSet(); };
  const unOk = key => { SET.aiok = (SET.aiok || []).filter(k => k !== key); if (SET.aion) delete SET.aion[key]; M.saveSet(); };
  const ago = t => { const d = Math.floor((Date.now() - t) / 864e5); return d < 1 ? 'Today' : d === 1 ? 'Yesterday' : d < 60 ? d + ' days ago' : new Date(t).toLocaleDateString('en-GB', { month: 'short', year: 'numeric' }); };
  const host = u => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch (e) { return ''; } };

  window.GTSafe = {
    // on a row in "Left out": AI-made ones get "Not AI" next to Play
    btn: x => x && x.ai ? `<button class="aiok" data-a="aiok" data-k="${esc(okKey(x))}" data-n="${esc(okName(x))}">Not AI</button>` : '',
    // the row in Music settings' Clean music box
    row() {
      const nv = Object.keys(ST.never || {}).length, ai = (ST.left && ST.left.ai) || 0;
      const s = [nv ? `${nv} artist${nv > 1 ? 's' : ''} you never play` : 'Artists you never play', SET.aiart === false ? 'AI filter off' : `${ai} AI-made kept out this week`].join(' · ');
      return `<div class="opt" data-a="gopage" data-v="kept" style="cursor:pointer"><div class="tx"><b>Kept out</b><span>${s}</span></div>${M.ic('chevR')}</div>`;
    },
    // an artist's page: kept out as AI-made, or never played
    note(A, cid) {
      if (ST.never && ST.never[cid]) return `<div class="sfn"><div class="tx"><b>You never play ${esc(A.n)}</b><span>They stay out of your mixes, radios and picks.</span></div><button class="chip" data-a="unnever" data-id="${esc(cid)}">Undo</button></div>`;
      if (!A.ai) return '';
      return `<div class="sfn"><div class="tx"><b>Kept out as AI-made</b><span>${esc(A.aiWhy || A.ai)}${A.aiSrc ? ` · ${esc(host(A.aiSrc))}` : ''}</span></div><button class="chip" data-a="aiok" data-k="${esc(cid)}" data-n="${esc(A.n)}">Not AI, play it</button></div>`;
    },
    // an album or playlist: how many AI-made songs were left out, with the way back
    albumNote(A) {
      const g = (A.gone || []).filter(x => x.ai); if (!g.length) return '';
      return `<div class="sfn"><div class="tx"><b>${g.length} AI-made song${g.length > 1 ? 's' : ''} left out</b><span>${esc(g[0].why)}</span></div><button class="chip" data-a="aiok" data-k="${esc(okKey(g[0]))}" data-n="${esc(okName(g[0]))}">Not AI, play it</button></div>`;
    },
  };

  document.addEventListener('click', e => {
    const a = e.target.closest('[data-a]'); if (!a) return;
    const k = a.dataset.a;
    if (k === 'aiok') {
      e.preventDefault();
      setOk(a.dataset.k, a.dataset.n);
      // in a "Left out" list: play it now, the way its Play button would
      const play = a.closest('.gone') && a.parentNode.querySelector('[data-a^="anyway"]');
      if (play) { play.click(); M.toast(`${a.dataset.n || 'It'} will play from now on`); return; }
      M.toast(`${a.dataset.n || 'It'} will play from now on`); M.render(); return;
    }
    if (k === 'unnever') { const n = (ST.never[a.dataset.id] || {}).n; delete ST.never[a.dataset.id]; M.save(); M.toast(`${n || 'They'} can play again`); M.render(); return; }
    if (k === 'aiunok') { unOk(a.dataset.k); M.toast('Kept out again if it is AI-made'); M.render(); return; }
  });

  M.page('kept', 'Kept out', (tok, main) => {
    const nv = Object.entries(ST.never || {}).sort((x, y) => y[1].at - x[1].at);
    const ok = (SET.aiok || []).slice().reverse(), L = window.GT_AI_ARTISTS || [], ai = (ST.left && ST.left.ai) || 0;
    const img = id => /^UC/.test(id) ? `<img data-simg="${esc(id)}" src="icons/icon-192.png" alt="">` : `<img src="icons/icon-192.png" alt="">`;
    main.innerHTML = `<div class="ph" style="padding-bottom:0"><a class="bkc" href="#" data-a="back" aria-label="Back">${M.ic('chevL')}</a></div>${M.head('Kept out', 'Music settings')}
      <p class="sub" style="margin-top:6px;line-height:1.45">Artists you never want to hear, and music made by AI. All of it stays on this device, and all of it can be undone.</p>
      <div class="sh"><h2>Never played</h2><span class="sp"></span><span class="shs">Use ··· on a song</span></div>
      ${nv.length ? nv.map(([id, r]) => `<div class="tas">${img(id)}<div class="tx"><div class="tt"><b class="one">${esc(r.n)}</b><span>${ago(r.at)}</span></div></div><button class="chip" data-a="unnever" data-id="${esc(id)}">Undo</button></div>`).join('') : '<p class="foot">No one. Tap ··· on any song and Never play, and that artist is gone from your mixes, radios and picks for good.</p>'}
      <div class="sh"><h2>AI-made music</h2><span class="sp"></span><span class="shs">${SET.aiart === false ? 'Off' : `${ai} kept out this week`}</span></div>
      <div class="opt sfo"><div class="tx"><b>Keep AI-made music out</b><span>Acts on a public list of AI music, and songs that say they are AI-made. When unsure, it plays.</span></div><button class="sw2${SET.aiart !== false ? ' on' : ''}" data-set="aiart" role="switch" aria-checked="${SET.aiart !== false}" aria-label="Keep AI-made music out"></button></div>
      ${ok.length ? `<div class="sh"><h2>You said: not AI</h2></div>${ok.map(key => `<div class="tas">${img(key)}<div class="tx"><div class="tt"><b class="one">${esc((SET.aion || {})[key] || key.replace(/^[nt]:/, ''))}</b><span>Plays</span></div></div><button class="chip" data-a="aiunok" data-k="${esc(key)}">Undo</button></div>`).join('')}` : ''}
      <div class="sh"><h2>The public list</h2><span class="sp"></span><span class="shs">${L.length} acts</span></div>
      ${L.map(e => `<div class="tas sfl">${img((e.ids || [])[0] || '')}<div class="tx"><div class="tt"><b class="one">${esc(e.n)}</b><span>${esc(host(e.src))}</span></div><span class="sfw">${esc(e.why)}</span></div></div>`).join('')}
      <p class="foot" style="margin-top:14px">Lists like this are never complete, so some AI music will still get through. Real artists are never kept out for how they sound.</p>`;
    main.querySelectorAll('[data-simg]').forEach(im => M.j('/api/m/artist/' + im.dataset.simg).then(A => { if (A.hero && M.live(tok)) im.src = A.hero; }).catch(() => { }));
  });
})();
