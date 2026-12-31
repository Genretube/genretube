'use strict';
// ---------- boot ----------
applyPrefs();
// the instant-Home snapshot goes with the first route: remember where it was scrolled, for home-bridge-back.js
(function () { const s = document.getElementById('gtsnap'); window.__gtsnapWas = !!s; window.__gtsnapTop = s ? s.scrollTop : 0; })();
// Home itself is drawn by home-bridge-back.js, the last script (it was drawn here too: the whole work twice at every start)
if (!/^#?(home)?$/.test(location.hash)) route();
else addEventListener('load', () => setTimeout(() => { if (!document.getElementById('main') && !window.__gtHomeOn) route(); }, 0));
