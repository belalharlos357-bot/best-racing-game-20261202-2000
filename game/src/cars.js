// Car rows: id, tier, name, cls, shape, color, accent, top, accel, grip, drift, nitro, price, blurb.
export const CARS = [
 ["kestrel", "pro", "Kestrel GT", "GT", "gt", "#e8402f", "#ffd23f", 1.00, 1.00, 1.00, 1.00, 1.00, 0, "The all-rounder."],
 ["wasp", "apex", "Wasp Formula", "Formula", "formula", "#ffd23f", "#1c2430", 1.06, 1.12, 0.94, 0.88, 1.05, 4200, "Open wheels. Bites the careless."],
 ["mammoth", "pro", "Mammoth V8", "Muscle", "muscle", "#3f7fbf", "#eef4fb", 1.04, 0.94, 0.92, 1.18, 1.10, 2600, "A supercharged sledgehammer."],
 ["pico", "club", "Pico Hatch", "Hatch", "hatch", "#37c978", "#123524", 0.93, 1.08, 1.10, 1.06, 0.95, 1200, "Small, light, glued to the apex."],
 ["serpent", "hyper", "Serpent Proto", "Proto", "proto", "#8b5cf6", "#e9e2ff", 1.03, 1.04, 1.05, 0.95, 1.02, 5600, "A Le Mans prototype."],
 ["nomad", "club", "Nomad Rally", "Rally", "rally", "#f0782f", "#fff3e0", 0.97, 1.02, 1.08, 1.12, 0.98, 1800, "Built for gravel."],
 ["halcyon", "hyper", "Halcyon Hyper", "Hyper", "hyper", "#e8edf4", "#38b6c9", 1.09, 1.10, 0.98, 0.92, 1.14, 9000, "The fastest thing here."],
 ["baron", "pro", "Baron Classic", "Classic", "classic", "#7a4a2b", "#f4d58a", 0.95, 0.96, 1.03, 1.08, 0.92, 3200, "1962 curves."],
 ["volt", "hyper", "Volt E-GT", "Electric", "electric", "#38e1ff", "#0d2b3d", 1.02, 1.14, 1.01, 0.94, 1.08, 4800, "Instant torque."],
 ["sable", "apex", "Sable Drift", "Drift", "drift", "#ff5470", "#2b0d16", 0.98, 1.03, 0.96, 1.24, 1.04, 3000, "Built to live sideways."],
 ["longhaul", "apex", "Longhaul Endurance", "Endurance", "endurance", "#2fbf8f", "#e8fff5", 1.01, 0.99, 1.04, 0.97, 1.00, 3900, "Cool tyres, relentless pace."],
 ["cinder", "club", "Cinder Buggy", "Buggy", "buggy", "#ffb340", "#3d2408", 0.94, 1.06, 1.06, 1.14, 0.96, 1500, "Cage and knobbly tyres."],
].map(([id, tier, name, cls, shape, color, accent, top, accel, grip, drift, nitro, price, blurb]) => ({ id, tier, name, cls, shape, color, accent, top, accel, grip, drift, nitro, price, blurb })); export const TIERS = [
 { id: "club", name: "CLUB", steer: 0.94, burn: 0.90, driftRec: 0.92 }, { id: "pro", name: "PRO", steer: 1.00, burn: 1.00, driftRec: 1.00 },
 { id: "apex", name: "APEX", steer: 1.05, burn: 1.10, driftRec: 1.08 }, { id: "hyper", name: "HYPER", steer: 1.09, burn: 1.18, driftRec: 1.14 },
]; export function tierById(id) { for (const t of TIERS) if (t.id === id) return t; return TIERS[1]; }
export function carById(id) { for (const car of CARS) if (car.id === id) return car; return CARS[0]; }
export const RIVAL_STYLES = {
 blocker: { tag: "BLK", name: "Blocker", desc: "Covers the inside against a closing car" },
 latebrake: { tag: "LATE", name: "Late-Braker", desc: "Brakes deep, sometimes runs wide" },
 hunter: { tag: "TOW", name: "Tow Hunter", desc: "Hunts slipstreams and fires nitro early" },
 clean: { tag: "", name: "Clean", desc: "Holds the racing line" },
};
// Rival rows: name, car, pace, corner, aggression, style.
export const RIVALS = [
 ["Mara Voss", "serpent", 0.992, 1.005, 0.82, "latebrake"], ["Kenji Arai", "wasp", 0.989, 1.008, 0.64, "latebrake"],
 ["Lena Fischer", "halcyon", 0.986, 0.998, 0.55, "clean"], ["Diego Marín", "mammoth", 0.983, 0.990, 0.88, "blocker"],
 ["Priya Nair", "kestrel", 0.980, 0.995, 0.50, "clean"], ["Tomas Hale", "nomad", 0.977, 0.988, 0.71, "hunter"],
 ["Yuki Mori", "pico", 0.974, 1.002, 0.47, "latebrake"], ["Oskar Lind", "baron", 0.971, 0.985, 0.60, "clean"],
 ["Ines Duarte", "volt", 0.968, 0.982, 0.76, "hunter"], ["Felix Grant", "sable", 0.965, 0.978, 0.92, "blocker"],
 ["Sana Iqbal", "pico", 0.962, 0.975, 0.44, "clean"], ["Ruth Adler", "longhaul", 0.959, 0.980, 0.58, "clean"],
 ["Marco Bianchi", "kestrel", 0.956, 0.972, 0.79, "hunter"], ["Aiko Tanabe", "cinder", 0.953, 0.969, 0.66, "hunter"],
 ["Jonas Weber", "mammoth", 0.950, 0.966, 0.85, "blocker"],
].map(([name, car, pace, corner, aggression, style]) => ({ name, car, pace, corner, aggression, style })); export const GRID_SIZE = 16; export const PLAYER_GRID_SLOT = 9; export function buildGrid(playerCarId) {
 const grid = []; const rivals = [...RIVALS]; for (let slot = 1; slot <= GRID_SIZE; slot++) { if (slot === PLAYER_GRID_SLOT) {
   grid.push({ isPlayer: true, name: "YOU", carId: playerCarId, slot }); } else {
   const rival = rivals.shift(); grid.push({ isPlayer: false, name: rival.name, carId: rival.car, slot, rival }); }
 }
 return grid; }
