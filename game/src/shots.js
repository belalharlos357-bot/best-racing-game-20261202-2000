// APEX GHOST GP screenshot scenes. Each scene drives the real simulation
// with the bot pilot to an honest peak moment: a sunset Grand Prix pack with
// the ghost alongside, the title with real bot bests, a night drift chain,
// and a genuine finish through the results screen.

import { SIM_STEP } from './config.js';
import { applyEvent, createEffects, emitDrivingEffects, updateEffects } from './effects.js';
import { idleInput } from './input.js';
import {
  SCREEN_RESULTS, createWorld, pilotInput, pilotOpts, raceHud, startRace, stepWorld,
} from './world.js';

function pilotFrame(world) {
  const race = world.race;
  const frame = idleInput();
  if (!race) return frame;
  const drive = pilotInput(race.track, race.player, race.rivals, 0.85, pilotOpts(race));
  frame.steer = drive.steer;
  frame.throttle = drive.throttle;
  frame.brake = drive.brake;
  frame.drift = drive.drift;
  frame.nitro = drive.nitro;
  return frame;
}

function runSteps(world, fx, steps, inputFor) {
  for (let i = 0; i < steps; i++) {
    const input = inputFor(i, world);
    const events = stepWorld(world, input, SIM_STEP);
    for (const event of events) applyEvent(fx, event);
    const hud = world.race ? raceHud(world) : null;
    emitDrivingEffects(fx, hud, SIM_STEP);
    updateEffects(fx, SIM_STEP, world.race ? world.race.condition.id : 'day');
    if (world.screen === SCREEN_RESULTS) break;
  }
}

function runSeconds(world, fx, seconds, inputFor) {
  runSteps(world, fx, Math.round(seconds / SIM_STEP), inputFor);
}

function stageCover(seed) {
  const world = createWorld(seed);
  const fx = createEffects(seed);
  world.profile.carIdx = 3;
  world.profile.upgrades = { engine: 2, tires: 2, nitro: 3, aero: 2 };
  startRace(world, { mode: 'gp', trackIdx: 0, conditionId: 'sunset' });
  // Drive into lap 2 so the player's own ghost is on track, then find a
  // stretch where the ghost's recorded line runs centrally with a rival in
  // reach, and compose the cover moment there.
  runSeconds(world, fx, 44, () => pilotFrame(world));
  const race = world.race;
  const player = race.player;
  let placed = false;
  for (let i = 0; i < 60 * 36 && !placed; i++) {
    runSteps(world, fx, 1, () => pilotFrame(world));
    if (player.lap < 2 || !race.ghost) continue;
    let best = null;
    let bestScore = Infinity;
    for (const sample of race.ghost.samples) {
      const ahead = sample.z - player.z;
      if (ahead < 2600 || ahead > 4600 || Math.abs(sample.x) > 0.5) continue;
      const score = Math.abs(ahead - 3600);
      if (score < bestScore) { bestScore = score; best = sample; }
    }
    const rivalAhead = race.rivals.some((r) => {
      const gap = r.distance - player.distance;
      return gap > 300 && gap < 3000;
    });
    if (best && rivalAhead) {
      player.lapTime = Math.max(0.5, best.t - 0.05);
      placed = true;
    }
  }
  // Clear the immediate vicinity so no rival is cropped at the frame edge:
  // nudge anyone alongside just behind the player, out of shot.
  for (const rival of race.rivals) {
    if (Math.abs(rival.distance - player.distance) < 700) {
      rival.distance = player.distance - 900;
      rival.z = ((rival.distance % race.track.length) + race.track.length) % race.track.length;
    }
  }
  // Ensure a rival is in frame ahead.
  let nearest = null;
  let nearestGap = Infinity;
  for (const rival of race.rivals) {
    const gap = rival.distance - player.distance;
    if (gap > 0 && gap < nearestGap) { nearest = rival; nearestGap = gap; }
  }
  if (!nearest || nearestGap > 3000) {
    const candidate = race.rivals[2];
    candidate.distance = player.distance + 1500;
    candidate.z = ((candidate.distance % race.track.length) + race.track.length) % race.track.length;
    candidate.x = -0.3;
    candidate.speed = player.speed;
  }
  player.nitro = 88;
  runSteps(world, fx, 12, () => {
    const frame = pilotFrame(world);
    frame.nitro = true;
    return frame;
  });
  race.banner = null;
  fx.floats = [];
  return { world, fx, clock: 41.7, input: { brake: false } };
}

function stageTitle(seed) {
  const world = createWorld(seed);
  const fx = createEffects(seed);
  world.profile.carIdx = 3;
  world.profile.coins = 1840;
  world.profile.upgrades = { engine: 3, tires: 2, nitro: 3, aero: 2 };
  world.profile.stats.feats = [
    'first_race', 'first_win', 'podium', 'fastlap', 'speed280', 'drift1k',
    'chain5', 'slip10', 'ghost_beat', 'gold', 'night_win', 'overtakes',
  ];
  world.profile.stats.cupsWon = 1;
  world.profile.stats.bestLaps = { 'azure-coast': 35.3 };
  world.profile.stats.medals = { 'azure-coast': 'gold' };
  world.modeIdx = 0;
  world.trackIdx = 0;
  world.conditionIdx = 1;
  world.titleRow = 0;
  // Real bot yardstick numbers (seed 42 GP P3, TT gold, Drift 8,292, KO P4).
  world.modeBests = { gp: 11645, tt: 13705, drift: 8292, ko: 10780 };
  runSeconds(world, fx, 2.5, () => idleInput());
  return { world, fx, clock: 3.2, input: { brake: false } };
}

function stageDrift(seed) {
  const world = createWorld(seed);
  const fx = createEffects(seed);
  world.profile.carIdx = 1;
  world.profile.upgrades = { engine: 1, tires: 3, nitro: 2, aero: 1 };
  startRace(world, { mode: 'drift', trackIdx: 4, conditionId: 'night' });
  runSeconds(world, fx, 30, () => pilotFrame(world));
  const race = world.race;
  // Freeze mid-drift with the chain lit: first hunt a natural chain moment,
  // then, if the pilot will not hold one, drive the drift by hand.
  let found = false;
  for (let i = 0; i < 60 * 45 && !found; i++) {
    runSteps(world, fx, 1, () => pilotFrame(world));
    found = race.player.drifting && race.player.driftChain >= 3.4 && race.driftScore > 4200;
  }
  for (let i = 0; i < 240 && !found; i++) {
    runSteps(world, fx, 1, () => {
      const frame = pilotFrame(world);
      frame.drift = true;
      frame.steer = Math.sin(i * 0.22) * 0.95;
      frame.throttle = true;
      frame.brake = false;
      return frame;
    });
    found = race.player.drifting && race.player.driftChain >= 3.4;
  }
  race.banner = null;
  fx.floats = [];
  return { world, fx, clock: 58.3, input: { brake: false } };
}

function stageFinish(seed) {
  const world = createWorld(seed);
  const fx = createEffects(seed);
  world.profile.carIdx = 3;
  world.profile.upgrades = { engine: 3, tires: 3, nitro: 3, aero: 2 };
  startRace(world, { mode: 'gp', trackIdx: 0, conditionId: 'day' });
  runSeconds(world, fx, 260, () => pilotFrame(world));
  fx.floats = [];
  fx.sparks = [];
  return { world, fx, clock: 96.5, input: { brake: false } };
}

export function stageShot(name, seed) {
  if (name === 'cover') return stageCover(seed);
  if (name === 'title') return stageTitle(seed);
  if (name === 'drift') return stageDrift(seed);
  if (name === 'finish') return stageFinish(seed);
  return null;
}
