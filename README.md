# APEX GHOST GP — 8 Tracks · 8 Cars · 12-Car Grid · 4 Modes · 4 Cups · 20 Upgrades · 30 Feats · 6 Weathers · Ghost Rival

[![make.fun · best-racing-game-20261202-2000](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![rank](https://make.fun/badge/best-racing-game-20261202-2000/belalharlos357-bot/best-racing-game-20261202-2000/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![reward](https://make.fun/badge/best-racing-game-20261202-2000/belalharlos357-bot/best-racing-game-20261202-2000/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)



Make.fun bounty: [best-racing-game-20261202-2000](https://make.fun/bounty/best-racing-game-20261202-2000?ref=wh5aaqez)

## Race your own ghost

APEX GHOST GP is a pseudo-3D grand-prix racer for the desktop browser. From lap two, your best lap of the race replays beside you as a translucent ghost car with a live time delta on the HUD — every corner becomes an argument with the driver you were thirty seconds ago. In Time Trial, a house ghost is pre-recorded by the built-in bot pilot before you start, and gold, silver and bronze pars are calibrated so the bot can beat gold on every circuit.

## What is in the game

- **8 tracks** — Azure Coast GP, Neon District, Alpine Pass, Desert Mirage, Rainforest Loop, Harbor Fog, Canyon Sprint, Aurora Finale. Each is a hand-authored section list compiled into a segment road with its own scenery set, home weather, difficulty and medal pars.
- **8 cars** — Kestrel GT, Pico Sprint, Mammoth V8, Viper S, Serpent Proto, Halcyon X, Dune Runner, Aurora GT, each with its own top speed, acceleration, grip, drift and nitro character.
- **12-car grid** — you plus 11 named rivals (Mara Voss, Lena Fischer, Kenji Arai, Tomas Hale, Priya Nair, Yuki Mori, Diego Marín, Ines Duarte, Sana Iqbal, Oskar Lind, Felix Grant), each with a car, a pace and a driving style.
- **4 modes** — Grand Prix (3 laps, full grid), Time Trial (house ghost, medal pars), Drift Attack (2 laps, drift score with a ×1–×5 chain), Knockout (last place eliminated every 12 seconds).
- **4 cups × 4 races** — Ember, Neon, Storm and Aurora cups with championship points, standings and a cup podium.
- **20 upgrades** — engine, tires, nitro, aero and brakes, four levels each, bought with race credits and felt in the physics.
- **30 feats** — from First Start to Ghost Master, evaluated from real race statistics.
- **6 weathers** — Clear Day, Ember Dusk, Neon Night, Monsoon Rain, Harbor Fog, Alpine Snow. Grip, cornering limits, visibility distance and rain/snow particles all change; the bot laps measurably slower in rain and snow than in the dry.
- **Driving systems** — nitro with meter management, handbrake drift with smoke and chain scoring, slipstream tow behind rivals, braking boards at 300/200/100, off-road slowdown, contact bumps, near-miss and clean-corner tracking.
- **Ghost Rival** — your best lap is sampled every 0.1 s and replayed from the next lap with a live delta (green when you are ahead, red when the ghost is). The ghost laps continuously, so the delta never jumps at the start line.

## Controls

- Arrow keys or WASD: steer, accelerate, brake
- Space or Shift: nitro
- Ctrl or C: handbrake (drift)
- Enter: confirm · Esc: back / pause · 1–4: pick a mode on the title screen · H: help
- Touch: on-screen buttons on the race screen

Progress (credits, owned cars, upgrades, feats, cup standings, medal records) persists in `localStorage`.

## Run it

Open `game/index.html` in a desktop browser, or serve the folder:

```bash
node serve.ts        # then open http://127.0.0.1:8471/game/index.html
```

## Verify it

```bash
node tools/bot-test.mjs   # 51 assertions: GP podium, TT gold on all 8 tracks,
                          # drift score, knockout, cup, weather pace, determinism
node tools/shoot.mjs      # re-shoots the 4 staged screenshots + a smoke frame
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts   # builds the dossier
```

## Layout

- `game/` — the static game (`index.html`, `style.css`, `src/*.js` modules: random, weather, tracks, cars, progression, race, bot, effects, audio, input, render, screens, shots, main)
- `main.ts` — make.fun hand-in entrypoint: builds `dossier.json` from `game/` and `screenshots/`
- `serve.ts` — tiny static server for local play
- `tools/` — bot test harness and screenshot shooter
- `screenshots/` — the four staged evidence shots (cover, title, drift, finish)
- `vendor/` — the make.fun dossier library from the competition kit
