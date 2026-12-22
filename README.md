# Comet Cove Kart Cup

[![make.fun bounty](https://make.fun/badge/best-kart-racer-game-20261222-1600.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600)
[![rank](https://make.fun/badge/best-kart-racer-game-20261222-1600/Ya-KARAS/makefun-comet-cove-kart/rank.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600)
[![reward](https://make.fun/badge/best-kart-racer-game-20261222-1600/Ya-KARAS/makefun-comet-cove-kart/reward.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600)

An original top-down kart racer for the desktop browser, built for the
[make.fun kart racer bounty](https://make.fun/bounty/best-kart-racer-game-20261222-1600).
Eight karts line up on a lagoon circuit with a hairpin, an S-bend, boost
pads and a sandy shortcut. Three laps, item boxes that hand trailing racers
stronger comebacks (Comet Boost, Bubble Shield, Ink Slick), drift boosts,
a live lap counter, standings and a minimap.

## Play

Serve `game/` with any static file server and open `index.html`, or open
`game/index.html` directly in desktop Chrome. No network requests, no build
step, no dependencies.

- WASD / arrow keys: drive
- SHIFT + steer: drift, release for a boost
- SPACE or click: use your item
- Hold the mouse: steer toward the pointer

## Layout

- `game/index.html` — page shell
- `game/src/track.js` — circuit spline, item rows, boost pads
- `game/src/karts.js` — kart physics, drift, rival AI
- `game/src/items.js` — item boxes and effects
- `game/src/render.js` — lagoon, karts, HUD, minimap
- `game/src/main.js` — race state, input, camera, sound
- `main.ts` — hand-in program (Node 22): copies `game/` and `screenshots/`
  to `/output` and writes `dossier.json` via `vendor/makefun-game.ts`

MIT licensed; see `LICENSE`.
