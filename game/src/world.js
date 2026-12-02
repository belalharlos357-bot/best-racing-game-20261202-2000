// APEX GHOST GP simulation: race state, player physics (drift, nitro,
// slipstream, contact), eleven rival drivers, the Ghost Rival recorder, four
// modes, championship cups, feats and the bot pilot shared by the headless
// test and the screenshot staging. Pure and DOM-free so Node can drive it.

import {
  CENTRIFUGAL, COIN_TABLE, CONDITIONS, CUPS, FEATS, GRID_SIZE, MAX_SPEED,
  MODES, POINTS_TABLE, SEGMENT_LENGTH, UPGRADE_LEVELS, UPGRADES,
  conditionById, emptyStats, emptyUpgrades, medalForLap, modeById, upgradeStats,
} from './config.js';
import { CARS, RIVALS, carByIndex } from './cars.js';
import { createRandom, hashString } from './random.js';
import { curveAhead, getTrack, segmentAt, wrapZ, SOLID_SPRITES } from './tracks.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_RACE = 'race';
export const SCREEN_RESULTS = 'results';

const ACCEL = MAX_SPEED / 5.2;
const BRAKE = MAX_SPEED / 1.1;
const DECEL = MAX_SPEED / 6;
const OFFROAD_DECEL = MAX_SPEED / 1.4;
const OFFROAD_LIMIT = MAX_SPEED / 3.6;
const NITRO_DRAIN = 34; // charge per second while boosting
const GHOST_SAMPLE_DT = 0.1;

export function createProfile() {
  return { coins: 250, upgrades: emptyUpgrades(), stats: emptyStats(), carIdx: 0 };
}

export function createWorld(seed, profile) {
  return {
    seed, rng: createRandom(seed), time: 0, screen: SCREEN_TITLE,
    profile: profile || createProfile(),
    modeIdx: 0, trackIdx: 0, cupIdx: -1, conditionIdx: 0, titleRow: 0, garageOpen: false, garageRow: 0, helpOpen: false,
    race: null, cup: null, results: null, events: [], paused: false,
    modeBests: { gp: 0, tt: 0, drift: 0, ko: 0 },
  };
}

function emit(world, event) {
  world.events.push(event);
}

function newPlayer(carIdx) {
  return {
    carIdx, distance: 0, z: 0, x: 0, speed: 0, lap: 0, lapTime: 0, lastLap: 0, bestLap: 0,
    finished: false, finishTime: 0, position: GRID_SIZE, startPosition: GRID_SIZE,
    nitro: 30, nitroActive: false, slipTimer: 0, slipActive: false, slipstreams: 0,
    driftAngle: 0, drifting: false, driftPoints: 0, driftChain: 1, chainTimer: 0, maxChain: 1,
    driftRacePoints: 0, contacts: 0, overtakes: 0, offroad: false, topSpeedKmh: 0,
    nitroFinish: false, steerVis: 0, crashTimer: 0,
  };
}

function newRival(def, slot) {
  return {
    name: def.name, carIdx: def.car, color: def.color, skill: def.skill, aggression: def.aggression,
    distance: -(slot + 1) * 420, z: 0, x: (slot % 2 === 0 ? -0.42 : 0.42), speed: 0,
    lap: 0, finished: false, finishTime: 0, eliminated: false, lane: 0, mistakeTimer: 0,
    wobble: (slot * 1.37) % 6.28,
  };
}

// One physics step for any car-shaped body. ctx: {track, grip, stats, car}.
export function stepCarPhysics(body, input, dt, ctx) {
  const { track, grip, stats, car } = ctx;
  const seg = segmentAt(track, body.z);
  const speedPct = body.speed / MAX_SPEED;
  const topSpeed = MAX_SPEED * car.top * stats.topSpeed * (body.nitroActive ? stats.nitroBoost : 1);
  const dx = dt * 2.3 * speedPct * grip * car.grip * stats.grip;

  body.steerVis = input.steer;
  body.x += dx * input.steer * (body.drifting ? 1.45 : 1);
  // Centrifugal push does not scale with grip: low grip means less steering
  // authority against the same outward force, so wet corners demand braking.
  body.x -= dt * 2.3 * speedPct * speedPct * seg.curve * CENTRIFUGAL * stats.calm;

  if (input.throttle) body.speed += ACCEL * car.accel * dt * (body.nitroActive ? 1.5 : 1);
  else body.speed -= DECEL * dt;
  if (input.brake) body.speed -= BRAKE * dt;

  body.offroad = Math.abs(body.x) > 1;
  if (body.offroad && body.speed > OFFROAD_LIMIT) body.speed -= OFFROAD_DECEL * dt;
  if (body.drifting) body.speed -= MAX_SPEED * 0.06 * dt;
  body.speed = Math.max(0, Math.min(topSpeed, body.speed));

  // Roadside contact: solid props just off the tarmac stop a wandering car.
  if (body.crashTimer > 0) body.crashTimer -= dt;
  if (Math.abs(body.x) > 1.25 && body.crashTimer <= 0) {
    for (const sprite of seg.sprites) {
      if (SOLID_SPRITES.has(sprite.kind) && Math.abs(body.x - sprite.offset) < 0.32) {
        body.speed *= 0.32;
        body.crashTimer = 0.7;
        body.x += body.x < sprite.offset ? -0.22 : 0.22;
        if (body.isPlayer) body.contacts += 1;
        body.crashed = true;
        break;
      }
    }
  }
  body.x = Math.max(-2.6, Math.min(2.6, body.x));
  body.distance += body.speed * dt;
  body.z = wrapZ(track, body.distance);
  const lapNow = Math.floor(body.distance / track.length) + 1;
  body.lapCrossed = lapNow > body.lap && body.distance > 0;
  body.lap = lapNow;
}

// The bot pilot: lookahead apex line, physics-true corner speeds (steering
// authority vs centrifugal push), traffic avoidance, opportunistic drifts
// and straight-line nitro. Used by the headless test, the Time Trial ghost
// recorder and screenshot staging. opts: {gripFactor, topFactor, calm}.
export function pilotOpts(race) {
  return {
    gripFactor: race.car.grip * race.stats.grip * race.condition.grip,
    topFactor: race.car.top * race.stats.topSpeed,
    calm: race.stats.calm,
  };
}

export function cornerLimit(worstCurve, gripFactor, calm) {
  const curve = Math.abs(worstCurve);
  if (curve <= 0.8) return Infinity;
  return MAX_SPEED * 0.97 * gripFactor / (curve * CENTRIFUGAL * calm);
}

export function pilotInput(track, body, rivals, aggression, opts) {
  const o = opts || { gripFactor: 1, topFactor: 1, calm: 1 };
  const input = { steer: 0, throttle: true, brake: false, drift: false, nitro: false };
  const lookZ = body.z + body.speed * 0.55;
  const ahead = curveAhead(track, lookZ, 26);
  const topSpeed = MAX_SPEED * o.topFactor * (body.nitroActive ? 1.3 : 1);
  let safe = Math.max(MAX_SPEED * 0.3, Math.min(topSpeed, cornerLimit(ahead.worst, o.gripFactor, o.calm)));
  let targetX = Math.max(-0.62, Math.min(0.62, -ahead.mean * 0.22));
  // Overtaking: commit to one side of the nearest car ahead and hold it
  // until the pass is complete (rival behind) or clearly abandoned.
  let threat = null;
  let threatGap = Infinity;
  for (const rival of rivals) {
    if (rival.eliminated || rival.finished) continue;
    const gap = rival.distance - body.distance;
    if (gap > 0 && gap < 2400 && Math.abs(rival.x - body.x) < 0.7 && gap < threatGap) {
      threat = rival;
      threatGap = gap;
    }
  }
  if (body._pass) {
    const committed = rivals.find((r) => r.name === body._pass.name && !r.eliminated && !r.finished);
    if (committed) {
      const gap = committed.distance - body.distance;
      if (gap > -700 && gap < 3200) {
        threat = committed;
        threatGap = gap;
      } else {
        body._pass = null;
      }
    } else {
      body._pass = null;
    }
  }
  if (threat) {
    if (!body._pass || body._pass.name !== threat.name) {
      const side = threat.x > 0.12 ? -1 : threat.x < -0.12 ? 1 : (ahead.mean > 0 ? -1 : 1);
      body._pass = { name: threat.name, side };
    }
    targetX = body._pass.side * 0.74;
    const brakeScale = 1 / Math.max(0.6, Math.min(1.1, o.gripFactor));
    if (threatGap < 430 * brakeScale && threatGap > 0 && body.speed > threat.speed * 1.1) input.brake = true;
    if (threatGap < 300 * brakeScale && threatGap > 0 && body.speed > threat.speed * 1.03) { input.brake = true; input.throttle = false; }
    // Alongside: hold nerve through the corner and spend nitro to finish it.
    if (Math.abs(threatGap) < 420) safe *= 1.045;
    if (threatGap > 0 && threatGap < 950 && body.nitro !== undefined && body.nitro > 25 && Math.abs(ahead.worst) < 3.4) {
      input.nitro = true;
    }
  }
  // Never rub: if a rival is alongside and close laterally, give room.
  for (const rival of rivals) {
    if (rival.eliminated || rival.finished) continue;
    const gap = rival.distance - body.distance;
    if (Math.abs(gap) < 360 && Math.abs(rival.x - body.x) < 0.55) {
      targetX = body.x < rival.x ? -0.78 : 0.78;
    }
  }
  input.steer = Math.max(-1, Math.min(1, (targetX - body.x) * 3.0));
  if (body.speed > safe * 1.1) { input.brake = true; input.throttle = false; }
  else if (body.speed > safe * 1.02) input.throttle = false;
  const wantDrift = Math.abs(ahead.worst) >= 2.6 && Math.abs(ahead.worst) <= 5.2
    && body.speed > MAX_SPEED * 0.52 && Math.abs(input.steer) > 0.45;
  input.drift = wantDrift && (aggression === undefined || aggression > 0.35);
  if (body.nitro !== undefined && body.nitro > 40 && Math.abs(ahead.worst) < 2.2 && !body.offroad) {
    input.nitro = true;
  }
  return input;
}

function recordBotLap(track, car, stats, grip) {
  const body = newPlayer(0);
  body.isPlayer = true;
  body.distance = 0;
  body.z = 0;
  const samples = [];
  let t = 0;
  let sampleTimer = 0;
  const ctx = { track, grip, stats, car };
  const opts = { gripFactor: car.grip * stats.grip * grip, topFactor: car.top * stats.topSpeed, calm: stats.calm };
  while (t < 220) {
    const input = pilotInput(track, body, [], 0.8, opts);
    body.drifting = input.drift && body.speed > MAX_SPEED * 0.3;
    body.nitroActive = input.nitro && body.nitro > 0;
    if (body.nitroActive) body.nitro = Math.max(0, body.nitro - NITRO_DRAIN * 0.016);
    if (body.drifting) body.nitro = Math.min(100, body.nitro + 14 * 0.016);
    stepCarPhysics(body, input, 1 / 60, ctx);
    t += 1 / 60;
    sampleTimer += 1 / 60;
    if (sampleTimer >= GHOST_SAMPLE_DT) {
      sampleTimer = 0;
      samples.push({ t, z: body.z, x: body.x });
    }
    if (body.distance >= track.length) break;
  }
  return { samples, lapTime: t };
}

function ghostAt(ghost, lapTime) {
  const samples = ghost.samples;
  if (!samples.length) return null;
  if (lapTime <= samples[0].t) return samples[0];
  for (let i = 1; i < samples.length; i++) {
    if (samples[i].t >= lapTime) {
      const a = samples[i - 1];
      const b = samples[i];
      const span = Math.max(0.0001, b.t - a.t);
      const f = (lapTime - a.t) / span;
      return { z: a.z + (b.z - a.z) * f, x: a.x + (b.x - a.x) * f };
    }
  }
  return samples[samples.length - 1];
}

function ghostDelta(ghost, player) {
  // Compare checkpoint times: ghost time when it reached player's z, minus
  // the player's current lap time. Negative means the player is ahead.
  const samples = ghost.samples;
  if (!samples.length || player.lapTime <= 0) return 0;
  let lo = 0;
  let hi = samples.length - 1;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (samples[mid].z < player.z) lo = mid + 1;
    else hi = mid;
  }
  return samples[lo].t - player.lapTime;
}

export function startRace(world, options) {
  const mode = modeById(options.mode);
  const track = getTrack(options.trackIdx);
  const condition = conditionById(options.conditionId || 'day');
  const stats = upgradeStats(world.profile.upgrades);
  const car = carByIndex(world.profile.carIdx);
  const player = newPlayer(world.profile.carIdx);
  player.isPlayer = true;
  const rivals = [];
  const rivalCount = mode.rivals;
  for (let i = 0; i < rivalCount; i++) {
    const rival = newRival(RIVALS[i % RIVALS.length], i);
    rival.z = wrapZ(track, rival.distance);
    rivals.push(rival);
  }
  player.distance = -(rivalCount + 1) * 420;
  player.z = wrapZ(track, player.distance);
  player.startPosition = rivalCount + 1;
  player.position = rivalCount + 1;

  const race = {
    mode: mode.id, modeDef: mode, track, condition, stats, car,
    phase: 'countdown', countdown: 3.4, countdownShown: 4, time: 0,
    player, rivals, lapsTotal: mode.laps || 99,
    ghost: null, ghostRecording: [], ghostSampleTimer: 0, ghostDelta: 0,
    banner: null, timeLeft: mode.timeLimit || 0, elimTimer: mode.firstElim || mode.elimEvery || 0,
    aliveCount: rivalCount + 1, finished: false, aheadSet: new Set(),
    driftScore: 0, nearMisses: 0, cupRace: options.cupRace || null,
  };
  if (mode.id === 'tt') {
    race.ghost = recordBotLap(track, car, stats, condition.grip);
    race.ghost.isHouse = true;
  }
  world.race = race;
  world.results = null;
  world.screen = SCREEN_RACE;
  world.paused = false;
  emit(world, { type: 'raceStart', mode: mode.id, track: track.name });
  return race;
}

function setBanner(race, text, sub, seconds) {
  race.banner = { text, sub: sub || '', timer: seconds || 2.2 };
}

function updatePositions(race) {
  const all = [race.player, ...race.rivals];
  // Finishers first (by time), then cars still racing (by distance), then
  // eliminated cars (later elimination ranks higher). An eliminated car must
  // never outrank a car still in the race.
  const group = (car) => (car.eliminated ? 2 : car.finished ? 0 : 1);
  const sorted = [...all].sort((a, b) => {
    const ga = group(a);
    const gb = group(b);
    if (ga !== gb) return ga - gb;
    if (ga === 0) return a.finishTime - b.finishTime;
    if (ga === 2) return (b.elimSeq || 0) - (a.elimSeq || 0);
    return b.distance - a.distance;
  });
  sorted.forEach((car, i) => { car.position = i + 1; });
  race.standings = sorted;
  // Overtake bookkeeping for the player.
  const aheadNow = new Set();
  for (const rival of race.rivals) {
    if (rival.distance > race.player.distance && !rival.eliminated) aheadNow.add(rival.name);
  }
  for (const name of race.aheadSet) {
    if (!aheadNow.has(name)) {
      race.player.overtakes += 1;
    }
  }
  race.aheadSet = aheadNow;
}

function stepPlayer(world, race, input, dt) {
  const player = race.player;
  const grip = race.condition.grip;
  const stats = race.stats;
  const wasDrifting = player.drifting;
  player.drifting = input.drift && player.speed > MAX_SPEED * 0.28 && Math.abs(input.steer) > 0.25 && !player.offroad;
  player.driftAngle += ((player.drifting ? input.steer * 0.5 : 0) - player.driftAngle) * Math.min(1, dt * 7);
  player.nitroActive = input.nitro && player.nitro > 1 && player.speed > MAX_SPEED * 0.2;
  if (player.nitroActive) player.nitro = Math.max(0, player.nitro - NITRO_DRAIN * dt);

  const ctx = { track: race.track, grip, stats, car: race.car };
  stepCarPhysics(player, input, dt, ctx);
  if (player.crashed) {
    player.crashed = false;
    emit(world, { type: 'crash' });
  }
  const kmh = player.speed / MAX_SPEED * 205;
  player.topSpeedKmh = Math.max(player.topSpeedKmh, kmh);

  // Drift economy: sideways time at speed pays points and nitro; the chain
  // multiplier climbs with sustained drifting and decays when straight.
  if (player.drifting) {
    if (!wasDrifting) emit(world, { type: 'driftStart' });
    player.chainTimer = 3.2;
    player.driftChain = Math.min(5, player.driftChain + dt * 0.9);
    player.maxChain = Math.max(player.maxChain, Math.floor(player.driftChain));
    const gain = Math.abs(player.driftAngle) * player.speed * dt * 0.055 * player.driftChain;
    player.driftPoints += gain;
    player.driftRacePoints += gain;
    race.driftScore += gain;
    player.nitro = Math.min(100, player.nitro + 13 * stats.nitroRate * race.car.nitro * dt);
  } else {
    player.chainTimer -= dt;
    if (player.chainTimer <= 0) player.driftChain = 1;
  }

  // Slipstream: tuck in behind a rival to charge nitro and gain pace.
  let slipTarget = null;
  for (const rival of race.rivals) {
    if (rival.eliminated || rival.finished) continue;
    const gap = rival.distance - player.distance;
    if (gap > 200 && gap < 1900 && Math.abs(rival.x - player.x) < 0.55) slipTarget = rival;
  }
  if (slipTarget && player.speed > MAX_SPEED * 0.45) {
    player.slipTimer += dt * stats.slip;
    if (player.slipTimer > 0.75 && !player.slipActive) {
      player.slipActive = true;
      player.slipstreams += 1;
      emit(world, { type: 'slipstream', name: slipTarget.name });
    }
    if (player.slipActive) {
      player.speed = Math.min(MAX_SPEED * race.car.top * stats.topSpeed * 1.06, player.speed + MAX_SPEED * 0.11 * dt);
      player.nitro = Math.min(100, player.nitro + 9 * stats.nitroRate * dt);
    }
  } else {
    player.slipTimer = Math.max(0, player.slipTimer - dt * 2);
    player.slipActive = false;
  }

  // Contact with rivals: trade paint, lose pace, count it for Clean Sheet.
  for (const rival of race.rivals) {
    if (rival.eliminated || rival.finished) continue;
    const gap = Math.abs(rival.distance - player.distance);
    if (gap < 300 && Math.abs(rival.x - player.x) < 0.46) {
      if (player.speed > rival.speed) player.speed = Math.max(rival.speed * 0.96, player.speed - MAX_SPEED * 0.22 * dt * 8);
      rival.speed *= 0.995;
      player.x += player.x < rival.x ? -dt * 2.4 : dt * 2.4;
      if (player.crashTimer <= 0) {
        player.contacts += 1;
        player.crashTimer = 0.6;
        emit(world, { type: 'contact', name: rival.name });
      }
    }
    // Near-miss pass in Drift Attack: close, clean, at speed.
    if (race.mode === 'drift' && gap < 420 && Math.abs(rival.x - player.x) >= 0.52
      && Math.abs(rival.x - player.x) < 1.05 && player.speed > rival.speed * 1.3
      && rival.nearMissCooldown <= 0) {
      rival.nearMissCooldown = 4;
      race.nearMisses += 1;
      const bonus = 150 * player.driftChain;
      race.driftScore += bonus;
      player.driftRacePoints += bonus;
      emit(world, { type: 'nearMiss', points: Math.round(bonus) });
    }
  }

  // Lap timing and the ghost recorder.
  player.lapTime += dt;
  race.ghostSampleTimer += dt;
  if (race.ghostSampleTimer >= GHOST_SAMPLE_DT && player.distance > 0) {
    race.ghostSampleTimer = 0;
    race.ghostRecording.push({ t: player.lapTime, z: player.z, x: player.x });
  }
  if (player.lapCrossed && player.distance > 0) {
    const lapsDone = player.lap - 1;
    const lapTime = player.lapTime;
    if (lapsDone >= 1) {
      player.lastLap = lapTime;
      if (!player.bestLap || lapTime < player.bestLap) {
        player.bestLap = lapTime;
        if (race.mode !== 'tt') {
          race.ghost = { samples: race.ghostRecording, lapTime, isHouse: false };
        }
      }
    }
    race.ghostRecording = [];
    player.lapTime = 0;
    if (lapsDone >= 1 && lapsDone < race.lapsTotal) {
      const last = lapsDone === race.lapsTotal - 1;
      setBanner(race, last ? 'FINAL LAP' : 'LAP ' + (lapsDone + 1), 'Last lap ' + lapTime.toFixed(1) + 's', 2.0);
      emit(world, { type: last ? 'finalLap' : 'lap', lapTime });
    }
    if (lapsDone >= race.lapsTotal && !player.finished) {
      player.finished = true;
      player.finishTime = race.time;
      player.nitroFinish = player.nitroActive;
      emit(world, { type: 'finish' });
    }
  }
  if (race.ghost) race.ghostDelta = ghostDelta(race.ghost, player);
}

function stepRival(world, race, rival, dt) {
  if (rival.eliminated) return;
  const track = race.track;
  const car = carByIndex(rival.carIdx);
  const ahead = curveAhead(track, rival.z + rival.speed * 0.5, 24);
  const gripFactor = car.grip * race.condition.grip;
  let target = Math.min(
    MAX_SPEED * rival.skill * car.top,
    cornerLimit(ahead.worst, gripFactor, 1) * (0.84 + rival.skill * 0.1),
  );
  target = Math.max(MAX_SPEED * 0.3, target);
  if (race.mode === 'drift') target = Math.min(target, MAX_SPEED * 0.58);
  // Gentle rubber-banding keeps the pack honest without deciding races.
  const gapToPlayer = rival.distance - race.player.distance;
  if (gapToPlayer < -9000) target *= 1.025;
  else if (gapToPlayer > 12000) target *= 0.985;
  // Occasional mistakes, seeded and brief.
  rival.mistakeTimer -= dt;
  if (rival.mistakeTimer <= 0 && world.rng.chance(0.0009 * (1.25 - rival.aggression))) {
    rival.mistakeTimer = world.rng.range(0.7, 1.6);
  }
  if (rival.mistakeTimer > 0) target *= 0.86;

  const input = { steer: 0, throttle: rival.speed < target, brake: rival.speed > target * 1.12, drift: false, nitro: false };
  let targetX = Math.max(-0.6, Math.min(0.6, -ahead.mean * 0.2 + Math.sin(race.time * 0.35 + rival.wobble) * 0.18));
  for (const other of race.rivals) {
    if (other === rival || other.eliminated) continue;
    const gap = other.distance - rival.distance;
    if (gap > 0 && gap < 1200 && Math.abs(other.x - rival.x) < 0.6) {
      targetX = other.x > 0 ? -0.66 : 0.66;
      if (gap < 480) input.throttle = rival.speed < other.speed * 1.02;
    }
  }
  // Hold the racing line against a car behind; only give room once the
  // player is genuinely alongside, so passes have to be earned.
  const playerGap = race.player.distance - rival.distance;
  if (Math.abs(playerGap) < 520 && Math.abs(race.player.x - rival.x) < 0.55) {
    targetX = race.player.x > rival.x ? rival.x - 0.55 : rival.x + 0.55;
    targetX = Math.max(-0.72, Math.min(0.72, targetX));
  }
  input.steer = Math.max(-1, Math.min(1, (targetX - rival.x) * 2.1));
  rival.nitroActive = false;
  rival.drifting = false;
  rival.crashTimer = Math.max(0, (rival.crashTimer || 0) - dt);
  rival.nearMissCooldown = Math.max(0, (rival.nearMissCooldown || 0) - dt);
  const ctx = { track, grip: race.condition.grip, stats: { topSpeed: 1, grip: 1, calm: 1 }, car };
  stepCarPhysics(rival, input, dt, ctx);
  rival.lapTime = (rival.lapTime || 0) + dt;
  if (rival.lapCrossed && rival.distance > 0) {
    const lapsDone = rival.lap - 1;
    if (lapsDone >= 1 && (!rival.bestLap || rival.lapTime < rival.bestLap)) rival.bestLap = rival.lapTime;
    rival.lapTime = 0;
    if (lapsDone >= race.lapsTotal && !rival.finished) {
      rival.finished = true;
      rival.finishTime = race.time;
    }
  }
  if (rival.finished) rival.speed = Math.max(MAX_SPEED * 0.3, rival.speed - MAX_SPEED * 0.2 * dt);
}

function finishRace(world, race) {
  race.finished = true;
  updatePositions(race);
  const player = race.player;
  const stats = world.profile.stats;
  const winner = race.standings[0];
  const winnerTime = winner && winner.finished ? winner.finishTime : race.time;
  const totalDistance = race.lapsTotal * race.track.length;
  const standings = race.standings.map((car) => {
    let gap = 0;
    if (!car.finished && !car.eliminated && race.mode !== 'drift') {
      // Distance deficit at the winner's average pace: monotonic with the
      // position order, so the table never contradicts itself.
      const winnerPace = totalDistance / Math.max(1, winnerTime);
      gap = Math.max(0, (totalDistance - car.distance) / winnerPace);
    }
    return {
      name: car.isPlayer ? 'YOU' : car.name,
      isPlayer: !!car.isPlayer,
      carIdx: car.carIdx,
      color: car.isPlayer ? null : car.color,
      position: car.position,
      finishTime: car.finished ? car.finishTime : 0,
      gap,
      eliminated: !!car.eliminated,
    };
  });
  let margin = 0;
  if (player.position === 1) {
    const second = race.standings[1];
    margin = second && second.finished ? second.finishTime - player.finishTime : 99;
  }
  const fastest = player.bestLap > 0 && race.rivals.every((r) => !r.bestLap || player.bestLap <= r.bestLap);
  const summary = {
    mode: race.mode, trackIdx: race.track.index, trackName: race.track.name,
    condition: race.condition.id, position: player.position, startPosition: player.startPosition,
    margin, contacts: player.contacts, fastestLap: fastest,
    driftPoints: Math.round(player.driftRacePoints), maxChain: player.maxChain,
    slipstreams: player.slipstreams, nitroFinish: player.nitroFinish,
    bestLap: player.bestLap, raceTime: player.finishTime || race.time,
    ghostBeaten: race.mode === 'tt' && race.ghost ? player.bestLap > 0 && player.bestLap < race.ghost.lapTime : false,
    medal: race.mode === 'tt' && player.bestLap ? medalForLap(race.track, player.bestLap) : null,
    driftScore: Math.round(race.driftScore), nearMisses: race.nearMisses,
    coins: 0, points: 0, featsEarned: [],
  };
  // Coins and cup points.
  if (race.mode === 'drift') {
    summary.coins = Math.min(900, 60 + Math.round(race.driftScore / 18));
  } else if (race.mode === 'tt') {
    summary.coins = summary.medal === 'gold' ? 500 : summary.medal === 'silver' ? 300 : summary.medal === 'bronze' ? 180 : 80;
  } else {
    summary.coins = COIN_TABLE[player.position - 1] || 40;
  }
  summary.points = POINTS_TABLE[player.position - 1] || 0;

  stats.races += 1;
  if (player.position === 1 && race.mode === 'gp') stats.wins += 1;
  if (player.position <= 3 && race.mode === 'gp') stats.podiums += 1;
  if (player.position === 1 && race.mode === 'ko') stats.koWins += 1;
  stats.overtakes += player.overtakes;
  stats.driftPoints += summary.driftPoints;
  stats.topSpeedKmh = Math.max(stats.topSpeedKmh, Math.round(player.topSpeedKmh));
  if (player.bestLap > 0) {
    const key = race.track.id;
    if (!stats.bestLaps[key] || player.bestLap < stats.bestLaps[key]) stats.bestLaps[key] = player.bestLap;
    const medal = medalForLap(race.track, player.bestLap);
    if (medal) {
      const rank = { bronze: 1, silver: 2, gold: 3 };
      if (!stats.medals[key] || rank[medal] > rank[stats.medals[key]]) stats.medals[key] = medal;
    }
    stats.golds = Object.values(stats.medals).filter((m) => m === 'gold').length;
  }
  stats.upgradeLevels = Object.values(world.profile.upgrades).reduce((a, b) => a + b, 0);
  world.profile.coins += summary.coins;

  // Cup bookkeeping: every finisher banks points; champion decided at the end.
  let cupStandings = null;
  let cupComplete = false;
  if (world.cup) {
    for (const car of race.standings) {
      const name = car.isPlayer ? 'YOU' : car.name;
      world.cup.points[name] = (world.cup.points[name] || 0) + (POINTS_TABLE[car.position - 1] || 0);
    }
    cupStandings = Object.entries(world.cup.points)
      .map(([name, points]) => ({ name, points, isPlayer: name === 'YOU' }))
      .sort((a, b) => b.points - a.points);
    cupComplete = world.cup.raceIdx >= CUPS[world.cup.cupIdx].races.length - 1;
    if (cupComplete && cupStandings[0] && cupStandings[0].isPlayer) {
      const cupId = CUPS[world.cup.cupIdx].id;
      if (!stats.cups[cupId]) {
        stats.cups[cupId] = true;
        stats.cupsWon = Object.keys(stats.cups).length;
      }
    }
  }

  for (const feat of FEATS) {
    if (!stats.feats || !stats.feats.includes(feat.id)) {
      if (feat.check(stats, summary)) {
        summary.featsEarned.push(feat.id);
        stats.feats = stats.feats || [];
        stats.feats.push(feat.id);
        emit(world, { type: 'feat', id: feat.id, name: feat.name });
      }
    }
  }
  world.modeBests[race.mode] = Math.max(world.modeBests[race.mode] || 0,
    race.mode === 'drift' ? summary.driftScore : (13 - player.position) * 1000 + Math.round(player.bestLap ? 60000 / player.bestLap : 0));
  world.results = { summary, standings, cupStandings, cupComplete };
  world.screen = SCREEN_RESULTS;
  emit(world, { type: 'results', position: player.position });
}

function stepRace(world, input, dt) {
  const race = world.race;
  if (!race) return;
  if (input.pausePressed) world.paused = !world.paused;
  if (world.paused) return;
  if (race.banner) {
    race.banner.timer -= dt;
    if (race.banner.timer <= 0) race.banner = null;
  }
  if (race.phase === 'countdown') {
    race.countdown -= dt;
    const shown = Math.ceil(race.countdown);
    if (shown !== race.countdownShown && shown >= 0) {
      race.countdownShown = shown;
      emit(world, { type: shown === 0 ? 'go' : 'countBeep', n: shown });
      if (shown === 0) setBanner(race, 'GO!', race.track.name + ' · ' + race.condition.name, 1.2);
    }
    if (race.countdown <= 0) race.phase = 'racing';
    return;
  }
  race.time += dt;
  stepPlayer(world, race, input, dt);
  for (const rival of race.rivals) stepRival(world, race, rival, dt);
  updatePositions(race);

  if (race.mode === 'drift') {
    race.timeLeft -= dt;
    if (race.timeLeft <= 0 && !race.player.finished) {
      race.player.finished = true;
      race.player.finishTime = race.time;
    }
  }
  if (race.mode === 'ko' && !race.player.finished) {
    race.elimTimer -= dt;
    if (race.elimTimer <= 0) {
      race.elimTimer = race.modeDef.elimEvery;
      const alive = race.standings.filter((c) => !c.eliminated && !c.finished);
      const last = alive[alive.length - 1];
      if (last) {
        last.eliminated = true;
        race.elimSeq = (race.elimSeq || 0) + 1;
        last.elimSeq = race.elimSeq;
        race.aliveCount -= 1;
        const name = last.isPlayer ? 'YOU' : last.name;
        setBanner(race, name + ' ELIMINATED', race.aliveCount + ' cars remain', 2.0);
        emit(world, { type: 'elim', name });
        if (last.isPlayer) {
          race.player.finished = true;
          race.player.finishTime = race.time;
        }
      }
      if (race.aliveCount <= 1 && !race.player.finished) {
        race.player.finished = true;
        race.player.finishTime = race.time;
      }
    }
  }
  // Race ends when the player finishes, or shortly after the winner does in
  // lap races so the table is honest.
  const winnerDone = race.standings && race.standings[0] && race.standings[0].finished;
  if (race.player.finished) {
    race.endTimer = (race.endTimer || 0) + dt;
    if (race.endTimer > 1.6) finishRace(world, race);
  } else if (winnerDone && race.mode !== 'tt' && race.mode !== 'drift') {
    race.endTimer = (race.endTimer || 0) + dt;
    if (race.endTimer > 25) {
      race.player.finished = true;
      race.player.finishTime = race.time;
      finishRace(world, race);
    }
  }
  if (input.restartPressed) {
    startRace(world, {
      mode: race.mode, trackIdx: race.track.index, conditionId: race.condition.id,
      cupRace: race.cupRace,
    });
  }
}

export function buyUpgrade(world, upgradeId) {
  const def = UPGRADES.find((u) => u.id === upgradeId);
  if (!def) return false;
  const level = world.profile.upgrades[upgradeId];
  if (level >= def.costs.length) return false;
  const cost = def.costs[level];
  if (world.profile.coins < cost) return false;
  world.profile.coins -= cost;
  world.profile.upgrades[upgradeId] = level + 1;
  world.profile.stats.upgradeLevels = Object.values(world.profile.upgrades).reduce((a, b) => a + b, 0);
  emit(world, { type: 'upgrade', id: upgradeId, level: level + 1 });
  return true;
}

function startSelectedRace(world) {
  if (world.cupIdx >= 0) {
    const cup = CUPS[world.cupIdx];
    world.cup = { cupIdx: world.cupIdx, raceIdx: 0, points: {} };
    const first = cup.races[0];
    startRace(world, { mode: 'gp', trackIdx: first.track, conditionId: first.condition, cupRace: 0 });
  } else {
    world.cup = null;
    startRace(world, {
      mode: MODES[world.modeIdx].id, trackIdx: world.trackIdx,
      conditionId: CONDITIONS[world.conditionIdx || 0].id,
    });
  }
}

function stepTitle(world, input) {
  if (input.garagePressed) {
    world.garageOpen = !world.garageOpen;
    emit(world, { type: 'ui' });
    return;
  }
  if (world.garageOpen) {
    if (input.garageRowPick >= 0) {
      world.garageRow = input.garageRowPick % UPGRADES.length;
      buyUpgrade(world, UPGRADES[world.garageRow].id);
    }
    if (input.rowDelta) world.garageRow = (world.garageRow + input.rowDelta + UPGRADES.length) % UPGRADES.length;
    if (input.buyPressed || input.startPressed) buyUpgrade(world, UPGRADES[world.garageRow].id);
    if (input.backPressed) world.garageOpen = false;
    return;
  }
  if (input.modePick >= 0) world.modeIdx = input.modePick % MODES.length;
  if (input.setRow >= 0) world.titleRow = input.setRow % 5;
  if (input.rowDelta) world.titleRow = (world.titleRow + input.rowDelta + 5) % 5;
  if (input.valueDelta) {
    const d = input.valueDelta;
    if (world.titleRow === 0) world.modeIdx = (world.modeIdx + d + MODES.length) % MODES.length;
    else if (world.titleRow === 1) world.trackIdx = (world.trackIdx + d + 8) % 8;
    else if (world.titleRow === 2) world.profile.carIdx = (world.profile.carIdx + d + CARS.length) % CARS.length;
    else if (world.titleRow === 3) world.cupIdx = Math.max(-1, Math.min(CUPS.length - 1, world.cupIdx + d));
    else if (world.titleRow === 4) world.conditionIdx = ((world.conditionIdx || 0) + d + CONDITIONS.length) % CONDITIONS.length;
    emit(world, { type: 'ui' });
  }
  if (input.startPressed) startSelectedRace(world);
}

function stepResults(world, input) {
  if (input.restartPressed) {
    const race = world.race;
    startRace(world, {
      mode: race.mode, trackIdx: race.track.index, conditionId: race.condition.id, cupRace: race.cupRace,
    });
    return;
  }
  if (input.startPressed) {
    if (world.cup && world.results && !world.results.cupComplete) {
      world.cup.raceIdx += 1;
      const next = CUPS[world.cup.cupIdx].races[world.cup.raceIdx];
      startRace(world, { mode: 'gp', trackIdx: next.track, conditionId: next.condition, cupRace: world.cup.raceIdx });
    } else {
      world.cup = null;
      world.screen = SCREEN_TITLE;
      world.race = null;
      world.results = null;
    }
  }
  if (input.backPressed) {
    world.cup = null;
    world.screen = SCREEN_TITLE;
    world.race = null;
    world.results = null;
  }
}

export function stepWorld(world, input, dt) {
  world.events = [];
  world.time += dt;
  if (input.helpPressed) world.helpOpen = !world.helpOpen;
  if (world.screen === SCREEN_TITLE) stepTitle(world, input);
  else if (world.screen === SCREEN_RACE) stepRace(world, input, dt);
  else if (world.screen === SCREEN_RESULTS) stepResults(world, input);
  return world.events;
}

export function hashState(world) {
  const race = world.race;
  if (!race) return hashString('title:' + world.modeIdx + ':' + world.trackIdx);
  const p = race.player;
  const parts = [
    race.mode, race.track.id, race.time.toFixed(2),
    p.distance.toFixed(1), p.x.toFixed(3), p.speed.toFixed(1), p.lap, p.position,
    p.driftRacePoints.toFixed(0), p.bestLap.toFixed(2), p.contacts, p.overtakes,
    race.rivals.map((r) => r.distance.toFixed(0)).join(','),
  ];
  return hashString(parts.join('|'));
}

export function raceHud(world) {
  const race = world.race;
  if (!race) return null;
  const p = race.player;
  const ghost = race.ghost ? ghostAt(race.ghost, p.lapTime) : null;
  return {
    lap: Math.max(1, Math.min(p.lap, race.lapsTotal)),
    lapsTotal: race.lapsTotal,
    position: p.position,
    gridSize: race.rivals.length + 1,
    speedKmh: Math.round(p.speed / MAX_SPEED * 205),
    raceTime: race.time,
    lapTime: p.lapTime,
    lastLap: p.lastLap,
    bestLap: p.bestLap,
    nitro: p.nitro,
    nitroActive: p.nitroActive,
    slipActive: p.slipActive,
    drifting: p.drifting,
    driftChain: p.driftChain,
    driftScore: race.driftScore,
    timeLeft: race.timeLeft,
    elimTimer: race.elimTimer,
    aliveCount: race.aliveCount,
    ghostDelta: race.ghostDelta,
    ghostZ: ghost ? ghost.z : -1,
    ghostX: ghost ? ghost.x : 0,
    phase: race.phase,
    countdown: race.countdown,
  };
}

export { MODES, CUPS, UPGRADES, UPGRADE_LEVELS, FEATS };
