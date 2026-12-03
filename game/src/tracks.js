import { makeRng, clamp } from "./random.js"; export const SEGMENT_LENGTH = 200; export const RUMBLE_LENGTH = 3;
// Track rows: id, name, place, theme, weather, laps, difficulty, gold, silver, bronze, blurb, sections, surface.
export const TRACKS = [
 ["azure-coast", "Azure Coast GP", "Littoral Bay", "coast", "day", 3, 2, 23.1, 24.9, 27.1, "Flowing esses.", [[0,0,66],[2,1,84],[0,0,52],[-3,0,80],[0,-1,56],[4,1,76],[0,0,64],[-2,1,70],[0,0,52],[3,-1,80],[0,0,56],[-4,0,66],[1,0,64],[0,0,76]]],
 ["neon-district", "Neon District", "Kaito City Nights", "neon", "night", 3, 4, 25.1, 26.9, 29.1, "Neon ninety-degree corners.", [[0,0,56],[5,0,52],[0,0,38],[-5,0,52],[0,0,42],[3,0,66],[-3,0,66],[0,0,38],[5,0,48],[0,0,38],[-4,0,56],[4,0,56],[0,0,46],[-2,0,56],[2,0,56],[0,0,60]]],
 ["alpine-pass", "Alpine Pass", "Col Verano", "alpine", "snow", 3, 5, 26.6, 28.4, 30.6, "Hairpins on ice.", [[0,2,56],[3,2,66],[0,1,42],[-5,1,56],[0,0,38],[5,-1,56],[0,-2,46],[-3,-2,70],[0,-1,42],[4,1,60],[-4,2,60],[0,1,46],[2,0,66],[0,0,66]]],
 ["desert-mirage", "Desert Mirage", "Sable Flats", "desert", "dusk", 3, 3, 20.2, 22.0, 24.2, "Sand sectors at dusk.", [[0,0,104],[1,1,66],[0,0,84],[-2,2,66],[0,3,56],[3,-2,66],[0,0,104],[-1,0,66],[0,1,56],[2,-1,66],[0,0,84],[-3,0,60],[0,0,88]], "sand"],
 ["rainforest-loop", "Rainforest Loop", "Verdant Basin", "jungle", "rain", 3, 4, 23.9, 25.7, 27.9, "Wet linked corners.", [[0,0,52],[3,1,66],[-2,0,56],[4,0,56],[0,-1,42],[-4,0,60],[2,1,66],[0,0,42],[-3,-1,66],[5,0,52],[0,0,46],[-2,1,60],[3,0,60],[0,0,56]]],
 ["harbor-fog", "Twilight Harbor", "Port Sable Docks", "harbor", "fog", 3, 4, 23.0, 24.8, 27.0, "Headlight beams in the murk.", [[0,0,60],[4,0,56],[0,0,46],[-3,1,70],[0,0,52],[2,0,66],[-5,0,52],[0,-1,46],[3,0,70],[0,0,52],[-2,0,66],[4,1,56],[0,0,56],[-1,0,60]]],
 ["canyon-sprint", "Canyon Sprint", "Redwall Gorge", "canyon", "day", 3, 3, 22.9, 24.7, 26.9, "Red-rock chicanes.", [[0,1,56],[2,2,66],[-4,1,52],[4,0,52],[0,-1,42],[-3,-2,66],[0,-3,52],[3,-1,66],[0,0,46],[-2,1,66],[5,1,52],[0,0,52],[-4,0,56],[1,0,56],[0,0,60]]],
 ["aurora-finale", "Aurora Finale", "Northlight Icefield", "aurora", "night", 3, 5, 26.3, 28.1, 30.3, "The fastest lap.", [[0,0,70],[3,1,70],[0,0,52],[-4,1,66],[0,0,46],[5,0,60],[-2,-1,66],[0,0,52],[4,2,66],[-5,0,56],[0,-1,46],[2,0,70],[0,0,56],[-3,1,60],[0,0,66]]],
 ["sakura-sprint", "Sakura Sprint", "Hanami Riverside", "sakura", "dusk", 3, 3, 21.8, 23.6, 25.8, "Riverside sweepers.", [[0,0,58],[3,1,72],[0,0,44],[-2,0,62],[4,0,58],[0,-1,48],[-4,1,62],[2,0,58],[0,0,44],[5,0,52],[-3,0,60],[0,1,52],[2,-1,58],[0,0,62]]],
 ["volcano-ridge", "Volcano Ridge", "Mount Cinder", "volcano", "day", 3, 5, 23.4, 25.2, 27.4, "Ash switchbacks.", [[0,2,54],[4,2,58],[0,1,40],[-5,1,54],[0,0,38],[5,0,54],[-2,-2,60],[0,-1,44],[3,1,58],[-4,2,56],[0,1,42],[5,-1,52],[-3,0,58],[0,0,58]]],
 ["old-town-gp", "Old Town GP", "Vieux Port", "oldtown", "day", 3, 4, 20.1, 21.9, 24.1, "Cobbles and café corners.", [[0,0,48],[4,0,48],[0,0,36],[-4,0,48],[2,0,52],[-2,0,52],[5,0,44],[0,0,36],[-5,0,46],[3,0,52],[0,0,40],[-3,0,50],[4,0,46],[0,0,54]]],
 ["tidewater-loop", "Tidewater Loop", "Estuary Flats", "tide", "rain", 3, 3, 21.9, 23.7, 25.9, "Salt spray, standing water.", [[0,0,62],[2,0,74],[0,0,50],[-3,1,68],[0,0,48],[4,0,64],[-2,0,66],[0,-1,50],[3,1,64],[0,0,50],[-4,0,60],[2,0,62],[0,0,68]]],
].map(([id, name, place, theme, weather, laps, difficulty, gold, silver, bronze, blurb, sections, surface]) => ({ id, name, place, theme, weather, laps, difficulty, gold, silver, bronze, blurb, sections, surface })); export function trackById(id) { for (const t of TRACKS) if (t.id === id) return t; return TRACKS[0]; }
export const LAYOUT_COUNT = TRACKS.length * 2;
export function layoutIdOf(track, reversed) { return track.id + (reversed ? "-rev" : ""); }
export function layoutNameOf(track, reversed) { return track.name + (reversed ? " Reverse" : ""); }
export function reversedSections(track) { return track.sections.slice().reverse().map(([c, h, n]) => [-c, -h, n]); }
const THEME_OBJECTS = { coast: ["palm","palm","sign","grandstand","lighthouse","rock","ferris"], neon: ["tower","neon-sign","tower","neon-sign","billboard","lamp","holo"], alpine: ["pine","pine","chalet","rock","sign","pine","lift"], desert: ["cactus","mesa","cactus","rock","sign","dune","spire"], jungle: ["broadleaf","broadleaf","vine-post","waterfall","sign","broadleaf","canopy"], harbor: ["crane","container","crane","lamp","container","lighthouse","ship"], canyon: ["rock","arch","rock","cactus","sign","mesa","spire"], aurora: ["pine","ice-spike","pine","sign","ice-spike","lamp","lift"], sakura: ["broadleaf","sign","broadleaf","lamp","grandstand","broadleaf","torii"], volcano: ["rock","mesa","rock","sign","cactus","arch","spire"], oldtown: ["tower","lamp","billboard","sign","lamp","tower","ferris"], tide: ["lighthouse","palm","sign","rock","lamp","grandstand","ferris"] };
export const LANDMARK_KINDS = ["ferris", "spire", "lift", "torii", "ship", "holo", "canopy", "grandstand", "lighthouse", "mesa", "arch", "waterfall", "crane"]; export const THEME_GROUND = { coast: ["#57a85a", "#4f9c52"], neon: ["#232838", "#1e2434"],
 alpine: ["#dfe9f4", "#d2dfef"], desert: ["#e0b878", "#d4ab63"], jungle: ["#3d7d3a", "#356f33"], harbor: ["#6d7a7c", "#626e70"],
 canyon: ["#c98a5a", "#bd7f4f"], aurora: ["#cfe0f2", "#c0d4ea"], sakura: ["#7fae62", "#739f57"], volcano: ["#5a4a44", "#4f403b"],
 oldtown: ["#8a7f72", "#7d7266"], tide: ["#6f9a8a", "#628a7b"], }; export function buildSegments(track, reversed = false) {
 const segs = []; let y = 0; let prevCurve = 0; let prevHill = 0; for (const [curve, hill, count] of reversed ? reversedSections(track) : track.sections) {
  for (let i = 0; i < count; i++) { const blend = count <= 16 ? 1 : clamp(Math.min(i, count - 1 - i) / 8, 0, 1);
   const c = prevCurve + (curve - prevCurve) * blend; const h = prevHill + (hill - prevHill) * blend; y += h * 14;
   segs.push({ index: segs.length, curve: c, y, objects: [], board: 0, apex: false, brakeLine: 0, brakeDist: -1, brakeDir: 0, brakeX: 0, sand: 0 });
  }
  prevCurve = curve; prevHill = hill; }
 const tail = Math.min(40, segs.length); for (let i = 0; i < tail; i++) {
  const seg = segs[segs.length - tail + i]; seg.y *= 1 - i / tail; seg.curve *= 1 - i / tail; }
 const rng = makeRng(9000 + TRACKS.indexOf(track) * 7717 + (reversed ? 31337 : 0)); const kinds = THEME_OBJECTS[track.theme] || THEME_OBJECTS.coast; let nextObject = 6;
 for (let i = 0; i < segs.length; i++) { const seg = segs[i]; if (i >= nextObject) { const side = rng() < 0.5 ? -1 : 1;
   seg.objects.push({ side, offset: 1.5 + rng() * 2.6, kind: kinds[Math.floor(rng() * kinds.length) % kinds.length], seed: Math.floor(rng() * 100000) });
   if (rng() < 0.4) {
    seg.objects.push({ side: -side, offset: 1.6 + rng() * 2.2, kind: kinds[Math.floor(rng() * kinds.length) % kinds.length], seed: Math.floor(rng() * 100000) });
   }
   nextObject = i + 3 + Math.floor(rng() * 6); }
  if (Math.abs(seg.curve) >= 3.0 && (i === 0 || Math.abs(segs[i - 1].curve) < 3.0)) { if (Math.abs(seg.curve) >= 3.4) {
    for (const [back, label] of [[18, 3], [12, 2], [6, 1]]) { segs[(i - back + segs.length) % segs.length].board = label; }
   }
   const severity = clamp(0.45 + (Math.abs(seg.curve) - 3.4) * 0.3, 0.35, 1);
   const zoneLen = 18 + Math.round(severity * 10); const dir = Math.sign(seg.curve) || 1; for (let back = zoneLen; back >= 1; back--) {
    const s = segs[(i - back + segs.length) % segs.length]; const t = 1 - back / (zoneLen + 1);
    const intensity = severity * (0.25 + 0.75 * t * t); if (intensity > s.brakeLine) s.brakeLine = intensity;
    if (s.brakeDist < 0 || back < s.brakeDist) { s.brakeDist = back; s.brakeDir = dir; s.brakeX = -dir * 0.35 * (1 - t) + dir * 0.45 * t; }
   }
  }
 }
 let runStart = -1; for (let i = 0; i <= segs.length; i++) {
  const inRun = i < segs.length && Math.abs(segs[i].curve) >= 2.4; if (inRun && runStart < 0) runStart = i; if (!inRun && runStart >= 0) {
   let best = runStart; for (let j = runStart; j < i; j++) if (Math.abs(segs[j].curve) > Math.abs(segs[best].curve)) best = j;
   segs[best].apex = true; runStart = -1; }
 }
 if (track.surface === "sand") for (let i = 0; i < segs.length; i++) if (segs[i].apex) for (let d = -2; d <= 9; d++) segs[(i + d + segs.length) % segs.length].sand = 1;
 return segs; }
export function trackLength(segs) { return segs.length * SEGMENT_LENGTH; }
export function segmentAt(segs, z) { const total = trackLength(segs); const wrapped = ((z % total) + total) % total;
 return segs[Math.floor(wrapped / SEGMENT_LENGTH) % segs.length]; }
export function countCorners(track, reversed = false) { return buildSegments(track, reversed).filter((s) => s.apex).length; }
export function totalCorners() { return TRACKS.reduce((sum, t) => sum + countCorners(t), 0); }
export function layoutStats() { let fwd = 0, rev = 0; for (const t of TRACKS) { fwd += countCorners(t); rev += countCorners(t, true); } return { layouts: LAYOUT_COUNT, fwd, rev }; }
export function buildMapPoints(segs) { const points = [{ x: 0, y: 0 }]; let heading = -Math.PI / 2; let x = 0; let y = 0; let curveSum = 0;
 for (const seg of segs) curveSum += seg.curve; const turn = curveSum === 0 ? 0.004 : clamp((2 * Math.PI) / curveSum, -0.05, 0.05);
 const turnScale = Math.abs(turn) < 0.004 ? (turn < 0 ? -0.004 : 0.004) : turn; for (const seg of segs) {
  heading += seg.curve * turnScale; x += Math.cos(heading); y += Math.sin(heading); points.push({ x, y }); }
 const endX = points[points.length - 1].x; const endY = points[points.length - 1].y; for (let i = 0; i < points.length; i++) {
  const t = i / (points.length - 1); points[i].x -= endX * t; points[i].y -= endY * t; }
 let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity; for (const p of points) {
  minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x); minY = Math.min(minY, p.y); maxY = Math.max(maxY, p.y); }
 const span = Math.max(1, maxX - minX, maxY - minY); return points.map((p) => ({ x: 0.5 + (p.x - (minX + maxX) / 2) / span,
  y: 0.5 + (p.y - (minY + maxY) / 2) / span, })); }
export function cornerSpeedFraction(curve) { return clamp(1.12 - Math.abs(curve) * 0.145, 0.30, 1.0); }
export function brakePointAhead(segs, index, maxSegs = 70) { for (let d = 0; d <= maxSegs; d++) {
  const s = segs[(index + d) % segs.length]; if (s.brakeLine >= 0.32) return d; }
 return -1; }
export function brakingLineStats(segs) { let painted = 0; let boards = 0; let peak = 0; for (const s of segs) {
  if (s.brakeLine > 0) painted++; if (s.board > 0) boards++; if (s.brakeLine > peak) peak = s.brakeLine; }
 return { painted, boards, peak }; }
export function sandStats(segs) { let sand = 0; for (const s of segs) if (s.sand) sand++; return { sand }; }
export function landmarkStats(segs) {
 const kinds = new Set();
 let landmarks = 0;
 for (const s of segs) for (const o of s.objects) if (LANDMARK_KINDS.includes(o.kind)) { landmarks++; kinds.add(o.kind); }
 return { landmarks, kinds: kinds.size, kindList: [...kinds] };
}
