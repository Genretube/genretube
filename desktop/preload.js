// The few things a page asks the app itself: the window buttons, the floating video window, the mini player.
'use strict';
const { contextBridge, ipcRenderer } = require('electron');

const on = (ch, cb) => { const f = (e, ...a) => cb(...a); ipcRenderer.on(ch, f); return () => ipcRenderer.removeListener(ch, f); };
contextBridge.exposeInMainWorld('GTApp', {
  min: () => ipcRenderer.send('win', 'min'),
  max: () => ipcRenderer.send('win', 'max'),
  close: () => ipcRenderer.send('win', 'close'),
  focusMain: () => ipcRenderer.send('win', 'focus-main'),
  state: () => ipcRenderer.sendSync('state'),
  onMax: cb => on('max', cb),
  // the floating video window: GTApp.pip('watch.html#v=ID&t=S&pip=1'); GTApp.pip('') closes it
  pip: url => ipcRenderer.send('pip', String(url || '')),
  onPipClosed: cb => on('pip-closed', cb),
  pipToMain: url => ipcRenderer.send('pip-to-main', String(url || '')),
  // the music mini player: the window becomes the card (height h) and stays on top; mini(false) brings it back
  mini: (on, h) => ipcRenderer.send('mini', !!on, +h || 0),
  open: url => ipcRenderer.send('open', String(url || '')),
  // Video and Music: the app keeps both and shows one (Music never stops when you go to the videos)
  side: to => ipcRenderer.send('side', to === 'music' ? 'music' : 'video'),
  keepMusic: () => ipcRenderer.send('keepmusic'),   // Music ready, out of sight (gt-sync.js)
  // the mini player: 'pill' (small, its own window), 'card' (big), 'back' (the full app), 'gone' (closed, still playing)
  miniMode: to => ipcRenderer.send('minimode', String(to)),
  onMiniMode: cb => on('minimode', cb),
  // Music tells the pill what plays; the pill sends play/pause, next, big, close
  mstate: st => ipcRenderer.send('mstate', st),
  onMstate: cb => on('mstate', cb),
  onPillShow: cb => on('pillshow', cb),   // the pill window is shown again
  mcmd: cmd => ipcRenderer.send('mcmd', String(cmd)),
  // the pill window: whether the mouse is on the pill, moving the window, where it is
  pillHit: onp => ipcRenderer.send('pillhit', !!onp),
  pillMove: (x, y) => ipcRenderer.send('pillmove', +x, +y),
  pillPos: () => ipcRenderer.sendSync('pillpos'),
  // the big card: where the window is, move it while dragging, snap it to the nearest corner on letting go
  cardPos: () => ipcRenderer.sendSync('cardpos'),
  cardMove: (x, y) => ipcRenderer.send('cardmove', +x, +y),
  cardSnap: () => ipcRenderer.send('cardsnap'),
  // the bar above Google's sign-in page (signin.html): cancel, back, retry; what the page under it is doing
  signin: cmd => ipcRenderer.send('signin', String(cmd)),
  onSignin: cb => on('signin', cb),
  // a newer genretube for Windows: {v, url}
  onUpdate: cb => on('update', cb),
  checkUpdate: () => ipcRenderer.invoke('checkupdate'),   // -> {v, url, inApp} | {v, none} | {err}
  // installs the version found by the last check: progress 0..1, then the app closes and reopens updated
  runUpdate: () => ipcRenderer.invoke('runupdate'),       // -> {ok} | {err}
  onUpdateProgress: cb => on('updprog', cb),
});
