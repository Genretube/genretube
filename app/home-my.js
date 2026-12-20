'use strict';
/* Home: a shelf for each genre you made (Genres tab › Made by you) that is on your Home. Its videos come from the
   creators you put in it: the catalog's, plus each channel's newest uploads (/api/feed), kept for an hour. */
(function () {
  const GTKEY = 'gt.app.v1', CK = 'gt.myhome.v1', REFRESH = 3600e3;
  const mine = () => { try { const st = JSON.parse(localStorage.getItem(GTKEY) || 'null'); return ((st && st.my) || []).filter(m => m.home !== 0 && (m.cs || []).length); } catch (e) { return []; } };
  let cache = {};
  try { cache = JSON.parse(localStorage.getItem(CK) || '{}') || {}; } catch (e) { cache = {}; }
  const st0 = document.createElement('style');
  st0.textContent = '.myh .du:empty{display:none}.myh .sh h2 .myy{font-size:11px;font-weight:700;padding:1px 7px;border-radius:20px;background:rgba(255,255,255,.14);margin-left:8px;vertical-align:3px}';
  document.head.appendChild(st0);
  const gOf = cid => { const c = (typeof CREATORS !== 'undefined' ? CREATORS : []).find(x => x.id === cid); return c ? c.g : 'ideas'; };
  function vidsOf(m) {
    const set = new Set(m.cs), seen = new Set(), out = [];
    for (const v of V) if (set.has(v.cid) && !seen.has(v.id)) { seen.add(v.id); out.push(v); }
    const c = cache[m.id];
    for (const x of (c && c.list) || []) {
      if (seen.has(x.id) || !set.has(x.cid)) continue;
      seen.add(x.id);
      out.push(vid(x.id) || extVideo({ id: x.id, t: esc(x.t || ''), ch: esc(x.ch || ''), cid: x.cid, dur: '', pub: x.pub, views: x.views, g: gOf(x.cid) }, { why: '' }));
    }
    return out.filter(v => !(S.p.mutedCh || []).includes(v.ch)).sort((a, b) => String(b.pub || '').localeCompare(String(a.pub || ''))).slice(0, 16);
  }
  function shelves() {
    return mine().map(m => {
      const l = vidsOf(m);
      if (!l.length) return '';
      return `<section class="sec col myh">${sh(`${esc(m.n)}<span class="myy">Yours</span>`, { href: 'index.html#my/' + m.id, sub: `From the ${m.cs.length} creators you picked`, end: arrows })}<div class="row">${l.map(v => card(v, { noGenre: true })).join('')}</div></section>`;
    }).join('');
  }
  const _homeM = home;
  home = function () {   // eslint-disable-line no-global-assign
    const h = _homeM(), add = shelves();
    if (!add) return h;
    // after Continue watching and the time-of-day row, else where the shelves start
    const cw = h.search(/<section[^>]*>(?:(?!<section)[\s\S])*?Continue watching/);
    let at = cw >= 0 ? h.indexOf('<section', cw + 8) : -1;
    if (at >= 0 && /^<section[^>]*>(?:(?!<section)[\s\S])*?class="[^"]*\bmom/.test(h.slice(at))) at = h.indexOf('<section', at + 8);
    if (at < 0) at = ['Genre TV', 'Made for you', 'New this week', 'New in your genres'].map(t => h.search(new RegExp('<section[^>]*>(?:(?!<section)[\\s\\S])*?' + t))).find(i => i >= 0);
    return at >= 0 ? h.slice(0, at) + add + h.slice(at) : h + add;
  };
  async function run() {
    const ms = mine(); let changed = false;
    for (const m of ms) {
      const c = cache[m.id], key = m.cs.slice().sort().join(',');
      if (c && c.key === key && Date.now() - c.at < REFRESH) continue;
      try {
        const l = await (await fetch(`${typeof API !== 'undefined' ? API : ''}/api/feed?ids=${m.cs.slice(0, 150).join(',')}`)).json();
        cache[m.id] = { at: Date.now(), key, list: (Array.isArray(l) ? l : []).filter(x => x && x.id && !x.short).slice(0, 60).map(x => ({ id: x.id, t: x.t, ch: x.ch, cid: x.cid, pub: String(x.pub || '').slice(0, 10), views: x.views })) };
        changed = true;
      } catch (e) { /* offline: last time's list stays */ }
    }
    for (const k of Object.keys(cache)) if (!ms.some(m => m.id === k)) { delete cache[k]; changed = true; }
    if (changed) { try { localStorage.setItem(CK, JSON.stringify(cache)); } catch (e) {} const onHome = !location.hash || location.hash === '#' || location.hash === '#home'; if (onHome && scrollY < 80) try { rerenderSoon(); } catch (e) {} }
  }
  if (document.readyState === 'complete') setTimeout(run, 3000); else addEventListener('load', () => setTimeout(run, 3000));
})();
