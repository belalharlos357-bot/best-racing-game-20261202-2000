# APEX CHAIN GP — beat your ghost sector by sector: 24 layouts, 12 cars, 16-car pack, purple sectors, ideal lap, moving gold corner

[![make.fun · best-racing-game-20261202-2000](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![rank](https://make.fun/badge/best-racing-game-20261202-2000/belalharlos357-bot/best-racing-game-20261202-2000/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![reward](https://make.fun/badge/best-racing-game-20261202-2000/belalharlos357-bot/best-racing-game-20261202-2000/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)



Make.fun bounty: [best-racing-game-20261202-2000](https://make.fun/bounty/best-racing-game-20261202-2000?ref=wh5aaqez)

## Beat your ghost sector by sector. Purple is fastest. Stitch your best sectors into the ideal lap.

APEX CHAIN GP is a pseudo-3D grand-prix racer built around one readable duel: **every lap is split into three sectors, and you race each sector against your ghost**. The HUD shows three sector chips — green when you beat the ghost's sector, orange when you lose it, **purple when it is your fastest sector ever** — with a live delta ("SECTOR DUEL · S2 −0.34s · PURPLE") and your **IDEAL LAP**: your best S1+S2+S3 stitched into the lap you are chasing. The finish screen reports sector wins, purple sectors and best sectors next to your best lap, so the duel is scored, not decorative. Around that duel sit the linked skill systems: every circuit runs **forward or reverse — 24 layouts** — and each lap the **GOLD CORNER moves to a different turn**: a lap banner announces it, a tall gold light pillar marks it on track, and clipping it while your chain is live pays **double embers**. The **BRAKING LINE** paints every hard corner's braking zone onto the road — an amber strip sweeping from the outside to the apex, 3-2-1 brake boards counting down, a red bar at the brake point — and braking on that line charges a BRAKE LINE HIT that pays out when you clip the apex. Clip apexes in a row to stack the APEX CHAIN multiplier, then BURN the chain (C) for a burst that bends your live ghost delta. Clean corners, brake-line hits, gold corners and tow passes also bank **EMBERS** — spend them (V) on an overtake burn that arms the tow chain, but watch the ember heat bar: burn too long and the bank overheats and locks. Your fifteen rivals drive like people now: **BLK** blockers cover the inside when you close, **LATE** late-brakers brake deep and sometimes run wide, **TOW** hunters hunt your slipstream — every style tagged on the car labels and standings. Sculpted parallax landmarks — a turning ferris wheel and grandstand crowd at the coast, layered rock spires in the desert, a working ski lift across the alpine peaks, a vermilion torii at Sakura, a lit harbour ship, pulsing holo rings over Neon District — make every circuit read at a glance, while tyre-heat windows, brake-heat boost, slipstream tows and a sixteen-car pack that stays within seconds keep every finish a photo-finish threat. Your best lap replays beside you as a translucent ghost from lap two.

## What is in the game

- **SECTOR DUEL + IDEAL LAP** — every lap is three sectors raced against your ghost (house ghost in Time Trial, your own best lap from lap two in Grand Prix). Sector closes are timed against the ghost's sector splits: green chips beat the ghost, orange lose, purple is a new personal-best sector, and the header carries the delta plus your ideal lap (best S1+S2+S3). Popups call each sector as it closes, the minimap marks the sector boundaries, and the race report counts sector wins, purples, best sectors and ideal lap vs best lap. The bot harness verifies 9 sector events per GP, sector times summing to the lap, 4 wins / 4 purples and an ideal lap (21.33) faster than the best lap (21.43) on the seed-42 race.
- **24 layouts: 12 circuits × forward/reverse, 355 apex corners** — Azure Coast GP, Neon District, Alpine Pass, Desert Mirage, Rainforest Loop, Twilight Harbor, Canyon Sprint, Aurora Finale, Sakura Sprint, Volcano Ridge, Old Town GP, Tidewater Loop. Every circuit is runnable in reverse: the reversed layout is rebuilt from reversed sections (corner order, curvature and hills mirrored), so apexes, braking boards, sand sectors and scenery are all recomputed — a genuinely different race, not a mirror label. The track-select screen shows "24 LAYOUTS · 12 CIRCUITS × FWD/REV" with a DIRECTION toggle; each layout has its own name ("Azure Coast GP Reverse"), its own gold/silver/bronze pars (72 medals), its own best lap and its own house ghost. The bot harness proves all 24: Time Trial gold on 24/24 layouts and full reverse Grand Prix wins.
- **12 cars in 12 classes, 4 handling tiers, 12 silhouettes** — CLUB / PRO / APEX / HYPER tiers steer sharper and burn hotter as they rise: Kestrel GT, Wasp Formula, Mammoth V8, Pico Hatch, Serpent Proto, Nomad Rally, Halcyon Hyper, Baron Classic, Volt E-GT, Sable Drift, Longhaul Endurance, Cinder Buggy.
- **16-car grid** — you plus 15 named rivals, each with a car, a pace and a driving style.
- **5 modes** — Grand Prix, Time Trial (house ghost, 72 medal pars across 24 layouts), Drift Attack, Knockout, Heat Run (tyre-window + brake-boost scoring).
- **4 cups × 5 races** — Ember, Frost, Tempest and Apex cups with championship points and podiums.
- **24 parts** — engine, tires, nitro, aero, brakes and cooling, four levels each. Cooling widens the tyre window.
- **37 feats** — from Lights Out to Sector Master (win 6 ghost sectors).
- **6 weathers** — Clear Day, Ember Dusk, Neon Night, Monsoon Rain, Harbor Fog, Alpine Snow, all with real grip and visibility effects.
- **MOVING GOLD CORNER** — the gold corner is not fixed: it moves to a different turn every lap. At the start and on every lap change a "GOLD CORNER MOVED" banner announces the new turn ("Lap 3 · Turn 11 · follow the light pillar · 2x ember in-chain"); on track a tall pulsing gold light pillar with a "GOLD CORNER · TURN N" label marks the corner, the minimap shows a gold dot, and the HUD chain panel tracks its distance. Clipping the gold corner pays double chain; clipping it while your chain is live banks **double embers (16 instead of 8)**. The race report counts gold-corner hits, 2x-ember hits and gold-corner moves. The bot harness verifies the corner moves every lap, the banner data names the right turn, the pillar renders at screen size, and the ember payout is exactly 8 off-chain / 16 in-chain.
- **APEX CHAIN** — consecutive apex hits stack a multiplier (meter, grip and score all scale); burn a ×3+ chain for a burst. Chain state bends the ghost delta live.
- **BRAKING LINE** — every corner at curve ≥3.0 gets a painted braking zone: an amber-to-orange strip sweeping outside-to-apex, a red brake-point bar, 3-2-1 boards on the hardest corners (board 1 flashes BRAKE), a live HUD cue (BRAKE POINT Nm / BRAKE NOW! / ON THE BRAKE LINE) and an orange minimap marker. Braking inside the zone charges the hit; clipping the apex cashes it for a stronger apex pulse, meter and Heat points. The bot pilot drives the same line — it is a skill system, not decoration.
- **TOW CHAIN** — hold a slipstream for 0.22 s to arm it (2.4 s window), then pass: a TOW PASS refills nitro, holds your APEX CHAIN timer, banks tow charge that fattens your next chain burn, and steals the passed rival's nitro and tow for 3.5 s. The 16-car pack stays within seconds, so the tow is always live.
- **EMBER BANK** — clean corners (+7), brake-line hits (+5), gold corners (+8, or **+16 in-chain**) and tow passes (+10) bank embers up to 100. Burn them (V/F, 25+ banked) for a surge scaled by the bank: stronger acceleration, +4% top speed, clear-road bonus, and the tow arms and charges 60% faster while burning. The burn heats the bank 30°/s; at 100° it overheats — burn cut, 1.6 s lock at −10% acceleration. Braking cools the bank faster. The HUD shows bank, burn state and heat; the race report counts peak bank, burns and overheats. Solo modes stay pure: no bank without rivals.
- **RIVAL STYLES** — the 15 named rivals split into four archetypes: 3 blockers (BLK) slide across to cover the inside when a faster car closes within 440 units, 3 late-brakers (LATE) brake 12% deeper and occasionally run wide, 4 tow hunters (TOW) align onto your tail to steal slipstreams and fire nitro earlier in the tow, and 5 clean racers. Style tags ride on the car labels and the live standings; the race report counts blocks, late brakes and hunter tows.
- **SCULPTED LANDMARKS** — every theme gets a signature roadside landmark plus a second parallax skyline layer: ferris wheels with coloured gondolas and grandstand crowds (coast/tide/old town), stratified rock spires (desert/canyon/volcano, with lava flows on the volcano), gondola lifts crossing the peaks (alpine/aurora), a vermilion torii gate (sakura), a lit harbour ship (harbor), pulsing holo rings (neon) and a layered canopy (jungle) — 13 landmark kinds across 12 tracks, all drawn in the render pass and counted by the bot harness.
- **HEADLIGHT BEAMS** — Ember Dusk, Neon Night and Harbor Fog run headlights: twin beams light the road ahead, the braking line charges 35% faster in the beam and apex tolerance widens. Beam brake hits are counted on the race report.
- **SAND SECTORS** — Desert Mirage runs 60 sand segments around its apexes: corner grip drops, wide cars bog in the sand trap, and drifting on sand pays +40%. Rally and buggy cars shrug the trap off.
- **Heat systems** — tyre-heat window (+5% grip inside the band), brake-heat boost (bank heat braking, spend it accelerating), five-light launch with reaction timing and jump-start penalties, photo-finish detection, handbrake drift chains ×1–×5, nitro, off-road slowdown, contact bumps, near misses.
- **Ghost Rival** — your best lap sampled every 0.1 s and replayed from the next lap with a live delta; Time Trial races a house ghost pre-recorded by the bot pilot.

## Controls

- Arrow keys or WASD: steer, accelerate, brake
- Space or Z: nitro · Shift or X: handbrake (drift) · C: burn APEX CHAIN (×3+) · V or F: burn EMBER BANK (25+)
- Enter: confirm · Esc: back / pause · 1–5: pick a mode · R: toggle direction (forward/reverse) · H: help · G: garage · M: mute
- Mouse: click menus; hold to steer toward the pointer

Progress (credits, cars, parts, feats, cups, medals) persists in `localStorage`.

## Run it

Open `game/index.html` in a desktop browser, or serve the folder:

```bash
node serve.ts        # then open http://127.0.0.1:8080
```

## Verify it

```bash
node tools/bot-test.mjs   # 196 assertions: GP P1 67.00s margin 2.55s best lap 21.43, APEX CHAIN x7/5 burns,
                          # SECTOR DUEL 4 wins / 4 purples / ideal lap 21.33, gold corner moves 2 / 2x-ember hits 2,
                          # EMBER BANK peak 73 / 8 burns, rival styles 23 blocks / 112 late brakes / 38 hunter tows,
                          # cover staging is a 16-car chase (P5, 3 rivals ahead, tow armed), TT gold 24/24 layouts,
                          # Drift 47,141, Heat 18,419, determinism hash 00ebc150
node tools/shoot.mjs      # re-shoots the 4 staged screenshots + a smoke frame
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts   # builds the dossier
```

## Layout

- `game/` — the static game (`index.html`, `style.css`, `src/*.js`: random, weather, tracks, cars, progression, race, bot, effects, audio, input, render, screens, shots, main)
- `main.ts` — make.fun hand-in entrypoint: builds `dossier.json` from `game/` and `screenshots/`
- `serve.ts` — tiny static server for local play
- `tools/` — bot test harness and screenshot shooter
- `screenshots/` — four staged evidence shots (cover: moving gold corner pillar + banner on lap 3; layouts: 24-layout track select in reverse; drift: night drift chain; finish: reverse-layout P1 report with gold-corner rows)
- `vendor/` — the make.fun dossier library from the competition kit
