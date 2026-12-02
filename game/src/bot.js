// The bot pilot: a competent driver built from the same corner-limit
// maths the AI rivals use, but with earlier braking, cleaner lines and
// deliberate slipstreaming. It records the Time Trial house ghost at race
// start and drives the headless verification races.

import { clamp } from "./random.js";
import { cornerSpeedFraction } from "./tracks.js";
import { gripCornerFactor } from "./weather.js";
import { BASE_MAX_SPEED, upcomingCurve, racingLineX, createRace, stepRace } from "./race.js";

const NEUTRAL = { steer: 0, throttle: false, brake: false, drift: false, nitro: false };

export function botInput(race, options = {}) {
  const pace = options.pace || 1.0;
  const useNitro = options.nitro !== false;
  const car = race.player;
  if (race.phase !== "racing" || car.finished || car.eliminated) return { ...NEUTRAL };

  const brakeDist = (car.speed * car.speed) / (2 * 9200 * 0.92) + 650;
  const curveAhead = upcomingCurve(race.segments, car.progress, brakeDist);
  const curveNear = upcomingCurve(race.segments, car.progress, 700);
  const curveSoon = upcomingCurve(race.segments, car.progress, 2600);
  let limit = BASE_MAX_SPEED * car.stats.top * cornerSpeedFraction(curveAhead) *
    gripCornerFactor(car.effGrip) * 1.02 * pace;

  // Traffic first: find the car ahead and decide tow, pass or follow.
  let ahead = null;
  let aheadDz = Infinity;
  for (const other of race.cars) {
    if (other.isPlayer || other.eliminated) continue;
    const dz = other.progress - car.progress;
    if (dz > 0 && dz < aheadDz) {
      ahead = other;
      aheadDz = dz;
    }
  }
  let desiredX = racingLineX(curveNear);
  let passing = false;
  if (ahead && aheadDz < 130 && Math.abs(ahead.x - car.x) < 0.55) {
    desiredX = car.x; // alongside: hold the lane, never steer into the rival
    passing = true;
  } else if (ahead && aheadDz < 700 && Math.abs(ahead.x - car.x) < 0.95) {
    const closing = car.speed - ahead.speed;
    if (aheadDz > 190 && car.meter < 72 && closing < 500 && Math.abs(curveAhead) < 2.2) {
      desiredX = ahead.x; // sit in the tow and charge the nitro
    } else {
      // Pass on the side the car already occupies: crossing the rival's
      // line mid-pass is where the paint gets traded.
      const rel = car.x - ahead.x;
      const side = Math.abs(rel) > 0.12 ? Math.sign(rel) : (ahead.x > 0 ? -1 : 1);
      desiredX = clamp(ahead.x + side * 0.64, -0.88, 0.88);
      passing = true;
    }
    if (!passing && aheadDz < 300) limit = Math.min(limit, ahead.speed * 1.03 + 200);
  }

  const input = { steer: 0, throttle: false, brake: false, drift: false, nitro: false };
  if (car.speed > limit + 150) input.brake = true;
  else input.throttle = true;

  if (race.mode === "drift") {
    // Drift Attack: exaggerate the line so the car holds its angle.
    input.steer = clamp((desiredX * 1.7 - car.x) * 3.2, -1, 1);
  } else {
    input.steer = clamp((desiredX - car.x) * 3.0, -1, 1);
  }

  // Drift the tight ones (everywhere, in Drift Attack); nitro the straights.
  const driftThreshold = race.mode === "drift" ? 1.2 : 3.4;
  input.drift = Math.abs(curveNear) > driftThreshold && car.speed > BASE_MAX_SPEED * 0.42 && Math.abs(input.steer) > 0.25;
  if (input.drift) input.brake = false;
  const onStraight = Math.abs(curveSoon) < 1.5;
  const cornerExit = Math.abs(curveSoon) < 2.2 && car.speed < limit * 0.92;
  input.nitro = useNitro && (onStraight || cornerExit) && car.meter > 22 && car.speed > BASE_MAX_SPEED * 0.5 && !input.drift;
  return input;
}

// Records the house ghost: the bot pilot laps solo at a slightly softened
// pace, and its second, rolling lap becomes the translucent rival in
// Time Trial (a standing-start lap would dawdle off every line).
export function generateHouseGhost(trackId, weatherId, carId, upgrades, seed) {
  const race = createRace({ trackId, weatherId, mode: "tt", carId, upgrades, seed: (seed || 42) + 555 });
  let guard = 0;
  while (race.lapTimes.length < 2 && guard < 60 * 300) {
    stepRace(race, botInput(race, { pace: 0.955, nitro: false }));
    guard++;
  }
  return { samples: race.ghost.samples, lapTime: race.ghost.lapTime };
}
