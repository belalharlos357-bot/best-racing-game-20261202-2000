# APEX CHAIN GP — Chain the Apexes, Burn the Chain, Outrun Your Ghost · Golden Apex · Sea Bridge / Volcano / Snowline Circuits · 4-Tier Cars · Photo Finishes

[![make.fun · best-racing-game-20261202-2000](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![rank](https://make.fun/badge/best-racing-game-20261202-2000/belalharlos357-bot/best-racing-game-20261202-2000/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![reward](https://make.fun/badge/best-racing-game-20261202-2000/belalharlos357-bot/best-racing-game-20261202-2000/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)



Make.fun bounty: [best-racing-game-20261202-2000](https://make.fun/bounty/best-racing-game-20261202-2000?ref=wh5aaqez)

## Chain the apexes. Burn the chain. Outrun your ghost.

APEX CHAIN GP is a pseudo-3D grand-prix racer built around one signature system: clip apexes in a row to stack the APEX CHAIN multiplier, hunt each lap's rotating GOLDEN APEX for double chain, then BURN the chain (C) for a burst that bends your live ghost delta. Your best lap replays beside you as a translucent ghost from lap two. Sculpted parallax landmarks — a suspension bridge over the bay, a smoking volcano, snowline peaks, cliff coasts — make every circuit read at a glance, while tyre-heat windows, brake-heat boost, slipstream tows and a sixteen-car pack that stays within seconds keep every finish a photo-finish threat.

## What is in the game

- **12 tracks, 179 apex corners** — Azure Coast GP, Neon District, Alpine Pass, Desert Mirage, Rainforest Loop, Harbor Fog Circuit, Canyon Sprint, Aurora Finale, Sakura Sprint, Volcano Ridge, Old Town GP, Tidewater Loop. Each is a hand-authored section list compiled into a segment road with its own scenery, home weather, difficulty and medal pars.
- **12 cars in 12 classes, 4 handling tiers, 12 silhouettes** — CLUB / PRO / APEX / HYPER tiers steer sharper and burn hotter as they rise: Kestrel GT, Wasp Formula, Mammoth V8, Pico Hatch, Serpent Proto, Nomad Rally, Halcyon Hyper, Baron Classic, Volt E-GT, Sable Drift, Longhaul Endurance, Cinder Buggy.
- **16-car grid** — you plus 15 named rivals, each with a car, a pace and a driving style.
- **5 modes** — Grand Prix, Time Trial (house ghost, 36 medal pars), Drift Attack, Knockout, Heat Run (tyre-window + brake-boost scoring).
- **4 cups × 5 races** — Ember, Frost, Tempest and Apex cups with championship points and podiums.
- **24 parts** — engine, tires, nitro, aero, brakes and cooling, four levels each. Cooling widens the tyre window.
- **36 feats** — from Lights Out to By A Whisker (win a photo finish under 0.2 s).
- **6 weathers** — Clear Day, Ember Dusk, Neon Night, Monsoon Rain, Harbor Fog, Alpine Snow, all with real grip and visibility effects.
- **APEX CHAIN** — consecutive apex hits stack a multiplier (meter, grip and score all scale); each lap one golden apex pays double; burn a ×3+ chain for a burst. Chain state bends the ghost delta live.
- **Heat systems** — tyre-heat window (+5% grip inside the band), brake-heat boost (bank heat braking, spend it accelerating), five-light launch with reaction timing and jump-start penalties, photo-finish detection, slipstream tow, braking boards at 3-2-1, handbrake drift chains ×1–×5, nitro, off-road slowdown, contact bumps, near misses.
- **Ghost Rival** — your best lap sampled every 0.1 s and replayed from the next lap with a live delta; Time Trial races a house ghost pre-recorded by the bot pilot.

## Controls

- Arrow keys or WASD: steer, accelerate, brake
- Space or Z: nitro · Shift or X: handbrake (drift) · C: burn APEX CHAIN (×3+)
- Enter: confirm · Esc: back / pause · 1–5: pick a mode · H: help · G: garage · M: mute
- Mouse: click menus; hold to steer toward the pointer

Progress (credits, cars, parts, feats, cups, medals) persists in `localStorage`.

## Run it

Open `game/index.html` in a desktop browser, or serve the folder:

```bash
node serve.ts        # then open http://127.0.0.1:8080
```

## Verify it

```bash
node tools/bot-test.mjs   # 84 assertions: GP win beating v3, APEX CHAIN x5/3 burns/3 golden, TT gold 12/12,
                          # heat systems, drift, knockout, cup, weather pace, determinism
node tools/shoot.mjs      # re-shoots the 4 staged screenshots + a smoke frame
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts   # builds the dossier
```

## Layout

- `game/` — the static game (`index.html`, `style.css`, `src/*.js`: random, weather, tracks, cars, progression, race, bot, effects, audio, input, render, screens, shots, main)
- `main.ts` — make.fun hand-in entrypoint: builds `dossier.json` from `game/` and `screenshots/`
- `serve.ts` — tiny static server for local play
- `tools/` — bot test harness and screenshot shooter
- `screenshots/` — four staged evidence shots (cover, title, drift, finish)
- `vendor/` — the make.fun dossier library from the competition kit
