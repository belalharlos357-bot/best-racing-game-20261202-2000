import { makeRng, clamp } from "./random.js"; export const SEGMENT_LENGTH = 200; export const RUMBLE_LENGTH = 3; export const TRACKS = [
 { id: "azure-coast", name: "Azure Coast GP", place: "Littoral Bay", theme: "coast", weather: "day", laps: 3, difficulty: 2,
  gold: 23.1, silver: 24.9, bronze: 27.1, blurb: "Flowing esses.",
  sections: [[0,0,66],[2,1,84],[0,0,52],[-3,0,80],[0,-1,56],[4,1,76],[0,0,64],[-2,1,70],[0,0,52],[3,-1,80],[0,0,56],[-4,0,66],[1,0,64],[0,0,76]] },
 { id: "neon-district", name: "Neon District", place: "Kaito City Nights", theme: "neon", weather: "night", laps: 3, difficulty: 4,
  gold: 25.1, silver: 26.9, bronze: 29.1, blurb: "Neon ninety-degree corners.",
  sections: [[0,0,56],[5,0,52],[0,0,38],[-5,0,52],[0,0,42],[3,0,66],[-3,0,66],[0,0,38],[5,0,48],[0,0,38],[-4,0,56],[4,0,56],[0,0,46],[-2,0,56],[2,0,56],[0,0,60]] },
 { id: "alpine-pass", name: "Alpine Pass", place: "Col Verano", theme: "alpine", weather: "snow", laps: 3, difficulty: 5,
  gold: 26.6, silver: 28.4, bronze: 30.6, blurb: "Hairpins on ice.",
  sections: [[0,2,56],[3,2,66],[0,1,42],[-5,1,56],[0,0,38],[5,-1,56],[0,-2,46],[-3,-2,70],[0,-1,42],[4,1,60],[-4,2,60],[0,1,46],[2,0,66],[0,0,66]] },
 { id: "desert-mirage", name: "Desert Mirage", place: "Sable Flats", theme: "desert", weather: "dusk", surface: "sand", laps: 3, difficulty: 3,
  gold: 20.2, silver: 22.0, bronze: 24.2, blurb: "Sand sectors at dusk.",
  sections: [[0,0,104],[1,1,66],[0,0,84],[-2,2,66],[0,3,56],[3,-2,66],[0,0,104],[-1,0,66],[0,1,56],[2,-1,66],[0,0,84],[-3,0,60],[0,0,88]] },
 { id: "rainforest-loop", name: "Rainforest Loop", place: "Verdant Basin", theme: "jungle", weather: "rain", laps: 3, difficulty: 4,
  gold: 23.9, silver: 25.7, bronze: 27.9, blurb: "Wet linked corners.",
  sections: [[0,0,52],[3,1,66],[-2,0,56],[4,0,56],[0,-1,42],[-4,0,60],[2,1,66],[0,0,42],[-3,-1,66],[5,0,52],[0,0,46],[-2,1,60],[3,0,60],[0,0,56]] },
 { id: "harbor-fog", name: "Twilight Harbor", place: "Port Sable Docks", theme: "harbor", weather: "fog", laps: 3, difficulty: 4,
  gold: 23.0, silver: 24.8, bronze: 27.0, blurb: "Headlight beams in the murk.",
  sections: [[0,0,60],[4,0,56],[0,0,46],[-3,1,70],[0,0,52],[2,0,66],[-5,0,52],[0,-1,46],[3,0,70],[0,0,52],[-2,0,66],[4,1,56],[0,0,56],[-1,0,60]] },
 { id: "canyon-sprint", name: "Canyon Sprint", place: "Redwall Gorge", theme: "canyon", weather: "day", laps: 3, difficulty: 3,
  gold: 22.9, silver: 24.7, bronze: 26.9, blurb: "Red-rock chicanes.",
  sections: [[0,1,56],[2,2,66],[-4,1,52],[4,0,52],[0,-1,42],[-3,-2,66],[0,-3,52],[3,-1,66],[0,0,46],[-2,1,66],[5,1,52],[0,0,52],[-4,0,56],[1,0,56],[0,0,60]] },
 { id: "aurora-finale", name: "Aurora Finale", place: "Northlight Icefield", theme: "aurora", weather: "night", laps: 3, difficulty: 5,
  gold: 26.3, silver: 28.1, bronze: 30.3, blurb: "The fastest lap.",
  sections: [[0,0,70],[3,1,70],[0,0,52],[-4,1,66],[0,0,46],[5,0,60],[-2,-1,66],[0,0,52],[4,2,66],[-5,0,56],[0,-1,46],[2,0,70],[0,0,56],[-3,1,60],[0,0,66]] },
 { id: "sakura-sprint", name: "Sakura Sprint", place: "Hanami Riverside", theme: "sakura", weather: "dusk", laps: 3, difficulty: 3,
  gold: 21.8, silver: 23.6, bronze: 25.8, blurb: "Riverside sweepers.",
  sections: [[0,0,58],[3,1,72],[0,0,44],[-2,0,62],[4,0,58],[0,-1,48],[-4,1,62],[2,0,58],[0,0,44],[5,0,52],[-3,0,60],[0,1,52],[2,-1,58],[0,0,62]] },
 { id: "volcano-ridge", name: "Volcano Ridge", place: "Mount Cinder", theme: "volcano", weather: "day", laps: 3, difficulty: 5,
  gold: 23.4, silver: 25.2, bronze: 27.4, blurb: "Ash switchbacks.",
  sections: [[0,2,54],[4,2,58],[0,1,40],[-5,1,54],[0,0,38],[5,0,54],[-2,-2,60],[0,-1,44],[3,1,58],[-4,2,56],[0,1,42],[5,-1,52],[-3,0,58],[0,0,58]] },
 { id: "old-town-gp", name: "Old Town GP", place: "Vieux Port", theme: "oldtown", weather: "day", laps: 3, difficulty: 4,
  gold: 20.1, silver: 21.9, bronze: 24.1, blurb: "Cobbles and café corners.",
  sections: [[0,0,48],[4,0,48],[0,0,36],[-4,0,48],[2,0,52],[-2,0,52],[5,0,44],[0,0,36],[-5,0,46],[3,0,52],[0,0,40],[-3,0,50],[4,0,46],[0,0,54]] },
 { id: "tidewater-loop", name: "Tidewater Loop", place: "Estuary Flats", theme: "tide", weather: "rain", laps: 3, difficulty: 3,
  gold: 21.9, silver: 23.7, bronze: 25.9, blurb: "Salt spray, standing water.",
  sections: [[0,0,62],[2,0,74],[0,0,50],[-3,1,68],[0,0,48],[4,0,64],[-2,0,66],[0,-1,50],[3,1,64],[0,0,50],[-4,0,60],[2,0,62],[0,0,68]] },
]; export function trackById(id) { for (const t of TRACKS) if (t.id === id) return t; return TRACKS[0]; }
const THEME_OBJECTS = { coast: ["palm", "palm", "sign", "grandstand", "lighthouse", "rock"],
 neon: ["tower", "neon-sign", "tower", "neon-sign", "billboard", "lamp"], alpine: ["pine", "pine", "chalet", "rock", "sign", "pine"],
 desert: ["cactus", "mesa", "cactus", "rock", "sign", "dune"], jungle: ["broadleaf", "broadleaf", "vine-post", "waterfall", "sign", "broadleaf"],
 harbor: ["crane", "container", "crane", "lamp", "container", "lighthouse"], canyon: ["rock", "arch", "rock", "cactus", "sign", "mesa"],
 aurora: ["pine", "ice-spike", "pine", "sign", "ice-spike", "lamp"],
 sakura: ["broadleaf", "sign", "broadleaf", "lamp", "grandstand", "broadleaf"], volcano: ["rock", "mesa", "rock", "sign", "cactus", "arch"],
 oldtown: ["tower", "lamp", "billboard", "sign", "lamp", "tower"], tide: ["lighthouse", "palm", "sign", "rock", "lamp", "grandstand"],
}; export const THEME_GROUND = { coast: ["#57a85a", "#4f9c52"], neon: ["#232838", "#1e2434"],
 alpine: ["#dfe9f4", "#d2dfef"], desert: ["#e0b878", "#d4ab63"], jungle: ["#3d7d3a", "#356f33"], harbor: ["#6d7a7c", "#626e70"],
 canyon: ["#c98a5a", "#bd7f4f"], aurora: ["#cfe0f2", "#c0d4ea"], sakura: ["#7fae62", "#739f57"], volcano: ["#5a4a44", "#4f403b"],
 oldtown: ["#8a7f72", "#7d7266"], tide: ["#6f9a8a", "#628a7b"], }; export function buildSegments(track) {
 const segs = []; let y = 0; let prevCurve = 0; let prevHill = 0; for (const [curve, hill, count] of track.sections) {
  for (let i = 0; i < count; i++) { const blend = count <= 16 ? 1 : clamp(Math.min(i, count - 1 - i) / 8, 0, 1);
   const c = prevCurve + (curve - prevCurve) * blend; const h = prevHill + (hill - prevHill) * blend; y += h * 14;
   segs.push({ index: segs.length, curve: c, y, objects: [], board: 0, apex: false, brakeLine: 0, brakeDist: -1, brakeDir: 0, brakeX: 0, sand: 0 });
  }
  prevCurve = curve; prevHill = hill; }
 const tail = Math.min(40, segs.length); for (let i = 0; i < tail; i++) {
  const seg = segs[segs.length - tail + i]; seg.y *= 1 - i / tail; seg.curve *= 1 - i / tail; }
 const rng = makeRng(9000 + TRACKS.indexOf(track) * 7717); const kinds = THEME_OBJECTS[track.theme] || THEME_OBJECTS.coast; let nextObject = 6;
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
export function countCorners(track) { return buildSegments(track).filter((s) => s.apex).length; }
export function totalCorners() { return TRACKS.reduce((sum, t) => sum + countCorners(t), 0); }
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
