// genretube for Windows: one window whose page area changes, a floating video window, and the music mini player
// (the main window itself shrinks to the mini player and stays on top).
'use strict';
const { app, BrowserWindow, WebContentsView, ipcMain, shell, screen, nativeTheme, Menu } = require('electron');
// thumbnails and covers are cached on disk up to 100 MB; past that the oldest go
app.commandLine.appendSwitch('disk-cache-size', String(100 * 1024 * 1024));
const path = require('path');
const fs = require('fs');
const server = require('./server');
const ytsign = require('./ytsign');

// checks while developing keep their own data, and their own one-copy lock (the lock goes by this folder), so they
// never wake the installed app
if (process.env.GT_PROFILE) app.setPath('userData', process.env.GT_PROFILE);
if (!app.requestSingleInstanceLock()) { app.quit(); process.exit(0); }
app.setAppUserModelId('app.genretube.desktop');
Menu.setApplicationMenu(null);

const ICON = path.join(__dirname, 'build', 'icon.ico');
const STATE = () => path.join(app.getPath('userData'), 'window.json');
let BASE = '', win = null, pip = null, miniFrom = null, mus = null, side = 'video';

const readState = () => { try { return JSON.parse(fs.readFileSync(STATE(), 'utf8')); } catch (e) { return {}; } };
const saveState = () => {
  if (!win || win.isDestroyed() || miniFrom) return;
  const s = { bounds: win.isMaximized() ? (readState().bounds || win.getBounds()) : win.getBounds(), max: win.isMaximized() };
  try { fs.writeFileSync(STATE(), JSON.stringify(s)); } catch (e) { }
};
// a saved place that is no longer on any screen (a monitor was unplugged) is dropped
const onScreen = b => b && screen.getAllDisplays().some(d => { const a = d.workArea; return b.x < a.x + a.width - 80 && b.x + b.width > a.x + 80 && b.y >= a.y - 10 && b.y < a.y + a.height - 80; });

// what every page of the app gets from Windows: cut/copy/paste on text, zoom keys, a page that crashed comes back
const basics = wc => {
  wc.on('context-menu', (e, p) => {
    if (!p.isEditable && !p.selectionText) return;   // the pages draw their own menus everywhere else
    const t = [];
    if (p.isEditable) t.push({ role: 'cut', label: 'Cut' });
    t.push({ role: 'copy', label: 'Copy' });
    if (p.isEditable) t.push({ role: 'paste', label: 'Paste' }, { type: 'separator' }, { role: 'selectAll', label: 'Select all' });
    Menu.buildFromTemplate(t).popup();
  });
  wc.on('before-input-event', (e, i) => {
    if (i.type !== 'keyDown' || !i.control || i.alt) return;
    const z = wc.getZoomLevel();
    if (i.key === '=' || i.key === '+') { wc.setZoomLevel(Math.min(3, z + 0.5)); e.preventDefault(); }
    else if (i.key === '-') { wc.setZoomLevel(Math.max(-3, z - 0.5)); e.preventDefault(); }
    else if (i.key === '0') { wc.setZoomLevel(0); e.preventDefault(); }
  });
  wc.on('render-process-gone', (e, d) => { if (d.reason !== 'clean-exit') setTimeout(() => { if (!wc.isDestroyed()) wc.reload(); }, 500); });
};

const safeNav = (wc, isMus) => {
  basics(wc);
  // pages of the app stay in the app; anything else opens in the browser
  wc.setWindowOpenHandler(({ url }) => { if (/^https?:\/\//.test(url) && !url.startsWith(BASE)) shell.openExternal(url); return { action: 'deny' }; });
  wc.on('will-navigate', (e, url) => {
    if (!url.startsWith(BASE)) { e.preventDefault(); if (/^https?:\/\//.test(url)) shell.openExternal(url); return; }
    if (isMus === undefined) return;   // the floating window
    const p = pathOf(url);
    // a link to Music from a video page opens the Music view; a link to a video page from Music opens it there
    if (!isMus && p === '/music.html') { e.preventDefault(); showSide('music', url); }
    else if (isMus && p !== '/music.html') { e.preventDefault(); showSide('video', url); }
  });
};

const prefs = () => ({
  preload: path.join(__dirname, 'preload.js'), contextIsolation: true, sandbox: true, nodeIntegration: false,
  backgroundThrottling: false, spellcheck: false, autoplayPolicy: 'no-user-gesture-required',
  // checks while developing draw off screen, so a page can be pictured without a window showing
  ...(process.env.GT_HIDDEN ? { offscreen: true } : {}),
});

// Music lives in its own view on top of the video pages and is never closed, so a song keeps playing while you
// browse videos; Video and Music only swap which view shows. One sound at a time: a video pauses the music and back.
const pathOf = url => { try { const u = new URL(url); return u.origin === BASE ? u.pathname : ''; } catch (e) { return ''; } };
const hashOf = url => { try { return new URL(url).hash; } catch (e) { return ''; } };
const fitMus = () => { if (mus && win) { const [w, h] = win.getContentSize(); mus.setBounds({ x: 0, y: 0, width: w, height: h }); } };
// the video page under Music draws nothing while Music shows: Music is see-through in places (the window's glass shows there)
const under = hide => { if (win && !win.isDestroyed()) win.webContents.executeJavaScript(`document.documentElement.style.visibility=${hide ? "'hidden'" : "''"}`).catch(() => {}); };
// Music's page; url: where in it to start
function makeMusic(url) {
  mus = new WebContentsView({ webPreferences: prefs() });
  mus.setBackgroundColor('#00000000');
  if (process.env.GT_HIDDEN) mus.webContents.setAudioMuted(true);
  win.contentView.addChildView(mus);
  fitMus();
  safeNav(mus.webContents, true);
  mus.webContents.loadURL(BASE + '/music.html' + (url ? hashOf(url) : ''));
  mus.webContents.on('media-started-playing', () => win && win.webContents.executeJavaScript("document.querySelectorAll('video,audio').forEach(m=>{if(!m.paused)m.pause()})").catch(() => {}));
}
// paired with a phone: Music is made ready behind the video pages, so what the phone asks for starts at once
function keepMusic() { if (!win || mus) return; makeMusic(''); mus.setVisible(false); }
function showSide(to, url) {
  if (!win) return;
  if (to === 'music') {
    if (!mus) makeMusic(url);
    else if (url && hashOf(url)) mus.webContents.executeJavaScript('location.hash=' + JSON.stringify(hashOf(url))).catch(() => {});
    mus.setVisible(true);
    mus.webContents.focus();
    side = 'music';
    under(true);
  } else {
    if (mus) mus.setVisible(false);
    side = 'video';
    under(false);
    if (url) win.loadURL(url);
    win.webContents.focus();
  }
}

function createMain() {
  const st = readState();
  const b = onScreen(st.bounds) ? st.bounds : { width: 1320, height: 860 };
  win = new BrowserWindow({
    ...b, minWidth: 420, minHeight: 360, frame: false, show: false, paintWhenInitiallyHidden: true, icon: ICON, title: 'genretube',
    backgroundColor: '#00000000', backgroundMaterial: 'acrylic', roundedCorners: true,
    // a check while developing never shows a window, not even for a full-screen video
    fullscreenable: !process.env.GT_HIDDEN,
    webPreferences: prefs(),
  });
  if (st.max) win.maximize();
  safeNav(win.webContents, false);
  win.loadURL(BASE + '/home.html');
  win.webContents.on('dom-ready', () => { if (side === 'music') under(true); });
  win.webContents.on('media-started-playing', () => mus && mus.webContents.executeJavaScript('window.gtPauseForVideo && gtPauseForVideo()').catch(() => {}));
  win.on('resize', fitMus);
  // GT_HIDDEN=1: the window draws but never shows (checks while developing)
  if (!process.env.GT_HIDDEN) win.once('ready-to-show', () => win.show());
  else win.webContents.setAudioMuted(true);
  const tellMax = () => win.webContents.send('max', win.isMaximized());
  win.on('maximize', tellMax); win.on('unmaximize', tellMax);
  win.on('resized', saveState); win.on('moved', saveState); win.on('close', saveState);
  win.on('minimize', autoMini);
  win.on('restore', () => {
    noAuto = false;
    if (mmode === 'pill') { mmode = 'off'; if (pill && !pill.isDestroyed()) pill.hide(); if (mus) mus.webContents.send('minimode', 'off'); }
    // the video that floated when genretube was minimised comes back into the window
    if (autoPip) { autoPip = false; if (pip && !pip.isDestroyed()) win.webContents.executeJavaScript('window.gtAutoBack && gtAutoBack()').catch(() => {}); }
  });
  win.on('closed', () => { win = null; mus = null; if (pip && !pip.isDestroyed()) pip.close(); if (pill && !pill.isDestroyed()) pill.close(); });
}

// the floating video window: always on top, 16:9, bottom right of the screen the app is on
function openPip(url) {
  const d = screen.getDisplayMatching(win ? win.getBounds() : screen.getPrimaryDisplay().bounds).workArea;
  const w = 480, h = 270;
  if (!pip || pip.isDestroyed()) {
    pip = new BrowserWindow({
      width: w, height: h, x: d.x + d.width - w - 24, y: d.y + d.height - h - 24, minWidth: 256, minHeight: 144,
      frame: false, alwaysOnTop: true, skipTaskbar: false, show: false, icon: ICON, title: 'genretube',
      backgroundColor: '#000000', roundedCorners: true, webPreferences: prefs(),
    });
    pip.setAlwaysOnTop(true, 'floating');
    pip.setAspectRatio(16 / 9);
    safeNav(pip.webContents);
    pip.webContents.on('media-started-playing', () => mus && mus.webContents.executeJavaScript('window.gtPauseForVideo && gtPauseForVideo()').catch(() => {}));
    if (!process.env.GT_HIDDEN) pip.once('ready-to-show', () => pip.show());
    else pip.webContents.setAudioMuted(true);
    pip.on('closed', () => { pip = null; if (win && !win.isDestroyed()) win.webContents.send('pip-closed'); });
  }
  pip.loadURL(url.startsWith(BASE) ? url : BASE + '/' + url.replace(/^\/+/, ''));
}

// a window's move or size change, eased (Windows doesn't animate setBounds)
let tw = null, cardSz = { w: 340, h: 340 };   // the card's size is set, never read back: Windows adds a little to a frameless window each move
function tween(w, to, ms = 280) {
  clearInterval(tw);
  const fr = w.getBounds(), t0 = Date.now(), ease = k => 1 - Math.pow(1 - k, 3);
  tw = setInterval(() => {
    if (w.isDestroyed()) return clearInterval(tw);
    const k = Math.min(1, (Date.now() - t0) / ms), e = ease(k), at = (a, b) => Math.round(a + (b - a) * e);
    w.setBounds({ x: at(fr.x, to.x), y: at(fr.y, to.y), width: at(fr.width, to.width), height: at(fr.height, to.height) });
    if (k >= 1) clearInterval(tw);
  }, 15);
}
// a window's opacity, eased: the card fades in and out instead of the window jumping between sizes on screen
let fw = null;
function fade(w, to, ms = 180, done) {
  clearInterval(fw);
  const fr = w.getOpacity(), t0 = Date.now();
  fw = setInterval(() => {
    if (w.isDestroyed()) return clearInterval(fw);
    const k = Math.min(1, (Date.now() - t0) / ms);
    w.setOpacity(fr + (to - fr) * (1 - Math.pow(1 - k, 3)));
    if (k >= 1) { clearInterval(fw); if (done) done(); }
  }, 15);
}
// the music mini player: the main window becomes the card and stays on top; Back to genretube puts it back.
// near: the pill's window, when the card opens from it: the card opens on the pill's side of the screen, level with it
function mini(on, h, quiet, near) {
  if (!win) return;
  if (on && !miniFrom) {
    if (side !== 'music') showSide('music');
    saveState();
    miniFrom = { bounds: win.isMaximized() ? win.getNormalBounds() : win.getBounds(), max: win.isMaximized() };
    const d = screen.getDisplayMatching(near || miniFrom.bounds).workArea, W = 340, H = Math.round(h || 340), M = 24;
    let x = d.x + d.width - W - M, y = d.y + d.height - H - M;
    if (near) {
      // the pill is 48 high in the middle of its window, 20 in from the window's edge on its side of the screen
      const right = near.x + near.width / 2 > d.x + d.width / 2, low = near.y + near.height / 2 > d.y + d.height / 2, py = near.y + (near.height - 48) / 2;
      x = right ? near.x + near.width - 20 - W : near.x + 20; y = low ? py + 48 - H : py;
      x = Math.max(d.x + M, Math.min(d.x + d.width - W - M, x)); y = Math.max(d.y + M, Math.min(d.y + d.height - H - M, y));
    }
    cardSz = { w: W, h: H };
    if (win.isMaximized()) win.unmaximize();
    win.setMinimumSize(W, 300);
    win.setResizable(false);
    win.setBounds({ x, y, width: W, height: H }, true);
    win.setAlwaysOnTop(true, 'floating');
  } else if (on && miniFrom) {
    clearInterval(tw);
    const b = win.getBounds(), d = screen.getDisplayMatching(b).workArea, H = Math.min(Math.round(h || 340), d.height - 48);
    if (H === cardSz.h) return;
    const oldH = cardSz.h; cardSz = { w: cardSz.w, h: H };
    // grow upwards when the card is in the lower half of the screen, so it stays where it was put
    const low = b.y + b.height / 2 > d.y + d.height / 2;
    tween(win, { x: b.x, y: Math.max(d.y + 24, low ? b.y + oldH - H : Math.min(b.y, d.y + d.height - H - 24)), width: cardSz.w, height: H });
  } else if (!on && miniFrom) {
    clearInterval(tw);
    const f = miniFrom; miniFrom = null;
    // quiet: on the way to the pill the window goes to the taskbar without showing at full size first
    if (quiet) win.setOpacity(0);
    win.setAlwaysOnTop(false);
    win.setResizable(true);
    win.setMinimumSize(420, 360);
    win.setBounds(f.bounds);
    if (f.max) win.maximize();
    if (quiet) { win.minimize(); setTimeout(() => { if (win && !win.isDestroyed()) win.setOpacity(1); }, 350); }
    else win.focus();
  }
}
// dragging the big card moves the window; letting go snaps it to the nearest corner of that screen
ipcMain.on('cardpos', e => { e.returnValue = win && miniFrom ? win.getBounds() : null; });
ipcMain.on('cardmove', (e, x, y) => { if (win && miniFrom) { clearInterval(tw); win.setBounds({ x: Math.round(x), y: Math.round(y), width: cardSz.w, height: cardSz.h }); } });
ipcMain.on('cardsnap', () => {
  if (!win || !miniFrom) return;
  const b = win.getBounds(), W = cardSz.w, H = cardSz.h, d = screen.getDisplayNearestPoint({ x: b.x + W / 2, y: b.y + H / 2 }).workArea, M = 24;
  const left = b.x + W / 2 < d.x + d.width / 2, top = b.y + H / 2 < d.y + d.height / 2;
  tween(win, { x: left ? d.x + M : d.x + d.width - W - M, y: top ? d.y + M : d.y + d.height - H - M, width: W, height: H }, 420);
});

// ---------- the mini player: the small pill (its own see-through window) and the big card (the main window, shrunk) ----------
// The pill shows what Music plays; it asks Music for play/pause and next, and the big card when its expand button
// is pressed. Closing the big card goes back to the pill; the pill's close leaves genretube in the taskbar, still playing.
let pill = null, mmode = 'off', lastState = null, pillHit = false, autoPip = false, noAuto = false;
async function autoMini() {
  if (!win || miniFrom || mmode !== 'off' || noAuto || (process.env.GT_HIDDEN && !process.env.GT_TESTMIN)) return;
  if (side === 'video' && !(pip && !pip.isDestroyed())) {
    const floated = await win.webContents.executeJavaScript('!!(window.gtAutoPip && gtAutoPip())').catch(() => false);
    if (floated) { autoPip = true; return; }
  }
  if (mus && lastState && lastState.on && (win.isMinimized() || process.env.GT_TESTMIN)) setMini('pill', true);
}
const PW = 460, PH = 84;
function pillWin() {
  if (pill && !pill.isDestroyed()) return pill;
  const d = screen.getDisplayMatching(win ? win.getBounds() : screen.getPrimaryDisplay().bounds).workArea;
  const st = readState().pill;
  const pos = st && screen.getAllDisplays().some(x => { const a = x.workArea; return st.x >= a.x - 10 && st.x < a.x + a.width - 60 && st.y >= a.y - 10 && st.y < a.y + a.height - 40; }) ? st : { x: d.x + d.width - PW - 8, y: d.y + d.height - PH - 8 };
  pill = new BrowserWindow({
    width: PW, height: PH, x: pos.x, y: pos.y, frame: false, transparent: true, backgroundColor: '#00000000', hasShadow: false,
    resizable: false, maximizable: false, minimizable: false, alwaysOnTop: true, skipTaskbar: true, show: false, icon: ICON, title: 'genretube',
    webPreferences: prefs(),
  });
  pill.setAlwaysOnTop(true, 'floating');
  // only the pill itself takes the mouse; the see-through rest of the window lets clicks through to what is under it
  pill.setIgnoreMouseEvents(true, { forward: true });
  safeNav(pill.webContents);
  pill.loadURL(BASE + '/mini-pill.html');
  pill.webContents.on('did-finish-load', () => { if (lastState) pill.webContents.send('mstate', lastState); });
  pill.on('moved', () => { const b = pill.getBounds(), s2 = readState(); s2.pill = { x: b.x, y: b.y }; try { fs.writeFileSync(STATE(), JSON.stringify(s2)); } catch (e) { } });
  pill.on('closed', () => { pill = null; });
  return pill;
}
function setMini(to, auto) {
  if (!win) return;
  const from = mmode; mmode = to;
  if (to === 'pill') {
    const p = pillWin();
    const show = () => { if (mmode !== 'pill' || p.isDestroyed()) return; p.webContents.send('pillshow'); p.showInactive(); };
    if (!process.env.GT_HIDDEN) { if (p.webContents.isLoading()) p.webContents.once('did-finish-load', show); else show(); }
    if (side !== 'music' && !auto) showSide('music');   // on its own (genretube minimised) the window stays on the page you were on
    if (mus) mus.webContents.send('minimode', 'pill');
    // from the card: it fades out while the pill comes in, then the window goes back to its size in the taskbar
    if (from === 'card') fade(win, 0, 170, () => { if (mmode === 'pill' && win) mini(false, 0, true); else if (win) win.setOpacity(1); });
    else win.minimize();
  } else if (to === 'card') {
    clearInterval(fw);
    if (mus) mus.webContents.send('minimode', 'card');
    // the pill shrinks away while the card fades in where it was; the window never shows at full size in between
    const pb = pill && !pill.isDestroyed() && pill.isVisible() ? pill.getBounds() : null;
    if (pb) { pill.webContents.executeJavaScript("document.getElementById('pill').classList.add('gone')").catch(() => {});
      setTimeout(() => { if (mmode !== 'pill' && pill && !pill.isDestroyed()) pill.hide(); }, 210); }
    else if (pill && !pill.isDestroyed()) pill.hide();
    const fresh = !miniFrom;
    if (fresh) win.setOpacity(0);
    if (win.isMinimized()) win.restore();
    mini(true, 340, false, pb);
    // a moment for Music to draw the card before it shows
    setTimeout(() => { if (win && !win.isDestroyed() && mmode === 'card') fade(win, 1, 200); }, fresh ? 70 : 0);
  } else {
    clearInterval(fw); win.setOpacity(1);
    if (pill && !pill.isDestroyed()) pill.hide();
    if (from === 'card') mini(false);
    if (mus) mus.webContents.send('minimode', 'off');
    if (to === 'back') { mmode = 'off'; if (win.isMinimized()) win.restore(); win.focus(); }
    else if (to === 'gone') { mmode = 'off'; noAuto = true; win.minimize(); }   // closed: it stays closed until genretube is opened again
  }
}
ipcMain.on('minimode', (e, to) => setMini(['pill', 'card', 'back', 'gone'].includes(to) ? to : 'back'));
// Music says what plays; the pill shows it
ipcMain.on('mstate', (e, st) => { lastState = st; if (pill && !pill.isDestroyed()) pill.webContents.send('mstate', st); });
// the pill's buttons: play/pause, next, the big card, close
ipcMain.on('mcmd', (e, cmd) => {
  if (cmd === 'big') return setMini('card');
  if (cmd === 'close') return setMini('gone');
  if (cmd === 'back') return setMini('back');
  if (mus && /^(pp|next|prev)$/.test(cmd)) mus.webContents.executeJavaScript('window.gtMini && gtMini(' + JSON.stringify(cmd) + ')').catch(() => {});
});
// the pill window: the mouse is on the pill (take clicks) or not (let them through); dragging moves the window
ipcMain.on('pillhit', (e, on) => { if (pill && !pill.isDestroyed() && on !== pillHit) { pillHit = !!on; pill.setIgnoreMouseEvents(!on, { forward: true }); } });
ipcMain.on('pillmove', (e, x, y) => { if (pill && !pill.isDestroyed()) pill.setBounds({ x: Math.round(x), y: Math.round(y), width: PW, height: PH }); });
ipcMain.on('pillpos', e => { const b = pill && !pill.isDestroyed() ? pill.getBounds() : null, d = b ? screen.getDisplayMatching(b).workArea : null; e.returnValue = b ? { x: b.x, y: b.y, w: b.width, h: b.height, area: d } : null; });

ipcMain.on('win', (e, cmd) => {
  const w = BrowserWindow.fromWebContents(e.sender);
  if (!w) return;
  if (cmd === 'min') w.minimize();
  else if (cmd === 'max') w.isMaximized() ? w.unmaximize() : w.maximize();
  else if (cmd === 'close') w.close();
  else if (cmd === 'focus-main' && win) { if (win.isMinimized()) win.restore(); win.focus(); }
});
ipcMain.on('pip', (e, url) => { if (typeof url === 'string' && url) openPip(url); else if (pip && !pip.isDestroyed()) pip.close(); });
ipcMain.on('mini', (e, on, h) => mini(!!on, +h || 0));
ipcMain.on('side', (e, to) => showSide(to === 'music' ? 'music' : 'video'));
ipcMain.on('keepmusic', keepMusic);
ipcMain.on('open', (e, url) => { if (/^https:\/\//.test(url)) shell.openExternal(url); });
ipcMain.on('state', e => { e.returnValue = { max: !!(win && win.isMaximized()), mini: !!miniFrom, pip: !!(pip && !pip.isDestroyed()), side, version: app.getVersion() }; });
ipcMain.on('pip-to-main', (e, url) => {
  // "Back to the video" from the floating window: the main window opens the video where the floating one was
  if (pip && !pip.isDestroyed()) pip.close();
  if (!win) return;
  if (win.isMinimized()) win.restore();
  win.focus();
  if (typeof url === 'string' && url) win.loadURL(url.startsWith(BASE) ? url : BASE + '/' + url.replace(/^\/+/, ''));
});

// updates: the phone app and this one come out in the same GitHub release. The newest installer in any release is offered
// once a day (a release with only the phone app is passed over); its version is the one in the file's name
const EXE = /^genretube-setup-(\d[\d.]*)\.exe$/i;
const newer = (a, b) => { const p = x => String(x).replace(/^\D+/, '').split('.').map(n => parseInt(n, 10) || 0); const x = p(a), y = p(b);
  for (let i = 0; i < 3; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0); return false; };
async function checkUpdate(ask) {
  try {
    const r = await fetch('https://api.github.com/repos/Genretube/genretube/releases?per_page=100', { headers: { Accept: 'application/vnd.github+json', 'User-Agent': 'genretube-windows' } });
    if (!r.ok) return ask ? { err: true } : null;
    let exe = null, v = '';
    for (const x of await r.json()) if (!x.draft && !x.prerelease) for (const a of x.assets || []) {
      const m = EXE.exec(a.name || '');
      if (m && String(a.browser_download_url).startsWith('https://github.com/Genretube/genretube/releases/download/') && (!exe || newer(m[1], v))) { exe = a; v = m[1]; }
    }
    if (!exe || !newer(v, app.getVersion())) return { v: app.getVersion(), none: true };
    const u = { v, url: exe.browser_download_url, inApp: true };
    UPD = { v, url: exe.browser_download_url, size: exe.size };
    if (!ask) { if (win && !win.isDestroyed()) win.webContents.send('update', u); if (mus) mus.webContents.send('update', u); }
    return u;
  } catch (e) { return ask ? { err: true } : null; }
}
// "Check for updates" on the You page
ipcMain.handle('checkupdate', () => checkUpdate(true));
// Update: downloads the installer this process found on GitHub itself (never a link from a page), runs it
// silently and quits; the installer puts the new version in place and opens genretube again.
let UPD = null, updating = false;
ipcMain.handle('runupdate', async e => {
  if (!UPD || updating) return { err: !UPD };
  updating = true;
  const tell = p => { try { e.sender.send('updprog', p); } catch (x) { } };
  try {
    const dir = path.join(app.getPath('temp'), 'genretube-update');
    fs.mkdirSync(dir, { recursive: true });
    const file = path.join(dir, `genretube-setup-${UPD.v}.exe`);
    const r = await fetch(UPD.url, { headers: { 'User-Agent': 'genretube-windows' }, redirect: 'follow' });
    if (!r.ok || !r.body) throw new Error('http ' + r.status);
    const total = +r.headers.get('content-length') || UPD.size || 0;
    const out = fs.createWriteStream(file);
    let got = 0, last = 0;
    for await (const chunk of r.body) {
      got += chunk.length;
      if (!out.write(chunk)) await new Promise(ok => out.once('drain', ok));
      if (total && Date.now() - last > 200) { last = Date.now(); tell(got / total); }
    }
    await new Promise((ok, no) => out.end(err => err ? no(err) : ok()));
    if (total && got !== total) throw new Error('short download');
    tell(1);
    // the same switches electron-updater uses: no questions, close the old app, open the new one when done
    require('child_process').spawn(file, ['--updated', '/S', '--force-run'], { detached: true, stdio: 'ignore' }).unref();
    setTimeout(() => app.quit(), 600);
    return { ok: true };
  } catch (x) {
    updating = false;
    return { err: true };
  }
});

// ---------- optional YouTube sign-in (ytsign.js) ----------
// The page you asked from (Video or Music, the one showing) hears it as on the phone: it asks which account when there are
// several, then says so. The other one, out of sight, only drops what it fetched before
const WIN = require('crypto').randomBytes(18).toString('hex');   // sent with every request of the app's own windows (server.js, mine)
let SIGN = null;
const tellPage = (wc, js) => { if (wc && !wc.isDestroyed()) wc.executeJavaScript('window.GTSignIn&&' + js).catch(() => {}); };
const askedFrom = () => side === 'music' && mus ? mus.webContents : win && win.webContents;
const tellRest = ok => { const a = askedFrom(); for (const w of [win && win.webContents, mus && mus.webContents]) if (w && w !== a) tellPage(w, `GTSignIn.tell(${ok},true)`); };
const makeSign = () => ytsign.setup(require('electron'), {
  dir: app.getPath('userData'), base: () => BASE, preload: path.join(__dirname, 'preload.js'), icon: ICON, hidden: !!process.env.GT_HIDDEN, basics,
  parent: () => win && !win.isDestroyed() ? win : null,
  told: (ok, more) => { tellPage(askedFrom(), more ? 'GTSignIn.all(true,true)' : `GTSignIn.all(${ok})`); if (ok) tellRest(true); },
  // Google said no: pair with the phone (on the page you asked from), or bring the subscriptions from a file
  other: (way, more) => {
    if (!more) { tellPage(askedFrom(), 'GTSignIn.tell(false,true)'); tellRest(false); }
    if (way === 'file') showSide('video', BASE + '/subs.html#file');
    else { const a = askedFrom(); if (a && !a.isDestroyed()) { a.focus(); a.executeJavaScript('window.GTSync&&GTSync.open()').catch(() => {}); } }
  },
  moved: ok => tellRest(ok),
});

app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
app.on('window-all-closed', () => app.quit());

app.whenReady().then(() => {
  // leftovers of installing, a minute after start: the copy of the installer the installer keeps for an updater genretube
  // does not use (about 150 MB), and the last update's download
  if (app.isPackaged) setTimeout(() => [path.join(process.env.LOCALAPPDATA || app.getPath('temp'), 'genretube-updater'), path.join(app.getPath('temp'), 'genretube-update')]
    .forEach(p => fs.rm(p, { recursive: true, force: true }, () => { })), 60e3);
  nativeTheme.themeSource = 'dark';
  // a backup from Settings goes straight to Downloads, as the page says
  // the pages never need these, so nothing can ask for them
  const NO = ['geolocation', 'notifications', 'midi', 'midiSysex', 'hid', 'serial', 'usb', 'idle-detection', 'display-capture', 'top-level-storage-access', 'storage-access'];
  require('electron').session.defaultSession.setPermissionRequestHandler((wc, perm, cb) => cb(!NO.includes(perm)));
  // live streams: the player reads YouTube's live playlists and pieces from googlevideo.com, which only lets
  // youtube.com read them; the app's own pages (and only those) are let in too
  require('electron').session.defaultSession.webRequest.onHeadersReceived({ urls: ['https://*.googlevideo.com/*'] }, (d, cb) => {
    const own = BASE && d.webContents && (d.webContents.getURL() || '').startsWith(BASE + '/');
    // only live streams (their playlists and pieces); ordinary videos play without it and are left alone
    if (!own || !/manifest\.googlevideo\.com|yt_live_broadcast|hls_playlist|\/playlist\/index\.m3u8/.test(d.url)) return cb({});
    const h = {};
    for (const [k, v] of Object.entries(d.responseHeaders || {})) if (!/^access-control-allow-(origin|credentials)$/i.test(k)) h[k] = v;
    h['Access-Control-Allow-Origin'] = ['*'];   // a redirect between YouTube's servers turns the origin into "null"; no cookies go with these
    cb({ responseHeaders: h });
  });
  // pictures: Google's image servers refuse (429) requests that name a 127.0.0.1 page as the referrer, so album art,
  // artist photos and avatars broke. The phone sends no referrer at all; neither does this app to outside sites
  require('electron').session.defaultSession.webRequest.onBeforeSendHeaders({ urls: ['https://*/*', 'http://*/*'] }, (d, cb) => {
    const h = d.requestHeaders;
    if (!/^https?:\/\/(127\.0\.0\.1|localhost)[:/]/.test(d.url)) { delete h.Referer; delete h.referer; }
    if (BASE && d.url.startsWith(BASE + '/')) h['X-GT-Win'] = WIN;
    cb({ requestHeaders: h });
  });
  require('electron').session.defaultSession.on('will-download', (e, item) => {
    const dir = app.getPath('downloads'); let n = item.getFilename(), f = path.join(dir, n), k = 1;
    while (fs.existsSync(f)) f = path.join(dir, n.replace(/(\.[^.]+)?$/, ` (${k++})$1`));
    item.setSavePath(f);
  });
  // whether you're signed in is known before the first page asks. If that ever fails, genretube opens all the same
  try { SIGN = makeSign(); } catch (e) { SIGN = null; }
  Promise.race([SIGN ? SIGN.ready() : null, new Promise(r => setTimeout(r, 3000))]).then(() => server.start({
    base: __dirname,   // inside app.asar once installed; Electron reads it like a folder
    packed: app.isPackaged || !!process.env.GT_PACKED,
    version: app.getVersion(),
    country: (app.getLocaleCountryCode() || 'US').toUpperCase(),
    downloads: app.getPath('downloads'),
    dlDir: path.join(app.getPath('userData'), 'downloads'),   // songs and videos downloaded in the app (not the Downloads folder)
    sign: SIGN, win: WIN,
    onReady: url => { BASE = url; createMain(); setTimeout(() => checkUpdate(), 15000); setInterval(() => checkUpdate(), 6 * 3600e3); },
  }));
});
