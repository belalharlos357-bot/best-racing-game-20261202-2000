// Seeded randomness and small math helpers shared by the simulation.
// The race simulation never touches Math.random or the clock: every draw
// comes from a seeded generator so a race replays bit for bit.

export function makeRng(seed) {
  let state = (seed >>> 0) || 1;
  return function next() {
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    state >>>= 0;
    return state / 4294967296;
  };
}

export function rngRange(rng, lo, hi) {
  return lo + rng() * (hi - lo);
}

export function rngPick(rng, list) {
  return list[Math.floor(rng() * list.length) % list.length];
}

export function clamp(value, lo, hi) {
  return value < lo ? lo : value > hi ? hi : value;
}

export function lerp(a, b, t) {
  return a + (b - a) * t;
}

export function easeInOut(t) {
  return t * t * (3 - 2 * t);
}

export function formatTime(seconds) {
  if (!Number.isFinite(seconds) || seconds < 0) return "--:--.---";
  const total = Math.floor(seconds * 1000);
  const mins = Math.floor(total / 60000);
  const secs = Math.floor((total % 60000) / 1000);
  const millis = total % 1000;
  const ss = secs < 10 ? "0" + secs : "" + secs;
  const mmm = millis < 100 ? (millis < 10 ? "00" + millis : "0" + millis) : "" + millis;
  return mins + ":" + ss + "." + mmm;
}

export function formatDelta(seconds) {
  if (!Number.isFinite(seconds)) return "--.--";
  const sign = seconds <= 0 ? "-" : "+";
  const abs = Math.abs(seconds);
  return sign + abs.toFixed(2);
}

export function hashState(text) {
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash.toString(16).padStart(8, "0");
}
