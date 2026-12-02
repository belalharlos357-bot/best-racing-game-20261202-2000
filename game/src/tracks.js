// APEX GHOST GP tracks: eight circuits built from eased curve/hill pieces
// into projected segments, each with its own theme, roadside sprites, par lap
// for Time Trial medals and a minimap outline integrated from its curves.

import { SEGMENT_LENGTH } from './config.js';
import { createRandom } from './random.js';

function easeInOut(a, b, percent) {
  return a + (b - a) * ((-Math.cos(percent * Math.PI) / 2) + 0.5);
}

// Piece shorthand: [enter, hold, leave, curve, hill] segment counts.
const TRACK_DEFS = [
  {
    id: 'azure-coast', name: 'Azure Coast', theme: 'coast', par: 37.1,
    blurb: 'Sea air, fast sweepers, one lighthouse hairpin.',
    pieces: [
      [25, 25, 25, 0, 0], [30, 30, 30, 2, 12], [25, 25, 25, -3, 0], [30, 30, 30, 0, -14],
      [20, 20, 20, 5, 0], [30, 30, 30, -2, 10], [25, 25, 25, 0, 0], [25, 25, 25, 4, -8],
      [30, 30, 30, -4, 0], [25, 25, 25, 1, 16], [20, 20, 20, -6, 0], [30, 30, 30, 0, -10],
    ],
  },
  {
    id: 'dune-runner', name: 'Dune Runner', theme: 'desert', par: 35.5,
    blurb: 'Blind crests over the dunes. Brake late, pray early.',
    pieces: [
      [25, 25, 25, 0, 18], [25, 25, 25, 3, -18], [30, 30, 30, -2, 22], [20, 20, 20, 0, -22],
      [25, 25, 25, 4, 14], [30, 30, 30, -5, 0], [25, 25, 25, 0, 20], [25, 25, 25, 2, -16],
      [20, 20, 20, -4, 0], [30, 30, 30, 0, 0], [25, 25, 25, 5, 12], [25, 25, 25, -3, -12],
    ],
  },
  {
    id: 'pinewood', name: 'Pinewood GP', theme: 'forest', par: 38.0,
    blurb: 'A ribbon through the pines. Grip is everything.',
    pieces: [
      [25, 25, 25, 1, 0], [20, 20, 20, -4, 8], [25, 25, 25, 4, 0], [20, 20, 20, -3, -8],
      [30, 30, 30, 0, 12], [20, 20, 20, 5, 0], [25, 25, 25, -5, 0], [20, 20, 20, 2, -12],
      [25, 25, 25, -2, 0], [30, 30, 30, 3, 10], [20, 20, 20, -6, 0], [25, 25, 25, 0, -6],
      [25, 25, 25, 4, 0],
    ],
  },
  {
    id: 'canyon-fall', name: 'Canyon Fall', theme: 'canyon', par: 37.1,
    blurb: 'Shelf roads and a falling S above the river.',
    pieces: [
      [30, 30, 30, 0, -20], [25, 25, 25, 3, 0], [20, 20, 20, -5, -14], [25, 25, 25, 5, 0],
      [30, 30, 30, 0, 24], [25, 25, 25, -3, 0], [20, 20, 20, 6, -10], [30, 30, 30, -2, 0],
      [25, 25, 25, 0, -18], [20, 20, 20, 4, 16], [25, 25, 25, -4, 0], [30, 30, 30, 1, 0],
    ],
  },
  {
    id: 'neon-district', name: 'Neon District', theme: 'city', par: 39.5,
    blurb: 'Downtown at full chat. Walls bite, lights lie.',
    pieces: [
      [25, 25, 25, 0, 0], [20, 20, 20, 6, 0], [25, 25, 25, 0, 6], [20, 20, 20, -6, 0],
      [30, 30, 30, 2, 0], [20, 20, 20, -4, 10], [25, 25, 25, 4, -10], [30, 30, 30, 0, 0],
      [20, 20, 20, 5, 0], [25, 25, 25, -5, 0], [20, 20, 20, 0, 14], [25, 25, 25, -2, -14],
      [25, 25, 25, 3, 0],
    ],
  },
  {
    id: 'harbor-lights', name: 'Harbor Lights', theme: 'harbor', par: 36.1,
    blurb: 'Container canyons and a dockside chicane.',
    pieces: [
      [30, 30, 30, 2, 0], [25, 25, 25, -2, 8], [20, 20, 20, 5, 0], [25, 25, 25, -5, 0],
      [30, 30, 30, 0, -10], [25, 25, 25, 3, 12], [20, 20, 20, -3, 0], [25, 25, 25, 0, 0],
      [20, 20, 20, 6, -6], [30, 30, 30, -4, 6], [25, 25, 25, 1, 0], [25, 25, 25, -1, -8],
    ],
  },
  {
    id: 'ember-ridge', name: 'Ember Ridge', theme: 'volcano', par: 39.8,
    blurb: 'Ash fields, lava glow, zero margin for error.',
    pieces: [
      [25, 25, 25, -2, 14], [20, 20, 20, 4, 0], [25, 25, 25, -4, -14], [30, 30, 30, 0, 20],
      [20, 20, 20, 6, 0], [25, 25, 25, -3, 0], [20, 20, 20, 3, -20], [30, 30, 30, -6, 8],
      [25, 25, 25, 0, 0], [20, 20, 20, 5, -8], [25, 25, 25, -2, 18], [30, 30, 30, 2, -18],
      [25, 25, 25, 0, 0],
    ],
  },
  {
    id: 'frostpeak', name: 'Frostpeak', theme: 'snowpeak', par: 41.7,
    blurb: 'The mountain decides who finishes. Feather everything.',
    pieces: [
      [30, 30, 30, 0, 26], [25, 25, 25, 3, 0], [20, 20, 20, -4, 18], [25, 25, 25, 5, 0],
      [30, 30, 30, -2, -24], [20, 20, 20, 6, 0], [25, 25, 25, -6, 12], [30, 30, 30, 0, -16],
      [20, 20, 20, 4, 0], [25, 25, 25, -3, 22], [30, 30, 30, 1, -10], [25, 25, 25, -5, 0],
      [25, 25, 25, 0, -12],
    ],
  },
];

export const THEME_SPRITES = {
  coast: ['palm', 'palm', 'tree', 'sign', 'lighthouse', 'billboard'],
  desert: ['cactus', 'cactus', 'rock', 'sign', 'deadtree', 'billboard'],
  forest: ['pine', 'pine', 'tree', 'sign', 'rock', 'billboard'],
  canyon: ['rock', 'rock', 'cactus', 'sign', 'deadtree', 'billboard'],
  city: ['building', 'lamp', 'building', 'billboard', 'lamp', 'sign'],
  harbor: ['container', 'lamp', 'container', 'billboard', 'sign', 'building'],
  volcano: ['rock', 'deadtree', 'rock', 'sign', 'billboard', 'rock'],
  snowpeak: ['snowpine', 'snowpine', 'rock', 'sign', 'snowpine', 'billboard'],
};

export const SOLID_SPRITES = new Set([
  'tree', 'palm', 'cactus', 'pine', 'snowpine', 'rock', 'building',
  'lighthouse', 'deadtree', 'container',
]);

function buildSegments(def, seed) {
  const segments = [];
  let y = 0;
  const addSegment = (curve, y2) => {
    const n = segments.length;
    segments.push({
      index: n, curve, y1: y, y2,
      z1: n * SEGMENT_LENGTH, z2: (n + 1) * SEGMENT_LENGTH,
      sprites: [], cars: [],
      band: Math.floor(n / 3) % 2,
    });
    y = y2;
  };
  const addRoad = (enter, hold, leave, curve, hill) => {
    const startY = y;
    const endY = startY + hill * SEGMENT_LENGTH * 0.05;
    const total = enter + hold + leave;
    for (let n = 0; n < enter; n++) {
      addSegment(easeInOut(0, curve, n / enter), easeInOut(startY, endY, n / total));
    }
    for (let n = 0; n < hold; n++) {
      addSegment(curve, easeInOut(startY, endY, (enter + n) / total));
    }
    for (let n = 0; n < leave; n++) {
      addSegment(easeInOut(curve, 0, n / leave), easeInOut(startY, endY, (enter + hold + n) / total));
    }
  };
  for (const [enter, hold, leave, curve, hill] of def.pieces) {
    addRoad(enter * 2, hold * 2, leave * 2, curve, hill);
  }
  // Close the loop vertically: ease the last stretch back to y=0.
  const tail = Math.min(30, segments.length);
  for (let i = 0; i < tail; i++) {
    const seg = segments[segments.length - tail + i];
    seg.y2 = easeInOut(seg.y2, 0, (i + 1) / tail);
    if (i + 1 < tail) segments[segments.length - tail + i + 1].y1 = seg.y2;
  }
  segments[segments.length - 1].y2 = 0;
  // Roadside dressing: deterministic per track seed, both verges.
  const rng = createRandom(seed * 7919 + 13);
  const kinds = THEME_SPRITES[def.theme];
  for (const seg of segments) {
    if (seg.index < 6) continue;
    const pickKind = () => {
      const kind = rng.pick(kinds);
      // Billboards are landmarks, not wallpaper: thin them out.
      return kind === 'billboard' && rng.chance(0.72) ? kinds[0] : kind;
    };
    const place = (kind) => {
      const offset = kind === 'billboard'
        ? rng.range(2.3, 3.6) * (rng.chance(0.5) ? -1 : 1)
        : rng.range(1.5, 3.4) * (rng.chance(0.5) ? -1 : 1);
      seg.sprites.push({ kind, offset });
    };
    if (rng.chance(0.3)) place(pickKind());
    if (rng.chance(0.07)) place(pickKind());
  }
  // Start gantry + chequered line live on segment 0 (render draws them).
  return segments;
}

function buildMinimap(segments) {
  const points = [];
  let heading = -Math.PI / 2;
  let x = 0;
  let y = 0;
  let minX = 0; let maxX = 0; let minY = 0; let maxY = 0;
  for (const seg of segments) {
    heading += seg.curve * 0.0042;
    x += Math.cos(heading);
    y += Math.sin(heading);
    points.push({ x, y });
    minX = Math.min(minX, x); maxX = Math.max(maxX, x);
    minY = Math.min(minY, y); maxY = Math.max(maxY, y);
  }
  const w = Math.max(1, maxX - minX);
  const h = Math.max(1, maxY - minY);
  return points.map((p) => ({ x: (p.x - minX) / w, y: (p.y - minY) / h }));
}

const trackCache = new Map();

export function getTrack(index) {
  if (trackCache.has(index)) return trackCache.get(index);
  const def = TRACK_DEFS[index % TRACK_DEFS.length];
  const segments = buildSegments(def, index + 1);
  const track = {
    index, id: def.id, name: def.name, theme: def.theme, par: def.par, blurb: def.blurb,
    segments, length: segments.length * SEGMENT_LENGTH,
    minimap: buildMinimap(segments),
    startIndex: 0,
  };
  trackCache.set(index, track);
  return track;
}

export const TRACK_COUNT = TRACK_DEFS.length;

export function trackNames() {
  return TRACK_DEFS.map((t) => t.name);
}

export function segmentAt(track, z) {
  const n = track.segments.length;
  const idx = Math.floor(z / SEGMENT_LENGTH) % n;
  return track.segments[idx < 0 ? idx + n : idx];
}

export function wrapZ(track, z) {
  const len = track.length;
  return ((z % len) + len) % len;
}

// Highest |curve| in the next `look` segments: drives AI braking and the
// bot pilot's safe-speed estimate.
export function curveAhead(track, z, look) {
  let worst = 0;
  let signed = 0;
  for (let i = 0; i < look; i++) {
    const seg = segmentAt(track, z + i * SEGMENT_LENGTH);
    if (Math.abs(seg.curve) > Math.abs(worst)) worst = seg.curve;
    signed += seg.curve;
  }
  return { worst, mean: signed / look };
}
