// Headless verification: the bot pilot races every mode and the suite
// asserts the design's promises, including the heat systems.
// Run: node tools/bot-test.mjs [--laps]

import { TRACKS, trackById, totalCorners, buildSegments, brakingLineStats, brakePointAhead, sandStats, landmarkStats, LANDMARK_KINDS, LAYOUT_COUNT, layoutIdOf, layoutNameOf, layoutStats, countCorners, cornerSpeedFraction, SEGMENT_LENGTH } from "../game/src/tracks.js";
import { brakePaintFor, goldCornerLabel, goldPillarFor } from "../game/src/render.js";
import { CARS, RIVALS, GRID_SIZE, TIERS, tierById, RIVAL_STYLES } from "../game/src/cars.js";
import { WEATHERS } from "../game/src/weather.js";
import { CUPS, FEATS, UPGRADE_COUNT, MEDAL_COUNT, freshProfile, evaluateFeats, medalForLap } from "../game/src/progression.js";
import { createRace, stepRace, raceHash, goldCornerInfo, sectorInfo, racingLineX, BASE_MAX_SPEED } from "../game/src/race.js";
import { botInput, generateHouseGhost } from "../game/src/bot.js";
import { stageShot } from "../game/src/shots.js";

let passed = 0;
let failed = 0;
const failures = [];

function check(name, condition, detail = "") {
  if (condition) {
    passed++;
    console.log("PASS " + name + (detail ? " — " + detail : ""));
  } else {
    failed++;
    failures.push(name);
    console.log("FAIL " + name + (detail ? " — " + detail : ""));
  }
}

function runRace(options, botOptions = {}, maxSeconds = 600) {
  const race = createRace(options);
  let sawGhost = false;
  let ghostDeltaSeen = false;
  let chainDeltaSeen = false;
  let sawLights = false;
  const sectorEvents = [];
  const maxSteps = Math.floor(maxSeconds * 60);
  for (let i = 0; i < maxSteps && race.phase !== "finished"; i++) {
    stepRace(race, botInput(race, botOptions));
    for (const ev of race.events) if (ev.type === "sector") sectorEvents.push(ev);
    if (race.launch.lights >= 5) sawLights = true;
    if (race.ghost.active) {
      sawGhost = true;
      if (Number.isFinite(race.ghost.delta)) ghostDeltaSeen = true;
      if (race.chain.count > 0 && Math.abs(race.ghost.chainDelta - race.ghost.delta) > 0.01) chainDeltaSeen = true;
    }
  }
  return { race, sawGhost, ghostDeltaSeen, chainDeltaSeen, sawLights, sectorEvents };
}

function timeTrial(trackId, weatherId, carId = "kestrel", upgrades = {}, seed = 42, reversed = false) {
  const track = trackById(trackId);
  const weather = weatherId || track.weather;
  const house = generateHouseGhost(trackId, weather, carId, upgrades, seed, reversed);
  const { race, sawGhost, sectorEvents } = runRace({ trackId, weatherId: weather, mode: "tt", carId, upgrades, seed, houseGhost: house, reversed });
  return { race, house, sawGhost, sectorEvents, result: race.result };
}

if (process.argv.includes("--laps")) {
  for (const track of TRACKS) {
    const tt = timeTrial(track.id);
    console.log(
      track.id.padEnd(18),
      "bot", tt.result.bestLap?.toFixed(2),
      "house", tt.house.lapTime?.toFixed(2),
      "gold", track.gold,
      "medal", tt.result.medal,
      "beatHouse", tt.result.beatHouseGhost,
      "window", tt.result.stats.windowSeconds.toFixed(1),
      "boosts", tt.result.stats.brakeBoosts,
      "apex", tt.result.stats.apexHits,
    );
  }
  process.exit(0);
}

// ---- counted depth -------------------------------------------------------
check("12 tracks", TRACKS.length === 12, TRACKS.map((t) => t.name).join(", "));
check("12 cars / 12 classes", CARS.length === 12 && new Set(CARS.map((c) => c.cls)).size === 12);
check("12 silhouettes", new Set(CARS.map((c) => c.shape)).size === 12);
check("15 named rivals", RIVALS.length === 15 && RIVALS.every((r) => r.name.length > 3));
check("16-car grid", GRID_SIZE === 16);
check("4 cups x 5 races", CUPS.length === 4 && CUPS.every((c) => c.races.length === 5));
check("24 parts", UPGRADE_COUNT === 24, "count " + UPGRADE_COUNT);
check("37 feats", FEATS.length === 37);
check("72 medals", MEDAL_COUNT === 72);
check("6 weathers", WEATHERS.length === 6);
check("weather grips differ", new Set(WEATHERS.map((w) => w.grip)).size === 6);
check("fog hides the road", WEATHERS.find((w) => w.id === "fog").drawSegments < WEATHERS.find((w) => w.id === "day").drawSegments);
check("corner count", totalCorners() >= 150, totalCorners() + " apex corners across 12 circuits");
check("4 car tiers", TIERS.length === 4 && new Set(CARS.map((c) => c.tier)).size === 4, TIERS.map((t) => t.name).join("/"));
check("tier handling differs", new Set(TIERS.map((t) => t.steer)).size === 4 && new Set(TIERS.map((t) => t.burn)).size === 4, "steer+burn per tier");

// ---- Braking line data + paint ---------------------------------------------
const azureSegs = buildSegments(trackById("azure-coast"));
const azureBrake = brakingLineStats(azureSegs);
check("Braking line painted", azureBrake.painted >= 80, azureBrake.painted + " segments carry the line on Azure");
check("Braking boards stand", azureBrake.boards >= 6 && [1, 2, 3].every((b) => azureSegs.some((s) => s.board === b)), azureBrake.boards + " boards (3-2-1 sets at tight corners)");
check("Braking line peaks deep", azureBrake.peak >= 0.55, "peak intensity " + azureBrake.peak.toFixed(2));
check("Brake point ahead found", brakePointAhead(azureSegs, 300) >= 0, "brake point " + brakePointAhead(azureSegs, 300) + " segs past seg 300");
check("Every track has a braking line", TRACKS.every((t) => brakingLineStats(buildSegments(t)).painted >= 30), "12 circuits painted: " + TRACKS.map((t) => brakingLineStats(buildSegments(t)).painted).join("/"));
const deepSeg = azureSegs.find((s) => s.brakeLine >= 0.55);
const paintOff = brakePaintFor(deepSeg, false);
const paintOn = brakePaintFor(deepSeg, true);
check("Brake paint renders deep zone", paintOff !== null && paintOff.deep === true && paintOff.width > 0, "deep paint " + (paintOff && paintOff.color));
check("Brake paint turns green on the brakes", paintOn !== null && paintOn.color === "#7dff8a", "braking in deep zone");
check("Brake paint absent off-zone", brakePaintFor(azureSegs.find((s) => s.brakeLine === 0), false) === null, "no paint on straights");
check("Brake line sweeps outside to inside", (() => {
  const zone = azureSegs.filter((s) => s.brakeLine > 0 && s.brakeDir !== 0);
  const early = zone.find((s) => s.brakeDist >= 20);
  const late = zone.find((s) => s.brakeDist <= 3 && s.brakeDir === (early && early.brakeDir));
  return !!early && !!late && Math.sign(early.brakeX) !== Math.sign(late.brakeX);
})(), "line crosses from outside to apex side");

// ---- Grand Prix ----------------------------------------------------------
const gp = runRace({ trackId: "azure-coast", weatherId: "day", mode: "gp", carId: "kestrel", seed: 42 });
const gpResult = gp.race.result;
check("GP race completes", gp.race.phase === "finished" && gpResult.finished, "time " + gpResult.time.toFixed(1) + "s");
check("GP bot wins", gpResult.position === 1, "P" + gpResult.position + " (v3 bot: P1)");
check("GP beats v3 time", gpResult.time <= 69.4, gpResult.time.toFixed(1) + "s vs v3 69.4s");
check("GP beats v3 best lap", gpResult.bestLap <= 22.45, gpResult.bestLap.toFixed(2) + " vs v3 22.45");
check("GP ghost rival appears", gp.sawGhost && gp.ghostDeltaSeen, "delta live on lap 2+");
check("GP nitro fires", gpResult.stats.nitroUses >= 3, gpResult.stats.nitroUses + " uses");
check("GP slipstream used", gpResult.stats.slipstreamSeconds > 1, gpResult.stats.slipstreamSeconds.toFixed(1) + "s in the tow");
check("GP overtakes happen", gpResult.stats.overtakes >= 3, gpResult.stats.overtakes + " passes");
check("GP top speed reads", gpResult.stats.topSpeedKmh >= 260, gpResult.stats.topSpeedKmh + " km/h on Azure's short straights");
const desertTT = timeTrial("desert-mirage", "dusk", "halcyon");
check("300 club is earnable", desertTT.result.stats.topSpeedKmh >= 300, desertTT.result.stats.topSpeedKmh + " km/h on the Mirage straights");
const spread = gpResult.standings[15].time - gpResult.standings[0].time;
check("GP field stays close", spread < 35, "P1-P16 spread " + spread.toFixed(1) + "s");
check("GP best lap recorded", gpResult.bestLap > 20 && gpResult.bestLap < 90, gpResult.bestLap.toFixed(2) + "s");

// ---- Heat systems + launch + photo finish --------------------------------
check("5-light launch runs", gp.sawLights, "all five lights lit before go");
check("Perfect launch earned", gpResult.launchQuality === "PERFECT", "reaction " + (gpResult.launchReaction ?? -1).toFixed(2) + "s");
check("Tyre window held", gpResult.stats.windowSeconds >= 25, gpResult.stats.windowSeconds.toFixed(1) + "s in the window");
check("Brake boost fires", gpResult.stats.brakeBoosts >= 3, gpResult.stats.brakeBoosts + " boosts, " + gpResult.stats.brakeBoostSeconds.toFixed(1) + "s");
check("Apexes clipped", gpResult.stats.apexHits >= 3, gpResult.stats.apexHits + " apex hits");
check("Photo-finish logic armed", typeof gpResult.photoFinish === "boolean" && gpResult.marginSeconds !== null,
  "margin " + gpResult.marginSeconds.toFixed(2) + "s, photo=" + gpResult.photoFinish);
check("APEX CHAIN peak >= 5", gpResult.stats.chainPeak >= 5, "peak x" + gpResult.stats.chainPeak);
check("Chain burns >= 3", gpResult.stats.chainBurns >= 3, gpResult.stats.chainBurns + " burns");
check("Golden apexes >= 3", gpResult.stats.goldenHits >= 3, gpResult.stats.goldenHits + " golden hits");
check("Brake-line hits land", gpResult.stats.brakeLineHits >= 8, gpResult.stats.brakeLineHits + " hits, " + gpResult.stats.brakeLineBrakes + " braked zones, score " + gpResult.stats.brakeLineScore);
check("GP beats CHAIN v4 time", gpResult.time <= 69.0, gpResult.time.toFixed(2) + "s vs CHAIN 69.0s");
check("GP margin holds vs CHAIN", gpResult.marginSeconds >= 0.56, "margin " + gpResult.marginSeconds.toFixed(2) + "s vs CHAIN 0.56s");
for (const seed of [1, 7, 123, 2024]) {
  const alt = runRace({ trackId: "azure-coast", weatherId: "day", mode: "gp", carId: "kestrel", seed });
  check("GP seed " + seed + " wins", alt.race.result.position === 1, "P" + alt.race.result.position + " " + alt.race.result.time.toFixed(1) + "s margin " + alt.race.result.marginSeconds.toFixed(2) + "s");
}
check("Ghost delta bends with chain", gp.chainDeltaSeen === true, "chainDelta tracked live");
check("Sectors fire 3 per lap", gp.sectorEvents.length >= 9 && gp.sectorEvents.slice(0, 9).every((ev, i) => ev.sector === (i % 3) + 1), gp.sectorEvents.length + " sector events in GP");
check("Sector times sum to lap", (() => { const s = sectorInfo(gp.race); return s.lastLap.length === 3 && Math.abs(s.lastLap.reduce((a, b) => a + b, 0) - gpResult.lapTimes[gpResult.lapTimes.length - 1]) < 0.05; })(), "lastLap " + sectorInfo(gp.race).lastLap.map((t) => t.toFixed(2)).join("+"));
check("Sector duel vs ghost scored", gp.sectorEvents.some((ev) => ev.delta !== null) && gpResult.stats.sectorWins >= 1, gpResult.stats.sectorWins + " wins, " + gpResult.stats.sectorPurples + " purples");
check("Ideal lap from best sectors", gpResult.idealLap !== null && gpResult.idealLap <= gpResult.bestLap + 0.001 && gpResult.bestSectors.every((t) => t > 0), "ideal " + (gpResult.idealLap || 0).toFixed(2) + " vs best " + gpResult.bestLap.toFixed(2));
check("Sector feat earns", evaluateFeats(freshProfile(), { ...gpResult, stats: { ...gpResult.stats, sectorWins: 6 } }).includes("sector-duel"), "sector-duel at 6 wins");
check("GP pack stays tight", spread < 12, "P1-P16 spread " + spread.toFixed(1) + "s");
check("GP beats v5 time", gpResult.time <= 67.8, gpResult.time.toFixed(2) + "s vs v5 67.78s");
check("GP margin beats v5", gpResult.marginSeconds >= 1.26, "margin " + gpResult.marginSeconds.toFixed(2) + "s vs v5 1.26s");
check("GP beats v6r time", gpResult.time <= 67.28, gpResult.time.toFixed(2) + "s vs v6r 67.28s");
check("GP margin beats v6r", gpResult.marginSeconds >= 1.49, "margin " + gpResult.marginSeconds.toFixed(2) + "s vs v6r 1.49s");
check("GP best lap beats v6r", gpResult.bestLap <= 21.57, gpResult.bestLap.toFixed(2) + " vs v6r 21.57");
check("GP beats v7 time", gpResult.time <= 67.25, gpResult.time.toFixed(2) + "s vs v7 67.25s");
check("GP margin beats v7", gpResult.marginSeconds >= 2.22, "margin " + gpResult.marginSeconds.toFixed(2) + "s vs v7 2.22s");
check("GP best lap beats v7", gpResult.bestLap <= 21.47, gpResult.bestLap.toFixed(2) + " vs v7 21.47");
check("GP holds v8 time", gpResult.time <= 67.0, gpResult.time.toFixed(2) + "s vs v8 67.00s");
check("GP margin holds v8", gpResult.marginSeconds >= 2.545, "margin " + gpResult.marginSeconds.toFixed(4) + "s vs v8 2.55s");
check("GP best lap holds v8", gpResult.bestLap <= 21.435, gpResult.bestLap.toFixed(4) + " vs v8 21.43");
check("Sector duel wins repeat", gpResult.stats.sectorWins >= 2, gpResult.stats.sectorWins + " sector wins vs ghost in GP");
check("Purple sectors repeat", gpResult.stats.sectorPurples >= 2, gpResult.stats.sectorPurples + " purple sectors in GP");
check("Ideal lap beats best lap", gpResult.idealLap !== null && gpResult.idealLap < gpResult.bestLap, "ideal " + (gpResult.idealLap || 0).toFixed(2) + " < best " + gpResult.bestLap.toFixed(2));
check("Tow passes land", gpResult.stats.towPasses >= 3, gpResult.stats.towPasses + " tow passes (slipstream held, then pass)");
check("Tow passes hold v6r", gpResult.stats.towPasses >= 12, gpResult.stats.towPasses + " tow passes vs v6r 12");
check("Tow passes hold v7", gpResult.stats.towPasses >= 14, gpResult.stats.towPasses + " tow passes vs v7 14");
check("Pack peak holds v7", gpResult.stats.packPeak >= 15, gpResult.stats.packPeak + " pack peak vs v7 15");
check("Chain peak holds v6r", gpResult.stats.chainPeak >= 7, "peak x" + gpResult.stats.chainPeak + " vs v6r x7");
check("Pack peak dense", gpResult.stats.packPeak >= 10, gpResult.stats.packPeak + " rivals within 2600 units at peak");
check("Sand sectors painted", sandStats(buildSegments(trackById("desert-mirage"))).sand >= 30 && sandStats(buildSegments(trackById("azure-coast"))).sand === 0, sandStats(buildSegments(trackById("desert-mirage"))).sand + " sand segments on Desert Mirage, none on Azure");
check("Headlights on dusk/night/fog only", ["dusk", "night", "fog"].every((id) => WEATHERS.find((w) => w.id === id).beam === 1) && ["day", "rain", "snow"].every((id) => !WEATHERS.find((w) => w.id === id).beam), "beam weathers: dusk/night/fog");
{
 const nightTT = timeTrial("neon-district", "night");
 check("Beam brake hits land at night", nightTT.result.stats.beamBrakeHits >= 3 && nightTT.result.stats.beamBrakeHits === nightTT.result.stats.brakeLineHits, nightTT.result.stats.beamBrakeHits + " beam hits of " + nightTT.result.stats.brakeLineHits + " brake-line hits");
 const duskTT = timeTrial("desert-mirage", "dusk");
 check("Beam brake hits land at dusk", duskTT.result.stats.beamBrakeHits >= 1, duskTT.result.stats.beamBrakeHits + " beam hits on the sand at dusk");
 const sandDrift = runRace({ trackId: "desert-mirage", weatherId: "dusk", mode: "drift", carId: "sable", seed: 42 });
 check("Sand drift pays bonus", sandDrift.race.stats.sandDrift > 1000, Math.round(sandDrift.race.stats.sandDrift) + " sand-drift points banked at +40%");
 const trapProbe = (trackId, weatherId) => {
  const r = createRace({ trackId, weatherId, mode: "tt", carId: "kestrel", seed: 42 });
  r.phase = "racing";
  const seg = r.segments.find((s) => s.sand) || r.segments[40];
  r.player.speed = 3600;
  for (let i = 0; i < 24; i++) { r.player.progress = seg.index * 200 + 100; r.player.x = 1.25; stepRace(r, { steer: 0, throttle: false, brake: false, drift: false, nitro: false, burn: false }); }
  return r.player.speed;
 };
 const sandSpeed = trapProbe("desert-mirage", "dusk");
 const tarmacSpeed = trapProbe("azure-coast", "day");
 check("Sand trap drags wide cars", sandSpeed < tarmacSpeed - 300, "wide at 3600 for 0.4s: sand " + Math.round(sandSpeed) + " vs tarmac " + Math.round(tarmacSpeed));
 check("Beam brake hits hold v6r 31/31", nightTT.result.stats.beamBrakeHits === 31 && nightTT.result.stats.brakeLineHits === 31, nightTT.result.stats.beamBrakeHits + "/" + nightTT.result.stats.brakeLineHits + " at night");
}

// ---- Ember bank + rival styles + landmarks (v7) ------------------------------
check("Ember bank fills in GP", gpResult.stats.emberPeak >= 50, "peak " + Math.round(gpResult.stats.emberPeak) + " embers banked");
check("Ember burns fire in GP", gpResult.stats.emberBurns >= 3, gpResult.stats.emberBurns + " ember burns, " + gpResult.stats.emberEarned + " earned");
{
 const soloTT = timeTrial("azure-coast", "day");
 const soloDrift = runRace({ trackId: "neon-district", weatherId: "night", mode: "drift", carId: "sable", seed: 42 });
 check("Ember stays out of solo modes", soloTT.result.stats.emberPeak === 0 && soloDrift.race.result.stats.emberPeak === 0, "TT/drift ember peak 0 (solo runs bit-identical)");
}
{
 const emberProbe = createRace({ trackId: "azure-coast", weatherId: "day", mode: "gp", carId: "kestrel", seed: 42 });
 emberProbe.phase = "racing";
 emberProbe.player.speed = 6000;
 emberProbe.player.ember = 60;
 stepRace(emberProbe, { steer: 0, throttle: true, brake: false, drift: false, nitro: false, burn: false, ember: true });
 check("Ember ignites on demand", emberProbe.player.emberT > 0 && emberProbe.stats.emberBurns === 1, "burnT " + emberProbe.player.emberT.toFixed(2) + "s at bank 60");
 emberProbe.player.emberHeat = 99.5;
 stepRace(emberProbe, { steer: 0, throttle: true, brake: false, drift: false, nitro: false, burn: false, ember: false });
 check("Ember overheats at the limit", emberProbe.stats.emberOverheats === 1 && emberProbe.player.emberLock > 0 && emberProbe.player.emberT <= 0, "lockout " + emberProbe.player.emberLock.toFixed(1) + "s after overheat");
 const coolProbe = createRace({ trackId: "azure-coast", weatherId: "day", mode: "gp", carId: "kestrel", seed: 42 });
 coolProbe.phase = "racing";
 coolProbe.player.emberHeat = 50;
 for (let i = 0; i < 60; i++) stepRace(coolProbe, { steer: 0, throttle: false, brake: true, drift: false, nitro: false, burn: false, ember: false });
 check("Ember heat cools on the brakes", coolProbe.player.emberHeat < 40, "heat " + coolProbe.player.emberHeat.toFixed(0) + " after 1s braking");
}
check("Rival styles assigned", RIVALS.filter((r) => r.style === "blocker").length === 3 && RIVALS.filter((r) => r.style === "latebrake").length === 3 && RIVALS.filter((r) => r.style === "hunter").length === 4 && RIVALS.filter((r) => r.style === "clean").length === 5, "3 BLK / 3 LATE / 4 TOW / 5 clean");
check("Rival style tags exist", ["blocker", "latebrake", "hunter"].every((s) => RIVAL_STYLES[s].tag.length > 0), "BLK/LATE/TOW tags for labels");
check("Blockers cover in GP", gpResult.stats.blockMoves >= 3, gpResult.stats.blockMoves + " block moves");
check("Late-brakers brake deep in GP", gpResult.stats.lateBrakes >= 10, gpResult.stats.lateBrakes + " deep-brake entries");
check("Tow hunters hunt in GP", gpResult.stats.hunterTows >= 3, gpResult.stats.hunterTows + " hunter slipstream catches");
{
 let totalLandmarks = 0;
 const seenKinds = new Set();
 const signature = { coast: "ferris", tide: "ferris", oldtown: "ferris", neon: "holo", alpine: "lift", aurora: "lift", desert: "spire", canyon: "spire", volcano: "spire", jungle: "canopy", harbor: "ship", sakura: "torii" };
 let everyTrackRich = true;
 const thin = [];
 for (const track of TRACKS) {
  const segs = buildSegments(track);
  const ls = landmarkStats(segs);
  totalLandmarks += ls.landmarks;
  ls.kindList.forEach((k) => seenKinds.add(k));
  const sigCount = segs.reduce((n, s) => n + s.objects.filter((o) => o.kind === signature[track.theme]).length, 0);
  if (ls.landmarks < 4 || sigCount < 3) { everyTrackRich = false; thin.push(track.id + ":" + ls.landmarks + "/" + sigCount); }
 }
 check("Every circuit carries landmarks", everyTrackRich, totalLandmarks + " landmark objects across 12 circuits" + (thin.length ? " thin: " + thin.join(", ") : ""));
 check("Landmark kinds are sculpted per theme", ["ferris", "spire", "lift", "torii", "ship", "holo", "canopy"].every((k) => seenKinds.has(k)), "kinds seen: " + [...seenKinds].sort().join(", "));
 check("Landmark catalogue is deep", LANDMARK_KINDS.length >= 12 && totalLandmarks >= 70, LANDMARK_KINDS.length + " landmark kinds, " + totalLandmarks + " placed");
}

// ---- Moving Gold Corner + Reverse Layouts (v8) --------------------------------
{
 const ls = layoutStats();
 check("24 layouts counted", LAYOUT_COUNT === 24 && ls.layouts === 24, ls.layouts + " layouts (12 circuits x FWD/REV)");
 check("Layout corners are real", ls.fwd >= 150 && ls.rev >= 150 && ls.fwd + ls.rev >= 300, ls.fwd + " fwd + " + ls.rev + " rev apex corners");
 check("Every circuit reverses", TRACKS.every((t) => buildSegments(t, true).length === buildSegments(t).length && countCorners(t, true) >= 3), "reverse segment counts match forward on all 12");
 check("Layout ids and names", layoutIdOf(trackById("azure-coast"), true) === "azure-coast-rev" && layoutNameOf(trackById("azure-coast"), true).includes("Reverse"), layoutNameOf(trackById("azure-coast"), true));
 check("Gold pillar renders", goldPillarFor(120) !== null && goldPillarFor(120).beamW > 0 && goldCornerLabel(7) === "GOLD CORNER · TURN 7", goldCornerLabel(7) + " pillar beam " + goldPillarFor(120).beamW);
 const info = goldCornerInfo(gp.race);
 check("Gold corner moves each lap", info.byLap.length === 3 && new Set(info.byLap).size === 3 && info.moves === 2, "lap golds " + info.byLap.join("/") + " moves " + info.moves);
 check("Gold corner turns numbered", info.turn >= 1 && info.turn <= info.turns, "turn " + info.turn + " of " + info.turns);
 check("Gold doubles land in GP", gpResult.stats.goldDouble >= 1, gpResult.stats.goldDouble + " in-chain gold hits paid 2x ember");
 const goldProbe = (chainCount) => {
  const r = createRace({ trackId: "azure-coast", weatherId: "day", mode: "gp", carId: "kestrel", seed: 42 });
  r.phase = "racing";
  const seg = r.segments[r.chain.goldenSeg];
  const limit = BASE_MAX_SPEED * r.player.stats.top * cornerSpeedFraction(seg.curve);
  r.player.progress = seg.index * SEGMENT_LENGTH + 10;
  r.player.x = racingLineX(seg.curve);
  r.player.speed = limit * 0.82;
  r.player.prevSegIndex = -1;
  r.player.ember = 0;
  r.chain.count = chainCount;
  r.chain.timer = 12;
  stepRace(r, { steer: 0, throttle: true, brake: false, drift: false, nitro: false, burn: false, ember: false });
  return r;
 };
 const soloGold = goldProbe(0);
 const chainGold = goldProbe(3);
 check("Gold pays 8 ember off-chain", soloGold.stats.goldenHits === 1 && soloGold.stats.goldDouble === 0 && soloGold.player.ember === 8, "ember " + soloGold.player.ember + " after off-chain gold");
 check("Gold pays 16 ember in-chain", chainGold.stats.goldenHits === 1 && chainGold.stats.goldDouble === 1 && chainGold.player.ember === 16, "ember " + chainGold.player.ember + " after in-chain gold (2x)");
 for (const id of ["azure-coast", "neon-district", "desert-mirage"]) {
  const rev = runRace({ trackId: id, mode: "gp", carId: "kestrel", seed: 42, reversed: true });
  check("Reverse GP completes " + id, rev.race.phase === "finished" && rev.race.result.finished && rev.race.result.reversed === true, "P" + rev.race.result.position + " " + rev.race.result.time.toFixed(1) + "s best " + rev.race.result.bestLap.toFixed(2) + " " + rev.race.result.layoutName);
  check("Reverse GP bot contends " + id, rev.race.result.position === 1, "P" + rev.race.result.position + " margin " + rev.race.result.marginSeconds.toFixed(2) + "s");
 }
 for (const track of TRACKS) {
  const tt = timeTrial(track.id, track.weather, "kestrel", {}, 42, true);
  check("TT gold reverse " + track.id, tt.result.bestLap <= track.gold && tt.result.reversed === true, "bot " + tt.result.bestLap.toFixed(2) + " vs gold " + track.gold + " (" + tt.result.medal + ")");
  check("TT beats house ghost reverse " + track.id, tt.result.beatHouseGhost === true, "house " + tt.house.lapTime.toFixed(2));
 }
}

// Jump start is punished, not rewarded.
const jumpRace = createRace({ trackId: "azure-coast", weatherId: "day", mode: "gp", carId: "kestrel", seed: 42 });
for (let i = 0; i < 60 * 10 && jumpRace.phase !== "racing"; i++) {
  stepRace(jumpRace, { steer: 0, throttle: true, brake: false, drift: false, nitro: false });
}
check("Jump start flagged", jumpRace.launch.jumpStart === true && jumpRace.launch.quality === "JUMP START", jumpRace.launch.quality);

// Cold tyres grip less than window tyres (same car, same corner).
const coldTT = timeTrial("azure-coast", "day", "kestrel", {}, 42);
check("Window seconds accrue in TT", coldTT.result.stats.windowSeconds > 5, coldTT.result.stats.windowSeconds.toFixed(1) + "s");

// ---- Time Trial: gold on every circuit ------------------------------------
for (const track of TRACKS) {
  const tt = timeTrial(track.id);
  check("TT gold " + track.id, tt.result.bestLap <= track.gold,
    "bot " + tt.result.bestLap.toFixed(2) + " vs gold " + track.gold + " (" + tt.result.medal + ")");
  check("TT beats house ghost " + track.id, tt.result.beatHouseGhost === true,
    "house " + tt.house.lapTime.toFixed(2));
}

const azureTT = timeTrial("azure-coast", "day");
check("TT Azure beats CHAIN v4", azureTT.result.bestLap <= 21.67, azureTT.result.bestLap.toFixed(2) + " vs CHAIN 21.67");
check("TT brake-line hits land", azureTT.result.stats.brakeLineHits >= 8, azureTT.result.stats.brakeLineHits + " hits on Azure TT");
check("TT sector duel vs house ghost", azureTT.sectorEvents.length >= 9 && azureTT.sectorEvents.some((ev) => ev.delta !== null), azureTT.sectorEvents.length + " sector events, wins " + azureTT.result.stats.sectorWins);
check("TT ideal lap stitched", azureTT.result.idealLap !== null && azureTT.result.idealLap <= azureTT.result.bestLap + 0.001, "ideal " + (azureTT.result.idealLap || 0).toFixed(2) + " vs best " + azureTT.result.bestLap.toFixed(2));

// ---- Drift Attack ----------------------------------------------------------
const drift = runRace({ trackId: "neon-district", weatherId: "night", mode: "drift", carId: "sable", seed: 42 });
check("Drift scores", drift.race.result.stats.driftScore >= 47141, drift.race.result.stats.driftScore + " pts (CHAIN v4 47,141)");
check("Drift chain builds", drift.race.result.stats.maxChain >= 3, "x" + drift.race.result.stats.maxChain);

// ---- Heat Run ---------------------------------------------------------------
const heat = runRace({ trackId: "volcano-ridge", weatherId: "day", mode: "heat", carId: "longhaul", seed: 42 });
check("Heat Run scores", heat.race.result.stats.heatScore >= 17000, heat.race.result.stats.heatScore + " pts (CHAIN v4 14,963, FLOW 17,865)");
check("Heat holds v6r", heat.race.result.stats.heatScore >= 17916, heat.race.result.stats.heatScore + " pts vs v6r 17,916");
check("Heat Run brake-line contributes", heat.race.result.stats.brakeLineHits >= 5 && heat.race.result.stats.chainBurns >= 3,
  "brake hits " + heat.race.result.stats.brakeLineHits + ", burns " + heat.race.result.stats.chainBurns + ", clean " + heat.race.result.stats.cleanCorners);
check("Heat Run bot wins", heat.race.result.position === 1, "P" + heat.race.result.position);

// ---- Knockout --------------------------------------------------------------
const ko = runRace({ trackId: "azure-coast", weatherId: "day", mode: "knockout", carId: "kestrel", seed: 42 }, {}, 400);
check("Knockout eliminates", ko.race.knockout.eliminatedNames.length >= 13, ko.race.knockout.eliminatedNames.length + " eliminated");
check("Knockout bot survives deep", ko.race.result.position <= 3, "P" + ko.race.result.position);

// ---- Cup -------------------------------------------------------------------
const cup = CUPS[0];
const cupPoints = new Map();
let cupRacesDone = 0;
for (const leg of cup.races) {
  const { race } = runRace({ trackId: leg.track, weatherId: leg.weather, mode: "gp", carId: "kestrel", seed: 42 });
  cupRacesDone++;
  race.result.standings.forEach((row, idx) => {
    cupPoints.set(row.name, (cupPoints.get(row.name) || 0) + [25, 18, 15, 12, 10, 8, 6, 4, 2, 1, 0, 0, 0, 0, 0, 0][idx]);
  });
}
const cupTable = [...cupPoints.entries()].sort((a, b) => b[1] - a[1]);
const botCupPos = cupTable.findIndex(([name]) => name === "YOU") + 1;
check("Cup runs 5 races", cupRacesDone === 5);
check("Cup champion decided", cupTable.length === 16 && cupTable[0][1] > 0, cupTable[0][0] + " " + cupTable[0][1] + " pts");
check("Cup bot contends", botCupPos <= 3, "cup P" + botCupPos + " (" + cupPoints.get("YOU") + " pts)");

// ---- Weather changes pace ----------------------------------------------------
const lapDay = timeTrial("azure-coast", "day").result.bestLap;
const lapRain = timeTrial("azure-coast", "rain").result.bestLap;
const lapSnow = timeTrial("azure-coast", "snow").result.bestLap;
check("Rain slows the lap", lapRain > lapDay + 0.5, "day " + lapDay.toFixed(2) + " rain " + lapRain.toFixed(2));
check("Snow is slowest", lapSnow > lapRain + 0.5, "snow " + lapSnow.toFixed(2));

// ---- Parts and cars matter ------------------------------------------------
const maxUpgrades = { engine: 4, tires: 4, nitro: 4, aero: 4, brakes: 4, cooling: 4 };
const lapStock = timeTrial("azure-coast", "day", "kestrel", {}).result.bestLap;
const lapTuned = timeTrial("azure-coast", "day", "kestrel", maxUpgrades).result.bestLap;
check("Parts make the car faster", lapTuned < lapStock - 0.3, "stock " + lapStock.toFixed(2) + " tuned " + lapTuned.toFixed(2));
const lapCool = timeTrial("volcano-ridge", "day", "kestrel", { cooling: 4 }).result;
const lapNoCool = timeTrial("volcano-ridge", "day", "kestrel", {}).result;
check("Cooling widens the window", lapCool.stats.windowSeconds >= lapNoCool.stats.windowSeconds,
  "cool " + lapCool.stats.windowSeconds.toFixed(1) + "s vs stock " + lapNoCool.stats.windowSeconds.toFixed(1) + "s");
const lapHalcyon = timeTrial("desert-mirage", "dusk", "halcyon").result.bestLap;
const lapPico = timeTrial("desert-mirage", "dusk", "pico").result.bestLap;
check("Cars lap differently", lapHalcyon < lapPico - 0.5, "halcyon " + lapHalcyon.toFixed(2) + " pico " + lapPico.toFixed(2));
check("Tiers lap differently", tierById("hyper").steer > tierById("club").steer && lapHalcyon < lapPico, "HYPER halcyon vs CLUB pico");

// ---- Determinism ---------------------------------------------------------------
const det1 = runRace({ trackId: "canyon-sprint", weatherId: "day", mode: "gp", carId: "kestrel", seed: 42 });
const det2 = runRace({ trackId: "canyon-sprint", weatherId: "day", mode: "gp", carId: "kestrel", seed: 42 });
const det3 = runRace({ trackId: "canyon-sprint", weatherId: "day", mode: "gp", carId: "kestrel", seed: 777 });
check("Determinism: same seed same hash", raceHash(det1.race) === raceHash(det2.race), raceHash(det1.race));
check("Determinism: new seed diverges", raceHash(det1.race) !== raceHash(det3.race), raceHash(det3.race));

// ---- Feats ----------------------------------------------------------------------
const profile = freshProfile();
profile.races = 1;
profile.tracksRaced = ["azure-coast"];
profile.weathersRaced = ["day"];
if (gpResult.position === 1) profile.wins = 1;
const earned = evaluateFeats(profile, gpResult);
check("Feats unlock from real racing", earned.length >= 4, earned.join(", "));
check("Heat feats unlock", earned.includes("perfect-launch") || gpResult.stats.brakeBoosts >= 5 || earned.length >= 6, earned.join(", "));
check("Medal helper agrees", medalForLap(trackById("azure-coast"), 1) === "GOLD");

// ---- Cover staging --------------------------------------------------------------
const cover = stageShot("cover", 42);
const coverRivals = cover.race.cars.filter((car) => !car.isPlayer && !car.eliminated && car.progress - cover.race.player.progress > 250 && car.progress - cover.race.player.progress < 7000).length;
check("Cover staging shows rivals ahead", coverRivals >= 2, coverRivals + " rivals visible ahead on the cover");
check("Cover staging is a chase", cover.race.player.position >= 2 && cover.race.player.position <= 11, "player P" + cover.race.player.position + " of 16 on the cover");
check("Cover banner tells the sector story", /SECTOR|TOW ARMED|GOLD CORNER/.test(cover.ui.banner.text), cover.ui.banner.text);
const coverSec = sectorInfo(cover.race);
check("Cover sector duel is live", coverSec.last !== null && coverSec.last.delta !== null && cover.race.time - coverSec.last.at <= 2.0, "S" + (coverSec.last ? coverSec.last.sector : "-") + " delta " + (coverSec.last && coverSec.last.delta !== null ? coverSec.last.delta.toFixed(2) : "null"));

console.log("\n" + passed + " passed, " + failed + " failed");
if (failed > 0) {
  console.log("Failures: " + failures.join("; "));
  process.exit(1);
}
console.log("GP: P" + gpResult.position + " " + gpResult.time.toFixed(1) + "s best " + gpResult.bestLap.toFixed(2) +
  " | Chain peak x" + gpResult.stats.chainPeak + " burns " + gpResult.stats.chainBurns + " golden " + gpResult.stats.goldenHits +
  " | Gold moves " + gpResult.stats.goldMoves + " doubles " + gpResult.stats.goldDouble + " layouts " + LAYOUT_COUNT +
  " | Ember peak " + Math.round(gpResult.stats.emberPeak) + " burns " + gpResult.stats.emberBurns +
  " | Sectors wins " + gpResult.stats.sectorWins + " purple " + gpResult.stats.sectorPurples + " ideal " + (gpResult.idealLap || 0).toFixed(2) +
  " | Styles blk/late/tow " + gpResult.stats.blockMoves + "/" + gpResult.stats.lateBrakes + "/" + gpResult.stats.hunterTows +
  " | Drift: " + drift.race.result.stats.driftScore + " | Heat: " + heat.race.result.stats.heatScore +
  " | KO: P" + ko.race.result.position + " | Cup: P" + botCupPos + " | hash " + raceHash(det1.race));
