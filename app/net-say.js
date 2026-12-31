/* Why something from YouTube didn't come, in plain words, for every page of the phone and the laptop.
   GTWhy(error) gives { all, s, t }:
   all  the next thing asked would fail too (no connection, or YouTube refusing this connection), so don't try others
   s    a few words, for a toast
   t    the whole sentence, with what to do about it */
(() => {
  const REFUSED = /HTTP (?:403|429)\b|asked too often|asked for a rest|not a bot|YouTube isn.t answering/i;
  const SILENT = /HTTP (?:0|5\d\d)\b|failed to fetch|networkerror|load failed|no answer from YouTube/i;
  window.GTWhy = e => {
    const m = String((e && e.message) || e || '');
    if (navigator.onLine === false) return { all: true, k: 'off', s: 'You’re offline', t: 'You’re offline. Connect and try again.' };
    if (REFUSED.test(m)) return { all: true, k: 'shut', s: 'YouTube isn’t answering', t: `YouTube isn’t answering right now. Try again in a few minutes, or ${window.GT_DESKTOP ? 'use another network' : 'switch between Wi-Fi and mobile data'}.` };
    if (SILENT.test(m)) return { all: true, k: 'net', s: 'No answer from YouTube', t: 'No answer from YouTube. Check your connection and try again.' };
    return { all: false, k: '', s: '', t: /^YouTube says: /.test(m) ? m.replace(/([^.!?])$/, '$1.') : '' };
  };
})();
