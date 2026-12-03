const fl = Math.floor, ab = Math.abs;
export function makeRng(seed) { let s = (seed >>> 0) || 2654435769; return function next() {
  s ^= s << 13; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }
export function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
export function lerp(a, b, t) { return a + (b - a) * t; }
export function pick(rng, list) { return list[fl(rng() * list.length) % list.length]; }
export function formatTime(sec) { if (!Number.isFinite(sec) || sec < 0) return "-:--.---"; const ms = fl(sec * 1000);
 const m = fl(ms / 60000), s = fl((ms % 60000) / 1000), r = ms % 1000;
 return m + ":" + (s < 10 ? "0" : "") + s + "." + (r < 100 ? (r < 10 ? "00" : "0") : "") + r; }
export function formatDelta(sec) { if (!Number.isFinite(sec)) return "--.--"; return (sec <= 0 ? "-" : "+") + ab(sec).toFixed(2); }
export function fnvHash(text) { let h = 2166136261; for (let i = 0; i < text.length; i++) {
  h ^= text.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
 return h.toString(16).padStart(8, "0"); }
