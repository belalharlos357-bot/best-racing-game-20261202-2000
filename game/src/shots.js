import { createRace, stepRace } from "./race.js";
import { botInput, generateHouseGhost } from "./bot.js";
import { createView } from "./render.js";
import { createEffects, updateEffects, emitDriftSmoke, emitConfetti } from "./effects.js";
import { freshProfile, evaluateFeats, FEATS, CREDITS_TABLE } from "./progression.js";
import { TRACKS } from "./tracks.js";
import { CARS } from "./cars.js";
const mx = Math.max, ab = Math.abs, fl = Math.floor;
export const BOT_BESTS = {
 gp: "BOT BEST P1 67.00s · CHAIN x7 · EMBER 73 · GOLD MOVES · AZURE",
 tt: "BOT BEST 0:21.58 GOLD · 24 LAYOUTS · AZURE COAST",
 drift: "BOT BEST 47,141 PTS · NEON DISTRICT",
 knockout: "BOT BEST P1 · LAST CAR STANDING",
 heat: "BOT BEST 18,419 PTS · VOLCANO RIDGE" };
function baseUi(overrides = {}) { const profile = freshProfile(); profile.credits = 5200;
 profile.bestLap = { "azure-coast": 21.58, "azure-coast-rev": 21.48 };
 const ui = { screen: "race", profile, bests: { ...BOT_BESTS },
  modeId: "gp", trackIdx: 0, carIdx: 0, weatherId: "day", reversed: false,
  cupMode: false, cupIdx: 0, cup: null, buttons: [], mouseX: -99, mouseY: -99, time: 12,
  race: null, result: null, newFeats: [], creditsEarned: 0,
  cupInfo: "", cupNext: false, garageMessage: "", banner: null, popups: [], steer: 0, paused: false };
 return Object.assign(ui, overrides); }
function trackIdxOf(id) { return mx(0, TRACKS.findIndex((t) => t.id === id)); }
function carIdxOf(id) { return mx(0, CARS.findIndex((c) => c.id === id)); }
function stepBot(race) { stepRace(race, botInput(race)); race.events.length = 0; }
function curveAhead(race) { const segIdx = fl(race.player.progress / 200) % race.segments.length;
 let peak = 0;
 for (let k = 4; k <= 22; k++) peak = mx(peak, ab(race.segments[(segIdx + k) % race.segments.length].curve));
 return peak; }
function rivalsVisible(race, maxDz = 7000) { let n = 0;
 for (const car of race.cars) { if (car.isPlayer || car.eliminated) continue;
  const dz = car.progress - race.player.progress; if (dz > 250 && dz < maxDz) n++; }
 return n; }
function coverScore(race, strict = true) { const p = race.player, sec = race.sectors, g = race.ghost;
 const rivals = rivalsVisible(race);
 if (rivals < (strict ? 2 : 1) || p.position < 2 || p.position > (strict ? 8 : 11)) return -1;
 if (!sec.last || sec.last.delta === null || race.time - sec.last.at > (strict ? 2 : 3.2)) return -1;
 let score = rivals * 10 + mx(0, 7 - p.position) * 3;
 if (sec.last.delta <= 0) score += 18;
 if (sec.last.purple) score += 12;
 if (p.slipstream) score += 14;
 if (p.towArmT > 0) score += 6;
 const curve = curveAhead(race);
 if (curve > 2.4) score += 10; else if (curve > 1.6) score += 5;
 if (race.chain.count >= 3) score += 6; else if (race.chain.count >= 2) score += 3;
 if (g.active && g.dz > 250 && g.dz < 3400) score += 5;
 const lapDist = ((p.progress % race.trackLen) + race.trackLen) % race.trackLen;
 const lapIdx = fl(p.progress / race.trackLen);
 if (lapIdx === race.laps - 1 && lapDist > race.trackLen - 11000) score += 12;
 const gDz = (race.chain.goldenSeg * 200 - lapDist + race.trackLen) % race.trackLen;
 if (gDz > 900 && gDz < 5200) score += 6;
 if (p.emberT > 0) score += 3;
 if (p.speed > 9000) score += 3;
 return score; }
function stageCover(seed) { const house = generateHouseGhost("azure-coast", "day", "kestrel", {}, seed);
 const probeSeeds = [seed, 123, 42, 2026, 777, 99, 555, 31337, 1, 5, 11, 23, 314, 2718, 7, 2024, 8080, 606, 4242, 9001];
 let best = null;
 for (const strict of [true, false]) { for (const probeSeed of probeSeeds) {
   const race = createRace({ trackId: "azure-coast", weatherId: "day", mode: "gp", carId: "kestrel", upgrades: {}, seed: probeSeed, houseGhost: house });
   for (let step = 0; step < 60 * 75 && !race.result; step++) { stepBot(race); if (race.phase !== "racing" || race.time < 9) continue;
    const score = coverScore(race, strict);
    if (score >= 0 && (!best || score > best.score)) best = { seed: probeSeed, step, score }; } }
  if (best) break; }
 const race = createRace({ trackId: "azure-coast", weatherId: "day", mode: "gp", carId: "kestrel", upgrades: {}, seed: best.seed, houseGhost: house });
 for (let step = 0; step <= best.step; step++) stepBot(race);
 race.player.meter = mx(race.player.meter, 72);
 const sec = race.sectors, p = race.player;
 const sectorWin = sec.last && sec.last.delta !== null && sec.last.delta <= 0;
 const banner = sectorWin
  ? { text: "SECTOR " + sec.last.sector + " -" + ab(sec.last.delta).toFixed(2) + "s" + (sec.last.purple ? " · PURPLE" : ""), sub: "Beat the ghost sector by sector · purple is fastest", color: sec.last.purple ? "#d28bff" : "#7dff8a", t: .4, dur: 2.4 }
  : p.slipstream
   ? { text: "TOW ARMED — PASS FOR P" + (p.position - 1), sub: "Hold the slipstream · steal the tow · 16-car pack", color: "#38e1ff", t: .4, dur: 2.4 }
   : { text: "GOLD CORNER MOVED", sub: "Lap " + (fl(p.progress / race.trackLen) + 1) + " · Turn " + race.chain.goldenTurn + " · 2x ember in-chain", color: "#ffd23f", t: .4, dur: 2.4 };
 const ui = baseUi({ race, modeId: "gp", trackIdx: trackIdxOf("azure-coast"), carIdx: carIdxOf("kestrel"), weatherId: "day", banner, popups: [] });
 return { race, fx: createEffects(seed), view: createView(seed), ui, screen: "race" }; }
function stageDrift(seed) { const race = createRace({ trackId: "neon-district", weatherId: "night", mode: "drift", carId: "sable", upgrades: {}, seed });
 let guard = 0;
 while (guard < 60 * 150 && !race.result) { stepBot(race); guard++; const p = race.player;
  if (race.drift.chain >= 4 && p.drifting && ab(p.driftAngle) > .25 && race.stats.driftScore > 9000 && curveAhead(race) > 1.8) break; }
 const fx = createEffects(seed);
 for (let i = 0; i < 12; i++) { emitDriftSmoke(fx, 640 - 105, 688, 1.5); emitDriftSmoke(fx, 640 + 105, 688, 1.5); }
 for (let i = 0; i < 4; i++) updateEffects(fx, .016, "night", 1280, 720);
 const ui = baseUi({ race, modeId: "drift", trackIdx: trackIdxOf("neon-district"), carIdx: carIdxOf("sable"), weatherId: "night",
  banner: { text: "DRIFT CHAIN x" + race.drift.chain, sub: "Neon District · slide the corners · headlights on", color: "#ff5470", t: .4, dur: 2.4 }, popups: [] });
 return { race, fx, view: createView(seed), ui, screen: "race" }; }
function stageLayouts(seed) { const race = createRace({ trackId: "azure-coast", weatherId: "day", mode: "gp", carId: "kestrel", upgrades: {}, seed, reversed: true });
 const ui = baseUi({ race, modeId: "gp", trackIdx: trackIdxOf("azure-coast"), carIdx: carIdxOf("kestrel"), weatherId: "day", reversed: true, screen: "title" });
 return { race, fx: createEffects(seed), view: createView(seed), ui, screen: "title" }; }
function stageFinish(seed) { const attempts = [
  { trackId: "azure-coast", weatherId: "day", carId: "kestrel", seed: 42, reversed: true },
  { trackId: "azure-coast", weatherId: "day", carId: "kestrel", seed },
  { trackId: "azure-coast", weatherId: "day", carId: "kestrel", seed: 42 },
  { trackId: "desert-mirage", weatherId: "dusk", carId: "halcyon", seed, reversed: true } ];
 let chosen = null;
 for (const attempt of attempts) { const race = createRace({ ...attempt, mode: "gp", upgrades: {} }); let guard = 0;
  while (!race.result && guard < 60 * 240) { stepBot(race); guard++; }
  if (!race.result) continue;
  const margin = race.result.marginSeconds == null ? 99 : race.result.marginSeconds;
  const score = (race.result.position === 1 ? 100 : 0) - margin;
  if (!chosen || score > chosen.score) chosen = { race, score };
  if (race.result.position === 1 && margin < .5) break; }
 const race = chosen.race, profile = freshProfile();
 profile.credits = 5200; profile.races = 1; profile.bestLap = { "azure-coast": 21.58 };
 const earned = evaluateFeats(profile, race.result);
 const newFeats = earned.slice(0, 4).map((id) => FEATS.find((f) => f.id === id)).filter(Boolean);
 const creditsEarned = (CREDITS_TABLE[race.result.position - 1] || 35) + newFeats.length * 40;
 const fx = createEffects(seed);
 emitConfetti(fx, 1280); emitConfetti(fx, 1280); emitConfetti(fx, 1280);
 for (let i = 0; i < 10; i++) updateEffects(fx, .016, race.weather.id, 1280, 720);
 const ui = baseUi({ race, result: race.result, newFeats, creditsEarned, profile,
  modeId: "gp", trackIdx: trackIdxOf(race.track.id), carIdx: carIdxOf("kestrel"), weatherId: race.weather.id, screen: "results" });
 return { race, fx, view: createView(seed), ui, screen: "results" }; }
export function stageShot(name, seed) { switch (name) {
  case "layouts": return stageLayouts(seed);
  case "drift": return stageDrift(seed);
  case "finish": return stageFinish(seed);
  case "cover": default: return stageCover(seed); } }
