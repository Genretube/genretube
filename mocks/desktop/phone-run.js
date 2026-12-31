/* genretube for Windows: the phone's own pages, run out of sight.
   Home (and next Feed and the genre pages) decide what to show with the phone app's code, served under p/ exactly as
   the phone ships it, on the same library (store.js keeps the phone's copy of it, gt.app.v1). A page here opens the
   phone page in a hidden frame (?run=1: nothing in it plays), waits until the phone has built it, and reads its rows:
   the carousel, every shelf of videos with the phone's reason lines, playlists (Series, Made for you), Genre TV and
   the genre tiles with their pictures. This page only draws them, in the desktop's own design. */
(function () {
  const txt = (el, q) => { const e = q ? el.querySelector(q) : el; return e ? e.textContent.replace(/\s+/g, ' ').trim() : ''; };
  const W11 = /^[\w-]{11}$/;

  // open p/<page> out of sight; resolves once the phone has drawn `min` sections and they stopped changing
  function open(page, o = {}) {
    const f = document.createElement('iframe');
    const [pg, hs] = page.split('#');   // ?run=1 goes before the page's #route
    f.src = 'p/' + pg + (pg.includes('?') ? '&' : '?') + 'run=1' + (hs != null ? '#' + hs : '');
    f.setAttribute('aria-hidden', 'true'); f.tabIndex = -1;
    f.style.cssText = `position:fixed;left:-30000px;top:0;width:${o.width || 412}px;height:${o.height || 2400}px;border:0;pointer-events:none`;
    document.body.appendChild(f);
    // the phone has its rows long before its pictures are in: watch from the moment its page is parsed, not from load
    const t0 = Date.now(), min = o.min || 4, quiet = o.quiet != null ? Math.min(o.quiet, 250) : 250, max = o.timeout || 25000, step = 50;
    return new Promise(ok => {
      let last = '', same = 0;
      const look = () => {
        let d = null; try { d = f.contentDocument; } catch (e) { d = null; }
        if (d && (d.readyState === 'loading' || !/run=1/.test(d.URL))) d = null;   // still about:blank, or not parsed yet
        const n = d ? d.querySelectorAll('section').length : 0, sig = n + ':' + (d ? d.querySelectorAll('[data-v],[data-id],a[href*="#watch/"]').length : 0);
        if (sig === last) same += step; else { same = 0; last = sig; }
        const fit = !!d && (o.ready ? !!d.body && o.ready(d) : n >= min);
        if ((fit && same >= quiet) || Date.now() - t0 > max) return ok({ frame: f, win: f.contentWindow, doc: d || (() => { try { return f.contentDocument; } catch (e) { return null; } })() });
        setTimeout(look, step);
      };
      setTimeout(look, step);
    });
  }

  // a video as the phone knows it, in the desktop's shape: {id, t, ch, cid, sec, dur, views, pub, g, s}
  function vidOf(win, id) {
    let v = null; try { v = win.eval('typeof vid === "function" ? vid : null'); v = v && v(id); } catch (e) { v = null; }
    if (!v) return null;
    const sec = typeof v.dur === 'number' ? v.dur : String(v.dur || '').split(':').reduce((a, x) => a * 60 + (+x || 0), 0);
    return { id: v.id, t: v.t || '', ch: v.ch || '', cid: v.cid || '', sec, views: +v.views || 0, pub: v.pub || '', g: v.g || '', s: v.s || '', why: v.why || '' };
  }
  // the videos of a phone playlist (a series, a Made for you mix, a collection)
  function listOf(win, key) {
    try {
      return win.eval(`(k => { try { const c = typeof COLLECTIONS !== 'undefined' && COLLECTIONS[k]; if (c) return { n: c.name, ids: (c.ids || []).slice() };
        const p = typeof PLAYLISTS !== 'undefined' && PLAYLISTS[k]; if (p) return { n: p.name, ids: (typeof p.ids === 'function' ? p.ids() : p.ids || []).slice() }; } catch (e) {} return null; })`)(key);
    } catch (e) { return null; }
  }
  const idIn = el => { const a = el.querySelector('a[href*="#watch/"]'); const m = a && /#watch\/([\w-]{11})/.exec(a.getAttribute('href')); if (m) return m[1];
    if (el.dataset && W11.test(el.dataset.v || '')) return el.dataset.v; const d = el.querySelector('[data-id]'); return d && W11.test(d.dataset.id || '') ? d.dataset.id : ''; };
  const UC = h => (/#c\/(UC[\w-]{22})/.exec(h || '') || [])[1] || '';
  const secOf = d => String(d || '').split(':').reduce((a, x) => a * 60 + (+x || 0), 0);
  // a card the phone drew for a video it has no record of (a genre page's live finds): what the card says
  const domVid = (a, id) => { const cn = a.querySelector('.cn, .chl'); return { id, t: txt(a, 'h3'), ch: txt(cn), cid: cn ? UC(cn.getAttribute('href')) : '', sec: secOf(txt(a, '.th .d')), views: 0, pub: '', g: '', s: '', why: '' }; };

  // every row of a phone page, in its order
  function rows(r) {
    const { win, doc } = r, out = [];
    if (!doc) return out;
    for (const s of doc.querySelectorAll('section')) {
      if (s.parentElement.closest('section')) continue;
      if (s.classList.contains('hero')) {
        const slides = [...s.querySelectorAll('article.hs:not([data-copy])')].map(a => {
          const id = idIn(a), v = id && (vidOf(win, id) || { id, t: txt(a, 'h2'), ch: '', sec: 0 });
          return v && { v, why: txt(a, '.pwhy'), path: txt(a, '.gk') };
        }).filter(Boolean);
        if (slides.length) out.push({ k: 'hero', slides });
        continue;
      }
      const h2 = s.querySelector('.sh h2'); if (!h2) continue;
      const a2 = h2.querySelector('a');
      const tl = s.querySelector('.sh a.tl');
      // a shelf from a genre you made: its name without the phone's "Yours" mark, and which one it is
      const yrs = h2.querySelector('.myy'), own = yrs ? (/#my\/([\w-]+)/.exec((a2 && a2.getAttribute('href')) || (tl && tl.getAttribute('href')) || '') || [])[1] || '' : '';
      const row = { k: 'row', own, title: yrs ? txt(h2).slice(0, -txt(yrs).length).trim() : txt(h2), sub: txt(s, '.sh > p') || txt(s, '.sh .t p'), href: a2 ? a2.getAttribute('href') : tl ? tl.getAttribute('href') : '', el: s };
      row.cards = [...s.querySelectorAll('article.vc, a.pk[href*="#watch/"]')].map(a => {
        const id = idIn(a); if (!id) return null;
        const mt = a.querySelector('p.mt'), cn = mt && mt.querySelector('.cn');
        return { v: vidOf(win, id) || domVid(a, id), why: txt(a, 'p.why'), pre: txt(a, '.pre'), mt: mt ? txt(mt).slice(cn ? txt(cn).length : 0).trim() : '' };
      }).filter(Boolean);
      // a genre's creators: picture and name
      row.crs = [...s.querySelectorAll('a.ca')].map(a => { const id = UC(a.getAttribute('href')); const im = a.querySelector('img'); return id && { id, n: a.getAttribute('title') || txt(a, '.nm'), img: im ? im.getAttribute('src') : '', k: txt(a, '.sh-k') }; }).filter(Boolean);
      row.lists = [...s.querySelectorAll('article.plt')].map(a => {
        const m = /#list\/([^"'&\s]+)/.exec(a.innerHTML); if (!m) return null;
        return { key: m[1], t: txt(a, 'h3'), sub: txt(a, 'h3 + p'), cnt: txt(a, '.cnt'), imgs: [...a.querySelectorAll('img')].map(i => i.getAttribute('src')).filter(Boolean), c: a.style.getPropertyValue('--g') };
      }).filter(Boolean);
      row.tv = [...s.querySelectorAll('a.tvt')].map(a => {
        const m = /list=tv-([\w-]+)/.exec(a.getAttribute('href') || ''); if (!m) return null;
        return { g: m[1], n: txt(a, 'b'), sub: txt(a, 'small'), img: (a.querySelector('img') || {}).getAttribute ? a.querySelector('img').getAttribute('src') : '', c: a.style.getPropertyValue('--tv') };
      }).filter(Boolean);
      row.gts = [...s.querySelectorAll('article.gt')].map(a => {
        const m = /#genre\/([\w-]+)/.exec(a.innerHTML); if (!m) return null;
        const im = a.querySelector('img');
        return { g: m[1], n: txt(a, 'h3'), line: txt(a, '.c'), img: im ? im.getAttribute('src') : '', c: a.style.getPropertyValue('--g') };
      }).filter(Boolean);
      row.chips = [...s.querySelectorAll('.sh .chips button, .sh .chips .chip, .chips.nchips button')].map(b => ({ t: txt(b), on: b.getAttribute('aria-pressed') === 'true' || b.classList.contains('on') }));
      if (row.cards.length || row.lists.length || row.tv.length || row.gts.length || row.crs.length) out.push(row);
    }
    return out;
  }

  // press a chip inside the phone page (a length, a genre) and read that row again
  function press(r, row, label) {
    const b = [...row.el.querySelectorAll('.chips button, .chips .chip')].find(x => txt(x) === label);
    if (!b) return Promise.resolve(row);
    b.click();
    return new Promise(ok => setTimeout(() => {
      const again = rows(r).find(x => x.title === row.title) || row; ok(again);
    }, 120));
  }

  // a queue for the video page (a playlist, a Genre TV channel): it plays them in order (watch.html's &list=)
  function queueTo(key, n, items) {
    let q = {}; try { q = GS.get('queues', {}) || {}; } catch (e) { q = {}; }
    q[key] = { n, items, at: Date.now() };
    Object.keys(q).sort((a, b) => q[b].at - q[a].at).slice(20).forEach(x => delete q[x]); GS.set('queues', q);
    return 'watch.html#v=' + items[0].id + '&list=' + encodeURIComponent(key);
  }
  // Genre TV: the phone's channel for a genre (tv.js on the same library), queued for the video page
  const loadJs = src => new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = no; document.body.appendChild(s); });
  let cat = null;
  async function tv(g, name) {
    if (typeof PD === 'undefined') await (cat || (cat = loadJs('gt-data.js')));
    if (!window.GT_TV) await loadJs('p/tv.js');
    let SH = {}; try { SH = JSON.parse(localStorage.getItem('gt.app.v1') || '{}') || {}; } catch (e) { SH = {}; }
    const q = GT_TV.queue(g, SH, '', 25), by = new Map(PD.v.map(r => [r[0], r]));
    const items = q.ids.slice(Math.max(0, q.at)).map(id => { const r = by.get(id), c = r && PD.ch[r[2]]; return r && c ? { id, t: r[1], ch: c.n, cid: c.id, dur: r[3], views: r[4], up: r[5] } : null; }).filter(Boolean);
    return items.length ? queueTo('tv-' + g, name + ' TV', items) : '';
  }

  window.PhoneRun = { open, rows, press, vidOf, listOf, queueTo, tv };
})();
