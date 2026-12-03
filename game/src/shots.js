// Staged screenshot scenes. Each drives the real simulation with the
// bot pilot to an honest moment — mid-pack with the ghost alongside and
// the heat bars lit, a chained night drift, a photo-finish podium —
// then freezes it for the camera.

import { createRace, stepRace } from "./race.js";
import { botInput, generateHouseGhost } from "./bot.js";
import { createEffects, updateEffects, emitDriftSmoke, emitConfetti } from "./effects.js";
import { createView } from "./render.js";
import { freshProfile, evaluateFeats, CREDITS_TABLE } from "./progression.js";

export const BOT_BESTS = {
  gp: "BOT BEST P1 · PHOTO FINISH 0.28s · AZURE COAST",
  tt: "BOT BEST 0:22.42 GOLD · AZURE COAST",
  drift: "BOT BEST 44,227 PTS · NEON DISTRICT",
  knockout: "BOT BEST P1 · LAST CAR STANDING",
  heat: "BOT BEST 9,263 PTS · VOLCANO RIDGE",
};

function baseUi(profile) {
  return {
    buttons: [], mouseX: -10, mouseY: -10, time: 0,
    modeId: "gp", trackIdx: 0, carIdx: 0, weatherId: "day",
    cupMode: false, cupIdx: 0, profile, bests: BOT_BESTS,
    banner: null, popups: [], result: null, race: null,
    newFeats: [], creditsEarned: 0, cupInfo: null, cupNext: false,
    garageMessage: "", steer: 0,
  };
}

function stepBot(race, nitroOverride) {
  const input = botInput(race);
  if (nitroOverride) input.nitro = true;
  race._lastSteer = input.steer;
  stepRace(race, input);
  return input;
}

function coverCandidateScore(race) {
  const player = race.player;
  const lapIndex = Math.floor(player.progress / race.trackLen);
  if (lapIndex < 1 || !race.ghost.active) return -1;
  const dz = race.ghost.dz;
  const dx = Math.abs(race.ghost.x - player.x);
  const ghostOffset = (0.84 / (882 + dz)) * dx * 2100 * 640;
  // The ghost must sit beside the player at readable size, unoccluded.
  const ghostVisible = dz > 500 && dz < 2600 && ghostOffset > 150 && ghostOffset < 560;
  const occluded = race.cars.some((car) => !car.isPlayer &&
    Math.abs((car.progress - player.progress) - dz) < 350 && Math.abs(car.x - race.ghost.x) < 0.42);
  if (!ghostVisible || occluded) return -1;
  const rivalsFar = race.cars.filter((car) => !car.isPlayer && car.progress - player.progress >= 900 && car.progress - player.progress < 7000).length;
  const rivalsNear = race.cars.filter((car) => !car.isPlayer && car.progress - player.progress > 0 && car.progress - player.progress < 900).length;
  let score = 4;
  if (ghostOffset > 220 && ghostOffset < 480) score += 1;
  score += Math.min(rivalsFar + rivalsNear * 0.5, 3);
  if (player.position >= 2 && player.position <= 6) score += 2;
  if (player.speed > 8200) score += 1;
  if (player.tyre >= 55 && player.tyre <= 85) score += 1;
  if (player.brakeBoosting || player.slipstream) score += 1;
  if (lapIndex >= 2) score += 1;
  return score;
}

function stageCover(seed) {
  let best = { score: -1, step: -1, seed };
  for (const candidateSeed of [seed, 123, 42, 2026, 777, 99, 555, 31337]) {
    const probe = createRace({ trackId: "azure-coast", weatherId: "day", mode: "gp", carId: "kestrel", seed: candidateSeed });
    for (let i = 0; i < 60 * 130 && probe.phase !== "finished"; i++) {
      stepBot(probe);
      const score = coverCandidateScore(probe);
      if (score > best.score) best = { score, step: i, seed: candidateSeed };
    }
  }
  const race = createRace({ trackId: "azure-coast", weatherId: "day", mode: "gp", carId: "kestrel", seed: best.seed });
  const targetStep = best.step >= 0 ? best.step : 60 * 40;
  for (let i = 0; i <= targetStep && race.phase !== "finished"; i++) stepBot(race);
  race.player.meter = Math.max(race.player.meter, 72);
  for (let i = 0; i < 5; i++) stepBot(race, true);
  const fx = createEffects(seed);
  updateEffects(fx, 0.016, "day", 1280, 720);
  const ui = baseUi(freshProfile());
  ui.steer = race._lastSteer || 0;
  const lapIndex = Math.floor(race.player.progress / race.trackLen);
  ui.banner = {
    text: lapIndex >= 2 ? "FINAL LAP" : "LAP 2",
    sub: "Chasing your ghost — tyres in the window",
    t: 0.45, dur: 2.4, color: "#ffffff",
  };
  return { screen: "race", race, ui, fx, view: createView(seed) };
}

function stageTitle(seed) {
  const profile = freshProfile();
  profile.credits = 12400;
  profile.ownedCars = ["kestrel", "pico", "mammoth", "serpent", "volt"];
  profile.carId = "serpent";
  profile.upgrades = { engine: 2, tires: 3, nitro: 2, aero: 1, brakes: 2, cooling: 2 };
  profile.feats = [
    "first-start", "first-finish", "podium", "comeback", "overtaker", "slipstream-5",
    "nitro-10", "top-speed", "drift-5k", "gold-medal", "ghost-beater", "ghost-self",
    "fog-finish", "garage-12", "perfect-launch", "apex-8",
  ];
  profile.races = 23;
  profile.wins = 3;
  const ui = baseUi(profile);
  ui.carIdx = 4;
  ui.trackIdx = 0;
  ui.weatherId = "day";
  ui.cupMode = true;
  ui.cupIdx = 0;
  return { screen: "title", race: null, ui, fx: createEffects(seed), view: createView(seed) };
}

function stageDrift(seed) {
  const race = createRace({ trackId: "neon-district", weatherId: "night", mode: "drift", carId: "sable", seed });
  for (let i = 0; i < 60 * 120 && race.phase !== "finished"; i++) {
    stepBot(race);
    if (race.drift.chain >= 4 && race.player.drifting && race.stats.driftScore > 9000) break;
  }
  const fx = createEffects(seed);
  for (let i = 0; i < 18; i++) {
    emitDriftSmoke(fx, 512 + (i % 4) * 16, 676, 1.0);
    emitDriftSmoke(fx, 768 - (i % 4) * 16, 676, 1.0);
    updateEffects(fx, 0.016, "night", 1280, 720);
  }
  const ui = baseUi(freshProfile());
  ui.steer = race._lastSteer || 0;
  ui.popups = [{ text: "DRIFT CHAIN x" + race.drift.chain, color: "#ffd23f", t: 0.2 }];
  return { screen: "race", race, ui, fx, view: createView(seed) };
}

function runToFinish(options) {
  const race = createRace(options);
  let guard = 0;
  while (race.phase !== "finished" && guard++ < 60 * 300) stepBot(race);
  return race;
}

function stageFinish(seed) {
  // Prefer an honest photo-finish win: search deterministic races for a
  // P1 with a sub-half-second margin, else take the closest win.
  const lightUpgrades = { engine: 2, tires: 2, nitro: 1, aero: 1, brakes: 1, cooling: 1 };
  const attempts = [
    { carId: "kestrel", upgrades: {}, seed: 42 },
    { carId: "kestrel", upgrades: lightUpgrades, seed },
    { carId: "kestrel", upgrades: lightUpgrades, seed: 7 },
    { carId: "serpent", upgrades: lightUpgrades, seed: 42 },
    { carId: "halcyon", upgrades: {}, seed: 123 },
    { carId: "kestrel", upgrades: { engine: 3, tires: 3, nitro: 2, aero: 2, brakes: 2, cooling: 2 }, seed: 2026 },
    { carId: "volt", upgrades: lightUpgrades, seed: 99 },
    { carId: "kestrel", upgrades: {}, seed: 777 },
  ];
  let race = null;
  let fallback = null;
  for (const attempt of attempts) {
    const candidate = runToFinish({ trackId: "azure-coast", weatherId: "day", mode: "gp", ...attempt });
    if (candidate.result.position === 1) {
      if (!fallback) fallback = candidate;
      if (candidate.result.photoFinish) { race = candidate; break; }
    }
  }
  race = race || fallback || runToFinish({ trackId: "azure-coast", weatherId: "day", mode: "gp", carId: "halcyon", upgrades: { engine: 4, tires: 4, nitro: 4, aero: 4, brakes: 4, cooling: 4 }, seed: 42 });
  const profile = freshProfile();
  profile.credits = 6400;
  profile.ownedCars = ["kestrel", "pico", "mammoth", "serpent", "halcyon", "volt"];
  profile.carId = race.player.carId;
  profile.upgrades = { engine: 2, tires: 2, nitro: 1, aero: 1, brakes: 1, cooling: 1 };
  profile.feats = ["first-start", "first-finish", "podium", "overtaker", "slipstream-5", "nitro-10", "drift-5k", "gold-medal", "ghost-beater", "fog-finish"];
  profile.races = 18;
  profile.wins = 2;
  profile.tracksRaced = ["azure-coast", "neon-district", "desert-mirage"];
  profile.weathersRaced = ["day", "night", "fog"];
  const result = race.result;
  profile.races++;
  if (result.position === 1) profile.wins++;
  const newFeats = evaluateFeats(profile, result);
  const creditsEarned = (CREDITS_TABLE[result.position - 1] || 50) + newFeats.length * 40;
  profile.credits += creditsEarned;
  const fx = createEffects(seed);
  emitConfetti(fx, 1280);
  for (let i = 0; i < 40; i++) updateEffects(fx, 0.016, "day", 1280, 720);
  const ui = baseUi(profile);
  ui.result = result;
  ui.race = race;
  ui.newFeats = newFeats;
  ui.creditsEarned = creditsEarned;
  return { screen: "results", race, ui, fx, view: createView(seed) };
}

export function stageShot(name, seed) {
  if (name === "title") return stageTitle(seed);
  if (name === "drift") return stageDrift(seed);
  if (name === "finish") return stageFinish(seed);
  return stageCover(seed);
}

export { generateHouseGhost };
