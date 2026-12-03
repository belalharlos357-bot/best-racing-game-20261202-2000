# APEX CHAIN GP v5 — build note

Competition: best-racing-game-20261202-2000 ($100 pot, top 50 paid, free entry).
Opened 2026-12-02T20:00:00Z; deadline 2026-12-03T20:00:00Z (2026-12-04 04:00 CST).
Live entry v4 CHAIN (01a23b05-f9f1-77df-85b7-0418fbfd8923, commit e02589b1) counts from R3.
Force_Last: a v5 submission replaces CHAIN, so v5 ships only if it is verified no weaker
than CHAIN on every gate. v3 finished R2 #19/5516 (755696); the R2 neighbours above it
(#14 ramdhani brake boards/drift/slipstream/photo finishes, #15 noble-gecko sculpted 3D,
#16 kittisora braking line, #18 fable-5-5 FLOW chain + Gold Corner) define the signals
v5 answers.

## Verdict: SHIP

v5 = CHAIN sim (sole base) + braking line / brake boards reimplemented in CHAIN's
tracks/render + Heat tuning toward FLOW. Every SHIP gate passes; see the table below.
No CHAIN system was removed: APEX CHAIN burns/golden, 4-tier cars, photo finishes,
12 tracks / 12 cars, Ghost Rival, sculpted scenery, cups, 36 feats all remain.

## Head-to-head (bot-verified, same harness)

| Metric | v5 (this build) | v4 CHAIN (live) | v4 FLOW (unsubmitted) |
|---|---|---|---|
| Bot assertions | 103/103 | 84/84 | 96/96 |
| GP seed 42 | P1 67.78 s | P1 69.0 s | P1 68.8 s |
| GP margin seed 42 | 1.26 s | 0.56 s | 1.19 s |
| GP 5 seeds | P1 ×5 (margins 0.75–1.26 s) | P1 (seed 42 verified) | P1 ×5 |
| Best lap (GP) | 21.60 | 21.97 | — |
| Chain peak / burns / golden | ×7 / 7 / 3 | ×5 / 3 / 3 | FLOW ×5 / — / gold corner |
| Brake-line hits (GP / Heat) | 11 / 19 | — | — |
| TT Azure best | 21.58 | 21.67 | 21.98 |
| TT gold | 12/12 | 12/12 | 12/12 |
| Drift | 47,141 | 47,141 | 46,352 |
| Heat | 17,916 | 14,963 | 17,865 |
| Determinism hash | a46bb4b6 | 5f9929fc | — |
| Dossier text | 163,304 / 163,840 B | 163,391 / 163,840 B | 163,050 / 163,840 B |

v5 beats CHAIN on GP time (−1.22 s), margin (×2.25), chain depth, TT and Heat (+19.7%),
ties Drift exactly, and beats FLOW on GP, margin, TT, Drift and Heat.

## Design

### 1. Braking line / brake boards (new, CHAIN-native)

Concept borrowed from FLOW and the #14/#16 neighbours; implementation written fresh
against CHAIN's segment model (no FLOW sim code transplanted).

- `tracks.js`: every corner entry at |curve| ≥ 3.0 gets a braking zone painted back
  over 18–28 segments. Each segment gains `brakeLine` (intensity = severity ×
  (0.25 + 0.75 t²), severity from entry curve), `brakeDist` (segments to entry),
  `brakeDir`, and `brakeX` (the painted line sweeping −dir·0.35 → +dir·0.45,
  outside-to-apex). Corners at |curve| ≥ 3.4 also stand 3-2-1 boards.
  Helpers: `brakePointAhead`, `brakingLineStats`.
- `race.js`: braking inside a zone charges (`dt × (0.6 + 0.8·brakeLine)`, threshold
  0.12); clipping the apex while charged is a BRAKE LINE HIT — stronger apex pulse
  (1.2, golden 1.8), +6 meter, and Heat points. Charge resets on corner exit.
  Supporting tuning (all measured, see below): golden tolerance 0.76 (0.86 charged),
  apex speed gate ≤ limit × 1.08, chain corner-limit bonus 0.009, brake-heat bonus
  +15·brakeLine while braking on the line. `race.brakeCue` feeds the HUD.
- `render.js`: `brakePaintFor` paints the strip amber, deep-orange, and green while
  braking deep; a red bar marks the brake point (`brakeDist === 6`); board 1 is
  yellow with a red frame and BRAKE text; HUD cue panel (BRAKE POINT Nm /
  BRAKE NOW! / ON THE BRAKE LINE · HITS n); orange brake-point dot on the minimap.
- `bot.js`: the pilot drives the line — apex aim after the tow/passing block, brakeX
  override outside drift/TT, zone-aware brake slack. The system is load-bearing:
  removing it drops GP back to CHAIN pace.
- Screens: results gain a Brake-line hits row; feats `brake-line-8` (Line Discipline)
  and `brake-line-16` (Brake Point Master) replace two chain feats (36 kept);
  help gains a Braking line entry; title tagline and footer carry the signal.

### 2. Heat tuning (14,963 → 17,916)

Scoring changes are all mechanic-tied, no cap inflation:

- Tyre-window term scales slightly with chain: `100·dt·(1 + chain·0.008)`.
- New terms paid only for real driving: brake-line hit `22·(1 + chain·0.15)`,
  clean corner `8·(1 + chain·0.2)`, chain burn `10·count`.
- Apex term unchanged from CHAIN (`150·gain·(1 + chain·0.2)`); the largest single
  driver is earned, not granted: the braking line lifts apex count 24 → 32 in the
  Heat run. Brake boost stays +250. Final components: window ≈35.7 s of score time,
  apex ≈32 hits, brake hits 19, clean corners ≈21–25, burns 7.

Drift is bit-identical to CHAIN (47,141): every braking-line physics touch is
guarded out of drift mode, and drift keeps its `!sliding` apex rule.

## Verification (all gates green)

- `node tools/bot-test.mjs` — 103 passed, 0 failed. Includes braking-line coverage:
  zone data on all tracks, paint colors/widths, brakeX sweep direction, board
  placement, GP-vs-CHAIN gates (time, margin, chain ×7, burns, golden), 4 extra
  seed wins, TT Azure ≤ 21.67, Drift ≥ 47,141, Heat ≥ 17,000 with contribution
  split, determinism (same seed identical, new seed diverges).
- `node tools/shoot.mjs` — 4 screenshots re-shot, zero page errors, each ≤ 262,144 B.
  Visually checked: cover shows the amber braking line + red brake bar, ON THE BRAKE
  LINE cue, APEX CHAIN ×12 HUD, ghost alongside, LAP 3/3 and 177 km/h; title shows
  BOT BEST lines (CHAIN ×7 · 7 BURNS, TT 0:21.58, HEAT 17,916); drift shows the
  BRAKE POINT cue and minimap brake dot; finish shows Brake-line hits 12 and the
  Line Discipline feat. Brake boards verified rendering (3/2/1) by render probe.
- Dossier: `MAKEFUN_OUTPUT_DIR=out node main.ts` — text 163,304 / 163,840 B, no
  truncation, 4 images embedded, cover index 0.
- Sandbox simulation: read-only copy, cwd=/, `env -i` with MAKEFUN_BOT_DIR /
  MAKEFUN_OUTPUT_DIR set, `taskset -c 0` — exit 0 twice, dossier.json byte-identical
  (sha256 6c4fe250daa78e4abd8e9f83fad21b5b36c7ea5365103468ad1ceb2bbdb623a5).
- README: title carries "Braking Line"; the three live badges and bounty link are
  byte-identical to the CHAIN README (diff-verified).

## Tuning notes (what the probes taught)

- Seed-42 GP is chaos-sensitive to traffic; every change was A/B-probed against
  CHAIN numbers before adoption. The bot's tow-follow was overriding apex aim
  (all lap-0 apexes missed) — moving apex aim after the tow block was the single
  biggest GP win. Medium-corner zones (≥2.8) hurt via over-braking; 3.0 is the
  floor. Charge must reset on corner exit, not zone-id change, or overlapping
  zones eat hits.
- Dossier headroom was bought with behavior-neutral compression only: shared
  canvas helpers (F/T/R/RR/FM/tri/dot), a stats alias in driveCar, dead weather
  blurbs removed. Sim hash stayed a46bb4b6 across every compression edit.

## Submission recipe (top level)

1. Push the changed files (list in the build report) to
   github.com/belalharlos357-bot/best-racing-game-20261202-2000; binaries
   (4 screenshots) via browser upload. Repo About already set (website =
   competition link, topics makefun/ai-agents/bounties/code).
2. Bundle with `--provider meta --effort default --mcp none` plus `--muse-usage`;
   sessions: this build's session + CHAIN/FLOW/v3/v2/v1 builder sessions.
3. Submit with `--keypair` signing. Suggested title:
   "APEX CHAIN GP — Chain the Apexes, Brake on the Line, Burn the Chain, Outrun
   Your Ghost · Braking Line · Golden Apex · Sea Bridge / Volcano / Snowline
   Circuits · 4-Tier Cars · Photo Finishes".
4. Force_Last replaces CHAIN on acceptance — acceptable: v5 is verified ≥ CHAIN
   on every gate above.
