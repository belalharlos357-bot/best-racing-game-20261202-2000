// Eight circuits. Each track is a list of sections [curve, hill, count]:
// curve bends the road (positive bends right), hill raises it. Sections
// ease into each other so the road never kinks. Every track also carries
// a scenery theme, a home weather, Time Trial medal pars and a map shape
// integrated from its own curvature, so the minimap is the real circuit.

import { makeRng, clamp } from "./random.js";

export const SEGMENT_LENGTH = 200;
export const RUMBLE_LENGTH = 3;

export const TRACKS = [
  {
    id: "azure-coast", name: "Azure Coast GP", place: "Littoral Bay",
    theme: "coast", weather: "day", laps: 3, difficulty: 2,
    gold: 25.1, silver: 26.9, bronze: 29.1,
    blurb: "Sea air and flowing esses. The friendliest way to learn the ghost.",
    sections: [[0,0,70],[2,1,90],[0,0,55],[-3,0,85],[0,-1,60],[4,1,80],[0,0,70],[-2,1,75],[0,0,55],[3,-1,85],[0,0,60],[-4,0,70],[1,0,70],[0,0,80]],
  },
  {
    id: "neon-district", name: "Neon District", place: "Kaito City Nights",
    theme: "neon", weather: "night", laps: 3, difficulty: 4,
    gold: 27.5, silver: 29.4, bronze: 31.9,
    blurb: "Ninety-degree city corners under neon. Drift country.",
    sections: [[0,0,60],[5,0,55],[0,0,40],[-5,0,55],[0,0,45],[3,0,70],[-3,0,70],[0,0,40],[5,0,50],[0,0,40],[-4,0,60],[4,0,60],[0,0,50],[-2,0,60],[2,0,60],[0,0,65]],
  },
  {
    id: "alpine-pass", name: "Alpine Pass", place: "Col Verano",
    theme: "alpine", weather: "snow", laps: 3, difficulty: 5,
    gold: 29.2, silver: 31.2, bronze: 33.9,
    blurb: "Hairpins on ice above the clouds. Brake early or visit the valley.",
    sections: [[0,2,60],[3,2,70],[0,1,45],[-5,1,60],[0,0,40],[5,-1,60],[0,-2,50],[-3,-2,75],[0,-1,45],[4,1,65],[-4,2,65],[0,1,50],[2,0,70],[0,0,70]],
  },
  {
    id: "desert-mirage", name: "Desert Mirage", place: "Sable Flats",
    theme: "desert", weather: "dusk", laps: 3, difficulty: 3,
    gold: 21.7, silver: 23.2, bronze: 25.2,
    blurb: "Two endless straights and one blind crest. Slipstream heaven.",
    sections: [[0,0,110],[1,1,70],[0,0,90],[-2,2,70],[0,3,60],[3,-2,70],[0,0,110],[-1,0,70],[0,1,60],[2,-1,70],[0,0,90],[-3,0,65],[0,0,95]],
  },
  {
    id: "rainforest-loop", name: "Rainforest Loop", place: "Verdant Basin",
    theme: "jungle", weather: "rain", laps: 3, difficulty: 4,
    gold: 26.2, silver: 28.0, bronze: 30.4,
    blurb: "A wet green tunnel of linked corners. Grip is a rumour here.",
    sections: [[0,0,55],[3,1,70],[-2,0,60],[4,0,60],[0,-1,45],[-4,0,65],[2,1,70],[0,0,45],[-3,-1,70],[5,0,55],[0,0,50],[-2,1,65],[3,0,65],[0,0,60]],
  },
  {
    id: "harbor-fog", name: "Harbor Fog Circuit", place: "Port Sable Docks",
    theme: "harbor", weather: "fog", laps: 3, difficulty: 4,
    gold: 25.0, silver: 26.8, bronze: 29.0,
    blurb: "Cranes loom out of the murk fifty metres ahead. Trust the boards.",
    sections: [[0,0,65],[4,0,60],[0,0,50],[-3,1,75],[0,0,55],[2,0,70],[-5,0,55],[0,-1,50],[3,0,75],[0,0,55],[-2,0,70],[4,1,60],[0,0,60],[-1,0,65]],
  },
  {
    id: "canyon-sprint", name: "Canyon Sprint", place: "Redwall Gorge",
    theme: "canyon", weather: "day", laps: 3, difficulty: 3,
    gold: 24.8, silver: 26.5, bronze: 28.8,
    blurb: "Chicanes carved in red rock, with a downhill plunge to the line.",
    sections: [[0,1,60],[2,2,70],[-4,1,55],[4,0,55],[0,-1,45],[-3,-2,70],[0,-3,55],[3,-1,70],[0,0,50],[-2,1,70],[5,1,55],[0,0,55],[-4,0,60],[1,0,60],[0,0,65]],
  },
  {
    id: "aurora-finale", name: "Aurora Finale", place: "Northlight Icefield",
    theme: "aurora", weather: "night", laps: 3, difficulty: 5,
    gold: 29.0, silver: 31.0, bronze: 33.6,
    blurb: "The fastest lap of the year, under a burning sky. The cup decider.",
    sections: [[0,0,75],[3,1,75],[0,0,55],[-4,1,70],[0,0,50],[5,0,65],[-2,-1,70],[0,0,55],[4,2,70],[-5,0,60],[0,-1,50],[2,0,75],[0,0,60],[-3,1,65],[0,0,70]],
  },
];

export function trackById(id) {
  for (const track of TRACKS) {
    if (track.id === id) return track;
  }
  return TRACKS[0];
}

const THEME_OBJECTS = {
  coast: ["palm", "palm", "sign", "grandstand", "lighthouse", "rock"],
  neon: ["tower", "neon-sign", "tower", "neon-sign", "billboard", "lamp"],
  alpine: ["pine", "pine", "chalet", "rock", "sign", "pine"],
  desert: ["cactus", "mesa", "cactus", "rock", "sign", "dune"],
  jungle: ["broadleaf", "broadleaf", "vine-post", "waterfall", "sign", "broadleaf"],
  harbor: ["crane", "container", "crane", "lamp", "container", "lighthouse"],
  canyon: ["rock", "arch", "rock", "cactus", "sign", "mesa"],
  aurora: ["pine", "ice-spike", "pine", "sign", "ice-spike", "lamp"],
};

export const THEME_GROUND = {
  coast: ["#57a85a", "#4f9c52"], neon: ["#232838", "#1e2434"],
  alpine: ["#dfe9f4", "#d2dfef"], desert: ["#e0b878", "#d4ab63"],
  jungle: ["#3d7d3a", "#356f33"], harbor: ["#6d7a7c", "#626e70"],
  canyon: ["#c98a5a", "#bd7f4f"], aurora: ["#cfe0f2", "#c0d4ea"],
};

// Builds the segment list for a track: eased curves and hills, roadside
// objects on both verges, and braking boards before tight corners.
export function buildSegments(track) {
  const segments = [];
  let y = 0;
  const pushSection = (curve, hill, count, prevCurve, prevHill) => {
    for (let i = 0; i < count; i++) {
      const blend = count <= 16 ? 1 : clamp(Math.min(i, count - 1 - i) / 8, 0, 1);
      const c = prevCurve + (curve - prevCurve) * blend;
      const h = prevHill + (hill - prevHill) * blend;
      y += h * 14;
      segments.push({ index: segments.length, curve: c, y, objects: [], board: 0 });
    }
  };
  let prevCurve = 0;
  let prevHill = 0;
  for (const [curve, hill, count] of track.sections) {
    pushSection(curve, hill, count, prevCurve, prevHill);
    prevCurve = curve;
    prevHill = hill;
  }
  // Close the loop: ease the tail back to the start height.
  const tail = Math.min(40, segments.length);
  for (let i = 0; i < tail; i++) {
    const seg = segments[segments.length - tail + i];
    seg.y = seg.y * (1 - i / tail);
    seg.curve *= 1 - i / tail;
  }
  const rng = makeRng(9000 + TRACKS.indexOf(track) * 7717);
  const kinds = THEME_OBJECTS[track.theme] || THEME_OBJECTS.coast;
  let nextObject = 6;
  for (let i = 0; i < segments.length; i++) {
    const seg = segments[i];
    if (i >= nextObject) {
      const side = rng() < 0.5 ? -1 : 1;
      seg.objects.push({
        side, offset: 1.5 + rng() * 2.6,
        kind: kinds[Math.floor(rng() * kinds.length) % kinds.length],
        seed: Math.floor(rng() * 100000),
      });
      if (rng() < 0.4) {
        seg.objects.push({
          side: -side, offset: 1.6 + rng() * 2.2,
          kind: kinds[Math.floor(rng() * kinds.length) % kinds.length],
          seed: Math.floor(rng() * 100000),
        });
      }
      nextObject = i + 3 + Math.floor(rng() * 6);
    }
    // Braking boards: 3, 2, 1 markers ahead of every tight corner.
    if (Math.abs(seg.curve) >= 3.4 && (i === 0 || Math.abs(segments[i - 1].curve) < 3.4)) {
      for (const [back, label] of [[18, 3], [12, 2], [6, 1]]) {
        const at = segments[(i - back + segments.length) % segments.length];
        at.board = label;
      }
    }
  }
  return segments;
}

export function trackLength(segments) {
  return segments.length * SEGMENT_LENGTH;
}

export function segmentAt(segments, z) {
  const total = trackLength(segments);
  const wrapped = ((z % total) + total) % total;
  return segments[Math.floor(wrapped / SEGMENT_LENGTH) % segments.length];
}

// Integrates segment curvature into a closed 2D outline for minimaps.
// The heading scale is chosen per track so the circuit turns through a
// full circle over the lap, then a linear closure morph seals the loop.
export function buildMapPoints(segments) {
  const points = [{ x: 0, y: 0 }];
  let heading = -Math.PI / 2;
  let x = 0;
  let y = 0;
  let curveSum = 0;
  for (const seg of segments) curveSum += seg.curve;
  const turn = curveSum === 0 ? 0.004 : clamp((2 * Math.PI) / curveSum, -0.05, 0.05);
  const turnScale = Math.abs(turn) < 0.004 ? (turn < 0 ? -0.004 : 0.004) : turn;
  for (const seg of segments) {
    heading += seg.curve * turnScale;
    x += Math.cos(heading) * 1;
    y += Math.sin(heading) * 1;
    points.push({ x, y });
  }
  const endX = points[points.length - 1].x;
  const endY = points[points.length - 1].y;
  for (let i = 0; i < points.length; i++) {
    const t = i / (points.length - 1);
    points[i].x -= endX * t;
    points[i].y -= endY * t;
  }
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (const p of points) {
    minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x);
    minY = Math.min(minY, p.y); maxY = Math.max(maxY, p.y);
  }
  const spanX = Math.max(1, maxX - minX);
  const spanY = Math.max(1, maxY - minY);
  const scale = 1 / Math.max(spanX, spanY);
  return points.map((p) => ({
    x: 0.5 + (p.x - (minX + maxX) / 2) * scale,
    y: 0.5 + (p.y - (minY + maxY) / 2) * scale,
  }));
}

// The speed a corner of this curvature allows, as a fraction of top speed.
export function cornerSpeedFraction(curve) {
  return clamp(1.12 - Math.abs(curve) * 0.145, 0.30, 1.0);
}
