import { makeRng, clamp, fnvHash } from "./random.js";
import { trackById, buildSegments, trackLength, segmentAt, cornerSpeedFraction, brakePointAhead, SEGMENT_LENGTH, layoutIdOf, layoutNameOf } from "./tracks.js";
import { carById, buildGrid } from "./cars.js";
import { weatherById, gripCornerFactor } from "./weather.js";
import { applyUpgrades, medalForLap, POINTS_TABLE } from "./progression.js";

export const DT = 1 / 60;
export const BASE_MAX_SPEED = 12000;
const ACCEL = 3300, BRAKE = 9200, COAST = 1150, KNOCKOUT_INTERVAL = 12, LIGHT_STEP = 0.55;

export function speedToKmh(speed) { return Math.round((speed / BASE_MAX_SPEED) * 315); }

export function tyreWindow(stats) { const widen = (stats.cool || 0) * 2; return { lo: 55 - widen, hi: 85 + widen }; }

export function tyreGripFactor(tyre, stats) {
 const { lo, hi } = tyreWindow(stats);
 if (tyre >= lo && tyre <= hi) return 1.05;
 if (tyre < lo) return 0.93 + 0.07 * clamp(tyre / lo, 0, 1);
 return 1.0 - 0.06 * clamp((tyre - hi) / (100 - hi), 0, 1);
}

export function tyreState(tyre, stats) { const { lo, hi } = tyreWindow(stats); return tyre < lo ? "COLD" : tyre > hi ? "HOT" : "WINDOW"; }

export function upcomingCurve(segments, z, distance) {
 let worst = 0, worstAbs = 0;
 const steps = Math.max(1, Math.floor(distance / SEGMENT_LENGTH));
 for (let i = 0; i <= steps; i++) {
  const seg = segmentAt(segments, z + i * SEGMENT_LENGTH);
  if (Math.abs(seg.curve) > worstAbs) { worstAbs = Math.abs(seg.curve); worst = seg.curve; }
 }
 return worst;
}

export function racingLineX(curve) { return clamp(curve * 0.16, -0.55, 0.55); }

function makeCar(entry, weather) {
 const car = carById(entry.carId), stats = entry.isPlayer ? entry.stats : applyUpgrades(car, {});
 const row = Math.floor((entry.slot - 1) / 2), col = (entry.slot - 1) % 2, grip0 = weather.grip * stats.grip;
 return {
  name: entry.name, isPlayer: entry.isPlayer, carId: entry.carId, shape: car.shape, color: car.color, accent: car.accent, stats,
  slot: entry.slot, x: col === 0 ? -0.38 : 0.38, z: -row * 115 - 70, progress: -row * 115 - 70, speed: 0, lapIndex: -1,
  finished: false, finishTime: null, eliminated: false, braking: false, drifting: false, driftAngle: 0, offroad: false,
  scraping: false, sliding: false, slipstream: false, nitroActive: false, meter: 30, position: entry.slot, prevDz: 0, prevSegIndex: -1,
  tyre: 45, brakeHeat: 0, brakeBoosting: false, boostCd: 0, apexPulse: 0, burnT: 0, burnPower: 0, brakeCharge: 0, brakeZoneId: -1, brakeCounted: false,
  towT: 0, towArmT: 0, towBoostT: 0, towCharge: 0, towBlockT: 0, ember: 0, emberT: 0, emberPow: 0, emberHeat: 0, emberLock: 0,
  rival: entry.rival || null, mistakeT: 0, lineWander: 0, blockCd: 0, wasBraking: false, wasSlip: false, baseGrip: grip0, effGrip: grip0,
 };
}

export function createRace(options) {
 const track = trackById(options.trackId), weather = weatherById(options.weatherId || track.weather), reversed = !!options.reversed, segments = buildSegments(track, reversed);
 const mode = options.mode || "gp", playerCar = carById(options.carId || "kestrel");
 const playerStats = applyUpgrades(playerCar, options.upgrades || {});
 const solo = mode === "tt" || mode === "drift" || mode === "heat";
 const grid = solo ? [{ isPlayer: true, name: "YOU", carId: playerCar.id, slot: 1, stats: playerStats }] : buildGrid(playerCar.id).map((entry) => entry.isPlayer ? { ...entry, stats: playerStats } : entry);
 const cars = grid.map((entry) => makeCar(entry, weather)), player = cars.find((car) => car.isPlayer);
 const laps = options.laps || (mode === "knockout" ? 8 : mode === "drift" || mode === "heat" ? 2 : track.laps);
 const rng = makeRng(options.seed || 42), apexSegs = segments.filter((sg) => sg.apex).map((sg) => sg.index);
 const goldenOff = apexSegs.length ? ((options.seed || 42) % apexSegs.length + apexSegs.length) % apexSegs.length : 0;
 const race = {
  track, weather, segments, mode, cars, player, headlights: !!weather.beam, rng, reversed, layoutId: layoutIdOf(track, reversed), layoutName: layoutNameOf(track, reversed),
  trackLen: trackLength(segments), laps, raceDist: laps * trackLength(segments),
  phase: "countdown", countdownT: 0, time: 0, stepCount: 0,
  launch: { lights: 0, hold: 0.5 + rng() * 0.7, goAt: 0, reaction: null, quality: "", jumpStart: false, boostT: 0, penaltyT: 0 },
  events: [], standings: [], lapStartTime: 0, lapTimes: [], bestLap: null, lapSamples: [], sampleClock: 0,
  ghost: { active: false, source: "", samples: [], lapTime: null, dist: 0, x: 0, dz: 0, delta: 0, chainDelta: 0 },
  apexSegs, goldenOff,
  chain: { count: 0, timer: 0, goldenSeg: apexSegs.length ? apexSegs[goldenOff % apexSegs.length] : -1, goldenLap: 0, goldenTurn: apexSegs.length ? (goldenOff % apexSegs.length) + 1 : 0, goldSegsByLap: apexSegs.length ? [apexSegs[goldenOff % apexSegs.length]] : [] },
  houseGhostLap: null, beatHouseGhost: false, beatOwnGhost: false,
  drift: { score: 0, chain: 1, chainT: 0, idleT: 0, runScore: 0 }, heat: { score: 0 },
  brakeCue: { distM: -1, inZone: false, onLine: false, urgent: false },
  knockout: { timer: KNOCKOUT_INTERVAL, eliminatedNames: [] },
  stats: { collisions: 0, overtakes: 0, placesGained: 0, slipstreamSeconds: 0, nitroUses: 0, driftScore: 0, maxChain: 1, topSpeedKmh: 0, nearMisses: 0, cleanCorners: 0, windowSeconds: 0, brakeBoosts: 0, brakeBoostSeconds: 0, apexHits: 0, heatScore: 0, chainPeak: 0, chainBurns: 0, goldenHits: 0, goldMoves: 0, goldDouble: 0, chainScore: 0, brakeLineHits: 0, brakeLineBrakes: 0, brakeLineScore: 0, towPasses: 0, packPeak: 0, beamBrakeHits: 0, sandDrift: 0, emberPeak: 0, emberBurns: 0, emberOverheats: 0, emberEarned: 0, blockMoves: 0, lateBrakes: 0, hunterTows: 0 },
  startPosition: player.position, bestPosition: player.position, lastBumpStep: -100, inCorner: false, cornerClean: true, result: null, message: "",
 };
 race.launch.goAt = 5 * LIGHT_STEP + race.launch.hold;
 if (options.houseGhost && options.houseGhost.samples.length > 0) {
  race.ghost.samples = options.houseGhost.samples; race.ghost.lapTime = options.houseGhost.lapTime;
  race.ghost.source = "house"; race.houseGhostLap = options.houseGhost.lapTime;
 }
 updateStandings(race);
 return race;
}

function cornerLimitFor(car, curve, sand) {
 return BASE_MAX_SPEED * car.stats.top * cornerSpeedFraction(curve) * gripCornerFactor(car.effGrip) * (car.drifting ? 1.10 : 1) * (car.apexPulse > 0 ? 1.04 : 1) * (sand ? 0.96 : 1);
}

function bankEmber(race, car, amount) {
 if (race.cars.length < 2) return;
 car.ember = clamp(car.ember + amount, 0, 100);
 race.stats.emberEarned += amount; race.stats.emberPeak = Math.max(race.stats.emberPeak, car.ember);
}

function driveCar(race, car, input, dt) {
 const st = race.stats, seg = segmentAt(race.segments, car.progress);
 const ratio = clamp(car.speed / BASE_MAX_SPEED, 0, 1.3);
 car.braking = input.brake && car.speed > 60;
 const load = Math.abs(seg.curve) * ratio;
 const tyreTarget = clamp(30 + load * 24 + (car.drifting ? 14 : 0) + (car.sliding ? 8 : 0), 20, 102);
 car.tyre += (tyreTarget - car.tyre) * 0.55 * dt; if (car.offroad) car.tyre -= 3 * dt; car.tyre = clamp(car.tyre, 0, 100);
 car.effGrip = car.baseGrip * tyreGripFactor(car.tyre, car.stats);
 if (car.isPlayer && tyreState(car.tyre, car.stats) === "WINDOW" && car.speed > 2000) {
  st.windowSeconds += dt; if (race.mode === "heat") race.heat.score += 100 * dt * (1 + race.chain.count * 0.008);
 }
 if (car.isPlayer && seg.brakeLine > 0) {
  if (input.brake && car.speed > 800) {
   car.brakeCharge += dt * (0.6 + 0.8 * seg.brakeLine) * (race.headlights ? 1.35 : 1);
   if (!car.brakeCounted && car.brakeCharge >= 0.12) { car.brakeCounted = true; st.brakeLineBrakes++; }
  }
 } else if (car.isPlayer && Math.abs(seg.curve) < 2.2) { car.brakeCharge = 0; car.brakeCounted = false; }
 if (input.brake && car.speed > 500) car.brakeHeat += (46 + (car.isPlayer && race.mode !== "drift" ? 15 * seg.brakeLine : 0)) * dt;
 car.brakeHeat -= (4 + (car.stats.cool || 0) * 1.2) * dt; const wasBoosting = car.brakeBoosting; if (car.boostCd > 0) car.boostCd -= dt;
 if (car.brakeBoosting) { car.brakeBoosting = input.throttle && car.brakeHeat > 12 && car.speed > 600; if (!car.brakeBoosting) car.boostCd = 1.2; }
 else car.brakeBoosting = car.boostCd <= 0 && input.throttle && car.brakeHeat > 40 && car.speed > 600;
 if (car.brakeBoosting) {
  car.brakeHeat -= 30 * dt; car.meter += 4 * dt;
  if (car.isPlayer) { st.brakeBoostSeconds += dt;
   if (!wasBoosting) { st.brakeBoosts++; race.events.push({ type: "brake-boost" }); if (race.mode === "heat") race.heat.score += 250; } }
 }
 car.brakeHeat = clamp(car.brakeHeat, 0, 100); if (car.apexPulse > 0) car.apexPulse -= dt;
 if (car.isPlayer) {
  const ch = race.chain;
  if (ch.timer > 0) { ch.timer -= dt; if (ch.timer <= 0 && ch.count > 0) { ch.count = 0; race.events.push({ type: "chain-lost" }); } }
  if (input.burn && ch.count >= 3 && car.burnT <= 0 && car.speed > 600) {
   car.burnPower = ch.count + car.towCharge; car.burnT = 0.9 + ch.count * 0.16 + 0.1 * car.towCharge; car.towCharge = 0;
   st.chainBurns++; st.chainScore += ch.count * 150;
   if (race.mode === "heat") race.heat.score += 10 * ch.count;
   race.events.push({ type: "chain-burn", power: car.burnPower });
   ch.count = 0; ch.timer = 0; car.meter = clamp(car.meter + 10, 0, 100);
  }
  if (car.burnT > 0) car.burnT -= dt;
  if (race.cars.length > 1) {
   if (car.emberLock > 0) car.emberLock -= dt;
   if (input.ember && car.ember >= 25 && car.emberT <= 0 && car.emberLock <= 0 && car.speed > 600) {
    car.emberPow = car.ember; car.emberT = 0.6 + car.ember * 0.021; car.ember = 0; st.emberBurns++;
    ch.timer = Math.max(ch.timer, 4);
    race.events.push({ type: "ember-burn", power: Math.round(car.emberPow) });
   }
   if (car.emberT > 0) {
    car.emberT -= dt; car.emberHeat += 30 * dt;
    if (car.slipstream) car.towArmT = Math.max(car.towArmT, 2.4);
    if (car.emberHeat >= 100) { car.emberT = 0; car.emberHeat = 55; car.emberLock = 1.6; st.emberOverheats++; race.events.push({ type: "ember-overheat" }); }
   } else car.emberHeat = Math.max(0, car.emberHeat - (input.brake ? 17 : 11) * dt);
  }
 }
 car.drifting = input.drift && car.speed > BASE_MAX_SPEED * 0.34 && Math.abs(input.steer) > 0.22;
 car.driftAngle = car.drifting ? input.steer * 0.62 : car.driftAngle * 0.8;
 const burnTop = car.burnT > 0 ? 1 + 0.025 * car.burnPower * (car.stats.burnMul || 1) : 1;
 const topSpeed = BASE_MAX_SPEED * car.stats.top * (car.nitroActive ? 1 + 0.18 * car.stats.nitro : 1) * burnTop * (car.emberT > 0 ? 1.04 : 1);
 if (input.throttle) {
  let boost = car.nitroActive ? 1.75 : 1;
  if (car.brakeBoosting) boost *= 1.35;
  if (car.burnT > 0) boost *= 1 + 0.13 * car.burnPower * (car.stats.burnMul || 1);
  if (car.emberT > 0) {
   let emberBoost = 1.2 + car.emberPow * 0.0015;
   if (race.cars.every((o) => o === car || o.eliminated || o.progress - car.progress < -200 || o.progress - car.progress > 2400)) emberBoost *= 1.08;
   boost *= emberBoost;
  }
  if (car.emberLock > 0) boost *= 0.9;
  if (car.towBoostT > 0) boost *= 1.22;
  if (car.isPlayer && race.launch.boostT > 0) boost *= 1.3;
  if (car.isPlayer && race.launch.penaltyT > 0) boost *= 0.55;
  car.speed += ACCEL * car.stats.accel * boost * dt * (1 - car.speed / (topSpeed * 1.12));
 } else if (!input.brake) car.speed -= COAST * dt;
 if (input.brake) car.speed -= BRAKE * car.stats.brake * dt;
 if (car.slipstream && input.throttle) car.speed += (car.isPlayer ? 620 * (1 + Math.min(0.35, car.towT * 0.18)) : 620) * dt;
 if (car.drifting && car.speed > topSpeed * 0.86) car.speed -= 2600 * dt;
 const limit = cornerLimitFor(car, seg.curve, seg.sand) * (car.isPlayer ? 1 + race.chain.count * (race.mode === "drift" ? 0.006 : 0.009) : 1);
 car.sliding = false;
 if (car.speed > limit && Math.abs(seg.curve) > 0.4) {
  const excess = car.speed - limit;
  car.sliding = true;
  car.x -= Math.sign(seg.curve) * Math.min(1, excess / 3500) * 1.7 * dt * (1.15 - 0.3 * car.effGrip);
  car.speed -= excess * 0.55 * dt;
  if (car.isPlayer) race.cornerClean = false;
 }
 car.x -= seg.curve * 0.10 * ratio * dt;
 if (car.isPlayer && seg.apex && seg.index !== car.prevSegIndex) {
  const ch = race.chain, lapNow = Math.max(0, Math.floor(car.progress / race.trackLen));
  const golden = seg.index === ch.goldenSeg && lapNow === ch.goldenLap;
  const tol = (golden ? (car.brakeCharge >= 0.12 ? 0.86 : 0.76) : 0.52) + (race.headlights ? 0.05 : 0);
  const onLine = Math.abs(car.x - racingLineX(seg.curve)) < tol;
  const apexOk = race.mode === "drift" ? !car.sliding : car.speed <= limit * 1.08;
  if (onLine && car.speed >= limit * 0.70 && apexOk) {
   const gain = golden ? 2 : 1;
   const goldDouble = golden && ch.count > 0;
   st.apexHits++;
   if (golden) { st.goldenHits++; if (goldDouble) st.goldDouble++; bankEmber(race, car, goldDouble ? 16 : 8); }
   ch.count = Math.min(12, ch.count + gain); ch.timer = 12;
   st.chainPeak = Math.max(st.chainPeak, ch.count); st.chainScore += 100 * ch.count * gain;
   car.meter = clamp(car.meter + 6 * gain * (1 + ch.count * 0.2), 0, 100);
   car.apexPulse = golden ? 1.4 : 0.8;
   race.events.push({ type: golden ? "golden-apex" : "apex", chain: ch.count, goldDouble, turn: ch.goldenTurn });
   if (race.mode === "heat") race.heat.score += 150 * gain * (1 + ch.count * 0.2);
   if (car.brakeCharge >= 0.12) {
    car.brakeCharge = 0; st.brakeLineHits++; bankEmber(race, car, 5);
    st.brakeLineScore += Math.round(100 * (1 + ch.count * 0.2));
    if (race.headlights) { st.beamBrakeHits++; if (race.mode === "heat") race.heat.score += 8; }
    if (race.mode !== "drift") { car.apexPulse = golden ? 1.8 : 1.2; car.meter = clamp(car.meter + 6, 0, 100); }
    race.events.push({ type: "brake-line-hit", chain: ch.count });
    if (race.mode === "heat") race.heat.score += 22 * (1 + ch.count * 0.15);
   }
  } else if (ch.count > 0) { ch.timer = Math.min(ch.timer, race.mode !== "drift" && car.brakeCharge >= 0.12 ? 7 : 4); race.events.push({ type: "chain-miss", chain: ch.count }); }
 }
 car.prevSegIndex = seg.index;
 const authority = (0.35 + 0.65 * ratio) * car.effGrip * (car.drifting ? 1.45 : 1) * (car.stats.steer || 1);
 car.x += input.steer * 2.05 * authority * dt;
 car.offroad = Math.abs(car.x) > 1.0;
 if (car.offroad) {
  const sandCar = car.carId === "nomad" || car.carId === "cinder";
  let offLimit = BASE_MAX_SPEED * car.stats.top * (sandCar ? 0.55 : 0.34);
  if (seg.sand && !sandCar) offLimit *= 0.72;
  if (car.speed > offLimit) car.speed -= 5200 * dt;
  if (car.isPlayer) race.cornerClean = false;
 }
 car.scraping = false;
 if (Math.abs(car.x) > 1.6) {
  car.x = Math.sign(car.x) * 1.6; car.speed -= car.speed * 1.6 * dt;
  car.scraping = car.speed > 1500;
  if (car.isPlayer) { race.cornerClean = false; if (car.scraping && race.stepCount % 20 === 0) race.events.push({ type: "scrape" }); }
 }
 car.speed = clamp(car.speed, 0, topSpeed * 1.02); car.progress += car.speed * dt;
 car.z = ((car.progress % race.trackLen) + race.trackLen) % race.trackLen;
 if (car.drifting) car.meter += 14 * car.stats.nitro * dt; if (car.slipstream) car.meter += 10 * dt;
 const wasNitro = car.nitroActive; car.nitroActive = input.nitro && car.meter > 0.5 && car.speed > 800;
 if (car.nitroActive) { car.meter -= 34 * dt; if (!wasNitro && car.isPlayer) { st.nitroUses++; race.events.push({ type: "nitro" }); } }
 car.meter = clamp(car.meter, 0, 100);
 if (car.isPlayer) {
  const drift = race.drift;
  if (car.drifting) {
   drift.chainT += dt; drift.idleT = 0; drift.chain = 1 + Math.min(4, Math.floor(drift.chainT / 1.1));
   let gained = 140 * ratio * Math.abs(input.steer) * car.stats.drift * drift.chain * dt * 10;
   if (seg.sand) { gained *= 1.4; st.sandDrift += gained; }
   drift.runScore += gained; drift.score += gained; st.maxChain = Math.max(st.maxChain, drift.chain);
  } else {
   drift.idleT += dt;
   if (drift.idleT > 2.2 && drift.chainT > 0) {
    if (drift.runScore >= 400) race.events.push({ type: "drift-bank", points: Math.round(drift.runScore), chain: drift.chain });
    drift.chainT = 0; drift.chain = 1; drift.runScore = 0;
   }
  }
  st.driftScore = Math.round(drift.score); st.sandDrift = Math.round(st.sandDrift); st.heatScore = Math.round(race.heat.score);
 }
}

function aiInput(race, car, dt) {
 const rival = car.rival, style = rival.style || "clean";
 const brakeDist = ((car.speed * car.speed) / (2 * BRAKE * 0.88) + 420) * (style === "latebrake" ? 0.88 : 1);
 const curveAhead = upcomingCurve(race.segments, car.progress, brakeDist);
 const physicsLimit = BASE_MAX_SPEED * car.stats.top * cornerSpeedFraction(curveAhead) * gripCornerFactor(car.effGrip);
 const machinery = Math.pow(1 / car.stats.top, 0.6) * Math.pow(1 / car.stats.grip, 0.35);
 let target = Math.min(physicsLimit * 1.005, physicsLimit * rival.corner * rival.pace * machinery);
 const gapUnits = race.player.progress - car.progress;
 if (gapUnits > 9000) target *= 1.05;
 else if (gapUnits < -9000) target *= 0.985;
 else if (gapUnits > 3000) target *= 1.03;
 else if (gapUnits < -3000) target *= 0.996;
 else if (gapUnits > 1200) target *= 1.032;
 if (car.mistakeT > 0) { car.mistakeT -= dt; target *= 0.82; }
 else if (race.rng() < 0.0005) car.mistakeT = 0.7;
 if (style === "latebrake" && Math.abs(curveAhead) > 3.2 && car.speed > physicsLimit * 1.03 && race.rng() < 0.02) car.mistakeT = Math.max(car.mistakeT, 0.55);
 const input = { steer: 0, throttle: false, brake: false, drift: false, nitro: false, burn: false };
 if (car.speed < target - 60) input.throttle = true;
 else if (car.speed > target + 130) input.brake = true;
 else input.throttle = car.speed < target;
 let desiredX = racingLineX(curveAhead) + car.lineWander, blocker = null, blockerDz = Infinity;
 for (const other of race.cars) { if (other === car || other.eliminated) continue; const dz = other.progress - car.progress;
  if (dz > 0 && dz < 340 && Math.abs(other.x - car.x) < 0.55 && dz < blockerDz) { blocker = other; blockerDz = dz; } }
 if (blocker) { desiredX = clamp(blocker.x + (blocker.x > 0 ? -1 : 1) * 0.62, -0.85, 0.85); if (rival.aggression > 0.8 && blockerDz < 160) input.throttle = true; }
 if (car.blockCd > 0) car.blockCd -= dt;
 if (style === "blocker" && !blocker) {
  let follower = null, followerDz = Infinity;
  for (const other of race.cars) { if (other === car || other.eliminated) continue; const dz = car.progress - other.progress;
   if (dz > 60 && dz < 440 && other.speed > car.speed + 120 && Math.abs(other.x - car.x) < 0.95 && dz < followerDz) { follower = other; followerDz = dz; } }
  if (follower) { desiredX = clamp(follower.x * 0.6, -0.8, 0.8); if (car.blockCd <= 0) { race.stats.blockMoves++; car.blockCd = 1.4; } }
 }
 if (style === "hunter" && !blocker) {
  let prey = null, preyDz = Infinity;
  for (const other of race.cars) { if (other === car || other.eliminated) continue; const dz = other.progress - car.progress;
   if (dz > 320 && dz < 1000 && dz < preyDz) { prey = other; preyDz = dz; } }
  if (prey) desiredX = clamp(prey.x, -0.85, 0.85);
 }
 if (car.slipstream && !car.wasSlip && style === "hunter") race.stats.hunterTows++;
 car.wasSlip = car.slipstream;
 input.steer = clamp((desiredX - car.x) * 2.3, -1, 1);
 input.drift = Math.abs(curveAhead) > 3.4 && car.speed > BASE_MAX_SPEED * 0.5;
 car.meter += 2.2 * dt;
 input.nitro = Math.abs(curveAhead) < 1.0 && car.meter > (style === "hunter" && car.slipstream ? 52 : 62) && car.speed > BASE_MAX_SPEED * 0.55;
 if (style === "latebrake" && input.brake && !car.wasBraking && Math.abs(curveAhead) > 3) race.stats.lateBrakes++;
 car.wasBraking = input.brake;
 return input;
}

function updateSlipstream(race) {
 for (const car of race.cars) {
  car.slipstream = false;
  if (car.towBlockT > 0) car.towBlockT -= DT;
  if (car.towArmT > 0) car.towArmT -= DT;
  if (car.towBoostT > 0) car.towBoostT -= DT;
  if (car.eliminated || car.finished) continue;
  if (car.towBlockT <= 0) for (const other of race.cars) {
   if (other === car || other.eliminated) continue;
   const dz = other.progress - car.progress;
   if (dz > 45 && dz < 285 && Math.abs(other.x - car.x) < 0.42) { car.slipstream = true; break; }
  }
  if (car.slipstream) { car.towT += DT * (car.emberT > 0 ? 1.6 : 1); if (car.towT >= 0.22) car.towArmT = 2.4; }
  else car.towT = Math.max(0, car.towT - DT * 0.5);
  if (car.isPlayer && car.slipstream) { race.stats.slipstreamSeconds += DT; if (race.stepCount % 45 === 0) race.events.push({ type: "slipstream" }); }
 }
}

function updateCollisions(race) {
 const cars = race.cars, player = race.player;
 for (let i = 0; i < cars.length; i++) for (let j = i + 1; j < cars.length; j++) {
  const a = cars[i], b = cars[j]; if (a.eliminated || b.eliminated) continue;
  const dz = Math.abs(a.progress - b.progress), dx = a.x - b.x;
  if (dz < 48 && Math.abs(dx) < 0.34) {
   const push = (0.34 - Math.abs(dx)) * 0.5 + 0.01, dir = dx >= 0 ? 1 : -1;
   a.x += dir * push; b.x -= dir * push;
   const rear = a.progress < b.progress ? a : b, front = rear === a ? b : a;
   rear.speed = Math.min(rear.speed, front.speed * 0.99);
   if ((a.isPlayer || b.isPlayer) && race.stepCount - race.lastBumpStep > 45) {
    race.lastBumpStep = race.stepCount; race.stats.collisions++; race.cornerClean = false;
    player.speed *= 0.975; race.events.push({ type: "bump" });
   }
  }
 }
 for (const car of cars) {
  if (car.isPlayer || car.eliminated) continue;
  const dz = car.progress - player.progress;
  if (car.prevDz > 0 && dz <= 0) {
   const gap = Math.abs(car.x - player.x);
   if (player.towArmT > 0) {
    race.stats.towPasses++; bankEmber(race, player, 10);
    player.meter = clamp(player.meter + 14, 0, 100); player.towBoostT = 1.0;
    player.towCharge = Math.min(3, player.towCharge + 1); race.chain.timer = Math.max(race.chain.timer, 6);
    car.meter = Math.max(0, car.meter - 55); car.towBlockT = 3.5; car.towT = 0;
    race.events.push({ type: "tow-pass", name: car.name, charge: player.towCharge });
   }
   if (gap > 0.34 && gap < 0.62 && player.speed > BASE_MAX_SPEED * 0.45) {
    race.stats.nearMisses++; player.meter = clamp(player.meter + 9, 0, 100);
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
 race.standings = sorted.map((car) => ({ name: car.name, isPlayer: car.isPlayer, position: car.position, finished: car.finished, eliminated: car.eliminated, gapSeconds: car.isPlayer ? 0 : (race.player.progress - car.progress) / Math.max(race.player.speed, 3000) }));
 const player = race.player;
 race.bestPosition = Math.min(race.bestPosition, player.position);
 race.stats.placesGained = Math.max(0, race.startPosition - race.bestPosition);
 let pack = 0;
 for (const car of race.cars) if (!car.isPlayer && !car.eliminated && Math.abs(car.progress - player.progress) <= 2600) pack++;
 race.stats.packPeak = Math.max(race.stats.packPeak, pack);
}

function projectedFinish(race, car) {
 return car.finished ? car.finishTime : race.time + Math.max(0, race.raceDist - car.progress) / Math.max(car.speed, 2600);
}

function finishRace(race) {
 race.phase = "finished";
 const player = race.player;
 let position = player.position, marginSeconds = null, photoFinish = false;
 if (race.mode === "knockout") position = player.eliminated ? race.cars.filter((car) => !car.eliminated).length + 1 : 1;
 else if (race.mode === "drift") { const s = race.stats.driftScore; position = s >= 20000 ? 1 : s >= 12000 ? 2 : s >= 7000 ? 3 : 5; }
 else if (race.mode === "heat") { const s = race.stats.heatScore; position = s >= 9000 ? 1 : s >= 6500 ? 2 : s >= 4500 ? 3 : 5; }
 else if (race.mode === "tt") position = 1;
 else {
  const byProjection = [...race.cars].sort((a, b) => projectedFinish(race, a) - projectedFinish(race, b));
  position = byProjection.indexOf(player) + 1;
  const neighbour = position === 1 ? byProjection[1] : byProjection[position - 2];
  if (neighbour) { marginSeconds = Math.abs(projectedFinish(race, neighbour) - projectedFinish(race, player)); photoFinish = marginSeconds < 0.5; }
 }
 race.result = {
  mode: race.mode, trackId: race.track.id, reversed: race.reversed, layoutId: race.layoutId, layoutName: race.layoutName, weather: race.weather.id, finished: !player.eliminated, position,
  time: race.time, bestLap: race.bestLap, lapTimes: [...race.lapTimes],
  medal: race.mode === "tt" && race.bestLap !== null ? medalForLap(race.track, race.bestLap) : "",
  marginSeconds, photoFinish,
  launchQuality: race.launch.quality, launchReaction: race.launch.reaction,
  beatHouseGhost: race.beatHouseGhost, beatOwnGhost: race.beatOwnGhost,
  points: POINTS_TABLE[position - 1] || 0, stats: { ...race.stats },
  standings: race.cars.map((car) => ({ name: car.name, isPlayer: car.isPlayer, time: projectedFinish(race, car), eliminated: car.eliminated })).sort((a, b) => a.time - b.time),
 };
 race.events.push({ type: "finish", position, photoFinish });
}

function updatePlayerLap(race) {
 const player = race.player, ghost = race.ghost;
 const lapIndex = Math.floor(player.progress / race.trackLen);
 const lapDist = player.progress - Math.max(0, lapIndex) * race.trackLen, lapElapsed = race.time - race.lapStartTime;
 race.sampleClock += DT;
 if (race.sampleClock >= 0.1 && lapIndex >= 0) { race.sampleClock = 0; race.lapSamples.push({ t: lapElapsed, d: lapDist, x: player.x }); }
 ghost.active = ghost.samples.length > 1 && lapIndex >= 0 && (ghost.source === "house" || lapIndex >= 1);
 if (ghost.active) {
  const samples = ghost.samples; let effT = lapElapsed, extra = 0;
  if (ghost.lapTime && ghost.lapTime > 0) while (effT > ghost.lapTime) { effT -= ghost.lapTime; extra += race.trackLen; }
  let lo = 0, hi = samples.length - 1;
  while (lo < hi) { const mid = (lo + hi) >> 1; if (samples[mid].t < effT) lo = mid + 1; else hi = mid; }
  const after = samples[lo], before = samples[Math.max(0, lo - 1)];
  const t = clamp((effT - before.t) / Math.max(0.0001, after.t - before.t), 0, 1);
  ghost.dist = extra + before.d + (after.d - before.d) * t; ghost.x = before.x + (after.x - before.x) * t;
  ghost.dz = ghost.dist - lapDist; ghost.delta = ghost.dz / Math.max(player.speed, 2500);
  ghost.chainDelta = ghost.delta - race.chain.count * 0.07 - (player.burnT > 0 ? 0.15 : 0);
 }
 if (lapIndex > player.lapIndex) {
  if (player.lapIndex >= 0) {
   const lapTime = race.time - race.lapStartTime, previousGhostLap = ghost.lapTime;
   race.lapTimes.push(lapTime);
   if (race.bestLap === null || lapTime < race.bestLap) race.bestLap = lapTime;
   if (race.houseGhostLap !== null && lapTime < race.houseGhostLap) race.beatHouseGhost = true;
   if (previousGhostLap !== null && ghost.source === "own" && lapTime < previousGhostLap) race.beatOwnGhost = true;
   if (previousGhostLap === null || lapTime < previousGhostLap) { ghost.samples = race.lapSamples; ghost.lapTime = lapTime; ghost.source = "own"; }
   race.events.push({ type: "lap", lap: lapIndex + 1, lapTime, best: race.bestLap });
   if (lapIndex + 1 === race.laps) race.events.push({ type: "final-lap" });
  }
  player.lapIndex = lapIndex; race.lapStartTime = race.time; race.lapSamples = [];
  if (race.apexSegs.length && lapIndex < race.laps) {
   const prevGold = race.chain.goldSegsByLap[race.chain.goldSegsByLap.length - 1];
   race.chain.goldenLap = lapIndex;
   race.chain.goldenSeg = race.apexSegs[(lapIndex * 2 + 1 + race.goldenOff) % race.apexSegs.length];
   race.chain.goldenTurn = race.apexSegs.indexOf(race.chain.goldenSeg) + 1;
   if (lapIndex === 0) race.chain.goldSegsByLap = [race.chain.goldenSeg];
   else { race.chain.goldSegsByLap.push(race.chain.goldenSeg); if (race.chain.goldenSeg !== prevGold) race.stats.goldMoves++; }
   race.events.push({ type: "gold-corner", turn: race.chain.goldenTurn, lap: lapIndex + 1, seg: race.chain.goldenSeg });
  }
 }
 const seg = segmentAt(race.segments, player.progress), inCorner = Math.abs(seg.curve) > 2.2;
 if (inCorner && !race.inCorner) race.cornerClean = true;
 if (!inCorner && race.inCorner && race.cornerClean) {
  race.stats.cleanCorners++; bankEmber(race, player, 7);
  player.meter = clamp(player.meter + 3, 0, 100);
  if (race.mode === "heat") race.heat.score += 8 * (1 + race.chain.count * 0.2);
 }
 race.inCorner = inCorner;
 const bp = brakePointAhead(race.segments, seg.index), cue = race.brakeCue;
 cue.distM = bp < 0 ? -1 : Math.round(bp * SEGMENT_LENGTH / 10);
 cue.inZone = seg.brakeLine > 0; cue.onLine = seg.brakeLine > 0 && player.braking;
 cue.urgent = seg.brakeLine >= 0.32 && !player.braking && player.speed > 5200;
}

export function stepRace(race, playerInput) {
 race.events = [];
 if (race.phase === "finished") return race;
 race.stepCount++;
 const launch = race.launch;
 if (race.phase === "countdown") {
  race.countdownT += DT;
  const lit = Math.min(5, Math.floor(race.countdownT / LIGHT_STEP) + (race.countdownT > 0 ? 1 : 0));
  if (lit > launch.lights && lit <= 5) { launch.lights = lit; race.events.push({ type: "light", n: lit }); }
  if (playerInput.throttle && race.countdownT < launch.goAt - 0.05) launch.jumpStart = true;
  if (race.countdownT >= launch.goAt) {
   race.phase = "racing"; race.lapStartTime = 0;
   launch.reaction = playerInput.throttle ? 0 : null;
   if (launch.jumpStart) { launch.quality = "JUMP START"; launch.penaltyT = 0.9; }
   race.events.push({ type: "go" });
   if (race.apexSegs.length) race.events.push({ type: "gold-corner", turn: race.chain.goldenTurn, lap: 1, seg: race.chain.goldenSeg });
  }
  return race;
 }
 race.time += DT;
 if (launch.reaction === null && playerInput.throttle) {
  launch.reaction = race.time;
  if (!launch.jumpStart) {
   if (launch.reaction <= 0.22) {
    launch.quality = "PERFECT"; launch.boostT = 1.25;
    race.player.meter = clamp(race.player.meter + 10, 0, 100);
    race.events.push({ type: "perfect-launch" });
   } else if (launch.reaction <= 0.5) { launch.quality = "GOOD"; launch.boostT = 0.5; }
   else launch.quality = "SLOW";
  }
 }
 if (launch.boostT > 0) launch.boostT -= DT;
 if (launch.penaltyT > 0) launch.penaltyT -= DT;
 updateSlipstream(race);
 const prevPosition = race.player.position;
 for (const car of race.cars) {
  if (car.eliminated || car.finished) continue;
  driveCar(race, car, car.isPlayer ? playerInput : aiInput(race, car, DT), DT);
  if (car.progress >= race.raceDist && !car.finished) {
   car.finished = true; car.finishTime = race.time;
   if (!car.isPlayer) race.events.push({ type: "rival-finish", name: car.name });
  }
 }
 updateCollisions(race); updateStandings(race);
 if (race.player.position < prevPosition) race.stats.overtakes += prevPosition - race.player.position;
 race.stats.topSpeedKmh = Math.max(race.stats.topSpeedKmh, speedToKmh(race.player.speed)); updatePlayerLap(race);
 if (race.mode === "knockout") {
  race.knockout.timer -= DT;
  if (race.knockout.timer <= 0) {
   race.knockout.timer = KNOCKOUT_INTERVAL; const alive = race.cars.filter((car) => !car.eliminated);
   if (alive.length > 1) {
    const last = alive.reduce((worst, car) => (car.progress < worst.progress ? car : worst), alive[0]);
    last.eliminated = true; race.knockout.eliminatedNames.push(last.name);
    race.events.push({ type: "eliminate", name: last.name, remaining: alive.length - 1 });
    if (last.isPlayer) finishRace(race);
   }
  }
  if (race.cars.filter((car) => !car.eliminated).length <= 1 && race.phase !== "finished") finishRace(race);
 }
 if (race.player.finished && race.phase !== "finished") finishRace(race);
 return race;
}

export function goldCornerInfo(race) { return { seg: race.chain.goldenSeg, turn: race.chain.goldenTurn, lap: race.chain.goldenLap + 1, turns: race.apexSegs.length, moves: race.stats.goldMoves, doubles: race.stats.goldDouble, byLap: [...race.chain.goldSegsByLap] }; }

export function raceHash(race) {
 const s = race.stats, parts = [race.time.toFixed(3), s.driftScore, s.collisions, s.overtakes, s.apexHits, s.chainPeak, s.chainBurns, s.goldenHits];
 for (const car of race.cars) parts.push(car.name, car.progress.toFixed(1), car.x.toFixed(3), car.speed.toFixed(1));
 return fnvHash(parts.join("|"));
}
