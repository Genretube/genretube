// Shared mock data for all three design directions.
// Videos, channels and durations are real (taken from HackerTube / fmhytube listings).
// "why", "signal", counts and chapters are MOCK text to show what the real app would say.

const GENRES = [
  { id: 'history', name: 'History', color: '#B4532F', count: 1840, creators: 96, subs: [
    ['ancient', 'Ancient world', 312], ['military', 'Military history', 268], ['food-history', 'Food history', 141],
    ['tech-history', 'History of technology', 233], ['modern', '20th century', 290], ['folklore', 'Myth & folklore', 118] ] },
  { id: 'computing', name: 'Computing', color: '#2F5D8A', count: 2410, creators: 141, subs: [
    ['languages', 'Programming languages', 402], ['design', 'Software design', 377], ['systems', 'Systems & security', 351],
    ['ai', 'AI & machine learning', 298], ['chips', 'Chips & hardware', 214], ['lectures', 'Full university courses', 160] ] },
  { id: 'engineering', name: 'Engineering & Making', color: '#5B6B2E', count: 1290, creators: 88, subs: [
    ['infrastructure', 'Infrastructure', 244], ['energy', 'Energy & grid', 190], ['electronics', 'Electronics', 208],
    ['workshop', 'Workshop & restoration', 176], ['machines', 'How machines work', 231] ] },
  { id: 'essays', name: 'Video Essays', color: '#7A3B6E', count: 1510, creators: 74, subs: [
    ['internet', 'Internet culture', 287], ['film', 'Film & TV', 344], ['music', 'Music', 221],
    ['media', 'Media criticism', 160], ['design-essays', 'Design & everyday things', 112] ] },
  { id: 'science', name: 'Science', color: '#1F7A72', count: 1980, creators: 103, subs: [
    ['physics', 'Physics & space', 466], ['biology', 'Biology & medicine', 381], ['chemistry', 'Chemistry', 150],
    ['earth', 'Earth & climate', 205], ['maths', 'Maths', 330] ] },
  { id: 'ideas', name: 'Ideas', color: '#8A6A1F', count: 970, creators: 61, subs: [
    ['philosophy', 'Philosophy', 214], ['psychology', 'Psychology', 188], ['economics', 'Economics', 176], ['craft', 'Writing & speaking', 92] ] },
  { id: 'games', name: 'Games', color: '#3D4FA0', count: 860, creators: 52, subs: [
    ['speedrun', 'Speedrun history', 96], ['game-design', 'Game design', 170], ['gamedev', 'Game dev talks', 205], ['retro', 'Retro & hardware', 120] ] },
  { id: 'docs', name: 'Documentaries', color: '#5E4A3A', count: 640, creators: 40, subs: [
    ['society', 'Society', 190], ['nature', 'Nature & farming', 98], ['people', 'Biography', 131] ] },
];

const V = [
  // History
  { id: 'N0BWllpOptc', t: "Caligula – Feeding Rome's Most Evil Emperor", ch: 'Tasting History', dur: '26:16', g: 'history', s: 'food-history', why: 'Recipe as a way into the politics of Rome', sig: 11, kind: 'Essay' },
  { id: 'EezHXh-UG-c', t: 'The Death of Antony & Cleopatra (30 B.C.E.)', ch: 'Historia Civilis', dur: '26:08', g: 'history', s: 'ancient', why: 'The series people binge in one weekend', sig: 19, kind: 'Narrative' },
  { id: '7oHqZbOjl48', t: 'Pizza from 19th Century Naples', ch: 'Tasting History', dur: '26:17', g: 'history', s: 'food-history', why: 'Myth-busting the origin story', sig: 7, kind: 'Essay' },
  { id: 'B1J2RMorJXM', t: 'Light Years Ahead | The 1969 Apollo Guidance Computer', ch: 'TNMoC', dur: '1:21:22', g: 'history', s: 'tech-history', why: 'The engineers themselves, on stage', sig: 14, kind: 'Talk' },
  { id: 'baFaEvBywGc', t: 'Secret Life of Machines 104: The Washing Machine', ch: 'Tim Hunkin', dur: '25:52', g: 'history', s: 'tech-history', why: 'Still the best explainer TV ever made', sig: 22, kind: 'Classic' },
  { id: 'XXBxV6-zamM', t: 'Micro Men (2009)', ch: 'BBC Four', dur: '1:24:13', g: 'history', s: 'tech-history', why: 'Sinclair vs Acorn, told as drama', sig: 16, kind: 'Film' },
  { id: 'eJ3RzGoQC4s', t: 'The Century of the Self', ch: 'Adam Curtis', dur: '3:54:44', g: 'history', s: 'modern', why: 'How PR shaped the 20th century', sig: 31, kind: 'Documentary' },
  { id: 'he8FGw9e-pc', t: 'Living in Russia: Adulthood (4/6)', ch: 'DW Documentary', dur: '25:29', g: 'history', s: 'modern', why: 'Quiet, patient, no narrator tricks', sig: 5, kind: 'Documentary' },
  // Computing
  { id: 'SxdOUGdseq4', t: 'Simple Made Easy', ch: 'Strange Loop', dur: '1:01:39', g: 'computing', s: 'design', why: 'The talk people re-watch every year', sig: 58, kind: 'Talk' },
  { id: 'VMj-3S1tku0', t: 'The spelled-out intro to neural networks and backpropagation', ch: 'Andrej Karpathy', dur: '2:25:52', g: 'computing', s: 'ai', why: 'Builds it from zero, line by line', sig: 27, kind: 'Lecture' },
  { id: '-J_xL4IGhJA', t: 'Lecture 1A: Overview and Introduction to Lisp', ch: 'MIT OpenCourseWare', dur: '1:12:56', g: 'computing', s: 'lectures', why: 'SICP, from the 1986 classroom', sig: 33, kind: 'Lecture' },
  { id: 'OyfBQmvr2Hc', t: 'The Most Beautiful Program Ever Written', ch: 'Papers We Love', dur: '1:31:06', g: 'computing', s: 'languages', why: 'A Lisp interpreter in Lisp, explained with joy', sig: 12, kind: 'Talk' },
  { id: 'NGFhc8R_uO4', t: 'Indistinguishable From Magic: Manufacturing Modern Computer Chips', ch: 'Andor Gafotas', dur: '1:01:20', g: 'computing', s: 'chips', why: 'The fab, end to end, in one hour', sig: 21, kind: 'Talk' },
  { id: 'aAb7hSCtvGw', t: 'How To Design A Good API and Why it Matters', ch: 'Google TechTalks', dur: '1:00:19', g: 'computing', s: 'design', why: 'Advice that has not aged at all', sig: 18, kind: 'Talk' },
  { id: 'Hzb37RyagCQ', t: 'Open Source is Insufficient to Solve Trust Problems in Hardware', ch: 'media.ccc.de', dur: '1:00:46', g: 'computing', s: 'systems', why: 'bunnie on why you cannot verify a chip', sig: 9, kind: 'Talk' },
  { id: 'h7IeCPhTBxs', t: 'Hacking Out of a Network', ch: 'Computerphile', dur: '25:52', g: 'computing', s: 'systems', why: 'Live demo, nothing faked', sig: 6, kind: 'Explainer' },
  // Engineering
  { id: '7G4ipM2qjfw', t: 'Connecting Solar to the Grid is Harder Than You Think', ch: 'Practical Engineering', dur: '18:48', g: 'engineering', s: 'energy', why: 'Clear model, honest about trade-offs', sig: 13, kind: 'Explainer' },
  { id: 'P1dDKvuFJ0c', t: "Holograms, Lasers & Boredom; the CED's march towards eventual failure", ch: 'Technology Connections', dur: '25:52', g: 'engineering', s: 'machines', why: 'A failed format, taken apart properly', sig: 10, kind: 'Essay' },
  { id: 'wxL4ElboiuA', t: 'The Art of Making a Nixie Tube', ch: 'Dalibor Farný', dur: '37:50', g: 'engineering', s: 'workshop', why: 'Hand-made glass and neon, no music bed', sig: 15, kind: 'Process' },
  { id: 'L0KuAx1COEk', t: "MIT's Pathway to Fusion Energy", ch: 'MIT PSFC', dur: '1:11:40', g: 'engineering', s: 'energy', why: 'Why magnets change the fusion timeline', sig: 17, kind: 'Lecture' },
  { id: 'dX9CGRZwD-w', t: 'How are Microchips Made? CPU Manufacturing Process', ch: 'Branch Education', dur: '27:48', g: 'engineering', s: 'machines', why: 'Animation that actually explains', sig: 8, kind: 'Explainer' },
  // Video essays
  { id: 'JTfhYyTuT44', t: 'In Search Of A Flat Earth', ch: 'Folding Ideas', dur: '1:16:17', g: 'essays', s: 'internet', why: 'Empathy for the people, not the idea', sig: 24, kind: 'Essay' },
  { id: 'yY96hTb8WgI', t: "It's not you. Bad doors are everywhere.", ch: 'Vox', dur: '5:32', g: 'essays', s: 'design-essays', why: 'Five minutes that change how you see doors', sig: 12, kind: 'Short' },
  { id: 'tmk47kh7fiE', t: 'Witchcraft, Gender, & Marxism', ch: 'Philosophy Tube', dur: '27:58', g: 'essays', s: 'media', why: 'Dense, staged, argued', sig: 5, kind: 'Essay' },
  // Science
  { id: 'UKxQTvqcpSg', t: 'Does Time Cause Gravity?', ch: 'PBS Space Time', dur: '11:51', g: 'science', s: 'physics', why: 'Correct and still followable', sig: 9, kind: 'Explainer' },
  { id: 'Ol18JoeXlVI', t: 'This Paradox Splits Smart People 50/50', ch: 'Veritasium', dur: '25:40', g: 'science', s: 'maths', why: 'Argued in the comments for weeks', sig: 7, kind: 'Explainer' },
  { id: 'jvPPXbo87ds', t: 'The Continuity of Splines', ch: 'Freya Holmér', dur: '1:13:50', g: 'science', s: 'maths', why: 'The prettiest maths video of the decade', sig: 20, kind: 'Essay' },
  // Ideas
  { id: 'vtIzMaLkCaM', t: 'LEADERSHIP LAB: The Craft of Writing Effectively', ch: 'UChicago Social Sciences', dur: '1:21:52', g: 'ideas', s: 'craft', why: 'The most shared writing lecture online', sig: 41, kind: 'Lecture' },
  { id: 'Unzc731iCUY', t: 'How to Speak', ch: 'MIT OpenCourseWare', dur: '1:03:43', g: 'ideas', s: 'craft', why: 'Patrick Winston’s last version', sig: 29, kind: 'Lecture' },
  { id: 'eC7xzavzEKY', t: 'This Is Water', ch: 'David Foster Wallace', dur: '9:23', g: 'ideas', s: 'philosophy', why: 'A commencement speech that stuck', sig: 15, kind: 'Speech' },
  // Games
  { id: 'mmJ_LT8bUj0', t: 'Mario Kart Wii: The History of the Ultra Shortcut', ch: 'Summoning Salt', dur: '32:09', g: 'games', s: 'speedrun', why: 'Sports commentary for frame-perfect play', sig: 12, kind: 'Narrative' },
  { id: 'u0aRVjtjmB4', t: 'World Record Progression: Pokemon Red/Blue', ch: 'Summoning Salt', dur: '32:32', g: 'games', s: 'speedrun', why: 'Twenty years of glitches, in order', sig: 9, kind: 'Narrative' },
  { id: 'W3aieHjyNvw', t: 'Overwatch Gameplay Architecture and Netcode', ch: 'GDC', dur: '1:04:04', g: 'games', s: 'gamedev', why: 'ECS explained by people who shipped it', sig: 16, kind: 'Talk' },
  { id: 'ZSRHeXYDLko', t: 'Preventing the Collapse of Civilization', ch: 'Jonathan Blow', dur: '1:02:42', g: 'games', s: 'gamedev', why: 'Argued about in every thread since', sig: 26, kind: 'Talk' },
  // Docs
  { id: 'WXuK6gekU1Y', t: 'AlphaGo – The Movie', ch: 'Google DeepMind', dur: '1:30:28', g: 'docs', s: 'people', why: 'Lee Sedol’s face in game four', sig: 19, kind: 'Documentary' },
  { id: 'clFOwRu0vrs', t: 'Off to Scotland – Happiness, solitude and oysters', ch: 'DW Documentary', dur: '25:32', g: 'docs', s: 'nature', why: 'Slow and kind', sig: 3, kind: 'Documentary' },
];

const FOLLOWING = { genres: ['history', 'computing', 'engineering', 'games'], subs: ['tech-history', 'ancient', 'design', 'speedrun', 'energy'], creators: ['Technology Connections', 'Historia Civilis', 'Summoning Salt'] };

const CREATORS = [
  { name: 'Historia Civilis', g: 'history', n: 64, note: 'Roman Republic, battle by battle' },
  { name: 'Tasting History', g: 'history', n: 212, note: 'History through recipes' },
  { name: 'Tim Hunkin', g: 'history', n: 38, note: 'Secret Life of Machines' },
  { name: 'Adam Curtis', g: 'history', n: 12, note: 'Archive-footage documentaries' },
  { name: 'TNMoC', g: 'history', n: 27, note: 'Computer museum talks' },
  { name: 'DW Documentary', g: 'history', n: 85, note: 'Long-form reportage' },
];

// Watch page subject
const WATCH = {
  id: 'JTfhYyTuT44', t: 'In Search Of A Flat Earth', ch: 'Folding Ideas', dur: '1:16:17', g: 'essays', s: 'internet', year: 2020,
  summary: 'Dan Olson spends an hour with flat-earth content to ask why people end up there, not just why they are wrong. It becomes a film about loneliness, community and how the internet sells belonging.',
  why: ['Recommended by people in 24 different months since 2020', 'Finished by 81% of people who started it here', 'You finished 3 Internet culture essays this month'],
  quotes: [
    ['The best thing on YouTube about how people fall into conspiracy thinking. Not smug once.', 'r/videoessay · 2021'],
    ['I sent this to my dad. We talked for two hours after. That never happens.', 'HN comment · 2023'],
  ],
  chapters: [['0:00', 'Cold open'], ['4:12', 'The shape of the thing'], ['17:40', 'Proof by vibes'], ['31:05', 'The community'], ['46:58', 'The grift'], ['1:01:30', 'Why it matters'], ['1:12:10', 'Credits']],
  sponsor: [[0.012, 0.03]],
  progress: 0.41,
  notes: [['17:52', 'The "do your own research" loop: every test they run is designed to fail in their favour.'], ['31:40', 'Belonging comes first, the belief second. Link to the QAnon essay.']],
};

const thumb = (id, q = 'hqdefault') => `https://i.ytimg.com/vi/${id}/${q}.jpg`;
const genre = id => GENRES.find(g => g.id === id);
const subName = (gid, sid) => (genre(gid).subs.find(s => s[0] === sid) || (genre(gid).hsubs || []).find(s => s[0] === sid) || [, sid])[1];
const byGenre = gid => V.filter(v => v.g === gid);
const bySub = sid => V.filter(v => v.s === sid);
const fmtN = n => n.toLocaleString('en-US');
