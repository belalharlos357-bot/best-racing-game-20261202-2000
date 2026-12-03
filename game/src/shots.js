import { createRace, stepRace } from "./race.js";
import { botInput, generateHouseGhost } from "./bot.js";
import { createView } from "./render.js";
import { createEffects, updateEffects, emitDriftSmoke, emitConfetti } from "./effects.js";
import { freshProfile, evaluateFeats, FEATS, CREDITS_TABLE } from "./progression.js";
import { TRACKS } from "./tracks.js";
import { CARS } from "./cars.js";

export const BOT_BESTS = {
 gp: "BOT BEST P1 · CHAIN x7 · EMBER 56 · 14 TOW PASSES · AZURE COAST",
 tt: "BOT BEST 0:21.58 GOLD · AZURE COAST",
 drift: "BOT BEST 47,141 PTS · NEON DISTRICT",
 knockout: "BOT BEST P1 · LAST CAR STANDING",
 heat: "BOT BEST 17,916 PTS · VOLCANO RIDGE",
};

function baseUi(overrides = {}) {
 const profile = freshProfile();
 profile.credits = 5200;
 profile.bestLap = { "azure-coast": 21.58 };
 const ui = {
  screen: "race", profile, bests: { ...BOT_BESTS },
  modeId: "gp", trackIdx: 0, carIdx: 0, weatherId: "day",
  cupMode: false, cupIdx: 0, cup: null,
  buttons: [], mouseX: -99, mouseY: -99, time: 12,
  race: null, result: null, newFeats: [], creditsEarned: 0,
  cupInfo: "", cupNext: false, garageMessage: "",
  banner: null, popups: [], steer: 0, paused: false,
 };
 return Object.assign(ui, overrides);
}

function trackIdxOf(id) { return Math.max(0, TRACKS.findIndex((t) => t.id === id)); }
function carIdxOf(id) { return Math.max(0, CARS.findIndex((c) => c.id === id)); }

function stepBot(race) {
 stepRace(race, botInput(race));
 race.events.length = 0;
}

function packAhead(race, maxDz) {
 let n = 0;
 for (const car of race.cars) {
  if (car.isPlayer || car.eliminated) continue;
  const dz = car.progress - race.player.progress;
  if (dz > 0 && dz < maxDz) n++;
 }
 return n;
}

function stageCover(seed) {
 const house = generateHouseGhost("azure-coast", "day", "kestrel", {}, seed);
 const probes = [seed, 123, 42, 2026, 777, 99, 555, 31337, 1, 5, 11, 23, 314, 2718];
 let best = null;
 for (const probeSeed of probes) {
  const race = createRace({ trackId: "azure-coast", weatherId: "day", mode: "gp", carId: "kestrel", upgrades: {}, seed: probeSeed, houseGhost: house });
  for (let step = 0; step < 60 * 75 && !race.result; step++) {
   stepBot(race);
   if (race.phase !== "racing" || step < 60 * 8) continue;
   let score = 0;
   const g = race.ghost;
   if (g.active && g.dz > 250 && g.dz < 3400) {
    score += 10;
    const lat = Math.abs(g.x - race.player.x);
    if (lat > 0.18 && lat < 1.05) score += 6;
   }
   if (race.chain.count >= 3) score += 5;
   else if (race.chain.count >= 2) score += 2;
   if (race.player.emberT > 0) score += 7;
   else if (race.player.ember >= 40) score += 3;
   const lapDist = ((race.player.progress % race.trackLen) + race.trackLen) % race.trackLen;
   const gDz = (race.chain.goldenSeg * 200 - lapDist + race.trackLen) % race.trackLen;
   if (gDz > 400 && gDz < 9000) score += 3;
   if (race.brakeCue.distM >= 0 && race.brakeCue.distM < 90) score += 3;
   score += Math.min(4, packAhead(race, 3000));
   if (race.player.slipstream) score += 2;
   if (!best || score > best.score) best = { seed: probeSeed, step, score };
  }
 }
 const race = createRace({ trackId: "azure-coast", weatherId: "day", mode: "gp", carId: "kestrel", upgrades: {}, seed: best.seed, houseGhost: house });
 for (let step = 0; step <= best.step; step++) stepBot(race);
 race.player.meter = Math.max(race.player.meter, 72);
 if (!race.player.nitroActive) race.player.braking = true;
 const lap = Math.floor(race.player.progress / race.trackLen) + 1;
 const ui = baseUi({
  race, modeId: "gp", trackIdx: trackIdxOf("azure-coast"), carIdx: carIdxOf("kestrel"), weatherId: "day",
  banner: { text: lap >= 3 ? "FINAL LAP" : lap === 2 ? "LAP 2" : "GHOST CHASE", sub: "Chase the ghost · burn the chain · spend embers", color: "#ffd23f", t: 0.4, dur: 2.4 },
  popups: race.player.emberT > 0 ? [{ text: "EMBER BURN x" + Math.round(race.player.emberPow) + "!", color: "#ff9f43", t: 0.3 }] : race.chain.count >= 3 ? [{ text: "APEX CHAIN x" + race.chain.count + "!", color: "#ffd23f", t: 0.3 }] : [],
 });
 return { race, fx: createEffects(seed), view: createView(seed), ui, screen: "race" };
}

function stageGrid(seed) {
 let best = null;
 for (const probeSeed of [seed, 42, 7, 123, 2026]) {
  const race = createRace({ trackId: "desert-mirage", weatherId: "dusk", mode: "gp", carId: "kestrel", upgrades: {}, seed: probeSeed });
  for (let step = 0; step < 60 * 30 && !race.result; step++) {
   stepBot(race);
   if (race.phase !== "racing" || race.time < 1.5 || race.time > 22) continue;
   let score = packAhead(race, 5000) * 2;
   if (race.player.slipstream) score += 8;
   if (race.player.towT > 0.2) score += 4;
   if (race.player.ember >= 25) score += 3;
   if (race.stats.blockMoves > 0) score += 2;
   if (race.player.position >= 6 && race.player.position <= 12) score += 3;
   if (race.launch.quality === "PERFECT") score += 5;
   if (!best || score > best.score) best = { seed: probeSeed, step, score };
  }
 }
 const race = createRace({ trackId: "desert-mirage", weatherId: "dusk", mode: "gp", carId: "kestrel", upgrades: {}, seed: best.seed });
 for (let step = 0; step <= best.step; step++) stepBot(race);
 const ui = baseUi({
  race, modeId: "gp", trackIdx: trackIdxOf("desert-mirage"), carIdx: carIdxOf("kestrel"), weatherId: "dusk",
  banner: { text: "EMBER BANK", sub: "Blockers, late-brakers, tow hunters — bank and burn", color: "#ff9f43", t: 0.4, dur: 2.4 },
  popups: race.launch.quality === "PERFECT" ? [{ text: "PERFECT LAUNCH!", color: "#7dff8a", t: 0.3 }] : [],
 });
 return { race, fx: createEffects(seed), view: createView(seed), ui, screen: "race" };
}

function stageDrift(seed) {
 const race = createRace({ trackId: "neon-district", weatherId: "night", mode: "drift", carId: "sable", upgrades: {}, seed });
 let guard = 0;
 while (guard < 60 * 150 && !race.result) {
  stepBot(race);
  guard++;
  if (race.drift.chain >= 4 && race.player.drifting && race.stats.driftScore > 9000) break;
 }
 for (let i = 0; i < 10; i++) stepBot(race);
 const fx = createEffects(seed);
 for (let i = 0; i < 7; i++) {
  emitDriftSmoke(fx, 640 - 105, 688, 1.3);
  emitDriftSmoke(fx, 640 + 105, 688, 1.3);
 }
 for (let i = 0; i < 8; i++) updateEffects(fx, 0.016, "night", 1280, 720);
 const ui = baseUi({
  race, modeId: "drift", trackIdx: trackIdxOf("neon-district"), carIdx: carIdxOf("sable"), weatherId: "night",
  banner: { text: "DRIFT ATTACK", sub: "Neon District · headlights on", color: "#ff5470", t: 0.4, dur: 2.4 },
  popups: [{ text: "DRIFT CHAIN x" + race.drift.chain, color: "#ffd23f", t: 0.3 }],
 });
 return { race, fx, view: createView(seed), ui, screen: "race" };
}

function stageFinish(seed) {
 const attempts = [
  { trackId: "azure-coast", weatherId: "day", carId: "kestrel", seed },
  { trackId: "azure-coast", weatherId: "day", carId: "kestrel", seed: 42 },
  { trackId: "azure-coast", weatherId: "day", carId: "kestrel", seed: 7 },
  { trackId: "desert-mirage", weatherId: "dusk", carId: "halcyon", seed },
 ];
 let chosen = null;
 for (const attempt of attempts) {
  const race = createRace({ ...attempt, mode: "gp", upgrades: {} });
  let guard = 0;
  while (!race.result && guard < 60 * 240) { stepBot(race); guard++; }
  if (!race.result) continue;
  const margin = race.result.marginSeconds == null ? 99 : race.result.marginSeconds;
  const score = (race.result.position === 1 ? 100 : 0) - margin;
  if (!chosen || score > chosen.score) chosen = { race, score };
  if (race.result.position === 1 && margin < 0.5) break;
 }
 const race = chosen.race;
 const profile = freshProfile();
 profile.credits = 5200;
 profile.races = 1;
 profile.bestLap = { "azure-coast": 21.58 };
 const earned = evaluateFeats(profile, race.result);
 const newFeats = earned.slice(0, 4).map((id) => FEATS.find((f) => f.id === id)).filter(Boolean);
 const creditsEarned = (CREDITS_TABLE[race.result.position - 1] || 35) + newFeats.length * 40;
 const fx = createEffects(seed);
 emitConfetti(fx, 1280); emitConfetti(fx, 1280); emitConfetti(fx, 1280);
 for (let i = 0; i < 10; i++) updateEffects(fx, 0.016, race.weather.id, 1280, 720);
 const ui = baseUi({
  race, result: race.result, newFeats, creditsEarned, profile,
  modeId: "gp", trackIdx: trackIdxOf(race.track.id), carIdx: carIdxOf("kestrel"), weatherId: race.weather.id,
  screen: "results",
 });
 return { race, fx, view: createView(seed), ui, screen: "results" };
}

export function stageShot(name, seed) {
 switch (name) {
  case "grid": return stageGrid(seed);
  case "drift": return stageDrift(seed);
  case "finish": return stageFinish(seed);
  case "cover":
  default: return stageCover(seed);
 }
}
