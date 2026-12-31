/* genretube: Settings for Video and Settings for Music (approved boards: design-lab/settings and design-lab/you-settings,
   31 Dec 2026). Video's gear opens Video's (gt.js, #settings), Music's gear Music's (music.js, #settings), and the Windows
   app has both (mocks/desktop/settings.html). Every setting is one line in pages() below; sides() says which of the two it
   is in (theme, size, language and accounts are in both); the parts that show what a setting does are in VIZ.
   A page of the other side opens in place: its address is that side's letter and its name ('m-sound', 'v-play'; 'm' and
   'v' alone are the lists), so no link ever has to leave the page you are on. Nothing here keeps values of its own: Video's stay in gt.app.v1 (gt.js; gt.d.prefs on Windows) and Music's in
   gt.music.set (music.js), read and written where they always were, so either side can change the other's.

   GTSet.draw(el, path, host, fresh)   draws Settings (path '') or one of its pages ('sound') into el
   host = {
     kind: 'video' | 'music' | 'desk',
     get(k), set(k, v)        Video's own settings (left out: read from gt.app.v1)
     go(path), back(path)     to a page of Settings; the arrow (path: where it goes when there is nothing to go back to)
     video(url), music(hash)  a page on the Video side, a page of Music
     say(text, undo), ask(title, text, button, fn)
     act: { name: fn }        this host's own way of doing one of ACT below
     wide()                   the list stays on the left (Windows)
   } */
(function () {
  'use strict';
  if (window.GTSet) return;
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const N = window.GTNative || null, can = k => !!(N && N[k]);
  const nf = n => Number(n || 0).toLocaleString('en-US'), nOf = (n, w) => `${nf(n)} ${w}${n === 1 ? '' : 's'}`;
  const J = (k, d) => { try { return JSON.parse(localStorage.getItem(k) || 'null') || d; } catch (e) { return d; } };
  const put = (k, v) => { const s = typeof v === 'string' ? v : JSON.stringify(v); try { if (window.gtStore) gtStore.set(k, s); else localStorage.setItem(k, s); } catch (e) { /* full */ } };
  const T = s => window.GTLang ? GTLang.t(s) : s;

  const P = {
    chevL: 'M14.5 5.5 8 12l6.5 6.5', chevR: 'M9.5 5.5 16 12l-6.5 6.5', search: 'M10.5 17.5a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM15.5 15.5l5 5', x: 'M6 6l12 12M18 6 6 18', check: 'M5 12.5l4.5 4.5L19 7.5', plus: 'M12 5v14M5 12h14',
    look: 'M12 3.500a8.500 8.500 0 1 0 0 17c1.500 0 2-1 1.600-2.200-.5-1.500.4-2.800 2-2.800h2.100c1.700 0 2.800-1.300 2.800-3.200C20.500 7.300 16.700 3.500 12 3.500zM7.800 12h.01M9.500 8h.01M14.200 7.500h.01',
    sound: 'M5 9v6M8.500 6v12M12 3.500v17M15.500 7v10M19 10v4', play: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM10 8.600v6.800l5.400-3.400z', clean: 'M12 3.500l7 2.500v5.500c0 4.300-2.900 7.500-7 9-4.100-1.500-7-4.700-7-9V6zM9 12l2.200 2.200L15.200 10',
    skip: 'M5 6v12l8-6zM13 6v12l6.500-6zM20.500 6v12', home: 'M4 11l8-6.500 8 6.500v8.500h-5.500v-5.500h-5v5.500H4z', lyr: 'M7 3.500h10v17H7zM10 8h4M10 11.500h4M10 15h2', dl: 'M12 4v11M7.500 10.500 12 15l4.500-4.500M5 19.500h14',
    acc: 'M4 5h11v9H4zM2.500 17h12M17.500 9h4v10h-4zM19.500 16.500h.01', data: 'M4 12a8 8 0 1 0 2.400-5.700M4 4v4h4M12 8v4.500l3 2', about: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 11v5.500M12 7.700h.01',
    music: 'M9 18V6.200l10.500-2.400v11.700M9 18a2.500 2.500 0 1 1-5 0 2.500 2.500 0 0 1 5 0zM19.500 15.500a2.500 2.500 0 1 1-5 0 2.500 2.500 0 0 1 5 0z', video: 'M3.500 5.500h17v13h-17zM10.300 9.200v5.600l4.700-2.800z'
  };
  const ic = k => `<svg class="ks" viewBox="0 0 24 24" aria-hidden="true"><path d="${P[k]}"/></svg>`;

  /* ---------- where the values live ---------- */
  let H = null, R = null, page = '', q = '', rows = null;
  const desk = () => !!H && H.kind === 'desk', here = () => desk() ? 'this PC' : window.GT_DESKTOP ? 'this computer' : 'this phone';
  // Music's settings as music.js starts with them: what shows before Music was ever opened
  const MD = { slow: true, eightd: true, aicov: true, aiart: true, aiok: [], juke: true, covers: false, ytm: false, lb: '', lbUser: '', q: 'high', qm: 'normal', trans: true, tint: 'soft', np: 'ambient', seek: 'wavy', skin: 'genretube', eqOn: false, eq: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0], eqp: 'flat', level: true, skipq: false, fadep: true, xf: 0, xfalb: true, amix: false, speed: 1, semi: 0, lockp: false, verb: false,
    dlwifi: false, dlauto: true, keep: false, keepMB: 1000, autobk: false, hp: null };
  // Video's, as gt.js starts with them
  const VD = { glow: 1, q: 'auto', sp: '1', cc: 'off', auto: 1, resume: 1, aisum: 1, origt: 0, sb_sponsor: 1, sb_selfpromo: 1, sb_interaction: 1, sb_intro: 0, sb_outro: 1, sbbar: 1, slop: 1, dearrow: 1, why: 1, theme: 'dark', thumbs: 'orig', uiscale: '1.06', views: 1, dq: '720', wifi: 1, shortsCap: '15', preview: 'wifi', dtap: '10', start: 'home', loud: 1, minlen: '0', deflen: 'any', share: 0 };
  // Music itself, when it is open in this window: on this page, or on the one this page sits in
  function live() { for (let w = window; ; w = w.parent) { try { if (w.GTMusic && w.GTMusic.setv) return w.GTMusic; } catch (e) { return null; } if (w === w.parent) return null; } }
  let MS = null, AS = null;   // read once for each drawing
  const mst = () => { const L = live(); return L ? L.SET : MS || (MS = J('gt.music.set', {})); };
  const mget = k => { const v = mst()[k]; return v === undefined ? MD[k] : v; };
  function mset(o) {
    const L = live(); if (L) { L.setv(o); return; }
    const s = Object.assign(J('gt.music.set', {}), o); put('gt.music.set', s); MS = s;   // an open Music hears it (its storage listener)
  }
  // Video's settings from a page that isn't Video's: gt.js takes the change in through its storage listener. Before Video
  // was ever opened there is no gt.app.v1 to change: the choices wait in gt.app.set, which gt.js reads when it starts
  const app = () => AS || (AS = J('gt.app.v1', null) || {});
  const vget = k => { if (H.get) return H.get(k); const w = J('gt.app.set', {}); if (k in w && !app().v) return w[k]; const v = (app().set || {})[k]; return v === undefined ? VD[k] : v; };
  function vset(k, v) {
    if (H.set) { H.set(k, v); return; }
    const s = J('gt.app.v1', null);
    if (!s || s.v !== 2) { const w = J('gt.app.set', {}); w[k] = v; put('gt.app.set', w); return; }
    s.set = Object.assign({}, s.set, { [k]: v }); put('gt.app.v1', s); AS = s;
  }
  // changes something in Video's library from outside gt.js; the way back is returned
  function vlib(fn) {
    const s = J('gt.app.v1', null); if (!s || s.v !== 2) return null;
    const was = {}; for (const [k, v] of Object.entries(fn(s))) { was[k] = s[k]; s[k] = v; } put('gt.app.v1', s); AS = s;
    return () => { const n = J('gt.app.v1', null); if (n) { Object.assign(n, was); put('gt.app.v1', n); AS = n; } };
  }

  const MK = { mq: 'q', mqm: 'qm', np: 'np', seek: 'seek', tint: 'tint', skin: 'skin', eqOn: 'eqOn', eqp: 'eqp', eq: 'eq', hp: 'hp', level: 'level', skipq: 'skipq', fadep: 'fadep', xfalb: 'xfalb', semi: 'semi', lockp: 'lockp', verb: 'verb', slow: 'slow', eightd: 'eightd', aicov: 'aicov', aiart: 'aiart', juke: 'juke', covers: 'covers', trans: 'trans', dlwifi: 'dlwifi', dlauto: 'dlauto', keep: 'keep', ytm: 'ytm', lb: 'lb', lbUser: 'lbUser', autobk: 'autobk' };
  const ask = (f, d) => { try { return N[f](); } catch (e) { return d; } };
  // what isn't one plain value
  const SP = {
    mix: { get: () => mget('amix') ? 'auto' : String(mget('xf') || 0), set: v => mset(v === 'auto' ? { amix: true } : { amix: false, xf: +v }) },
    speed: { get: () => Math.round(mget('speed') * 100), set: v => mset({ speed: v / 100 }) },
    keepmb: { get: () => String(mget('keepMB') || 1000), set: v => mset({ keepMB: +v }) },
    shorts: { get: () => { const n = Math.round(+vget('shortsCap')); return Number.isFinite(n) ? n : 15; }, set: v => vset('shortsCap', String(v)) },
    hpause: { get: () => H.hpause ? H.hpause() : app().hpause ? 1 : 0, set: v => { if (H.act && H.act.hpause) H.act.hpause(v); else vlib(() => ({ hpause: v ? 1 : 0 })); } },
    lang: { get: () => window.GTLang ? GTLang.saved : '', set: v => { if (v !== GTLang.saved) GTLang.set(v); } },
    uiscale: { get: () => can('uiScale') ? String(Math.round(ask('uiScale', 1.06) * 100) / 100) : vget('uiscale'), set: v => { vset('uiscale', v); if (can('setUiScale')) { N.setUiScale(+v); let w = window; try { while (w !== w.parent) w = w.parent; if (w.GT_FITVP) { w.GT_FITVP(); return; } } catch (e) { /* not ours */ } location.reload(); } } },
    updnote: { get: () => can('updNote') ? !!ask('updNote', true) : true, set: v => { vset('updnote', v ? 1 : 0); if (can('setUpdNote')) N.setUpdNote(!!v); } },
    lockon: { get: () => lockOn(), set: v => lockSet(v) },
    lock: { get: () => can('lockLook') ? ask('lockLook', 'poster') : 'poster', set: v => { if (v === 'mine' || !can('setLockLook')) { if (can('lockLooks')) N.lockLooks(); } else N.setLockLook(v); } },
    sleep: { get: () => sleepAt(), set: v => { const L = live(); if (L && L.sleep) L.sleep(v); else { put('gt.music.do', { k: 'sleep', v, at: Date.now() }); setTimeout(() => { if (sleepAt() === 'off' && v !== 'off') H.say('Play something in Music first'); else paint(); }, 700); } } },
    dtheme: { get: () => localStorage.getItem('gt.desk.theme') || 'wall', set: v => H.theme && H.theme(v) },
    origt: { get: () => vget('origt'), set: v => { vset('origt', v); if (!H.set) try { if (v) localStorage.setItem('gt.origt', '1'); else localStorage.removeItem('gt.origt'); } catch (e) { /* full */ } } },
  };
  const val = k => { const x = k in SP ? SP[k].get() : k in MK ? mget(MK[k]) : vget(k); return x === undefined && k === 'qm' ? vget('q') : x; };   // mobile data follows Wi-Fi until it is chosen
  // on or off: Music keeps true and false, Video 1 and 0 (Windows true and false)
  const store = (k, v) => { if (k in SP) SP[k].set(v); else if (k in MK) mset({ [MK[k]]: v }); else vset(k, v); };
  const v = new Proxy({}, { get: (_, k) => typeof k === 'string' ? val(k) : undefined });

  // the lock screen's player: on only when Android lets it
  const lockCan = () => can('lockPlayer') && can('lockAllowed');
  const lockOn = () => lockCan() && !!ask('lockPlayer', false) && !!ask('lockAllowed', false);
  let lockT = 0;
  function lockSet(on) {
    if (!lockCan()) return;
    try { N.setLockPlayer(!!on); if (on && !N.lockAllowed()) { N.lockAllow(); clearInterval(lockT); let n = 0; lockT = setInterval(() => { if (!R || !R.isConnected || ++n > 60) { clearInterval(lockT); return; } if (ask('lockAllowed', false)) { clearInterval(lockT); paint(); } }, 1000); } } catch (e) { /* an older app */ }
  }
  // the sleep timer runs in Music; what it is set to is told in gt.music.sleep
  function sleepAt() { const L = live(), s = L && L.sleepIs ? L.sleepIs() : J('gt.music.sleep', null); return !s ? 'off' : s.end ? s.end : s.at > Date.now() ? String(s.min || '') : 'off'; }

  /* ---------- names and numbers from the app ---------- */
  const STY = { ambient: ['Ambient', 'The cover, with its colours spread behind it'], turntable: ['Turntable', 'A record that turns while it plays'], canvas: ['Canvas', 'The artist, full screen'], glass: ['Glass', 'Frosted controls over the cover’s light'] };
  const EQP = { flat: ['Flat', [0, 0, 0, 0, 0, 0, 0, 0, 0, 0]], bass: ['Bass', [6, 5, 4, 2, 0, 0, 0, 0, 0, 0]], treble: ['Treble', [0, 0, 0, 0, 0, 1, 2, 4, 5, 6]], vocal: ['Vocals', [-2, -2, -1, 0, 2, 4, 4, 2, 0, -1]], loud: ['Loudness', [5, 4, 2, 0, -1, -1, 0, 2, 4, 5]], acoustic: ['Acoustic', [3, 3, 2, 1, 1, 1, 2, 3, 2, 1]], night: ['Late night', [-2, -1, 0, 1, 2, 2, 1, -1, -3, -5]] };
  // the catalog's own figures: from the page that has it open, else the ones this version came with
  const pd = () => { let c = H && H.pd; if (!c) try { c = top.GT_CATALOG; } catch (e) { c = null; } return c && c.slop ? c : { slop: { relaxed: 66, balanced: 112, strict: 281 }, nch: 1547, nvid: 29208, built: '2026-12-07' }; };
  const SLOP = () => { const s = pd().slop; return [['Relaxed', s.relaxed, 'Hides only channels that fail two or more checks. More shows up, some of it junk.'], ['Balanced', s.balanced, 'Hides every channel that fails a check. Recommended.'], ['Strict', s.strict, 'Also hides channels with a warning, like weak likes or bait-ish titles. Less shows up.']]; };
  const LOCK = { today: 'Today', depth: 'Depth', words: 'Words first', side: 'Clock on the side', poster: 'Poster', vinyl: 'Record', quiet: 'Quiet', glass: 'Glass', mine: 'Yours' };
  const SEGS = [['sb_intro', 2, 8, '#00e5e5', 'Intro animations'], ['sb_sponsor', 15, 26, '#00d400', 'Sponsors'], ['sb_selfpromo', 44, 51, '#ffe600', 'Self-promotion'], ['sb_interaction', 63, 67, '#cc33ff', '“Like and subscribe” reminders'], ['sb_outro', 90, 100, '#3d6bff', 'End cards and credits']], SCOL = Object.fromEntries(SEGS.map(s => [s[0], s[3]]));
  const VQ = [['auto', 'Auto', 'Best for your connection'], ['1080', '1080p'], ['720', '720p'], ['480', '480p'], ['360', 'Data saver', '360p, about 0.3 GB an hour']];
  const DTH = [['wall', 'Glass'], ['forest', 'Forest'], ['dark', 'Dark'], ['light', 'Light']];
  // what an hour of music costs, from the streams your songs really got (music.js measures them)
  const QKB = { high: 140, normal: 130, low: 50 };
  const mbh = k => { const o = ((dwl().bw || {})[k]) || [], kb = o[1] >= 3 ? o[0] / o[1] : QKB[k]; return Math.round(kb * 3600 / 8 / 1000 / 5) * 5; };
  const AQ = () => [['high', 'High', `Opus, about ${mbh('high')} MB an hour`], ['normal', 'Normal', `AAC, about ${mbh('normal')} MB an hour`], ['low', 'Data saver', `About ${mbh('low')} MB an hour`]];
  const lname = () => window.GTLang ? GTLang.name : 'English';
  const size = mb => mb >= 1000 ? (mb / 1000).toFixed(mb >= 10000 ? 0 : 1).replace(/\.0$/, '') + ' GB' : Math.round(mb) + ' MB';

  /* ---------- what is on the device ---------- */
  let DWL = null, DLS = null, CUR = null;
  const dwl = () => DWL || (DWL = J('gt.music.dl', {}));
  function dls() {
    if (DLS) return DLS;
    let l = []; try { l = JSON.parse(ask('dlList', '[]')) || []; } catch (e) { l = []; }
    const W = dwl(), own = W.own || {}, kept = W.kept || {}, inList = id => Object.values(W.m || {}).some(m => (m.ids || []).includes(id));
    const o = { songs: 0, vids: 0, mbS: 0, mbV: 0, mbK: 0, kept: 0 };
    for (const x of l) {
      if (x.state !== 'done') continue; const mb = x.mb != null ? +x.mb : (x.bytes || x.total || 0) / 1e6;
      if (!x.music) { o.vids++; o.mbV += mb; } else if (kept[x.id] && !own[x.id] && !inList(x.id)) { o.kept++; o.mbK += mb; } else { o.songs++; o.mbS += mb; }
    }
    return (DLS = o);
  }
  // the song on now, or the last one: its cover shows in the pictures of the players. Read once
  function song() {
    const L = live(); if (L) { const S = L.ST; return { a: S.cur || (S.recent || [])[0] || null, b: (S.queue || [])[0] || (S.radio || [])[0] || (S.recent || [])[1] || null }; }
    if (!CUR) { const S = J('gt.music.v1', {}); CUR = { a: S.cur || (S.recent || [])[0] || null, b: (S.queue || [])[0] || (S.radio || [])[0] || (S.recent || [])[1] || null }; }
    return CUR;
  }
  const ICON = () => (desk() ? 'img/' : 'icons/') + 'icon-192.png';
  const artOf = t => t && t.th ? String(t.th).replace(/=w\d+-h\d+/, '=w544-h544') : t && t.id && /^[\w-]{11}$/.test(t.id) ? `https://i.ytimg.com/vi/${t.id}/hqdefault.jpg` : '';
  const cover = () => { const L = live(), a = song().a; return a ? (L && L.art ? L.art(a) : artOf(a)) || ICON() : ICON(); };
  const nextc = () => { const L = live(), b = song().b; return b ? (L && L.art ? L.art(b) : artOf(b)) || cover() : cover(); };
  // a frame for the video that hops: the last one you watched
  const frame = () => { const h = H.last ? H.last() : ((app().hist || [])[0] || {}).id; return h && /^[\w-]{11}$/.test(h) ? `https://i.ytimg.com/vi/${h}/hqdefault.jpg` : ''; };

  // the same one as a row of the app shows it, for Look
  const lastv = () => { if (H.lastv) return H.lastv(); const h = (app().hist || [])[0], x = h && (app().vx || {})[h.id]; return x && x.t ? { id: h.id, t: x.t, c: x.ch || '', w: x.views ? `${nf(x.views)} views` : '' } : null; };

  // accounts: the phone knows at once whether you are signed in; the Windows app is asked
  let YT = { on: can('signedIn') && ask('signedIn', false), known: can('signIn') };
  const ytName = () => { try { const a = window.GTSignIn && GTSignIn.account && GTSignIn.account(); return (a && a.n) || ''; } catch (e) { return ''; } };
  function ytAsk() {
    if (can('signIn') && can('signedIn')) { const on = !!ask('signedIn', false); if (on !== YT.on) { YT.on = on; paint(); } }
    if (!can('signIn')) return;
    if (desk()) fetch('/api/signedin').then(r => r.json()).then(d => { const on = !!(d && d.signedIn); if (on !== YT.on) { YT.on = on; paint(); } }).catch(() => { });
  }
  const subJob = () => J('gt.subjob', null);
  function subText() {
    const j = subJob(); if (!j) return 'Checked for slop and sorted into genres; you choose what to follow';
    return j.state === 'checking' ? `Checking in the background: ${Object.keys(j.res || {}).length} of ${j.ch.length}` : j.state === 'ready' ? 'The report is ready' : `Done: following ${j.followed || 0}`;
  }
  const paired = () => { try { return !!(window.GTSync && GTSync.paired()); } catch (e) { return false; } };
  const kept = () => {
    const L = live(), S = L ? L.ST : null, nv = S ? Object.keys(S.never || {}).length : 0, ai = S && S.left && S.left.ai || 0;
    return !S ? 'Artists you never play, and AI-made songs' : [nv ? `${nOf(nv, 'artist')} you never play` : 'Artists you never play', mget('aiart') === false ? 'AI filter off' : `${ai} AI-made kept out this week`].join(' · ');
  };
  const ver = () => (can('version') && ask('version', '')) || 'web';
  const histN = () => H.histN ? H.histN() : (app().hist || []).length;

  /* ---------- every setting, and where it lives ---------- */
  const Hd = t => ({ y: 'h', t }), S = (k, n, d) => ({ y: 's', k, n, d }), C = (k, n, d, o) => ({ y: 'c', k, n, d, o }), G = (a, n, d, v2, x) => ({ y: 'g', a, n, d, v: v2, x }), Z = (z, n, d) => ({ y: 'z', z, n, d }), Rg = (k, n, a, b, st, f) => ({ y: 'r', k, n, a, b, st, f }), A = (a, n, d, bad) => ({ y: 'a', a, n, d, bad }), Pg = t => ({ y: 'p', t });
  const shortsAt = n => n < 0 ? 101 : Math.min(100, n), shortsTxt = n => n === 0 ? 'No Shorts' : n < 0 ? 'No limit on Shorts' : `${n} Short${n === 1 ? '' : 's'} a day`, nameIn = (o, x) => (o.find(y => y[0] === String(x)) || ['', ''])[1];
  function pages() {
    const D = desk(), ph = !D && !window.GT_DESKTOP, L = live(), dl = can('dlStart'), lk = lockCan(), signIn = can('signIn'), j = subJob();
    const dn = dl ? dls() : null;
    return [
      { id: 'look', n: 'Look', sum: () => `${STY[v.np] ? STY[v.np][0] : 'Ambient'} player, ${D ? nameIn(DTH, v.dtheme).toLowerCase() : v.theme === 'dark' ? 'pure black' : 'dark grey'}`, rows: [
        Z('players', 'Player style', 'Ambient, Turntable, Canvas, Glass'), Hd('Seek bar'), Z('seek', 'Seek bar', 'Wavy, Waveform, Heartbeat, Slim'),
        Hd('Music'), C('tint', 'Colour from the album', 'Music takes on the colour of what’s playing', [['off', 'Off'], ['soft', 'Subtle'], ['strong', 'Strong']]), C('skin', 'Skin', 'Each one changes the whole app, not just the colours', [['genretube', 'genretube'], ['mono', 'Monolith'], ['glass', 'Liquid glass'], ['warm', 'Warm paper']]),
        Hd('The whole app'), D ? C('dtheme', 'Theme', 'Glass lets your desktop show through', DTH) : Z('theme', 'Theme', 'Pure black or dark grey'),
        can('setUiScale') && C('uiscale', 'Size', '', [['1', 'Smaller', 'More on screen'], ['1.06', 'Default', 'A little smaller than YouTube'], ['1.15', 'Larger', 'Text and buttons at YouTube’s size']]),
        C('start', D ? 'Open the window on' : 'Open the app on', '', [['home', 'Home'], ['feed', 'Feed'], ['genres', 'Genres'], ['following', 'Following'], ['music', 'Music']]),
        window.GTLang && C('lang', 'Language', 'Titles and lyrics stay as they are', [['', D ? 'Same as Windows' : window.GT_DESKTOP ? 'Same as my computer' : 'Same as my phone'], ...Object.entries(GTLang.all)]),
        C('thumbs', 'Thumbnails', 'As the creator made them', [['orig', 'Original'], ['dearrow', 'DeArrow', 'Frames from the video, less clickbait']]), S('views', 'Show view counts'), A('rlook', 'Reset the look', 'Player, seek bar, skin and colour. Nothing else changes.')] },
      { id: 'sound', n: 'Sound', sum: () => `${!v.eqOn ? 'Equaliser off' : v.eqp === 'hp' && v.hp ? 'Tuned for ' + v.hp.n : v.eqp === 'custom' || !EQP[v.eqp] ? 'Your own sound' : EQP[v.eqp][0]}, ${v.mix === 'auto' ? 'Automix' : v.mix === '0' ? 'no crossfade' : v.mix + ' second crossfade'}`, rows: [
        Z('eq', 'Equaliser', 'Bass, treble, vocals and more'), G('hp', v.hp ? v.hp.n : 'Your headphones', v.hp ? 'Tuned for them by AutoEQ. Tap to change' : 'Pick your model: AutoEQ has tuned over 8,000'),
        Hd('Between songs'), Z('decks', 'Crossfade and Automix', 'How one song runs into the next'), S('xfalb', 'Never across an album', 'Songs from the same album play straight through, as made'),
        Hd('Volume'), S('level', 'Level volume', 'Loud songs turned down and quiet ones up'), S('skipq', 'Skip silence', 'Hops over long quiet gaps, and moves on when a song ends in silence'), S('fadep', 'Fade on pause', 'Eases out instead of stopping dead'),
        Hd('Speed and pitch'), Z('presets', 'Slowed + reverb, Sped up', 'Speed and pitch in one tap'), Rg('speed', 'Speed', 50, 150, 5, x => (x / 100).toFixed(2) + '×'), Rg('semi', 'Pitch', -6, 6, 1, x => (x > 0 ? '+' : '') + x + ' semitones'), S('lockp', 'Lock them together', 'Slower is lower, like a record played slow'), S('verb', 'Add reverb', 'A big room around the song'),
        ...(L || D ? [Hd('Sleep timer'), Object.assign(C('sleep', '', 'The music fades out over the last minute', [['off', 'Off'], ['15', '15 min'], ['30', '30 min'], ['45', '45 min'], ['60', '1 hour'], ['song', 'End of song'], ['album', 'End of album']]), { sn: 'Sleep timer' })] : []),
        A('rsound', 'Reset the sound', 'Equaliser, volume, crossfade, speed and pitch. Nothing else changes.')] },
      { id: 'hp', in: 'sound', n: 'Your headphones', rows: [Z('hp')] },
      { id: 'play', n: 'Playback', sum: () => D ? nameIn(VQ, v.q) : `${nameIn(VQ, v.q)} on Wi-Fi, ${nameIn(VQ, v.qm)} on mobile data`.replace(', Data saver', ', data saver'), rows: [
        Hd('Video'), C('q', 'Quality on Wi-Fi', D ? 'Auto picks the best your connection can hold' : '', VQ), C('qm', 'Quality on mobile data', D ? 'This PC always counts as Wi-Fi, so it plays at the Wi-Fi quality' : 'Changes from the next video', D ? VQ.map(x => x.slice(0, 2)) : VQ), C('sp', 'Default speed', '', [['0.75', '0.75×'], ['1', 'Normal'], ['1.25', '1.25×'], ['1.5', '1.5×'], ['2', '2×']]),
        C('cc', 'Captions', '', [['off', 'Off'], ['on', 'When available'], ['tr', 'Translated to ' + lname()]]),
        ...(D ? [C('ccs', 'Caption size', '', [['0.75', '75%'], ['1', '100%'], ['1.25', '125%'], ['1.5', '150%'], ['2', '200%']]), C('ccbg', 'Caption background', '', [['box', 'Dark box'], ['shadow', 'None, outlined text']])] : []),
        C('dtap', D ? 'Skip back and forward' : 'Double-tap to skip', D ? 'The player’s skip buttons and the J and L keys' : '', [['5', '5 s'], ['10', '10 s'], ['15', '15 s'], ['30', '30 s']]),
        S('auto', 'Autoplay next video', 'Only from your genres, never Shorts'), S('resume', 'Resume where you left off'), S('loud', 'Level volume', 'Loud videos turned down and quiet ones up'), S('glow', 'Ambient glow', 'A soft light from the video around the player'), S('aisum', 'YouTube’s AI summaries', 'At the top of a video’s description, when YouTube wrote one'), S('origt', 'Original video titles', 'As the creator wrote them, not YouTube’s English translation'),
        can('openLinks') && G('ytlinks', 'Open YouTube links here', can('linksOn') && ask('linksOn', false) ? 'YouTube links from other apps open in genretube' : 'Turn on in Android settings: Open by default, then add the YouTube links', can('linksOn') && ask('linksOn', false) ? 'On' : 'Off'),
        Hd('Music'), C('mq', 'Quality on Wi-Fi', '', AQ()), C('mqm', 'Quality on mobile data', '', AQ()),
        D && H.country && G('country', 'Country', 'Charts, podcasts and radio stations from here', H.country())] },
      { id: 'clean', n: 'Slop filter', sum: () => { const s = SLOP()[v.slop] || SLOP()[1]; return `${s[0]}, ${s[1]} channels hidden`; }, rows: [
        Z('dots', 'Slop filter', 'Relaxed, Balanced, Strict'), S('dearrow', 'Fix clickbait titles', 'Shows the title DeArrow users rewrote'), !D && S('why', 'Show why a channel passed', 'The check card on every creator page'),
        Hd('In Music'), S('slow', 'Hide slowed, sped-up and nightcore'), S('eightd', 'Hide 8D and bass-boosted audio'), S('aicov', 'Hide AI voice covers'), S('aiart', 'Keep AI-made music out', 'When unsure, it plays'), S('juke', 'Hide jukebox re-upload channels'), S('covers', 'Allow covers by real people'), G('kept', 'Kept out', kept())] },
      { id: 'skip', n: 'Skip segments', sum: () => { const n = SEGS.filter(s => v[s[0]]).length; return n ? `${n} of 5 kinds skipped` : 'Off'; }, rows: [
        Z('skip'), S('sb_sponsor', 'Sponsors', 'Paid promotions read by the creator'), S('sb_selfpromo', 'Self-promotion', 'Merch, Patreon, their other channels'), S('sb_interaction', '“Like and subscribe” reminders'), S('sb_intro', 'Intro animations'), S('sb_outro', 'End cards and credits'), S('sbbar', 'Show skipped parts on the progress bar'), Pg('Skips parts other viewers marked, using SponsorBlock.')] },
      { id: 'home', n: 'Home, Feed and Shorts', sum: () => shortsTxt(v.shorts), rows: [
        Z('shorts', 'Shorts a day', 'None, a number, or no limit'), Hd('Feed'), !D && C('preview', 'Muted previews in Feed', 'The video you stop on plays without sound', [['off', 'Off'], ['wifi', 'On Wi-Fi'], ['on', 'Always']]), A('freset', 'Reset Feed', 'Start it fresh, as if you’d never scrolled it'),
        Hd('Home'), G('edithome', 'Edit Home', 'Reorder the shelves, hide the ones you don’t want'), C('minlen', 'Hide short videos', 'On Home and in your Feed', [['0', 'Off'], ['5', 'Under 5 min'], ['10', 'Under 10'], ['20', 'Under 20']]), C('deflen', 'How long you usually have', '', [['any', 'Any'], ['short', 'Under 20 min'], ['mid', '20–45'], ['long', '45–90'], ['xl', 'Over 90']])] },
      { id: 'lyr', n: lk ? 'Lyrics and lock screen' : 'Lyrics', sum: () => lk ? v.lockon ? `${LOCK[v.lock] || 'Poster'} on the lock screen` : 'Lock screen off' : v.trans ? 'Translated to ' + lname() : 'In their own language', rows: [
        lk && can('lockLook') && Z('locks', 'Lock screen look', 'Today, Depth, Words first, Clock on the side, Poster, Record, Quiet, Glass, Yours'), lk && can('lockLooks') && G('looks', 'Edit a look', 'Its words, buttons and clock. Or hold the clock on the lock screen'),
        lk && S('lockon', 'Lyrics on the lock screen', ask('lockAllowed', true) ? 'The words and the player, while music plays and the phone is locked' : 'Android needs one permission first. Tap to allow it.'), S('trans', 'Translate lyrics to ' + lname(), `A line of ${lname()} under songs in other languages, from Google Translate`)] },
      dl && { id: 'dl', n: 'Downloads', sum: () => !dn.songs && !dn.vids ? dn.kept ? nOf(dn.kept, 'kept song') : 'Nothing downloaded yet' : [dn.songs ? nOf(dn.songs, 'song') : '', dn.vids ? nOf(dn.vids, 'video') : ''].filter(Boolean).join(' and '), rows: [
        Z('store', 'Storage', 'What downloads use on ' + here()), Hd('Video'), G('dlv', 'Downloaded videos', dn.vids ? nOf(dn.vids, 'video') : 'Nothing downloaded yet'), C('dq', 'Download quality', '', [['2160', '4K', 'About 7 GB an hour, where the video has it'], ['1440', '1440p', 'About 3.5 GB an hour'], ['1080', '1080p', 'About 1.4 GB an hour'], ['720', '720p', 'About 0.7 GB an hour'], ['480', '480p', 'About 0.4 GB an hour'], ['audio', 'Audio only']]), ph && S('wifi', 'Download on Wi-Fi only'),
        Hd('Music'), G('dlm', 'Downloaded music', dn.songs ? nOf(dn.songs, 'song') : 'Nothing downloaded yet'), ph && S('dlwifi', 'Download on Wi-Fi only', 'On mobile data, downloads wait and start by themselves on Wi-Fi'), S('dlauto', 'Download new songs in downloaded playlists'), S('keep', 'Keep songs you play', ph ? 'Saved for offline on Wi-Fi too, inside the space below' : 'Saved for offline too, inside the space below'), v.keep && C('keepmb', 'Space for kept songs', 'When it’s full, the ones you played longest ago make room', [['500', '500 MB'], ['1000', '1 GB'], ['2000', '2 GB'], ['5000', '5 GB'], ['10000', '10 GB']])] },
      { id: 'acc', n: 'Accounts and devices', sum: () => [signIn && YT.on ? 'YouTube' : '', v.lb ? 'ListenBrainz' : '', paired() ? D || window.GT_DESKTOP ? 'your phone' : 'your laptop' : ''].filter(Boolean).join(', ') || 'Nothing connected yet', rows: [
        Hd('YouTube'), signIn && (YT.on ? G('ytout', 'YouTube account', (ytName() ? 'Signed in as ' + ytName() : 'Signed in') + `. The session stays on ${here()}.`, 'Sign out') : G('ytin', 'YouTube account', 'Optional. Sign in on Google’s own page and the Feed starts from your YouTube recommendations, minus the slop.', 'Sign in')),
        signIn && YT.on && can('setAccount') && G('ytacct', 'Switch account', 'Another channel of yours, or another Google account'), (signIn || D) && G('ytsubs', 'YouTube subscriptions', subText(), j && j.state === 'done' && !D ? 'Again' : ''),
        G('ytsync', 'YouTube Music', 'Keep both in sync'), S('ytm', 'Add plays to YouTube Music history', 'Feeds your YouTube Music Recap'),
        (window.GTSync || (!window.GT_PHONE && !D)) && Hd('Devices'), window.GTSync && G('', 'Phone and laptop', GTSync.status(), '', 'data-gtsync="open"'), !window.GT_PHONE && !D && H.act && H.act.linkdev && G('linkdev', 'Open on your phone', 'Same Wi-Fi, no account'),
        Hd('Elsewhere'), G('import', 'Bring your music', 'Playlists from Spotify, YouTube or a file'), Z('lb', 'ListenBrainz', 'The open, non-profit scrobble service')] },
      { id: 'data', n: 'History and backup', sum: () => v.autobk && can('saveText') ? 'Backed up every week' : 'Saved on ' + here(), rows: [
        Hd('History'), S('hpause', 'Pause watch history', 'New videos aren’t saved or used for suggestions'), A('hclear', 'Clear watch history', `${nOf(histN(), 'video')} on ${here()}`), !D && A('recclr', 'Clear search history', `${nf((app().rec || []).length)} recent search${(app().rec || []).length === 1 ? '' : 'es'}`), G('taste', 'Your taste', 'What your music picks are made from, and how to change it'),
        Hd('Backup'), can('saveText') && S('autobk', 'Back up every week', mst().lastbk ? 'To Downloads/genretube. Last one ' + new Date(mst().lastbk).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }) : 'To Downloads/genretube'), G('backup', 'Back up Music now', 'Library, playlists, stats, taste and settings in one file'), G('restore', 'Restore Music', 'From a backup on ' + here()),
        D ? G('export', 'Export everything from Video', 'Follows, genres, playlists, history and settings as one file') : G('export', 'Export your Video data', 'Video history, playlists, notes and follows as one file'), D ? G('importv', 'Import a Video backup', 'From another PC') : G('importv', 'Import from a file', 'Another device’s export, NewPipe or Google Takeout'),
        S('share', 'Share channels you add', 'So others find them in the same genre. Only the channel, the genre and a random number are sent.'), G('shback', 'Take back what you shared', (n => n ? nOf(n, 'channel') + ' shared' : 'Nothing shared yet')(Object.keys(app().shs || {}).length)),
        D && G('ytsubs', 'Bring your subscriptions', 'From a NewPipe or Google Takeout file, playlists too'), Pg(`Your library is kept on ${here()}, not on a server of ours.`),
        ...(D ? [] : [Hd('Start over'), A('reset', 'Start over', `Clears everything Video saved on ${here()}`, 1)])] },
      { id: 'about', n: 'About', sum: () => 'Version ' + ver(), rows: [
        Z('about', 'Version', ver()), can('setUpdNote') && S('updnote', 'Tell me about updates', 'A notification when a new version is out'), !D && G('catup', 'Check for a newer catalog', `${nf(pd().nch)} channels checked, ${nf(pd().nvid)} videos`), G('privacy', 'Privacy policy', D ? 'Nothing leaves this PC except requests to the services the videos and songs come from' : 'Nothing leaves this phone except to the services that show your videos'), G('license', 'License and terms'), G('credits', 'Credits', 'Where channels come from, and the projects genretube is built on'),
        !window.GT_PHONE && !D && H.kind === 'video' && G('clog', 'Creator log', 'Who the daily check added, marked or held back, and why'), !D && G('plog', 'Copy playback log', 'When videos start slowly or stop to load: send this to the developer'), D && G('source', 'Source code', 'Free and open source, GPL-3.0')] },
    ].filter(Boolean).map(p => (p.rows = p.rows.filter(Boolean), p));
  }
  // which of the two each setting is in, and in what order
  function sides(all) {
    const D = desk(), at = id => all.find(p => p.id === id) || { rows: [] }, key = r => r.k || r.z || r.a || r.x, rows = (id, ...ks) => ks.flatMap(k => at(id).rows.filter(r => r.y !== 'h' && r.y !== 'p' && key(r) === k)), sec = (t, l) => l.length ? [Hd(t), ...l] : [], same = id => at(id).id ? at(id) : null;
    const whole = other => [Hd('The whole app'), ...rows('look', 'theme', 'dtheme', 'uiscale', 'start', 'lang'), Pg(other)], dev = [...rows('acc', 'data-gtsync="open"', 'linkdev')], dn = at('dl').id ? dls() : null, vr = lastv();
    const video = [
      { id: 'play', n: 'Playback', sum: at('play').sum, rows: [Z('vplay'), ...sec('Quality', rows('play', 'q', 'qm')), ...sec('While it plays', rows('play', 'sp', 'cc', 'ccs', 'ccbg', 'dtap', 'glow', 'loud', 'resume', 'auto')), ...sec('Titles and links', rows('play', 'origt', 'aisum', 'ytlinks'))] },
      { id: 'clean', n: 'Slop filter', sum: at('clean').sum, rows: rows('clean', 'dots', 'dearrow', 'why') },
      same('skip'), same('home'),
      { id: 'look', n: 'Look', sum: () => `${D ? nameIn(DTH, v.dtheme) : v.theme === 'dark' ? 'Pure black' : 'Dark grey'}, ${v.thumbs === 'dearrow' ? 'DeArrow thumbnails' : 'original thumbnails'}`, rows: [vr && Z('vrow'), ...rows('look', 'thumbs', 'views'), ...whole('These change Music too.')] },
      dn && { id: 'dl', n: 'Downloads', sum: () => dn.vids ? nOf(dn.vids, 'video') : 'Nothing downloaded yet', rows: rows('dl', 'store', 'dlv', 'dq', 'wifi') },
      { id: 'acc', n: 'Accounts and devices', sum: () => [can('signIn') && YT.on ? 'YouTube' : '', paired() ? D || window.GT_DESKTOP ? 'your phone' : 'your laptop' : ''].filter(Boolean).join(', ') || 'Nothing connected yet', rows: [...sec('YouTube', rows('acc', 'ytout', 'ytin', 'ytacct', 'ytsubs')), ...sec('Devices', dev)] },
      { id: 'data', n: 'History and data', sum: () => v.hpause ? 'History is paused' : 'Saved on ' + here(), rows: [...sec('History', rows('data', 'hpause', 'hclear', 'recclr')), ...sec('Channels you add', rows('data', 'share', 'shback')), ...sec('Your data', rows('data', 'export', 'importv', 'ytsubs')), ...at('data').rows.filter(r => r.y === 'p'), ...sec('Start over', rows('data', 'reset'))] },
      same('about')];
    const music = [
      { id: 'look', n: 'Look', sum: at('look').sum, rows: [...rows('look', 'players'), ...sec('Seek bar', rows('look', 'seek')), ...sec('Colour and skin', rows('look', 'tint', 'skin')), ...whole('These change Video too.'), ...rows('look', 'rlook')] },
      { id: 'sound', n: 'Sound', sum: at('sound').sum, rows: [...rows('sound', 'eq', 'hp'), ...sec('Quality', rows('play', 'mq', 'mqm')), ...at('sound').rows.filter(r => r.z !== 'eq' && r.a !== 'hp')] },
      same('hp'),
      { id: 'clean', n: 'Slop filter', sum: () => { const n = ['slow', 'eightd', 'aicov', 'aiart', 'juke'].filter(k => v[k]).length; return n ? `${n} of 5 kinds kept out` : 'Off'; }, rows: rows('clean', 'slow', 'eightd', 'aicov', 'aiart', 'juke', 'covers', 'kept') },
      same('lyr'),
      dn && { id: 'dl', n: 'Downloads', sum: () => dn.songs ? nOf(dn.songs, 'song') : dn.kept ? nOf(dn.kept, 'kept song') : 'Nothing downloaded yet', rows: rows('dl', 'store', 'dlm', 'dlwifi', 'dlauto', 'keep', 'keepmb') },
      { id: 'acc', n: 'Accounts and devices', sum: at('acc').sum, rows: [...sec('YouTube', rows('acc', 'ytout', 'ytin', 'ytacct', 'ytsync', 'ytm')), ...sec('Devices', dev), ...sec('Elsewhere', rows('acc', 'import', 'lb'))] },
      { id: 'data', n: 'Taste and backup', sum: at('data').sum, rows: [...rows('data', 'taste'), ...rows('play', 'country'), ...sec('Backup', rows('data', 'autobk', 'backup', 'restore')), ...at('data').rows.filter(r => r.y === 'p')] },
      same('about')];
    const on = l => l.filter(Boolean).map(p => (p.rows = p.rows.filter(Boolean), p)); return { video: on(video), music: on(music) };
  }
  // the names pages had before, still used by links around the app
  const ALIAS = { playback: 'play', slop: 'clean', feed: 'home', shorts: 'home', appearance: 'look', devices: 'acc', account: 'acc', sync: 'acc', downloads: 'dl', lyrics: 'lyr', music: 'play' };
  // SIDE: the one on the screen; PG: its pages. home(): the one this page (or window) is
  let PG = [], ALL = { video: [], music: [] }, SIDE = 'video';
  const home = () => H && H.kind === 'music' ? 'music' : 'video', build = () => { ALL = sides(pages()); PG = ALL[SIDE]; };
  const pageOf = id => PG.find(p => p.id === id), pathOf = (id, s = SIDE) => s === home() ? id : s[0] + (id ? '-' + id : '');
  // an address: the side it is on, and the page ('' for the list). A name only the other side has opens there
  function where(path) {
    const k0 = String(path || '').split('/')[0], m = /^([mv])(?:-(.+))?$/.exec(k0), s = m ? m[1] === 'm' ? 'music' : 'video' : home(), k = m ? m[2] || '' : k0, a = k === 'music' && s === 'music' ? 'sound' : ALIAS[k] || k;
    for (const x of a ? m ? [s] : [s, s === 'music' ? 'video' : 'music'] : []) if (ALL[x].some(p => p.id === a)) return [x, a];
    return [s, ''];
  }

  /* ---------- pieces ---------- */
  const dot = r => SCOL[r.k] ? `<i class="s-dot" style="--c:${SCOL[r.k]}"></i>` : '';
  const seg = (r, cur) => `<div class="s-seg" role="radiogroup" aria-label="${esc(r.n || 'Sleep timer')}"${r.k === 'lang' ? ' data-seg="lang"' : ''}>${r.o.map(([k, n]) => `<button class="${cur === k ? 'on' : ''}" role="radio" aria-checked="${cur === k}" data-s8="set" data-s="${r.k}" data-v="${esc(k)}"${r.k === 'lang' && k ? ' translate="no"' : ''}>${esc(n)}</button>`).join('')}</div>`;
  const txt = (r, w = '') => `<span class="s-tx">${w}<b${r.k === undefined && r.a === 'hp' && v.hp ? ' translate="no"' : ''}>${dot(r)}${esc(r.n)}</b>${r.d ? `<small>${esc(r.d)}</small>` : ''}</span>`;
  const sw = on => `<i class="s-sw${on ? ' on' : ''}"></i>`;
  function rowH(r, place) {
    const w = place ? `<em class="s-in">${place}</em>` : '';
    if (r.y === 'h') return `<h2 class="s-h">${esc(r.t)}</h2>`;
    if (r.y === 'p') return `<p class="s-p">${esc(r.t)}</p>`;
    if (r.y === 's') { const on = !!v[r.k]; return `<button class="s-row" role="switch" aria-checked="${on}" data-s8="tog" data-s="${r.k}">${txt(r, w)}${sw(on)}</button>`; }
    if (r.y === 'c') { const c = String(v[r.k]); return `<div class="s-row col">${r.n || r.d ? txt(Object.assign({}, r, { d: (r.o.find(x => x[0] === c) || [])[2] || r.d }), w).replace('<b></b>', '') : w}${seg(r, c)}</div>`; }
    if (r.y === 'r') { const x = +v[r.k], off = r.k === 'semi' && v.lockp; return `<label class="s-row col${off ? ' dis' : ''}"><span class="s-rt"><b>${esc(r.n)}</b><output>${off ? 'follows speed' : r.f(x)}</output></span><input type="range" min="${r.a}" max="${r.b}" step="${r.st}" value="${x}" data-rv="${x}" data-r8="${r.k}" aria-label="${esc(r.n)}" style="--p:${((x - r.a) / (r.b - r.a) * 100).toFixed(1)}%"${off ? ' disabled' : ''}></label>`; }
    if (r.y === 'g') return `<button class="s-row" ${r.x || `data-s8="do" data-v="${r.a}"`}>${txt(r, w)}${r.v ? `<span class="s-pill">${esc(r.v)}</span>` : ic('chevR')}</button>`;
    if (r.y === 'a') return `<button class="s-row${r.bad ? ' bad' : ''}" data-s8="do" data-v="${r.a}">${txt(r, w)}</button>`;
    return VIZ[r.z](r);
  }

  /* ---------- the parts that show what a setting does ---------- */
  const prev = k => { const c = esc(cover()); return { ambient: `<div class="s-pv s-amb"><img src="${c}" alt=""><img src="${c}" alt="" class="s-c"></div>`, turntable: `<div class="s-pv s-tt"><div class="s-rec"><i style="background-image:url('${c}')"></i></div></div>`, canvas: `<div class="s-pv s-cv"><img src="${c}" alt=""></div>`, glass: `<div class="s-pv s-gl"><img src="${c}" alt="" class="s-bg"><img src="${c}" alt="" class="s-c"></div>` }[k]; };
  const mock = `<span class="s-plb"><b></b><u></u><s></s><i><em></em><em></em><em></em></i></span>`;
  const players = big => { const np = STY[v.np] ? v.np : 'ambient'; return `<div class="s-pls${big ? ' big' : ''}">${Object.keys(STY).map(k => `<button class="s-pl${np === k ? ' on' : ''}" data-s8="set" data-s="np" data-v="${k}" aria-label="${STY[k][0]}" aria-pressed="${np === k}">${prev(k)}${mock}</button>`).join('')}</div><div class="s-plc"><b>${STY[np][0]}</b><span>${STY[np][1]}</span></div>`; };
  const eqY = g => 88 - g * 6, eqPts = g => g.map((x, i) => [17.5 + i * 35, +eqY(x).toFixed(1)]);
  const eqD = g => { const p = eqPts(g); let d = `M-20 ${p[0][1]} L${p[0]}`; for (let i = 1; i < 10; i++) { const c = (p[i - 1][0] + p[i][0]) / 2; d += ` C${c} ${p[i - 1][1]} ${c} ${p[i][1]} ${p[i]}`; } return d + ` L370 ${p[9][1]}`; };
  const eqMini = () => `<svg class="s-mini" viewBox="0 28 350 120" preserveAspectRatio="none" aria-hidden="true"><path d="${eqD(v.eqOn ? v.eq : EQP.flat[1])}"/></svg>`;
  const skipBar = () => SEGS.filter(s => v[s[0]]).map(s => `<i style="left:${s[1]}%;width:${s[2] - s[1]}%;background:${s[3]}"></i>`).join('');
  const WV = {};
  const wave = (kind, w, p) => {
    if (WV[kind]) return WV[kind];
    const x = w * p, m = 13, on = 'var(--ki)', off = 'rgba(var(--kw),.24)'; let d = `M3 ${m}`;
    if (kind === 'bars') { let s = ''; for (let i = 0; i < 40; i++) { const h = 5 + Math.abs(Math.sin(i * 1.7) * Math.cos(i * .6)) * 17; s += `<rect x="${(i * w / 40 + 1).toFixed(1)}" y="${(m - h / 2).toFixed(1)}" width="${(w / 40 - 2.5).toFixed(1)}" height="${h.toFixed(1)}" rx="1.5" style="fill:${i * w / 40 < x ? on : off}"/>`; } return (WV[kind] = s); }
    if (kind === 'beat') { let a = `M0 ${m}`; for (let X = 0; X < w; X += 2) { const k = X % 60; a += ` L${X} ${k > 26 && k < 30 ? 3 : k >= 30 && k < 33 ? 21 : k >= 33 && k < 35 ? 10 : m}`; } return (WV[kind] = `<path d="${a}" style="stroke:${off}" stroke-width="2.5"/><path d="${a}" style="stroke:${on}" stroke-width="2.5" stroke-dasharray="${x * 1.42} 9999"/>`); }
    if (kind === 'wavy') for (let X = 3; X <= x; X += 2) d += ` L${X} ${(m + Math.sin(X / 5.5) * 3.6).toFixed(1)}`; else d += ` L${x} ${m}`;
    const t = kind === 'slim' ? 3 : 4; return (WV[kind] = `<path d="M${x + 6} ${m} L${w - 3} ${m}" style="stroke:${off}" stroke-width="${t}" stroke-linecap="round"/><path d="${d}" style="stroke:${on}" stroke-width="${t}" stroke-linecap="round"/>${kind === 'slim' ? '' : `<circle cx="${x + 2}" cy="${m}" r="6" style="fill:${on}"/>`}`);
  };
  const lockScr = (k, on) => { const c = esc(cover()); return `<button class="s-lk l-${k}${on ? ' on' : ''}" data-s8="set" data-s="lock" data-v="${k}" aria-label="${LOCK[k]}" aria-pressed="${on}"><span class="s-scn">${k === 'mine' ? ic('plus') : `${/depth|poster|words|glass/.test(k) ? `<img src="${c}" alt="">` : ''}<b>${k === 'side' ? '12<br>30' : '12:30'}</b>${k === 'vinyl' ? `<i class="s-disc"><u style="background-image:url('${c}')"></u></i>` : ''}${k === 'quiet' ? '' : `<s>${'<i></i>'.repeat(k === 'words' ? 5 : 2)}</s>`}`}</span><small>${LOCK[k]}</small></button>`; };
  const NCOL = 43, nrows = () => Math.ceil(pd().nch / NCOL);
  const anySkip = () => SEGS.some(x => v[x[0]]), SPD = ['1', '1.25', '1.5', '2'];
  const vbtn = () => [['cc', 'Captions', v.cc !== 'off'], ['glow', 'Ambient glow', !!v.glow], ['skip', 'Skip segments', anySkip()], ['sp', String(v.sp) === '1' ? 'Normal speed' : v.sp + '×', String(v.sp) !== '1']].map(([k, n, on]) => `<button class="${on ? 'on' : ''}" aria-pressed="${on}" data-s8="vt" data-v="${k}">${n}</button>`).join('');
  // its glow is a picture of 32 by 18 dots, stretched: nothing to blur, however often the page is drawn
  const vplay = big => { const f = frame(); return `<div class="s-vp${big ? ' big' : ''}${v.glow ? ' g1' : ''}${v.cc !== 'off' ? ' c1' : ''}">${f ? `<canvas class="s-gc" width="32" height="18" data-src="${f}" aria-hidden="true"></canvas>` : ''}<div class="s-vid">${f ? `<img src="${f}" alt="" referrerpolicy="no-referrer">` : ''}<span class="s-vt">Skipped</span><span class="s-cc"><q>${v.cc === 'tr' ? 'Captions, translated to ' + esc(lname()) : 'This is how captions look'}</q></span><div class="s-bar"><div class="s-sg">${v.sbbar ? skipBar() : ''}</div><u></u><em></em></div></div>${big ? `<div class="s-chips">${vbtn()}</div>` : ''}</div>`; };
  const VIZ = {
    vplay: () => vplay(0),
    vrow: () => { const x = lastv(); return x ? `<div class="s-vr"><img src="https://i.ytimg.com/vi/${esc(x.id)}/hqdefault.jpg" alt="" referrerpolicy="no-referrer"><b translate="no">${esc(x.t)}</b><small translate="no">${esc(x.c)}</small>${v.views && x.w ? `<small>${esc(x.w)}</small>` : ''}</div>` : ''; },
    players: () => players(),
    seek: () => `<div class="s-seek">${[['wavy', 'Wavy'], ['bars', 'Waveform'], ['beat', 'Heartbeat'], ['slim', 'Slim']].map(([k, n], i) => `<button class="${v.seek === k ? 'on' : ''}" data-s8="set" data-s="seek" data-v="${k}" aria-pressed="${v.seek === k}"><span>${n}</span><svg viewBox="0 0 200 26" fill="none" aria-hidden="true">${wave(k, 200, [.62, .5, .56, .44][i])}</svg>${ic('check')}</button>`).join('')}</div>`,
    theme: () => `<div class="s-row col"><span class="s-tx"><b>Theme</b></span><div class="s-th">${[['dark', 'Pure black', 'Saves battery on AMOLED screens'], ['grey', 'Dark grey', 'Like YouTube’s dark theme']].map(([k, n, d]) => `<button class="s-${k}${v.theme === k ? ' on' : ''}" data-s8="set" data-s="theme" data-v="${k}" aria-pressed="${v.theme === k}"><i><u></u><s></s><s></s></i><b>${n}</b><small>${d}</small></button>`).join('')}</div></div>`,
    eq: () => { const g = v.eq, on = !!v.eqOn, k0 = v.eqp; return `<div class="s-eq${on ? '' : ' off'}"><div class="s-eqh"><span><b>Equaliser</b><small>Drag the curve</small></span><button role="switch" aria-checked="${on}" aria-label="Equaliser" data-s8="tog" data-s="eqOn">${sw(on)}</button></div>
      <svg class="s-eqs" viewBox="0 0 350 176" aria-hidden="true"><defs><linearGradient id="s8eqg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3ea6ff" stop-opacity=".55"/><stop offset="1" stop-color="#3ea6ff" stop-opacity="0"/></linearGradient></defs><path class="s-z" d="M0 88H350"/><path class="s-a" fill="url(#s8eqg)" d="${eqD(g)} L370 176 L-20 176Z"/><path class="s-l" d="${eqD(g)}"/>${eqPts(g).map(p => `<circle cx="${p[0]}" cy="${p[1]}" r="6.5"/>`).join('')}</svg>
      <div class="s-eqf">${['32', '64', '125', '250', '500', '1K', '2K', '4K', '8K', '16K'].map(x => `<span>${x}</span>`).join('')}</div>
      <div class="s-chips">${Object.entries(EQP).map(([k, [n]]) => `<button class="${k0 === k ? 'on' : ''}" data-s8="eqp" data-v="${k}">${n}</button>`).join('')}${k0 === 'custom' ? '<button class="on">Custom</button>' : ''}</div></div>`; },
    decks: () => { const m = v.mix, w = m === 'auto' ? 34 : +m * 3.2; return `<div class="s-mix" style="--o:${w}%"><img src="${esc(cover())}" alt=""><div class="s-mw">${[0, 1].map(s => `<div class="${s ? 's-mb' : 's-ma'}">${Array.from({ length: 30 }, (_, i) => `<i style="height:${Math.round(20 + Math.abs(Math.sin(i * 2.1 + s) * Math.cos(i * .7 + s * 2)) * 74)}%"></i>`).join('')}</div>`).join('')}</div><img src="${esc(nextc())}" alt=""></div>${rowH(C('mix', '', { auto: 'Beats lined up when the tempos match, an echo or a filter when they don’t', 0: 'One song ends, then the next one starts' }[m] || 'The end of one song runs into the start of the next', [['0', 'Off'], ['4', '4 s'], ['8', '8 s'], ['12', '12 s'], ['auto', 'Automix']]))}`; },
    presets: () => `<div class="s-chips" style="padding-top:4px">${[['normal', 'Normal'], ['slowed', 'Slowed + reverb'], ['fast', 'Sped up']].map(([k, n]) => `<button class="${(k === 'normal' && v.speed === 100 && !v.verb && !v.semi) || (k === 'slowed' && v.speed === 85 && v.verb) || (k === 'fast' && v.speed === 125 && !v.verb) ? 'on' : ''}" data-s8="sp" data-v="${k}">${n}</button>`).join('')}</div>`,
    dots: () => { const s = SLOP()[v.slop] || SLOP()[1], ex = (v.slop === 2 ? pd().slop.exStrict : v.slop === 0 ? pd().slop.exBack : null) || []; return `<div class="s-slop"><canvas width="700" height="${Math.ceil(nrows() * 700 / NCOL)}" aria-hidden="true"></canvas><div class="s-n"><b>${s[1]}</b><span>of ${nf(pd().nch)} channels hidden</span></div>${seg({ k: 'slop', n: 'Slop filter', o: SLOP().map((x, i) => [String(i), x[0]]) }, String(v.slop))}<p>${s[2]}</p>${ex.length ? `<ul>${ex.slice(0, 3).map(e => `<li><b>${esc(e[0])}</b> ${v.slop === 2 ? 'gets hidden' : 'comes back'}<small>${esc(e[1])}</small></li>`).join('')}</ul>` : ''}</div>`; },
    skip: () => { const f = frame(); return `<div class="s-vid">${f ? `<img src="${f}" alt="" referrerpolicy="no-referrer">` : ''}<span class="s-vt">Skipped</span><div class="s-bar"><div class="s-sg">${v.sbbar ? skipBar() : ''}</div><u></u><em></em></div></div>`; },
    shorts: () => { const n = v.shorts; return `<div class="s-sh"><button class="s-nm${n < 0 ? ' long' : ''}" data-s8="num" aria-label="Type a number">${n === 0 ? 'None' : n < 0 ? 'No limit' : n}</button><span>${n === 0 ? 'No Shorts anywhere: Feed, search, channel pages' : n < 0 ? 'Shorts never stop' : (n === 1 ? 'Short' : 'Shorts') + ' a day. Starts again at midnight.<br>Slide, or tap the number to type one.'}</span><div class="s-ru"><div class="s-tk">${DIAL}</div></div></div>`; },
    locks: () => `<div class="s-lks">${Object.keys(LOCK).map(k => lockScr(k, v.lock === k)).join('')}</div>`,
    store: () => { const d = dls(), t = d.mbV + d.mbS + d.mbK, W = 'var(--ki)', B = 'var(--kl)', K = 'rgba(var(--kw),.34)'; return `<div class="s-st"><b>${size(t)}</b><span>used on ${here()} by downloads</span>${t ? `<div class="s-sb">${[[d.mbV, W], [d.mbS, B], [d.mbK, K]].filter(x => x[0]).map(x => `<i style="flex:${Math.max(1, Math.round(x[0]))};background:${x[1]}"></i>`).join('')}</div><p>${[[d.mbV, W, 'Videos'], [d.mbS, B, 'Songs'], [d.mbK, K, 'Kept songs']].filter(x => x[0]).map(x => `<span><u style="background:${x[1]}"></u>${x[2]} ${size(x[0])}</span>`).join('')}</p>` : ''}</div>`; },
    about: () => `<div class="s-ab"><img src="${ICON()}" alt=""><b translate="no">genretube</b><span>Version ${esc(ver())}</span></div>`,
    lb: r => mget('lb') ? `<button class="s-row" data-s8="do" data-v="lboff">${txt({ n: 'ListenBrainz', d: `Connected${mget('lbUser') ? ' as ' + mget('lbUser') : ''}. Every song you finish is counted there.` })}<span class="s-pill">Disconnect</span></button>`
      : LBO ? `<div class="s-row col">${txt({ n: 'ListenBrainz', d: 'Paste your token from listenbrainz.org/settings' })}<div class="s-fld"><input id="s8lb" placeholder="ListenBrainz token" autocomplete="off" spellcheck="false" aria-label="ListenBrainz token"><button class="s-pill" data-s8="do" data-v="lbon">Connect</button></div></div>`
        : `<button class="s-row" data-s8="do" data-v="lbopen">${txt({ n: 'ListenBrainz', d: 'The open, non-profit scrobble service' })}<span class="s-pill">Connect</span></button>`,
    hp: () => `<div class="s-hp"><p class="s-p" style="margin:0 20px 12px">Measured and tuned by AutoEQ. Type the model.</p><label class="s-q">${ic('search')}<input id="s8hp" type="search" placeholder="Sony WH-1000XM5, AirPods Pro 2, Galaxy Buds…" autocomplete="off" spellcheck="false" enterkeyhint="search" aria-label="Your headphones"></label><div id="s8hpl"></div></div>`,
  };
  const DIAL = Array.from({ length: 102 }, (_, i) => `<i class="${i % 5 ? '' : 's-m'}">${i === 101 ? '<em>No limit</em>' : i % 10 ? '' : `<em>${i || 'None'}</em>`}</i>`).join('');
  let LBO = false;
  // on the first page, a part of what a page holds: the curve, the skipped parts, the Shorts you allow
  const PEEK = { sound: eqMini, lyr: () => v.lockon ? `<span class="s-lp"><img src="${esc(cover())}" alt=""></span>` : '', skip: () => `<span class="s-pk">${skipBar()}</span>`, home: () => `<span class="s-num">${v.shorts < 0 ? '∞' : v.shorts}</span>`, clean: () => SIDE === 'music' ? '' : `<span class="s-3">${[0, 1, 2].map(i => `<i class="${i <= v.slop ? 'on' : ''}"></i>`).join('')}</span>` };

  /* ---------- search: every setting, by its own words and by others for the same thing (set-search.js) ---------- */
  function find(text) {
    const SS = window.GTSetSearch, all = [], seen = new Set();
    for (const side of [SIDE, SIDE === 'music' ? 'video' : 'music']) for (const p of ALL[side]) { if (p.in) continue; let h = ''; for (const r of p.rows) { if (r.y === 'h') h = r.t; const nm = r.n || r.sn; if (!nm || seen.has(r)) continue; seen.add(r); all.push({ side, r: r.n ? r : Object.assign({}, r, { n: nm }), p, name: nm + ' ' + T(nm), desc: (r.d || '') + ' ' + T(r.d || ''), place: `${p.n} ${h} ${T(p.n)} ${T(h)}`, tags: (r.o || []).map(x => x[1] + ' ' + T(x[1])).join(' ') + ' ' + (SS && SS.tags ? SS.tags(nm) : '') }); } }
    if (!SS) { const W = text.toLowerCase().split(/\s+/).filter(Boolean); return all.filter(e => W.every(w => `${e.name} ${e.desc} ${e.place} ${e.tags}`.toLowerCase().includes(w))); }
    all.forEach(e => { e.sc = SS.score(text, e); });
    const full = all.some(e => e.sc.all), named = full && all.some(e => e.sc.named), exact = full && all.some(e => e.sc.dir), most = Math.max(0, ...all.map(e => e.sc.hit));
    return all.filter(e => (full ? e.sc.all : e.sc.any && e.sc.hit === most) && (named ? e.sc.dir : !exact || e.sc.dir || e.sc.strong)).sort((a, b) => b.sc.s - a.sc.s);
  }
  function hits() {
    const l = find(q.trim()).slice(0, 14), at = x => (x.side === SIDE ? '' : `<span>${x.side === 'music' ? 'Music' : 'Video'}</span>: `) + `<span>${esc(x.p.n)}</span>`;
    return l.length ? l.map(x => x.r.y === 'z' && x.r.z !== 'lb' ? `<button class="s-row" data-s8="go" data-v="${pathOf(x.p.id, x.side)}"><span class="s-tx"><em class="s-in">${at(x)}</em><b>${esc(x.r.n)}</b><small class="s-one">${esc(x.r.d)}</small></span>${ic('chevR')}</button>` : rowH(x.r, at(x))) : ['<div class="s-none"><b>Nothing matches</b>Try another word.</div>'];
  }

  /* ---------- the two kinds of page ---------- */
  const wide = () => !!(H.wide && H.wide());
  const field = () => `<label class="s-q">${ic('search')}<input class="s-find" type="search" placeholder="Search settings" value="${esc(q)}" autocomplete="off" spellcheck="false" enterkeyhint="search" aria-label="Search settings"><button type="button" class="s-qx${q ? ' on' : ''}" data-s8="qx" aria-label="Clear">${ic('x')}</button></label>`;
  const navRow = p => { const on = wide() && !q && (page === p.id || (pageOf(page) || {}).in === p.id); return `<button class="s-row nav${on ? ' on' : ''}" data-s8="go" data-v="${pathOf(p.id)}">${ic(p.id)}<span class="s-tx"><b>${esc(p.n)}</b><small class="s-one">${esc(p.sum())}</small></span>${!wide() && PEEK[p.id] ? PEEK[p.id]() : ''}${wide() ? '' : ic('chevR')}</button>`; };
  const SNAME = { video: 'Video settings', music: 'Music settings' };
  const over = () => { const o = SIDE === 'music' ? 'video' : 'music'; return `<button class="s-row nav s-go" data-s8="go" data-v="${pathOf('', o)}">${ic(o)}<span class="s-tx"><b>${SNAME[o]}</b>${wide() ? '' : `<small class="s-one">${o === 'music' ? 'Player, sound and lyrics' : 'Playback, slop filter and Shorts'}</small>`}</span>${ic('chevR')}</button>`; };
  const navs = () => [...PG.filter(p => !p.in).map(navRow), over()];
  const hero = () => SIDE === 'video' ? `<div class="s-hero v">${vplay(1)}</div>` : `<div class="s-hero"><div class="s-glow"><img src="${esc(cover())}" alt=""></div>${players(1)}</div>`;
  const top1 = (n, up) => `<div class="s-top"><button class="s-ib" data-s8="up" data-v="${up}" aria-label="Back">${ic('chevL')}</button><b>${esc(n)}</b></div><h1 class="s-h1">${esc(n)}</h1>`;
  const list = (k, l) => `<div class="s-l8" data-l="${k}">${l.map(h => `<div class="s-w">${h}</div>`).join('')}</div>`;
  function lists() {
    const inner = () => pageOf(page).rows.map(r => rowH(r));
    return wide() ? { nav: navs(), res: q ? hits() : inner() } : { res: page ? inner() : q ? hits() : [hero(), ...navs()] };
  }
  function read() { MS = AS = DWL = DLS = null; build(); }

  function draw(el, path, host, fresh) {
    if (R !== el) { R = el; LBO = false; wire(el); }
    H = host; read(); const was = page; [SIDE, page] = where(path); PG = ALL[SIDE]; if (wide() && !page) page = PG[0].id; if (fresh !== false) { if (page || !wide()) q = page && !wide() ? '' : q; if (page !== was) LBO = false; }
    el.className = 's8' + (wide() ? ' two' : ''); el.dataset.h = H.kind; document.body.classList.add('s8-on');
    rows = lists(); const nav = $('.s-nav', el), ny = nav ? nav.scrollTop : 0;
    const n = page ? pageOf(page).n : SNAME[SIDE], up = page ? pathOf(pageOf(page).in || '') : '';
    el.innerHTML = wide() ? `<nav class="s-nav" aria-label="${SNAME[SIDE]}"><b class="s-nt">${SNAME[SIDE]}</b>${field()}${list('nav', rows.nav)}</nav><div class="s-main"><div class="s-pg${fresh === false ? '' : ' in'}"><h1 class="s-h1">${q ? 'Search' : esc(n)}</h1>${list('res', rows.res)}</div></div>`
      : page ? `<div class="s-pg${fresh === false ? '' : ' in'}">${top1(n, up)}${list('res', rows.res)}</div>` : `<div class="s-pg">${top1(n, '')}${field()}${list('res', rows.res)}</div>`;
    if (ny && $('.s-nav', el)) $('.s-nav', el).scrollTop = ny;
    mount(true); awake(); stick(); ytAsk();
    const y = !page && !wide() ? Y0[SIDE] : 0; if (fresh !== false && y) return y;   // back on the first page: where you were on it
    return 0;
  }
  let Y0 = { video: 0, music: 0 };
  const scroller = () => H.scroller ? H.scroller() : document.scrollingElement || document.documentElement;
  const stick = () => { const s = R && $('.s-top', R); if (s) s.classList.toggle('on', scroller().scrollTop > 46); };
  addEventListener('scroll', () => { if (!R || !R.isConnected) return; stick(); if (!page && !wide() && document.body.classList.contains('s8-on')) Y0[SIDE] = scroller().scrollTop; }, { passive: true, capture: true });

  // drawn again after a change: only what is different moves, so a switch slides and nothing blinks
  const tpl = h => { const t = document.createElement('template'); t.innerHTML = h; return t.content; };
  function morph(el, o, n) {
    if (o.isEqualNode(n)) return;
    const E = [...el.childNodes], O = [...o.childNodes], M = [...n.childNodes];
    if (el.nodeType !== 1 || el.nodeName !== n.nodeName || o.nodeName !== n.nodeName || E.length !== O.length || O.length !== M.length) { el.replaceWith(document.importNode(n, true)); return; }
    for (const a of [...n.attributes]) if (o.getAttribute(a.name) !== a.value) el.setAttribute(a.name, a.value);
    for (const a of [...o.attributes]) if (!n.hasAttribute(a.name)) el.removeAttribute(a.name);
    if (el.nodeName === 'INPUT' && el.type === 'range' && document.activeElement !== el) el.value = n.getAttribute('value');
    E.forEach((c, i) => morph(c, O[i], M[i]));
  }
  function paint() {
    if (!R || !R.isConnected || !rows) return;
    read(); const now = lists();
    for (const k in now) {
      const box = $(`[data-l=${k}]`, R), old = rows[k] || []; if (!box) continue;
      if (old.length !== now[k].length || box.children.length !== old.length) { box.innerHTML = now[k].map(h => `<div class="s-w">${h}</div>`).join(''); continue; }
      now[k].forEach((h, i) => {
        if (h === old[i]) return; const w = box.children[i], a = tpl(old[i]), b = tpl(h);
        if (w.childNodes.length !== a.childNodes.length || a.childNodes.length !== b.childNodes.length) { w.innerHTML = h; return; }
        const A2 = [...a.childNodes], B2 = [...b.childNodes]; [...w.childNodes].forEach((c, j) => morph(c, A2[j], B2[j]));
      });
    }
    rows = now; mount(false);
  }
  // one row's drawing is already right on the page (a dial, a dragged curve): it is only noted
  function noted() { if (!rows) return; MS = AS = null; build(); const now = lists(); if (now.res.length === rows.res.length) rows = Object.assign({}, now, { nav: rows.nav }); }

  /* ---------- the moving parts ---------- */
  let was = 1, dialT = 0;
  function mount(fresh) {
    const cv = $('.s-slop canvas', R); if (cv && (fresh || !cv.__on || was !== +v.slop)) { dots(cv, fresh || !cv.__on ? -1 : was, +v.slop); cv.__on = 1; } was = +v.slop;
    const vid = $('.s-vid', R); if (vid && !vid.__on) { vid.__on = 1; runVid(vid); } else if (vid && vid.__re) vid.__re();
    const gc = $('.s-gc', R); if (gc && gc.__src !== gc.dataset.src) glow(gc);
    if (fresh) for (const s of ['.s-pls.big', '.s-lks']) { const b = $(s, R), o = b && $('.on', b); if (o) b.scrollLeft = o.offsetLeft - b.offsetLeft - (b.clientWidth - o.offsetWidth) / 2; }
    if (fresh) $$('.s-seg', R).forEach(b => { const o = $('.on', b); if (o && b.scrollWidth > b.clientWidth + 2) b.scrollLeft = o.offsetLeft - b.offsetLeft - (b.clientWidth - o.offsetWidth) / 2; });
    const ru = $('.s-ru', R); if (ru && !ru.__on) dial(ru);
    const hp = $('#s8hp', R); if (hp && !hp.__on) { hp.__on = 1; hpDraw(); }
  }
  // each dot is one of the channels genretube has checked; the hidden ones fall away
  function dots(cv, from, to) {
    const c = cv.getContext && cv.getContext('2d'); if (!c) return;
    const NCH = pd().nch, W = cv.width, HT = cv.height, D = W / NCOL, s = SLOP(); let sd = 7; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
    const ord = dots.o && dots.o.length === NCH ? dots.o : (dots.o = Array.from({ length: NCH }, (_, i) => [rnd(), i]).sort((a, b) => a[0] - b[0]).reduce((r, x, i) => { r[x[1]] = i; return r; }, []));
    const a = from < 0 ? 0 : s[from][1], b = (s[to] || s[1])[1], t0 = performance.now(), run = cv.__r = {}, ink = (getComputedStyle(R).getPropertyValue('--kw') || '255,255,255').trim();
    const step = now => {
      if (cv.__r !== run || !cv.isConnected) return; const p = from === to ? 1 : Math.min(1, Math.max(0, now - t0) / 750); c.clearRect(0, 0, W, HT);
      for (let i = 0; i < NCH; i++) { const r = ord[i], s0 = r < a ? 1 : 0, s1 = r < b ? 1 : 0, k = Math.max(0, Math.min(1, p * 1.7 - (r % 100) / 100 * .7)), z = s0 + (s1 - s0) * (1 - Math.pow(1 - k, 3)), x = i % NCOL * D + D / 2, y = Math.floor(i / NCOL) * D + D / 2; c.globalAlpha = 1 - z * .35; c.fillStyle = z > .5 ? '#ff453a' : `rgba(${ink},.8)`; c.beginPath(); c.arc(x, y, 5.4 - z * 3.1, 0, 7); c.fill(); }
      c.globalAlpha = 1; if (p < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }
  // it moves while you look and touch, and rests after a while: nothing here keeps a phone busy on its own
  let awakeT = 0, up8 = false;
  const lite = () => document.documentElement.classList.contains('gt-lite') || matchMedia('(prefers-reduced-motion:reduce)').matches;
  function awake() { if (!R) return; up8 = true; R.classList.toggle('live', !lite()); clearTimeout(awakeT); awakeT = setTimeout(() => { up8 = false; if (R) R.classList.remove('live'); }, 45000); }
  // a video that plays through its marked parts, and hops over the ones switched on. Each stretch is one animation of two
  // small layers; nothing runs in between
  let vp = 9;
  function runVid(box) {
    const u = $('.s-bar u', box), k = $('.s-bar em', box), t = $('.s-vt', box); let an = null, off = 0, wait = 0, from = 0, to = 0, key = '';
    const put2 = () => { u.style.transform = `scaleX(${(vp / 100).toFixed(4)})`; k.style.transform = `translateX(${vp.toFixed(2)}%)`; };
    const at = () => { if (!an) return; const d = an[0].effect ? an[0].effect.getTiming().duration : 0; if (d) vp = Math.min(to, from + (to - from) * (an[0].currentTime || 0) / d); };
    const stop = () => { if (an) { an[0].onfinish = null; an.forEach(x => x.cancel()); an = null; } clearTimeout(wait); };
    const plan = () => SEGS.map(x => v[x[0]] ? 1 : 0).join('') + v.sp;
    function leg() {
      stop(); if (!box.isConnected) return; key = plan();
      const s = SEGS.find(x => v[x[0]] && vp >= x[1] - .01 && vp < x[2] - .3);
      if (s && up8 && !lite()) { vp = s[2]; t.textContent = 'Skipped: ' + s[4].replace(/[“”]/g, '').toLowerCase(); t.classList.add('on'); clearTimeout(off); off = setTimeout(() => t.classList.remove('on'), 1300); }
      if (vp >= 100) vp = 0; put2();
      if (!up8 || document.hidden || lite() || !u.animate) { wait = setTimeout(leg, 600); return; }
      from = vp; to = Math.min(100, ...SEGS.filter(x => v[x[0]] && x[1] > vp).map(x => x[1])); const o = { duration: (to - from) / (5 * (+v.sp || 1)) * 1000, easing: 'linear', fill: 'forwards' };
      an = [u.animate([{ transform: `scaleX(${from / 100})` }, { transform: `scaleX(${to / 100})` }], o), k.animate([{ transform: `translateX(${from}%)` }, { transform: `translateX(${to}%)` }], o)];
      an[0].onfinish = () => { vp = to; leg(); };
    }
    box.__re = () => { if (plan() !== key) { at(); leg(); } };   // a kind switched on or off, another speed
    leg();
  }
  // the light around it: the picture made tiny and soft, fading out above and below (its first and last rows are clear:
  // with only 18 of them, a little left there showed as a line across the screen)
  function glow(c) {
    const src = c.dataset.src, x = c.getContext && c.getContext('2d'); c.__src = src; if (!x) return; const i = new Image(); i.referrerPolicy = 'no-referrer';
    i.onload = () => { if (c.__src !== src) return; x.clearRect(0, 0, 32, 18); try { x.filter = 'blur(1.5px) saturate(1.6)'; } catch (e) { /* as it is */ } x.drawImage(i, 0, i.height * .125, i.width, i.height * .75, -2, -2, 36, 22); try { x.filter = 'none'; } catch (e) { /* as it is */ } const g = x.createLinearGradient(0, 0, 0, 18); [[.06, 0], [.2, .16], [.44, 1], [.6, 1], [.8, .2], [.94, 0]].forEach(([at, k]) => g.addColorStop(at, `rgba(0,0,0,${k})`)); x.globalCompositeOperation = 'destination-in'; x.fillStyle = g; x.fillRect(0, 0, 32, 18); x.globalCompositeOperation = 'source-over'; c.classList.add('ok'); };
    i.src = src;
  }
  // Shorts a day: the dial writes its number once it rests
  function dial(ru) {
    const W = 12, rw = ru.clientWidth; ru.__on = 1; if (rw) ru.style.setProperty('--rw', rw + 'px'); ru.scrollLeft = shortsAt(v.shorts) * W; let quiet = Date.now() + 200, n = v.shorts;
    ru.addEventListener('scroll', () => {
      if (Date.now() < quiet) return; const at = Math.max(0, Math.min(101, Math.round(ru.scrollLeft / W))), m = at === 101 ? -1 : at; if (at === shortsAt(n)) return;
      n = m; const box = ru.parentElement; SP.shorts.get = () => n;   // shown at once
      try { const x = tpl(VIZ.shorts()); $('.s-nm', box).className = $('.s-nm', x).className; $('.s-nm', box).textContent = $('.s-nm', x).textContent; $('span', box).innerHTML = $('span', x).innerHTML; } finally { SP.shorts.get = SHG; }
      clearTimeout(dialT); dialT = setTimeout(() => { if (n !== v.shorts) { store('shorts', n); if (H.changed) H.changed('shorts'); } noted(); if (wide()) paint(); }, 220);
    }, { passive: true });
    ru.__to = x => { n = x; quiet = Date.now() + 200; ru.scrollLeft = shortsAt(x) * W; };
  }
  const SHG = SP.shorts.get;
  const eqDraw = g => { const s = $('.s-eqs', R); if (!s) return; const d = eqD(g); $('.s-l', s).setAttribute('d', d); $('.s-a', s).setAttribute('d', d + ' L370 176 L-20 176Z'); $$('circle', s).forEach((c, i) => c.setAttribute('cy', eqY(g[i]))); };
  function eqTo(k) {
    const a = [...v.eq], b = EQP[k][1], t0 = performance.now(); mset({ hp: null, eqp: k, eq: [...b], eqOn: k !== 'flat' }); paint();
    const f = now => { const p = Math.min(1, Math.max(0, now - t0) / 420), e = 1 - Math.pow(1 - p, 3); eqDraw(a.map((x, i) => x + (b[i] - x) * e)); if (p < 1 && $('.s-eqs', R)) requestAnimationFrame(f); }; eqDraw(a); requestAnimationFrame(f);
  }

  /* ---------- headphones: AutoEQ's published 10-band profiles, fetched only on this page ---------- */
  const AEQ = 'https://raw.githubusercontent.com/jaakkopasanen/AutoEq/master/results/', AEQ_SRC = ['oratory1990', 'crinacle', 'Rtings', 'Innerfidelity', 'Headphone.com Legacy'];
  let hpIdx = null;
  async function hpIndex() {
    if (hpIdx) return hpIdx; const r = await fetch(AEQ + 'INDEX.md'); if (!r.ok) throw new Error('index'); const best = new Map();
    for (const m of (await r.text()).matchAll(/^- \[(.+?)\]\(\.\/(.+?)\) by ([^\n]+?)(?: on [^\n]+)?$/gm)) { const [, n, path, src] = m, rank = AEQ_SRC.indexOf(src) < 0 ? 9 : AEQ_SRC.indexOf(src), had = best.get(n); if (!had || rank < had.rank) best.set(n, { n, path, src, rank }); }
    return (hpIdx = [...best.values()]);
  }
  async function hpDraw() {
    const i = $('#s8hp', R), l = $('#s8hpl', R); if (!l) return; if (!hpIdx) l.innerHTML = '<p class="s-p">Loading the list…</p>';
    let x; try { x = await hpIndex(); } catch (e) { l.innerHTML = '<p class="s-p">Couldn’t reach AutoEQ. Check your connection.</p>'; return; }
    const w = i.value.toLowerCase().split(/\s+/).filter(Boolean), hp = v.hp, hit = w.length ? x.filter(y => w.every(k => y.n.toLowerCase().includes(k))).sort((a, b) => a.n.length - b.n.length).slice(0, 30) : [];
    l.innerHTML = (hp && !w.length ? `<button class="s-row" data-s8="do" data-v="hpoff"><span class="s-tx"><b translate="no">${esc(hp.n)}</b><small>Tuned for them by AutoEQ</small></span><span class="s-pill">Remove</span></button>` : '') + (!w.length ? `<p class="s-p">${nf(x.length)} models to choose from.</p>` : hit.length ? hit.map(y => `<button class="s-row" data-s8="hp" data-v="${esc(y.path)}" data-n="${esc(y.n)}"><span class="s-tx"><b translate="no">${esc(y.n)}</b><small>Measured by ${esc(y.src)}</small></span>${hp && hp.n === y.n ? ic('check') : ''}</button>`).join('') : '<p class="s-p">No model by that name. Try fewer words.</p>');
  }
  async function hpPick(b) {
    const n = b.dataset.n, path = b.dataset.v, file = path.split('/').pop(); b.style.opacity = .5;
    try {
      const r = await fetch(AEQ + path + '/' + encodeURIComponent(decodeURIComponent(file)) + '%20FixedBandEQ.txt'); if (!r.ok) throw new Error('eq');
      const t = await r.text(), pre = +((/Preamp:\s*(-?[\d.]+)/.exec(t) || [])[1] || 0), g = [...t.matchAll(/Gain\s+(-?[\d.]+)\s*dB/g)].map(m => Math.max(-12, Math.min(12, +m[1]))); if (g.length !== 10) throw new Error('bands');
      mset({ eq: g, eqp: 'hp', hp: { n, pre }, eqOn: true }); H.say('Tuned for ' + n); if (wide()) go(pathOf('sound')); else H.back(pathOf('sound'));
    } catch (e) { b.style.opacity = ''; H.say('Couldn’t load that profile'); }
  }

  /* ---------- what the rows do ---------- */
  // Reset to default: only the settings named under it, with Undo
  const RST = { rsound: ['Sound is back to default', { eqOn: false, eq: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0], eqp: 'flat', hp: null, level: true, skipq: false, fadep: true, xf: 0, xfalb: true, amix: false, speed: 1, semi: 0, lockp: false, verb: false }], rlook: ['Look is back to default', { np: 'ambient', seek: 'wavy', skin: 'genretube', tint: 'soft' }] };
  function reset(k) { const [t, d] = RST[k], was = JSON.parse(JSON.stringify(Object.fromEntries(Object.keys(d).map(x => [x, mget(x) === undefined ? null : mget(x)])))); mset(JSON.parse(JSON.stringify(d))); paint(); H.say(t, () => { mset(was); paint(); }); }
  const signIn = () => { if (!desk() && can('signIn')) N.signIn(); else fetch('/api/signin').catch(() => { }); };
  const dayKey = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
  function download(name, text) { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: 'application/json' })); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000); }
  function saveFile(name, text, done) {
    if (can('saveText')) { const at = N.saveText(name, text); H.say(at ? done + ' to ' + String(at).replace(/^.*?(Downloads?)/i, 'Downloads') : 'Couldn’t save the file'); return !!at; }
    download(name, text); H.say('Saved ' + name); return true;
  }
  /* playlist photos, for a backup made while Music is closed (music-library.js does the same inside Music) */
  const covDb = () => new Promise((ok, no) => { const r = indexedDB.open('gt-cov', 1); r.onupgradeneeded = () => { r.result.createObjectStore('c'); }; r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
  const covDo = async (mode, f) => { const d = await covDb(); try { return await new Promise((ok, no) => { const t = d.transaction('c', mode), r = f(t.objectStore('c')); t.oncomplete = () => ok(r && r.result); t.onerror = t.onabort = () => no(t.error); }); } finally { d.close(); } };
  async function covOut(st) {
    const o = {}; for (const p of st.pls || []) { if (!/^pic:/.test(p.cov || '')) continue; const s = p.cov.slice(4), raw = localStorage.getItem('gt.cov.' + p.id) || '', i = raw.indexOf('|'), m = i > 0 ? raw.slice(i + 1) : ''; let f = null; try { f = await covDo('readonly', x => x.get(p.id)); } catch (e) { f = null; } const d = f && f.s === s ? f.d : m; if (d) o[p.id] = { s, d, m }; } return o;
  }
  async function covIn(o) { for (const id in o || {}) { const x = o[id]; if (!x || !/^data:image\//.test(x.d || '')) continue; try { localStorage.setItem('gt.cov.' + id, x.s + '|' + (/^data:image\//.test(x.m || '') ? x.m : x.d)); } catch (e) { /* full: the big one may still fit */ } try { await covDo('readwrite', s => s.put({ s: x.s, d: x.d }, id)); } catch (e) { /* the small one shows */ } } }
  async function backup() {
    const L = live(); if (L && L.backup) { L.backup(); return; }
    const st = J('gt.music.v1', {}), data = JSON.stringify({ app: 'genretube-music', v: 1, at: Date.now(), st, set: J('gt.music.set', {}), catart: J('gt.music.catart', {}), cov: await covOut(st) });
    if (saveFile(`genretube-backup-${dayKey()}.gtb`, data, 'Backed up') && can('saveText')) { mset({ lastbk: Date.now() }); paint(); }
  }
  const pick = (accept, fn) => { const i = document.createElement('input'); i.type = 'file'; i.accept = accept; i.style.display = 'none'; i.onchange = () => { const f = i.files[0]; i.remove(); if (f) fn(f); }; document.body.appendChild(i); i.click(); };
  function restore() {
    pick('.gtb,.json,application/json', async f => {
      let d = null; try { d = JSON.parse(await f.text()); } catch (e) { d = null; }
      if (!d || d.app !== 'genretube-music' || !d.st) { H.say('That file is not a genretube backup'); return; }
      H.ask('Restore this backup?', `From ${new Date(d.at).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}. It replaces your Music library, playlists, stats and settings on ${here()}.`, 'Restore', async () => {
        if (window.GTSync) GTSync.quiet();
        const L = live(); if (L && L.restorePut) { L.restorePut(d); return; }
        put('gt.music.do', { k: 'hold', at: Date.now() }); await new Promise(r => setTimeout(r, 300));   // Music in another window stops saving over it
        try { localStorage.setItem('gt.music.v1', JSON.stringify(d.st)); localStorage.setItem('gt.music.set', JSON.stringify(d.set || {})); if (d.catart) localStorage.setItem('gt.music.catart', JSON.stringify(d.catart)); localStorage.removeItem('gt.music.pos'); } catch (e) { H.say('Not enough space to restore'); return; }
        await covIn(d.cov).catch(() => { }); put('gt.music.do', { k: 'reload', at: Date.now() }); CUR = null; paint(); H.say('Backup restored');
      });
    });
  }
  const DERIVED = ['gt.homeSnap', 'gt.cowatch.v1', 'gt.feed.rel', 'gt.imp.v1', 'gt.imp2.v1'];
  const ACT = {
    rlook: () => reset('rlook'), rsound: () => reset('rsound'), hp: () => go(pathOf('hp', 'music')), hpoff: () => { mset({ hp: null, eqp: 'flat', eq: [...EQP.flat[1]], eqOn: false }); hpDraw(); H.say('Headphones removed'); },
    ytlinks: () => N.openLinks(), looks: () => N.lockLooks(), kept: () => H.music('kept'), taste: () => H.music('taste'), import: () => H.music('import'), ytsync: () => H.music('ytsync'), dlm: () => H.music('downloads'),
    edithome: () => H.video('home.html#edit-home'), dlv: () => H.video('index.html#pl/dl'), ytsubs: () => H.video('index.html#subs'), privacy: () => H.video('legal.html#privacy'), license: () => H.video('legal.html#license'), credits: () => H.video('legal.html#credits'), clog: () => open('/creator-log', '_blank', 'noopener'),
    ytin: signIn, ytout() { if (!desk() && can('signOut')) N.signOut(); else fetch('/api/signout').catch(() => { }); try { sessionStorage.removeItem('gt.feed.s'); } catch (e) { /* blocked */ } YT.on = false; setTimeout(ytAsk, 600); paint(); H.say('Signed out of YouTube'); },
    ytacct() { const no = () => H.say('YouTube didn’t send your accounts. Try again in a minute'); H.say('Asking YouTube for your accounts'); GTSignIn.choose().then(r => { if (r === 'none') no(); else paint(); }, no); },
    lbopen() { LBO = true; paint(); const i = $('#s8lb', R); if (i) i.focus(); },
    lbon() { const t = (($('#s8lb', R) || {}).value || '').trim(); if (!t) { H.say('Paste your ListenBrainz token first'); return; } fetch('/api/m/lb?b=' + encodeURIComponent(JSON.stringify({ check: 1, token: t }))).then(r => r.json()).then(d => { if (d.ok) { mset({ lb: t, lbUser: d.user || '' }); LBO = false; paint(); H.say('ListenBrainz connected'); } else H.say('That token did not work'); }).catch(() => H.say('ListenBrainz could not be reached')); },
    lboff() { mset({ lb: '', lbUser: '' }); LBO = false; paint(); },
    freset() { H.ask('Reset Feed?', 'It forgets what you’ve scrolled past and the channels you asked to see less of. Follows, history and saved videos stay.', 'Reset', () => { const K = ['gt.feed.v1', 'gt.feed.rel'], old = K.map(k => localStorage.getItem(k)); try { K.forEach(k => localStorage.removeItem(k)); ['gt.feed.s', 'gt.feed.ret', 'gt.shorts.list'].forEach(k => sessionStorage.removeItem(k)); } catch (e) { /* blocked */ } H.say('Feed reset', () => K.forEach((k, i) => { if (old[i] != null) put(k, old[i]); })); }); },
    hclear() { const n = histN(); if (!n) { H.say('Your watch history is empty'); return; } H.ask('Clear watch history?', `${nOf(n, 'video')} on this device. Continue watching empties too.`, 'Clear', () => { const back = vlib(() => ({ hist: [] })); try { DERIVED.forEach(k => localStorage.removeItem(k)); sessionStorage.removeItem('gt.feed.s'); } catch (e) { /* blocked */ } paint(); H.say('History cleared', () => { if (back) back(); paint(); }); }); },
    recclr() { const back = vlib(() => ({ rec: [] })); paint(); H.say('Search history cleared', () => { if (back) back(); paint(); }); },
    backup, restore, export() { const s = J('gt.app.v1', null); if (!s) { H.say('Nothing saved in Video yet'); return; } saveFile('genretube-data-' + new Date().toISOString().slice(0, 10) + '.json', JSON.stringify(s, null, 1), 'Saved'); }, importv: () => H.video('index.html#settings/data'),
    reset() { H.ask('Start over on this device?', 'Clears Video’s history, playlists, notes, follows and settings here. Export first if you want to keep them. Your Music stays.', 'Start over', () => { if (window.GTSync) GTSync.quiet(); const s = J('gt.app.v1', null); try { localStorage.removeItem('genretube.v1'); localStorage.removeItem('gt.app.set'); } catch (e) { /* blocked */ } if (s) { const lists = Object.fromEntries(Object.keys(s).filter(k => Array.isArray(s[k])).map(k => [k, []])); put('gt.app.v1', Object.assign({ v: 2 }, lists, { lvl: {}, fat: {}, vx: {}, ych: {}, cg: {}, hpause: 0, set: Object.assign({}, VD) })); AS = null; } paint(); H.say('Started over'); }); },
    catup: () => H.say(`Catalog built ${new Date(pd().built.slice(0, 10) + 'T12:00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}. New uploads from channels you follow come in live, on Following. A newer catalog comes with app updates.`),
    plog() { let t = ''; try { t = JSON.parse(localStorage.getItem('gt.plog') || '[]').join('\n'); } catch (e) { t = ''; } if (!t) { H.say('Nothing logged yet. Watch a few videos first.'); return; } navigator.clipboard.writeText('genretube ' + ver() + '\n' + t).then(() => H.say('Playback log copied'), () => H.say('Couldn’t copy here')); },
  };
  const go = p => { if (!page && !wide()) Y0[SIDE] = scroller().scrollTop; H.go(p); };
  // Automix and crossfade need the sound to go through the mixer, which starts with a song
  const nextSong = k => { const L = live(); if (L && L.cur() && L.fxOn && !L.fxOn()) H.say(k === 'auto' ? 'Automix starts with the next song' : 'Crossfade starts with the next song'); };

  function wire(el) {
    if (el.__s8) return; el.__s8 = 1;
    el.addEventListener('pointerdown', awake, { passive: true });
    el.addEventListener('click', e => {
      if (el.__drag && Date.now() - el.__drag < 80) { e.preventDefault(); e.stopPropagation(); return; }
      const b = e.target.closest('[data-s8]'); if (!b || !el.contains(b)) return; const k = b.dataset.s8, x = b.dataset.v; e.preventDefault(); const br = b.getBoundingClientRect(); H.at = e.clientX || e.clientY ? [e.clientX, e.clientY] : [br.left + 40, br.top + br.height / 2];
      if (k === 'go') { q = ''; go(x); }
      else if (k === 'up') H.back(page || SIDE !== home() ? x : null);
      else if (k === 'qx') { q = ''; const i = $('.s-find', el); if (i) { i.value = ''; i.focus(); } search(); }
      else if (k === 'tog') {
        const s = b.dataset.s, on = !v[s];
        if (s === 'ytm' && on && !YT.on) { H.say('Sign in to YouTube first, then turn this on'); signIn(); return; }
        store(s, s in MK || s in SP || desk() ? on : on ? 1 : 0); paint(); if (H.changed) H.changed(s);
        if (s === 'autobk') H.say(on ? 'Backing up every week' : 'Weekly backup off');
      } else if (k === 'set') {
        const s = b.dataset.s; if (String(v[s]) === x && s !== 'lock') return;
        store(s, s === 'slop' ? +x : x); paint(); if (H.changed) H.changed(s);
        if (s === 'mix' && x !== '0') nextSong(x); if (s === 'tint' && x !== 'off' && !song().a) H.say('Play a song to see it');
        const o = b.closest('.s-pls.big,.s-lks'); if (o) o.scrollTo({ left: b.offsetLeft - o.offsetLeft - (o.clientWidth - b.offsetWidth) / 2, behavior: 'smooth' });
      } else if (k === 'vt') vtap(x);
      else if (k === 'num') num(b);
      else if (k === 'eqp') eqTo(x);
      else if (k === 'sp') { mset(x === 'slowed' ? { speed: .85, lockp: true, verb: true } : x === 'fast' ? { speed: 1.25, lockp: true, verb: false } : { speed: 1, lockp: false, verb: false, semi: 0 }); paint(); }
      else if (k === 'hp') hpPick(b);
      else if (k === 'do') { const f = (H.act && H.act[x]) || ACT[x]; if (f) f(b, e); }
    });
    el.addEventListener('input', e => {
      const t = e.target; if (t.classList.contains('s-find')) { q = t.value; search(); return; } if (t.id === 's8hp') { hpDraw(); return; }
      const k = t.dataset.r8; if (!k) return; const r = ALL.music.find(p => p.id === 'sound').rows.find(y => y.k === k); store(k, +t.value); $('output', t.parentElement).textContent = r.f(+t.value); t.style.setProperty('--p', ((+t.value - r.a) / (r.b - r.a) * 100).toFixed(1) + '%');
    });
    el.addEventListener('change', e => { if (e.target.dataset.r8) { e.target.blur(); paint(); } });
    el.addEventListener('keydown', e => { if (e.key !== 'Enter') return; if (e.target.id === 's8lb') ACT.lbon(); else if (e.target.classList.contains('s-find') || e.target.id === 's8hp') e.target.blur(); });
    el.addEventListener('pointerdown', e => {
      const s = e.target.closest('.s-eqs'); if (s) {
        e.preventDefault(); const bx = s.getBoundingClientRect(), i = Math.max(0, Math.min(9, Math.floor((e.clientX - bx.left) / bx.width * 10))); let raf = 0, g = [...v.eq], first = true;
        const mv = ev => { const n = Math.max(-12, Math.min(12, Math.round((88 - (ev.clientY - bx.top) / bx.height * 176) / 6))); if (n === g[i] && !first) return; first = false; g[i] = n; eqDraw(g); if (!raf) raf = requestAnimationFrame(() => { raf = 0; mset({ eq: [...g], eqp: 'custom', hp: null, eqOn: true }); }); };
        const up = () => { removeEventListener('pointermove', mv); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); cancelAnimationFrame(raf); mset({ eq: [...g], eqp: 'custom', hp: null, eqOn: true }); paint(); eqDraw(g); };
        mv(e); addEventListener('pointermove', mv); addEventListener('pointerup', up); addEventListener('pointercancel', up); return;
      }
      const c = e.pointerType === 'mouse' && e.target.closest('.s-ru,.s-lks,.s-pls.big,.s-chips,.s-seg'); if (!c) return;   // a mouse drags what a finger swipes
      const x0 = e.clientX, s0 = c.scrollLeft; let moved = 0; const mv = ev => { if (Math.abs(ev.clientX - x0) > 4) moved = 1; if (moved) { c.style.scrollSnapType = 'none'; c.scrollLeft = s0 - (ev.clientX - x0); } }, up = () => { removeEventListener('pointermove', mv); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); if (moved) { el.__drag = Date.now(); c.style.scrollSnapType = ''; } };
      addEventListener('pointermove', mv); addEventListener('pointerup', up); addEventListener('pointercancel', up);
    });
  }
  // Captions, Ambient glow, Skip segments and the speed, under the video on the first page: the same settings as on their pages
  let HAD = null;
  function vtap(k) {
    const flag = on => desk() ? on : on ? 1 : 0, set = (n, x) => { store(n, x); if (H.changed) H.changed(n); };
    if (k === 'cc') set('cc', v.cc === 'off' ? 'on' : 'off'); else if (k === 'glow') set('glow', flag(!v.glow)); else if (k === 'sp') set('sp', SPD[(SPD.indexOf(String(v.sp)) + 1) % SPD.length]);
    else if (anySkip()) { HAD = SEGS.map(x => x[0]).filter(x => v[x]); HAD.forEach(x => set(x, flag(false))); } else (HAD || ['sb_sponsor', 'sb_selfpromo', 'sb_interaction', 'sb_outro']).forEach(x => set(x, flag(true)));
    paint();
  }
  // what you type is answered in place; the box itself is never drawn again
  function search() {
    const x = $('.s-qx', R); if (x) x.classList.toggle('on', !!q); LBO = false; read(); rows = lists();
    for (const k in rows) { const b = $(`[data-l=${k}]`, R); if (b) b.innerHTML = rows[k].map(h => `<div class="s-w">${h}</div>`).join(''); }
    if (wide()) { const h = $('.s-main .s-h1', R); if (h) h.textContent = q ? 'Search' : pageOf(page).n; }
    mount(true);
  }
  function num(b) {
    if ($('input', b)) return; const n0 = v.shorts, was2 = b.textContent; b.innerHTML = `<input type="number" inputmode="numeric" min="0" max="500" value="${Math.max(0, n0)}" aria-label="Shorts a day, up to 500">`;
    const i = $('input', b); i.focus(); i.select(); let once = 0;
    const done = () => { if (once) return; once = 1; const n = i.value === '' ? n0 : Math.max(0, Math.min(500, Math.round(+i.value) || 0)); b.textContent = was2; if (n !== n0) { store('shorts', n); if (H.changed) H.changed('shorts'); paint(); const ru = $('.s-ru', R); if (ru && ru.__to) ru.__to(n); } };
    i.addEventListener('blur', done); i.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); done(); } });
  }

  /* ---------- things that change while Settings is open ---------- */
  const on = () => R && R.isConnected && document.body.classList.contains('s8-on');
  let soon = 0; const later = () => { clearTimeout(soon); soon = setTimeout(() => { if (on() && !(document.activeElement && /^(INPUT)$/.test(document.activeElement.tagName) && R.contains(document.activeElement))) paint(); }, 120); };
  addEventListener('storage', e => { if (on() && /^gt\.(app\.v1|app\.set|music\.set|music\.sleep|subjob|d\.prefs|desk\.theme)$/.test(e.key || '')) later(); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden && on()) { ytAsk(); later(); } });   // back from Android's own pages, the lock screen looks, Google
  addEventListener('popstate', () => { if (on()) later(); });   // the pairing screen closed
  addEventListener('focus', () => { if (on()) ytAsk(); });
  const signed = ok => { YT.on = !!ok; if (on()) later(); };
  if (window.GTSignIn && GTSignIn.on) GTSignIn.on(signed);

  window.GTSet = {
    draw, signed, paint: () => { if (on()) paint(); }, find: t => { q = ''; return find(t); }, page: p => where(p)[1], MD, VD, acts: ACT,
    // another page took over: the logo bar comes back
    off() { if (!R && !document.body.classList.contains('s8-on')) return; document.body.classList.remove('s8-on'); clearTimeout(awakeT); up8 = false; if (R && !R.isConnected) R = null; if (!/^#?settings/.test(location.hash)) { Y0 = { video: 0, music: 0 }; q = ''; page = ''; } },
    all: () => PG, sides: () => ALL, every: pages,
  };
})();
