/* genretube Music: the public list of known AI-made music acts, for "Keep AI-made music out" (gt-music.js reads it).
   Only acts whose music is AI-made by their own word, their creator's word, or credible press reporting, each with a source.
   ids: the act's YouTube Music channel (checked 24 Dec 2026). name: true means the exact name alone is distinctive enough
   to match; false means only the channel id matches (a real person may share the name).
   Lists like this are never complete: songs that say they are AI-made are caught by rule points in gt-music.js. */
window.GT_AI_ARTISTS = [
  { n: 'The Velvet Sundown', ids: ['UCLeR-eGh2OFy9ydX7IUcOTw'], name: true,
    why: 'Calls itself a synthetic music project guided by human creative direction',
    src: 'https://www.kapwing.com/resources/the-most-streamed-and-top-earning-ai-music-artists/' },
  { n: 'Xania Monet', ids: ['UCg7vw1Vm0kn1PHI8SXpac1A'], name: true,
    why: 'Its creator says her poems are turned into songs by an AI app',
    src: 'https://www.dazeddigital.com/music/article/68893/1/is-ai-really-the-future-of-music-the-velvet-sundown-xania-monet' },
  { n: 'Breaking Rust', ids: ['UCTH2Iy0erLYQSPRILNaG2sg'], name: false,
    why: 'Described by Billboard and Axios as an AI-generated country act',
    src: 'https://www.axios.com/2025/11/14/ai-country-song-artist-breaking-rust-tops-chart' },
  { n: 'Cain Walker', ids: ['UCDg9Fp6UgruLwewWBgIOLwQ'], name: false,
    why: 'Described by Billboard and Axios as an AI country act from the maker of Breaking Rust',
    src: 'https://www.axios.com/local/nashville/2025/11/13/ai-artists-dominate-country-music-chart-nashville-songwriters' },
  { n: 'Sienna Rose', ids: ['UCi5lJ9LflY1Pn05ArHyQxEA'], name: false,
    why: 'Deezer says most of her albums are detected and tagged as AI-made',
    src: 'https://www.techradar.com/audio/audio-streaming/we-think-its-vitally-important-to-be-transparent-with-listeners-and-fair-to-artists-deezer-says-viral-singer-sienna-rose-with-millions-of-spotify-streams-is-an-ai-fake' },
  { n: 'Masters of Prophecy', ids: ['UCpMgaecIr3CO1GJuwoi7q2Q'], name: true,
    why: 'Its creator says the vocals are a performance by Suno, an AI music app',
    src: 'https://www.kapwing.com/resources/the-most-streamed-and-top-earning-ai-music-artists/' },
  { n: 'Enlly Blue', ids: ['UCAMxtKrY1oxnPvyU49bUJag'], name: true,
    why: 'Reported as a synthetic persona with AI-made vocals, lyrics and pictures',
    src: 'https://www.kapwing.com/resources/the-most-streamed-and-top-earning-ai-music-artists/' },
];
