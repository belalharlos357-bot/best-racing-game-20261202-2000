// The garage and the grid: eight player cars told apart by silhouette and
// by five handling stats, and eleven named rivals who fill the twelve-car
// grid. Stats are multipliers on the simulation's base car, so every car
// genuinely laps differently: the Wasp is quickest but nervous, the
// Mammoth is slow to turn and unstoppable on a straight.

export const CARS = [
  { id: "kestrel", name: "Kestrel GT", shape: "gt", color: "#e8402f", accent: "#ffd23f",
    top: 1.00, accel: 1.00, grip: 1.00, drift: 1.00, nitro: 1.00, price: 0,
    blurb: "The all-rounder. No weakness worth naming." },
  { id: "wasp", name: "Wasp Formula", shape: "formula", color: "#ffd23f", accent: "#1c2430",
    top: 1.06, accel: 1.12, grip: 0.94, drift: 0.88, nitro: 1.05, price: 4200,
    blurb: "Open wheels, huge wing, razor reflexes. Bites the careless." },
  { id: "mammoth", name: "Mammoth V8", shape: "muscle", color: "#3f7fbf", accent: "#eef4fb",
    top: 1.04, accel: 0.94, grip: 0.92, drift: 1.18, nitro: 1.10, price: 2600,
    blurb: "A supercharged sledgehammer. Drifts if you look at it." },
  { id: "pico", name: "Pico Hatch", shape: "hatch", color: "#37c978", accent: "#123524",
    top: 0.93, accel: 1.08, grip: 1.10, drift: 1.06, nitro: 0.95, price: 1200,
    blurb: "Small, light, glued to the apex. Corners are its straights." },
  { id: "serpent", name: "Serpent Proto", shape: "proto", color: "#8b5cf6", accent: "#e9e2ff",
    top: 1.03, accel: 1.04, grip: 1.05, drift: 0.95, nitro: 1.02, price: 5600,
    blurb: "A Le Mans prototype in street clothes. Downforce for days." },
  { id: "nomad", name: "Nomad Rally", shape: "rally", color: "#f0782f", accent: "#fff3e0",
    top: 0.97, accel: 1.02, grip: 1.08, drift: 1.12, nitro: 0.98, price: 1800,
    blurb: "Built for gravel and snow. Off-road barely slows it." },
  { id: "halcyon", name: "Halcyon Hyper", shape: "hyper", color: "#e8edf4", accent: "#38b6c9",
    top: 1.09, accel: 1.10, grip: 0.98, drift: 0.92, nitro: 1.14, price: 9000,
    blurb: "The fastest thing here. Bring respect and both hands." },
  { id: "baron", name: "Baron Classic", shape: "classic", color: "#7a4a2b", accent: "#f4d58a",
    top: 0.95, accel: 0.96, grip: 1.03, drift: 1.08, nitro: 0.92, price: 3200,
    blurb: "1962 curves, modern brakes. Style points are real points." },
];

export function carById(id) {
  for (const car of CARS) {
    if (car.id === id) return car;
  }
  return CARS[0];
}

// Eleven rivals. pace scales their target speed, corner scales how late
// they brake, aggression decides how hard they defend and dive.
export const RIVALS = [
  { name: "Mara Voss", car: "serpent", pace: 0.992, corner: 1.005, aggression: 0.82 },
  { name: "Kenji Arai", car: "wasp", pace: 0.988, corner: 1.008, aggression: 0.64 },
  { name: "Lena Fischer", car: "halcyon", pace: 0.984, corner: 0.998, aggression: 0.55 },
  { name: "Diego Marín", car: "mammoth", pace: 0.980, corner: 0.990, aggression: 0.88 },
  { name: "Priya Nair", car: "kestrel", pace: 0.976, corner: 0.995, aggression: 0.50 },
  { name: "Tomas Hale", car: "nomad", pace: 0.972, corner: 0.988, aggression: 0.71 },
  { name: "Yuki Mori", car: "pico", pace: 0.968, corner: 1.002, aggression: 0.47 },
  { name: "Oskar Lind", car: "baron", pace: 0.964, corner: 0.985, aggression: 0.60 },
  { name: "Ines Duarte", car: "kestrel", pace: 0.960, corner: 0.982, aggression: 0.76 },
  { name: "Felix Grant", car: "mammoth", pace: 0.956, corner: 0.978, aggression: 0.92 },
  { name: "Sana Iqbal", car: "pico", pace: 0.952, corner: 0.975, aggression: 0.44 },
];

export const GRID_SIZE = 12;
export const PLAYER_GRID_SLOT = 7; // 1-based: start seventh, earn the podium

// Builds the twelve-car starting grid: rivals in pace order with the
// player slotted in, staggered two-wide behind the line.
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
