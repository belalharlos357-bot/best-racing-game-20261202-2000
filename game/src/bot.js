import { clamp } from "./random.js"; import { cornerSpeedFraction, segmentAt } from "./tracks.js";
import { gripCornerFactor } from "./weather.js";
import { BASE_MAX_SPEED, upcomingCurve, racingLineX, createRace, stepRace, tyreState } from "./race.js";
const NEUTRAL = { steer: 0, throttle: false, brake: false, drift: false, nitro: false, burn: false, ember: false };
export function botInput(race, options = {}) {
 const pace = options.pace || 1.0; const useNitro = options.nitro !== false; const car = race.player;
 if (car.finished || car.eliminated) return { ...NEUTRAL }; if (race.phase === "countdown") return { ...NEUTRAL };
 if (race.phase !== "racing") return { ...NEUTRAL }; if (race.time < 0.12) return { ...NEUTRAL };
 const brakeDist = (car.speed * car.speed) / (2 * 9200 * 0.92) + 650; const curveAhead = upcomingCurve(race.segments, car.progress, brakeDist);
 const curveNear = upcomingCurve(race.segments, car.progress, 700); const curveSoon = upcomingCurve(race.segments, car.progress, 2600);
 let limit = BASE_MAX_SPEED * car.stats.top * cornerSpeedFraction(curveAhead) *
  gripCornerFactor(car.effGrip) * 1.02 * pace; let ahead = null; let aheadDz = Infinity; for (const other of race.cars) {
  if (other.isPlayer || other.eliminated) continue; const dz = other.progress - car.progress; if (dz > 0 && dz < aheadDz) {
   ahead = other; aheadDz = dz; }
 }
 let desiredX = racingLineX(curveNear); let passing = false; if (ahead && aheadDz < 130 && Math.abs(ahead.x - car.x) < 0.55) {
  desiredX = car.x; passing = true; } else if (ahead && aheadDz < 700 && Math.abs(ahead.x - car.x) < 0.95) {
  const closing = car.speed - ahead.speed; if (aheadDz > 190 && car.towArmT <= 0 && (closing < 900 || car.towT > 0.08) && Math.abs(curveAhead) < 2.2) {
   desiredX = ahead.x; } else { const rel = car.x - ahead.x; const side = Math.abs(rel) > 0.12 ? Math.sign(rel) : (ahead.x > 0 ? -1 : 1);
   desiredX = clamp(ahead.x + side * 0.64, -0.88, 0.88); passing = true; }
  if (!passing && aheadDz < 300) limit = Math.min(limit, ahead.speed * 1.03 + 200); }
 if (race.apexSegs && race.apexSegs.length && aheadDz >= 160) { const lapDist = ((car.progress % race.trackLen) + race.trackLen) % race.trackLen;
  let bestDz = Infinity; let bestSeg = -1; for (const idx of race.apexSegs) {
   const dz = (idx * 200 - lapDist + race.trackLen) % race.trackLen; if (dz < bestDz) { bestDz = dz; bestSeg = idx; }
  }
  if (bestSeg >= 0 && bestDz < 2200) desiredX = racingLineX(race.segments[bestSeg].curve); }
 const segNow = segmentAt(race.segments, car.progress);
 if (!passing && race.mode !== "drift" && race.mode !== "tt" && segNow.brakeLine > 0.25 && segNow.brakeDist > 12 && aheadDz > 1000) desiredX = segNow.brakeX;
 const input = { steer: 0, throttle: false, brake: false, drift: false, nitro: false, burn: false, ember: false };
 if (segNow.sand) limit *= 0.96; const zoneSlack = race.mode === "tt" ? 150 : race.mode === "heat" ? 90 : 130;
 const brakeSlack = (race.mode !== "drift" && segNow.brakeLine >= 0.5 ? zoneSlack : 150) - (segNow.sand ? 60 : 0);
 if (car.speed > limit + brakeSlack) input.brake = true;
 else input.throttle = true; if (race.mode === "drift") { input.steer = clamp((desiredX * 1.7 - car.x) * 3.2, -1, 1); } else {
  input.steer = clamp((desiredX - car.x) * 3.0, -1, 1); }
 const state = tyreState(car.tyre, car.stats); let driftThreshold = race.mode === "drift" ? 1.2 : 3.4;
 if (state === "COLD" && race.mode !== "drift") driftThreshold = 2.0; if (state === "HOT") driftThreshold = 4.2;
 input.drift = Math.abs(curveNear) > driftThreshold && car.speed > BASE_MAX_SPEED * 0.42 && Math.abs(input.steer) > 0.25;
 if (input.drift) input.brake = false; const onStraight = Math.abs(curveSoon) < 1.5;
 const cornerExit = Math.abs(curveSoon) < 2.2 && car.speed < limit * 0.92;
 input.nitro = useNitro && (onStraight || cornerExit) && car.meter > 22 && car.speed > BASE_MAX_SPEED * 0.5 && !input.drift;
 const finalLap = Math.floor(car.progress / race.trackLen) >= race.laps - 1;
 input.burn = race.chain.count >= (options.burnAt ?? (race.mode === "drift" ? (finalLap ? 3 : 5) : 5)) && (onStraight || cornerExit) && car.speed > BASE_MAX_SPEED * 0.5 && !input.drift;
 input.ember = options.ember !== false && race.cars.length > 1 && car.ember >= (options.emberAt ?? 34) && car.emberT <= 0 && car.emberLock <= 0 && car.emberHeat + car.ember * 0.63 < 92 && (onStraight || cornerExit) && car.speed > BASE_MAX_SPEED * 0.5 && !input.drift && (car.slipstream || car.towArmT > 0 || aheadDz < 1100 || aheadDz > 3200 || finalLap || car.ember >= 85);
 return input; }
export function generateHouseGhost(trackId, weatherId, carId, upgrades, seed, reversed = false) {
 const race = createRace({ trackId, weatherId, mode: "tt", carId, upgrades, seed: (seed || 42) + 555, reversed }); let guard = 0;
 while (race.lapTimes.length < 2 && guard < 60 * 300) { stepRace(race, botInput(race, { pace: 0.955, nitro: false })); guard++; }
 return { samples: race.ghost.samples, lapTime: race.ghost.lapTime }; }
