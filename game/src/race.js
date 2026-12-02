// The pure race simulation: car physics, eleven AI rivals, the ghost
// rival, nitro, drift and slipstream, laps, standings and the four race
// modes. No rendering, no clock, no Math.random: step the same inputs
// with the same seed and the race replays exactly.

import { makeRng, clamp } from "./random.js";
import { trackById, buildSegments, trackLength, segmentAt, cornerSpeedFraction, SEGMENT_LENGTH } from "./tracks.js";
import { carById, buildGrid } from "./cars.js";
import { weatherById, gripCornerFactor } from "./weather.js";
import { applyUpgrades, medalForLap, POINTS_TABLE } from "./progression.js";

export const DT = 1 / 60;
export const BASE_MAX_SPEED = 12000;
const ACCEL = 3300;
const BRAKE = 9200;
const COAST = 1150;
const KNOCKOUT_INTERVAL = 12;

export function speedToKmh(speed) {
  return Math.round((speed / BASE_MAX_SPEED) * 315);
}

// The strongest bend within reach: what braking decisions are made on.
export function upcomingCurve(segments, z, distance) {
  let worst = 0;
  let worstAbs = 0;
  const steps = Math.max(1, Math.floor(distance / SEGMENT_LENGTH));
  for (let i = 0; i <= steps; i++) {
    const seg = segmentAt(segments, z + i * SEGMENT_LENGTH);
    if (Math.abs(seg.curve) > worstAbs) {
      worstAbs = Math.abs(seg.curve);
      worst = seg.curve;
    }
  }
  return worst;
}

export function racingLineX(curve) {
  // Positive curve bends right, so the apex (and the line) sits at +x:
  // the car slides toward -x when it arrives too fast, and the line
  // leaves it the whole road to slide across.
  return clamp(curve * 0.16, -0.55, 0.55);
}

function makeCar(entry, weather) {
  const car = carById(entry.carId);
  const stats = entry.isPlayer ? entry.stats : applyUpgrades(car, {});
  const row = Math.floor((entry.slot - 1) / 2);
  const col = (entry.slot - 1) % 2;
  return {
    name: entry.name, isPlayer: entry.isPlayer, carId: entry.carId,
    shape: car.shape, color: car.color, accent: car.accent, stats,
    slot: entry.slot, x: col === 0 ? -0.38 : 0.38, z: -row * 115 - 70,
    progress: -row * 115 - 70, speed: 0, lapIndex: -1,
    finished: false, finishTime: null, eliminated: false,
    braking: false, drifting: false, driftAngle: 0, offroad: false,
    scraping: false, sliding: false, slipstream: false, nitroActive: false,
    meter: 30, position: entry.slot, prevDz: 0,
    rival: entry.rival || null, mistakeT: 0, lineWander: 0,
    effGrip: weather.grip * stats.grip,
  };
}

export function createRace(options) {
  const track = trackById(options.trackId);
  const weather = weatherById(options.weatherId || track.weather);
  const segments = buildSegments(track);
  const mode = options.mode || "gp";
  const playerCar = carById(options.carId || "kestrel");
  const playerStats = applyUpgrades(playerCar, options.upgrades || {});
  const solo = mode === "tt" || mode === "drift";
  const grid = solo
    ? [{ isPlayer: true, name: "YOU", carId: playerCar.id, slot: 1, stats: playerStats }]
    : buildGrid(playerCar.id).map((entry) => entry.isPlayer ? { ...entry, stats: playerStats } : entry);
  const cars = grid.map((entry) => makeCar(entry, weather));
  const player = cars.find((car) => car.isPlayer);
  const laps = options.laps || (mode === "knockout" ? 8 : mode === "drift" ? 2 : track.laps);
  const race = {
    track, weather, segments, mode, cars, player,
    trackLen: trackLength(segments), laps, raceDist: laps * trackLength(segments),
    rng: makeRng(options.seed || 42),
    phase: "countdown", countdownT: 0, countdownStep: 0, time: 0, stepCount: 0,
    events: [], standings: [],
    lapStartTime: 0, lapTimes: [], bestLap: null, lapSamples: [], sampleClock: 0,
    ghost: {
      active: false, source: "", samples: [], lapTime: null,
      dist: 0, x: 0, dz: 0, delta: 0,
    },
    houseGhostLap: null, beatHouseGhost: false, beatOwnGhost: false,
    drift: { score: 0, chain: 1, chainT: 0, idleT: 0, runScore: 0 },
    knockout: { timer: KNOCKOUT_INTERVAL, eliminatedNames: [] },
    stats: {
      collisions: 0, overtakes: 0, placesGained: 0, slipstreamSeconds: 0,
      nitroUses: 0, driftScore: 0, maxChain: 1, topSpeedKmh: 0,
      nearMisses: 0, cleanCorners: 0,
    },
    startPosition: player.position, bestPosition: player.position, lastBumpStep: -100,
    inCorner: false, cornerClean: true, result: null, message: "",
  };
  if (options.houseGhost && options.houseGhost.samples.length > 0) {
    race.ghost.samples = options.houseGhost.samples;
    race.ghost.lapTime = options.houseGhost.lapTime;
    race.ghost.source = "house";
    race.houseGhostLap = options.houseGhost.lapTime;
  }
  updateStandings(race);
  return race;
}

function cornerLimitFor(car, curve) {
  const base = BASE_MAX_SPEED * car.stats.top;
  return base * cornerSpeedFraction(curve) * gripCornerFactor(car.effGrip) * (car.drifting ? 1.10 : 1);
}

function driveCar(race, car, input, dt) {
  const seg = segmentAt(race.segments, car.progress);
  const topSpeed = BASE_MAX_SPEED * car.stats.top * (car.nitroActive ? 1 + 0.18 * car.stats.nitro : 1);
  const ratio = clamp(car.speed / BASE_MAX_SPEED, 0, 1.3);
  car.braking = input.brake && car.speed > 60;

  // Drift state: handbrake plus steering at speed breaks the rear loose.
  const wantDrift = input.drift && car.speed > BASE_MAX_SPEED * 0.34 && Math.abs(input.steer) > 0.22;
  car.drifting = wantDrift;
  car.driftAngle = car.drifting ? input.steer * 0.62 : car.driftAngle * 0.8;

  // Longitudinal forces.
  if (input.throttle) {
    const boost = car.nitroActive ? 1.75 : 1;
    car.speed += ACCEL * car.stats.accel * boost * dt * (1 - car.speed / (topSpeed * 1.12));
  } else if (!input.brake) {
    car.speed -= COAST * dt;
  }
  if (input.brake) car.speed -= BRAKE * car.stats.brake * dt;
  if (car.slipstream && input.throttle) car.speed += 620 * dt;
  if (car.drifting && car.speed > topSpeed * 0.86) car.speed -= 2600 * dt;

  // Corner limit: arrive too fast and the car slides wide, scrubbing speed.
  const limit = cornerLimitFor(car, seg.curve);
  car.sliding = false;
  if (car.speed > limit && Math.abs(seg.curve) > 0.4) {
    const excess = car.speed - limit;
    car.sliding = true;
    car.x -= Math.sign(seg.curve) * Math.min(1, excess / 3500) * 1.7 * dt * (1.15 - 0.3 * car.effGrip);
    car.speed -= excess * 0.55 * dt;
    if (car.isPlayer) race.cornerClean = false;
  }
  car.x -= seg.curve * 0.10 * ratio * dt;

  // Steering, then the road edges: runoff slows, the barrier scrapes.
  const authority = (0.35 + 0.65 * ratio) * car.effGrip * (car.drifting ? 1.45 : 1);
  car.x += input.steer * 2.05 * authority * dt;
  car.offroad = Math.abs(car.x) > 1.0;
  if (car.offroad) {
    const offLimit = BASE_MAX_SPEED * car.stats.top * (car.carId === "nomad" ? 0.55 : 0.34);
    if (car.speed > offLimit) car.speed -= 5200 * dt;
    if (car.isPlayer) race.cornerClean = false;
  }
  car.scraping = false;
  if (Math.abs(car.x) > 1.6) {
    car.x = Math.sign(car.x) * 1.6;
    car.speed -= car.speed * 1.6 * dt;
    car.scraping = car.speed > 1500;
    if (car.isPlayer) {
      race.cornerClean = false;
      if (car.scraping && race.stepCount % 20 === 0) race.events.push({ type: "scrape" });
    }
  }

  car.speed = clamp(car.speed, 0, topSpeed * 1.02);
  car.progress += car.speed * dt;
  car.z = ((car.progress % race.trackLen) + race.trackLen) % race.trackLen;

  // Nitro meter: drift, slipstream and clean corners feed it.
  if (car.drifting) car.meter += 14 * car.stats.nitro * dt;
  if (car.slipstream) car.meter += 10 * dt;
  const wasNitro = car.nitroActive;
  car.nitroActive = input.nitro && car.meter > 0.5 && car.speed > 800;
  if (car.nitroActive) {
    car.meter -= 34 * dt;
    if (!wasNitro && car.isPlayer) {
      race.stats.nitroUses++;
      race.events.push({ type: "nitro" });
    }
  }
  car.meter = clamp(car.meter, 0, 100);

  // Drift scoring (player): chained slides pay more the longer they hold.
  if (car.isPlayer) {
    const drift = race.drift;
    if (car.drifting) {
      drift.chainT += dt;
      drift.idleT = 0;
      drift.chain = 1 + Math.min(4, Math.floor(drift.chainT / 1.1));
      const gained = 140 * ratio * Math.abs(input.steer) * car.stats.drift * drift.chain * dt * 10;
      drift.runScore += gained;
      drift.score += gained;
      race.stats.maxChain = Math.max(race.stats.maxChain, drift.chain);
    } else {
      drift.idleT += dt;
      if (drift.idleT > 2.2 && drift.chainT > 0) {
        if (drift.runScore >= 400) race.events.push({ type: "drift-bank", points: Math.round(drift.runScore), chain: drift.chain });
        drift.chainT = 0;
        drift.chain = 1;
        drift.runScore = 0;
      }
    }
    race.stats.driftScore = Math.round(drift.score);
  }
}

function aiInput(race, car, dt) {
  const rival = car.rival;
  const brakeDist = (car.speed * car.speed) / (2 * BRAKE * 0.88) + 420;
  const curveAhead = upcomingCurve(race.segments, car.progress, brakeDist);
  const gripFactor = gripCornerFactor(car.effGrip);
  const physicsLimit = BASE_MAX_SPEED * car.stats.top * cornerSpeedFraction(curveAhead) * gripFactor;
  // Machinery is partly neutralised so driver skill, not the car list,
  // orders the field: a hypercar keeps some edge, never all of it.
  const machinery = Math.pow(1 / car.stats.top, 0.6) * Math.pow(1 / car.stats.grip, 0.35);
  let target = Math.min(physicsLimit * 1.005, physicsLimit * rival.corner * rival.pace * machinery);
  // Rubber banding keeps the field honest but close.
  const gapUnits = race.player.progress - car.progress;
  if (gapUnits > 24000) target *= 1.025;
  else if (gapUnits < -24000) target *= 0.982;
  if (car.mistakeT > 0) {
    car.mistakeT -= dt;
    target *= 0.82;
  } else if (race.rng() < 0.0005) {
    car.mistakeT = 0.7;
  }
  const input = { steer: 0, throttle: false, brake: false, drift: false, nitro: false };
  if (car.speed < target - 60) input.throttle = true;
  else if (car.speed > target + 130) input.brake = true;
  else input.throttle = car.speed < target;

  // Racing line plus overtaking offsets.
  let desiredX = racingLineX(curveAhead) + car.lineWander;
  let blocker = null;
  let blockerDz = Infinity;
  for (const other of race.cars) {
    if (other === car || other.eliminated) continue;
    const dz = other.progress - car.progress;
    if (dz > 0 && dz < 340 && Math.abs(other.x - car.x) < 0.55 && dz < blockerDz) {
      blocker = other;
      blockerDz = dz;
    }
  }
  if (blocker) {
    const side = blocker.x > 0 ? -1 : 1;
    desiredX = clamp(blocker.x + side * 0.62, -0.85, 0.85);
    if (rival.aggression > 0.8 && blockerDz < 160) input.throttle = true;
  }
  input.steer = clamp((desiredX - car.x) * 2.3, -1, 1);
  input.drift = Math.abs(curveAhead) > 3.4 && car.speed > BASE_MAX_SPEED * 0.5;
  car.meter += 2.2 * dt;
  input.nitro = Math.abs(curveAhead) < 1.0 && car.meter > 62 && car.speed > BASE_MAX_SPEED * 0.55;
  return input;
}

function updateSlipstream(race) {
  for (const car of race.cars) {
    car.slipstream = false;
    if (car.eliminated || car.finished) continue;
    for (const other of race.cars) {
      if (other === car || other.eliminated) continue;
      const dz = other.progress - car.progress;
      if (dz > 45 && dz < 285 && Math.abs(other.x - car.x) < 0.42) {
        car.slipstream = true;
        break;
      }
    }
    if (car.isPlayer && car.slipstream) {
      race.stats.slipstreamSeconds += DT;
      if (race.stepCount % 45 === 0) race.events.push({ type: "slipstream" });
    }
  }
}

function updateCollisions(race) {
  const cars = race.cars;
  for (let i = 0; i < cars.length; i++) {
    for (let j = i + 1; j < cars.length; j++) {
      const a = cars[i];
      const b = cars[j];
      if (a.eliminated || b.eliminated) continue;
      const dz = Math.abs(a.progress - b.progress);
      const dx = a.x - b.x;
      if (dz < 48 && Math.abs(dx) < 0.34) {
        const push = (0.34 - Math.abs(dx)) * 0.5 + 0.01;
        const dir = dx >= 0 ? 1 : -1;
        a.x += dir * push;
        b.x -= dir * push;
        const rear = a.progress < b.progress ? a : b;
        const front = rear === a ? b : a;
        rear.speed = Math.min(rear.speed, front.speed * 0.99);
        // A bump costs speed once per contact, not once per step: cars
        // rubbing for half a second must not bleed speed sixty times.
        if ((a.isPlayer || b.isPlayer) && race.stepCount - race.lastBumpStep > 45) {
          race.lastBumpStep = race.stepCount;
          race.stats.collisions++;
          race.cornerClean = false;
          race.player.speed *= 0.975;
          race.events.push({ type: "bump" });
        }
      }
    }
  }
  // Near misses: the player threads past a rival without touching.
  const player = race.player;
  for (const car of cars) {
    if (car.isPlayer || car.eliminated) continue;
    const dz = car.progress - player.progress;
    if (car.prevDz > 0 && dz <= 0) {
      const gap = Math.abs(car.x - player.x);
      if (gap > 0.34 && gap < 0.62 && player.speed > BASE_MAX_SPEED * 0.45) {
        race.stats.nearMisses++;
        player.meter = clamp(player.meter + 9, 0, 100);
        race.events.push({ type: "nearmiss", name: car.name });
      }
    }
    car.prevDz = dz;
  }
}

function updateStandings(race) {
  const sorted = [...race.cars].sort((a, b) => {
    if (a.eliminated !== b.eliminated) return a.eliminated ? 1 : -1;
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    if (a.finished !== b.finished) return a.finished ? -1 : 1;
    return b.progress - a.progress;
  });
  sorted.forEach((car, i) => { car.position = i + 1; });
  race.standings = sorted.map((car) => ({
    name: car.name, isPlayer: car.isPlayer, position: car.position,
    finished: car.finished, eliminated: car.eliminated,
    gapSeconds: car.isPlayer ? 0 : (race.player.progress - car.progress) / Math.max(race.player.speed, 3000),
  }));
  const player = race.player;
  race.bestPosition = Math.min(race.bestPosition, player.position);
  race.stats.placesGained = Math.max(0, race.startPosition - race.bestPosition);
}

function projectedFinish(race, car) {
  if (car.finished) return car.finishTime;
  const remaining = Math.max(0, race.raceDist - car.progress);
  return race.time + remaining / Math.max(car.speed, 2600);
}

function finishRace(race) {
  race.phase = "finished";
  const player = race.player;
  let position = player.position;
  let marginSeconds = null;
  if (race.mode === "knockout") {
    const alive = race.cars.filter((car) => !car.eliminated).length;
    position = player.eliminated ? alive + 1 : 1;
  } else if (race.mode === "drift") {
    const score = race.stats.driftScore;
    position = score >= 20000 ? 1 : score >= 12000 ? 2 : score >= 7000 ? 3 : 5;
  } else if (race.mode === "tt") {
    position = 1;
  } else {
    const byProjection = [...race.cars].sort((a, b) => projectedFinish(race, a) - projectedFinish(race, b));
    position = byProjection.indexOf(player) + 1;
    if (position === 1 && byProjection[1]) {
      marginSeconds = projectedFinish(race, byProjection[1]) - projectedFinish(race, player);
    }
  }
  const medal = race.mode === "tt" && race.bestLap !== null ? medalForLap(race.track, race.bestLap) : "";
  race.result = {
    mode: race.mode, trackId: race.track.id, weather: race.weather.id,
    finished: !player.eliminated, position,
    time: race.time, bestLap: race.bestLap, lapTimes: [...race.lapTimes],
    medal, marginSeconds,
    beatHouseGhost: race.beatHouseGhost, beatOwnGhost: race.beatOwnGhost,
    points: POINTS_TABLE[position - 1] || 0,
    stats: { ...race.stats },
    standings: race.cars.map((car) => ({
      name: car.name, isPlayer: car.isPlayer,
      time: projectedFinish(race, car), eliminated: car.eliminated,
    })).sort((a, b) => a.time - b.time),
  };
  race.events.push({ type: "finish", position });
}

function updatePlayerLap(race) {
  const player = race.player;
  const lapIndex = Math.floor(player.progress / race.trackLen);
  const lapDist = player.progress - Math.max(0, lapIndex) * race.trackLen;
  const lapElapsed = race.time - race.lapStartTime;

  // Record this lap for the ghost rival.
  race.sampleClock += DT;
  if (race.sampleClock >= 0.1 && lapIndex >= 0) {
    race.sampleClock = 0;
    race.lapSamples.push({ t: lapElapsed, d: lapDist, x: player.x });
  }

  // Replay the ghost: the house ghost until your own best lap beats it.
  const ghost = race.ghost;
  ghost.active = ghost.samples.length > 1 && lapIndex >= 0 && (ghost.source === "house" || lapIndex >= 1);
  if (ghost.active) {
    const samples = ghost.samples;
    // The ghost laps continuously: once its lap time runs out it is
    // already into its next lap, so the delta never jumps at the line.
    let effT = lapElapsed;
    let extra = 0;
    if (ghost.lapTime && ghost.lapTime > 0) {
      while (effT > ghost.lapTime) {
        effT -= ghost.lapTime;
        extra += race.trackLen;
      }
    }
    let lo = 0;
    let hi = samples.length - 1;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (samples[mid].t < effT) lo = mid + 1;
      else hi = mid;
    }
    const after = samples[lo];
    const before = samples[Math.max(0, lo - 1)];
    const span = Math.max(0.0001, after.t - before.t);
    const t = clamp((effT - before.t) / span, 0, 1);
    ghost.dist = extra + before.d + (after.d - before.d) * t;
    ghost.x = before.x + (after.x - before.x) * t;
    ghost.dz = ghost.dist - lapDist;
    ghost.delta = (ghost.dist - lapDist) / Math.max(player.speed, 2500);
  }

  if (lapIndex > player.lapIndex) {
    if (player.lapIndex >= 0) {
      const lapTime = race.time - race.lapStartTime;
      race.lapTimes.push(lapTime);
      const previousGhostLap = ghost.lapTime;
      if (race.bestLap === null || lapTime < race.bestLap) race.bestLap = lapTime;
      if (race.houseGhostLap !== null && lapTime < race.houseGhostLap) race.beatHouseGhost = true;
      if (previousGhostLap !== null && ghost.source === "own" && lapTime < previousGhostLap) race.beatOwnGhost = true;
      if (previousGhostLap === null || lapTime < previousGhostLap) {
        ghost.samples = race.lapSamples;
        ghost.lapTime = lapTime;
        ghost.source = "own";
      }
      race.events.push({ type: "lap", lap: lapIndex + 1, lapTime, best: race.bestLap });
      if (lapIndex + 1 === race.laps) race.events.push({ type: "final-lap" });
    }
    player.lapIndex = lapIndex;
    race.lapStartTime = race.time;
    race.lapSamples = [];
  }

  // Clean-corner credit feeds the nitro meter.
  const seg = segmentAt(race.segments, player.progress);
  const inCorner = Math.abs(seg.curve) > 2.2;
  if (inCorner && !race.inCorner) race.cornerClean = true;
  if (!inCorner && race.inCorner && race.cornerClean) {
    race.stats.cleanCorners++;
    player.meter = clamp(player.meter + 3, 0, 100);
  }
  race.inCorner = inCorner;
}

export function stepRace(race, playerInput) {
  race.events = [];
  if (race.phase === "finished") return race;
  race.stepCount++;

  if (race.phase === "countdown") {
    race.countdownT += DT;
    const step = Math.floor(race.countdownT / 0.8);
    if (step > race.countdownStep && step <= 3) {
      race.countdownStep = step;
      race.events.push({ type: "countdown", n: 3 - step + 1 });
    }
    if (race.countdownT >= 3.2) {
      race.phase = "racing";
      race.lapStartTime = 0;
      race.events.push({ type: "go" });
    }
    return race;
  }

  race.time += DT;
  updateSlipstream(race);
  const prevPosition = race.player.position;
  for (const car of race.cars) {
    if (car.eliminated || car.finished) continue;
    const input = car.isPlayer ? playerInput : aiInput(race, car, DT);
    driveCar(race, car, input, DT);
    if (car.progress >= race.raceDist && !car.finished) {
      car.finished = true;
      car.finishTime = race.time;
      if (!car.isPlayer) race.events.push({ type: "rival-finish", name: car.name });
    }
  }
  updateCollisions(race);
  updateStandings(race);
  if (race.player.position < prevPosition) {
    race.stats.overtakes += prevPosition - race.player.position;
  }
  race.stats.topSpeedKmh = Math.max(race.stats.topSpeedKmh, speedToKmh(race.player.speed));
  updatePlayerLap(race);

  if (race.mode === "knockout") {
    race.knockout.timer -= DT;
    if (race.knockout.timer <= 0) {
      race.knockout.timer = KNOCKOUT_INTERVAL;
      const alive = race.cars.filter((car) => !car.eliminated);
      if (alive.length > 1) {
        const last = alive.reduce((worst, car) => (car.progress < worst.progress ? car : worst), alive[0]);
        last.eliminated = true;
        race.knockout.eliminatedNames.push(last.name);
        race.events.push({ type: "eliminate", name: last.name, remaining: alive.length - 1 });
        if (last.isPlayer) finishRace(race);
      }
    }
    const aliveNow = race.cars.filter((car) => !car.eliminated).length;
    if (aliveNow <= 1 && race.phase !== "finished") finishRace(race);
  }

  if (race.player.finished && race.phase !== "finished") finishRace(race);
  return race;
}

export function raceHash(race) {
  const parts = [race.time.toFixed(3), race.stats.driftScore, race.stats.collisions, race.stats.overtakes];
  for (const car of race.cars) {
    parts.push(car.name, car.progress.toFixed(1), car.x.toFixed(3), car.speed.toFixed(1));
  }
  let hash = 0x811c9dc5;
  const text = parts.join("|");
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash.toString(16).padStart(8, "0");
}
