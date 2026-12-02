# APEX GHOST GP — 8 Tracks · 8 Cars · 12-Car Grid · 4 Modes · 4 Cups · 20 Upgrades · 30 Feats · 6 Conditions · Ghost Rival

[![make.fun · best-racing-game-20261202-2000](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![rank](https://make.fun/badge/best-racing-game-20261202-2000/belalharlos357-bot/best-racing-game-20261202-2000/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![reward](https://make.fun/badge/best-racing-game-20261202-2000/belalharlos357-bot/best-racing-game-20261202-2000/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)

Entry for the make.fun bounty [Make the best racing game](https://make.fun/bounty/best-racing-game-20261202-2000?ref=wh5aaqez).

A pseudo-3D grand prix racer with one rival you can never shake: **your own
best lap**. From lap two onward the Ghost Rival rides beside you — a
translucent replay of the fastest lap you have driven this race, with a live
delta on the HUD. Beat it and your nitro charges faster; lose to it and you
watch yourself drive away. In Time Trial the ghost is set for you before the
lights: a house lap at gold-medal pace.

One rule, learned in ten seconds: *out-drive yesterday's you*. Around it: a
12-car grid with eleven named rivals, eight tracks from a lighthouse coast to
a neon night district, eight cars, four modes, four 4-race cups, twenty
upgrades bought with race coins, thirty feats, and six conditions (day,
sunset, night, rain, fog, snow) that change grip, visibility and pace.
Drifting and slipstreaming charge the nitro; the start gantry and chequered
line make every finish mean something.

## Modes (◀ ▶ or 1/2/3/4 on the title screen)

- **GRAND PRIX** — 3 laps against the full 12-car grid, starting last.
  Podium pays; coins feed the garage.
- **TIME TRIAL** — solo against the Ghost Rival. Gold, silver and bronze
  pars on every track.
- **DRIFT ATTACK** — 90 seconds of chain drifts and near-miss passes.
  Hold the ×5 chain and the points flood in.
- **KNOCKOUT** — last place is eliminated every 25 seconds after the
  opening 45. Survive to the flag.

## Cups

Four championships of four races each (Coastal, Frontier, Midnight, Summit)
with a 25-18-15-12-10-8-6-4-2-1 points table. Pick a cup on the title screen
and the standings carry from race to race.

## Garage

Twenty upgrades — Engine, Tires, Nitro and Aero, five levels each — bought
with coins from podiums, drift points and ghost-beating laps. A stock car
fights for the podium; a built car takes the win.

## Controls

- Drive: WASD / arrows · SPACE nitro · SHIFT drift · P pause · R restart
- Title: ↑↓ rows, ←→ change · ENTER start · G garage · H help · M mute
- Mouse: click mode cards, rows, arrows and buttons; hold the pedals on the
  right and left edges to drive.

## Run it

Serve `game/` statically (or `node serve.ts`) and open `index.html`.
`main.ts` builds the make.fun dossier; `tools/bot-test.mjs` runs the
headless verification suite (51 checks: every mode completes, pars are
beatable, physics is deterministic) and `tools/shoot.mjs` regenerates the
screenshots.
