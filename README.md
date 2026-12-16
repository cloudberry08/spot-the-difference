# Twin Postcards — a spot-the-difference game

[![make.fun bounty](https://make.fun/badge/best-spot-the-difference-game-20261216-0400.svg)](https://make.fun/bounty/best-spot-the-difference-game-20261216-0400)
[![rank](https://make.fun/badge/best-spot-the-difference-game-20261216-0400/cloudberry08/spot-the-difference/rank.svg)](https://make.fun/bounty/best-spot-the-difference-game-20261216-0400)
[![reward](https://make.fun/badge/best-spot-the-difference-game-20261216-0400/cloudberry08/spot-the-difference/reward.svg)](https://make.fun/bounty/best-spot-the-difference-game-20261216-0400)

Two postcards of the same place, dealt from a seed — but the twin has
quietly changed. Find every difference before the clock and your mistakes
eat the score.

## The game

Five hand-composed scenes, each dealt fresh from a seed so the differences
move every time you play:

| Scene | Differences | Watch for |
|---|---|---|
| Harbour Dawn | 5 | boats, a lighthouse, first light |
| Market Morning | 6 | striped stalls, bunting, one opinionated cat |
| Forest Clearing | 7 | pines, toadstools, a very awake owl |
| Workshop Yard | 8 | crates, barrels, a runaway kite |
| Night Street | 9 | lit windows and small changes in the dark |

Every postcard is a scene graph of painted objects. The twin is the same
graph with a handful of declared mutations — something vanished, a colour
changed, something moved, turned around, grew, shrank, changed count, or a
light toggled — spaced apart so markers never overlap. That makes every
difference generated, located and provable: the game knows exactly where
each one is, and a logic test over 5 scenes × 300 seeds confirms the
difference count is exact, every difference is clickable, and nothing else
in the graph changed.

## How to play

- Click a difference on either postcard. A ring and a check mark it on
  **both** cards, and the counter shows how many remain.
- Arrow keys move the dashed ring (Tab switches card), Enter marks it.
- **H** for a hint (−120 points, 12 s cooldown), **Z** for a magnifying
  lens that follows your pointer, **M** for sound, **Esc** for scenes.
- Score: 250 per find, −60 per mistake, −120 per hint, −2 per second.
  Clear a scene for a star rating; best scores are kept per scene.
- Replay any scene with a new seed for a fresh set of differences.

All art is drawn with canvas paths at runtime and all sound is generated
WebAudio — no image assets, no fonts, no network requests. It plays
offline from static files: serve `game/` with any static server, or run
`node serve.ts` and open http://localhost:8080.

## Layout

- `game/` — the playable game (`index.html`, `style.css`, `src/main.js`,
  `src/scenes.js`, `src/rng.js`)
- `main.ts` — the hand-in program: copies `game/` and `screenshots/` to
  the output directory and writes `dossier.json`
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged
- `screenshots/` — four real renders of the game in staged states
  (`?shot=cover|zoom|clear|levels&seed=7`)

Built for the make.fun bounty
[Make the best spot the difference game](https://make.fun/bounty/best-spot-the-difference-game-20261216-0400).
MIT licensed.
