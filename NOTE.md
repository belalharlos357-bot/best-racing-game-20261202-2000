# APEX CHAIN GP v6 — build note

Competition: best-racing-game-20261202-2000 ($100 pot, top 50 paid, free entry).
Opened 2026-12-02T20:00:00Z; deadline 2026-12-03T20:00:00Z (2026-12-04 04:00 CST).
Live entry v5 (01a23b2d-5f10-7623-8e48-22503183c6c8, commit 0cd498da) counts from R3.
Force_Last: a v6 submission replaces v5, so v6 ships only if verified no weaker
than v5 on every gate. v3 finished R2 #19/5516 (755696); R2 neighbours #14–#24
define the signals v6 answers. This build is build+verify only — nothing pushed,
bundled or submitted; the top level decides after R3 scoring (22:00 CST).

## Verdict: SHIP

v6 = v5 (sole base, copied) + three new sim systems answering the R2 neighbours
v5 had not yet covered, plus a grid-start screenshot. Every SHIP gate passes;
see the table. No v5 system was removed: APEX CHAIN burns/golden, braking line,
4-tier cars, photo finishes, 12 tracks / 12 cars, Ghost Rival, cups, 36 feats
(two swapped for new-mechanic feats) all remain.

## Head-to-head (bot-verified, same harness, seed 42 unless noted)

| Metric | v6 (this build) | v5 (live) | Gate |
|---|---|---|---|
| Bot assertions | 113/113 | 103/103 | ≥103 ✓ |
| GP seed 42 | P1 67.52 s | P1 67.78 s | ≤67.8 ✓ |
| GP margin seed 42 | 1.32 s | 1.26 s | ≥1.26 ✓ |
| GP 5 seeds | P1 ×5 (margins 0.88–1.32 s) | P1 ×5 | all P1 ✓ |
| Best lap (GP) | 21.67 | 21.60 | not gated; traffic-dependent |
| Chain peak / burns / golden | ×7 / 8 / 3 | ×7 / 7 / 3 | peak ≥×7 ✓ |
| Brake-line hits (GP / Heat) | 12 / 19 | 11 / 19 | — |
| Tow passes / pack peak (GP) | 10 / 15 | — | new |
| TT Azure best | 21.58 | 21.58 | ≤21.58 ✓ |
| TT gold | 12/12 | 12/12 | 12/12 ✓ |
| Drift | 47,141 | 47,141 | ≥47,141 ✓ |
| Heat | 17,916 | 17,916 | ≥17,916 ✓ |
| Determinism hash | e9718d46 | a46bb4b6 | — |
| Dossier text | 163,643 / 163,840 B | 163,304 / 163,840 B | ≤cap, untruncated ✓ |

Drift and Heat are bit-identical to v5 by design: every new physics touch is
guarded out of the Neon drift run (tarmac, solo) and the Volcano Heat run
(day, solo). TT Azure is identical because Azure is a day tarmac track with no
rivals to tow. The GP gains come from the tow chain in traffic (lap 1:
23.40 vs 23.70); the GP best lap is 0.07 s off v5's because tow-charge burns
land on different straights — disclosed, not gated, and TT (the clean-air
measure) is unchanged.

## Design — three levers from the R2 neighbours

### 1. TOW CHAIN — pack racing + steal the tow (#17 TOWFIRE, #18 OXBOW pack, #14 slipstream)

v5 had a flat slipstream (+620 accel, meter drip). v6 makes the tow a system:

- `race.js`: holding a slipstream builds `towT`; the player's tow accel scales
  with it (620 × (1 + min(0.35, towT·0.18))). At 0.35 s the tow arms
  (`towArmT` 1.2 s window). Passing while armed is a TOW PASS: +14 meter,
  0.8 s tow boost (×1.18 accel), chain timer held at ≥6 s, and +1 tow charge
  (max 3) that fattens the next chain burn (`burnPower += charge`,
  `burnT += 0.1·charge`). The passed rival is robbed: −55 meter and its own
  tow blocked 3.5 s (`towBlockT`) — TOWFIRE's "steal slipstream" made real.
  `stats.towPasses` and `stats.packPeak` (rivals within 2600 units) track it;
  GP seed 42: 10 tow passes, pack peak 15.
- `render.js`: cyan tow streaks stream off the player while slipstreaming;
  HUD reads `SLIPSTREAM · TOW n.ns`.
- Feat `tow-pass-3` (Tow Chain) replaces `garage-12`; results report gains
  "Tow passes · pack peak".

Tuning note: seed-42 GP is chaos-sensitive. Stronger raw tow accel made it
slower (more time capped behind cars, more bumps, rivals rubber-banding
harder). The shipped shape — modest accel, pass-triggered boost, burn charge,
and the steal — is the measured winner (67.52 s / 1.32 s). A regression where
a meter edit accidentally also raised the PERFECT-launch bonus (+10→+14) cost
TT Azure 0.09 s; caught by probe, restored, TT back to 21.58.

### 2. HEADLIGHT BEAMS — twilight/night/fog (#21 Twilight Harbor, #15 sculpted scenes)

- `weather.js`: dusk, night and fog carry `beam: 1`. `harbor-fog` is renamed
  **Twilight Harbor** ("Headlight beams in the murk").
- `race.js`: `race.headlights` — in the beam the braking line charges 35%
  faster and apex tolerance widens +0.05 (the beam picks the line and apex up
  earlier). Brake-line hits landed under beams count as `beamBrakeHits`
  (Neon TT: 31/31; Desert dusk TT: 5). Heat pays +8 per beam hit.
- `render.js`: twin gradient light cones from the player car, smaller cones
  ahead of every rival, HUD "HEADLIGHTS ON". Visible in the grid (dusk) and
  drift (night) screenshots.
- Feat `beam-brake-8` (Beam Rider) replaces `five-wins`; results report gains
  "Beam brake hits".

### 3. SAND SECTORS — surface diversity (#17 snow-and-sand, #16 rain island)

Snow (Alpine) and rain (Rainforest/Tidewater) already existed; sand was only
scenery. Now it is physics:

- `tracks.js`: Desert Mirage carries `surface: "sand"`; `buildSegments` paints
  60 sand segments around its apexes (−2…+9). `sandStats` exported.
- `race.js`: corner limit ×0.96 on sand; the off-line sand trap cuts the
  off-road speed cap to ×0.72 (rally Nomad and buggy Cinder exempt — they
  already had the off-road advantage); drifting on sand pays +40%
  (`stats.sandDrift`; Desert drift probe banks 2,953 sand points).
- `bot.js`: the pilot reads `seg.sand` — limit ×0.96, brake slack −60 — and
  still golds Desert (19.23 vs gold 20.2).

### Screenshots (4, all real renders via tools/shoot.mjs, zero page errors)

- `1-cover.jpg` — Azure final lap: braking line, ghost alongside, CHAIN ×12,
  pack gaps in the standings (unchanged staging, pack bonus added to scoring).
- `2-grid.jpg` — **new**: Desert Mirage dusk grid launch, PERFECT 0.15 s,
  16-car pack filling the frame, slipstream tow HUD live, headlights on,
  sand mesas. Replaces the old title shot (the 5-light start was in the sim
  since v3 but never photographed — #21's signal).
- `3-drift.jpg` — Neon night drift with headlight beams on the road.
- `4-finish.jpg` — P1 results: Tow passes 9 · pack peak 15, Beam brake hits
  row, Tow Chain feat earned.

Each ≤262,144 B (149,750 / 148,658 / 112,515 / 111,389). Visually inspected.

## Verification (all gates green)

- `node tools/bot-test.mjs` — 113 passed, 0 failed. New assertions: GP beats
  v5 time/margin, tow passes ≥3, pack peak ≥10, sand sectors painted (60/0),
  headlights on dusk/night/fog only, beam brake hits at night (31/31) and
  dusk, sand drift bonus, sand-trap probe (wide at 3600: sand 2533 vs
  tarmac 3140 after 0.4 s).
- `node tools/shoot.mjs` — 4 screenshots, zero page errors, smoke test passes.
- Dossier: `MAKEFUN_OUTPUT_DIR=out node main.ts` — text 163,643 / 163,840 B,
  verified untruncated (tail intact, all new systems present), 4 images,
  cover index 0. Margin is thin (197 B): do not edit game code without
  re-verifying.
- Sandbox simulation: read-only copies, `env -i`, exit 0 twice, dossier.json
  byte-identical (sha256 e2190102…).
- README: title carries Tow Chain / Headlight Beams / Sand Sectors / Twilight
  Harbor; the three live badges and bounty link are byte-identical to v5
  (diff-verified).
- Dossier headroom was bought with behavior-neutral compression only
  (statement joining across game/src); the sim hash e9718d46 was identical
  before and after every compression pass.

## File differences vs v5 (racing-v5-src/)

- `game/src/race.js` — tow chain (towT/towArmT/towBoostT/towCharge/towBlockT,
  steal, pack peak), headlight brake-charge/tolerance/beam hits, sand limit/
  trap/drift bonus.
- `game/src/tracks.js` — Desert `surface: "sand"`, sand painting, `sandStats`,
  Twilight Harbor rename.
- `game/src/weather.js` — `beam: 1` on dusk/night/fog.
- `game/src/render.js` — `drawBeam`/`drawTowStreaks`, rival beams, HUD tow and
  headlights readouts.
- `game/src/bot.js` — sand-aware limit and brake slack.
- `game/src/progression.js` — feats `tow-pass-3` + `beam-brake-8` replace
  `garage-12` + `five-wins` (36 kept).
- `game/src/screens.js` — results rows (Tow passes, Beam brake hits), help
  entries for headlights/tow chain/sand.
- `game/src/shots.js` — `stageGrid` replaces `stageTitle`; cover pack bonus;
  BOT_BESTS GP line updated (8 burns, 10 tow passes).
- `game/src/{audio,cars,effects,input,main,random}.js` — compression only
  (statement joining; hash-verified behavior-neutral).
- `screenshots/` — 2-grid.jpg new, 2-title.jpg removed, others re-shot.
- `shots.json` — grid shot replaces title shot.
- `tools/bot-test.mjs` — 10 new assertions (103→113).
- `README.md` — title + TOW CHAIN / HEADLIGHT BEAMS / SAND SECTORS sections;
  badges unchanged.
- `NOTE.md` — this file. `main.ts`, `serve.ts`, `vendor/`, `game/index.html`,
  `game/style.css`, `LICENSE` unchanged.

## Submission recipe (top level, only if R3 warrants replacing v5)

1. Push changed files to github.com/belalharlos357-bot/best-racing-game-20261202-2000;
   binaries (4 screenshots, incl. deleting 2-title.jpg) via browser upload.
   Repo About already set.
2. Bundle with `--provider meta --effort default --mcp none` plus
   `--muse-usage`; sessions: this build's session + v5/v4/v3/v2 builder sessions.
3. Submit with `--keypair` signing. Suggested title:
   "APEX CHAIN GP — Chain the Apexes, Brake on the Line, Steal the Tow, Outrun
   Your Ghost · Braking Line · Tow Chain · Headlight Beams · Sand Sectors ·
   Twilight Harbor · Golden Apex · 4-Tier Cars · Photo Finishes".
4. Force_Last replaces v5 on acceptance — acceptable: v6 is verified ≥ v5 on
   every gate above (GP time/margin, TT, Drift, Heat, chain, seeds).
