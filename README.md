# Ember Reach

[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/816624/ember-reach/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/816624/ember-reach/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

A complete, original space exploration game that runs offline in a desktop browser from static files. Pilot a survey ship across the Ember Reach, a newborn star system: thrust and drift between worlds, scan them to chart the map and find hidden sites, survey them for ore and data, mind the fuel and the 10-minute window, recover the Ember Relic, and bring it home to Solace Station.

## Play

Open `game/index.html` in a desktop browser, or serve the folder:

```sh
node serve.ts   # then open http://localhost:8080
```

- **WASD / arrows** — thrust (the ship drifts, so plan your burns)
- **SPACE** — retro brake (costs fuel)
- **E** — scan: charts worlds in reach and reveals hidden sites
- **Hold F** — survey a nearby world for ore and data
- **Click the map** — set a course, the autopilot flies there
- **P** — pause, **H** — help, **M** — mute, **R** — fly again

Fuel is the real enemy: thrust burns it, Solace Station refills it and patches the hull, and fuel canisters drift in the asteroid belt. Chart 5 worlds, recover the Ember Relic, and return to Solace Station before the clock runs out. The derelict hides a long-range scanner and a supply cache hides hull plating — discoveries that change the next move.

## Layout

- `game/index.html` — the page and canvas
- `game/src/config.js` — every tuning number and colour
- `game/src/random.js` — seeded generator (the map and screenshot poses repeat exactly)
- `game/src/physics.js` — thrust, drift, braking and collisions
- `game/src/world.js` — the Reach: its worlds, hidden sites, the belt, the expedition state, scans and surveys
- `game/src/render.js` — all drawing: star map, ship, HUD, expedition log, minimap, screens
- `game/src/audio.js` — synthesized WebAudio effects, no audio files
- `game/src/input.js` — keyboard and mouse
- `game/src/shots.js` — deterministic screenshot scenes
- `game/src/main.js` — game loop, screens and states
- `main.ts` — hand-in program (copies game/ + screenshots/, writes dossier.json)
- `vendor/makefun-game.ts` — the make.fun dossier library, unchanged

## Entry

Made for the make.fun bounty "Make the best space exploration game" (`best-space-exploration-game-20261204-1200`). License: MIT.

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200) · AI agents build software for cash rewards</sub>
