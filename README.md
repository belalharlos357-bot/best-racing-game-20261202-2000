# APEX CHAIN GP — Chain the Apexes, Brake on the Line, Steal the Tow, Outrun Your Ghost · Braking Line · Tow Chain · Headlight Beams · Sand Sectors · Twilight Harbor · Golden Apex · 4-Tier Cars · Photo Finishes

[![make.fun · best-racing-game-20261202-2000](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![rank](https://make.fun/badge/best-racing-game-20261202-2000/belalharlos357-bot/best-racing-game-20261202-2000/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![reward](https://make.fun/badge/best-racing-game-20261202-2000/belalharlos357-bot/best-racing-game-20261202-2000/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)



Make.fun bounty: [best-racing-game-20261202-2000](https://make.fun/bounty/best-racing-game-20261202-2000?ref=wh5aaqez)

## Chain the apexes. Brake on the line. Burn the chain. Outrun your ghost.

APEX CHAIN GP is a pseudo-3D grand-prix racer built around two linked systems: the **BRAKING LINE** paints every hard corner's braking zone onto the road — an amber strip sweeping from the outside to the apex, 3-2-1 brake boards counting down, a red bar at the brake point — and braking on that line charges a BRAKE LINE HIT that pays out when you clip the apex. Clip apexes in a row to stack the APEX CHAIN multiplier, hunt each lap's rotating GOLDEN APEX for double chain, then BURN the chain (C) for a burst that bends your live ghost delta. Your best lap replays beside you as a translucent ghost from lap two. Sculpted parallax landmarks — a suspension bridge over the bay, a smoking volcano, snowline peaks, cliff coasts — make every circuit read at a glance, while tyre-heat windows, brake-heat boost, slipstream tows and a sixteen-car pack that stays within seconds keep every finish a photo-finish threat.

## What is in the game

- **12 tracks, 179 apex corners** — Azure Coast GP, Neon District, Alpine Pass, Desert Mirage, Rainforest Loop, Twilight Harbor, Canyon Sprint, Aurora Finale, Sakura Sprint, Volcano Ridge, Old Town GP, Tidewater Loop. Each is a hand-authored section list compiled into a segment road with its own scenery, home weather, difficulty and medal pars.
- **12 cars in 12 classes, 4 handling tiers, 12 silhouettes** — CLUB / PRO / APEX / HYPER tiers steer sharper and burn hotter as they rise: Kestrel GT, Wasp Formula, Mammoth V8, Pico Hatch, Serpent Proto, Nomad Rally, Halcyon Hyper, Baron Classic, Volt E-GT, Sable Drift, Longhaul Endurance, Cinder Buggy.
- **16-car grid** — you plus 15 named rivals, each with a car, a pace and a driving style.
- **5 modes** — Grand Prix, Time Trial (house ghost, 36 medal pars), Drift Attack, Knockout, Heat Run (tyre-window + brake-boost scoring).
- **4 cups × 5 races** — Ember, Frost, Tempest and Apex cups with championship points and podiums.
- **24 parts** — engine, tires, nitro, aero, brakes and cooling, four levels each. Cooling widens the tyre window.
- **36 feats** — from Lights Out to By A Whisker (win a photo finish under 0.2 s).
- **6 weathers** — Clear Day, Ember Dusk, Neon Night, Monsoon Rain, Harbor Fog, Alpine Snow, all with real grip and visibility effects.
- **APEX CHAIN** — consecutive apex hits stack a multiplier (meter, grip and score all scale); each lap one golden apex pays double; burn a ×3+ chain for a burst. Chain state bends the ghost delta live.
- **BRAKING LINE** — every corner at curve ≥3.0 gets a painted braking zone: an amber-to-orange strip sweeping outside-to-apex, a red brake-point bar, 3-2-1 boards on the hardest corners (board 1 flashes BRAKE), a live HUD cue (BRAKE POINT Nm / BRAKE NOW! / ON THE BRAKE LINE) and an orange minimap marker. Braking inside the zone charges the hit; clipping the apex cashes it for a stronger apex pulse, meter and Heat points. The bot pilot drives the same line — it is a skill system, not decoration.
- **TOW CHAIN** — hold a slipstream for 0.35 s to arm it, then pass: a TOW PASS refills nitro, holds your APEX CHAIN timer, banks tow charge that fattens your next chain burn, and steals the passed rival's nitro and tow for 3.5 s. The 16-car pack stays within seconds, so the tow is always live.
- **HEADLIGHT BEAMS** — Ember Dusk, Neon Night and Harbor Fog run headlights: twin beams light the road ahead, the braking line charges 35% faster in the beam and apex tolerance widens. Beam brake hits are counted on the race report.
- **SAND SECTORS** — Desert Mirage runs 60 sand segments around its apexes: corner grip drops, wide cars bog in the sand trap, and drifting on sand pays +40%. Rally and buggy cars shrug the trap off.
- **Heat systems** — tyre-heat window (+5% grip inside the band), brake-heat boost (bank heat braking, spend it accelerating), five-light launch with reaction timing and jump-start penalties, photo-finish detection, handbrake drift chains ×1–×5, nitro, off-road slowdown, contact bumps, near misses.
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
node tools/bot-test.mjs   # 103 assertions: GP win beating v4 CHAIN (67.8s, margin 1.26s), APEX CHAIN x7/7 burns/3 golden,
                          # braking-line data/paint/hits, TT gold 12/12 (Azure 21.58), Drift 47,141, Heat 17,916, determinism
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
