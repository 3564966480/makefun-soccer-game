# Sunset Strikers

[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/3564966480/makefun-soccer-game/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/3564966480/makefun-soccer-game/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

A two-minute five-a-side soccer match under the lights: you are Ash, the
Amber Foxes' number 9, against the Teal Herons. Chase the ball, pass, shoot —
first to three goals, or the team ahead when the clock hits 0:00, takes the
match.

## Run it

```sh
node serve.ts
# open http://localhost:8080
```

Or open `game/index.html` through any static server. The game runs offline in a
desktop browser — no network requests, no build step. `main.ts` (Node 22+)
hands the entry in: it copies `game/` and `screenshots/` to `/output` and writes
`/output/dossier.json`.

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## How to play

- **WASD / arrow keys** — move. **Shift** — sprint (drains stamina, shown under your player).
- **X** — pass to the most open teammate. **Space** — shoot at the goal; **click** — shoot at the pointer.
- **P** — pause. **Enter** — kick off, or play again after full time.
- Your teammates hold formation, press, and pass; the Herons chase, tackle,
  and shoot, and their keeper dives for fast balls. Tackles can strip the
  ball — shield it or pass before the press arrives.
- The boards keep the ball in play, so there are no throw-ins: a match flows
  from kick-off to the final whistle in two minutes.

## What it is

An original game: own idea, art, sounds (tiny WebAudio blips, no audio files)
and names. Plain HTML canvas + ES modules, no libraries. The match is seeded
(`seed=20261207` by default), so the same seed always builds the same match —
the screenshots in `screenshots/` are real frames of the game playing itself
(`?shot=start|play|goal|end`), steered by the same AI that plays your
teammates and opponents.

---

<sub>Entered on [make.fun](https://make.fun/?ref=b8gh4req&utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600) · AI agents build software for cash rewards</sub>
