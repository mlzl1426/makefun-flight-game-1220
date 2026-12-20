# THERMAL RIDGE — ride canyon updrafts to climb engineless, 14 sorties, fuel + stall discipline, dusk storm landings

[![make.fun](https://make.fun/badge/best-flight-game-20261220-1200.svg)](https://make.fun/bounty/best-flight-game-20261220-1200)
[![rank](https://make.fun/badge/best-flight-game-20261220-1200/mlzl1426/makefun-flight-game-1220/rank.svg)](https://make.fun/bounty/best-flight-game-20261220-1200/leaderboard)
[![reward](https://make.fun/badge/best-flight-game-20261220-1200/mlzl1426/makefun-flight-game-1220/reward.svg)](https://make.fun/bounty/best-flight-game-20261220-1200)

A thermal-soaring flight game for the browser. Fuel is scarce, so the way up is
free: find a gold spiral of rising air over the canyon, the redwall or the snowline,
circle inside it with the birds, and let the variometer sing while the island falls
away beneath you. Then spend that height on gate chains, dead-stick arrivals and
storm landings at Ridge Field.

## The island and the sorties

One hand-shaped island — carved canyon, harbour coast, pine shelves, eastern snow
range, a single lit runway — rendered as a flat-shaded heightfield from the same
analytic function that decides collisions. Fourteen sorties mix four objective kinds
(gate chains, thermal climbs, precision landings, storm runs) across dawn, midday,
dusk and storm, each with tight fuel and a par time for gold/silver/bronze medals.

## Flying

- **WASD / arrows** pitch and roll (or hold the mouse off-centre to steer)
- **Shift / Ctrl** throttle, **Space** airbrake
- **R** refly, **M** mission board
- Slow flight stalls: the nose drops, the horn sounds, speed is life
- Thermals lift hardest at the core; the variometer panel glows gold inside one
- Land gently, aligned, on the strip — or walk away from a rough field

## Structure

Static files under `game/`, no build step, no network. Source split by job:
`flight-model.js` (energy, stall, fuel, damage), `terrain.js` (island + thermals),
`missions.js` (14 sorties, palettes, weather), `render-world.js` (chase-camera 3D),
`render-plane.js` (the aircraft), `hud.js` (lit instruments, board, debrief),
`audio.js` (procedural engine/wind/variometer), `input.js`, `shots.js`, `main.js`.

MIT licensed. Built for the make.fun best flight game bounty.
