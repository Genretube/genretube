# genretube catalog builder

Builds the list of channels and videos the app shows, with no API keys.

    pip install yt-dlp
    python build.py                 # full run, about 30 minutes the first time
    python build.py --limit 20      # quick test
    python build.py --no-comments   # skip the slowest step

Output:
- `out/catalog.json` holds the genres, every channel with its verdict and rule results, and the videos from channels that passed.
- `out/report.html` shows every channel, passed or rejected, and why. Open it in a browser.

Everything fetched is cached in `cache/`:
- channel lists for 20 hours;
- feeds for 1 hour;
- votes, DeArrow and comments for 7 days.

A re-run only fetches what is stale.

## Where the channels come from
- `seeds/prejudiceneutrino.md`: the PrejudiceNeutrino/YouTube_Channels list. It has no licence, so it is for personal use only.
- The channels behind the app mock's videos.
- Hacker News: channels whose videos got 150+ points over 2 or more stories in the last 24 months.

## Slop rules
Each rule adds slop points from the number it measured, and the total decides (`slopscore.py`, which explains how; the phone runs the same code in `android/gt-slopscore.js`, and `tests/slopscore_parity.py` checks they agree). No single rule rejects a channel except a few hard facts: most uploads labelled "Made with AI" by YouTube, a description that says the videos are AI-made, or made for children. Upload length and Shorts are never slop. The table gives each rule's warn and fail lines, which are where its points reach half and full weight.

| Rule | Warn | Fail |
|---|---|---|
| Length: share of its last 30 uploads that are 8+ min | under 50% | under 25% |
| Upload rate: long uploads a week | over 3.5 | over 7 |
| Likes per view against the genre median | under 0.4x | under 0.2x |
| Dislikes (Return YouTube Dislike), last 3 long videos | over 7% | over 15% |
| Top 40 comments complaining (AI voice, clickbait, reupload...) | over 5% | over 12% |
| Title bait (caps, "!!", "you won't believe", emoji) | over 0.28 | over 0.5 |
| DeArrow users rewrote most recent titles | over 60% | |

Hacker News mentions, praise in comments and likes feed the channel's ranking score.
