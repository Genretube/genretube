/* genretube on the phone: the computer's judging, run on the phone. A port of catalog/build.py (genre words, the slop
   rules, the verdict), catalog/genre_model.py (the second genre judge), and server.py's check, autocheck queue, live genre
   feed, discovered channels, similar channels, AI labels, transcript search, plus app/topics.py.
   gt-native.js calls GT_JUDGE(deps) once and routes the matching /api/ calls here. */
window.GT_JUDGE = function (D) {
  const { it, walk, g, txt, http, getJSON, getText, cached, channel, channelMore, channelResults, comments, nextOf, play, cuesC, wikiSearch, wikiPage, wikiSummary, wikiTitles, wikiSummaries, searchPage, channelsMeta, load, take, kept, rssAll } = D;
  const LONG = 8 * 60, KEEP = 4 * 60;
  const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const median = a => { if (!a.length) return 0; const b = a.slice().sort((x, y) => x - y), m = b.length >> 1; return b.length % 2 ? b[m] : (b[m - 1] + b[m]) / 2; };
  const pct = x => x >= 0.1 ? (x * 100).toFixed(0) + '%' : (x * 100).toFixed(1) + '%';
  const argmax = o => { let k = null; for (const x in o) if (k === null || o[x] > o[k]) k = x; return k; };

  // ---------- data the computer exported (android/export_verdicts.py) ----------
  let R = null, V = null, M = null;
  const ready = () => R ? Promise.resolve() : Promise.all([load('/gt-rules.json'), load('/gt-verdicts.json'), load('/gt-slopmodel.json').catch(() => null)]).then(([r, v, sm]) => { r.slopModel = sm; R = r; V = v; buildKW(); remoteVerdicts(); });
  // ---------- verdicts and the deny list published on GitHub between app updates ----------
  // The computer judges channels ahead of time (full check) and publishes one file; every phone downloads the same
  // file at most once a day, so a channel in it is judged instantly and nobody learns what anyone watches.
  // Format: {v:1, built, ch: {UC…: [verdict letter p/d/r/t, genre, sub-genre, why]}, deny: {UC…: reason},
  //          (d: passed, but in doubt; s, mostly short videos, is no longer written: length is not slop)
  //          flag: {UC…: [w warning | s state media | n not suggested, reason, source url]}
  const REMOTE = 'https://raw.githubusercontent.com/Genretube/genretube/main/gt-verdicts.json';
  const VL = { p: 'passed', d: 'passed', r: 'rejected', s: 'passed', t: 'thin' };
  const UCID = /^UC[\w-]{22}$/;
  let DENYR = {};
  function applyRemote(o) {
    if (!o || o.v !== 1 || typeof o.ch !== 'object') return 0;
    let n = 0;
    for (const [cid, x] of Object.entries(o.ch)) {
      if (!UCID.test(cid) || !Array.isArray(x) || !VL[x[0]]) continue;
      if (V[cid] && V[cid].cat && !V[cid].remote && x[0] === 'p') continue;   // the shipped catalog already says so
      V[cid] = { verdict: VL[x[0]], doubt: x[0] === 'd', g: R.genres[x[1]] ? x[1] : (V[cid] || {}).g, s: x[2] || '', g_sure: !!R.genres[x[1]], why: String(x[3] || '').slice(0, 200), name: (V[cid] || {}).name, cat: !!(V[cid] && V[cid].cat), remote: 1 };
      n++;
    }
    DENYR = {};
    for (const [cid, why] of Object.entries(o.deny || {})) if (UCID.test(cid)) DENYR[cid] = String(why || '').slice(0, 200);
    try { localStorage.setItem('gt.deny.v1', JSON.stringify(Object.keys(DENYR))); } catch (e) { /* full */ }
    if (window.GT_DENY) { GT_DENY.clear(); Object.keys(DENYR).forEach(c => GT_DENY.add(c)); }
    const fl = {};
    for (const [cid, x] of Object.entries(o.flag || {})) if (UCID.test(cid) && Array.isArray(x) && /^[wsn]$/.test(x[0]) && DENYR[cid] === undefined) fl[cid] = [x[0], String(x[1] || '').slice(0, 200), /^https:\/\//.test(x[2] || '') ? String(x[2]).slice(0, 300) : ''];
    try { localStorage.setItem('gt.flag.v1', JSON.stringify(fl)); } catch (e) { /* full */ }
    if (window.GT_FLAG) { GT_FLAG.clear(); Object.entries(fl).forEach(([c, x]) => GT_FLAG.set(c, x)); }
    return n || Object.keys(DENYR).length + Object.keys(fl).length;
  }
  async function remoteVerdicts() {
    let cache = null;
    try { cache = await caches.open('gt-data'); const hit = await cache.match('/remote-verdicts'); if (hit) applyRemote(await hit.json()); } catch (e) { /* no cache yet */ }
    let at = 0; try { at = +localStorage.getItem('gt.vremote.at') || 0; } catch (e) { /* none */ }
    if (Date.now() - at < 864e5) return;
    try { localStorage.setItem('gt.vremote.at', String(Date.now())); } catch (e) { /* full */ }
    try {
      const r = await http('GET', REMOTE + '?t=' + Math.floor(Date.now() / 36e5));
      if (r.status !== 200) return;
      const body = r.text != null ? r.text : r.body;   // the bridge answers {status, text}
      const o = JSON.parse(body);
      if (applyRemote(o) && cache) await cache.put('/remote-verdicts', new Response(body, { headers: { 'Content-Type': 'application/json' } }));
    } catch (e) { /* offline, or not published yet */ }
  }
  // the trained slop check (gt-slopmodel.js), worked out once per check result. It is one input to the slop points
  // (gt-slopscore.js), weighed like the written rules, never a veto of its own.
  const TR = new WeakMap();
  const trained = out => { if (!out || !window.GT_SLOPMODEL || !R || !R.slopModel) return null; if (!TR.has(out)) TR.set(out, GT_SLOPMODEL.judge(out, R.slopModel)); return TR.get(out); };
  const model = () => M ? Promise.resolve(M) : load('/gt-model.json').then(m => {
    m.stopS = new Set(m.stop);
    m.post = Object.create(null);   // no inherited keys, so a word like "constructor" is just a word
    m.ch.forEach((c, i) => { for (const t in c.v) (m.post[t] = m.post[t] || []).push([i, c.v[t]]); });
    return (M = m);
  });

  // ---------- genre placement (build.py) ----------
  let KW = [];
  function buildKW() {
    KW = [];
    for (const gid in R.genres) for (const sid in R.genres[gid].subs) {
      const words = R.genres[gid].subs[sid][1].split(/\s+/).filter(Boolean).map(w => esc(w.replace(/_/g, ' ')));
      KW.push([gid, sid, new RegExp('(?<![\\w+])(' + words.join('|') + ')(?![\\w+])', 'gi')]);
    }
  }
  function scoreText(text, only) {
    const sc = {};
    for (const [gg, s, rx] of KW) {
      if (only && gg !== only) continue;
      rx.lastIndex = 0;
      const n = (text.match(rx) || []).length;
      if (n) sc[gg + '/' + s] = n;
    }
    return sc;
  }
  const subsOf = gg => Object.keys(R.genres[gg].subs);
  function placeChannel(ch, ytCat) {
    const text = [ch.desc || ''].concat(ch.videos.map(v => v.t || '')).join(' ');
    const sc = scoreText(text);
    if (Object.keys(sc).length) {
      const gs = {};
      for (const k in sc) { const gg = k.split('/')[0]; gs[gg] = (gs[gg] || 0) + sc[k]; }
      const gg = argmax(gs);
      const inG = {}; for (const k in sc) if (k.split('/')[0] === gg) inG[k] = sc[k];
      return [gg, argmax(inG).split('/')[1], 'placed by words in its titles'];
    }
    const gg = R.ytcat[ytCat || ''] || 'ideas';
    return [gg, subsOf(gg)[0], 'placed by YouTube category'];
  }
  // a genre counts only when several of the channel's own titles point to it and it is clearly ahead of the runner-up
  // (build.py placement_sure): one stray "power" or "grid" is not Energy & grid
  function placementSure(titles, desc, gg) {
    titles = titles.filter(Boolean);
    const out = { sure: false, hit: 0, n: titles.length, words: [] };
    if (!titles.length || !gg) return out;
    const words = new Map();
    for (const t of titles) {
      const sc = scoreText(t);
      if (!Object.keys(sc).length) continue;
      const gs = {}; for (const k in sc) { const g2 = k.split('/')[0]; gs[g2] = (gs[g2] || 0) + sc[k]; }
      if (argmax(gs) !== gg) continue;
      out.hit++;
      for (const [g2, , rx] of KW) if (g2 === gg) { rx.lastIndex = 0; (t.match(rx) || []).forEach(w => words.set(w.toLowerCase(), (words.get(w.toLowerCase()) || 0) + 1)); }
    }
    out.words = [...words.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3).map(x => x[0]);
    const tot = {}; const sc = scoreText([desc || ''].concat(titles).join(' '));
    for (const k in sc) { const g2 = k.split('/')[0]; tot[g2] = (tot[g2] || 0) + sc[k]; }
    if (!tot[gg]) return out;
    const second = Math.max(0, ...Object.entries(tot).filter(([g2]) => g2 !== gg).map(x => x[1]));
    out.sure = out.hit >= Math.max(3, Math.round(.3 * titles.length)) && tot[gg] >= 1.6 * second;
    return out;
  }
  function guessPlace(title) {
    // the weak words ("live", "show", "cover"...) don't place a video on their own: "I live with GothamChess" is not music
    const sc = scoreText(((title || '').toLowerCase().match(/[\w+%']+/g) || []).filter(w => !WEAK.has(w)).join(' '));
    if (!Object.keys(sc).length) return [null, null];
    const gs = {};
    for (const k in sc) { const gg = k.split('/')[0]; gs[gg] = (gs[gg] || 0) + sc[k]; }
    const gg = argmax(gs);
    const inG = {}; for (const k in sc) if (k.split('/')[0] === gg) inG[k] = sc[k];
    return [gg, argmax(inG).split('/')[1]];
  }
  const WEAK = new Set(`reaction element elements tv show scene build building tool tools shop empire century revolution power engine engines
run theory class course meaning live cover performance challenge challenges visit trip journey camp boat boats sea ocean body stars space
proof scale scales car cars plane clock server shell api arm assembly hardware media news online band song songs album music cities
architecture logo font fonts funny sketch iceberg retro console consoles dinner chicken dough bread cake garden seeds soil habits
motivation behavior behaviour money markets banks economy writing writer grammar war wars battle army legend legends gods myth universe planet planets`.split(/\s+/));
  const PERIODS = ['ancient', 'medieval', 'europe', 'modern'];
  const YEAR_RX = /\((?:c\.\s*)?(\d{1,4})(?:\s*(?:to|-|–)\s*\d{1,4})?\s*(b\.?\s?c\.?(?:e\.?)?|a\.?\s?d\.?|c\.?e\.?)?\)|\b(\d{1,4})\s*(b\.?\s?c\.?(?:e\.?)?|bce|a\.?\s?d\.?)(?![a-z])|\bin\s+(1\d{3}|20[0-4]\d)\b/i;
  const BARE_YEAR = /\b(1\d{3}|20[0-4]\d)\b(?!\s*(?:p\b|k\b|days?|years?|hours?|subscribers?|people|miles?|km|%|x\b|calories|feet|meters?|metres?|dollars?|pounds?))/i;
  const CENT_RX = /\b(\d{1,2})(?:st|nd|rd|th)[- ]century\b(\s*b\.?c)?/i;
  function periodOf(title) {
    const t = title || '';
    let m = YEAR_RX.exec(t);
    if (m) {
      let y, era;
      if (m[1]) { y = m[1]; era = m[2]; } else if (m[3]) { y = m[3]; era = m[4]; } else { y = m[5]; era = null; }
      y = parseInt(y, 10);
      if (era && era.toLowerCase().startsWith('b')) return 'ancient';
      if (!era && y < 100 && m[1]) return null;
      return y < 500 ? 'ancient' : y < 1500 ? 'medieval' : y < 1900 ? 'europe' : 'modern';
    }
    m = BARE_YEAR.exec(t);
    if (m) { const y = parseInt(m[1], 10); return y < 1500 ? 'medieval' : y < 1900 ? 'europe' : 'modern'; }
    const c = CENT_RX.exec(t);
    if (c) { const n = parseInt(c[1], 10); if (c[2]) return 'ancient'; return n <= 5 ? 'ancient' : n <= 15 ? 'medieval' : n <= 19 ? 'europe' : 'modern'; }
    return null;
  }
  function placeVideo(title, gg, s) {
    if (!gg || !R.genres[gg]) return s;
    const words = ((title || '').toLowerCase().match(/[\w+%']+/g) || []);
    const strong = words.filter(w => !WEAK.has(w)).join(' ');
    const sc = scoreText(strong, gg);
    if (gg === 'history' && PERIODS.includes(s)) { const p = periodOf(title); if (p) return p; }
    const keys = Object.keys(sc);
    if (!keys.length || keys.some(k => k.split('/')[1] === s)) return s;
    return argmax(sc).split('/')[1];
  }

  // ---------- slop rules (build.py) ----------
  const BAD_COMMENT = /\b(ai[- ]?(voice|generated|slop|narrat\w*|script)|chat ?gpt|text[- ]to[- ]speech|tts|robot(ic)? voice|clickbait|click bait|misleading|stolen|re-?upload\w*|content farm|fake|bot comments?|scam|waste of (my )?time)\b/i;
  const GOOD_COMMENT = /\b(rewatch\w*|re-watch\w*|underrated|best (explanation|video|channel)|masterpiece|so well (made|researched|explained)|deserves more|thank you|incredible work|well researched|learned so much|criminally)\b/i;
  const CLICKBAIT = /(you won'?t believe|shocking|gone wrong|insane|destroyed|exposed|must watch|\bwatch till\b|#shorts|\bomg\b|\bwtf\b|!!+|\?\?+|\bbreaking\b|\bscary\b|nobody talks about)/i;
  const EMOJI = /[\u{1F300}-\u{1FAFF}☀-➿]/gu;
  const FARM = /\b(for sleep|to sleep|fall asleep|falling asleep|sleepy|bedtime|sleep (history|stories|story|documentary)|boring history|relaxing (history|documentary|facts|stories)|history for sleep|asmr (history|documentary|facts|stories)|while you sleep|fall asleep to|deep sleep|cozy history|calm(ing)? (history|narration)|\d+\s*hours? of (boring|relaxing|calm|cozy|history|facts|stories))\b/i;
  const AI_TITLE = /\b(ai|a\.i\.|grok|chat ?gpt|gpt-?\d|gemini|claude|artificial intelligence)\b[^|]{0,30}?\b(just )?(analy[sz]ed|analy[sz]es|reveals?|revealed|solved|solves|found|finds|discovered|decoded|cracked|predicts?|recreated|reconstructs?|shows?|imagines?|explains?|uncovers?)\b|\b(according to|asked|made with) (ai|chat ?gpt|grok)\b|\bai[- ](generated|movie|film|documentary|story|stories|animation|video)\b/i;
  const SHOCK_LIST = /^\s*(top\s*)?\d{1,3}\s+(of the\s+)?(scariest|creepiest|most (terrifying|disturbing|horrifying|cursed|haunted|evil)|terrifying|disturbing|horrifying|craziest|cursed|forbidden|banned|chilling|unexplained|mysterious)\b/i;
  const LISTICLE = /^\s*(top\s*\d+|\d{1,3}\s+(most|scary|scariest|craziest|weirdest|strangest|biggest|insane|terrifying|creepy|amazing|unbelievable|shocking|facts|things|times|secrets|mysteries|places|people|signs|ways|reasons|dark|disturbing|bizarre|historical|ancient|mind|unsolved|real|rare|forbidden|banned|cursed|hidden|lost|famous|deadliest|dangerous|richest|largest|greatest|worst|best)\b)/i;
  const AI_COMMENT = /\b(ai[- ]?(voice|voiced|generated|slop|narrat\w*|script|made|written|images?|pictures?|garbage)|(sounds|obviously|clearly|pure|blatant|lazy|cheap) ai\b|chat ?gpt (script|written)|text[- ]to[- ]speech|\btts\b|robot(ic)? (voice|narrat\w*)|synthetic voice|fake voice|computer voice|generated voice)/i;
  const BAIT2 = /(shouldn'?t (exist|be possible|be here)|should (have )?(stayed|never)|won'?t believe|would ?n[o']t believe|scientists? (are |were |just |finally )?(worried|baffled|stunned|shocked|terrified|speechless|panicking|can'?t explain)|finally (solved|confirmed|revealed)|changes everything|defies|makes no sense|is still alive|should be impossible|nobody can explain|(never|didn'?t) (taught|tell) you|don'?t want you to (know|see)|what (it|they|he|she) (found|recorded|saw|discovered)|bigger than you'?ve|what'?s inside (defies|shocked|stunned)|too insane to believe|terrif(y|ies|ied) (the whole world|everyone|scientists|experts)|beyond terrifying|so horrifying|scientists? (stay|stayed|remain|remained|went|go|fell) silent|scientists? (fear|feared|won'?t talk)|no ?one (expected|was ready|saw (it|this) coming)|what (it|they|divers|the drone|the camera) (captured|captures|recorded|filmed)|something (came out|terrifying|horrifying|strange|ancient)|(changed|changes) everything|rewrite (history|everything)|(finally|was) (opened|unsealed|decoded)|(the )?whole world (is|was) (shocked|stunned|silent)|before it'?s deleted)/i;
  const AI_NAME = /(\bA\.?I\b|[a-z]AI\b|\bAI(?=[A-Z]))/;
  const AI_TOPIC = /\b(llm|gpt|chatgpt|openai|anthropic|claude|gemini|model|neural|machine learning|deep learning|prompt|agent|coding|code|python|benchmark|nvidia|paper|research|robot\w*)\b/i;
  const NOT_AI = /\b(not|no|isn'?t|wasn'?t|aren'?t|without|instead of|unlike|refreshing|real human|human (voice|narrat\w*))\b[^.!?]{0,30}\b(ai|a\.i\.|tts|robot)\b|\b(ai|a\.i\.)\b[^.!?]{0,30}\b(could never|can'?t|cannot|will never)\b/i;
  const FARM_NAME = /\b(sleep\w*|bedtime|asleep|relax\w*|top\s?10|top\s?tens?|list\s?\d+|facts?|ai)\b/i;
  const KIDS_NAME = /\b(kids|kidz|kiddos?|toddlers?|preschool\w*|nursery|babies|baby ?(tv|songs?|shark)|children'?s|homeschool\w*|tiny ?tv|cocomelon|blippi|little ones)\b/i;
  const KIDS_TITLE = /\bfor (kids|kidz|children|toddlers|preschoolers|babies|little ones|kindergarten)\b|\bnursery rhymes?\b|\bkids'? songs?\b|\bblippi\b|\bcocomelon\b|\b(learn|learning) (colou?rs|abc|numbers|shapes)\b/i;
  const AI_HANDLE = /\bai\b|[a-z]ai$|\bai(?=[A-Z])/i;

  // one-sided political outrage: a political subject plus an attack word, or a slur for one side (either side, any country)
  const POL = /\b(trump|biden|kamala|obama|maga|democrats?|republicans?|liberals?|conservatives?|leftists?|left[- ]wing\w*|right[- ]wing\w*|woke|modi|yogi|amit shah|mamata|rahul gandhi|bjp|congress|kejriwal|owaisi|rss|aap|hindutva|khalistan\w*|waqf|ucc|caa|nrc|immigra\w*|migrants?|feminis[mt]s?|sjws?|antifa|socialis[mt]s?|communis[mt]s?|marxis[mt]s?|globalis[mt]s?|soros|deep state|toolkit|elections?|politicians?|political|politics|parliament|ben shapiro|tucker carlson|hasan piker|dhruv rathee|ravish kumar)\b/i;
  const RAGE = /\b(destroys?|destroyed|obliterat\w+|annihilat\w+|humiliat\w+|owns|owned|slams?|slammed|shuts (down|up)|shuts? (him|her|them) (down|up)|meltdown|melts? down|loses it|lost it|triggered|exposed?|exposes|exposing|crush(es|ed)|wrecks?|wrecked|demolish\w*|eviscerat\w+|rips? into|tears? apart|calls? out|disgrace\w*|shameless|hypocri\w+|traitors?|treason|brainwash\w*|propaganda|liars?|lying|idiots?|morons?|stupid|clowns?|pathetic|evil|masterstroke|big breaking|biggest expose|dark truth|hidden truth|reality of|silence broken|rattled|panic in|begs for mercy|befitting reply|roasts?|aukaat|baap of|anti[- ]?(india|hindu|muslim|national))\b/i;
  const SLUR = /\b(libtards?|snowflakes?|cucks?|cuckservatives?|sheeple|presstitutes?|godi media|andh ?bhakts?|bhakts?|sickulars?|librandus?|urban naxals?|anti[- ]?nationals?|tukde[- ]?tukde|love jihad|jihadi\w*|mullas?|islamists?|pappu|feku|chamcha\w*|feminazis?|trumptards?|magats?|demonrats?|repuglicans?|groomers?|woke mind virus|globohomo)\b/i;
  // edgelord and brain-rot: manosphere, "offensive humour", shock for its own sake
  const EDGE = /\b(sigma (male|mindset|rule|grindset)|alpha males?|beta males?|high[- ]value (man|men|male|males|woman|women)|red ?pill\w*|black ?pill\w*|manosphere|andrew tate|incels?|simps?|simping|female logic|modern women|women (are|be like)|gigachads?|looksmax\w*|mogg?(ing|ed)|mewing|cringe compilations?|offensive (jokes?|memes?|humou?r)|dark (humou?r|memes?|jokes?)|politically incorrect|(can'?t|cannot) say (this|that) anymore|most offensive|racist (jokes?|memes?)|edgy|gone sexual|rizz|skibidi|brain ?rot|gyatt|fanum tax)\b/i;
  const DRAMA = /\b(e[- ]?lafda|controversy|roast(ing|ed)?|diss track|bigg? boss|elvish yadav|carryminati|triggered insaan|fukra insaan|thugesh|pelvis|youtuber drama|youtube drama|beef|clout|reacts? to|reacting to|cringe roast|exposed?|reply to)\b/i;
  const outrageT = t => SLUR.test(t) || (POL.test(t) && RAGE.test(t));
  // a channel mostly about politics (any side, any country) is not slop, but genretube keeps it out of suggestions:
  // it can still be searched for and followed. Hindi in Devanagari has no \b, so it is matched on its own.
  const POLX = /\b(election\w*|parliament|lok sabha|rajya sabha|senate|congressman|congresswoman|minister|prime minister|government|opposition|campaign rally|rally|polls?|vote|voters?|ballot|manifesto|party|cabinet|governor|president\w*|white house|supreme court|impeach\w*|protest\w*|propaganda|godi|neta)\b/i;
  const POLD = /(मोदी|भाजपा|बीजेपी|कांग्रेस|राहुल|योगी|चुनाव|सरकार|विपक्ष|संसद|मंत्री|केजरीवाल|ममता|अखिलेश|ओवैसी)/;
  const isPol = t => POL.test(t) || POLD.test(t) || (POLX.test(t) && /\b(bjp|congress|aap|modi|trump|biden|democrat|republican|tory|labour|liberal|conservative|left|right)\b/i.test(t));
  const politicalShare = vs => { const ts = vs.map(v => v.t || '').filter(Boolean); const n = ts.filter(isPol).length; return { n, of: ts.length, political: ts.length >= 5 && n >= 4 && n / ts.length >= .35 }; };
  // one video on its own is marked only for the loud kind ("DESTROYS", "OWNED", "meltdown"); "slams" is how news writes
  const RAGE_STRONG = /\b(destroys?|destroyed|obliterat\w+|annihilat\w+|humiliat\w+|owns|owned|meltdown|melts? down|loses it|triggered|exposed|exposes|eviscerat\w+|demolish\w*|wrecks?|wrecked|brainwash\w*|idiots?|morons?|clowns?|masterstroke|biggest expose|rattled|befitting reply|anti[- ]?(india|hindu|national))\b/i;
  const outrage1 = t => SLUR.test(t) || (POL.test(t) && RAGE_STRONG.test(t) && titleBait(t) >= 0.45);

  function templated(titles) {
    const tails = {};
    for (const t of titles) {
      const parts = (t || '').split(/\s[|–—-]\s|\s\|\s?|\|/);
      if (parts.length > 1) {
        const k = parts[parts.length - 1].toLowerCase().replace(/[^a-z ]/g, '').trim();
        if (k.length >= 3 && k.length <= 60) tails[k] = (tails[k] || 0) + 1;
      }
    }
    if (!Object.keys(tails).length || !titles.length) return [0, ''];
    const k = argmax(tails);
    return [tails[k] / titles.length, k];
  }
  function titleBait(t) {
    if (!t) return 0;
    const words = t.match(/[A-Za-z]{3,}/g) || [];
    const caps = words.filter(w => w === w.toUpperCase()).length / Math.max(1, words.length);
    return Math.min(1, caps * 1.5 + 0.5 * (CLICKBAIT.test(t) ? 1 : 0) + 0.3 * ((t.match(EMOJI) || []).length));
  }
  const MOVIE_TITLE = /\b(?:full|complete)\s+(?:(?:hd|4k|length|latest|new|hindi|tamil|telugu|malayalam|kannada|bengali|marathi|punjabi|english|dubbed|action|comedy|horror|romantic|thriller|south|indian|hollywood|bollywood)\s+){0,4}movies?\b(?!\s+(?:analysis|review|breakdown|essay|critique|commentary|reaction))|\bfull[- ]length\s+(?:movie|film)s?\b/i;
  const MOVIE_DESC = /\bfull[- ]?(?:length\s+)?movies\b|\bfull\s+films\b/i;
  function moviesRule(titles, desc) {
    const t = (titles || []).filter(Boolean);
    const n = t.filter(x => MOVIE_TITLE.test(x)).length;
    if (t.length && n >= 3 && n / t.length >= .25) return ['fail', `uploads full-length films: ${n} of ${t.length} recent titles`];
    if (MOVIE_DESC.test(desc || '') && n >= 1) return ['fail', 'its description says it uploads full-length films'];
    return null;
  }
  function kidsRule(name, titles) {
    if (KIDS_NAME.test(name || '')) return ['fail', `made for children ("${name}")`];
    const t = (titles || []).filter(Boolean);
    const n = t.filter(x => KIDS_TITLE.test(x)).length;
    if (t.length && n >= 2 && n / t.length >= .25) return ['fail', `made for children: ${n} of ${t.length} recent titles say "for kids"`];
    return null;
  }
  function quickFlag(title, ch) {
    const t = title || '';
    if (KIDS_NAME.test(ch || '') || KIDS_TITLE.test(t)) return 'made for children';
    if (MOVIE_TITLE.test(t)) return 'a full-length film upload';
    if (AI_TITLE.test(t)) return 'AI-made "AI reveals" video';
    if (FARM.test(t) || (FARM_NAME.test(ch || '') && /sleep|bedtime|relax/i.test(ch || ''))) return 'sleep/relax marathon';
    if (SHOCK_LIST.test(t)) return 'shock-list video';
    if (BAIT2.test(t)) return 'mystery-bait title';
    if (outrage1(t)) return 'one-sided political outrage title';
    if (EDGE.test(t)) return 'edgelord or brain-rot title';
    if (DRAMA.test(t) && titleBait(t) >= 0.35) return 'drama / roast / reaction bait';
    return null;
  }
  const flagOf = (t, ch, handle) => quickFlag(t, ch) || (AI_HANDLE.test(((handle || '') + ' ' + (ch || '')).trim()) && /(\bAI\b|[a-z]AI\b|\bAI(?=[A-Z]))/.test((handle || '') + ' ' + (ch || '')) ? 'AI channel name' : null);

  const TECHY = ['computing', 'science', 'ideas', 'engineering'];
  function restyle(st, gg, tx) {
    st = Object.assign({}, st); tx = tx || {};
    const m = /labels (\d+) of (\d+)/.exec(tx.ailabel || '');
    if (m && ['fail', 'warn'].includes(st.ailabel) && (+m[1] < 2 || +m[1] * 2 < +m[2])) st.ailabel = 'info';
    if (TECHY.includes(gg) && st.ai === 'warn') st.ai = 'info';
    for (const k of ['likes', 'comments', 'dislikes', 'dearrow', 'rate']) if (st[k] === 'fail') st[k] = 'warn';
    for (const k of ['titles', 'lists', 'length']) if (st[k] === 'fail' || st[k] === 'warn') st[k] = 'info';
    return st;
  }
  // the same decision as the computer's (catalog/build.py verdict): every rule adds slop points, the total decides
  // (gt-slopscore.js). rules: name -> [status, text] or {status, text}. Adds a 'points' line saying how it came out.
  function decideRules(rules, g) {
    const s = GT_SLOPSCORE.score(Object.fromEntries(Object.entries(rules).filter(([k]) => k !== 'points')), g);
    const line = [s.verdict === 'rejected' ? 'fail' : s.doubt ? 'warn' : 'ok', GT_SLOPSCORE.summary(s)];
    rules.points = Array.isArray(Object.values(rules)[0]) ? line : { status: line[0], text: line[1] };
    return s;
  }
  function judge(c, gmed) {
    const Rr = {}, vids = c.videos, now = Date.now();
    const durs = vids.filter(v => v.dur).map(v => v.dur);
    if (durs.length) {
      const share = durs.filter(d => d >= LONG).length / durs.length, med = median(durs) / 60;
      Rr.length = [share < .25 ? 'fail' : share < .5 ? 'warn' : 'ok', `${pct(share)} of its last ${durs.length} uploads are ${LONG / 60}+ min (median ${med.toFixed(0)} min)`];
    } else Rr.length = ['na', 'no upload lengths'];
    const rss = c.rss || [];
    const longIds = new Set(vids.filter(v => (v.dur || 0) >= LONG).map(v => v.id));
    const dates = [];
    for (const e of rss) { const d = Date.parse(e.pub); if (!isNaN(d)) dates.push([d, longIds.has(e.id), e.short]); }
    const recent = dates.filter(d => now - d[0] < 28 * 864e5);
    // pace from the videos list (its 30 long uploads with "3 days ago" ages): the RSS feed holds only the last 15
    // uploads, often a few days of Shorts, so counting it over 4 weeks made a daily uploader look like 1 a week
    const agoDays = a => { const m = /(\d+)\s*(second|minute|hour|day|week|month|year)/.exec(a || ''); return m ? +m[1] * { second: 0, minute: 0, hour: 0, day: 1, week: 7, month: 30, year: 365 }[m[2]] : null; };
    const ld = vids.filter(v => (v.dur || 0) >= LONG).map(v => agoDays(v.ago)).filter(x => x != null);
    let perWeek;
    if (ld.length >= 3) { const within = ld.filter(d => d < 28).length; const span = within === ld.length ? Math.max(7, Math.max(...ld) + 1) : 28; perWeek = within / (span / 7); }
    else perWeek = recent.filter(d => d[1]).length / 4;
    c.perWeek = perWeek;
    const shorts = dates.filter(d => d[2]).length;
    if (dates.length) {
      const age = Math.floor((now - Math.max(...dates.map(d => d[0]))) / 864e5);
      // a creator posting one long video a day is normal; content farms post several a day
      Rr.rate = [perWeek > 20 ? 'fail' : perWeek > 10 ? 'warn' : 'ok', `${perWeek.toFixed(1)} long uploads a week over the last 4 weeks`];
      if (age > 730) Rr.active = ['info', `last upload ${Math.floor(age / 365)} years ago, kept as an archive`];
      if (shorts && shorts / dates.length > .6) Rr.shorts = ['info', `${shorts} of its last ${dates.length} uploads are Shorts (hidden here)`];
    } else Rr.rate = ['na', 'no feed dates'];
    let ratios = [];
    for (const e of rss) {
      if (longIds.has(e.id) && e.views && e.likes != null && e.views >= 500) {
        const d = Date.parse(e.pub);
        if (!isNaN(d) && now - d < 3 * 864e5) continue;
        ratios.push(e.likes / e.views);
      }
    }
    if (ratios.length && median(ratios) === 0) { Rr.likes = ['na', 'likes are hidden']; ratios = []; }
    if (ratios.length) {
      const lr = median(ratios); c.like_ratio = lr;
      const rel = gmed ? lr / gmed : 1;
      Rr.likes = [rel < .12 ? 'fail' : rel < .35 ? 'warn' : 'ok', lr ? `1 like per ${(1 / lr).toFixed(0)} views, ${rel.toFixed(1)}x the ${R.genres[c.g].name} median` : 'no likes'];
    } else if (!Rr.likes) Rr.likes = ['na', 'no like counts yet'];
    const ryd = (c.ryd || []).filter(x => x && x.likes != null);
    if (ryd.length) {
      const L = ryd.reduce((a, x) => a + (x.likes || 0), 0), Dd = ryd.reduce((a, x) => a + (x.dislikes || 0), 0);
      const share = Dd / Math.max(1, L + Dd);
      Rr.dislikes = [share > .15 ? 'fail' : share > .06 ? 'warn' : 'ok', `${pct(share)} dislikes on its last ${ryd.length} long videos (estimate)`];
    } else Rr.dislikes = ['na', 'no dislike estimate'];
    const texts = ((c.comments || {}).comments || []).map(x => x.text);
    if (texts.length >= 10) {
      const bad = texts.filter(t => BAD_COMMENT.test(t)), good = texts.filter(t => GOOD_COMMENT.test(t));
      const bshare = bad.length / texts.length;
      let msg = `${bad.length} of ${texts.length} top comments complain`;
      if (bad.length) msg += ` ("${BAD_COMMENT.exec(bad[0])[0]}")`;
      if (good.length) msg += `; ${good.length} praise it ("${GOOD_COMMENT.exec(good[0])[0]}")`;
      Rr.comments = [bshare > .12 ? 'fail' : bshare > .05 ? 'warn' : 'ok', msg];
      c.praise = good.length;
    } else Rr.comments = ['na', 'comments off or not checked'];
    // a quiet audience (as build.py): many views, almost no comments
    if (c.comments != null) {
      const sv = vids.filter(v => (v.dur || 0) >= LONG).slice(0, 2).map(v => v.views || 0);
      const tv = sv.reduce((a, x) => a + x, 0);
      if (sv.length && tv >= 5000 && texts.length < 10) Rr.quiet = ['warn', `only ${texts.length} comments on its ${sv.length} sampled videos, which have ${tv.toLocaleString('en')} views between them`];
    }
    const bait = vids.slice(0, 20).map(v => titleBait(v.t));
    if (bait.length) { const b = bait.reduce((a, x) => a + x, 0) / bait.length; Rr.titles = [b > .5 ? 'fail' : b > .28 ? 'warn' : 'ok', `title bait score ${b.toFixed(2)} (caps, "!!", "you won't believe", emoji)`]; }
    const titles = vids.slice(0, 30).map(v => v.t || '');
    const name = c.name || '';
    if (titles.length) {
      const share = rx => titles.filter(t => rx.test(t)).length / titles.length;
      const farm = share(FARM), ai = share(AI_TITLE), lst = share(LISTICLE);
      const [tshare, tail] = templated(titles);
      const nameHit = FARM_NAME.test(name);
      const ex = rx => { for (const t of titles) { const m = rx.exec(t); if (m) return m[0]; } return ''; };
      Rr.farm = [farm >= .3 || (farm >= .15 && nameHit) ? 'fail' : farm >= .1 ? 'warn' : 'ok', `${pct(farm)} of titles are sleep/relax marathons or compilations` + (farm ? ` ("${ex(FARM)}")` : '')];
      Rr.ai = [ai >= .15 ? 'fail' : ai >= .06 ? 'warn' : 'ok', `${pct(ai)} of titles are "AI analysed / AI reveals" videos` + (ai ? ` ("${ex(AI_TITLE)}")` : '')];
      const bt = share(BAIT2);
      Rr.mystery = [bt >= .3 || (bt >= .1 && nameHit) ? 'fail' : bt >= .15 ? 'warn' : 'ok', `${pct(bt)} of titles are mystery-bait ("shouldn't exist", "scientists stunned")` + (bt ? ` ("${ex(BAIT2)}")` : '')];
      const medAll = median(vids.filter(v => v.dur).map(v => v.dur).concat(vids.some(v => v.dur) ? [] : [0])) / 60;
      const talk = titles.filter(t => /podcast|interview|episode|\bep\.? ?\d|#\d+|\bwith\b|lecture|conversation|\blive\b|stream/i.test(t)).length;
      const sleepname = /sleep|bedtime|asleep|relax/i.test(name);
      if (/\b(top\s?\d+|top\s?tens?|list\s?\d+|\d+\s?facts)\b|top10/i.test(name)) {
        const scary = share(/\b(terrifying|disturbing|horrifying|creepy|scariest|scary|insane|forbidden|chilling|craziest|shocking)\b/i);
        Rr.listfarm = [scary >= .25 || lst >= .2 ? 'fail' : 'warn', `a list-channel name ("${name}") and ${pct(scary)} shock-word titles`];
      }
      if (medAll >= 75 && talk < titles.length * .3 && (sleepname || farm > 0)) Rr.marathon = [sleepname ? 'fail' : 'warn', `typical upload runs ${medAll.toFixed(0)} min, sleep-marathon format`];
      Rr.lists = [lst >= .5 ? 'fail' : lst >= .3 ? 'warn' : 'ok', `${pct(lst)} of titles are numbered lists` + (lst ? ` ("${ex(LISTICLE).trim()}")` : '')];
      const own = new Set((name.toLowerCase().match(/[a-z]+/g) || []).concat(['documentary', 'full', 'podcast', 'episode', 'part']));
      if (tshare >= .5 && titles.length >= 8 && !tail.split(' ').some(w => own.has(w))) Rr.template = [FARM.test(tail) ? 'fail' : 'info', `${pct(tshare)} of titles end in the same label ("${tail}")`];
      // a share needs at least 2 titles behind it (3 to fail), so one stray title on a small channel never decides
      const nOut = titles.filter(outrageT).length, nEdge = titles.filter(t => EDGE.test(t)).length;
      const dOut = SLUR.test(c.desc || ''), dEdge = EDGE.test(c.desc || '');
      // outrage is contextual: title words alone never hard-fail a healthy channel unless paired with slurs or quality/clickbait red flags
      const nSlur = titles.filter(t => SLUR.test(t)).length;
      const lvlOut = (n, d) => {
        const sh = n / titles.length;
        if (nSlur >= 3 && nSlur / titles.length >= .2) return 'fail';
        if ((sh >= .2 && n >= 3) || (sh >= .1 && n >= 2) || (d && n >= 1)) return 'warn';
        return 'ok';
      };
      const lvl = (n, d) => { const sh = n / titles.length; return ((sh >= .18 && n >= 3) || (sh >= .25 && n >= 2)) ? 'fail' : (sh >= .08 && n >= 2) || (d && n >= 1) ? 'warn' : 'ok'; };
      Rr.outrage = [lvlOut(nOut, dOut), `${nOut} of ${titles.length} titles look like political outrage` + (nOut ? ` ("${titles.find(outrageT).slice(0, 70)}")` : '') + (dOut ? '; its description too' : '')];
      Rr.edgy = [lvl(nEdge, dEdge), `${nEdge} of ${titles.length} titles are edgelord or brain-rot bait` + (nEdge ? ` ("${titles.find(t => EDGE.test(t)).slice(0, 70)}")` : '') + (dEdge ? '; its description too' : '')];
      const hk = GT_SLOPSCORE.hooksRule(titles);
      if (hk) Rr.hooks = hk;
      const nDrama = titles.filter(t => DRAMA.test(t)).length;
      const dramaSh = nDrama / titles.length;
      if (dramaSh >= .25 && nDrama >= 3) Rr.drama = ['fail', `${nDrama} of ${titles.length} titles are drama, roast, or reaction bait`];
      else if (dramaSh >= .12 && nDrama >= 2) Rr.drama = ['warn', `${nDrama} of ${titles.length} titles look like drama or roast bait`];
    }
    const aiq = texts.filter(x => AI_COMMENT.test(x) && !NOT_AI.test(x)).length;
    const sample = new Set(vids.filter(v => (v.dur || 0) >= LONG).slice(0, 2).map(v => v.id));
    const aboutAi = vids.some(v => sample.has(v.id) && /\b(ai|a\.i\.|artificial intelligence|machine learning|neural|gpt|llm|deepfake|chatbot|generative|midjourney|diffusion)\b/i.test(v.t || ''));
    if (texts.length && aboutAi) Rr.aivoice = ['info', 'comments mention AI, but the sampled video is about AI, so not counted'];
    else if (texts.length) {
      const first = texts.find(t => AI_COMMENT.test(t));
      Rr.aivoice = [aiq >= 3 || (aiq >= 2 && aiq / texts.length > .06) ? 'fail' : aiq >= 2 ? 'warn' : 'ok', `${aiq} of ${texts.length} top comments say it is AI-made` + (aiq && first ? ` ("${AI_COMMENT.exec(first)[0]}")` : '')];
    }
    const desc = c.desc || '';
    const noAi = /\b(no|not|never|don'?t|without|zero)\b[^.]{0,30}\bai\b/i;
    if (/(?<!no )(?<!not )(?<!never )(?<!t feature )(?<!t use )\b(ai[- ](generated|narrat\w*|voice)|made with ai|created (with|using) ai)\b/i.test(desc) && !noAi.test(desc)) Rr.aidesc = ['fail', 'its description says the videos are AI-made'];
    if (!Rr.aidesc && !noAi.test(desc) && /\b((using|with|powered by|through|via|help of) (ai|artificial intelligence|generative ai)|(ai|artificial intelligence) (becomes|decod\w*|deciphers?|reconstruct\w*|recreat\w*|imagin\w*|animat\w*|art|visuals?|images?|narrat\w*|voice\w*)|ai[- ](animated|animation|art|visuals?|images?|story|stories|movie|film))\b/i.test(desc))
      Rr.aidesc = ['warn', 'its description says AI makes or drives the videos'];
    const kr = kidsRule(name, titles);
    if (kr) Rr.kids = kr;
    const mr = moviesRule(titles, desc);
    if (mr) Rr.movies = mr;
    if (AI_NAME.test(name)) {
      const about = titles.length ? titles.filter(t => AI_TOPIC.test(t)).length / Math.max(1, titles.length) : 0;
      if (about < .3) Rr.ainame = ['fail', `"AI" is in its name ("${name}") but its videos are not about AI`];
    }
    const al = (c.ailabel || []).filter(x => x != null);
    if (al.length) { const n = al.filter(x => x === 'Made with AI').length; Rr.ailabel = [n >= 2 || (n && al.length === 1) ? 'fail' : n ? 'warn' : 'ok', `YouTube labels ${n} of ${al.length} sampled uploads "Made with AI"`]; }
    const da = (c.dearrow || []).filter(x => x != null);
    if (da.length) {
      const fixed = da.filter(x => x.titles.some(t => !t.original && ((t.votes || 0) >= 1 || t.locked))).length;
      Rr.dearrow = [fixed / da.length > .6 ? 'warn' : 'ok', `DeArrow users rewrote ${fixed} of ${da.length} recent titles`];
    }
    // transcript depth, cross-video intro cloning, title-vs-transcript match & spoken outrage
    const trList = Array.isArray(c.transcripts) ? c.transcripts.filter(x => x && x.text && x.text.trim().length >= 160) : (c.transcript ? [{ id: (vids[0] || {}).id, t: (vids[0] || {}).t || '', text: c.transcript }] : []);
    if (trList.length) {
      const AI_PHRASE = /\b(in this video we will|before we dive in|let'?s delve into|delve into|in today'?s fast[- ]paced|in the realm of|crucial to note|navigating the|ever[- ]evolving|game[- ]changer|symphony of|tapestry of|testament to|buckle up|without further ado|you won'?t believe what|stay tuned till the end|picture this|imagine a world|as an ai)\b/gi;
      const trText = trList.map(x => x.text).join(' ');
      // the word measures below read English words: a transcript mostly in another script (Devanagari, Tamil…) or
      // without English function words is in another language, and they would misfire on it
      const letters = trText.match(/\p{L}/gu) || [], latin = letters.filter(ch => /[a-z]/i.test(ch)).length;
      const en = letters.length >= 200 && latin / letters.length >= .8 && ((trText.toLowerCase().match(/\b(the|and|is|of|to|that|it|you)\b/g) || []).length / Math.max(1, (trText.match(/\S+/g) || []).length)) >= .06;
      const aiHits = (trText.match(AI_PHRASE) || []).length;
      const tw = trText.toLowerCase().match(/[a-z]{3,}/g) || [];
      const sampleW = tw.slice(0, 500);
      const ttr = sampleW.length >= 120 ? new Set(sampleW).size / sampleW.length : 1;
      // cross-video opening script clone check (first 45 words of 2 sampled videos)
      let cloneRatio = 0;
      if (trList.length >= 2) {
        const w1 = new Set((trList[0].text.toLowerCase().match(/[a-z]{3,}/g) || []).slice(0, 45));
        const w2 = (trList[1].text.toLowerCase().match(/[a-z]{3,}/g) || []).slice(0, 45);
        if (w1.size >= 15 && w2.length >= 15) cloneRatio = w2.filter(w => w1.has(w)).length / w2.length;
      }
      // title-vs-transcript clickbait gap on first sampled video
      let titleMatch = 1;
      const t0Words = (trList[0].t || '').toLowerCase().match(/[a-z]{4,}/g) || [];
      if (t0Words.length >= 3) {
        const tr0Set = new Set(trList[0].text.toLowerCase().match(/[a-z]{4,}/g) || []);
        titleMatch = t0Words.filter(w => tr0Set.has(w)).length / t0Words.length;
      }
      // spoken outrage/propaganda density inside transcript itself
      const spokenSlurs = (trText.match(SLUR) || []).length;
      const spokenRage = (trText.match(RAGE_STRONG) || []).length;

      if (cloneRatio >= .52) Rr.script = ['fail', `sampled videos open with ${(cloneRatio * 100).toFixed(0)}% identical scripted wording`];
      else if (en && (aiHits >= 4 || (aiHits >= 2 && ttr < .36))) Rr.script = ['fail', `transcript repeats AI-style filler (${aiHits} stock phrases, ${(ttr * 100).toFixed(0)}% unique words)`];
      else if (spokenSlurs >= 2 || (spokenRage >= 5 && POL.test(trText))) Rr.script = ['fail', `transcript relies on heavy partisan outrage/slurs (${spokenRage} attack phrases)`];
      else if (!en) Rr.script = ['info', 'transcript is not in English, so its wording was not measured'];
      else if (titleMatch <= .12 && t0Words.length >= 4) Rr.script = ['warn', `spoken transcript barely matches the video title (${(titleMatch * 100).toFixed(0)}% overlap)`];
      else if (aiHits >= 2 || ttr < .34) Rr.script = ['warn', `transcript is repetitive or formulaic (${(ttr * 100).toFixed(0)}% unique words)`];
      else Rr.script = ['ok', `transcript shows varied, on-topic language (${(ttr * 100).toFixed(0)}% unique words)`];
    }
    // comment substance, generic bot spam & viewer callouts (clickbait / fake / propaganda)
    if (texts.length >= 8) {
      const CALLOUT = /\b(clickbait|misleading|fake news|propaganda|scripted|bot comments?|waste of time|lying|bullshit)\b/i;
      const BOT_SPAM = /^(\W+|nice|first|great video|awesome|love it|good|super|wow|amazing|legend|op|bro+)[!.\s]*$/i;
      const calls = texts.filter(x => CALLOUT.test(x)).length;
      const bots = texts.filter(x => BOT_SPAM.test(x.trim())).length;
      const deepCm = texts.filter(x => /\b\d{1,2}:\d{2}\b/.test(x) || x.length >= 90).length;
      if (calls >= 3 && calls / texts.length >= .12) Rr.cmqual = ['warn', `${calls} of ${texts.length} top comments call out clickbait or misleading claims`];
      else if (bots / texts.length >= .45 && deepCm <= 1) Rr.cmqual = ['warn', `${pct(bots / texts.length)} of top comments are generic 1-2 word/emoji spam`];
      else if (deepCm >= 4) Rr.cmqual = ['ok', `${deepCm} of ${texts.length} top comments discuss timestamps or details`];
    }
    // creator profile check
    if ((c.desc || '').trim().length < 20 && c.perWeek > 7) Rr.profile = ['warn', 'empty channel bio with frequent uploads'];
    const st0 = {}, tx = {};
    for (const k in Rr) { st0[k] = Rr[k][0]; tx[k] = Rr[k][1]; }
    const st = restyle(st0, c.g, tx);
    for (const k in Rr) Rr[k] = [st[k], Rr[k][1]];
    const warns = Object.keys(Rr).filter(k => Rr[k][0] === 'warn');
    const verdict = decideRules(Rr, c.g).verdict;
    let s = 0;
    if (c.like_ratio && gmed) s += Math.min(3, c.like_ratio / gmed);
    s += Math.min(2, (c.praise || 0) / 5);
    s -= warns.length * .5;
    return [verdict, Rr, Math.round(s * 100) / 100];
  }

  // ---------- what a check reads (build.py fetchers, phone versions) ----------
  // the channel's feed, the same kept answer Following and the Feed read (it was asked twice)
  const rssFull = cid => rssAll(cid, 0, true);
  const ryd = vid => cached(['ryd', vid], 86400, async () => {
    const r = await http('GET', 'https://returnyoutubedislikeapi.com/votes?videoId=' + vid);
    if (r.status !== 200) return null;
    const d = JSON.parse(r.text);
    return { likes: d.likes, dislikes: d.dislikes, viewCount: d.viewCount };
  }).catch(() => null);
  // asked by the first 4 characters of the video id's SHA-256, which many videos share, so DeArrow doesn't learn
  // which video this phone checked
  const hpre = async vid => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(vid)))].slice(0, 2).map(b => b.toString(16).padStart(2, '0')).join('');
  const dearrow = vid => cached(['da', vid], 86400, async () => {
    const r = await http('GET', 'https://sponsor.ajay.app/api/branding/' + await hpre(vid));
    if (r.status === 404) return { titles: [] };
    if (r.status !== 200) return null;
    const o = (JSON.parse(r.text) || {})[vid] || {};
    return { titles: (o.titles || []).map(t => ({ title: t.title, votes: t.votes, locked: t.locked, original: t.original })) };
  }).catch(() => null);
  // YouTube's own "How this was made" label: 'Made with AI', 'Auto-dubbed', or '' for none
  const ailabel = (vid, lv) => kept(['ail', vid], 30 * 86400, async () => {
    await take(lv === undefined ? 3 : lv);
    const d = JSON.stringify(await nextOf(vid));
    const cid = (/"videoOwnerRenderer".{0,1500}?"browseId":"(UC[\w-]{22})"/.exec(d) || [])[1];
    let l = '';
    if (d.includes('howThisWasMadeSectionViewModel')) { const hs = [...d.matchAll(/"bodyHeader":\{"content":"([^"]+)"/g)].map(m => m[1]); l = hs.includes('Made with AI') ? 'Made with AI' : (hs[0] || ''); }
    if (cid) noteAi(cid, vid, l);
    return l;
  }).catch(() => null);
  // YouTube's "Made with AI" labels seen on a channel's uploads anywhere in the app (its check, the Feed, genre pages,
  // Up next): they count as the channel's sampled labels, so two labelled uploads reject it even when its own check
  // sampled none (AI history farms passed the quick check that way: Eternal Rome, Drawn State, History Unwalled)
  let AIS = null;
  const aiSeen = () => { if (!AIS) { try { AIS = JSON.parse(localStorage.getItem('gtn:aich') || '{}') || {}; } catch (e) { AIS = {}; } } return AIS; };
  function noteAi(cid, vid, label) {
    const m = aiSeen(), o = m[cid] = m[cid] || {}, x = label === 'Made with AI' ? 1 : 0;
    if (o[vid] === x) return; o[vid] = x;
    try { localStorage.setItem('gtn:aich', JSON.stringify(AIS)); } catch (e) { }
  }
  // a check's own sample ("labels n of m") and what was seen since: the larger of each
  function aiRule(cid, rule) {
    const o = aiSeen()[cid]; if (!o) return rule;
    const ks = Object.keys(o); if (!ks.length) return rule;
    const t = rule ? (Array.isArray(rule) ? rule[1] : rule.text) || '' : '', m = /labels (\d+) of (\d+)/.exec(t);
    const n = Math.max(m ? +m[1] : 0, ks.filter(k => o[k]).length), of = Math.max(m ? +m[2] : 0, ks.length, n);
    return { status: n >= 2 || (n && of === 1) ? 'fail' : n ? 'warn' : 'ok', text: `YouTube labels ${n} of ${of} sampled uploads "Made with AI"` };
  }
  async function topComments(vid) {
    try {
      const a = await comments(vid);
      let list = a.list || [];
      if (a.next && list.length < 40) { try { list = list.concat((await comments(vid, a.next)).list || []); } catch (e) { } }
      return { comments: list.slice(0, 40).map(x => ({ text: (x.x || '').slice(0, 400), likes: x.likes, author: x.u, top: x.creator })) };
    } catch (e) { return null; }
  }
  // a channel id from what someone typed: UC id, @handle, a channel or video link, or a name
  async function resolve(c) {
    c = c.trim();
    if (/^UC[\w-]{22}$/.test(c)) return c;
    const vm = /(?:v=|youtu\.be\/|shorts\/|live\/)([\w-]{11})/.exec(c);
    if (vm) return (await play(vm[1])).channel_id;
    const cm = /channel\/(UC[\w-]{22})/.exec(c);
    if (cm) return cm[1];
    let url = c.startsWith('@') ? 'https://www.youtube.com/' + c : /youtube\.com\//.test(c) ? (c.startsWith('http') ? c : 'https://' + c) : 'https://www.youtube.com/@' + c.replace(/\s+/g, '');
    try {
      const d = await it('navigation/resolve_url', { url });
      const id = g(d, 'endpoint', 'browseEndpoint', 'browseId');
      if (id && id.startsWith('UC')) return id;
    } catch (e) { }
    if (!/youtube\.com\//.test(c)) { const r = await channelResults(c.replace(/^@/, '')); if (r.length) return r[0].id; }
    throw new Error('channel not found');
  }

  // ---------- checks made on this phone, kept for a month (a week meant asking YouTube the same again and again) ----------
  let PC = null;
  const phoneChecks = () => { if (!PC) { try { PC = JSON.parse(localStorage.getItem('gtn:checks') || '{}'); } catch (e) { PC = {}; } const now = Date.now(); for (const k in PC) { const c = PC[k]; if (now - c.at > 30 * 864e5) delete PC[k]; else if (now - c.at > 7 * 864e5 && c.out && (c.out.videos || []).length > 12) c.out.videos = c.out.videos.slice(0, 12); } } return PC; };
  // Home, Feed, Search and Following are pages of their own: a check made in one counts in the others, and isn't written over
  addEventListener('storage', e => { if (e.key === 'gtn:checks') PC = null; });
  const savePC = () => { try { localStorage.setItem('gtn:checks', JSON.stringify(PC)); } catch (e) { const ks = Object.keys(PC).sort((a, b) => PC[a].at - PC[b].at); for (const k of ks.slice(0, ks.length >> 1)) delete PC[k]; try { localStorage.setItem('gtn:checks', JSON.stringify(PC)); } catch (e2) { } } };
  function verdictOf(cid) {
    if (DENYR[cid] !== undefined) return { verdict: 'rejected', g: (V[cid] || {}).g, s: (V[cid] || {}).s, g_sure: false, why: 'On genretube’s hate and fake-news list' + (DENYR[cid] ? ': ' + DENYR[cid] : ''), denied: true };
    if (V[cid]) {
      // a catalog channel: two uploads seen labelled "Made with AI" since the catalog was built still reject it
      const a = aiSeen()[cid] && aiRule(cid, null), m = a && /labels (\d+) of (\d+)/.exec(a.text);
      return m && +m[1] >= 2 && +m[1] * 2 >= +m[2] ? Object.assign({}, V[cid], { verdict: 'rejected', why: a.text, doubt: false }) : V[cid];   // the points' hard fact
    }
    const c = phoneChecks()[cid];
    if (!c || !c.rules || !c.rules.evidence) return null;
    // re-weighed with today's points every time (checks stored by older versions too): rejected, passed, or passed
    // with doubt, which the Feed and Up next don't suggest to people who don't follow the channel
    const rules = Object.assign({}, c.rules);
    const ar = aiRule(cid, rules.ailabel); if (ar) rules.ailabel = ar;
    if (!rules.trained) { const tj = trained(c.out); if (tj) rules.trained = { status: tj[0] ? 'warn' : 'ok', text: tj[2] }; }
    const sc = decideRules(rules, c.g);
    let verdict = sc.verdict, why = sc.verdict === 'rejected' || sc.doubt ? sc.why : '';
    if (verdict === 'passed' && c.verdict === 'thin') { verdict = 'thin'; why = (rules.evidence || {}).text || ''; }
    return { verdict, score: c.score, g: c.g, s: c.s, g_sure: c.sure !== false, why, doubt: verdict === 'passed' && sc.doubt };
  }
  const inflight = {};
  // light: the channel's page only (one request), for a whole list of subscriptions at once
  async function check(raw, fresh, quick, light) {
    await ready();
    const cid = await resolve(raw);
    const old = phoneChecks()[cid];
    // a quick result stands until someone opens the channel: then the full check runs
    if (!fresh && old && old.out && old.out.rules && old.out.rules.evidence && (quick ? Date.now() - old.at < 30 * 864e5 : !old.out.quick && Date.now() - old.at < 6 * 3600e3)) return old.out;
    if (inflight[cid] && (quick || !inflight[cid].quick)) return inflight[cid];
    const pr = inflight[cid] = (async () => {
      const ch = await channel(cid);
      const videos = (ch.videos || []).map(v => ({ id: v.id, t: v.t, dur: v.dur, views: v.views, ago: v.ago }));
      const c2 = { id: cid, name: ch.name, handle: ch.handle, desc: (ch.desc || '').slice(0, 600), videos };
      const longVids = videos.filter(v => (v.dur || 0) >= LONG).slice(0, 3);
      const longv = longVids.map(v => v.id);
      // YouTube's AI label on three uploads, long ones first, then the newest others (Shorts): a channel of mostly Shorts
      // was never sampled. A quick check asks for two (AI-made farms passed it with none asked)
      const alv = longv.concat(videos.filter(v => !longv.includes(v.id)).map(v => v.id)).slice(0, light ? 0 : quick ? 2 : 3);
      const getTr = v => v ? play(v.id).then(p => {
        const cap = (p.captions || []).find(x => /^en/i.test(x.lang)) || (p.captions || [])[0];
        return cap ? cuesC(v.id, cap.key).then(cs => ({ id: v.id, t: v.t || '', text: (cs || []).slice(0, 90).map(x => x[2]).join(' ') })) : null;
      }).catch(() => null) : Promise.resolve(null);
      // quick: the channel page, its feed and two AI labels (4 requests); full: also dislikes, DeArrow, AI labels, comments, transcripts
      const none = () => Promise.resolve([]);
      const [rss, rydL, daL, alL, cms, tr1, tr2] = await Promise.all([
        light ? [] : rssFull(cid).catch(() => []), quick ? none() : Promise.all(longv.map(ryd)), quick ? none() : Promise.all(longv.map(dearrow)), Promise.all(alv.map(v => ailabel(v, 0).catch(() => null))),
        quick ? none() : Promise.all(longv.slice(0, 2).map(topComments)), quick ? null : getTr(longVids[0]), quick ? null : getTr(longVids[1])]);
      Object.assign(c2, { rss, ryd: rydL, dearrow: daL, ailabel: alL, transcripts: [tr1, tr2].filter(Boolean) });
      const okc = cms.filter(Boolean);
      c2.comments = okc.length ? { comments: [].concat(...okc.map(x => x.comments)) } : null;
      const [gg, s, placed0] = placeChannel(c2, null);
      const ps = placementSure(videos.map(v => v.t), c2.desc, gg);
      const sure = placed0.startsWith('placed by words') && ps.sure;
      const placed = sure ? placed0 : 'genre unclear';
      c2.g = gg;
      let [verdict, rules, score] = judge(c2, R.gmed[gg]);
      { const ar = aiRule(cid, rules.ailabel); if (ar) rules.ailabel = [ar.status, ar.text]; }
      // what there is to go on, and where it belongs
      const longN = videos.filter(v => (v.dur || 0) >= LONG).length, subs = ch.subs;
      const nf = n => n >= 1e6 ? (n / 1e6).toFixed(1).replace(/\.0$/, '') + 'M' : n >= 1e3 ? (n / 1e3).toFixed(1).replace(/\.0$/, '') + 'K' : String(n);
      rules.evidence = ['info', `${subs != null ? nf(subs) + ' subscribers · ' : ''}${videos.length} recent uploads read, ${longN} of them ${LONG / 60}+ min`];
      const subName = (R.genres[gg] && R.genres[gg].subs[s] && R.genres[gg].subs[s][0]) || s;
      rules.genre = sure ? ['ok', `${R.genres[gg].name} › ${subName}: ${ps.hit} of ${ps.n} titles point there (${ps.words.map(w => '"' + w + '"').join(', ')})`]
        : ['info', ps.hit ? `not clear: only ${ps.hit} of ${ps.n} titles point to ${R.genres[gg].name} (${ps.words.map(w => '"' + w + '"').join(', ')})` : `not clear: no title points to any genre`];
      // How long a creator's videos are is a format, not slop: a channel of mostly short videos or Shorts is judged like
      // any other (its long videos go to the Feed, its Shorts to the Shorts row). Only too few uploads of any length,
      // or a handful from a tiny channel, is too little to judge.
      const nAll = Math.max(videos.length, rss.length);
      if (verdict === 'passed' && (nAll < 5 || (nAll < 10 && subs != null && subs < 1000)))
        { verdict = 'thin'; rules.evidence = ['warn', `too little to judge yet: ${nAll} uploads${subs != null ? ', ' + nf(subs) + ' subscribers' : ''}`]; }
      const rmap = {}; for (const e of rss) rmap[e.id] = e;
      if (quick) rules.evidence[1] += ' · quick check: dislikes, comments and transcripts are read when you open the channel';
      const out = { id: cid, name: ch.name, handle: ch.handle, av: ch.av || '', subs: ch.subs || 0, desc: ch.desc, g: gg, s, g_sure: sure, placed_by: placed, verdict, score, quick: !!quick, in_catalog: !!(V[cid] && V[cid].cat),
        rules: Object.fromEntries(Object.entries(rules).map(([k, v]) => [k, { status: v[0], text: v[1] }])),
        videos: videos.filter(v => (v.dur || 0) >= KEEP).map(v => ({ id: v.id, t: v.t, dur: v.dur, views: (rmap[v.id] || {}).views || v.views, likes: (rmap[v.id] || {}).likes ?? null,
          pub: ((rmap[v.id] || {}).pub || '').slice(0, 10) || null, s: placeVideo(v.t, gg, s) })) };
      // ordinary politics is not slop and is not hidden: only hate (slurs, dehumanising outrage) and the deny list are kept out
      const tj = trained(out);
      if (tj) out.rules.trained = { status: tj[0] ? 'warn' : 'ok', text: tj[2] };
      const sc = decideRules(out.rules, gg);   // the trained check joins the points
      if (verdict !== 'thin' || sc.verdict === 'rejected') verdict = out.verdict = sc.verdict;
      out.doubt = verdict === 'passed' && sc.doubt;
      phoneChecks()[cid] = { at: Date.now(), out, verdict, score, g: gg, s, sure, rules: out.rules };
      savePC();
      return out;
    })().finally(() => { if (inflight[cid] === pr) delete inflight[cid]; });
    pr.quick = !!quick;
    return pr;
  }

  // ---------- the background check queue (server autocheck) ----------
  // background work waits while the page is fetching something the person is waiting for
  const waitIdle = async () => { let n = 0; while (D.idle && !D.idle() && n++ < 200) await new Promise(r => setTimeout(r, 300)); };
  const AQ = [], AQS = {}, AQL = new Set(), AQF = new Set();
  let aqRunning = false;
  // two quick checks at a time (4 requests each), each waiting for its turn in the app's allowance (GTNet, gt-native.js), and
  // pausing whenever the page is fetching what you wait for
  async function aqWorker() {
    if (aqRunning) return;
    aqRunning = true;
    await Promise.all([0, 1].map(async k => {
      await new Promise(r => setTimeout(r, k * 400));
      while (AQ.length) {
        await waitIdle();
        const c0 = AQ[0];   // search results on the screen may use the allowance to the end, the Feed's and Up next's checks not
        try { await (AQL.has(c0) ? take(1, 1, 1200) : take(AQF.has(c0) ? 1 : 2, 4, 450)); } catch (e) { break; }   // YouTube said no: the rest waits for the next page
        const cid = AQ.shift(); if (!cid) break;
        if (verdictOf(cid)) { delete AQS[cid]; continue; }   // another page checked it meanwhile
        try { await check(cid, false, true, AQL.has(cid)); delete AQS[cid]; } catch (e) {
          // YouTube sometimes refuses a request when several run at once: try again twice before giving up
          const n = (AQS[cid] && AQS[cid][2]) || 0;
          if (n < 2) { AQS[cid] = ['pending', Date.now(), n + 1]; setTimeout(() => { if (AQS[cid] && AQS[cid][0] === 'pending') { AQ.push(cid); aqWorker(); } }, n ? 30000 : 8000); }
          else AQS[cid] = ['error', Date.now()];
        }
        await new Promise(r => setTimeout(r, 600));   // well under YouTube's rate limits
      }
    }));
    aqRunning = false;
  }
  async function autocheck(ids, first, light) {
    await ready();
    if (light) ids.forEach(c => AQL.add(c));
    if (first) { AQF.clear(); ids.forEach(c => AQF.add(c)); }
    // what the person is looking at right now (search results) goes to the front, ahead of the Feed's background checks
    if (first) for (const cid of ids.slice().reverse()) { const i = AQ.indexOf(cid); if (i > 0) { AQ.splice(i, 1); AQ.unshift(cid); } }
    const out = {};
    for (const cid of ids) {
      const v = verdictOf(cid);
      if (v) { out[cid] = v; continue; }
      let st = AQS[cid];
      if (st && st[0] === 'error' && (first || Date.now() - st[1] > 1800e3)) st = null;   // a search asking again retries at once
      if (!st && AQ.length < 400) { if (first) AQ.unshift(cid); else AQ.push(cid); AQS[cid] = st = ['pending', Date.now()]; }
      out[cid] = (AQS[cid] || ['pending'])[0];
    }
    if (AQ.length) aqWorker();
    return out;
  }

  // ---------- the second genre judge (genre_model.py) ----------
  const WORD = /\p{L}[\p{L}\p{M}\p{N}_']+/gu;
  function tokens(m, text) {
    const ws = ((text || '').toLowerCase().match(WORD) || []).filter(w => w.length > 2 && !m.stopS.has(w));
    return ws.concat(ws.slice(1).map((b, i) => ws[i] + ' ' + b));
  }
  function mplace(m, titles, desc, minSim = .08, minShare = .6, near) {
    const counts = {};
    for (const t of tokens(m, [desc || ''].concat(titles.map(t => t || '')).join(' '))) counts[t] = (counts[t] || 0) + 1;
    const v = {}; let norm = 0;
    const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);   // a title word like "constructor" must not hit Object's own methods
    for (const t in counts) if (own(m.idf, t) && m.idf[t]) { v[t] = (1 + Math.log(counts[t])) * m.idf[t]; norm += v[t] * v[t]; }
    norm = Math.sqrt(norm) || 1;
    const sim = {};
    for (const t in v) for (const [i, w2] of (own(m.post, t) && m.post[t]) || []) sim[i] = (sim[i] || 0) + v[t] / norm * w2;
    const nb = Object.entries(sim).sort((a, b) => b[1] - a[1]).slice(0, 7);
    if (!nb.length || nb[0][1] < minSim) return [null, null];
    const gw = {}, sw = {};
    for (const [i, s] of nb) { const c = m.ch[i]; gw[c.g] = (gw[c.g] || 0) + s; sw[c.g + '/' + c.s] = (sw[c.g + '/' + c.s] || 0) + s; }
    const gg = argmax(gw), all = Object.values(gw).reduce((a, b) => a + b, 0), share = gw[gg] / all;
    if (near) { near.best = nb[0][1]; near.sh = {}; for (const k in gw) near.sh[k] = gw[k] / all; }   // for shFits
    if (share < minShare) return [null, null];
    const inG = {}; for (const k in sw) if (k.split('/')[0] === gg) inG[k] = sw[k];
    return [gg, argmax(inG).split('/')[1]];
  }
  const HG = {};
  // Where a channel found on the phone goes. Two independent judges must agree (as grow.py does on the PC): the
  // title-similarity model, and the genre's own keywords in the channel's titles. One judge alone filed Roman history
  // under Philosophy. Documentaries and Ideas, the catch-all genres, need a clearer majority.
  const kwHit = (t, gg) => { const w = (String(t || '').toLowerCase().match(/[\w+%']+/g) || []).filter(x => !WEAK.has(x)).join(' '); return Object.keys(scoreText(w, gg)).length > 0; };
  async function homeGenre(o) {
    if (o.id in HG) return HG[o.id];
    if (COACH.channel(o.name, (o.videos || []).map(v => v.t))) return (HG[o.id] = null);   // exam coaching joins no genre
    let res = null;
    if ((o.placed_by || '').startsWith('placed by words')) {
      const m = await model(), titles = (o.videos || []).map(v => v.t);
      const [g1] = mplace(m, titles, o.desc, .1, .65);
      const hits = g1 ? titles.filter(t => kwHit(t, g1)).length : 0;
      if (g1 && g1 === o.g && g1 !== 'essays' && titles.length >= 3 && hits / titles.length >= .3) {
        const strict = g1 === 'docs' || g1 === 'ideas';
        const [g2, s2] = mplace(m, titles, o.desc, strict ? .15 : .12, strict ? .8 : .72);
        if (g2 === g1) res = [g1, s2];
      }
      // a genre the catalog has (almost) no creators in yet: the model can't vote for it, so its own words must carry it alone,
      // with a clearer majority of titles
      if (!res && o.g && R.genres[o.g] && titles.length >= 5) {
        if (!m.gn) { m.gn = {}; for (const c of m.ch) m.gn[c.g] = (m.gn[c.g] || 0) + 1; }
        const hits2 = titles.filter(t => kwHit(t, o.g)).length;
        if ((m.gn[o.g] || 0) < 15 && hits2 / titles.length >= .45 && (!g1 || g1 === o.g || (m.gn[o.g] || 0) < 3)) res = [o.g, o.s || Object.keys(R.genres[o.g].subs)[0]];
      }
    }
    return (HG[o.id] = res);
  }
  // ---------- channels people added (app/gt-share.js): cloud/share counts them, GitHub gives out one list for everybody ----------
  // {v:1, g: {history: [[UC…, people, sub-genre]]}, my: [{keys: ['psych rock'], g: 'music', l: [[UC…, people]]}]}, asked for once a
  // day at most. Nothing in it is trusted: a channel shows only after this phone's own slop check, and in our genres only
  // when its videos fit. A dozen checks a day at most, in the app's allowance.
  const SHLIST = 'https://raw.githubusercontent.com/Genretube/genretube/main/gt-shared.json', SHCOUNT = 'https://share.genretube.workers.dev/', SHNEW = 3 * 864e5, SHDAY = 12;
  const ls = { get(k, d) { try { const v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* full */ } } };
  const SHNONE = { g: {}, my: [] }; let SL = null, SLp = null, SLn = null;
  const shRead = o => {
    if (!o || o.v !== 1 || typeof o.g !== 'object') return null;
    const l = (a, n) => (Array.isArray(a) ? a : []).filter(x => Array.isArray(x) && UCID.test(x[0]) && +x[1] > 0 && DENYR[x[0]] === undefined).slice(0, n).map(x => ({ id: x[0], k: Math.round(+x[1]), s: String(x[2] || '') })), g = {};
    for (const k in o.g) if (R.genres[k]) { const x = l(o.g[k], 200).map(y => (R.genres[k].subs[y.s] ? y : Object.assign(y, { s: '' }))); if (x.length) g[k] = x; }
    return { g, my: (Array.isArray(o.my) ? o.my : []).slice(0, 1500).map(x => ({ keys: (Array.isArray(x && x.keys) ? x.keys : []).map(String).slice(0, 40), g: R.genres[x && x.g] ? x.g : '', l: l(x && x.l, 60) })).filter(x => x.l.length) };
  };
  // the copy on this phone at once, the new one when it comes: no page waits for it, only the very first one asked for
  async function sharedList(first) {
    await ready();
    if (!SL) SL = await (SLp || (SLp = (async () => { try { const hit = await (await caches.open('gt-data')).match('/shared-list'); if (hit) return shRead(await hit.json()) || SHNONE; } catch (e) { /* none yet */ } return SHNONE; })()));
    if (!SLn && Date.now() >= ls.get('gt.share.next', 0)) {
      ls.set('gt.share.next', Date.now() + 6 * 3600e3);   // no answer: later today
      SLn = (async () => { try { const r = await http('GET', SHLIST + '?t=' + Math.floor(Date.now() / 36e5)), o = r.status === 200 ? shRead(JSON.parse(r.text)) : null;
        if (o) { SL = o; ls.set('gt.share.next', Date.now() + 864e5); await (await caches.open('gt-data')).put('/shared-list', new Response(r.text, { headers: { 'Content-Type': 'application/json' } })); } } catch (e) { /* offline, or not there yet */ } })().finally(() => { SLn = null; });
    }
    if (first && SL === SHNONE && SLn) await SLn;
    return SL;
  }
  // do its videos fit? Agreeing on it isn't enough: both judges have a say. Measured on the 1,191 creators of the app with
  // enough titles: 62% get into their own genre, and 0.56% of the wrong ones let them in (mostly neighbours, cars and
  // engineering). Words alone let in three times as many: "recipe" is food history too, so a cooking channel fitted History
  async function shFits(o, g) {
    const t = (o.videos || []).map(v => v.t), x = {};
    if (!t.length || COACH.channel(o.name, t)) return false;
    const [top] = mplace(await model(), t, o.desc, .08, 0, x); if (!top) return false;
    const kw = t.filter(y => kwHit(y, g)).length / t.length, sh = x.sh[g] || 0;
    return (top === g && ((x.best >= .1 && sh >= .6) || kw >= .15)) || (o.g === g && (o.g_sure || kw >= .25) && x.best >= .1 && sh >= .2);
  }
  const SHQ = []; let shOnq = false; const shBad = {};
  async function shRun() {
    if (shOnq) return; shOnq = true;
    try { while (SHQ.length) {
      await waitIdle(); try { await take(3, 4, 900); } catch (e) { break; }   // YouTube said no: the next visit
      const c = SHQ[0]; try { await check(c, false, true); } catch (e) { shBad[c] = Date.now(); } SHQ.shift();
      await new Promise(r => setTimeout(r, 600));
    } } finally { shOnq = false; SHQ.length = 0; }
  }
  // what this phone thinks of them: {UC…: {st: 'ok', n, h, av, su} | {st: 'no'} | {st: 'wait'} | {st: 'later'}}. g '': somebody's own
  // genre, where only slop counts
  async function sharedCh(ids, g) {
    await ready(); const out = {}, day = new Date().toISOString().slice(0, 10); let d = ls.get('gt.share.day', {}); if (d.d !== day) d = { d: day, n: 0 };
    for (const id of ids) {
      const v = verdictOf(id), p = phoneChecks()[id], o = p && p.out;
      if (v && (v.verdict !== 'passed' || v.doubt)) { out[id] = { st: 'no' }; continue; }
      if (V[id] && V[id].cat && (!g || V[id].g === g)) { out[id] = { st: 'ok' }; continue; }   // the app has it already
      if (o && v) { out[id] = !g || await shFits(o, g) ? { st: 'ok', n: o.name, h: o.handle || '', av: o.av || '', su: o.subs || 0 } : { st: 'no' }; continue; }
      if (SHQ.includes(id)) { out[id] = { st: 'wait' }; continue; }
      if (d.n >= SHDAY || Date.now() - (shBad[id] || 0) < 1800e3) { out[id] = { st: 'later' }; continue; }
      d.n++; SHQ.push(id); out[id] = { st: 'wait' };
    }
    ls.set('gt.share.day', d); if (SHQ.length) shRun();
    return out;
  }
  async function shared() { shPost(); return sharedList(true); }

  // ---------- sharing what you add ----------
  // The number is made from a secret that never leaves the phone, the channel and the genre: the same person is counted
  // once, and two of their channels can't be told to be from one person. A new install waits three days before it counts.
  const shNum = async t => { let k = ls.get('gt.share.id', ''); if (!/^[0-9a-f]{32}$/.test(k)) { k = [...crypto.getRandomValues(new Uint8Array(16))].map(x => x.toString(16).padStart(2, '0')).join(''); ls.set('gt.share.id', k); }
    return [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(k + '|' + t)))].slice(0, 16).map(x => x.toString(16).padStart(2, '0')).join(''); };
  const shSince = () => { let t = ls.get('gt.share.t0', 0); if (!t) { const h = (ls.get('gt.app.v1', {}).hist || []); t = Math.min(Date.now(), +(h[h.length - 1] || {}).at || Date.now()); ls.set('gt.share.t0', t); } return t; };
  const shBack = { add: 'undo', undo: 'add', not: 'unnot', unnot: 'not' };
  let shPosting = false;
  async function shPost() {
    if (shPosting || Date.now() - shSince() < SHNEW || !ls.get('gt.share.q', []).length) return; shPosting = true;
    try { for (let n = 0; n < 40; n++) {
      const x = ls.get('gt.share.q', [])[0]; if (!x) break;
      const i = await shNum(x.c + '|' + (x.n ? 'my/' + x.g : x.g.split('/')[0])), body = { c: x.c, g: x.g, i }; if (x.n) body.n = x.n;
      const r = await http('POST', SHCOUNT + x.w, { 'Content-Type': 'application/json', 'User-Agent': 'genretube' }, body);
      if (!r.status || r.status === 429 || r.status >= 500) break;   // the next time the app is open
      ls.set('gt.share.q', ls.get('gt.share.q', []).filter(y => y.t !== x.t));
    } } catch (e) { /* later */ } finally { shPosting = false; }
  }
  function share(w, c, g, n) {
    if (!shBack[w] || !UCID.test(c) || (g && !R.genres[g.split('/')[0]])) return { ok: false };
    const q = ls.get('gt.share.q', []), key = x => x.c + '|' + x.g.split('/')[0] + '|' + (x.n || ''), me = { w, c, g, n: String(n || '').slice(0, 40) };
    const at = q.findIndex(x => key(x) === key(me) && x.w === shBack[w]);
    if (at >= 0 && !shPosting) q.splice(at, 1);   // not gone yet: nothing to take back
    else { me.t = Date.now() + '.' + Math.random().toString(36).slice(2, 7); q.push(me); }
    ls.set('gt.share.q', q.slice(-300)); shPost();
    return { ok: true };
  }

  async function discovered() {
    await ready();
    const SHG = {}; try { const o = (await sharedList()).g; for (const g in o) for (const x of o[g]) if (!SHG[x.id]) SHG[x.id] = [g, x.s || Object.keys(R.genres[g].subs)[0]]; } catch (e) { /* none */ }
    const out = [];
    for (const [cid, c] of Object.entries(phoneChecks())) {
      if ((V[cid] && V[cid].cat) || c.verdict !== 'passed' || (verdictOf(cid) || {}).verdict !== 'passed') continue;
      let gs = await homeGenre(c.out);
      if (!gs && SHG[cid] && await shFits(c.out, SHG[cid][0])) gs = SHG[cid];   // people put it there, and it fits
      if (!gs) continue;
      out.push({ id: cid, name: c.out.name, g: gs[0], s: gs[1], score: c.out.score, at: c.at / 1000, videos: (c.out.videos || []).filter(v => (v.dur || 0) >= LONG).slice(0, 30).map(v => Object.assign({}, v, { s: placeVideo(v.t, gs[0], gs[1]) })) });
    }
    return out;
  }

  // exam coaching and school tuition (India's above all): entrance-exam batches, board-exam "one shots", syllabus lectures,
  // and the course-selling coding schools. They are kept out of the genres (23 Dec: they filled Computing and Learning);
  // search still finds them. Catalog channels were picked by hand and are not judged by it. paths.js uses it too (window.GT_COACH).
  const COACH = (() => {
    // channels that are coaching by their name alone: the big coaching brands, exam names, a school class in the name
    const NAME = /wallah|adda ?247|unacademy|vedantu|byju|\bpw\b|next ?toppers|selection ?way|testbook|exphub|eduport|xylem|rojgar|pariksha|simplilearn|edureka|intellipaat|great ?learning|apna ?college|code ?with ?harry|sheryians|geeks ?for ?geeks|gate ?smashers|knowledge ?gate|jenny'?s ?lectures|5 ?minutes ?engineering|easy ?engineering ?classes|ekeeda|last ?moment ?tuitions?|education ?4 ?u|sudhakar ?atchala|neso ?academy|study ?iq|drishti ?ias|vision ?ias|magnet ?brains|let'?s ?tute|doubtnut|toppr|meritnation|embibe|extramarks|careerwill|rankers ?gurukul|exampur|utkarsh ?classes|motion ?education|infinity ?learn|pathshala|gurukul|uplatz|upgrad|\b(ias|upsc|ssc|neet|jee|cbse|ncert|icse|hsc|csir|ugc ?net|rrb|ntpc|ibps|ctet|mpsc|bpsc|uppsc|rpsc|tnpsc|kpsc|appsc|tspsc)\b|\b(bihar|up|mp|rbse|jac|wb|cg|hp|maharashtra|state|cbse|icse) ?board\b|\bclass ?(6|7|8|9|10|11|12)(th)?\b|\b(9|10|11|12)th ?(class|std|science|commerce|board|&|and)/i;
    const NAMEC = /\bGATE\b/;   // the engineering entrance exam, in capitals (not "gate" the word)
    // a name that says teaching, which counts only with coaching titles: "Munil Sir", "Sonu Army Classes", "Pradeep Giri Academy"
    const NAMEW = /\b(sir|ma'?am|classes|academy|institute|tutorials?|lectures?|coaching|tuitions?|study|edu|education|teacher|guru|career|carrier|exams?|toppers?)\b/i;
    // a title that is exam or school coaching by itself
    const STRONG = /\b(upsc|ias|ssc|cgl|chsl|neet|jee|aiims|mht[ -]?cet|cuet|ugc[ -]?net|csir|rrb|ntpc|ibps|sbi[ -]?po|ctet|tgt|pgt|ncert|cbse|icse|hsc|aktu|rgpv|sppu|mdcat|jamb|waec|gcse|igcse|pyqs?|bpsc|uppsc|mpsc|tnpsc|kpsc)\b|\bGATE\b|\bgate ?(20\d\d|cse|ece|exam|preparation)\b|\bclass ?(6|7|8|9|10|11|12)(th)?\b|\b(6|7|8|9|10|11|12)th ?(class|std|board|science|chemistry|physics|maths?|biology|commerce|english|hindi)\b|\b(9|10|11|12)th ?(&|and|\/) ?(9|10|11|12)th\b|\bboard ?exams?\b|\b(bihar|up|mp|rbse|jac|wb|maharashtra|state) ?board\b|previous ?year ?(questions|papers)/i;
    // signs that count two at a time: "ONE SHOT 🔥", "Chapter 8 | Rapid Revision", "Full Course 2027 in Hindi"
    const WEAK = [/\bone[ -]?shot\b/i, /\b(marathon|revision)\b/i, /\b(imp|important) ?(questions|topics|mcqs?)\b/i, /\bmcqs?\b/i, /\bobjective\b/i, /\bvvi\b/i,
      /\b(chapter|ch)[ -]?\d+\b/i, /\b(lec(ture)?|l)[ -]?\d+(\.\d+)?\s*[:|-]/i, /\bcrash ?course\b/i, /\bfull ?course ?(20\d\d|in hindi)\b/i, /\broadmap ?(for )?20\d\d\b|\b20\d\d ?roadmap\b/i,
      /\bsyllabus\b/i, /\b(placements?|job[ -]ready)\b/i, /\bin hindi\b|\bhindi (me|mein)\b/i, /[\u0900-\u097F]/, /\b(free (class|batch|lectures?)|batch)\b/i,
      /\b(semester|sem[ -]?\d|b\.?tech|bca|mca|m\.?com|b\.?com|engineering (maths|mathematics|physics|chemistry))\b/i, /\b(sir|ma'?am)\b/i, /\b(kaise|sikhe|kya hai|samjhe)\b/i, /🔥|💀|⚡/u];
    const weak = t => WEAK.filter(r => r.test(t)).length;
    const title = t => { t = String(t || ''); return STRONG.test(t) || weak(t) >= 2; };
    const name = n => NAME.test(n || '') || NAMEC.test(n || '');
    // a channel: its name, or enough of its uploads (a quarter, and at least two); a teaching name needs only one
    const channel = (n, titles) => { if (name(n)) return true; const l = (titles || []).filter(Boolean); if (!l.length) return false;
      const k = l.filter(title).length; return (k >= 2 && k / l.length >= .25) || (k >= 1 && NAMEW.test(n || '') && k / l.length >= .15); };
    return { title, name, channel, video: (t, ch) => title(t) || name(ch) || (NAMEW.test(ch || '') && weak(String(t || '')) >= 1) };
  })();
  window.GT_COACH = COACH;

  // ---------- live Home: fresh videos for a sub-genre, from all of YouTube (server genre_feed) ----------
  const AGO_S = { second: 1, minute: 60, hour: 3600, day: 86400, week: 604800, month: 2592000, year: 31536000 };
  const agoIso = a => { const m = /(\d+)\s+(second|minute|hour|day|week|month|year)/i.exec(a || ''); return m ? new Date(Date.now() - m[1] * AGO_S[m[2].toLowerCase()] * 1000).toISOString().replace(/\.\d+Z$/, '+00:00') : null; };
  async function genreFeed(gg, s) {
    await ready();
    if (!R.genres[gg] || !R.genres[gg].subs[s]) return { videos: [], error: 'unknown genre' };
    // three searches, kept for three hours, also between app starts (Home asked up to 36 every time it opened)
    const vids = await kept(['gf', gg, s], 3 * 3600, async () => {
      const [name, w] = R.genres[gg].subs[s];
      const words = w.replace(/_/g, ' ').split(/\s+/);
      const qs = [[name, 'month'], [name + ' ' + words.slice(0, 2).join(' '), 'year'], [words.slice(2, 5).join(' ') || name, 'month']];
      const seen = new Set(), out = []; let bad = 0;
      for (const [q, date] of qs) {
        let lst = [];
        try { await take(2, 1, 1200); lst = (await searchPage(q, '', date, '')).videos || []; } catch (e) { bad++; }
        for (const v of lst) {
          if (!v.id || seen.has(v.id) || (v.dur || 0) < LONG || !v.cid) continue;
          seen.add(v.id);
          if (!Object.keys(scoreText(v.t || '')).some(k => k.split('/')[0] === gg)) continue;
          out.push(v);
        }
      }
      if (bad === qs.length) throw new Error('no answer');   // not kept as "nothing found"
      return out;
    });
    const out = [], unknown = [];
    for (const v of vids) {
      const cid = v.cid;
      let state;
      if (!(V[cid] && V[cid].cat) && COACH.video(v.t, v.ch)) continue;   // exam coaching stays out of the genres
      if (V[cid] && V[cid].cat) {
        if (V[cid].verdict !== 'passed' || V[cid].g !== gg) continue;
        state = 'ok';
      } else {
        const c = phoneChecks()[cid];
        if (!c) { unknown.push(cid); state = 'checking'; }
        else {
          if (c.verdict !== 'passed') continue;
          const hg = await homeGenre(c.out);
          if (!hg || hg[0] !== gg) continue;
          state = 'ok';
        }
      }
      if (quickFlag(v.t, v.ch)) continue;
      out.push({ id: v.id, t: v.t, ch: v.ch, cid, dur: v.dur, views: v.views, pub: agoIso(v.ago), g: gg, s: placeVideo(v.t, gg, s), state, av: v.av });
    }
    if (unknown.length) autocheck([...new Set(unknown)].slice(0, 20));
    return { videos: out };
  }

  // ---------- channels like this one (yt.similar + server similar_channels) ----------
  // bg: Home's own row asks, not a person on the channel's page. It takes a turn, and reads fewer videos
  const similarRaw = (cid, bg) => kept(['simr', cid], 7 * 86400, async () => {
    if (bg) await take(3, 8);
    const home = await it('browse', { browseId: cid });
    const featured = walk(home, 'gridChannelRenderer').filter(c => c.channelId && c.channelId !== cid).map(c => ({ id: c.channelId, name: txt(c.title) }));
    const ch = await channel(cid);
    let seeds = [];
    try { if ((ch.sorts || {}).popular) seeds = seeds.concat((await channelMore(cid, ch.sorts.popular)).videos.slice(0, 5).map(v => v.id)); } catch (e) { }
    seeds = [...new Set(seeds.concat((ch.videos || []).slice(0, 4).map(v => v.id)))].slice(0, bg ? 5 : 8);
    const count = {}, hits = {}, names = {};
    await Promise.all(seeds.map(async v => {
      let items = [];
      try { items = walk(await nextOf(v), 'lockupViewModel').map(l => D.lockup(l, null, null)); } catch (e) { }
      for (const x of items) {
        const c = x.cid;
        if (!c || c === cid || !x.id) continue;
        count[c] = (count[c] || 0) + 1;
        (hits[c] = hits[c] || new Set()).add(v);
        names[c] = x.ch || names[c];
      }
    }));
    const cowatch = Object.keys(count).map(c => [c, names[c], count[c], hits[c].size]).sort((a, b) => b[3] - a[3] || b[2] - a[2]);
    return { featured, cowatch: cowatch.slice(0, 60), seeds: seeds.length };
  });
  async function similar(cid, bg) {
    await ready();
    const sim = await similarRaw(cid, bg);
    const me = verdictOf(cid) || {};
    if (!me.g) autocheck([cid]);
    const score = {}, name = {}, why = {};
    for (const f of sim.featured) { score[f.id] = (score[f.id] || 0) + 6; name[f.id] = f.name; why[f.id] = 'featured by the channel'; }
    for (const [c, n, cnt, seeds] of sim.cowatch) {
      if (seeds < 2 && cnt < 2) continue;
      score[c] = (score[c] || 0) + seeds * 2 + cnt * .5; if (!(c in name)) name[c] = n;
      if (!(c in why)) why[c] = `watched next to ${seeds} of its videos`;
    }
    if (me.g) {
      const same = Object.keys(V).filter(k => k !== cid && V[k].cat && V[k].g === me.g && V[k].s === me.s && V[k].verdict === 'passed').sort((a, b) => (V[b].score || 0) - (V[a].score || 0));
      for (const k of same.slice(0, 12)) { score[k] = (score[k] || 0) + 1.5; if (!(k in name)) name[k] = V[k].name; if (!(k in why)) why[k] = 'same sub-genre in genretube'; }
      for (const k of Object.keys(score)) {
        const o = verdictOf(k) || {};
        if (o.g && o.g !== me.g && why[k] !== 'featured by the channel') score[k] *= .35;
        else if (o.g === me.g && why[k] !== 'same sub-genre in genretube') score[k] *= 1.3;
      }
    }
    const ids = Object.keys(score).sort((a, b) => score[b] - score[a]).filter(k => k !== cid).slice(0, bg ? 18 : 36);
    const checks = await autocheck(ids);
    const out = [];
    for (const k of ids) {
      const v = checks[k];
      if (v && typeof v === 'object' && v.verdict === 'rejected') continue;
      out.push({ id: k, name: name[k], why: why[k], score: Math.round(score[k] * 10) / 10, check: v && typeof v === 'object' ? v : null, pending: v === 'pending', in_catalog: !!(V[k] && V[k].cat) });
    }
    const meta = await channelsMeta(out.filter(o => !(V[o.id] && V[o.id].cat)).slice(0, 30).map(o => o.id));
    for (const o of out) { const m = meta[o.id] || {}; Object.assign(o, { av: m.av, subs: m.subs, handle: m.handle, verified: m.verified, name: m.name || o.name }); }
    return { channels: out.slice(0, 30), seeds: sim.seeds };
  }

  // ---------- transcripts kept on the phone, searchable ("said in videos") ----------
  let dbp = null;
  const db = () => dbp || (dbp = new Promise((res, rej) => { const r = indexedDB.open('gtn', 1); r.onupgradeneeded = () => { r.result.createObjectStore('tr'); r.result.createObjectStore('kv'); }; r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); }));
  const idb = async (store, mode, fn) => { const d = await db(); return new Promise((res, rej) => { const t = d.transaction(store, mode); const q = fn(t.objectStore(store)); t.oncomplete = () => res(q && q.result); t.onerror = () => rej(t.error); }); };
  const kv = {
    get: k => idb('kv', 'readonly', s => s.get(k)), put: (k, v) => idb('kv', 'readwrite', s => s.put(v, k)),
    tidy: async ms => { const d = await db(), t0 = Date.now() - ms; return new Promise((res, rej) => { const t = d.transaction('kv', 'readwrite'), q = t.objectStore('kv').openCursor(IDBKeyRange.bound('k:', 'k;'));
      q.onsuccess = () => { const c = q.result; if (!c) return; if (!c.value || !(c.value.at > t0)) c.delete(); c.continue(); }; t.oncomplete = () => res(); t.onerror = () => rej(t.error); }); },
  };
  const trGet = vid => idb('tr', 'readonly', s => s.get(vid)).catch(() => null);
  async function keepTranscript(vid, key, cs) {
    if (!cs || !cs.length) return;
    try {
      const old = await trGet(vid);
      if (old && old.cues.length && (!old.key.startsWith('a-') || key.startsWith('a-'))) return;   // a human-made track beats an automatic one
      await idb('tr', 'readwrite', s => s.put({ key, cues: cs }, vid));
    } catch (e) { }
  }
  async function tsearch(q, ids) {
    const words = ((q || '').toLowerCase().match(/[\w']+/g) || []).filter(w => w.length > 1);
    if (!words.length) return { hits: [], have: 0 };
    const phrase = words.join(' ');
    const hits = []; let have = 0;
    for (const vid of ids) {
      const tr = await trGet(vid);
      if (!tr) continue;
      have++;
      const cs = tr.cues, found = [];
      for (let i = 0; i < cs.length; i++) {
        const win = cs.slice(i, i + 3).map(x => x[2]).join(' ').toLowerCase();
        if (win.includes(phrase) || words.every(w => win.includes(w))) {
          if (found.length && cs[i][0] - found[found.length - 1].t < 20) continue;
          found.push({ t: cs[i][0], text: cs.slice(Math.max(0, i - 1), i + 3).map(x => x[2]).join(' ') });
        }
      }
      if (found.length) hits.push({ id: vid, n: found.length, at: found.slice(0, 6) });
    }
    hits.sort((a, b) => b.n - a.n);
    return { hits: hits.slice(0, 40), have };
  }
  const TQ = [], TQS = new Set();
  let tqRunning = false;
  async function tqWorker() {
    if (tqRunning) return;
    tqRunning = true;
    // twelve a day, one at a time and only when nothing else wants to ask: opening a video keeps its transcript anyway
    // (this ran through your last 150 videos, one every four seconds, on every start)
    const day = new Date().toDateString(), read = () => { try { const o = JSON.parse(localStorage.getItem('gtn:tq') || 'null'); return o && o.d === day ? o.n : 0; } catch (e) { return 0; } };
    while (TQ.length && read() < 12) {
      await new Promise(r => setTimeout(r, 4000));
      await waitIdle();
      try { await take(5, 2); } catch (e) { break; }
      const vid = TQ.shift();
      try { localStorage.setItem('gtn:tq', JSON.stringify({ d: day, n: read() + 1 })); } catch (e) { }
      // one with no captions is noted too, so it isn't asked again
      try { const r = await D.transcript(vid); if (r && !r.key && !(await trGet(vid))) await idb('tr', 'readwrite', s => s.put({ key: '', cues: [] }, vid)); } catch (e) { }
      TQS.delete(vid);
    }
    tqRunning = false;
  }
  async function tprefetch(ids) {
    let added = 0;
    for (const vid of ids) {
      if (TQS.has(vid) || TQ.length >= 300) continue;
      if (await trGet(vid)) continue;
      TQ.push(vid); TQS.add(vid); added++;
    }
    if (TQ.length) tqWorker();
    let have = 0;
    try { have = await idb('tr', 'readonly', s => s.count()); } catch (e) { }
    return { queued: added, waiting: TQ.length, have };
  }

  // ---------- Wikipedia topics a video covers (topics.py) ----------
  const TSTOP = new Set(`a an the of and or to in on at for by with is are be it its this that what why how who does do did mean say about
pick both ultimate strategy your you my our their his her we they them me not no yes just really like gonna going get got
make made thing things people person very much many some any every all one two three first second also then than there here now
when where which while because would could should might will can can't don't it's that's i'm you're we're they're there's let's
okay yeah well right so but if as out up down over again only even still into onto from these those such each other another same
different new old good bad great big small long short little lot lots kind sort way ways time times year years know think want
everything nothing something anything changes change part episode intro introduction conclusion outro ending sponsor example examples`.split(/\s+/));
  const BROAD = new Set(`philosophy mathematics probability science physics economics psychology money computer supercomputer game time decision
prediction choice paradox problem box logic reason theory evidence causality utility strategy dilemma rational history
world war music food water energy video youtube internet`.split(/\s+/));
  const BROAD_PH = new Set(['thought experiment', 'decision problem', 'nuclear weapon', 'nuclear warfare', 'game show', 'united states', 'world war']);
  const PASSING = /\b(country|countries|head of|government|cabinet|official|position|city|capital|river|company|organization)\b/i;
  const MEDIA = /(referred to by the same term|disambiguation)|\b(series|episode|film|band|album|song|single|video game|television|tv|novel|character|record label|youtuber|youtube channel|girl group|boy group|musical group|rapper|singer|k-pop|manga|anime|podcast)\b/i;
  const SUF = ['ically', 'ality', 'ally', 'ities', 'ity', 'ists', 'ism', 'ist', 'ies', 'ied', 'ing', 'ed', 'ly', 'es', 's', 'al'];
  const fold = s => (s || '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '');   // Björn -> Bjorn
  const twords = s => (fold(s).toLowerCase().replace(/’/g, "'").match(/[a-z0-9']+/g) || []).map(w => w.endsWith("'s") ? w.slice(0, -2) : w);
  const stem = w => { for (const s of SUF) if (w.endsWith(s) && w.length - s.length >= 4) return w.slice(0, -s.length); return w; };
  const stems = (s, drop = true) => twords(s).filter(w => !(drop && TSTOP.has(w))).map(stem);
  const tkey = t => t.replace(/\s*\(.*?\)/g, '').trim();
  const STOP_RX = new RegExp('\\b(?:' + [...TSTOP].sort((a, b) => b.length - a.length).map(esc).join('|') + ')\\b', 'i');
  function cleanQ(t) {
    if (/\s[|•·–—-]\s/.test(t)) t = t.split(/\s+[|•·]\s+|\s+[-–—]\s+(?=[^-–—]*$)/)[0];
    t = t.replace(/\s*[([][^)\]]*[)\]]/g, '');
    t = t.trim().replace(/^\s*(\d+[.):]\s*|chapter\s+\d+\s*[:.-]?\s*)/i, '');
    t = t.replace(/^(what|why|how|who|when|where)\s+(is|are|does|do|did|was|were)\s+(it\s+mean\s+to\s+be\s+)?/i, '');
    t = t.replace(/\b(work|works|really|actually|explained|explain)\b/gi, '');
    t = t.trim().replace(/^(a|an|the)\s+/i, '');
    return t.replace(/\s+/g, ' ').replace(/[?!.]+$/, '').trim();
  }
  const ws = q => wikiSearch(q, 'en').catch(() => []);
  // a phrase that Wikipedia redirects to its short name: "extreme ultraviolet lithography" is "EUV lithography". Every word
  // of the article is a word of the phrase or an acronym of a run of them (each word giving its first letter), and every
  // word of the phrase is used: the article is the phrase itself, not something wider
  const acro = (l, w) => { const go = (c, j) => { if (j === w.length) return c === l.length; if (c >= l.length || w[j][0] !== l[c]) return false;
    let p = 1, k = c + 1; if (go(k, j + 1)) return true; while (k < l.length) { const i = w[j].indexOf(l[k], p); if (i < 0) break; p = i + 1; k++; if (go(k, j + 1)) return true; } return false; }; return go(0, 0); };
  function abbr(phrase, title) {
    const pw = twords(phrase).filter(w => !TSTOP.has(w)), tw = tkey(title).match(/[A-Za-z0-9]+/g) || [], used = pw.map(() => false);
    if (pw.length < 2) return false;
    let short = false;
    for (const w of tw) {
      const l = w.toLowerCase(); if (TSTOP.has(l)) continue;
      const k = pw.findIndex((x, j) => !used[j] && stem(x) === stem(l));
      if (k >= 0) { used[k] = true; continue; }
      if (!/^[A-Z]{2,6}$/.test(w)) return false;
      let hit = false;
      for (let s = 0; s < pw.length && !hit; s++) for (let e = s + 2; e <= pw.length && !hit; e++)
        if (!used.slice(s, e).some(Boolean) && acro(l, pw.slice(s, e))) { for (let j = s; j < e; j++) used[j] = true; hit = true; }
      if (!hit) return false;
      short = true;
    }
    return short && used.every(Boolean);
  }
  const sameSeq =(a, b) => a.length === b.length && a.every((x, i) => x === b[i]);
  async function buildTopics(vid, pl, cues) {
    const chapters = (pl.chapters || []).map(c => [c.start || 0, c.title || '']);
    const title = pl.title || '';
    const stream = [];
    for (const [s, , t] of cues) for (const w of twords(t)) stream.push([stem(w), s]);
    const find = phrase => {
      const seq = twords(phrase).map(stem);
      if (!seq.length) return [null, 0];
      let n = 0, first = null;
      for (let i = 0; i + seq.length <= stream.length; i++) {
        let ok = true;
        for (let j = 0; j < seq.length; j++) if (stream[i + j][0] !== seq[j]) { ok = false; break; }
        if (ok) { n++; if (first === null) first = stream[i][1]; }
      }
      return [first, n];
    };
    const topics = new Map();
    const add = (t, at, src, how, alias, desc) => {
      if (BROAD_PH.has(twords(tkey(t)).join(' '))) return;
      if (topics.has(t)) { const tp = topics.get(t); if (at != null && (tp.at == null || at < tp.at)) tp.at = at; return; }
      topics.set(t, { t, at, src, how, alias: alias || null, desc0: desc || '' });
    };
    let main = null;
    const useCh = chapters.length >= 2;
    // the title always, then the chapters: with chapters alone a video titled "Grok vs. Copilot" whose chapter says
    // "the match" got the matchstick article and never its own subject
    const heads = [[0, title]].concat(useCh ? chapters : []);
    const qs = heads.map(([start, name], i) => {
      const q = cleanQ(name);
      const runs = q.split(new RegExp(STOP_RX.source, 'gi')).map(r => r.trim()).filter(r => r.length >= 6);
      return [i, start, name, q, runs.filter(r => r.toLowerCase() !== q.toLowerCase()).slice(0, 3)];
    });
    // every run of one to four words in a heading, looked up as an exact title (search misses "Bjorn Borg" in a long title)
    const hgram = new Map();
    for (const [i, , , q] of qs) {
      const hw = (fold(q).match(/[A-Za-z0-9'’]+/g) || []).map(w => /['’]s$/i.test(w) ? w.slice(0, -2) : w);
      for (const n of [4, 3, 2, 1]) for (let j = 0; j + n <= hw.length; j++) {
        const gw = hw.slice(j, j + n), lw = gw.map(w => w.toLowerCase());
        if (TSTOP.has(lw[0]) || TSTOP.has(lw[n - 1]) || lw.some(w => /^\d+$/.test(w)) || (n === 1 && (lw[0].length < 4 || BROAD.has(lw[0])))) continue;
        // ALL-CAPS titles ("MAGNUS CARLSEN: 5000 ELO") are asked in Title Case too, or the article is never found
        for (const v of new Set([gw.join(' '), gw.map(w => w[0].toUpperCase() + w.slice(1)).join(' '), gw.map(w => w[0].toUpperCase() + w.slice(1).toLowerCase()).join(' ')])) { if (!hgram.has(v)) hgram.set(v, new Set()); hgram.get(v).add(i); }
      }
    }
    const [found, hexact] = await Promise.all([
      Promise.all(qs.map(async x => [await ws(x[3]), await Promise.all(x[4].map(async r => (await ws(r)).slice(0, 3)))])),
      wikiTitles([...hgram.keys()], 'en').catch(() => ({}))]);
    qs.forEach(([i, start, name], k) => {
      const res = found[k][0].concat(...found[k][1]);
      const cst = new Set(stems(name)), nm = ' ' + twords(name).map(stem).join(' ') + ' ';
      const hits = []; let fallback = null;
      for (let rank = 0; rank < Math.min(11, res.length); rank++) {
        const p = res[rank], tst = stems(tkey(p.title));
        if (!tst.length || MEDIA.test(p.desc || '')) continue;
        if (nm.includes(' ' + twords(tkey(p.title)).map(stem).join(' ') + ' ')) hits.push([tst.length, -rank, p.title]);
        else if (fallback === null && rank === 0 && tst.some(x => cst.has(x)) && i === 0) fallback = p.title;
      }
      for (const [gname, r] of Object.entries(hexact)) {
        const gs = new Set(stems(gname));
        if (!hgram.get(gname).has(i) || MEDIA.test(r.desc || '')) continue;
        // one word looked up as it stands ("MATCH" in "DUMBEST CHESS MATCH" is the matchstick) loses to what the search
        // ranks first for the whole heading, which knows the context ("Grok (chatbot)")
        if (stems(tkey(r.title)).every(x => gs.has(x))) { const n1 = stems(tkey(r.title)).length; hits.push([n1, n1 === 1 ? -3.5 : 1, r.title]); }
        // a name as the title writes it, which Wikipedia redirects to the full one: "Mo Salah" is Mohamed Salah. Only a
        // proper name (two or more capitalised words, as written in the title) that shares its last name with the article
        else if (r.redir && name.includes(gname) && /^(?:[A-Z][\w'’.-]*\s+)+[A-Z][\w'’.-]*$/.test(gname)) {
          const last = stems(gname).pop(), ts = stems(tkey(r.title));
          if (last && last.length >= 4 && ts.includes(last)) hits.push([ts.length, 1, r.title]);
        }
        else if (r.redir && abbr(gname, r.title)) hits.push([twords(gname).filter(w => !TSTOP.has(w)).length, 1, r.title]);
      }
      // the most specific article the heading names wins ("Björn Borg" over "Disaster"); other names in it count too
      hits.sort((a, b) => (b[0] - a[0]) || (b[1] - a[1]) || (a[2] < b[2] ? 1 : a[2] > b[2] ? -1 : 0));
      const pick = hits.length ? [hits[0][2]].concat(hits.slice(1).filter(h => h[0] >= 2).map(h => h[2])) : fallback ? [fallback] : [];
      for (const t of pick) add(t, start, i ? 'chapter' : 'title', i ? `Chapter ${i}` : 'From the title');
      if (main === null && pick.length) main = pick[0];
    });
    // the video's own words: its title, its description and the words said most
    const vocab = new Set(stems(title + ' ' + (pl.description || '').slice(0, 1500)).filter(w => w.length >= 4));
    const said = new Map(); for (const [w] of stream) if (w.length >= 4 && !TSTOP.has(w)) said.set(w, (said.get(w) || 0) + 1);
    [...said.entries()].filter(x => x[1] >= 3).sort((x, y) => y[1] - x[1]).slice(0, 60).forEach(x => vocab.add(x[0]));
    // a one-word name in the title ("Grok", "Copilot") has many meanings on Wikipedia: each one the search knows is
    // weighed against the video's own words, and the one that fits best is a title topic (Grok the chatbot, not the word)
    const tnames = [...new Set((title.match(/\b[A-Za-z][A-Za-z0-9]{2,}\b/g) || []).filter(w => /^[A-Z]/.test(w) && w !== w.toUpperCase() && !TSTOP.has(w.toLowerCase()) && !BROAD.has(w.toLowerCase())))].slice(0, 5);
    const fitW = (t, txt) => { const own = new Set(stems(tkey(t))); let n = 0; for (const w of new Set(stems(txt))) if (w.length >= 4 && !own.has(w) && vocab.has(w)) n++; return n; };
    // a title in Title Case ("What Really Happens When You Crack Your Knuckles") capitalises every word, so there only
    // the word's own article or one of its senses counts ("Grok (chatbot)"), never another that contains it ("Crack
    // cocaine", "Frankie Knuckles"); a title written as a sentence may name the fuller one ("Microsoft Copilot")
    const lowW = (title.match(/\b[A-Za-z][a-z]{3,}\b/g) || []), tcase = lowW.length >= 2 && lowW.filter(w => /^[A-Z]/.test(w)).length >= .7 * lowW.length;
    const sense = (t, lw) => { const k = t.toLowerCase(); return k === lw || k.startsWith(lw + ' ('); };
    // a word already inside a topic the title gave ("Perfect" of "Perfect number") is that topic, not a name of its own
    const gotW = new Set([...topics.keys()].flatMap(t => stems(tkey(t))));
    (await Promise.all(tnames.filter(w => !gotW.has(stem(w.toLowerCase()))).map(async w => {
      const lw = w.toLowerCase(), res = (await ws(w)).filter(p => p.title && (tcase ? sense(p.title, lw) : twords(p.title).includes(lw)) && !/^list of\b/i.test(p.title) && !MEDIA.test(p.desc || '') && !/^(name list|surname|given name)/i.test(p.desc || ''));
      const best = res.map(p => [fitW(p.title, (p.desc || '') + ' ' + (p.excerpt || '')), p.title]).sort((a, b) => b[0] - a[0])[0];
      return best && best[0] >= 2 ? best[1] : null;
    }))).forEach(t => { if (t) add(t, 0, 'title', 'From the title'); });
    const caps = new Map();
    for (const [s, , t] of cues) {
      for (const m of t.matchAll(/(?<![.?!]\s)(?<!^)\b(Dr\.\s[A-Z][a-z]+|[A-Z][a-z]+(?:'s)?(?:\s(?:of\s)?[A-Z][a-z]+(?:'s)?){1,2})\b/g)) {
        const ph = m[1];
        if (['I', 'The', 'And', 'But', 'So', 'Okay', 'Yeah', 'Well', 'Thanks', 'Thank'].includes(ph.split(' ')[0])) continue;
        if (!caps.has(ph)) caps.set(ph, s);
      }
    }
    const cand = [...caps.entries()].sort((a, b) => a[1] - b[1]).slice(0, 30);
    const bi = new Map(), bfirst = new Map();
    const toks = [];
    for (const [s, , t] of cues) for (const w of twords(t)) toks.push([w, s]);
    for (let i = 0; i < toks.length - 1; i++) {
      const a1 = toks[i][0], a2 = toks[i + 1][0];
      if (TSTOP.has(a1) || TSTOP.has(a2) || a1.length < 5 || a2.length < 5) continue;
      const ph = a1 + ' ' + a2;
      bi.set(ph, (bi.get(ph) || 0) + 1);
      if (!bfirst.has(ph)) bfirst.set(ph, toks[i][1]);
    }
    const bcand = [];   // replaced by the exact-title phrase lookup below: one batch request instead of a search per phrase
    // names that are article titles as said ("Roger Federer") need no search: one batch lookup; the rest are searched
    let cex = {};
    try { cex = await wikiTitles(cand.map(x => x[0]), 'en'); } catch (e) { }
    for (const [ph, s] of cand) {
      const r = cex[ph]; if (!r) continue;
      const a1 = new Set(stems(tkey(r.title))), a2 = new Set(stems(ph));
      if (a1.size === a2.size && [...a1].every(x => a2.has(x)) && !BROAD.has(twords(tkey(r.title)).join(' ')) && !PASSING.test(r.desc || '') && !MEDIA.test(r.desc || '')) add(r.title, s, 'said', 'Named in the video', ph, r.desc);
    }
    const candS = cand.filter(x => !cex[x[0]]).slice(0, 10);
    const [r1, r2] = await Promise.all([Promise.all(candS.map(x => ws(x[0]))), Promise.all(bcand.map(x => ws(x[0])))]);
    candS.forEach(([ph, s], i) => {
      const res = r1[i];
      if (!res.length) return;
      const p = res[0], k = tkey(p.title);
      const sk = new Set(stems(k)), sp = stems(ph);
      if (sameSeq(twords(k).map(stem), twords(ph).map(stem)) || (sp.every(x => sk.has(x)) && sp.length >= 2)) {
        if (BROAD.has(twords(k).join(' ')) || PASSING.test(p.desc || '') || MEDIA.test(p.desc || '')) return;
        add(p.title, s, 'said', 'Named in the video', ph, p.desc);
      }
    });
    bcand.forEach(([ph, n], i) => {
      const res = r2[i];
      if (!res.length) return;
      const p = res[0];
      if (sameSeq(twords(tkey(p.title)).map(stem), twords(ph).map(stem)) && !PASSING.test(p.desc || '') && !MEDIA.test(p.desc || '')) add(p.title, bfirst.get(ph), 'said', `Said ${n} times`, ph, p.desc);
    });
    // phrases said in the video that are Wikipedia articles ("a b c", not just names), looked up as exact titles:
    // three words count once; two words when said three times or capitalised
    const raw = [];
    for (const [s, , t] of cues) for (const w of (fold(t).match(/[A-Za-z0-9'’]+/g) || [])) raw.push([w, s]);
    const grams = new Map(), gfirst = new Map(), gcap = new Map();
    for (const n of [3, 2]) for (let i = 0; i + n <= raw.length; i++) {
      const gw = raw.slice(i, i + n).map(x => x[0]), lw = gw.map(w => w.toLowerCase().replace(/’/g, "'"));
      if (TSTOP.has(lw[0]) || TSTOP.has(lw[n - 1]) || lw.some(w => w.length < 3 || /^\d+$/.test(w) || w.includes("'"))) continue;
      if (n === 3 && TSTOP.has(lw[1]) && !['of', 'and', 'the', 'in', 'on', 'de'].includes(lw[1])) continue;
      const ph = lw.join(' ');
      grams.set(ph, (grams.get(ph) || 0) + 1);
      if (!gfirst.has(ph)) gfirst.set(ph, raw[i][1]);
      if (gw.every((w, j) => TSTOP.has(lw[j]) || /^[A-Z]/.test(w))) gcap.set(ph, gw.join(' '));
    }
    const haveT = new Set([...topics.keys()].map(t => twords(tkey(t)).map(stem).join(' ')));
    const gc = [...grams.entries()].sort((a, b) => b[1] - a[1]).map(x => x[0])
      .filter(ph => (ph.split(' ').length === 3 || grams.get(ph) >= 3 || gcap.has(ph)) && !BROAD_PH.has(ph) && !haveT.has(twords(ph).map(stem).join(' '))).slice(0, 150);
    const askP = new Map();
    for (const ph of gc) { askP.set(ph, ph); askP.set(ph.replace(/\b\w/g, c => c.toUpperCase()), ph); if (gcap.has(ph)) askP.set(gcap.get(ph), ph); }
    let phit = {};
    try { phit = await wikiTitles([...askP.keys()], 'en'); } catch (e) { }
    const gotP = new Map(), gotD = new Map();
    for (const [nm2, r] of Object.entries(phit)) {
      const ph = askP.get(nm2), d = r.desc || '';
      if (gotP.has(ph) || MEDIA.test(d) || PASSING.test(d) || BROAD.has(twords(tkey(r.title)).join(' '))) continue;
      const ps = new Set(stems(ph));
      if (!stems(tkey(r.title)).every(x => ps.has(x)) && !(r.redir && abbr(ph, r.title))) continue;
      gotP.set(ph, r.title); gotD.set(ph, d);
    }
    for (const ph of [...gotP.keys()].sort((a, b) => (b.split(' ').length - a.split(' ').length) || (grams.get(b) - grams.get(a))).slice(0, 10)) {
      const n = grams.get(ph);
      add(gotP.get(ph), gfirst.get(ph), 'said', 'Said ' + (n > 1 ? `${n} times` : 'once'), ph, gotD.get(ph));
    }
    // what the video says, as stems: an article only belongs if its title words were all said (or are in the title).
    // Search used to accept any article containing the phrase: "Chhatrapati Shivaji" became the Mumbai railway station
    // "Chhatrapati Shivaji Terminus", "John Nash" became John Forbes Nash Jr. in a history video.
    const saidS = new Set(stream.map(x => x[0])), titleS = new Set(stems(title, false));
    const inVid = w => saidS.has(w) || titleS.has(w);
    // an article's one-line description shares a word with the video ("Indian chess player" in a chess video)
    const fits = d => stems(d || '').some(w => w.length >= 4 && inVid(w));
    // single words: names and terms said often ("Gukesh", "bacteria"), which the phrase rules above never looked at
    const wc = new Map(), wcap = new Map(), wfirst = new Map();
    for (const [w, st] of raw) {
      const l = w.toLowerCase().replace(/’/g, "'");
      if (l.length < 5 || TSTOP.has(l) || BROAD.has(l) || /\d|'/.test(l)) continue;
      wc.set(l, (wc.get(l) || 0) + 1); if (/^[A-Z][a-z]/.test(w)) wcap.set(l, (wcap.get(l) || 0) + 1); if (!wfirst.has(l)) wfirst.set(l, st);
    }
    const have1 = new Set([].concat(...[...topics.keys()].map(t => twords(tkey(t)))));
    const w1 = [...wc.entries()].filter(([l, n]) => !have1.has(l) && (n >= 4 || (wcap.get(l) || 0) >= 2)).sort((x, y) => y[1] - x[1]).slice(0, 30).map(x => x[0]);
    let h1 = {}; try { if (w1.length) h1 = await wikiTitles(w1.map(l => l[0].toUpperCase() + l.slice(1)), 'en'); } catch (e) { }
    for (const [nm, r] of Object.entries(h1)) {
      const l = nm.toLowerCase(), d = r.desc || '', tw = twords(tkey(r.title));
      if (!d || MEDIA.test(d) || PASSING.test(d) || BROAD.has(tw.join(' '))) continue;
      const exact = tw.length === 1 && stem(tw[0]) === stem(l), named = tw.length > 1 && tw.includes(l);
      // a name, not a common word: captions mostly capitalise it ("Aurangzeb", "Gukesh"; not "party" or "trade")
      const cap = wcap.get(l) || 0, proper = cap >= 2 && cap >= .6 * wc.get(l);
      const person = named && /\(born \d{4}\)|\b\d{3,4}\s*[–-]\s*\d{3,4}\b/.test(d);   // "gukesh" (lowercase in captions) -> Gukesh Dommaraju (born 2006)
      if (!(exact || named) || !(proper || person) || !fits(d.replace(new RegExp('\\b' + l + '\\b', 'ig'), ''))) continue;
      add(r.title, wfirst.get(l), 'said', `Said ${wc.get(l) === 1 ? 'once' : wc.get(l) + ' times'}`, l, d);
      const tp = topics.get(r.title); if (tp && named) tp.one = true;
    }
    for (const [k, v] of [...topics]) {
      if (v.src !== 'said') continue;
      const extra = stems(tkey(k)).filter(w => !inVid(w));
      if (extra.length && !(v.one && fits(v.desc0))) topics.delete(k);   // only a spoken name may lead to a fuller title
    }
    // auto-captions misspell names: "Magnus Carlson" (a Swedish singer) heard in a video titled MAGNUS CARLSEN. A name
    // heard in the video that is one or two letters off a word of the title is that word misheard, not a new topic
    const lev = (a, b) => { if (Math.abs(a.length - b.length) > 2) return 9; const d = [...Array(b.length + 1).keys()]; for (let i = 1; i <= a.length; i++) { let pv = d[0]; d[0] = i; for (let j = 1; j <= b.length; j++) { const t = d[j]; d[j] = Math.min(d[j] + 1, d[j - 1] + 1, pv + (a[i - 1] === b[j - 1] ? 0 : 1)); pv = t; } } return d[b.length]; };
    const titleW = new Set(twords(title).filter(w => w.length >= 5));
    for (const [k, v] of [...topics]) {
      if (v.src !== 'said') continue;
      const kw = twords(tkey(k)).filter(w => w.length >= 5);
      if (kw.some(w => !titleW.has(w) && [...titleW].some(x => lev(w, x) <= (w.length >= 7 ? 2 : 1)))) topics.delete(k);
    }
    if (main !== null && !topics.has(main)) main = null;   // its article was filtered out after being picked
    // the first heading match is not always the subject: a topic the title names more of wins
    if (topics.size) {
      const tst = new Set(stems(title)), ov = t => new Set(stems(tkey(t)).filter(w => tst.has(w))).size;
      const best = [...topics.values()].sort((x, y) => (ov(y.t) - ov(x.t)) || ((x.at ?? 9e9) - (y.at ?? 9e9)))[0];
      if (ov(best.t) >= 2 && (main === null || ov(best.t) > ov(main))) main = best.t;
    }
    // never a topic made of filler words ("Do", "What If") or a 2-3 letter word that isn't an acronym
    const junk = t => { const k = tkey(t), w = twords(k); return !w.length || w.every(x => TSTOP.has(x)) || (w.length === 1 && k.length < 4 && k !== k.toUpperCase()); };
    for (const k of [...topics.keys()]) if (junk(k)) topics.delete(k);
    if (main !== null && !topics.has(main)) main = null;
    if (main === null && topics.size) main = [...topics.values()].sort((a, b) => (a.at ?? 9e9) - (b.at ?? 9e9))[0].t;
    if (main === null) return { main: null, topics: [] };
    let art = { html: '' };
    try { art = await wikiPage(main, 'en'); } catch (e) { }
    const links = new Map();
    for (const m of (art.html || '').matchAll(/<a data-wiki="([^"]+)" href="#">(.*?)<\/a>/g)) {
      const t = m[1].replace(/&#x27;/g, "'").replace(/&amp;/g, '&');
      const tx = m[2].replace(/<[^>]+>/g, '');
      if (!links.has(t)) links.set(t, new Set());
      links.get(t).add(tkey(t)); links.get(t).add(tx);
    }
    if (stream.length) {
      for (const [t, aliases] of links) {
        if (t === main || t.includes(':')) continue;
        let best = null;
        for (const a of aliases) {
          const w = twords(a).filter(x => !TSTOP.has(x));
          if (!w.length || BROAD.has(twords(a).join(' ')) || (w.length === 1 && w[0].length < 6)) continue;
          const [at, n] = find(a);
          if (n && (w.length >= 2 || n >= 2) && (best === null || at < best[0])) best = [at, n, a];
        }
        if (best) add(t, best[0], 'said', `Said ${best[1]} time` + (best[1] > 1 ? 's' : ''), best[2]);
      }
    }
    for (const tp of topics.values()) {
      const [at, n] = find(tp.alias || tkey(tp.t));
      tp.n = n;
      if (at != null && (tp.at == null || (tp.src !== 'chapter' && at < tp.at))) tp.at = at;
    }
    const seen = new Set();
    for (const x of [...topics.values()].sort((a, b) => ((a.src !== 'chapter') - (b.src !== 'chapter')) || ((a.at ?? 9e9) - (b.at ?? 9e9)))) {
      const al = twords(x.alias || tkey(x.t)).map(stem).join(' ');
      if (seen.has(al) && x.t !== main) x.dup = true;
      seen.add(al);
    }
    for (const [k, v] of [...topics]) if (v.dup) topics.delete(k);
    if (!topics.has(main)) return { main: null, topics: [] };
    // which 16: the chapters' and the title's first, then the ones said most; shown in the order they come up. By time
    // alone, a long video's later chapters ("How ASML Conquered The Chip World") lost to a bouncy ball said early
    const rest = [...topics.values()].filter(x => x.t !== main)
      .sort((a, b) => ((a.src === 'said') - (b.src === 'said')) || ((b.n || 0) - (a.n || 0)) || ((a.at ?? 9e9) - (b.at ?? 9e9))).slice(0, 15);
    const order = [topics.get(main)].concat(rest.sort((a, b) => (a.at ?? 9e9) - (b.at ?? 9e9)));
    let sums = {};
    try { sums = await wikiSummaries(order.map(x => x.t), 'en'); } catch (e) { }
    const cards = await Promise.all(order.map(async x => {
      let s = sums[x.t] || {};
      if (!s.extract) try { s = await wikiSummary(x.t, 'en'); } catch (e) { }
      return { t: s.title || x.t, desc: s.desc || '', thumb: s.thumb, extract: s.extract || '', at: x.at != null ? Math.round(x.at) : null, src: x.src, how: x.how, n: x.n || 0, alias: x.alias || tkey(x.t) };
    }));
    // only what the video is about: an article's summary must share real words with the video's own (title, description,
    // the words said most). A chess lesson keeps "Back-rank checkmate" and drops "Road", "London" and a racehorse
    // named Next Move; with nothing left, there is no Read at all
    const rel = c => { const own = new Set(stems(tkey(c.t))); let n = 0; for (const w of new Set(stems((c.desc || '') + ' ' + (c.extract || '').slice(0, 400)))) if (w.length >= 4 && !own.has(w) && vocab.has(w)) n++; return n; };
    // never a page that only lists other pages ("Hasdrubal: name list", "may refer to"); and a one-word topic from a
    // chapter ("Match", "Twice", "Salt") is a common word as often as a subject, so it needs the same proof as one heard
    const listy = c => /^(name list|surname|given name|human name|topics referred to by the same term|disambiguation|index of|list of|wikimedia)/i.test(c.desc || '') || /\bmay (also )?refer to\b/i.test((c.extract || '').slice(0, 200));
    const need = c => c.src === 'said' || twords(tkey(c.t)).length === 1 ? 2 : 1;
    // and what leads must be what the video talks about most: its summary shares words with the 40 said most
    const top = new Set([...said.entries()].sort((x, y) => y[1] - x[1]).slice(0, 40).map(x => x[0]));
    const lead = c => { if (!top.size) return true; const own = new Set(stems(tkey(c.t))); let n = 0; for (const w of new Set(stems((c.desc || '') + ' ' + (c.extract || '').slice(0, 400)))) if (w.length >= 4 && !own.has(w) && top.has(w)) n++; return n >= 2; };
    const out = [], have = new Set();
    cards.forEach((c, i) => { if (have.has(c.t) || !(c.extract || i === 0) || listy(c)) return; if (rel(c) < need(c)) return; if (!out.length && !lead(c)) return; have.add(c.t); out.push(c); });
    return { main: out.length ? out[0].t : null, topics: out };
  }
  const topicsBusy = {};
  async function topics(vid) {
    try { const hit = await idb('kv', 'readonly', s => s.get('topics16:' + vid)); if (hit) return hit; } catch (e) { }
    if (topicsBusy[vid]) return topicsBusy[vid];
    return (topicsBusy[vid] = (async () => {
      let pl = await play(vid);
      let cs = [];
      try { cs = (await D.transcript(vid)).cues || []; } catch (e) { }   // English, or translated to English when it has none
      // a video in another language: its title and chapters are put into English first, so the topics are English
      // Wikipedia's (a Hindi title matched nothing there, and the Read tab came up empty or wrong)
      const other = (pl.language && !/^en/i.test(pl.language)) || /[^\u0000-\u024f\u1e00-\u1eff\u2000-\u206f\u20a0-\u20cf\s\p{Emoji}]/u.test(pl.title || '');
      if (other && D.translate) try {
        const ch = pl.chapters || [], en = await D.translate([pl.title || ''].concat(ch.map(c => c.title || '')), 'en');
        pl = Object.assign({}, pl, { title: en[0] || pl.title, chapters: ch.map((c, i) => Object.assign({}, c, { title: en[i + 1] || c.title })) });
      } catch (e) { /* the original words, as before */ }
      const res = await buildTopics(vid, pl, cs);
      if (res.topics && res.topics.length) try { await idb('kv', 'readwrite', s => s.put(res, 'topics16:' + vid)); } catch (e) { }   // an empty answer (no transcript yet, a failed lookup) is asked again next time
      return res;
    })().finally(() => delete topicsBusy[vid]));
  }

  return { ready, verdictOf, check, autocheck, genreFeed, discovered, shared, sharedCh, share: async (...a) => { await ready(); return share(...a); }, similar, ailabel, kv, tsearch, tprefetch, keepTranscript, topics,
    quickFlag, flagOf, titleBait, placeVideo, guessPlace, phoneChecks };
};
