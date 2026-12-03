
export const CARS = [
 { id: "kestrel", tier: "pro", name: "Kestrel GT", cls: "GT", shape: "gt", color: "#e8402f", accent: "#ffd23f",
  top: 1.00, accel: 1.00, grip: 1.00, drift: 1.00, nitro: 1.00, price: 0,
  blurb: "The all-rounder." },
 { id: "wasp", tier: "apex", name: "Wasp Formula", cls: "Formula", shape: "formula", color: "#ffd23f", accent: "#1c2430",
  top: 1.06, accel: 1.12, grip: 0.94, drift: 0.88, nitro: 1.05, price: 4200,
  blurb: "Open wheels. Bites the careless." },
 { id: "mammoth", tier: "pro", name: "Mammoth V8", cls: "Muscle", shape: "muscle", color: "#3f7fbf", accent: "#eef4fb",
  top: 1.04, accel: 0.94, grip: 0.92, drift: 1.18, nitro: 1.10, price: 2600,
  blurb: "A supercharged sledgehammer." },
 { id: "pico", tier: "club", name: "Pico Hatch", cls: "Hatch", shape: "hatch", color: "#37c978", accent: "#123524",
  top: 0.93, accel: 1.08, grip: 1.10, drift: 1.06, nitro: 0.95, price: 1200,
  blurb: "Small, light, glued to the apex." },
 { id: "serpent", tier: "hyper", name: "Serpent Proto", cls: "Proto", shape: "proto", color: "#8b5cf6", accent: "#e9e2ff",
  top: 1.03, accel: 1.04, grip: 1.05, drift: 0.95, nitro: 1.02, price: 5600,
  blurb: "A Le Mans prototype." },
 { id: "nomad", tier: "club", name: "Nomad Rally", cls: "Rally", shape: "rally", color: "#f0782f", accent: "#fff3e0",
  top: 0.97, accel: 1.02, grip: 1.08, drift: 1.12, nitro: 0.98, price: 1800,
  blurb: "Built for gravel." },
 { id: "halcyon", tier: "hyper", name: "Halcyon Hyper", cls: "Hyper", shape: "hyper", color: "#e8edf4", accent: "#38b6c9",
  top: 1.09, accel: 1.10, grip: 0.98, drift: 0.92, nitro: 1.14, price: 9000,
  blurb: "The fastest thing here." },
 { id: "baron", tier: "pro", name: "Baron Classic", cls: "Classic", shape: "classic", color: "#7a4a2b", accent: "#f4d58a",
  top: 0.95, accel: 0.96, grip: 1.03, drift: 1.08, nitro: 0.92, price: 3200,
  blurb: "1962 curves." },
 { id: "volt", tier: "hyper", name: "Volt E-GT", cls: "Electric", shape: "electric", color: "#38e1ff", accent: "#0d2b3d",
  top: 1.02, accel: 1.14, grip: 1.01, drift: 0.94, nitro: 1.08, price: 4800,
  blurb: "Instant torque." },
 { id: "sable", tier: "apex", name: "Sable Drift", cls: "Drift", shape: "drift", color: "#ff5470", accent: "#2b0d16",
  top: 0.98, accel: 1.03, grip: 0.96, drift: 1.24, nitro: 1.04, price: 3000,
  blurb: "Built to live sideways." },
 { id: "longhaul", tier: "apex", name: "Longhaul Endurance", cls: "Endurance", shape: "endurance", color: "#2fbf8f", accent: "#e8fff5",
  top: 1.01, accel: 0.99, grip: 1.04, drift: 0.97, nitro: 1.00, price: 3900,
  blurb: "Cool tyres, relentless pace." },
 { id: "cinder", tier: "club", name: "Cinder Buggy", cls: "Buggy", shape: "buggy", color: "#ffb340", accent: "#3d2408",
  top: 0.94, accel: 1.06, grip: 1.06, drift: 1.14, nitro: 0.96, price: 1500,
  blurb: "Cage and knobbly tyres." },
];

export const TIERS = [
 { id: "club", name: "CLUB", steer: 0.94, burn: 0.90, driftRec: 0.92 },
 { id: "pro", name: "PRO", steer: 1.00, burn: 1.00, driftRec: 1.00 },
 { id: "apex", name: "APEX", steer: 1.05, burn: 1.10, driftRec: 1.08 },
 { id: "hyper", name: "HYPER", steer: 1.09, burn: 1.18, driftRec: 1.14 },
];
export function tierById(id) { for (const t of TIERS) if (t.id === id) return t; return TIERS[1]; }
export function carById(id) {
 for (const car of CARS) if (car.id === id) return car;
 return CARS[0];
}

export const RIVALS = [
 { name: "Mara Voss", car: "serpent", pace: 0.992, corner: 1.005, aggression: 0.82 },
 { name: "Kenji Arai", car: "wasp", pace: 0.989, corner: 1.008, aggression: 0.64 },
 { name: "Lena Fischer", car: "halcyon", pace: 0.986, corner: 0.998, aggression: 0.55 },
 { name: "Diego Marín", car: "mammoth", pace: 0.983, corner: 0.990, aggression: 0.88 },
 { name: "Priya Nair", car: "kestrel", pace: 0.980, corner: 0.995, aggression: 0.50 },
 { name: "Tomas Hale", car: "nomad", pace: 0.977, corner: 0.988, aggression: 0.71 },
 { name: "Yuki Mori", car: "pico", pace: 0.974, corner: 1.002, aggression: 0.47 },
 { name: "Oskar Lind", car: "baron", pace: 0.971, corner: 0.985, aggression: 0.60 },
 { name: "Ines Duarte", car: "volt", pace: 0.968, corner: 0.982, aggression: 0.76 },
 { name: "Felix Grant", car: "sable", pace: 0.965, corner: 0.978, aggression: 0.92 },
 { name: "Sana Iqbal", car: "pico", pace: 0.962, corner: 0.975, aggression: 0.44 },
 { name: "Ruth Adler", car: "longhaul", pace: 0.959, corner: 0.980, aggression: 0.58 },
 { name: "Marco Bianchi", car: "kestrel", pace: 0.956, corner: 0.972, aggression: 0.79 },
 { name: "Aiko Tanabe", car: "cinder", pace: 0.953, corner: 0.969, aggression: 0.66 },
 { name: "Jonas Weber", car: "mammoth", pace: 0.950, corner: 0.966, aggression: 0.85 },
];

export const GRID_SIZE = 16;
export const PLAYER_GRID_SLOT = 9;

export function buildGrid(playerCarId) {
 const grid = [];
 const rivals = [...RIVALS];
 for (let slot = 1; slot <= GRID_SIZE; slot++) {
  if (slot === PLAYER_GRID_SLOT) {
   grid.push({ isPlayer: true, name: "YOU", carId: playerCarId, slot });
  } else {
   const rival = rivals.shift();
   grid.push({ isPlayer: false, name: rival.name, carId: rival.car, slot, rival });
  }
 }
 return grid;
}
