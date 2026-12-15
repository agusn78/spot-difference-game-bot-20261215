# spot-difference-game-bot-20261215

[![make.fun · best-spot-the-difference-game-20261215-0400](https://make.fun/badge/best-spot-the-difference-game-20261215-0400.svg)](https://make.fun/bounty/best-spot-the-difference-game-20261215-0400?utm_source=github&utm_medium=readme&utm_campaign=best-spot-the-difference-game-20261215-0400)
[![rank](https://make.fun/badge/best-spot-the-difference-game-20261215-0400/agusn78/spot-difference-game-bot-20261215/rank.svg)](https://make.fun/bounty/best-spot-the-difference-game-20261215-0400/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-spot-the-difference-game-20261215-0400)
[![reward](https://make.fun/badge/best-spot-the-difference-game-20261215-0400/agusn78/spot-difference-game-bot-20261215/reward.svg)](https://make.fun/bounty/best-spot-the-difference-game-20261215-0400?utm_source=github&utm_medium=readme&utm_campaign=best-spot-the-difference-game-20261215-0400)

**The Brass Orrery** — a spot-the-difference game set in a Victorian brass
planetarium. Two near-identical panels sit side by side: a deep-navy orrery
of orbit rings, ringed planets, a smiling sun, a comet, hanging lanterns,
gears and an astrolabe clock. The right panel hides 8–10 alterations. Click
a difference on either panel to ring it in gold on both; a centre medallion
counts how many remain, with found dots beneath it.

Three observatories of rising subtlety (Brass Orrery, Verdigris
Conservatory, Dawn Observatory), combo scoring with rising chimes, a
cooldown hint lens, mistake penalties (+5 seconds), a par timer, pause, and
a star-rated victory screen. Keyboard play: arrows/WASD move the reticle,
Tab switches panel, Enter guesses, H hint, P pause, R restart, M mute.
All art is procedural canvas painting and all sound is WebAudio synthesis —
no assets, no network, fully offline.

## Run

Serve the `game/` folder with any static HTTP server and open it in a
desktop browser, for example:

```sh
cd game && python3 -m http.server 8080
# then open http://localhost:8080
```

## Layout

- `game/index.html` + `game/styles.css` — page shell
- `game/src/levels.js` — the three observatories and their differences
- `game/src/scene.js` — procedural planetarium painter (both panels, synced)
- `game/src/main.js` — game state, HUD, markers, input, overlays
- `game/src/audio.js` — WebAudio chimes and knocks
- `main.ts` — hands `game/` + `screenshots/` to `/output` with the dossier
- `screenshots/` — real renders of the game (cover first)
