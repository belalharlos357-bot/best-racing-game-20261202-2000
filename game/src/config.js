// APEX GHOST GP configuration: screen geometry, physics constants, the four
// modes, six race conditions, four championship cups, twenty garage upgrades,
// thirty feats and the medal pars. Every count named in the submission title
// is defined here or in tracks.js / cars.js and asserted by tools/bot-test.mjs.

export const VIEW_WIDTH = 1280;
export const VIEW_HEIGHT = 720;
export const SIM_STEP = 1 / 60;

// Pseudo-3D road geometry (segment-projected racer, classic proportions).
export const SEGMENT_LENGTH = 200;
export const RUMBLE_LENGTH = 3;
export const ROAD_WIDTH = 2100;
export const CAMERA_HEIGHT = 1050;
export const CAMERA_DEPTH = 0.84;
export const DRAW_DISTANCE = 170;
export const FOG_DENSITY = 4.2;
export const MAX_SPEED = 12000; // world units per second, about 205 km/h
export const CENTRIFUGAL = 0.31;
export const PLAYER_Z = CAMERA_HEIGHT * CAMERA_DEPTH;

export const GRID_SIZE = 12; // player + 11 rivals
export const POINTS_TABLE = [25, 18, 15, 12, 10, 8, 6, 4, 2, 1, 0, 0];
export const COIN_TABLE = [600, 450, 350, 280, 220, 180, 150, 120, 100, 80, 60, 40];

export const MODES = [
  {
    id: 'gp', name: 'GRAND PRIX', laps: 3, rivals: 11,
    blurb: '3 laps against the full 12-car grid. Podium pays.',
  },
  {
    id: 'tt', name: 'TIME TRIAL', laps: 3, rivals: 0,
    blurb: 'Solo against the Ghost Rival. Chase gold pars.',
  },
  {
    id: 'drift', name: 'DRIFT ATTACK', laps: 0, rivals: 6, timeLimit: 90,
    blurb: '90 seconds: chain drifts and near-miss passes.',
  },
  {
    id: 'ko', name: 'KNOCKOUT', laps: 5, rivals: 11, elimEvery: 25, firstElim: 45,
    blurb: 'Last car is eliminated every 25 s after the opening 45 s. Survive.',
  },
];

export function modeById(id) {
  return MODES.find((m) => m.id === id) || MODES[0];
}

// Six race conditions: grip multiplier, visibility and palette hooks. Rain and
// snow cut grip, fog shortens the view, night adds headlights in render.js.
export const CONDITIONS = [
  { id: 'day', name: 'Day', grip: 1.0, fog: 1.0, draw: 1.0 },
  { id: 'sunset', name: 'Sunset', grip: 1.0, fog: 1.15, draw: 1.0 },
  { id: 'night', name: 'Night', grip: 0.97, fog: 1.5, draw: 0.82 },
  { id: 'rain', name: 'Rain', grip: 0.78, fog: 1.35, draw: 0.9 },
  { id: 'fog', name: 'Fog', grip: 0.94, fog: 2.6, draw: 0.55 },
  { id: 'snow', name: 'Snow', grip: 0.68, fog: 1.4, draw: 0.88 },
];

export function conditionById(id) {
  return CONDITIONS.find((c) => c.id === id) || CONDITIONS[0];
}

// Four championship cups, four races each: track index + condition pairs.
export const CUPS = [
  {
    id: 'coast', name: 'Coast Cup', races: [
      { track: 0, condition: 'day' }, { track: 5, condition: 'sunset' },
      { track: 1, condition: 'day' }, { track: 6, condition: 'rain' },
    ],
  },
  {
    id: 'summit', name: 'Summit Cup', races: [
      { track: 2, condition: 'day' }, { track: 7, condition: 'snow' },
      { track: 3, condition: 'fog' }, { track: 4, condition: 'sunset' },
    ],
  },
  {
    id: 'neon', name: 'Neon Cup', races: [
      { track: 4, condition: 'night' }, { track: 0, condition: 'night' },
      { track: 6, condition: 'night' }, { track: 5, condition: 'rain' },
    ],
  },
  {
    id: 'apex', name: 'Apex Cup', races: [
      { track: 7, condition: 'fog' }, { track: 3, condition: 'rain' },
      { track: 2, condition: 'sunset' }, { track: 1, condition: 'night' },
    ],
  },
];

// Twenty garage upgrades: four tracks of five levels, bought with race coins.
export const UPGRADES = [
  { id: 'engine', name: 'Engine', per: '+4% top speed', costs: [100, 200, 350, 550, 800] },
  { id: 'tires', name: 'Tires', per: '+5% grip', costs: [100, 200, 350, 550, 800] },
  { id: 'nitro', name: 'Nitro', per: '+12% charge & boost', costs: [120, 240, 400, 600, 850] },
  { id: 'aero', name: 'Aero', per: '+6% slipstream, calmer curves', costs: [120, 240, 400, 600, 850] },
];
export const UPGRADE_LEVELS = UPGRADES.reduce((sum, u) => sum + u.costs.length, 0);

export function emptyUpgrades() {
  return { engine: 0, tires: 0, nitro: 0, aero: 0 };
}

export function upgradeStats(upgrades) {
  return {
    topSpeed: 1 + 0.04 * upgrades.engine,
    grip: 1 + 0.05 * upgrades.tires,
    nitroRate: 1 + 0.12 * upgrades.nitro,
    nitroBoost: 1.32 + 0.03 * upgrades.nitro,
    slip: 1 + 0.06 * upgrades.aero,
    calm: 1 - 0.05 * upgrades.aero,
  };
}

// Thirty feats. check(stats, race) runs against the persistent career stats
// plus the just-finished race summary; world.js evaluates them at race end
// and live for the drift/speed counters.
export const FEATS = [
  { id: 'first_race', name: 'First Grid', desc: 'Finish any race', check: (s) => s.races >= 1 },
  { id: 'first_win', name: 'First Win', desc: 'Win a Grand Prix', check: (s) => s.wins >= 1 },
  { id: 'podium', name: 'Podium', desc: 'Finish top 3 in a GP', check: (s) => s.podiums >= 1 },
  { id: 'podium5', name: 'Regular', desc: '5 GP podiums', check: (s) => s.podiums >= 5 },
  { id: 'win5', name: 'Champion Material', desc: 'Win 5 GPs', check: (s) => s.wins >= 5 },
  { id: 'comeback', name: 'Comeback', desc: 'Win from last on the grid', check: (s, r) => r && r.mode === 'gp' && r.position === 1 && r.startPosition === 12 },
  { id: 'photo', name: 'Photo Finish', desc: 'Win by under 0.5 s', check: (s, r) => r && r.position === 1 && r.margin > 0 && r.margin < 0.5 },
  { id: 'clean', name: 'Clean Sheet', desc: 'GP podium with no contact', check: (s, r) => r && r.mode === 'gp' && r.position <= 3 && r.contacts === 0 },
  { id: 'fastlap', name: 'Fastest Lap', desc: 'Set the race fastest lap', check: (s, r) => r && r.fastestLap },
  { id: 'speed280', name: '280 Club', desc: 'Reach 280 km/h', check: (s) => s.topSpeedKmh >= 280 },
  { id: 'speed320', name: '320 Club', desc: 'Reach 320 km/h', check: (s) => s.topSpeedKmh >= 320 },
  { id: 'drift1k', name: 'Sideways', desc: 'Score 1,000 drift points in a race', check: (s, r) => r && r.driftPoints >= 1000 },
  { id: 'drift5k', name: 'Drift Royalty', desc: 'Score 5,000 drift points in a race', check: (s, r) => r && r.driftPoints >= 5000 },
  { id: 'drift_total', name: 'Tire Accountant', desc: '25,000 career drift points', check: (s) => s.driftPoints >= 25000 },
  { id: 'chain5', name: 'Chain Reaction', desc: 'Reach a x5 drift chain', check: (s, r) => r && r.maxChain >= 5 },
  { id: 'slip10', name: 'Slipstream Artist', desc: '10 slipstreams in a race', check: (s, r) => r && r.slipstreams >= 10 },
  { id: 'nitro_finish', name: 'Burning Finish', desc: 'Cross the line on nitro', check: (s, r) => r && r.nitroFinish },
  { id: 'ghost_beat', name: 'Ghost Buster', desc: 'Beat the Ghost Rival in Time Trial', check: (s, r) => r && r.mode === 'tt' && r.ghostBeaten },
  { id: 'gold', name: 'Gold Standard', desc: 'Earn a Time Trial gold', check: (s) => s.golds >= 1 },
  { id: 'gold8', name: 'All Gold', desc: 'Gold on all 8 tracks', check: (s) => s.golds >= 8 },
  { id: 'ko_win', name: 'Last Car Standing', desc: 'Win Knockout', check: (s) => s.koWins >= 1 },
  { id: 'ko_survive', name: 'Survivor', desc: 'Reach the final 3 in Knockout', check: (s, r) => r && r.mode === 'ko' && r.position <= 3 },
  { id: 'drift_win', name: 'Drift King', desc: 'Score 8,000 in Drift Attack', check: (s, r) => r && r.mode === 'drift' && r.driftPoints >= 8000 },
  { id: 'night_win', name: 'Night Owl', desc: 'Win a night race', check: (s, r) => r && r.position === 1 && r.condition === 'night' },
  { id: 'rain_win', name: 'Rain Dancer', desc: 'Win a rain race', check: (s, r) => r && r.position === 1 && r.condition === 'rain' },
  { id: 'snow_win', name: 'Snow Plow', desc: 'Win a snow race', check: (s, r) => r && r.position === 1 && r.condition === 'snow' },
  { id: 'cup', name: 'Cup Holder', desc: 'Win any championship cup', check: (s) => s.cupsWon >= 1 },
  { id: 'cup4', name: 'Grand Slam', desc: 'Win all 4 cups', check: (s) => s.cupsWon >= 4 },
  { id: 'overtakes', name: 'Traffic Surgeon', desc: '100 career overtakes', check: (s) => s.overtakes >= 100 },
  { id: 'garage', name: 'Fully Built', desc: 'Own all 20 upgrade levels', check: (s) => s.upgradeLevels >= 20 },
];

export function emptyStats() {
  return {
    races: 0, wins: 0, podiums: 0, koWins: 0, golds: 0, cupsWon: 0,
    overtakes: 0, driftPoints: 0, topSpeedKmh: 0, upgradeLevels: 0,
    bestLaps: {}, medals: {}, cups: {}, feats: [],
  };
}

// Time Trial medal pars are fractions of each track's par lap (tracks.js).
export const MEDALS = [
  { id: 'gold', name: 'GOLD', factor: 1.0 },
  { id: 'silver', name: 'SILVER', factor: 1.07 },
  { id: 'bronze', name: 'BRONZE', factor: 1.16 },
];

export function medalForLap(track, lapTime) {
  for (const medal of MEDALS) {
    if (lapTime <= track.par * medal.factor) return medal.id;
  }
  return null;
}

export function formatTime(seconds) {
  if (!Number.isFinite(seconds) || seconds <= 0) return '--:--.-';
  const m = Math.floor(seconds / 60);
  const s = seconds - m * 60;
  return m + ':' + (s < 10 ? '0' : '') + s.toFixed(1);
}

export function formatGap(seconds) {
  if (!Number.isFinite(seconds)) return '';
  const sign = seconds < 0 ? '-' : '+';
  return sign + Math.abs(seconds).toFixed(1);
}
