// APEX GHOST GP garage: eight player cars with distinct stat lines and the
// eleven named rivals who fill the grid, each with a skill band, aggression
// and a signature car. Stats are multipliers on the physics in world.js.

export const CARS = [
  { id: 'falcon', name: 'Falcon GT', top: 1.0, accel: 1.0, grip: 1.0, nitro: 1.0, color: '#e8442e', accent: '#ffd23f', shape: 'gt' },
  { id: 'viper', name: 'Viper S', top: 1.04, accel: 1.06, grip: 0.94, nitro: 1.05, color: '#37c978', accent: '#0d3b24', shape: 'wedge' },
  { id: 'boulder', name: 'Boulder 4x4', top: 0.96, accel: 0.95, grip: 1.1, nitro: 0.9, color: '#8a6d3b', accent: '#f2e3c6', shape: 'truck' },
  { id: 'comet', name: 'Comet R', top: 1.02, accel: 1.1, grip: 0.97, nitro: 1.12, color: '#3fa7ff', accent: '#eaf6ff', shape: 'gt' },
  { id: 'mantis', name: 'Mantis K', top: 0.98, accel: 1.04, grip: 1.08, nitro: 0.95, color: '#b8e62e', accent: '#243b00', shape: 'kart' },
  { id: 'phantom', name: 'Phantom X', top: 1.06, accel: 0.98, grip: 1.02, nitro: 1.08, color: '#7a5cff', accent: '#e6e0ff', shape: 'wedge' },
  { id: 'rhino', name: 'Rhino V8', top: 1.03, accel: 1.12, grip: 0.9, nitro: 1.0, color: '#ff8c1a', accent: '#3d1e00', shape: 'muscle' },
  { id: 'zephyr', name: 'Zephyr F1', top: 1.08, accel: 1.08, grip: 1.05, nitro: 1.15, color: '#f2f2f2', accent: '#e8442e', shape: 'formula' },
];

export const RIVALS = [
  { name: 'Vex', skill: 0.995, aggression: 0.9, car: 7, color: '#d7263d' },
  { name: 'Marlowe', skill: 0.985, aggression: 0.6, car: 5, color: '#5b2ee5' },
  { name: 'Ines', skill: 0.978, aggression: 0.5, car: 3, color: '#1b9aaa' },
  { name: 'Kaito', skill: 0.97, aggression: 0.8, car: 1, color: '#06d6a0' },
  { name: 'Petra', skill: 0.962, aggression: 0.4, car: 0, color: '#ef476f' },
  { name: 'Omar', skill: 0.955, aggression: 0.7, car: 6, color: '#f78c6b' },
  { name: 'Sable', skill: 0.948, aggression: 0.85, car: 5, color: '#8d6e63' },
  { name: 'Rune', skill: 0.94, aggression: 0.3, car: 4, color: '#a7c957' },
  { name: 'Talia', skill: 0.932, aggression: 0.55, car: 3, color: '#ffd166' },
  { name: 'Boro', skill: 0.924, aggression: 0.65, car: 2, color: '#9e7b4f' },
  { name: 'June', skill: 0.915, aggression: 0.45, car: 0, color: '#4cc9f0' },
];

export function carByIndex(index) {
  return CARS[index % CARS.length];
}

export function playerTopSpeed(car, upgradeTop) {
  return car.top * upgradeTop;
}
