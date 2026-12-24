'use strict';
/* genretube Home, phone: fewer rows, same things (the approved Home board, design-lab/home).
   - From creators you follow, and each genre you made (Yours), become chips on the New row.
   - The hour's row (Good morning, Lunch break?, Dinner time?, Still up?) becomes the first chip in How long have you got?
   A row only moves when the row it moves into is on Home; otherwise it stays where it was, so nothing is lost.
   The chips use the New row's and How long's own buttons (data-ng, data-len) and their own click handlers,
   so the laptop app, which reads and presses these chips, picks them up as they are. */
(function () {
  if (typeof home !== 'function' || !matchMedia('(max-width:720px)').matches) return;
  const XR = {};          // chip key -> that row's cards, for the New row
  let HOUR = null;        // { ids, label } for the hour's chip
  const strip = s => String(s || '').replace(/<[^>]+>/g, '').trim();
  const title = s => strip(((/<h2[^>]*>([\s\S]*?)<\/h2>/.exec(s) || [])[1] || '').replace(/<span class="myy">[\s\S]*?<\/span>/, ''));
  // the page's top-level sections, with where each starts and ends (sections can hold others, so count them)
  function sections(h) {
    const out = [], re = /<section\b|<\/section>/g; let m, depth = 0, a = -1;
    while ((m = re.exec(h))) {
      if (m[0] === '<section') { if (depth++ === 0) a = m.index; }
      else if (depth > 0 && --depth === 0) out.push({ a, b: m.index + 10, html: h.slice(a, m.index + 10) });
    }
    return out;
  }
  const HOUR_T = /^(Good morning|Lunch break\?|Dinner time\?|Still up\?)/;

  const _home = home;
  home = function () {   // eslint-disable-line no-global-assign
    // a chip from last time is pressed: draw the page as if All / the usual length were, then press it again below
    const ng0 = String(S.ng || '').startsWith('x:') ? S.ng : '', len0 = S.len === 'hour' ? 'hour' : '';
    if (ng0) S.ng = 'all';
    if (len0) S.len = S.p.defLen || 'any';
    const h = _home(), all = sections(h);
    Object.keys(XR).forEach(k => delete XR[k]); HOUR = null;
    const nw = all.find(s => s.html.includes('class="chips scroll nchips"'));
    const pk = all.find(s => s.html.includes('aria-labelledby="len-h"'));
    const edit = new Map();   // section -> new html ('' takes it out)
    if (nw) {
      const add = []; let nm = 0;
      for (const s of all) {
        if (s === nw) continue;
        const t = title(s.html), mine = s.html.startsWith('<section class="sec col myh"');
        if (!mine && t !== 'From creators you follow') continue;
        const i = s.html.indexOf('<div class="row'); if (i < 0) continue;
        const key = mine ? 'x:my' + nm++ : 'x:fcr';
        XR[key] = s.html.slice(i, s.html.lastIndexOf('</section>'));
        add.push(`<button class="chip" data-ng="${key}" aria-pressed="false">${mine ? t : 'Following'}</button>`);
        edit.set(s, '');
      }
      if (add.length) {
        let x = nw.html.replace('</div><div id="nwrap">', add.join('') + '</div><div id="nwrap">');
        if (ng0 && XR[ng0]) {
          S.ng = ng0;
          x = x.replace(/(data-ng="all" aria-pressed=")true"/, '$1false"').replace(`data-ng="${ng0}" aria-pressed="false"`, `data-ng="${ng0}" aria-pressed="true"`);
          const j = x.indexOf('<div id="nwrap">');
          x = x.slice(0, j) + `<div id="nwrap">${XR[ng0]}</div></section>`;
        }
        edit.set(nw, x);
      }
    }
    if (pk) {
      const s = all.find(s => HOUR_T.test(title(s.html)));
      if (s) {
        const ids = [...new Set([...s.html.matchAll(/data-v="([\w-]{11})"/g)].map(m => m[1]))].filter(id => vid(id));
        if (ids.length) {
          HOUR = { ids, label: title(s.html).match(HOUR_T)[1] };
          let x = pk.html.replace('<div class="chips scroll" role="group" aria-labelledby="len-h">', `$&<button class="chip" data-len="hour" aria-pressed="false">${HOUR.label}</button>`);
          if (len0) {
            S.len = 'hour';
            x = x.replace(/(data-len="[\w-]+" aria-pressed=")true"/, '$1false"').replace('data-len="hour" aria-pressed="false"', 'data-len="hour" aria-pressed="true"');
            const j = x.indexOf('<div id="picks">');
            x = x.slice(0, j) + `<div id="picks">${picks()}</div></section>`;
          }
          edit.set(pk, x);
          edit.set(s, '');
        }
      }
    }
    if (!edit.size) return h;
    let out = h;
    [...edit.keys()].sort((p, q) => q.a - p.a).forEach(s => { out = out.slice(0, s.a) + edit.get(s) + out.slice(s.b); });
    return out;
  };

  if (typeof newRowHTML === 'function') {
    const _nr = newRowHTML;
    newRowHTML = function () {   // eslint-disable-line no-global-assign
      if (XR[S.ng]) return XR[S.ng];
      if (String(S.ng || '').startsWith('x:')) S.ng = 'all';
      return _nr();
    };
  }
  if (typeof picks === 'function') {
    const _pk = picks;
    picks = function () {   // eslint-disable-line no-global-assign
      if (S.len === 'hour' && HOUR) return `<div class="picks">${HOUR.ids.map(vid).filter(Boolean).map(pickCard).join('')}</div>`;
      if (S.len === 'hour') S.len = S.p.defLen || 'any';
      return _pk();
    };
  }
})();
