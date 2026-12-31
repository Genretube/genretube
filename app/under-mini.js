/* A Video page shown under a player bar: Music's bar over Video, or a video's own small player over the page behind it.
   Messages at the bottom sit above that bar, and it steps aside while a bottom sheet is open, so neither is covered.
   The page that owns the bar says how tall it is (gtMiniGap) and tells its frames when that changes (gtMiniMoved). */
(function () {
  if (window.__gtUnder || window.parent === window) return; window.__gtUnder = 1;
  const H = document.documentElement;
  const host = () => {
    let w = window;
    for (let i = 0; i < 4 && w.parent !== w; i++) { w = w.parent; try { if (typeof w.gtMiniGap === 'function') return w; } catch (e) { return null; } }
    return null;
  };
  const st = document.createElement('style');
  st.textContent = 'html.gt-mini body .snack{bottom:calc(var(--gtm) + 10px)}'
    + 'html.gt-mini #gt-sjn,html.gt-mini #gt-signnote,html.gt-mini #gt-updbar{bottom:calc(var(--gtm) + 12px)!important}'
    + 'html.gt-mini .gts-ban,html.gt-mini .gts-toast{bottom:calc(var(--gtm) + 12px)}'
    + 'html.gt-mini .sjfoot{bottom:var(--gtm)!important}'
    // the last rows of Home and the Feed scroll clear of Music's bar (the other pages already leave the room)
    + 'html.gt-mini:not(.gt-minif):is([data-pv=home],[data-pv=feed]) body:is(body,:has(> #gttb)){padding-bottom:calc(var(--gtm) + 24px)!important}';
  document.head.appendChild(st);

  let gap = -1, open = false;
  function place() {
    const h = host(); let g = 0; try { g = h ? Math.max(0, Math.round(h.gtMiniGap())) : 0; } catch (e) { g = 0; }
    if (g === gap) return; gap = g;
    H.classList.toggle('gt-minif', !!(h && h.gtMiniFloats));
    H.classList.toggle('gt-mini', g > 0); H.style.setProperty('--gtm', g + 'px');
  }
  const SHEET = '.sheet.on, .menu.sheet:not([hidden]), .dlg.sheet:not([hidden]), .gts-ov';
  const away = () => { try { return !!(window.frameElement && window.frameElement.classList.contains('off')); } catch (e) { return false; } };   // another of Video's tabs, out of sight
  function look() {
    const up = !away() && [...document.querySelectorAll(SHEET)].some(e => e.getClientRects().length);
    if (up !== open) { open = up; const h = host(); try { if (h && h.gtMiniAside) h.gtMiniAside(up); } catch (e) { /* gone */ } }
    place();
  }
  let q = 0; const soon = () => { if (!q) q = requestAnimationFrame(() => { q = 0; look(); }); };
  window.gtMiniMoved = place;
  function start() {
    place();
    const seen = new WeakSet(), mo = new MutationObserver(soon);
    // the sheets and messages are the page's own children, some of them made when first needed
    const watch = () => { for (const e of document.querySelectorAll('#sheet,#fs,#menu,#dlg,#snack,.gts-ov')) if (!seen.has(e)) { seen.add(e); mo.observe(e, { attributes: true, attributeFilter: ['class', 'hidden'] }); } soon(); };
    new MutationObserver(watch).observe(document.body, { childList: true }); watch();
  }
  if (document.body) start(); else document.addEventListener('DOMContentLoaded', start);
  addEventListener('pageshow', soon); addEventListener('resize', soon);
  addEventListener('pagehide', () => { if (!open) return; open = false; const h = host(); try { if (h && h.gtMiniAside) h.gtMiniAside(false); } catch (e) { /* gone */ } });
})();
