# RSI Soccer Commentary

A browser-based experiment in football commentary. Run a match, change the delivery, and rate what you hear. Harbour Athletic and Northbridge FC are fictional.

## Try the booth

Pick The Comeback (3–2), Tactical Stalemate (0–0), or End-to-End (3–3). Start automatic playback or advance one event at a time. Audio is enabled by default and begins on the first play after interaction. Replay call repeats the latest call. Alex Mercer leads play-by-play. Daniel Shaw is the default analyst, and Maya Cole is available as the mixed-pair option in every style. The browser's speech synthesis API supplies the voices. If the browser cannot provide the selected pair, it substitutes one of its available voices.

Switch between Broadcast, Tactical and High energy during a match. The new setting applies to the next call. More like this and Less like this boost or reduce the weights for the lead's phrase and its family, respectively. Feedback stays in the same browser until reset. Paste a sample you have permission to use and apply it to influence phrasing through sentence length, the share of short calls and football vocabulary. The sample is analyzed in the tab and immediately cleared from the input. The derived profile lasts until it is cleared or the page is reloaded.

## How it works

1. Each play provides a minute, team, event type, player role and pitch lane.
2. The engine updates the score and remembers earlier score deficits and recent plays. It recognizes patterns like a regain followed by a wide entry, a wide entry followed by a shot, and a late comeback.
3. It ranks original phrases using the booth preset, match intensity, recent repetition, preference weights, the optional reference profile and a seeded variation term. The browser uses the resulting text, rate and pitch.
4. The analyst adds historical facts, tactical observations or implications. The last five fictional head-to-head results supply scorer totals. A simultaneous Eastport–Stonebridge match updates the final-day table, ranked by points, goal difference and goals scored.
5. The pitch illustrates events. The transcript and commentary lab show the call, speakers, context and delivery as the match unfolds. The title-clinching comeback cue takes its rhythm from [Martin Tyler's 93:20 Agüero call](https://live.mancity.com/news/mens/martin-tyler-reveals-the-inside-story-of-the-aguerooooo-moment-63757216) and uses original wording and generic voices.

This release uses authored event sequences and phrase candidates. Learning means on-device ranking updates from explicit votes. It uses no model training or external commentary API. Console or PC game integration would need an authorized telemetry feed or a separate video event detection layer.

## Related work and next experiments

- [BBC Sport on EA FC 26 commentary](https://www.bbc.co.uk/sport/football/articles/c4g40828ngjo) describes the recording and production pipeline.
- [MatchMind](https://github.com/ALISAEED-1/matchmind) has a synthetic football event stream with a personalized broadcast booth.
- [StatsBomb Open Data](https://github.com/statsbomb/open-data) is a candidate for feeding real, timestamped event sequences. Review its license and attribution when adding it.
- [SoccerNet-Echoes](https://github.com/SoccerNet/sn-echoes) is a candidate for research on timing and delivery. Verify access and usage rights for the intended deployment before using broadcast material. The demo ships with original calls and generic synthesized voices.

## Run locally

No packages or API keys are required. With Python installed, run `python -m http.server 8000 --directory dist` and visit `http://localhost:8000`. With Node.js 20 or newer, run `node --test` to check the commentary engine.
