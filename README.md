# FARLIGHT — Deep Survey

[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/czs200000/space-exploration-game-20261205/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/czs200000/space-exploration-game-20261205/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

An original 2D space exploration game, built for the
[make.fun "Make the best space exploration game" bounty](https://make.fun/bounty/best-space-exploration-game-20261204-1200).

## The game

You pilot the surveyor **Farlight** on a 10-sol charter in the Ember sector.
Scan planets, anomalies, derelicts and ruins, bank survey credits, and mind
your fuel and the clock. The deep field pays best — but it is a long burn home.

- **Fuel and time are the decisions.** Thrust burns fuel; the mission clock
  runs 10 sols. Scoop fuel from Ember Prime (and mind the heat), refuel at
  depots, or call a rescue tug when stranded — 150 cr and 1 sol.
- **Discoveries change the next move.** Anomalies reveal hidden deep-field
  sites, derelicts carry salvageable fuel, ruins draw the Charter's attention.
- **The map rewards going further.** Bodies far from Port Meridian pay a
  1.5× deep-field bonus.
- **Hazards:** asteroid belts, solar flares, and the star's own heat.

## Controls

| Input | Action |
| --- | --- |
| WASD / arrows | Thrust (burns fuel) |
| Click the map | Autopilot waypoint |
| E or the SCAN button | Survey a body in scan range |
| Space | Brake |
| P | Pause |
| R | Call a rescue tug when out of fuel |

## Play it

Serve `game/` with any static HTTP server and open `index.html` in desktop
Chrome — no build step, no network requests, all art drawn in code:

```sh
node serve.ts
# open http://localhost:8080
```

## Layout

- `game/index.html` — page shell, HUD panels, screens
- `game/styles.css` — the surveyor's teal-and-amber interface
- `game/src/config.js` — every tuning number
- `game/src/random.js` — seeded RNG (the sector never changes)
- `game/src/sector.js` — star, planets, sites, depots, asteroids
- `game/src/ship.js` — thrust, drift, fuel, hull, scooping, rescue
- `game/src/scan.js` — scanning, discoveries, the survey log
- `game/src/render.js` — canvas drawing: starfield, planets, ship, minimap
- `game/src/input.js` — keyboard and mouse
- `game/src/hud.js` — HUD bars, scan button, log panel
- `game/src/demo.js` — attract-mode presets (`?demo=cover|deep|depot|end`)
- `game/src/main.js` — game loop and state machine
- `main.ts` — the make.fun hand-in program (Node 22, stdlib only)
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged

## License

MIT — see [LICENSE](LICENSE).
