# KESTREL DRIFT — Chart of the Ember Reach

[![make.fun](https://make.fun/c/best-space-exploration-game-20261204-1200)](https://make.fun/c/best-space-exploration-game-20261204-1200)

A complete, original 2D space exploration game for the make.fun
[best space exploration game bounty](https://make.fun/c/best-space-exploration-game-20261204-1200).
No build step, no network requests, no libraries — plain static files under `game/`.

## The game

You fly the survey skiff **Kestrel** through the Ember Reach. Seven worlds wait out
there — chart them all, then dock at **Harborlight Station** before the return
window closes.

- **Fuel is a decision.** Every burn costs fuel; every detour costs time. Plan your
  burns — the skiff drifts, it never stops on its own.
- **The asteroid belt** between the inner worlds and the Outer Dark is full of rocks.
  A hit costs hull and knocks you off course.
- **Survey pays, and it changes the ship.** Cryo-ice from Veyl refines into fuel, the
  resonant crystal of Kharis doubles your scanner, the Cartographer's Relic on Aurel
  gives back lost time, and Solenne's helium ring lets you scoop fuel inside it.
- **Harborlight Station** sells fuel and hull repairs for credits — dock there when
  you are running low, and dock there at the end to bring the chart home.

Win: chart all 7 worlds and dock at Harborlight. Lose: stranded out of fuel, hull
destroyed in the belt, or the return window runs out.

## How to play

Serve `game/` with any static server (`node serve.ts`, then open
http://localhost:8080) and play in desktop Chrome.

| Key | Action |
| --- | ------ |
| WASD / arrow keys | Thrust (the skiff drifts — plan your burns) |
| E (hold) | Survey the nearest world / dock at Harborlight |
| Q | Scan pulse — reveals hidden worlds |
| F | Buy fuel at Harborlight (docked) |
| R | Repair hull at Harborlight (docked) / restart after a run ends |
| P | Pause |
| M | Mute |
| Enter / click | Launch / confirm |

## Files

- `game/index.html` — the page; `game/src/main.js` — boot and fixed-step loop
- `game/src/config.js` — tuning, palette, the seven worlds
- `game/src/random.js` — seeded generator (one seed, one Reach)
- `game/src/galaxy.js` — stars, station, worlds, belt
- `game/src/ship.js` — thrust, drift, fuel, hull
- `game/src/hazards.js` — the asteroid belt
- `game/src/survey.js` — scan, survey, discovery log, station trade
- `game/src/state.js` — screens, clock, credits, score, win/lose
- `game/src/render.js` — canvas, HUD, minimap, screens
- `game/src/input.js` — keyboard and mouse
- `game/src/audio.js` — synthesised WebAudio sounds
- `game/src/shots.js` — autopilot and staged screenshot scenes
- `main.ts` — the hand-in program (copies `game/` + `screenshots/` to `/output`,
  writes `dossier.json` with the vendored make.fun library)

## License

MIT — see `LICENSE`.
