/* genretube: settings search, the same on every settings page (Music's settings, Video's Settings, the Windows app's
   Settings). It answers as you type, forgives typos ("crosfade", "equalizer") and knows other words for things
   ("battery" finds the black theme, "ads" finds the sponsor skips). The rows it finds are the real rows, so a switch
   works right there. Enter, or a tap on a section's name, goes to the setting on the full page and lights it up for a
   moment; so does clearing the search after changing something. Settings that live on other pages (Music's Sound and
   Make it yours) are listed under that page's name and open it at the setting. Nothing leaves the device. */
(function () {
  'use strict';
  if (window.GTSetSearch) return;
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const RM = () => matchMedia('(prefers-reduced-motion:reduce)').matches;

  /* ---------- words ---------- */
  // American spellings and a few shapes people type, read as the words the settings use
  const SAME = { color: 'colour', colors: 'colours', colored: 'coloured', equalizer: 'equaliser', equalize: 'equalise', normalize: 'normalise', normalizer: 'normalise', gray: 'grey', favorite: 'favourite', favorites: 'favourites', center: 'centre', wifi: 'wi fi', subtitles: 'captions', subtitle: 'captions', cc: 'captions', lockscreen: 'lock screen', signin: 'sign in', login: 'sign in', logout: 'sign out', autoplaying: 'autoplay', notifs: 'notifications', vids: 'videos', vid: 'video' };
  const STOP = new Set(['the', 'a', 'an', 'to', 'of', 'my', 'me', 'how', 'do', 'i', 'can', 'change', 'enable', 'disable', 'set', 'setting', 'settings', 'option', 'options', 'mode', 'turn', 'please', 'for', 'in', 'is', 'it', 'and', 'where', 'make', 'on', 'at', 'with', 'from', 'when', 'what', 'want', 'get', 'use', 'using', 'stop', 'show', 'see', 'find', 'there', 'this', 'that', 'by', 'or']);
  const norm = s => String(s == null ? '' : s).normalize('NFKD').replace(/[\u0300-\u036f]/g, '').normalize('NFC').toLowerCase().replace(/[’'`]/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
  const words = s => { const o = []; for (const w of norm(s).split(' ')) if (w) for (const x of (SAME[w] || w).split(' ')) o.push(x); return o; };

  // what a word can also mean here: someone who types the left side is shown settings with the right side in them
  const SYN = [
    [['battery', 'power', 'drain', 'amoled', 'oled'], ['battery', 'black', 'amoled', 'saver']],
    [['dark', 'night', 'black', 'theme', 'light', 'white'], ['theme', 'black', 'grey', 'dark', 'skin', 'paper', 'glass', 'light']],
    [['data', 'cellular', 'mobile', 'metered', '4g', '5g', 'lte', 'internet', 'network', 'roaming'], ['data', 'mobile', 'wi', 'saver', 'quality', 'previews']],
    [['quality', 'hd', 'resolution', 'bitrate', 'kbps', '4k', '1080p', '1080', '720p', '720', 'hq', 'lossless', 'flac', 'hifi', 'fidelity', 'sound'], ['quality', 'opus', 'aac', 'saver', '1080p', '720p', 'high', 'normal']],
    [['sleep', 'timer', 'bedtime', 'bed', 'nap'], ['sleep', 'timer']],
    [['language', 'translate', 'translation', 'english', 'hindi', 'foreign', 'romanised', 'romanized'], ['captions', 'translate', 'translated', 'english', 'lyrics']],
    [['notification', 'notifications', 'notify', 'alert', 'alerts', 'remind'], ['updates', 'notification', 'tell']],
    [['lyrics', 'words', 'karaoke', 'sing', 'singalong'], ['lyrics', 'lockscreen', 'translate']],
    [['download', 'downloads', 'offline', 'storage', 'cache', 'save'], ['download', 'downloads', 'offline', 'backup']],
    [['volume', 'loud', 'loudness', 'normalise', 'quiet', 'louder', 'boost'], ['volume', 'level', 'levelling', 'loud', 'quiet']],
    [['eq', 'equaliser', 'bass', 'treble', 'headphones', 'headphone', 'earphones', 'earbuds', 'buds', 'airpods', 'iem', 'autoeq'], ['equaliser', 'headphones', 'bands', 'autoeq']],
    [['crossfade', 'fade', 'transition', 'transitions', 'gapless', 'mix', 'mixing', 'automix', 'dj', 'blend'], ['crossfade', 'fade', 'automix', 'gapless']],
    [['speed', 'tempo', 'pitch', 'slowed', 'slow', 'nightcore', 'reverb', 'faster', 'slower', 'playback'], ['speed', 'pitch', 'slowed', 'sped', 'reverb', 'nightcore']],
    [['ads', 'ad', 'advert', 'adverts', 'advertising', 'sponsor', 'sponsors', 'sponsorblock', 'promo', 'promotion', 'merch'], ['sponsors', 'self', 'promotion', 'sponsorblock', 'segments', 'reminders']],
    [['intro', 'outro', 'credits', 'endcard', 'skip', 'skipping'], ['intro', 'end', 'skip', 'segments', 'silence', 'double']],
    [['shorts', 'reels', 'tiktok', 'short'], ['shorts', 'feed']],
    [['history', 'privacy', 'private', 'clear', 'delete', 'erase', 'forget', 'tracking'], ['history', 'clear', 'pause', 'data', 'privacy', 'reset']],
    [['account', 'google', 'youtube', 'sign', 'signed', 'password'], ['account', 'signed', 'sign', 'youtube']],
    [['autoplay', 'next', 'continue', 'radio', 'endless', 'infinite'], ['autoplay', 'next', 'resume', 'radio']],
    [['size', 'font', 'text', 'zoom', 'scale', 'bigger', 'smaller', 'larger', 'big', 'small'], ['size', 'larger', 'smaller', 'caption']],
    [['clickbait', 'thumbnail', 'thumbnails', 'title', 'titles', 'dearrow'], ['dearrow', 'clickbait', 'thumbnails', 'titles']],
    [['colour', 'colours', 'look', 'appearance', 'style', 'skin', 'skins', 'design', 'tint'], ['colour', 'skin', 'theme', 'appearance', 'look', 'style', 'player']],
    [['player', 'nowplaying', 'cover', 'canvas', 'turntable', 'vinyl', 'record', 'ambient', 'glass'], ['now', 'player', 'ambient', 'turntable', 'canvas', 'glass', 'seek']],
    [['seek', 'seekbar', 'progress', 'scrub', 'scrubber', 'waveform', 'wave'], ['seek', 'progress', 'wavy', 'waveform']],
    [['ai', 'artificial', 'generated', 'suno', 'udio'], ['ai', 'summaries', 'covers']],
    [['slop', 'spam', 'junk', 'filter', 'strict', 'clean', 'reupload', 'reuploads', 'jukebox', '8d', 'covers'], ['slop', 'strict', 'relaxed', 'clean', 'hide', 'covers', 'jukebox', 'kept']],
    [['start', 'startup', 'launch', 'open', 'opens', 'boot'], ['open', 'start', 'starts']],
    [['backup', 'export', 'import', 'restore', 'transfer', 'move', 'migrate'], ['backup', 'back', 'export', 'import', 'restore', 'spotify', 'take']],
    [['sync', 'pair', 'pairing', 'devices', 'device', 'laptop', 'pc', 'computer', 'desktop', 'windows', 'phone', 'remote', 'handoff'], ['phone', 'laptop', 'devices', 'sync', 'pair']],
    [['spotify', 'playlist', 'playlists'], ['spotify', 'playlists', 'import']],
    [['scrobble', 'scrobbling', 'lastfm', 'last', 'listenbrainz', 'stats', 'recap', 'count'], ['listenbrainz', 'count', 'plays', 'history']],
    [['update', 'updates', 'version', 'new'], ['updates', 'version', 'about']],
    [['country', 'region', 'location', 'charts'], ['country']],
    [['explicit', 'swear', 'kids', 'children', 'child', 'family', 'safe', 'never', 'block', 'ban'], ['kept', 'never', 'out', 'blocked', 'safe']],
    [['lock', 'locked'], ['lock']],
    [['tap', 'doubletap', 'double', 'seconds', 'rewind', 'forward'], ['double', 'tap', 'skip', 'seconds']],
    [['preview', 'previews', 'muted', 'mute'], ['previews', 'muted']],
    [['views', 'counts', 'numbers'], ['views', 'counts']],
    [['home', 'shelves', 'rows', 'shelf'], ['home', 'edit']],
    [['taste', 'recommendations', 'recommended', 'algorithm', 'picks', 'suggestions', 'genres', 'moods'], ['taste', 'picks', 'genres', 'recommendations']],
    [['rest', 'break', 'pause'], ['rest', 'resting', 'pause']],
  ];

  // how far apart two words are (letters added, dropped, changed or swapped), stopping once past max
  function dist(a, b, max) {
    if (Math.abs(a.length - b.length) > max) return max + 1;
    let p2 = null, p = Array.from({ length: b.length + 1 }, (_, j) => j);
    for (let i = 1; i <= a.length; i++) {
      const c = [i]; let best = i;
      for (let j = 1; j <= b.length; j++) {
        let v = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
        if (p2 && i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, p2[j - 2] + 1);
        c.push(v); if (v < best) best = v;
      }
      if (best > max) return max + 1;
      p2 = p; p = c;
    }
    return p[b.length];
  }
  const slack = n => n >= 8 ? 2 : n >= 4 ? 1 : 0;
  // one typed word against one word of a setting: 1 the same, .9 the start of it, .6 inside it, .5 a near miss
  function wordHit(t, w) {
    if (w === t) return 1;
    if (w.startsWith(t)) return t.length >= 2 || w.length <= 3 ? .9 : .7;
    if ((t.length >= 3 || (t.length === 2 && /[\uAC00-\uD7A3]/.test(t))) && w.includes(t)) return .6;
    const k = slack(t.length);
    if (k && w.length >= 3) {
      if (dist(t, w, k) <= k) return .5;
      if (w.length > t.length && dist(t, w.slice(0, t.length), k) <= k) return .45;
    }
    return 0;
  }
  // a typed word: itself, and the words it can also mean
  function expand(t) {
    const alt = new Set();
    for (const [trig, tgt] of SYN) if (trig.some(x => x === t || (t.length >= 3 && x.startsWith(t)) || (t.length >= 5 && dist(t, x, 1) <= 1))) tgt.forEach(x => alt.add(x));
    alt.delete(t);
    return [...alt];
  }
  function prep(q) {
    const all = words(q), toks = all.filter(t => !STOP.has(t));
    return (toks.length ? toks : all).map(t => ({ t, alt: expand(t) }));
  }
  // a setting's text, split into its parts with how much each counts
  const FIELDS = [['name', 1], ['tags', .7], ['desc', .6], ['place', .5]];
  function fieldsOf(e) { const f = {}; for (const [k] of FIELDS) f[k] = words(e[k]); return f; }
  // how well a setting answers the search: every typed word must be found (AND); if nothing does, the most words (OR)
  // dir: every word was found as typed; named: as typed, in the setting's name;
  // strong: as typed, or through another word in its name or tags
  function score(Q, f) {
    let s = 0, hit = 0, dir = 0, named = 0, strong = 0;
    for (const { t, alt } of Q) {
      let b = 0, d = 0, dn = 0, sn = 0, stg = 0;
      for (const [k, wt] of FIELDS) for (const w of f[k]) {
        const h = wordHit(t, w) * wt; if (h > b) b = h; if (h > 0) { d = 1; if (k === 'name') dn = 1; }
        if (h < .45 * wt) for (const a of alt) if (w === a || (a.length >= 3 && w.startsWith(a))) { b = Math.max(b, .42 * wt); if (k === 'name') sn = 1; if (k === 'tags') stg = 1; break; }
      }
      if (b > 0) { hit++; s += b; if (d) dir++; if (dn) named++; if (d || sn || stg) strong++; }
    }
    const n = Q.length;
    return { s: s + (hit === n ? 10 : 0) + hit, all: hit === n, any: hit > 0, hit, dir: dir === n, named: named === n, strong: strong === n };
  }
  // the words of a text a search lit up, as [start, end] places in that text
  function spans(text, Q) {
    const out = [], re = /[A-Za-z0-9\u00C0-\u024F\uAC00-\uD7A3]+/g; let m;
    while ((m = re.exec(text))) {
      const w = norm(m[0]); if (!w) continue;
      for (const { t } of Q) {
        const ww = SAME[w] || w;
        if (ww.startsWith(t) || w.startsWith(t)) { out.push([m.index, m.index + Math.min(m[0].length, t.length)]); break; }
        if (t.length >= 3 && w.includes(t)) { const i = w.indexOf(t); out.push([m.index + i, m.index + i + t.length]); break; }
        const k = slack(t.length); if (k && w.length >= 3 && (dist(t, w, k) <= k || (w.length > t.length && dist(t, w.slice(0, t.length), k) <= k))) { out.push([m.index, m.index + m[0].length]); break; }
      }
    }
    return out;
  }

  /* ---------- the look of a found or reached setting ---------- */
  const STYLE = `
.ss-hide{display:none!important}
::highlight(gtss){background-color:rgba(255,255,255,.2);color:#fff}
@keyframes ssfl{0%,22%{box-shadow:inset 0 0 0 100vmax rgba(255,255,255,.1),inset 0 0 0 1.5px rgba(255,255,255,.42)}100%{box-shadow:inset 0 0 0 100vmax rgba(255,255,255,0),inset 0 0 0 1.5px rgba(255,255,255,0)}}
.ss-flash{animation:ssfl 1.9s cubic-bezier(.2,.8,.2,1);border-radius:12px}
@media (prefers-reduced-motion:reduce){.ss-flash{animation-duration:2.4s}}
.ss-empty{padding:28px 4px 8px;text-align:center}
.ss-empty b{display:block;font-size:16px;font-weight:700;letter-spacing:-.01em;color:#f5f5f7;overflow-wrap:anywhere}
.ss-empty span{display:block;margin-top:6px;font-size:13.5px;line-height:1.45;color:rgba(245,245,247,.55);text-wrap:balance}
.ss-x{border:0;background:none;padding:0;width:28px;height:28px;flex:none;display:grid;place-items:center;border-radius:50%;color:rgba(245,245,247,.7);cursor:pointer;opacity:0;pointer-events:none;transition:opacity .15s}
.ss-x.on{opacity:1;pointer-events:auto}
.ss-x svg{width:16px;height:16px;fill:none;stroke:currentColor;stroke-width:2.2;stroke-linecap:round}
.ss-x:active{transform:scale(.9)}
input.ss-in::-webkit-search-cancel-button{-webkit-appearance:none;appearance:none;display:none}`;
  function css() { if ($('#gtss-css')) return; const s = document.createElement('style'); s.id = 'gtss-css'; s.textContent = STYLE; document.head.appendChild(s); }
  const XIC = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 7l10 10M17 7 7 17"/></svg>';

  function flash(el) {
    if (!el) return;
    el.classList.remove('ss-flash'); void el.offsetWidth; el.classList.add('ss-flash');
    clearTimeout(el._ssf); el._ssf = setTimeout(() => el.classList.remove('ss-flash'), 2500);
  }
  function jump(el, block = 'center') {
    if (!el) return;
    try { el.scrollIntoView({ block, behavior: RM() ? 'auto' : 'smooth' }); } catch (e) { el.scrollIntoView(); }
    setTimeout(() => flash(el), RM() ? 0 : 260);
  }
  const txt = el => el ? (el.textContent || '').replace(/\s+/g, ' ').trim() : '';
  // the same words in English: on a translated page they find a setting too, and the other words for it hang on them
  const TR = window.GTLang && GTLang.on, src = el => TR ? GTLang.src(el).replace(/\s+/g, ' ').trim() : '';
  // the name of a row: its title without the line under it
  function nameOf(row, sel) {
    const n = sel ? $(sel, row) : row; if (!n) return '';
    let s = ''; for (const c of n.childNodes) if (c.nodeType === 3) s += c.textContent; else if (c.nodeType === 1 && !/^(SMALL|SPAN|SVG)$/i.test(c.tagName) && !c.classList.contains('tg')) s += c.textContent;
    return s.replace(/\s+/g, ' ').trim() || txt(n);
  }
  const srcName = (row, sel) => { const n = sel ? $(sel, row) : row, m = n && $('small', n); return n ? (m ? src(n).replace(src(m), '') : src(n)).trim() : ''; };

  /* ---------- one settings page ---------- */
  // o: input() the box, root() what holds the groups, group / gtitle / gnote / row / rname / rdesc selectors,
  // extra() settings kept on other pages [{name, desc, place, tags, page, go}], drawExtra(groups) their markup,
  // box() where it goes, watch() what is drawn again after a change, on(searching), empty {b, s}, tags(name), hold() as a search starts
  function attach(o) {
    css();
    const S = { q: '', last: '', hits: [], xs: [] };
    const input = () => o.input();
    const keyOf = (row, g) => (g ? txt($(o.gtitle, g)) : '') + '\u203a' + nameOf(row, o.rname);
    let XI = null;   // the other pages' settings, read once a search starts
    const extras = () => { if (!o.extra) return []; if (!XI) { try { XI = o.extra().map(e => Object.assign(e, { f: fieldsOf(e) })); } catch (err) { console.warn('[settings search] other pages', err); XI = []; } } return XI; };

    function clearMarks() { try { if (window.CSS && CSS.highlights) CSS.highlights.delete('gtss'); } catch (e) { /* none */ } }
    function mark(els, Q) {
      if (!(window.CSS && CSS.highlights && window.Highlight)) return;
      const ranges = [];
      for (const el of els) {
        const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
        let n; while ((n = w.nextNode())) for (const [a, b] of spans(n.textContent, Q)) { const r = new Range(); r.setStart(n, a); r.setEnd(n, b); ranges.push(r); }
      }
      try { CSS.highlights.set('gtss', new Highlight(...ranges)); } catch (e) { /* old engine */ }
    }
    function emptyEl(root, on) {
      let e = $('.ss-empty', root);
      if (!on) { if (e) e.remove(); return; }
      if (!e) { e = document.createElement('div'); e.className = 'ss-empty'; root.appendChild(e); }
      e.innerHTML = `<b>No settings match \u201c${esc(S.q.trim())}\u201d</b><span>${esc(o.empty)}</span>`;
    }
    function apply() {
      const root = o.root(); if (!root) return;
      const q = S.q.trim(), Q = q ? prep(q) : [];
      clearMarks();
      const groups = $$(o.group, root);
      if (!Q.length) {
        $$('.ss-hide', root).forEach(e => e.classList.remove('ss-hide'));
        const bx = o.box && o.box(); if (bx) { bx.innerHTML = ''; bx.hidden = true; }
        emptyEl(root, false); if (o.on) o.on(false); S.hits = []; S.xs = [];
        return;
      }
      if (o.hold) o.hold();
      // score every row; a group whose name matches keeps all its rows
      const rows = [];
      for (const g of groups) {
        const gt = txt($(o.gtitle, g)), gn = o.gnote ? txt($(o.gnote, g)) : '';
        const gs = score(Q, fieldsOf({ name: gt, desc: gn, tags: (TR ? src($(o.gtitle, g)) + ' ' : '') + (o.gtags ? o.gtags(g) : '') }));
        const rs = $$(o.row, g);
        let any = false;
        for (const r of rs) {
          const nm = nameOf(r, o.rname), ds = o.rdesc ? txt($(o.rdesc, r)) : '';
          const sc = score(Q, fieldsOf({ name: nm, desc: ds, place: gt, tags: TR ? srcName(r, o.rname) + ' ' + (o.tags ? o.tags(srcName(r, o.rname)) : '') : o.tags ? o.tags(nm) : '' }));
          rows.push({ r, g, sc, nm });
          if (sc.all) any = true;
        }
        g._ssAll = gs.all; g._ssAny = any; g._ssSc = gs;
      }
      let strict = rows.some(x => x.sc.all) || groups.some(g => g._ssAll);
      const ex = extras().map(e => ({ e, sc: score(Q, e.f) }));
      if (ex.some(x => x.sc.all)) strict = true;
      // once something answers the words as typed, settings found only through looser words drop out:
      // all of them when a setting is named by the search, the ones found in a description otherwise
      const some = k => rows.some(x => x.sc[k]) || groups.some(g => g._ssSc[k]) || ex.some(x => x.sc[k]);
      const named = strict && some('named'), exact = strict && some('dir');
      // when no setting has every word, the ones with the most of them
      const most = strict ? 0 : Math.max(0, ...rows.map(x => x.sc.hit), ...groups.map(g => g._ssSc.hit), ...ex.map(x => x.sc.hit));
      const ok = sc => (strict ? sc.all : sc.any && sc.hit === most) && (named ? sc.dir : !exact || sc.dir || sc.strong);
      let shown = 0; const hits = [];
      for (const g of groups) {
        const gAll = strict ? g._ssAll && (named ? g._ssSc.named : ok(g._ssSc)) : false, mine = rows.filter(x => x.g === g);
        const vis = mine.filter(x => gAll || ok(x.sc));
        mine.forEach(x => x.r.classList.toggle('ss-hide', !vis.includes(x)));
        // a group's other parts (a slider, a note) stay only when the group itself was found
        if (o.gother) o.gother(g).forEach(e => e.classList.toggle('ss-hide', !gAll));
        const show = vis.length > 0 || gAll;
        g.classList.toggle('ss-hide', !show);
        if (show) { shown++; vis.forEach(x => hits.push(x)); if (gAll && !vis.length) hits.push({ g, sc: { s: 9 }, gonly: true }); }
        g._ssLit = show && gAll;
      }
      // other pages' settings, best first, under their page's name
      const xs = ex.filter(x => ok(x.sc)).sort((a, b) => b.sc.s - a.sc.s).slice(0, 12);
      S.xs = xs;
      const bx = o.box && o.box();
      if (bx) {
        if (xs.length) {
          const by = new Map(); xs.forEach((x, i) => { const p = x.e.page; if (!by.has(p)) by.set(p, []); by.get(p).push(Object.assign({ i }, x.e)); });
          bx.innerHTML = o.drawExtra([...by.entries()]); bx.hidden = false;
        } else { bx.innerHTML = ''; bx.hidden = true; }
      }
      S.hits = hits.sort((a, b) => b.sc.s - a.sc.s);
      emptyEl(root, !shown && !xs.length);
      if (o.on) o.on(true);
      const lit = [];
      hits.forEach(x => { if (x.r) { const n = o.rname ? $(o.rname, x.r) : x.r; if (n) lit.push(n); const d = o.rdesc && $(o.rdesc, x.r); if (d && d !== n && !n.contains(d)) lit.push(d); } else if (x.g) { const t = $(o.gtitle, x.g); if (t) lit.push(t); } });
      groups.forEach(g => { if (g._ssLit && !hits.some(x => x.gonly && x.g === g)) { const t = $(o.gtitle, g); if (t) lit.push(t); } });
      if (bx && !bx.hidden) $$('b, .ss-d', bx).forEach(e => lit.push(e));
      mark(lit, Q);
    }
    // to the setting on the full page
    function goRow(key, el) {
      S.q = ''; const i = input(); if (i) i.value = '';
      xBtn(); apply();
      const root = o.root(); if (!root) return;
      let target = el && el.isConnected ? el : null;
      if (!target && key) for (const g of $$(o.group, root)) for (const r of $$(o.row, g)) if (keyOf(r, g) === key) { target = r; break; }
      if (target) jump(target);
    }
    function goBest() {
      const b = S.hits[0], x = S.xs[0];
      if (x && (!b || x.sc.s > b.sc.s + .2)) { const go = x.e.go; S.q = ''; const i = input(); if (i) { i.value = ''; i.blur(); } xBtn(); apply(); if (go) go(); return; }
      if (!b) return;
      const i = input(); if (i) i.blur();
      if (b.gonly) { const g = b.g; S.q = ''; if (i) i.value = ''; xBtn(); apply(); jump(g, 'start'); return; }
      goRow(keyOf(b.r, b.g), b.r);
    }
    function xBtn() { const i = input(); const x = i && i.parentElement && $('.ss-x', i.parentElement); if (x) x.classList.toggle('on', !!(i.value || '').length); }
    function set(v, user) {
      const was = S.q.trim(); S.q = v; xBtn(); apply();
      // cleared after changing something while searching: back to it, lit up
      if (user && was && !v.trim() && S.last) { const k = S.last; S.last = ''; setTimeout(() => goRow(k), 30); }
    }

    document.addEventListener('input', e => { if (e.target !== input()) return; set(e.target.value, true); });
    document.addEventListener('keydown', e => {
      const i = input(); if (!i || e.target !== i) return;
      if (e.key === 'Enter') { e.preventDefault(); if (S.q.trim()) goBest(); }
      else if (e.key === 'Escape' && i.value) { e.preventDefault(); e.stopPropagation(); i.value = ''; set('', true); }
    }, true);
    document.addEventListener('submit', e => { const i = input(); if (i && e.target.contains(i)) e.preventDefault(); }, true);
    document.addEventListener('click', e => {
      const t = e.target; if (!t.closest) return;
      const x = t.closest('.ss-x'); const i = input();
      if (x && i && x.parentElement && x.parentElement.contains(i)) { e.preventDefault(); e.stopPropagation(); i.value = ''; set('', true); i.focus(); return; }
      if (!S.q.trim()) return;
      const root = o.root(); if (!root || !root.contains(t)) return;
      // a section's name: that section, on the full page
      const gt = t.closest(o.gtitle), g = gt && gt.closest(o.group);
      if (gt && g && !t.closest(o.row)) { e.preventDefault(); S.q = ''; if (i) i.value = ''; xBtn(); apply(); jump(g, 'start'); return; }
      const r = t.closest(o.row); if (r) { const g2 = r.closest(o.group); S.last = keyOf(r, g2); }
    }, true);
    // a click in another page's list
    if (o.box) document.addEventListener('click', e => {
      const b = e.target.closest && e.target.closest('[data-ssgo]'); const bx = o.box(); if (!b || !bx || !bx.contains(b)) return;
      e.preventDefault(); e.stopPropagation();
      const x = S.xs[+b.dataset.ssgo]; if (!x) return;
      S.q = ''; const i = input(); if (i) { i.value = ''; i.blur(); } xBtn(); apply();
      if (x.e.go) x.e.go();
    }, true);
    // drawn again (a switch that redraws its page, a choice made in a sheet): the search stays as it was
    const w = o.watch && o.watch();
    if (w) new MutationObserver(() => {
      const i = input();
      if (!i) return;
      if (!i.classList.contains('ss-in')) i.classList.add('ss-in');
      if (S.q && i.value !== S.q) { const f = document.activeElement === document.body; i.value = S.q; if (f && o.refocus) i.focus({ preventScroll: true }); }
      xBtn();
      if (S.q) apply(); else clearMarks();
    }).observe(w, { childList: true });
    const api = { apply, reset() { S.q = ''; S.last = ''; XI = null; clearMarks(); const i = input(); if (i) i.value = ''; xBtn(); }, get q() { return S.q; }, set(v) { const i = input(); if (i) i.value = v; set(v); } };
    return api;
  }

  // reaches a setting on another page once that page is drawn: waits for it, then scrolls and lights it up
  function reach(find, tries = 40) {
    const el = find();
    if (el) { jump(el); return; }
    if (tries > 0) setTimeout(() => reach(find, tries - 1), 75);
  }

  /* ---------- Music: the settings sheet, and the Sound and Make it yours pages ---------- */
  function music() {
    const M = window.GTMusic; if (!M || !$('#sheet')) return;
    const sheet = () => $('#sheet');
    const inSettings = () => !!$('#ssq', sheet());
    // a setting on one of Music's pages, found by its heading or name once the page is drawn
    const finder = (sel, text, up, next) => () => {
      const el = $$(sel, $('#main') || document).find(x => txt(x) === text); if (!el) return null;
      if (next) { const s = el.closest(up); return (s && s.nextElementSibling) || s; }
      return up ? el.closest(up) || el : el;
    };
    const open = (hash, find) => { M.closeSheet(); setTimeout(() => { if (location.hash === '#' + hash) { if (M.render) M.render(); } else location.hash = hash; setTimeout(() => reach(find), 120); }, 240); };
    // the Sound and Make it yours pages, read from what they draw (so new settings there are found too)
    function readPages() {
      const out = [], P = M.ssPages ? M.ssPages() : {};
      for (const [key, [pname, draw]] of Object.entries(P)) {
        const box = document.createElement('div');
        try { draw(box); } catch (e) { console.warn('[settings search] page', key, e); continue; }
        $$('.fx', box).forEach(fx => {
          const h = $('h4', fx), hn = txt(h), d = txt($(':scope > p.s', fx));
          const tags = $$('.chip, .hpb b, .skrow span, .sl span', fx).map(txt).join(' ');
          if (hn) out.push({ name: hn, desc: d, place: pname, tags: tags + ' ' + (TAGS_M[hn] || ''), page: pname, go: () => open(key, finder('.fx h4', hn, '.fx')) });
          $$('.tog', fx).forEach(t => { const b = $('b', t), n = txt(b); if (!n) return; out.push({ name: n, desc: txt($('span', t)), place: pname + (hn ? ' \u203a ' + hn : ''), sub: hn, tags: TAGS_M[n] || '', page: pname, go: () => open(key, finder('.tog b', n, '.tog')) }); });
        });
        $$('.sh', box).forEach(sh => {
          const n = txt($('h2', sh)); if (!n) return;
          const nx = sh.nextElementSibling, d = nx ? txt($('p.s', nx)) : '', tags = nx ? $$('.chip, .look b, .skrow span, .btns button', nx).map(txt).join(' ') : '';
          out.push({ name: n, desc: d, place: pname, tags: tags + ' ' + (TAGS_M[n] || ''), page: pname, go: () => open(key, finder('.sh h2', n, '.sh', true)) });
        });
      }
      // Your taste: its parts have no switches; each opens the page at that part
      const T = [['Shaping your picks', 'Hear more or less of an artist', 'recommendations boost slider artists more less'], ['Resting for a while', 'Artists you rested, and when they come back', 'rest break artist 30 days'], ['Genres you follow', 'The genres and moods your picks come from', 'genres moods follow'], ['Take it with you', 'Export your taste, import it, or start fresh', 'export import backup reset start fresh']];
      T.forEach(([n, d, tags]) => out.push({ name: n, desc: d, place: 'Your taste', tags, page: 'Your taste', go: () => open('taste', finder('.sh h2', n, '.sh', true)) }));
      return out;
    }
    const api = attach({
      input: () => $('#ssq', sheet()), root: () => inSettings() ? sheet() : null, watch: sheet,
      group: '.grp:not(.ssxg)', gtitle: '.eyb', row: '.opt', rname: '.tx b', rdesc: '.tx > span',
      box: () => $('#ssxb', sheet()), extra: readPages,
      drawExtra: groups => groups.map(([p, l]) => `<div class="grp ssxg"><div class="eyb">${esc(p)}</div><div class="box">${l.map(e => `<div class="opt ssgo" data-ssgo="${e.i}" role="button" tabindex="0" style="cursor:pointer"><div class="tx"><b>${esc(e.name)}</b>${e.sub || e.desc ? `<span class="ss-d">${esc([e.sub, e.desc].filter(Boolean).join(' \u00b7 '))}</span>` : ''}</div>${M.ic('chevR')}</div>`).join('')}</div></div>`).join(''),
      on: v => { const s = sheet(); if (s) s.classList.toggle('ssq-on', v); },
      empty: 'Try a word like sound, lyrics, quality or data.',
      tags: n => TAGS_M[n] || '',
      hold: () => hold(),
    });
    // the sheet keeps its height while a search runs, so the box doesn't move under the typing
    const hold = () => { const s = sheet(); if (s && !s.style.minHeight && document.body.classList.contains('sh-on') && inSettings()) s.style.minHeight = Math.min(s.offsetHeight, innerHeight * .92) + 'px'; };
    const free = () => { const s = sheet(); if (s && s.style.minHeight) s.style.minHeight = ''; };
    new MutationObserver(() => { if (!inSettings()) free(); }).observe(sheet(), { childList: true });
    // a new sheet: a new search
    new MutationObserver(() => { if (!document.body.classList.contains('sh-on')) setTimeout(() => { if (!document.body.classList.contains('sh-on')) { api.reset(); free(); } }, 400); }).observe(document.body, { attributes: true, attributeFilter: ['class'] });
    return api;
  }
  // a few more words for Music's own rows, where their text doesn't say it
  const TAGS_M = {
    'Hide slowed, sped-up and nightcore': 'reupload speed', 'Hide 8D and bass-boosted audio': '8d bass boost', 'Hide AI voice covers': 'ai covers fake',
    'Keep AI-made music out': 'ai generated suno udio', 'Quality on Wi-Fi': 'audio bitrate opus', 'Quality on mobile data': 'audio bitrate saver cellular',
    'Colour from the album': 'tint theme colour', 'Translate lyrics to English': 'translation language', 'Lyrics on the lock screen': 'lockscreen locked',
    'Add plays to YouTube Music history': 'recap scrobble count', ListenBrainz: 'scrobble lastfm count', 'Make it yours': 'theme skin look player seek bar colour',
    'Your taste': 'recommendations algorithm picks', 'Never across an album': 'crossfade gapless fade', Crossfade: 'transition gapless blend', Sound: 'equaliser eq crossfade sleep speed pitch volume',
    // names only the one Settings has (settings8.js)
    'Back up Music now': 'backup export save file', 'Back up every week': 'backup automatic weekly', 'Restore Music': 'backup import', 'Player style': 'now playing look cover canvas turntable vinyl', Equaliser: 'eq bass treble', 'Your headphones': 'autoeq earbuds airpods',
    'Crossfade and Automix': 'dj mix transition gapless blend fade', 'Slowed + reverb, Sped up': 'nightcore daycore', 'Sleep timer': 'bedtime off after', 'Slop filter': 'junk spam strict relaxed', 'Lock screen look': 'lockscreen clock', 'Bring your music': 'spotify import playlists', 'YouTube Music': 'sync account', Storage: 'space disk used', 'Player': 'now playing', 'Kept out': 'never play block ai explicit',
  };

  /* ---------- Video: Settings (index.html) ---------- */
  function video() {
    const app = $('#app'); if (!app) return;
    return attach({
      input: () => $('#stq'), root: () => $('#stb'), watch: () => app,
      group: '.st-g', gtitle: 'h2', gnote: ':scope > .note', row: '.lr', rname: '.lr-t', rdesc: '.lr-t small',
      gother: g => [...g.children].filter(e => e.tagName !== 'H2' && !(e.classList.contains('lst') && $('.lr', e))),
      on: v => { document.body.classList.toggle('stq-on', v); },
      empty: 'Try a word like captions, quality, Shorts or history.',
      tags: n => TAGS_V[n] || '',
      gtags: g => GTAGS_V[(g.id || '').replace(/^st-/, '')] || '',
    });
  }
  const TAGS_V = {
    'Quality on Wi-Fi': 'resolution hd 1080p 720p', 'Quality on mobile data': 'resolution cellular saver', 'Double-tap to skip': 'seek seconds forward back rewind',
    'Level volume': 'loudness normalise quiet loud', 'Ambient glow': 'ambient mode light colour color background', 'Ambient light': 'ambient mode glow colour color background', 'Default speed': 'playback rate faster slower', Captions: 'subtitles cc language',
    'Autoplay next video': 'next continue', 'Resume where you left off': 'continue position', 'Theme': 'dark black grey battery amoled night',
    Thumbnails: 'clickbait dearrow', 'Open the app on': 'start startup launch home', 'Show view counts': 'numbers views',
    'Fix clickbait titles': 'dearrow titles', Language: 'language translate translation english korean spanish french 한국어 español français idioma langue', 'Original video titles': 'translation translated language english title auto translate', 'Shorts a day': 'limit cap reels', 'Muted previews in Feed': 'autoplay preview data',
    'Download quality': 'offline resolution', 'Download on Wi-Fi only': 'data offline', 'Tell me about updates': 'notifications version',
    'Pause watch history': 'privacy tracking', 'Clear watch history': 'privacy delete erase', Size: 'text font zoom bigger smaller scale',
    'Switch account': 'channel google login sign in another change user', 'Open YouTube links here': 'default links youtube app',
  };
  const GTAGS_V = { skip: 'sponsorblock ads segments', slop: 'filter strict relaxed balanced junk spam', home: 'shelves rows edit', feed: 'shorts account youtube', look: 'appearance theme', devices: 'laptop pc phone pair sync', downloads: 'offline', data: 'privacy history reset export', about: 'version privacy policy legal' };

  /* ---------- the Windows app: Settings ---------- */
  function desk() {
    const view = $('#view'); if (!view) return;
    const api = attach({
      input: () => $('#stq'), root: () => $('#view .stw > div:last-child'), watch: () => view,
      group: '.sts', gtitle: 'h2', gnote: ':scope > p', row: '.sr', rname: '.t b', rdesc: '.t small',
      gother: g => [...g.children].filter(e => e.tagName === 'P').concat($$('.sl > *', g).filter(e => !e.classList.contains('sr'))),
      on: v => { document.body.classList.toggle('stq-on', v); $$('#stn a').forEach(a => { const s = $('#s-' + a.dataset.k); a.classList.toggle('ss-off', v && !!s && s.classList.contains('ss-hide')); }); },
      empty: 'Try a word like captions, quality, theme or history.',
      tags: n => TAGS_V[n] || TAGS_D[n] || '',
      gtags: g => GTAGS_V[(g.id || '').replace(/^s-/, '')] || GTAGS_D[(g.id || '').replace(/^s-/, '')] || '',
      refocus: true,
    });
    // Ctrl+F (and /) find a setting, as they would on a web page
    document.addEventListener('keydown', e => {
      const i = $('#stq'); if (!i) return;
      const typing = /^(INPUT|TEXTAREA|SELECT)$/.test((document.activeElement || {}).tagName || '');
      if ((e.key === 'f' && (e.ctrlKey || e.metaKey)) || (e.key === '/' && !typing)) { e.preventDefault(); i.focus(); i.select(); }
    });
    return api;
  }
  const TAGS_D = { 'Skip back and forward': 'seek seconds double tap rewind j l', 'Caption size': 'subtitles text font', 'Caption background': 'subtitles outline box', 'Open the window on': 'start startup launch', Country: 'region charts location', 'Export everything': 'backup', 'Reset Feed': 'clear forget' };
  const GTAGS_D = { shorts: 'shorts reels limit', account: 'youtube google sign in', music: 'country charts radio podcasts', sync: 'phone laptop pair devices' };

  window.GTSetSearch = { attach, flash, jump, reach, score: (q, e) => score(prep(q), fieldsOf(e)), _w: words,
    // other words for a setting, by its name (settings8.js)
    tags: n => [TAGS_M[n], TAGS_V[n], TAGS_D[n]].filter(Boolean).join(' ') };
  const boot = () => {
    if (window.GTMusic && $('#sheet')) window.GTSetSearch.music = music();
    else if (document.body && document.body.dataset.page === 'settings') window.GTSetSearch.desk = desk();
    else if ($('#app')) window.GTSetSearch.video = video();
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
