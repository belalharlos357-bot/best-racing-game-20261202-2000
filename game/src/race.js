import { makeRng, clamp, fnvHash } from "./random.js";
import { trackById, buildSegments, trackLength, segmentAt, cornerSpeedFraction, brakePointAhead, SEGMENT_LENGTH, layoutIdOf, layoutNameOf } from "./tracks.js";
import { carById, buildGrid } from "./cars.js";
import { weatherById, gripCornerFactor } from "./weather.js";
import { applyUpgrades, medalForLap, POINTS_TABLE } from "./progression.js";

export const DT = 1 / 60;
export const BASE_MAX_SPEED = 12000;
const ACCEL = 3300, BRAKE = 9200, COAST = 1150, KNOCKOUT_INTERVAL = 12, LIGHT_STEP = .55;
const mx = Math.max, mn = Math.min, ab = Math.abs, fl = Math.floor, rd = Math.round, sg = Math.sign, pw = Math.pow;
const c100 = (v) => clamp(v, 0, 100);
const ev = (race, type, extra) => race.events.push(extra ? { type, ...extra } : { type });
export function speedToKmh(speed) { return rd((speed / BASE_MAX_SPEED) * 315); }
export function tyreWindow(stats) { const widen = (stats.cool || 0) * 2; return { lo: 55 - widen, hi: 85 + widen }; }
export function tyreGripFactor(tyre, stats) { const { lo, hi } = tyreWindow(stats);
 if (tyre >= lo && tyre <= hi) return 1.05;
 if (tyre < lo) return .93 + .07 * clamp(tyre / lo, 0, 1);
 return 1 - .06 * clamp((tyre - hi) / (100 - hi), 0, 1); }
export function tyreState(tyre, stats) { const { lo, hi } = tyreWindow(stats); return tyre < lo ? "COLD" : tyre > hi ? "HOT" : "WINDOW"; }
export function upcomingCurve(segments, z, distance) { let worst = 0, worstAbs = 0;
 const steps = mx(1, fl(distance / SEGMENT_LENGTH));
 for (let i = 0; i <= steps; i++) { const seg = segmentAt(segments, z + i * SEGMENT_LENGTH);
  if (ab(seg.curve) > worstAbs) { worstAbs = ab(seg.curve); worst = seg.curve; } }
 return worst; }
export function racingLineX(curve) { return clamp(curve * .16, -.55, .55); }

function makeCar(entry, weather) { const car = carById(entry.carId), stats = entry.isPlayer ? entry.stats : applyUpgrades(car, {});
 const row = fl((entry.slot - 1) / 2), col = (entry.slot - 1) % 2, grip0 = weather.grip * stats.grip;
 const zero = Object.fromEntries("speed,driftAngle,prevDz,brakeHeat,boostCd,apexPulse,burnT,burnPower,brakeCharge,towT,towArmT,towBoostT,towCharge,towBlockT,ember,emberT,emberPow,emberHeat,emberLock,mistakeT,lineWander,blockCd".split(",").map((k) => [k, 0]));
 const off = Object.fromEntries("finished,eliminated,braking,drifting,offroad,scraping,sliding,slipstream,nitroActive,brakeBoosting,brakeCounted,wasBraking,wasSlip".split(",").map((k) => [k, false]));
 return { ...zero, ...off, name: entry.name, isPlayer: entry.isPlayer, carId: entry.carId, shape: car.shape, color: car.color, accent: car.accent, stats,
  slot: entry.slot, x: col === 0 ? -.38 : .38, z: -row * 115 - 70, progress: -row * 115 - 70, lapIndex: -1,
  finishTime: null, meter: 30, position: entry.slot, prevSegIndex: -1, tyre: 45, brakeZoneId: -1,
  rival: entry.rival || null, baseGrip: grip0, effGrip: grip0 }; }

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
 const stats = Object.fromEntries("collisions,overtakes,placesGained,slipstreamSeconds,nitroUses,driftScore,topSpeedKmh,nearMisses,cleanCorners,windowSeconds,brakeBoosts,brakeBoostSeconds,apexHits,heatScore,chainPeak,chainBurns,goldenHits,goldMoves,goldDouble,chainScore,brakeLineHits,brakeLineBrakes,brakeLineScore,towPasses,packPeak,beamBrakeHits,sandDrift,emberPeak,emberBurns,emberOverheats,emberEarned,blockMoves,lateBrakes,hunterTows,sectorWins,sectorPurples".split(",").map((k) => [k, 0]));
 stats.maxChain = 1;
 const race = {
  track, weather, segments, mode, cars, player, headlights: !!weather.beam, rng, reversed, layoutId: layoutIdOf(track, reversed), layoutName: layoutNameOf(track, reversed),
  trackLen: trackLength(segments), laps, raceDist: laps * trackLength(segments),
  phase: "countdown", countdownT: 0, time: 0, stepCount: 0,
  launch: { lights: 0, hold: .5 + rng() * .7, goAt: 0, reaction: null, quality: "", jumpStart: false, boostT: 0, penaltyT: 0 },
  events: [], standings: [], lapStartTime: 0, lapTimes: [], bestLap: null, lapSamples: [], sampleClock: 0,
  sectors: { idx: 0, start: 0, best: [null, null, null], last: null, lap: [], lastLap: [] },
  ghost: { active: false, source: "", samples: [], lapTime: null, dist: 0, x: 0, dz: 0, delta: 0, chainDelta: 0 },
  apexSegs, goldenOff,
  chain: { count: 0, timer: 0, goldenSeg: apexSegs.length ? apexSegs[goldenOff % apexSegs.length] : -1, goldenLap: 0, goldenTurn: apexSegs.length ? (goldenOff % apexSegs.length) + 1 : 0, goldSegsByLap: apexSegs.length ? [apexSegs[goldenOff % apexSegs.length]] : [] },
  houseGhostLap: null, beatHouseGhost: false, beatOwnGhost: false,
  drift: { score: 0, chain: 1, chainT: 0, idleT: 0, runScore: 0 }, heat: { score: 0 },
  brakeCue: { distM: -1, inZone: false, onLine: false, urgent: false },
  knockout: { timer: KNOCKOUT_INTERVAL, eliminatedNames: [] }, stats,
  startPosition: player.position, bestPosition: player.position, lastBumpStep: -100, inCorner: false, cornerClean: true, result: null, message: "" };
 race.launch.goAt = 5 * LIGHT_STEP + race.launch.hold;
 if (options.houseGhost && options.houseGhost.samples.length > 0) { race.ghost.samples = options.houseGhost.samples; race.ghost.lapTime = options.houseGhost.lapTime;
  race.ghost.source = "house"; race.houseGhostLap = options.houseGhost.lapTime; }
 updateStandings(race); return race; }
function cornerLimitFor(car, curve, sand) { return BASE_MAX_SPEED * car.stats.top * cornerSpeedFraction(curve) * gripCornerFactor(car.effGrip) * (car.drifting ? 1.1 : 1) * (car.apexPulse > 0 ? 1.04 : 1) * (sand ? .96 : 1); }
function bankEmber(race, car, amount) { if (race.cars.length < 2) return;
 car.ember = c100(car.ember + amount);
 race.stats.emberEarned += amount; race.stats.emberPeak = mx(race.stats.emberPeak, car.ember); }

function driveCar(race, car, input, dt) { const st = race.stats, seg = segmentAt(race.segments, car.progress);
 const ratio = clamp(car.speed / BASE_MAX_SPEED, 0, 1.3);
 car.braking = input.brake && car.speed > 60;
 const load = ab(seg.curve) * ratio;
 const tyreTarget = clamp(30 + load * 24 + (car.drifting ? 14 : 0) + (car.sliding ? 8 : 0), 20, 102);
 car.tyre += (tyreTarget - car.tyre) * .55 * dt; if (car.offroad) car.tyre -= 3 * dt; car.tyre = c100(car.tyre);
 car.effGrip = car.baseGrip * tyreGripFactor(car.tyre, car.stats);
 if (car.isPlayer && tyreState(car.tyre, car.stats) === "WINDOW" && car.speed > 2000) { st.windowSeconds += dt; if (race.mode === "heat") race.heat.score += 100 * dt * (1 + race.chain.count * .008); }
 if (car.isPlayer && seg.brakeLine > 0) { if (input.brake && car.speed > 800) { car.brakeCharge += dt * (.6 + .8 * seg.brakeLine) * (race.headlights ? 1.35 : 1);
   if (!car.brakeCounted && car.brakeCharge >= .12) { car.brakeCounted = true; st.brakeLineBrakes++; } } }
 else if (car.isPlayer && ab(seg.curve) < 2.2) { car.brakeCharge = 0; car.brakeCounted = false; }
 if (input.brake && car.speed > 500) car.brakeHeat += (46 + (car.isPlayer && race.mode !== "drift" ? 15 * seg.brakeLine : 0)) * dt;
 car.brakeHeat -= (4 + (car.stats.cool || 0) * 1.2) * dt; const wasBoosting = car.brakeBoosting; if (car.boostCd > 0) car.boostCd -= dt;
 if (car.brakeBoosting) { car.brakeBoosting = input.throttle && car.brakeHeat > 12 && car.speed > 600; if (!car.brakeBoosting) car.boostCd = 1.2; }
 else car.brakeBoosting = car.boostCd <= 0 && input.throttle && car.brakeHeat > 40 && car.speed > 600;
 if (car.brakeBoosting) { car.brakeHeat -= 30 * dt; car.meter += 4 * dt;
  if (car.isPlayer) { st.brakeBoostSeconds += dt;
   if (!wasBoosting) { st.brakeBoosts++; ev(race, "brake-boost"); if (race.mode === "heat") race.heat.score += 250; } } }
 car.brakeHeat = c100(car.brakeHeat); if (car.apexPulse > 0) car.apexPulse -= dt;
 if (car.isPlayer) { const ch = race.chain;
  if (ch.timer > 0) { ch.timer -= dt; if (ch.timer <= 0 && ch.count > 0) { ch.count = 0; ev(race, "chain-lost"); } }
  if (input.burn && ch.count >= 3 && car.burnT <= 0 && car.speed > 600) { car.burnPower = ch.count + car.towCharge; car.burnT = .9 + ch.count * .16 + .1 * car.towCharge; car.towCharge = 0;
   st.chainBurns++; st.chainScore += ch.count * 150;
   if (race.mode === "heat") race.heat.score += 10 * ch.count;
   ev(race, "chain-burn", { power: car.burnPower });
   ch.count = 0; ch.timer = 0; car.meter = c100(car.meter + 10); }
  if (car.burnT > 0) car.burnT -= dt;
  if (race.cars.length > 1) { if (car.emberLock > 0) car.emberLock -= dt;
   if (input.ember && car.ember >= 25 && car.emberT <= 0 && car.emberLock <= 0 && car.speed > 600) { car.emberPow = car.ember; car.emberT = .6 + car.ember * .021; car.ember = 0; st.emberBurns++;
    ch.timer = mx(ch.timer, 4); ev(race, "ember-burn", { power: rd(car.emberPow) }); }
   if (car.emberT > 0) { car.emberT -= dt; car.emberHeat += 30 * dt;
    if (car.slipstream) car.towArmT = mx(car.towArmT, 2.4);
    if (car.emberHeat >= 100) { car.emberT = 0; car.emberHeat = 55; car.emberLock = 1.6; st.emberOverheats++; ev(race, "ember-overheat"); } }
   else car.emberHeat = mx(0, car.emberHeat - (input.brake ? 17 : 11) * dt); } }
 car.drifting = input.drift && car.speed > BASE_MAX_SPEED * .34 && ab(input.steer) > .22;
 car.driftAngle = car.drifting ? input.steer * .62 : car.driftAngle * .8;
 const burnTop = car.burnT > 0 ? 1 + .025 * car.burnPower * (car.stats.burnMul || 1) : 1;
 const topSpeed = BASE_MAX_SPEED * car.stats.top * (car.nitroActive ? 1 + .18 * car.stats.nitro : 1) * burnTop * (car.emberT > 0 ? 1.04 : 1);
 if (input.throttle) { let boost = car.nitroActive ? 1.75 : 1;
  if (car.brakeBoosting) boost *= 1.35;
  if (car.burnT > 0) boost *= 1 + .13 * car.burnPower * (car.stats.burnMul || 1);
  if (car.emberT > 0) { let emberBoost = 1.2 + car.emberPow * .0015;
   if (race.cars.every((o) => o === car || o.eliminated || o.progress - car.progress < -200 || o.progress - car.progress > 2400)) emberBoost *= 1.08;
   boost *= emberBoost; }
  if (car.emberLock > 0) boost *= .9;
  if (car.towBoostT > 0) boost *= 1.22;
  if (car.isPlayer && race.launch.boostT > 0) boost *= 1.3;
  if (car.isPlayer && race.launch.penaltyT > 0) boost *= .55;
  car.speed += ACCEL * car.stats.accel * boost * dt * (1 - car.speed / (topSpeed * 1.12)); }
 else if (!input.brake) car.speed -= COAST * dt;
 if (input.brake) car.speed -= BRAKE * car.stats.brake * dt;
 if (car.slipstream && input.throttle) car.speed += (car.isPlayer ? 620 * (1 + mn(.35, car.towT * .18)) : 620) * dt;
 if (car.drifting && car.speed > topSpeed * .86) car.speed -= 2600 * dt;
 const limit = cornerLimitFor(car, seg.curve, seg.sand) * (car.isPlayer ? 1 + race.chain.count * (race.mode === "drift" ? .006 : .009) : 1);
 car.sliding = false;
 if (car.speed > limit && ab(seg.curve) > .4) { const excess = car.speed - limit; car.sliding = true;
  car.x -= sg(seg.curve) * mn(1, excess / 3500) * 1.7 * dt * (1.15 - .3 * car.effGrip);
  car.speed -= excess * .55 * dt; if (car.isPlayer) race.cornerClean = false; }
 car.x -= seg.curve * .1 * ratio * dt;
 if (car.isPlayer && seg.apex && seg.index !== car.prevSegIndex) { const ch = race.chain, lapNow = mx(0, fl(car.progress / race.trackLen));
  const golden = seg.index === ch.goldenSeg && lapNow === ch.goldenLap;
  const tol = (golden ? (car.brakeCharge >= .12 ? .86 : .76) : .52) + (race.headlights ? .05 : 0);
  const onLine = ab(car.x - racingLineX(seg.curve)) < tol;
  const apexOk = race.mode === "drift" ? !car.sliding : car.speed <= limit * 1.08;
  if (onLine && car.speed >= limit * .7 && apexOk) { const gain = golden ? 2 : 1; const goldDouble = golden && ch.count > 0;
   st.apexHits++;
   if (golden) { st.goldenHits++; if (goldDouble) st.goldDouble++; bankEmber(race, car, goldDouble ? 16 : 8); }
   ch.count = mn(12, ch.count + gain); ch.timer = 12;
   st.chainPeak = mx(st.chainPeak, ch.count); st.chainScore += 100 * ch.count * gain;
   car.meter = c100(car.meter + 6 * gain * (1 + ch.count * .2));
   car.apexPulse = golden ? 1.4 : .8;
   ev(race, golden ? "golden-apex" : "apex", { chain: ch.count, goldDouble, turn: ch.goldenTurn });
   if (race.mode === "heat") race.heat.score += 150 * gain * (1 + ch.count * .2);
   if (car.brakeCharge >= .12) { car.brakeCharge = 0; st.brakeLineHits++; bankEmber(race, car, 5);
    st.brakeLineScore += rd(100 * (1 + ch.count * .2));
    if (race.headlights) { st.beamBrakeHits++; if (race.mode === "heat") race.heat.score += 8; }
    if (race.mode !== "drift") { car.apexPulse = golden ? 1.8 : 1.2; car.meter = c100(car.meter + 6); }
    ev(race, "brake-line-hit", { chain: ch.count });
    if (race.mode === "heat") race.heat.score += 22 * (1 + ch.count * .15); } }
  else if (ch.count > 0) { ch.timer = mn(ch.timer, race.mode !== "drift" && car.brakeCharge >= .12 ? 7 : 4); ev(race, "chain-miss", { chain: ch.count }); } }
 car.prevSegIndex = seg.index;
 const authority = (.35 + .65 * ratio) * car.effGrip * (car.drifting ? 1.45 : 1) * (car.stats.steer || 1);
 car.x += input.steer * 2.05 * authority * dt;
 car.offroad = ab(car.x) > 1;
 if (car.offroad) { const sandCar = car.carId === "nomad" || car.carId === "cinder";
  let offLimit = BASE_MAX_SPEED * car.stats.top * (sandCar ? .55 : .34);
  if (seg.sand && !sandCar) offLimit *= .72;
  if (car.speed > offLimit) car.speed -= 5200 * dt;
  if (car.isPlayer) race.cornerClean = false; }
 car.scraping = false;
 if (ab(car.x) > 1.6) { car.x = sg(car.x) * 1.6; car.speed -= car.speed * 1.6 * dt;
  car.scraping = car.speed > 1500;
  if (car.isPlayer) { race.cornerClean = false; if (car.scraping && race.stepCount % 20 === 0) ev(race, "scrape"); } }
 car.speed = clamp(car.speed, 0, topSpeed * 1.02); car.progress += car.speed * dt;
 car.z = ((car.progress % race.trackLen) + race.trackLen) % race.trackLen;
 if (car.drifting) car.meter += 14 * car.stats.nitro * dt; if (car.slipstream) car.meter += 10 * dt;
 const wasNitro = car.nitroActive; car.nitroActive = input.nitro && car.meter > .5 && car.speed > 800;
 if (car.nitroActive) { car.meter -= 34 * dt; if (!wasNitro && car.isPlayer) { st.nitroUses++; ev(race, "nitro"); } }
 car.meter = c100(car.meter);
 if (car.isPlayer) { const drift = race.drift;
  if (car.drifting) { drift.chainT += dt; drift.idleT = 0; drift.chain = 1 + mn(4, fl(drift.chainT / 1.1));
   let gained = 140 * ratio * ab(input.steer) * car.stats.drift * drift.chain * dt * 10;
   if (seg.sand) { gained *= 1.4; st.sandDrift += gained; }
   drift.runScore += gained; drift.score += gained; st.maxChain = mx(st.maxChain, drift.chain); }
  else { drift.idleT += dt;
   if (drift.idleT > 2.2 && drift.chainT > 0) { if (drift.runScore >= 400) ev(race, "drift-bank", { points: rd(drift.runScore), chain: drift.chain });
    drift.chainT = 0; drift.chain = 1; drift.runScore = 0; } }
  st.driftScore = rd(drift.score); st.sandDrift = rd(st.sandDrift); st.heatScore = rd(race.heat.score); } }

function aiInput(race, car, dt) { const rival = car.rival, style = rival.style || "clean";
 const brakeDist = ((car.speed * car.speed) / (2 * BRAKE * .88) + 420) * (style === "latebrake" ? .88 : 1);
 const curveAhead = upcomingCurve(race.segments, car.progress, brakeDist);
 const physicsLimit = BASE_MAX_SPEED * car.stats.top * cornerSpeedFraction(curveAhead) * gripCornerFactor(car.effGrip);
 const machinery = pw(1 / car.stats.top, .6) * pw(1 / car.stats.grip, .35);
 let target = mn(physicsLimit * 1.005, physicsLimit * rival.corner * rival.pace * machinery);
 const gapUnits = race.player.progress - car.progress;
 if (gapUnits > 9000) target *= 1.05; else if (gapUnits < -9000) target *= .985;
 else if (gapUnits > 3000) target *= 1.03; else if (gapUnits < -3000) target *= .996;
 else if (gapUnits > 1200) target *= 1.032;
 if (car.mistakeT > 0) { car.mistakeT -= dt; target *= .82; } else if (race.rng() < .0005) car.mistakeT = .7;
 if (style === "latebrake" && ab(curveAhead) > 3.2 && car.speed > physicsLimit * 1.03 && race.rng() < .02) car.mistakeT = mx(car.mistakeT, .55);
 const input = { steer: 0, throttle: false, brake: false, drift: false, nitro: false, burn: false };
 if (car.speed < target - 60) input.throttle = true; else if (car.speed > target + 130) input.brake = true;
 else input.throttle = car.speed < target;
 let desiredX = racingLineX(curveAhead) + car.lineWander, blocker = null, blockerDz = Infinity;
 for (const other of race.cars) { if (other === car || other.eliminated) continue; const dz = other.progress - car.progress;
  if (dz > 0 && dz < 340 && ab(other.x - car.x) < .55 && dz < blockerDz) { blocker = other; blockerDz = dz; } }
 if (blocker) { desiredX = clamp(blocker.x + (blocker.x > 0 ? -1 : 1) * .62, -.85, .85); if (rival.aggression > .8 && blockerDz < 160) input.throttle = true; }
 if (car.blockCd > 0) car.blockCd -= dt;
 if (style === "blocker" && !blocker) { let follower = null, followerDz = Infinity;
  for (const other of race.cars) { if (other === car || other.eliminated) continue; const dz = car.progress - other.progress;
   if (dz > 60 && dz < 440 && other.speed > car.speed + 120 && ab(other.x - car.x) < .95 && dz < followerDz) { follower = other; followerDz = dz; } }
  if (follower) { desiredX = clamp(follower.x * .6, -.8, .8); if (car.blockCd <= 0) { race.stats.blockMoves++; car.blockCd = 1.4; } } }
 if (style === "hunter" && !blocker) { let prey = null, preyDz = Infinity;
  for (const other of race.cars) { if (other === car || other.eliminated) continue; const dz = other.progress - car.progress;
   if (dz > 320 && dz < 1000 && dz < preyDz) { prey = other; preyDz = dz; } }
  if (prey) desiredX = clamp(prey.x, -.85, .85); }
 if (car.slipstream && !car.wasSlip && style === "hunter") race.stats.hunterTows++;
 car.wasSlip = car.slipstream;
 input.steer = clamp((desiredX - car.x) * 2.3, -1, 1);
 input.drift = ab(curveAhead) > 3.4 && car.speed > BASE_MAX_SPEED * .5;
 car.meter += 2.2 * dt;
 input.nitro = ab(curveAhead) < 1 && car.meter > (style === "hunter" && car.slipstream ? 52 : 62) && car.speed > BASE_MAX_SPEED * .55;
 if (style === "latebrake" && input.brake && !car.wasBraking && ab(curveAhead) > 3) race.stats.lateBrakes++;
 car.wasBraking = input.brake; return input; }
function updateSlipstream(race) { for (const car of race.cars) { car.slipstream = false;
  if (car.towBlockT > 0) car.towBlockT -= DT;
  if (car.towArmT > 0) car.towArmT -= DT;
  if (car.towBoostT > 0) car.towBoostT -= DT;
  if (car.eliminated || car.finished) continue;
  if (car.towBlockT <= 0) for (const other of race.cars) { if (other === car || other.eliminated) continue;
   const dz = other.progress - car.progress;
   if (dz > 45 && dz < 285 && ab(other.x - car.x) < .42) { car.slipstream = true; break; } }
  if (car.slipstream) { car.towT += DT * (car.emberT > 0 ? 1.6 : 1); if (car.towT >= .22) car.towArmT = 2.4; }
  else car.towT = mx(0, car.towT - DT * .5);
  if (car.isPlayer && car.slipstream) { race.stats.slipstreamSeconds += DT; if (race.stepCount % 45 === 0) ev(race, "slipstream"); } } }

function updateCollisions(race) { const cars = race.cars, player = race.player;
 for (let i = 0; i < cars.length; i++) for (let j = i + 1; j < cars.length; j++) { const a = cars[i], b = cars[j]; if (a.eliminated || b.eliminated) continue;
  const dz = ab(a.progress - b.progress), dx = a.x - b.x;
  if (dz < 48 && ab(dx) < .34) { const push = (.34 - ab(dx)) * .5 + .01, dir = dx >= 0 ? 1 : -1;
   a.x += dir * push; b.x -= dir * push;
   const rear = a.progress < b.progress ? a : b, front = rear === a ? b : a;
   rear.speed = mn(rear.speed, front.speed * .99);
   if ((a.isPlayer || b.isPlayer) && race.stepCount - race.lastBumpStep > 45) { race.lastBumpStep = race.stepCount; race.stats.collisions++; race.cornerClean = false;
    player.speed *= .975; ev(race, "bump"); } } }
 for (const car of cars) { if (car.isPlayer || car.eliminated) continue;
  const dz = car.progress - player.progress;
  if (car.prevDz > 0 && dz <= 0) { const gap = ab(car.x - player.x);
   if (player.towArmT > 0) { race.stats.towPasses++; bankEmber(race, player, 10);
    player.meter = c100(player.meter + 14); player.towBoostT = 1;
    player.towCharge = mn(3, player.towCharge + 1); race.chain.timer = mx(race.chain.timer, 6);
    car.meter = mx(0, car.meter - 55); car.towBlockT = 3.5; car.towT = 0;
    ev(race, "tow-pass", { name: car.name, charge: player.towCharge }); }
   if (gap > .34 && gap < .62 && player.speed > BASE_MAX_SPEED * .45) { race.stats.nearMisses++; player.meter = c100(player.meter + 9);
    ev(race, "nearmiss", { name: car.name }); } }
  car.prevDz = dz; } }
function updateStandings(race) { const sorted = [...race.cars].sort((a, b) => { if (a.eliminated !== b.eliminated) return a.eliminated ? 1 : -1;
  if (a.finished && b.finished) return a.finishTime - b.finishTime;
  if (a.finished !== b.finished) return a.finished ? -1 : 1;
  return b.progress - a.progress; });
 sorted.forEach((car, i) => { car.position = i + 1; });
 race.standings = sorted.map((car) => ({ name: car.name, isPlayer: car.isPlayer, position: car.position, finished: car.finished, eliminated: car.eliminated, gapSeconds: car.isPlayer ? 0 : (race.player.progress - car.progress) / mx(race.player.speed, 3000) }));
 const player = race.player;
 race.bestPosition = mn(race.bestPosition, player.position);
 race.stats.placesGained = mx(0, race.startPosition - race.bestPosition);
 let pack = 0;
 for (const car of race.cars) if (!car.isPlayer && !car.eliminated && ab(car.progress - player.progress) <= 2600) pack++;
 race.stats.packPeak = mx(race.stats.packPeak, pack); }
function projectedFinish(race, car) { return car.finished ? car.finishTime : race.time + mx(0, race.raceDist - car.progress) / mx(car.speed, 2600); }

function finishRace(race) { race.phase = "finished";
 const player = race.player;
 let position = player.position, marginSeconds = null, photoFinish = false;
 if (race.mode === "knockout") position = player.eliminated ? race.cars.filter((car) => !car.eliminated).length + 1 : 1;
 else if (race.mode === "drift") { const s = race.stats.driftScore; position = s >= 20000 ? 1 : s >= 12000 ? 2 : s >= 7000 ? 3 : 5; }
 else if (race.mode === "heat") { const s = race.stats.heatScore; position = s >= 9000 ? 1 : s >= 6500 ? 2 : s >= 4500 ? 3 : 5; }
 else if (race.mode === "tt") position = 1;
 else { const byProjection = [...race.cars].sort((a, b) => projectedFinish(race, a) - projectedFinish(race, b));
  position = byProjection.indexOf(player) + 1;
  const neighbour = position === 1 ? byProjection[1] : byProjection[position - 2];
  if (neighbour) { marginSeconds = ab(projectedFinish(race, neighbour) - projectedFinish(race, player)); photoFinish = marginSeconds < .5; } }
 race.result = { mode: race.mode, trackId: race.track.id, reversed: race.reversed, layoutId: race.layoutId, layoutName: race.layoutName, weather: race.weather.id, finished: !player.eliminated, position,
  time: race.time, bestLap: race.bestLap, lapTimes: [...race.lapTimes],
  medal: race.mode === "tt" && race.bestLap !== null ? medalForLap(race.track, race.bestLap) : "", marginSeconds, photoFinish,
  launchQuality: race.launch.quality, launchReaction: race.launch.reaction,
  beatHouseGhost: race.beatHouseGhost, beatOwnGhost: race.beatOwnGhost,
  points: POINTS_TABLE[position - 1] || 0, stats: { ...race.stats }, bestSectors: [...race.sectors.best],
  idealLap: race.sectors.best.every((t) => t !== null) ? race.sectors.best.reduce((a, b) => a + b, 0) : null,
  standings: race.cars.map((car) => ({ name: car.name, isPlayer: car.isPlayer, time: projectedFinish(race, car), eliminated: car.eliminated })).sort((a, b) => a.time - b.time) };
 ev(race, "finish", { position, photoFinish }); }
function ghostTimeAtDist(samples, dist) { if (!samples || samples.length < 2) return null;
 let lo = 0, hi = samples.length - 1;
 if (dist <= samples[0].d) return samples[0].t;
 if (dist >= samples[hi].d) return samples[hi].t;
 while (lo < hi) { const mid = (lo + hi) >> 1; if (samples[mid].d < dist) lo = mid + 1; else hi = mid; }
 const after = samples[lo], before = samples[mx(0, lo - 1)], span = mx(1, after.d - before.d);
 return before.t + (after.t - before.t) * clamp((dist - before.d) / span, 0, 1); }
function ghostSectorTime(race, k) { const ghost = race.ghost;
 if (!ghost.active || ghost.samples.length < 2) return null;
 const third = race.trackLen / 3, startT = ghostTimeAtDist(ghost.samples, k * third);
 const endT = k === 2 && ghost.lapTime ? ghost.lapTime : ghostTimeAtDist(ghost.samples, (k + 1) * third);
 if (startT === null || endT === null || endT <= startT) return null;
 return endT - startT; }
function closeSector(race, k) { const sectors = race.sectors, time = race.time - sectors.start;
 if (time <= 0) return;
 const ghostTime = ghostSectorTime(race, k), ref = ghostTime !== null ? ghostTime : sectors.best[k];
 const delta = ref === null || ref === undefined ? null : time - ref, hadBest = sectors.best[k] !== null;
 const purple = !hadBest || time < sectors.best[k];
 if (purple) { sectors.best[k] = time; if (hadBest) race.stats.sectorPurples++; }
 if (delta !== null && delta < 0) race.stats.sectorWins++;
 sectors.last = { sector: k + 1, time, delta, purple, at: race.time }; sectors.lap.push(time);
 ev(race, "sector", { sector: k + 1, time, delta, purple });
 sectors.start = race.time; sectors.idx = k + 1; }

function updatePlayerLap(race) { const player = race.player, ghost = race.ghost;
 const lapIndex = fl(player.progress / race.trackLen);
 const lapDist = player.progress - mx(0, lapIndex) * race.trackLen, lapElapsed = race.time - race.lapStartTime;
 race.sampleClock += DT;
 if (race.sampleClock >= .1 && lapIndex >= 0) { race.sampleClock = 0; race.lapSamples.push({ t: lapElapsed, d: lapDist, x: player.x }); }
 ghost.active = ghost.samples.length > 1 && lapIndex >= 0 && (ghost.source === "house" || lapIndex >= 1);
 if (ghost.active) { const samples = ghost.samples; let effT = lapElapsed, extra = 0;
  if (ghost.lapTime && ghost.lapTime > 0) while (effT > ghost.lapTime) { effT -= ghost.lapTime; extra += race.trackLen; }
  let lo = 0, hi = samples.length - 1;
  while (lo < hi) { const mid = (lo + hi) >> 1; if (samples[mid].t < effT) lo = mid + 1; else hi = mid; }
  const after = samples[lo], before = samples[mx(0, lo - 1)], t = clamp((effT - before.t) / mx(.0001, after.t - before.t), 0, 1);
  ghost.dist = extra + before.d + (after.d - before.d) * t; ghost.x = before.x + (after.x - before.x) * t;
  ghost.dz = ghost.dist - lapDist; ghost.delta = ghost.dz / mx(player.speed, 2500);
  ghost.chainDelta = ghost.delta - race.chain.count * .07 - (player.burnT > 0 ? .15 : 0); }
 if (lapIndex > player.lapIndex) { if (player.lapIndex >= 0) { closeSector(race, 2);
   race.sectors.lastLap = [...race.sectors.lap]; race.sectors.idx = 0; race.sectors.lap = []; race.sectors.start = race.time;
   const lapTime = race.time - race.lapStartTime, previousGhostLap = ghost.lapTime;
   race.lapTimes.push(lapTime);
   if (race.bestLap === null || lapTime < race.bestLap) race.bestLap = lapTime;
   if (race.houseGhostLap !== null && lapTime < race.houseGhostLap) race.beatHouseGhost = true;
   if (previousGhostLap !== null && ghost.source === "own" && lapTime < previousGhostLap) race.beatOwnGhost = true;
   if (previousGhostLap === null || lapTime < previousGhostLap) { ghost.samples = race.lapSamples; ghost.lapTime = lapTime; ghost.source = "own"; }
   ev(race, "lap", { lap: lapIndex + 1, lapTime, best: race.bestLap });
   if (lapIndex + 1 === race.laps) ev(race, "final-lap"); }
  player.lapIndex = lapIndex; race.lapStartTime = race.time; race.lapSamples = [];
  if (race.apexSegs.length && lapIndex < race.laps) { const prevGold = race.chain.goldSegsByLap[race.chain.goldSegsByLap.length - 1];
   race.chain.goldenLap = lapIndex;
   race.chain.goldenSeg = race.apexSegs[(lapIndex * 2 + 1 + race.goldenOff) % race.apexSegs.length];
   race.chain.goldenTurn = race.apexSegs.indexOf(race.chain.goldenSeg) + 1;
   if (lapIndex === 0) race.chain.goldSegsByLap = [race.chain.goldenSeg];
   else { race.chain.goldSegsByLap.push(race.chain.goldenSeg); if (race.chain.goldenSeg !== prevGold) race.stats.goldMoves++; }
   ev(race, "gold-corner", { turn: race.chain.goldenTurn, lap: lapIndex + 1, seg: race.chain.goldenSeg }); } }
 if (lapIndex >= 0 && race.sectors.idx < 2) { const third = race.trackLen / 3;
  while (race.sectors.idx < 2 && lapDist >= (race.sectors.idx + 1) * third) closeSector(race, race.sectors.idx); }
 const seg = segmentAt(race.segments, player.progress), inCorner = ab(seg.curve) > 2.2;
 if (inCorner && !race.inCorner) race.cornerClean = true;
 if (!inCorner && race.inCorner && race.cornerClean) { race.stats.cleanCorners++; bankEmber(race, player, 7);
  player.meter = c100(player.meter + 3);
  if (race.mode === "heat") race.heat.score += 8 * (1 + race.chain.count * .2); }
 race.inCorner = inCorner;
 const bp = brakePointAhead(race.segments, seg.index), cue = race.brakeCue;
 cue.distM = bp < 0 ? -1 : rd(bp * SEGMENT_LENGTH / 10);
 cue.inZone = seg.brakeLine > 0; cue.onLine = seg.brakeLine > 0 && player.braking;
 cue.urgent = seg.brakeLine >= .32 && !player.braking && player.speed > 5200; }

export function stepRace(race, playerInput) { race.events = [];
 if (race.phase === "finished") return race;
 race.stepCount++;
 const launch = race.launch;
 if (race.phase === "countdown") { race.countdownT += DT;
  const lit = mn(5, fl(race.countdownT / LIGHT_STEP) + (race.countdownT > 0 ? 1 : 0));
  if (lit > launch.lights && lit <= 5) { launch.lights = lit; ev(race, "light", { n: lit }); }
  if (playerInput.throttle && race.countdownT < launch.goAt - .05) launch.jumpStart = true;
  if (race.countdownT >= launch.goAt) { race.phase = "racing"; race.lapStartTime = 0;
   launch.reaction = playerInput.throttle ? 0 : null;
   if (launch.jumpStart) { launch.quality = "JUMP START"; launch.penaltyT = .9; }
   ev(race, "go");
   if (race.apexSegs.length) ev(race, "gold-corner", { turn: race.chain.goldenTurn, lap: 1, seg: race.chain.goldenSeg }); }
  return race; }
 race.time += DT;
 if (launch.reaction === null && playerInput.throttle) { launch.reaction = race.time;
  if (!launch.jumpStart) { if (launch.reaction <= .22) { launch.quality = "PERFECT"; launch.boostT = 1.25;
    race.player.meter = c100(race.player.meter + 10);
    ev(race, "perfect-launch"); }
   else if (launch.reaction <= .5) { launch.quality = "GOOD"; launch.boostT = .5; }
   else launch.quality = "SLOW"; } }
 if (launch.boostT > 0) launch.boostT -= DT;
 if (launch.penaltyT > 0) launch.penaltyT -= DT;
 updateSlipstream(race);
 const prevPosition = race.player.position;
 for (const car of race.cars) { if (car.eliminated || car.finished) continue;
  driveCar(race, car, car.isPlayer ? playerInput : aiInput(race, car, DT), DT);
  if (car.progress >= race.raceDist && !car.finished) { car.finished = true; car.finishTime = race.time;
   if (!car.isPlayer) ev(race, "rival-finish", { name: car.name }); } }
 updateCollisions(race); updateStandings(race);
 if (race.player.position < prevPosition) race.stats.overtakes += prevPosition - race.player.position;
 race.stats.topSpeedKmh = mx(race.stats.topSpeedKmh, speedToKmh(race.player.speed)); updatePlayerLap(race);
 if (race.mode === "knockout") { race.knockout.timer -= DT;
  if (race.knockout.timer <= 0) { race.knockout.timer = KNOCKOUT_INTERVAL; const alive = race.cars.filter((car) => !car.eliminated);
   if (alive.length > 1) { const last = alive.reduce((worst, car) => (car.progress < worst.progress ? car : worst), alive[0]);
    last.eliminated = true; race.knockout.eliminatedNames.push(last.name);
    ev(race, "eliminate", { name: last.name, remaining: alive.length - 1 });
    if (last.isPlayer) finishRace(race); } }
  if (race.cars.filter((car) => !car.eliminated).length <= 1 && race.phase !== "finished") finishRace(race); }
 if (race.player.finished && race.phase !== "finished") finishRace(race);
 return race; }

export function goldCornerInfo(race) { return { seg: race.chain.goldenSeg, turn: race.chain.goldenTurn, lap: race.chain.goldenLap + 1, turns: race.apexSegs.length, moves: race.stats.goldMoves, doubles: race.stats.goldDouble, byLap: [...race.chain.goldSegsByLap] }; }

export function sectorInfo(race) { const s = race.sectors;
 return { current: mn(3, s.idx + 1), best: [...s.best], last: s.last ? { ...s.last } : null, lap: [...s.lap], lastLap: [...s.lastLap], wins: race.stats.sectorWins, purples: race.stats.sectorPurples, idealLap: s.best.every((t) => t !== null) ? s.best.reduce((a, b) => a + b, 0) : null }; }
export function raceHash(race) { const s = race.stats, parts = [race.time.toFixed(3), s.driftScore, s.collisions, s.overtakes, s.apexHits, s.chainPeak, s.chainBurns, s.goldenHits];
 for (const car of race.cars) parts.push(car.name, car.progress.toFixed(1), car.x.toFixed(3), car.speed.toFixed(1));
 return fnvHash(parts.join("|")); }
