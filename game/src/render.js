// The pseudo-3D renderer: projected road segments, procedural scenery,
// canvas-drawn cars with name labels, the translucent ghost rival and
// the racing HUD. Everything is drawn from the simulation state; the
// renderer owns no game logic.

import { clamp, formatTime, formatDelta, makeRng } from "./random.js";
import { SEGMENT_LENGTH, RUMBLE_LENGTH, buildMapPoints, THEME_GROUND } from "./tracks.js";
import { speedToKmh } from "./race.js";
import { drawEffects, drawSpeedLines } from "./effects.js";

export const VIEW_W = 1280;
export const VIEW_H = 720;
const CAMERA_HEIGHT = 1050;
const ROAD_W = 2100;
const CAR_WORLD_W = 650;
const PLAYER_Z = 882;

export function createView(seed) {
  return {
    skyOffset: 0, hillOffset: 0, time: 0, playerVisualX: 0,
    rng: makeRng(seed || 99), mapCache: new Map(), projReady: false,
  };
}

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function drawPanel(ctx, x, y, w, h, alpha) {
  ctx.fillStyle = "rgba(8,13,24," + (alpha === undefined ? 0.74 : alpha) + ")";
  roundRect(ctx, x, y, w, h, 10);
  ctx.fill();
  ctx.strokeStyle = "rgba(120,200,255,0.35)";
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

export function shade(hex, factor) {
  const n = parseInt(hex.slice(1), 16);
  const r = clamp(Math.round(((n >> 16) & 255) * factor), 0, 255);
  const g = clamp(Math.round(((n >> 8) & 255) * factor), 0, 255);
  const b = clamp(Math.round((n & 255) * factor), 0, 255);
  return "rgb(" + r + "," + g + "," + b + ")";
}

function mixToward(hex, target, t) {
  const a = parseInt(hex.slice(1), 16);
  const b = parseInt(target.slice(1), 16);
  const r = Math.round(((a >> 16) & 255) * (1 - t) + ((b >> 16) & 255) * t);
  const g = Math.round(((a >> 8) & 255) * (1 - t) + ((b >> 8) & 255) * t);
  const bl = Math.round((a & 255) * (1 - t) + (b & 255) * t);
  return "rgb(" + r + "," + g + "," + bl + ")";
}

const RIDGE_FAR = [0.42, 0.30, 0.46, 0.26, 0.38, 0.52, 0.33, 0.44, 0.28, 0.40, 0.50, 0.31, 0.45, 0.35, 0.48, 0.29];
const RIDGE_NEAR = [0.55, 0.40, 0.62, 0.44, 0.58, 0.38, 0.66, 0.47, 0.56, 0.42, 0.60, 0.45, 0.52, 0.64, 0.43, 0.57];

export function drawSky(ctx, weather, theme, view) {
  const grad = ctx.createLinearGradient(0, 0, 0, VIEW_H * 0.62);
  grad.addColorStop(0, weather.skyTop);
  grad.addColorStop(0.55, weather.skyMid);
  grad.addColorStop(1, weather.skyLow);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);

  const night = weather.id === "night";
  if (night) {
    ctx.fillStyle = "rgba(255,255,255,0.8)";
    for (let i = 0; i < 70; i++) {
      const sx = (i * 173 + 41) % VIEW_W;
      const sy = (i * 97 + 13) % 220;
      ctx.fillRect(sx, sy, i % 5 === 0 ? 2.4 : 1.4, i % 5 === 0 ? 2.4 : 1.4);
    }
  }
  // Sun or moon.
  const sunX = VIEW_W * 0.78 - (view.skyOffset * 12 % 60);
  const sunY = weather.id === "dusk" ? 250 : night ? 92 : 110;
  ctx.fillStyle = weather.sun;
  ctx.beginPath();
  ctx.arc(sunX, sunY, night ? 26 : 40, 0, 6.2832);
  ctx.fill();
  if (night) {
    ctx.fillStyle = weather.skyTop;
    ctx.beginPath();
    ctx.arc(sunX + 12, sunY - 6, 22, 0, 6.2832);
    ctx.fill();
  }
  // Aurora ribbons over the finale.
  if (theme === "aurora") {
    for (let band = 0; band < 3; band++) {
      ctx.fillStyle = band === 1 ? "rgba(150,90,255,0.16)" : "rgba(60,255,170,0.20)";
      ctx.beginPath();
      for (let x = 0; x <= VIEW_W; x += 32) {
        const y = 60 + band * 34 + Math.sin(x * 0.006 + view.time * 0.4 + band * 2) * 22;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      for (let x = VIEW_W; x >= 0; x -= 32) {
        const y = 118 + band * 34 + Math.sin(x * 0.006 + view.time * 0.4 + band * 2) * 22;
        ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.fill();
    }
  }
  // Parallax ridges (or a city skyline in the neon district).
  const horizon = VIEW_H * 0.52;
  if (theme === "neon") {
    ctx.fillStyle = "#0a1020";
    const off = (view.hillOffset * 40) % 160;
    for (let i = -1; i < 10; i++) {
      const bw = 120 + ((i * 67) % 60);
      const bh = 90 + ((i * 113) % 150);
      const bx = i * 160 - off;
      ctx.fillRect(bx, horizon - bh, bw, bh);
      ctx.fillStyle = "rgba(255,220,130,0.85)";
      for (let wy = 0; wy < 5; wy++) {
        for (let wx = 0; wx < 4; wx++) {
          if ((i * 31 + wy * 7 + wx * 13) % 3 !== 0) ctx.fillRect(bx + 12 + wx * 26, horizon - bh + 14 + wy * 26, 12, 9);
        }
      }
      ctx.fillStyle = "#0a1020";
    }
  } else {
    const farColor = theme === "desert" || theme === "canyon" ? "#a06a44" : night ? "#14264a" : "#5d7fa8";
    const nearColor = theme === "desert" || theme === "canyon" ? "#7d4f30" : night ? "#0d1c38" : "#44648c";
    drawRidge(ctx, RIDGE_FAR, horizon, 190, view.skyOffset * 26, farColor);
    drawRidge(ctx, RIDGE_NEAR, horizon, 120, view.hillOffset * 52, nearColor);
  }
}

function drawRidge(ctx, ridge, horizon, height, offset, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, horizon);
  const step = VIEW_W / 8;
  const shift = ((offset % step) + step) % step;
  for (let i = -1; i <= 9; i++) {
    const idx = ((i + Math.floor(offset / step)) % ridge.length + ridge.length) % ridge.length;
    const x = i * step - shift;
    ctx.lineTo(x, horizon - ridge[idx] * height);
    ctx.lineTo(x + step / 2, horizon - ridge[idx] * height * 0.55);
  }
  ctx.lineTo(VIEW_W, horizon);
  ctx.closePath();
  ctx.fill();
}

function projectPoint(point, cameraX, cameraY, cameraZ, depth) {
  point.camera.x = point.world.x - cameraX;
  point.camera.y = point.world.y - cameraY;
  point.camera.z = point.world.z - cameraZ;
  point.screen.scale = depth / Math.max(1, point.camera.z);
  point.screen.x = Math.round(VIEW_W / 2 + point.screen.scale * point.camera.x * VIEW_W / 2);
  point.screen.y = Math.round(VIEW_H / 2 - point.screen.scale * point.camera.y * VIEW_H / 2);
  point.screen.w = Math.round(point.screen.scale * ROAD_W * VIEW_W / 2);
}

function polygon(ctx, x1, y1, x2, y2, x3, y3, x4, y4, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.lineTo(x3, y3);
  ctx.lineTo(x4, y4);
  ctx.closePath();
  ctx.fill();
}

function prepareProjection(race) {
  const segments = race.segments;
  for (let i = 0; i < segments.length; i++) {
    const seg = segments[i];
    const next = segments[(i + 1) % segments.length];
    seg.p1 = { world: { x: 0, y: seg.y, z: i * SEGMENT_LENGTH }, camera: {}, screen: {} };
    seg.p2 = { world: { x: 0, y: next.y, z: (i + 1) * SEGMENT_LENGTH }, camera: {}, screen: {} };
    seg.clip = VIEW_H;
    seg.looped = false;
  }
}

const FOG_DENSITY = { day: 0, dusk: 1.1, night: 2.0, rain: 3.0, fog: 6.5, snow: 3.6 };

function roadColors(theme, weatherId, group) {
  if (theme === "neon") {
    return {
      road: group ? "#2a3040" : "#262c3a",
      rumble: group ? "#22d3ee" : "#e879f9",
      lane: "#a5f3fc",
    };
  }
  if (weatherId === "snow") {
    return { road: group ? "#5d6774" : "#56606d", rumble: group ? "#e8eef6" : "#c93b3b", lane: "#dfe7f0" };
  }
  return {
    road: group ? "#3e434f" : "#393f4a",
    rumble: group ? "#d8dde6" : "#c93b3b",
    lane: "#e8ecf2",
  };
}

function renderSegment(ctx, seg, theme, weatherId) {
  const p1 = seg.p1.screen;
  const p2 = seg.p2.screen;
  const ground = THEME_GROUND[theme] || THEME_GROUND.coast;
  const group = Math.floor(seg.index / RUMBLE_LENGTH) % 2 === 0;
  const colors = roadColors(theme, weatherId, group);
  ctx.fillStyle = group ? ground[0] : ground[1];
  ctx.fillRect(0, p2.y, VIEW_W, p1.y - p2.y);
  const r1 = p1.w * 1.16;
  const r2 = p2.w * 1.16;
  polygon(ctx, p1.x - r1, p1.y, p1.x + r1, p1.y, p2.x + r2, p2.y, p2.x - r2, p2.y, colors.rumble);
  polygon(ctx, p1.x - p1.w, p1.y, p1.x + p1.w, p1.y, p2.x + p2.w, p2.y, p2.x - p2.w, p2.y, colors.road);
  if (group) {
    const laneW1 = p1.w * 0.035;
    const laneW2 = p2.w * 0.035;
    polygon(ctx, p1.x - laneW1, p1.y, p1.x + laneW1, p1.y, p2.x + laneW2, p2.y, p2.x - laneW2, p2.y, colors.lane);
    polygon(ctx, p1.x - p1.w * 0.5 - laneW1, p1.y, p1.x - p1.w * 0.5 + laneW1, p1.y, p2.x - p2.w * 0.5 + laneW2, p2.y, p2.x - p2.w * 0.5 - laneW2, p2.y, colors.lane);
    polygon(ctx, p1.x + p1.w * 0.5 - laneW1, p1.y, p1.x + p1.w * 0.5 + laneW1, p1.y, p2.x + p2.w * 0.5 + laneW2, p2.y, p2.x + p2.w * 0.5 - laneW2, p2.y, colors.lane);
  }
  if (seg.index === 0) {
    // Chequered start/finish line.
    const cells = 10;
    for (let i = 0; i < cells; i++) {
      const fx1 = p1.x - p1.w + (2 * p1.w * i) / cells;
      const fx2 = p1.x - p1.w + (2 * p1.w * (i + 1)) / cells;
      const gx1 = p2.x - p2.w + (2 * p2.w * i) / cells;
      const gx2 = p2.x - p2.w + (2 * p2.w * (i + 1)) / cells;
      polygon(ctx, fx1, p1.y, fx2, p1.y, gx2, p2.y, gx1, p2.y, i % 2 ? "#14181f" : "#f2f5f9");
    }
  }
  if (seg.fog > 0.02) {
    ctx.fillStyle = seg.fogColor;
    ctx.globalAlpha = seg.fog;
    ctx.fillRect(0, p2.y, VIEW_W, p1.y - p2.y);
    ctx.globalAlpha = 1;
  }
}

// ---- car sprites -----------------------------------------------------------

function carBodyPath(ctx, x, y, w, h, shape) {
  const hw = w / 2;
  ctx.beginPath();
  if (shape === "formula") {
    ctx.moveTo(x - hw * 0.42, y);
    ctx.lineTo(x - hw * 0.34, y - h * 0.52);
    ctx.lineTo(x - hw * 0.18, y - h * 0.78);
    ctx.lineTo(x + hw * 0.18, y - h * 0.78);
    ctx.lineTo(x + hw * 0.34, y - h * 0.52);
    ctx.lineTo(x + hw * 0.42, y);
  } else if (shape === "muscle") {
    ctx.moveTo(x - hw, y);
    ctx.lineTo(x - hw, y - h * 0.55);
    ctx.lineTo(x - hw * 0.72, y - h * 0.66);
    ctx.lineTo(x - hw * 0.55, y - h * 0.92);
    ctx.lineTo(x + hw * 0.55, y - h * 0.92);
    ctx.lineTo(x + hw * 0.72, y - h * 0.66);
    ctx.lineTo(x + hw, y - h * 0.55);
    ctx.lineTo(x + hw, y);
  } else if (shape === "hatch" || shape === "rally") {
    ctx.moveTo(x - hw * 0.94, y);
    ctx.lineTo(x - hw * 0.92, y - h * 0.5);
    ctx.lineTo(x - hw * 0.66, y - h * 1.0);
    ctx.lineTo(x + hw * 0.66, y - h * 1.0);
    ctx.lineTo(x + hw * 0.92, y - h * 0.5);
    ctx.lineTo(x + hw * 0.94, y);
  } else if (shape === "classic") {
    ctx.moveTo(x - hw, y);
    ctx.quadraticCurveTo(x - hw * 1.02, y - h * 0.6, x - hw * 0.6, y - h * 0.72);
    ctx.quadraticCurveTo(x - hw * 0.4, y - h * 1.02, x, y - h * 1.02);
    ctx.quadraticCurveTo(x + hw * 0.4, y - h * 1.02, x + hw * 0.6, y - h * 0.72);
    ctx.quadraticCurveTo(x + hw * 1.02, y - h * 0.6, x + hw, y);
  } else {
    // gt, proto, hyper: low and wide.
    ctx.moveTo(x - hw, y);
    ctx.lineTo(x - hw * 0.97, y - h * 0.46);
    ctx.quadraticCurveTo(x - hw * 0.6, y - h * 0.72, x - hw * 0.34, y - h * 0.9);
    ctx.lineTo(x + hw * 0.34, y - h * 0.9);
    ctx.quadraticCurveTo(x + hw * 0.6, y - h * 0.72, x + hw * 0.97, y - h * 0.46);
    ctx.lineTo(x + hw, y);
  }
  ctx.closePath();
}

export function drawCarSprite(ctx, x, y, w, car, opts = {}) {
  const h = w * 0.52;
  const ghost = !!opts.ghost;
  const body = ghost ? mixToward(car.color, "#57e6ff", 0.55) : car.color;
  const accent = ghost ? "#bdf3ff" : car.accent;
  ctx.save();
  if (ghost) ctx.globalAlpha = 0.55;
  if (opts.angle) {
    ctx.translate(x, y - h * 0.3);
    ctx.rotate(opts.angle);
    ctx.translate(-x, -(y - h * 0.3));
  }
  // Shadow.
  ctx.fillStyle = "rgba(0,0,0,0.35)";
  ctx.beginPath();
  ctx.ellipse(x, y - 2, w * 0.52, h * 0.10, 0, 0, 6.2832);
  ctx.fill();
  // Rear wheels.
  ctx.fillStyle = "#10131a";
  const wheelW = w * (car.shape === "formula" ? 0.20 : 0.15);
  const wheelH = h * 0.42;
  const wheelOut = car.shape === "formula" ? 0.40 : 0.42;
  roundRect(ctx, x - w * wheelOut - wheelW / 2, y - wheelH, wheelW, wheelH, 4);
  ctx.fill();
  roundRect(ctx, x + w * wheelOut - wheelW / 2, y - wheelH, wheelW, wheelH, 4);
  ctx.fill();
  ctx.fillStyle = "#3c4454";
  ctx.beginPath();
  ctx.arc(x - w * wheelOut, y - wheelH * 0.45, wheelW * 0.26, 0, 6.2832);
  ctx.arc(x + w * wheelOut, y - wheelH * 0.45, wheelW * 0.26, 0, 6.2832);
  ctx.fill();
  // Body.
  carBodyPath(ctx, x, y, w, h, car.shape);
  ctx.fillStyle = body;
  ctx.fill();
  ctx.strokeStyle = ghost ? "#8ff2ff" : shade(car.color, 0.55);
  ctx.lineWidth = Math.max(1, w * 0.012);
  ctx.stroke();
  // Cabin glass.
  ctx.fillStyle = ghost ? "rgba(160,240,255,0.7)" : "#16202e";
  const cabinW = car.shape === "formula" ? 0.30 : car.shape === "hatch" || car.shape === "rally" ? 0.58 : 0.46;
  roundRect(ctx, x - w * cabinW / 2, y - h * 0.94, w * cabinW, h * 0.30, 5);
  ctx.fill();
  // Accent stripe and diffuser.
  ctx.fillStyle = accent;
  ctx.fillRect(x - w * 0.06, y - h * 0.62, w * 0.12, h * 0.30);
  ctx.fillStyle = "#14181f";
  ctx.fillRect(x - w * 0.36, y - h * 0.16, w * 0.72, h * 0.16);
  ctx.fillStyle = "#2c333f";
  for (let i = 0; i < 5; i++) ctx.fillRect(x - w * 0.32 + i * w * 0.145, y - h * 0.16, w * 0.05, h * 0.16);
  // Wing or fin.
  if (["gt", "formula", "rally", "hyper"].includes(car.shape)) {
    ctx.fillStyle = "#14181f";
    ctx.fillRect(x - w * 0.10, y - h * 0.86, w * 0.05, h * 0.22);
    ctx.fillRect(x + w * 0.05, y - h * 0.86, w * 0.05, h * 0.22);
    ctx.fillStyle = ghost ? "#8ff2ff" : "#1c222c";
    roundRect(ctx, x - w * 0.46, y - h * 0.98, w * 0.92, h * 0.13, 3);
    ctx.fill();
    ctx.fillStyle = accent;
    ctx.fillRect(x - w * 0.46, y - h * 0.98, w * 0.92, h * 0.035);
  }
  if (car.shape === "proto" || car.shape === "hyper") {
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.moveTo(x, y - h * 0.97);
    ctx.lineTo(x - w * 0.026, y - h * 0.66);
    ctx.lineTo(x + w * 0.026, y - h * 0.66);
    ctx.closePath();
    ctx.fill();
  }
  if (car.shape === "classic") {
    ctx.fillStyle = "#d9dee6";
    ctx.fillRect(x - w * 0.44, y - h * 0.20, w * 0.88, h * 0.07);
  }
  // Tail lights.
  const lightColor = opts.braking ? "#ff3040" : "#8c1d28";
  ctx.fillStyle = lightColor;
  if (opts.braking) {
    ctx.shadowColor = "#ff3040";
    ctx.shadowBlur = w * 0.09;
  }
  if (car.shape === "classic" || car.shape === "muscle") {
    ctx.beginPath();
    ctx.arc(x - w * 0.32, y - h * 0.40, w * 0.055, 0, 6.2832);
    ctx.arc(x + w * 0.32, y - h * 0.40, w * 0.055, 0, 6.2832);
    ctx.fill();
  } else {
    roundRect(ctx, x - w * 0.40, y - h * 0.46, w * 0.80, h * 0.10, 3);
    ctx.fill();
  }
  ctx.shadowBlur = 0;
  // Nitro flames.
  if (opts.nitro) {
    const flicker = 0.75 + ((opts.time || 0) * 37 % 1) * 0.5;
    for (const side of [-1, 1]) {
      const fx = x + side * w * 0.16;
      const grad = ctx.createLinearGradient(fx, y, fx, y + h * 0.55 * flicker);
      grad.addColorStop(0, "rgba(190,240,255,0.95)");
      grad.addColorStop(0.4, "rgba(70,170,255,0.8)");
      grad.addColorStop(1, "rgba(40,90,255,0)");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(fx - w * 0.045, y - 2);
      ctx.lineTo(fx + w * 0.045, y - 2);
      ctx.lineTo(fx, y + h * 0.55 * flicker);
      ctx.closePath();
      ctx.fill();
    }
  }
  ctx.restore();
}

export function drawCarLabel(ctx, x, yTop, text, kind, carW) {
  const fontSize = clamp((carW || 120) * 0.06, 11, 19);
  ctx.font = "bold " + fontSize + "px Arial, sans-serif";
  const w = ctx.measureText(text).width + 14;
  const h = fontSize + 7;
  ctx.fillStyle = kind === "player" ? "rgba(10,60,80,0.88)" : kind === "ghost" ? "rgba(8,50,70,0.85)" : "rgba(8,12,20,0.78)";
  roundRect(ctx, x - w / 2, yTop - h, w, h, 8);
  ctx.fill();
  ctx.strokeStyle = kind === "player" ? "#38e1ff" : kind === "ghost" ? "#8ff2ff" : "rgba(255,255,255,0.35)";
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = "#ffffff";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(text, x, yTop - h / 2 + 1);
  ctx.textAlign = "left";
}

// ---- scenery sprites ---------------------------------------------------------

const NEON_WORDS = ["APEX", "GHOST GP", "RAMEN", "HOTEL", "NEON", "CLUB 9", "SUSHI", "TURBO"];
const NEON_COLORS = ["#ff5470", "#38e1ff", "#ffe14d", "#7dff8a", "#c9a7ff", "#ff9f43"];

function drawObject(ctx, kind, x, y, w, seed, weatherId, time) {
  const night = weatherId === "night";
  const h = w * 1.15;
  const v = (seed % 100) / 100;
  ctx.save();
  if (kind === "palm") {
    ctx.strokeStyle = "#7a5a38";
    ctx.lineWidth = Math.max(2, w * 0.09);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + w * 0.12, y - h * 0.55, x + w * 0.28, y - h * 0.92);
    ctx.stroke();
    ctx.strokeStyle = "#2e8b4f";
    ctx.lineWidth = Math.max(2, w * 0.06);
    for (let i = 0; i < 6; i++) {
      const a = -0.4 - i * 0.42;
      ctx.beginPath();
      ctx.moveTo(x + w * 0.28, y - h * 0.92);
      ctx.quadraticCurveTo(x + w * 0.28 + Math.cos(a) * w * 0.4, y - h * 0.92 + Math.sin(a) * h * 0.3 - h * 0.12, x + w * 0.28 + Math.cos(a) * w * 0.62, y - h * 0.92 + Math.sin(a) * h * 0.34 + h * 0.14);
      ctx.stroke();
    }
  } else if (kind === "pine") {
    ctx.fillStyle = "#5a4030";
    ctx.fillRect(x - w * 0.05, y - h * 0.22, w * 0.1, h * 0.22);
    ctx.fillStyle = weatherId === "snow" || weatherId === "night" ? "#1d4a38" : "#256b45";
    for (let i = 0; i < 3; i++) {
      const tw = w * (0.95 - i * 0.24);
      const ty = y - h * (0.18 + i * 0.26);
      ctx.beginPath();
      ctx.moveTo(x - tw / 2, ty);
      ctx.lineTo(x, ty - h * 0.34);
      ctx.lineTo(x + tw / 2, ty);
      ctx.closePath();
      ctx.fill();
    }
    if (weatherId === "snow") {
      ctx.fillStyle = "rgba(255,255,255,0.75)";
      ctx.beginPath();
      ctx.moveTo(x - w * 0.16, y - h * 0.86);
      ctx.lineTo(x, y - h * 1.02);
      ctx.lineTo(x + w * 0.16, y - h * 0.86);
      ctx.closePath();
      ctx.fill();
    }
  } else if (kind === "broadleaf") {
    ctx.fillStyle = "#4c3826";
    ctx.fillRect(x - w * 0.06, y - h * 0.4, w * 0.12, h * 0.4);
    ctx.fillStyle = "#2f7d3c";
    for (const [ox, oy, r] of [[-0.24, 0.62, 0.34], [0.2, 0.7, 0.38], [0, 0.88, 0.34]]) {
      ctx.beginPath();
      ctx.arc(x + ox * w, y - oy * h, r * w, 0, 6.2832);
      ctx.fill();
    }
    ctx.fillStyle = "#3f9c4e";
    ctx.beginPath();
    ctx.arc(x - w * 0.08, y - h * 0.78, w * 0.2, 0, 6.2832);
    ctx.fill();
  } else if (kind === "cactus") {
    ctx.fillStyle = "#3d8b57";
    roundRect(ctx, x - w * 0.1, y - h * 0.85, w * 0.2, h * 0.85, w * 0.09);
    ctx.fill();
    roundRect(ctx, x - w * 0.34, y - h * 0.62, w * 0.14, h * 0.34, w * 0.06);
    ctx.fill();
    roundRect(ctx, x + w * 0.2, y - h * 0.7, w * 0.14, h * 0.4, w * 0.06);
    ctx.fill();
    ctx.fillRect(x - w * 0.34, y - h * 0.36, w * 0.26, w * 0.12);
    ctx.fillRect(x + w * 0.08, y - h * 0.38, w * 0.26, w * 0.12);
  } else if (kind === "rock") {
    ctx.fillStyle = "#8a7f74";
    ctx.beginPath();
    ctx.moveTo(x - w * 0.5, y);
    ctx.lineTo(x - w * 0.3, y - h * 0.5);
    ctx.lineTo(x + w * 0.05, y - h * 0.72);
    ctx.lineTo(x + w * 0.42, y - h * 0.4);
    ctx.lineTo(x + w * 0.5, y);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#a2988c";
    ctx.beginPath();
    ctx.moveTo(x - w * 0.3, y - h * 0.5);
    ctx.lineTo(x + w * 0.05, y - h * 0.72);
    ctx.lineTo(x + w * 0.1, y - h * 0.3);
    ctx.lineTo(x - w * 0.18, y - h * 0.24);
    ctx.closePath();
    ctx.fill();
  } else if (kind === "mesa" || kind === "dune") {
    ctx.fillStyle = kind === "mesa" ? "#b07a4e" : "#e3bd7d";
    ctx.beginPath();
    ctx.moveTo(x - w * 0.7, y);
    ctx.lineTo(x - w * 0.42, y - h * 0.55);
    ctx.lineTo(x + w * 0.42, y - h * 0.55);
    ctx.lineTo(x + w * 0.7, y);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "rgba(0,0,0,0.14)";
    ctx.fillRect(x - w * 0.5, y - h * 0.3, w * 1.0, h * 0.07);
  } else if (kind === "arch") {
    ctx.strokeStyle = "#a5713f";
    ctx.lineWidth = Math.max(3, w * 0.16);
    ctx.beginPath();
    ctx.arc(x, y, w * 0.42, Math.PI, 0);
    ctx.stroke();
  } else if (kind === "sign") {
    ctx.fillStyle = "#39414f";
    ctx.fillRect(x - 2, y - h * 0.62, 4, h * 0.62);
    ctx.fillStyle = "#f4f6f9";
    roundRect(ctx, x - w * 0.3, y - h * 0.95, w * 0.6, h * 0.34, 3);
    ctx.fill();
    ctx.strokeStyle = "#c93b3b";
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = "#c93b3b";
    ctx.beginPath();
    const dir = v > 0.5 ? 1 : -1;
    ctx.moveTo(x - dir * w * 0.16, y - h * 0.85);
    ctx.lineTo(x + dir * w * 0.16, y - h * 0.78);
    ctx.lineTo(x - dir * w * 0.16, y - h * 0.71);
    ctx.closePath();
    ctx.fill();
  } else if (kind === "grandstand") {
    ctx.fillStyle = "#5b6a7d";
    ctx.fillRect(x - w * 0.55, y - h * 0.62, w * 1.1, h * 0.62);
    ctx.fillStyle = "#39465a";
    ctx.fillRect(x - w * 0.62, y - h * 0.78, w * 1.24, h * 0.12);
    const crowd = ["#ff5470", "#ffd23f", "#38e1ff", "#f2f5f9", "#7dff8a"];
    for (let row = 0; row < 4; row++) {
      for (let col = 0; col < 12; col++) {
        ctx.fillStyle = crowd[(seed + row * 12 + col) % crowd.length];
        ctx.fillRect(x - w * 0.5 + col * w * 0.085, y - h * 0.56 + row * h * 0.12, w * 0.055, h * 0.07);
      }
    }
  } else if (kind === "lighthouse") {
    ctx.fillStyle = "#eef2f6";
    ctx.beginPath();
    ctx.moveTo(x - w * 0.2, y);
    ctx.lineTo(x - w * 0.13, y - h * 0.95);
    ctx.lineTo(x + w * 0.13, y - h * 0.95);
    ctx.lineTo(x + w * 0.2, y);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#c93b3b";
    ctx.fillRect(x - w * 0.17, y - h * 0.68, w * 0.34, h * 0.14);
    ctx.fillRect(x - w * 0.15, y - h * 0.38, w * 0.3, h * 0.14);
    ctx.fillStyle = "#22304a";
    ctx.fillRect(x - w * 0.16, y - h * 1.08, w * 0.32, h * 0.13);
    ctx.fillStyle = "#ffe98a";
    ctx.beginPath();
    ctx.arc(x, y - h * 1.01, w * 0.07, 0, 6.2832);
    ctx.fill();
  } else if (kind === "tower") {
    const bh = h * (1.1 + v * 0.7);
    ctx.fillStyle = "#131c2e";
    ctx.fillRect(x - w * 0.34, y - bh, w * 0.68, bh);
    ctx.fillStyle = "rgba(255,220,130,0.9)";
    for (let wy = 0; wy < 7; wy++) {
      for (let wx = 0; wx < 3; wx++) {
        if ((seed + wy * 3 + wx) % 3 !== 0) ctx.fillRect(x - w * 0.24 + wx * w * 0.19, y - bh + 8 + wy * bh * 0.12, w * 0.1, bh * 0.06);
      }
    }
  } else if (kind === "neon-sign") {
    ctx.fillStyle = "#1a2233";
    ctx.fillRect(x - 2, y - h * 0.55, 4, h * 0.55);
    const color = NEON_COLORS[seed % NEON_COLORS.length];
    ctx.fillStyle = "#0b1220";
    roundRect(ctx, x - w * 0.42, y - h * 1.0, w * 0.84, h * 0.42, 4);
    ctx.fill();
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = color;
    ctx.shadowColor = color;
    ctx.shadowBlur = night ? 12 : 4;
    ctx.font = "bold " + Math.max(8, w * 0.16) + "px Arial, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(NEON_WORDS[seed % NEON_WORDS.length], x, y - h * 0.72);
    ctx.shadowBlur = 0;
    ctx.textAlign = "left";
  } else if (kind === "billboard") {
    ctx.fillStyle = "#39414f";
    ctx.fillRect(x - w * 0.04, y - h * 0.5, w * 0.08, h * 0.5);
    ctx.fillStyle = "#f7f3e8";
    roundRect(ctx, x - w * 0.5, y - h * 0.95, w * 1.0, h * 0.46, 3);
    ctx.fill();
    ctx.fillStyle = "#173a5e";
    ctx.font = "bold " + Math.max(7, w * 0.115) + "px Arial, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("APEX GHOST GP", x, y - h * 0.66);
    ctx.textAlign = "left";
  } else if (kind === "lamp") {
    ctx.strokeStyle = "#2c3542";
    ctx.lineWidth = Math.max(2, w * 0.05);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x, y - h * 0.85);
    ctx.lineTo(x + w * 0.24, y - h * 0.85);
    ctx.stroke();
    ctx.fillStyle = night ? "#ffe9a8" : "#dfe7f0";
    if (night) { ctx.shadowColor = "#ffe9a8"; ctx.shadowBlur = 14; }
    ctx.beginPath();
    ctx.arc(x + w * 0.24, y - h * 0.83, w * 0.07, 0, 6.2832);
    ctx.fill();
    ctx.shadowBlur = 0;
  } else if (kind === "chalet") {
    ctx.fillStyle = "#6d4c33";
    ctx.fillRect(x - w * 0.36, y - h * 0.42, w * 0.72, h * 0.42);
    ctx.fillStyle = "#4a3222";
    ctx.beginPath();
    ctx.moveTo(x - w * 0.46, y - h * 0.42);
    ctx.lineTo(x, y - h * 0.72);
    ctx.lineTo(x + w * 0.46, y - h * 0.42);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.moveTo(x - w * 0.46, y - h * 0.42);
    ctx.lineTo(x, y - h * 0.72);
    ctx.lineTo(x + w * 0.46, y - h * 0.42);
    ctx.lineTo(x + w * 0.3, y - h * 0.42);
    ctx.lineTo(x, y - h * 0.6);
    ctx.lineTo(x - w * 0.3, y - h * 0.42);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#ffd98a";
    ctx.fillRect(x - w * 0.08, y - h * 0.3, w * 0.16, h * 0.16);
  } else if (kind === "vine-post") {
    ctx.fillStyle = "#4c3826";
    ctx.fillRect(x - 2, y - h * 0.7, 4, h * 0.7);
    ctx.strokeStyle = "#2f7d3c";
    ctx.lineWidth = Math.max(2, w * 0.05);
    ctx.beginPath();
    ctx.moveTo(x, y - h * 0.7);
    ctx.quadraticCurveTo(x + w * 0.3, y - h * 0.5, x + w * 0.18, y - h * 0.2);
    ctx.stroke();
    ctx.fillStyle = "#3f9c4e";
    ctx.beginPath();
    ctx.arc(x + w * 0.16, y - h * 0.62, w * 0.14, 0, 6.2832);
    ctx.fill();
  } else if (kind === "waterfall") {
    ctx.fillStyle = "#5d6b73";
    ctx.beginPath();
    ctx.moveTo(x - w * 0.5, y);
    ctx.lineTo(x - w * 0.34, y - h * 0.95);
    ctx.lineTo(x + w * 0.34, y - h * 0.95);
    ctx.lineTo(x + w * 0.5, y);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "rgba(190,230,255,0.9)";
    ctx.fillRect(x - w * 0.11, y - h * 0.95, w * 0.22, h * 0.95);
    ctx.fillStyle = "rgba(255,255,255,0.7)";
    ctx.beginPath();
    ctx.ellipse(x, y - 3, w * 0.3, h * 0.06, 0, 0, 6.2832);
    ctx.fill();
  } else if (kind === "crane") {
    ctx.strokeStyle = "#31435c";
    ctx.lineWidth = Math.max(3, w * 0.07);
    ctx.beginPath();
    ctx.moveTo(x - w * 0.3, y);
    ctx.lineTo(x - w * 0.3, y - h * 1.05);
    ctx.lineTo(x + w * 0.55, y - h * 1.05);
    ctx.moveTo(x - w * 0.3, y - h * 1.05);
    ctx.lineTo(x + w * 0.1, y - h * 0.55);
    ctx.stroke();
    ctx.lineWidth = Math.max(1.5, w * 0.03);
    ctx.beginPath();
    ctx.moveTo(x + w * 0.4, y - h * 1.05);
    ctx.lineTo(x + w * 0.4, y - h * 0.62);
    ctx.stroke();
    ctx.fillStyle = "#c96a3b";
    ctx.fillRect(x + w * 0.28, y - h * 0.62, w * 0.24, h * 0.14);
  } else if (kind === "container") {
    const colors = ["#c95d3b", "#3b7dc9", "#4caf7d", "#c9a13b"];
    for (let i = 0; i < 3; i++) {
      ctx.fillStyle = colors[(seed + i) % colors.length];
      ctx.fillRect(x - w * 0.42, y - h * 0.24 * (i + 1), w * 0.84, h * 0.22);
      ctx.fillStyle = "rgba(0,0,0,0.18)";
      ctx.fillRect(x - w * 0.42, y - h * 0.24 * (i + 1), w * 0.84, 3);
    }
  } else if (kind === "ice-spike") {
    ctx.fillStyle = "rgba(190,230,255,0.92)";
    for (const [ox, hh] of [[-0.2, 0.6], [0, 0.95], [0.2, 0.5]]) {
      ctx.beginPath();
      ctx.moveTo(x + ox * w - w * 0.11, y);
      ctx.lineTo(x + ox * w, y - h * hh);
      ctx.lineTo(x + ox * w + w * 0.11, y);
      ctx.closePath();
      ctx.fill();
    }
  }
  ctx.restore();
}

const OBJECT_WIDTHS = {
  palm: 900, pine: 760, broadleaf: 980, cactus: 560, rock: 820, mesa: 2200,
  dune: 2000, arch: 1500, sign: 520, grandstand: 2600, lighthouse: 900,
  tower: 1500, "neon-sign": 980, billboard: 1500, lamp: 420, chalet: 1100,
  "vine-post": 520, waterfall: 1400, crane: 1900, container: 1300, "ice-spike": 760,
};

// ---- the race frame ----------------------------------------------------------

function segmentIndexAt(race, z) {
  const wrapped = ((z % race.trackLen) + race.trackLen) % race.trackLen;
  return Math.floor(wrapped / SEGMENT_LENGTH) % race.segments.length;
}

function drawGantry(ctx, seg, weatherId) {
  const p1 = seg.p1.screen;
  if (p1.w < 60) return;
  const postW = Math.max(4, p1.w * 0.05);
  const topY = p1.y - p1.w * 1.05;
  ctx.fillStyle = "#232b38";
  ctx.fillRect(p1.x - p1.w * 1.12 - postW / 2, topY, postW, p1.y - topY);
  ctx.fillRect(p1.x + p1.w * 1.12 - postW / 2, topY, postW, p1.y - topY);
  ctx.fillStyle = "#101c30";
  ctx.fillRect(p1.x - p1.w * 1.16, topY - p1.w * 0.20, p1.w * 2.32, p1.w * 0.20);
  ctx.strokeStyle = "#38e1ff";
  ctx.lineWidth = Math.max(1.5, p1.w * 0.012);
  ctx.strokeRect(p1.x - p1.w * 1.16, topY - p1.w * 0.20, p1.w * 2.32, p1.w * 0.20);
  ctx.fillStyle = "#ffffff";
  ctx.font = "bold " + Math.max(9, p1.w * 0.13) + "px Arial, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("APEX GHOST GP", p1.x, topY - p1.w * 0.065);
  ctx.textAlign = "left";
  // Chequered flags on the posts.
  for (const side of [-1, 1]) {
    const fx = p1.x + side * p1.w * 1.12;
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 4; c++) {
        ctx.fillStyle = (r + c) % 2 ? "#14181f" : "#f2f5f9";
        ctx.fillRect(fx + (side > 0 ? c : -c - 1) * p1.w * 0.05, topY - p1.w * 0.20 + r * p1.w * 0.045, p1.w * 0.05, p1.w * 0.045);
      }
    }
  }
}

function drawBrakingBoard(ctx, seg) {
  const p1 = seg.p1.screen;
  if (p1.w < 26) return;
  const labels = { 3: "300", 2: "200", 1: "100" };
  const bw = p1.w * 0.34;
  const bh = bw * 0.62;
  const bx = p1.x + p1.w * 1.28;
  const by = p1.y;
  ctx.fillStyle = "#39414f";
  ctx.fillRect(bx - 2, by - bh * 1.5, 4, bh * 1.5);
  ctx.fillStyle = "#f4f6f9";
  roundRect(ctx, bx - bw / 2, by - bh * 2.1, bw, bh, 3);
  ctx.fill();
  ctx.strokeStyle = "#c93b3b";
  ctx.lineWidth = Math.max(1.5, bw * 0.05);
  ctx.stroke();
  ctx.fillStyle = "#14181f";
  ctx.font = "bold " + Math.max(8, bw * 0.42) + "px Arial, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText(labels[seg.board] || "", bx, by - bh * 1.62);
  ctx.textAlign = "left";
}

export function renderRace(ctx, race, fx, view, ui, dt) {
  if (!view.projReady) {
    prepareProjection(race);
    view.projReady = true;
  }
  view.time += dt;
  const player = race.player;
  const weather = race.weather;
  const speedRatio = clamp(player.speed / 12000, 0, 1.25);
  const depth = 0.84 - speedRatio * 0.05 - (player.nitroActive ? 0.045 : 0);
  // Camera position wraps inside the lap: segment world z is per-lap, so
  // an unwrapped progress would put every segment behind the camera on
  // lap two and beyond.
  const position = ((player.progress - PLAYER_Z) % race.trackLen + race.trackLen) % race.trackLen;
  const segments = race.segments;
  const baseIndex = segmentIndexAt(race, position);
  const baseSegment = segments[baseIndex];
  const basePercent = (((position % SEGMENT_LENGTH) + SEGMENT_LENGTH) % SEGMENT_LENGTH) / SEGMENT_LENGTH;
  const playerSegIndex = segmentIndexAt(race, player.progress);
  const playerSegment = segments[playerSegIndex];
  const playerPercent = (((player.progress % SEGMENT_LENGTH) + SEGMENT_LENGTH) % SEGMENT_LENGTH) / SEGMENT_LENGTH;
  const playerY = playerSegment.p1.world.y + (playerSegment.p2.world.y - playerSegment.p1.world.y) * playerPercent;

  view.skyOffset += baseSegment.curve * speedRatio * dt * 0.55;
  view.hillOffset += baseSegment.curve * speedRatio * dt * 0.9;

  drawSky(ctx, weather, race.track.theme, view);

  const drawDistance = weather.drawSegments;
  const fogDensity = FOG_DENSITY[weather.id] || 0;
  let maxY = VIEW_H;
  let xAccum = 0;
  let dxAccum = -(baseSegment.curve * basePercent);
  const drawn = [];
  for (let n = 0; n < drawDistance; n++) {
    const seg = segments[(baseIndex + n) % segments.length];
    seg.looped = seg.index < baseIndex;
    seg.fog = fogDensity === 0 ? 0 : 1 - Math.exp(-fogDensity * Math.pow(n / drawDistance, 2) * 2.2);
    seg.fogColor = weather.fog.replace(/[\d.]+\)$/, "1)");
    seg.clip = maxY;
    const camZ = position - (seg.looped ? race.trackLen : 0);
    projectPoint(seg.p1, player.x * ROAD_W - xAccum, CAMERA_HEIGHT + playerY, camZ, depth);
    projectPoint(seg.p2, player.x * ROAD_W - xAccum - dxAccum, CAMERA_HEIGHT + playerY, camZ, depth);
    xAccum += dxAccum;
    dxAccum += seg.curve;
    if (seg.p1.camera.z <= depth || seg.p2.screen.y >= seg.p1.screen.y || seg.p2.screen.y >= maxY) continue;
    renderSegment(ctx, seg, race.track.theme, weather.id);
    drawn.push(seg);
    maxY = seg.p1.screen.y;
  }

  // Cars grouped by segment for the back-to-front sprite pass.
  const carsBySegment = new Map();
  for (const car of race.cars) {
    if (car.isPlayer || car.eliminated) continue;
    const idx = segmentIndexAt(race, car.progress);
    if (!carsBySegment.has(idx)) carsBySegment.set(idx, []);
    carsBySegment.get(idx).push(car);
  }
  const ghost = race.ghost;
  let ghostSegIndex = -1;
  if (ghost.active) {
    const lapIndex = Math.max(0, Math.floor(player.progress / race.trackLen));
    const ghostProgress = lapIndex * race.trackLen + ghost.dist;
    ghostSegIndex = segmentIndexAt(race, ghostProgress);
  }

  for (let n = drawn.length - 1; n >= 0; n--) {
    const seg = drawn[n];
    const p1 = seg.p1.screen;
    // Roadside objects.
    for (const obj of seg.objects) {
      const scale = seg.p1.screen.scale;
      const spriteX = p1.x + scale * obj.side * obj.offset * ROAD_W * VIEW_W / 2;
      const spriteW = (OBJECT_WIDTHS[obj.kind] || 800) * scale * VIEW_W / 2;
      if (spriteW < 3) continue;
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, VIEW_W, seg.clip);
      ctx.clip();
      drawObject(ctx, obj.kind, spriteX, p1.y, spriteW, obj.seed, weather.id, view.time);
      ctx.restore();
    }
    if (seg.board) drawBrakingBoard(ctx, seg);
    if (seg.index === 0) drawGantry(ctx, seg, weather.id);
    // Ghost rival.
    if (ghost.active && seg.index === ghostSegIndex && Math.abs(ghost.dz) < drawDistance * SEGMENT_LENGTH) {
      const scale = seg.p1.screen.scale;
      const gx = p1.x + scale * ghost.x * ROAD_W * VIEW_W / 2;
      const gw = CAR_WORLD_W * scale * VIEW_W / 2;
      if (gw > 8) {
        ctx.save();
        ctx.beginPath();
        ctx.rect(0, 0, VIEW_W, seg.clip);
        ctx.clip();
        drawCarSprite(ctx, gx, p1.y, gw, player, { ghost: true, time: view.time });
        ctx.restore();
        if (gw > 44) drawCarLabel(ctx, gx, p1.y - gw * 0.62, "GHOST " + formatDelta(ghost.delta), "ghost", gw);
      }
    }
    // Rival cars.
    const segCars = carsBySegment.get(seg.index);
    if (segCars) {
      const scale = seg.p1.screen.scale;
      for (const car of segCars) {
        const carX = p1.x + scale * car.x * ROAD_W * VIEW_W / 2;
        const carW = CAR_WORLD_W * scale * VIEW_W / 2;
        if (carW < 6) continue;
        ctx.save();
        ctx.beginPath();
        ctx.rect(0, 0, VIEW_W, seg.clip);
        ctx.clip();
        drawCarSprite(ctx, carX, p1.y, carW, car, {
          braking: car.braking, nitro: car.nitroActive,
          angle: car.drifting ? car.driftAngle * 0.3 : 0, time: view.time,
        });
        ctx.restore();
        if (car.drifting && carW > 30) emitCarSmoke(fx, carX, p1.y, carW);
        if (carW > 40) {
          drawCarLabel(ctx, carX, p1.y - carW * 0.64, "P" + car.position + " " + car.name.split(" ")[0].toUpperCase(), "rival", carW);
        }
      }
    }
  }

  // Night headlights + weather tint.
  if (weather.id === "night") {
    ctx.fillStyle = "rgba(4,8,20,0.20)";
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    const beam = ctx.createRadialGradient(VIEW_W / 2, VIEW_H * 0.78, 40, VIEW_W / 2, VIEW_H * 0.55, 520);
    beam.addColorStop(0, "rgba(255,244,190,0.20)");
    beam.addColorStop(1, "rgba(255,244,190,0)");
    ctx.fillStyle = beam;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  } else if (weather.light < 1) {
    ctx.fillStyle = "rgba(10,14,24," + ((1 - weather.light) * 0.55).toFixed(3) + ")";
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  }
  if (weather.id === "fog") {
    const fogGrad = ctx.createLinearGradient(0, VIEW_H * 0.3, 0, VIEW_H);
    fogGrad.addColorStop(0, "rgba(201,212,210,0.42)");
    fogGrad.addColorStop(1, "rgba(201,212,210,0.05)");
    ctx.fillStyle = fogGrad;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  }

  drawPlayerCar(ctx, race, fx, view, depth);
  drawEffects(ctx, fx, VIEW_W, VIEW_H);
  drawSpeedLines(ctx, VIEW_W, VIEW_H, player.nitroActive ? 1 : clamp(speedRatio - 0.72, 0, 0.6), view.time);
  drawHud(ctx, race, view, ui);
}

function emitCarSmoke(fx, x, y, w) {
  // Rival drift smoke reuses the shared emitter through a tiny shim:
  // spawn two puffs at the rear wheels.
  const rng = fx.rng;
  for (let i = 0; i < 2; i++) {
    if (fx.particles.length >= 420) fx.particles.shift();
    fx.particles.push({
      kind: "smoke", x: x + (i === 0 ? -1 : 1) * w * 0.34 + (rng() - 0.5) * 10, y: y - 4,
      vx: (rng() - 0.5) * 40, vy: -24 - rng() * 36,
      life: 0.6 + rng() * 0.5, age: 0, size: 8 + rng() * 12,
    });
  }
}

function drawPlayerCar(ctx, race, fx, view, depth) {
  const player = race.player;
  const scale = depth / PLAYER_Z;
  const w = CAR_WORLD_W * scale * VIEW_W / 2;
  const speedRatio = clamp(player.speed / 12000, 0, 1.25);
  const bounce = Math.sin(view.time * 34) * speedRatio * 2.2 + (player.offroad && player.speed > 600 ? Math.sin(view.time * 61) * 3.4 : 0);
  view.playerVisualX += ((uiSteerOf(race)) * 20 - view.playerVisualX) * 0.18;
  const x = VIEW_W / 2 + view.playerVisualX;
  const y = VIEW_H - 6 + bounce;
  if (player.drifting) {
    emitCarSmoke(fx, x, y - 4, w);
    emitCarSmoke(fx, x, y - 4, w);
  }
  if (player.scraping) {
    fx.particles.push({
      kind: "spark", x: x + (player.x > 0 ? 1 : -1) * w * 0.5, y: y - w * 0.2,
      vx: (player.x > 0 ? -1 : 1) * 160, vy: -120, life: 0.3, age: 0, size: 3,
    });
  }
  if ((race.weather.id === "rain" || race.weather.id === "snow") && player.speed > 3000) {
    fx.particles.push({
      kind: "spray", x: x + (fx.rng() - 0.5) * w * 0.7, y: y - 2,
      vx: (fx.rng() - 0.5) * 70, vy: -70 - fx.rng() * 80,
      life: 0.45, age: 0, size: 9 + fx.rng() * 10,
    });
  }
  drawCarSprite(ctx, x, y, w, player, {
    braking: player.braking, nitro: player.nitroActive,
    angle: player.drifting ? player.driftAngle * 0.32 : view.playerVisualX * 0.0012,
    time: view.time,
  });
}

function uiSteerOf(race) {
  return race._lastSteer || 0;
}

// ---- HUD ---------------------------------------------------------------------

function drawMinimap(ctx, race, view, x, y, w, h) {
  if (!view.mapCache.has(race.track.id)) {
    view.mapCache.set(race.track.id, buildMapPoints(race.segments));
  }
  const points = view.mapCache.get(race.track.id);
  ctx.strokeStyle = "rgba(255,255,255,0.85)";
  ctx.lineWidth = 3;
  ctx.beginPath();
  points.forEach((p, i) => {
    const px = x + p.x * w;
    const py = y + p.y * h;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  });
  ctx.closePath();
  ctx.stroke();
  // Start tick.
  ctx.fillStyle = "#ffd23f";
  ctx.fillRect(x + points[0].x * w - 3, y + points[0].y * h - 3, 6, 6);
  const dot = (progress, color, r) => {
    const frac = ((progress % race.trackLen) + race.trackLen) % race.trackLen / race.trackLen;
    const idx = Math.min(points.length - 1, Math.floor(frac * points.length));
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x + points[idx].x * w, y + points[idx].y * h, r, 0, 6.2832);
    ctx.fill();
  };
  for (const car of race.cars) {
    if (!car.isPlayer && !car.eliminated) dot(car.progress, car.color, 3);
  }
  if (race.ghost.active) {
    const lapIndex = Math.max(0, Math.floor(race.player.progress / race.trackLen));
    dot(lapIndex * race.trackLen + race.ghost.dist, "#57e6ff", 3.4);
  }
  dot(race.player.progress, "#ffffff", 4.2);
}

function drawHud(ctx, race, view, ui) {
  const player = race.player;
  const lapShown = clamp(Math.floor(player.progress / race.trackLen) + 1, 1, race.laps);
  ctx.textBaseline = "alphabetic";

  // Top-left: lap and times.
  drawPanel(ctx, 12, 10, 308, 100);
  ctx.fillStyle = "#ffffff";
  ctx.font = "bold 32px Arial, sans-serif";
  ctx.fillText(race.mode === "tt" ? "TIME TRIAL" : "LAP " + lapShown + "/" + race.laps, 26, 48);
  ctx.font = "bold 21px 'Courier New', monospace";
  ctx.fillText("TIME " + formatTime(race.time), 26, 78);
  ctx.font = "15px Arial, sans-serif";
  ctx.fillStyle = "#bcd7f2";
  const bestText = race.bestLap !== null ? "BEST " + formatTime(race.bestLap) : "BEST --:--.---";
  const lastText = race.lapTimes.length > 0 ? "LAST " + formatTime(race.lapTimes[race.lapTimes.length - 1]) : "LAST --:--.---";
  ctx.fillText(bestText + "   " + lastText, 26, 100);

  // Top-right: position and standings tower.
  drawPanel(ctx, VIEW_W - 224, 10, 212, 62);
  ctx.fillStyle = "#ffffff";
  ctx.font = "bold 40px Arial, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText(race.mode === "tt" ? "TRIAL" : race.mode === "drift" ? "DRIFT" : "POS " + player.position + "/12", VIEW_W - 118, 56);
  ctx.textAlign = "left";
  if (race.mode === "gp" || race.mode === "knockout") {
    const towerY = 80;
    drawPanel(ctx, VIEW_W - 224, towerY, 212, 12 * 19 + 12);
    ctx.font = "13px Arial, sans-serif";
    race.standings.forEach((row, i) => {
      const ry = towerY + 24 + i * 19;
      if (row.isPlayer) {
        ctx.fillStyle = "rgba(56,225,255,0.22)";
        ctx.fillRect(VIEW_W - 220, ry - 13, 204, 17);
      }
      ctx.fillStyle = row.eliminated ? "#7d8794" : "#ffffff";
      ctx.fillText(String(row.position).padStart(2, " "), VIEW_W - 214, ry);
      ctx.fillText(row.isPlayer ? "YOU" : row.name.split(" ")[0].toUpperCase(), VIEW_W - 186, ry);
      ctx.textAlign = "right";
      const gap = row.isPlayer ? "—" : row.eliminated ? "OUT" : (row.gapSeconds > 0 ? "+" + row.gapSeconds.toFixed(1) : row.gapSeconds.toFixed(1));
      ctx.fillText(gap, VIEW_W - 22, ry);
      ctx.textAlign = "left";
    });
  }

  // Bottom-right: speed and nitro.
  drawPanel(ctx, VIEW_W - 276, VIEW_H - 156, 264, 144);
  ctx.fillStyle = player.nitroActive ? "#57e6ff" : "#ffffff";
  ctx.font = "bold 74px Arial, sans-serif";
  ctx.textAlign = "right";
  ctx.fillText(String(speedToKmh(player.speed)), VIEW_W - 92, VIEW_H - 66);
  ctx.font = "bold 20px Arial, sans-serif";
  ctx.fillText("km/h", VIEW_W - 26, VIEW_H - 66);
  ctx.textAlign = "left";
  ctx.font = "bold 14px Arial, sans-serif";
  ctx.fillStyle = "#bcd7f2";
  ctx.fillText(player.nitroActive ? "NITRO!" : "NITRO", VIEW_W - 258, VIEW_H - 42);
  ctx.fillStyle = "rgba(255,255,255,0.16)";
  roundRect(ctx, VIEW_W - 258, VIEW_H - 36, 228, 15, 7);
  ctx.fill();
  const nitroGrad = ctx.createLinearGradient(VIEW_W - 258, 0, VIEW_W - 30, 0);
  nitroGrad.addColorStop(0, "#2f7dff");
  nitroGrad.addColorStop(1, "#57e6ff");
  ctx.fillStyle = nitroGrad;
  if (player.meter > 1) {
    roundRect(ctx, VIEW_W - 258, VIEW_H - 36, 228 * player.meter / 100, 15, 7);
    ctx.fill();
  }

  // Bottom-left: minimap, weather, ghost delta.
  drawPanel(ctx, 12, VIEW_H - 204, 232, 192);
  drawMinimap(ctx, race, view, 26, VIEW_H - 196, 204, 118);
  ctx.font = "bold 13px Arial, sans-serif";
  ctx.fillStyle = "#bcd7f2";
  ctx.fillText(race.weather.name.toUpperCase() + " · GRIP " + Math.round(race.weather.grip * 100) + "%", 24, VIEW_H - 58);
  const ghost = race.ghost;
  ctx.font = "bold 19px Arial, sans-serif";
  if (ghost.active) {
    ctx.fillStyle = ghost.delta <= 0 ? "#5dff8a" : "#ff7d6b";
    ctx.fillText("GHOST " + formatDelta(ghost.delta), 24, VIEW_H - 30);
    ctx.font = "11px Arial, sans-serif";
    ctx.fillStyle = "#8fb6d9";
    ctx.textAlign = "right";
    ctx.fillText(ghost.source === "house" ? "HOUSE " + formatTime(ghost.lapTime) : "YOUR BEST LAP", 232, VIEW_H - 30);
    ctx.textAlign = "left";
  } else {
    ctx.fillStyle = "#8fb6d9";
    ctx.fillText(race.mode === "tt" ? "GHOST READY" : "GHOST FROM LAP 2", 24, VIEW_H - 30);
  }

  // Mode extras.
  if (race.mode === "drift" || race.drift.chain > 1) {
    ctx.textAlign = "center";
    ctx.fillStyle = "#ffd23f";
    ctx.font = "bold 34px Arial, sans-serif";
    ctx.fillText("DRIFT " + race.stats.driftScore.toLocaleString("en-US") + "  ×" + race.drift.chain, VIEW_W / 2, 52);
    ctx.textAlign = "left";
  }
  if (race.mode === "knockout" && race.phase === "racing") {
    const alive = race.cars.filter((car) => !car.eliminated).length;
    ctx.textAlign = "center";
    ctx.fillStyle = race.knockout.timer < 3 ? "#ff7d6b" : "#ffffff";
    ctx.font = "bold 24px Arial, sans-serif";
    ctx.fillText("KNOCKOUT " + Math.ceil(race.knockout.timer) + "s · " + alive + " LEFT", VIEW_W / 2, 86);
    ctx.textAlign = "left";
  }
  if (player.slipstream && race.phase === "racing") {
    ctx.textAlign = "center";
    ctx.fillStyle = "#57e6ff";
    ctx.font = "bold 20px Arial, sans-serif";
    ctx.fillText("SLIPSTREAM", VIEW_W / 2, VIEW_H - 196);
    ctx.textAlign = "left";
  }
  if (race.mode === "tt") {
    ctx.textAlign = "center";
    ctx.font = "bold 17px Arial, sans-serif";
    ctx.fillStyle = "#ffd23f";
    ctx.fillText("GOLD " + formatTime(race.track.gold) + " · SILVER " + formatTime(race.track.silver) + " · BRONZE " + formatTime(race.track.bronze), VIEW_W / 2, 84);
    ctx.textAlign = "left";
  }

  // Countdown lights.
  if (race.phase === "countdown") {
    const lit = race.countdownStep;
    for (let i = 0; i < 3; i++) {
      ctx.fillStyle = i < lit ? "#ff3040" : "rgba(255,255,255,0.18)";
      ctx.beginPath();
      ctx.arc(VIEW_W / 2 - 56 + i * 56, 150, 21, 0, 6.2832);
      ctx.fill();
      ctx.strokeStyle = "#10141c";
      ctx.lineWidth = 3;
      ctx.stroke();
    }
    ctx.textAlign = "center";
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 26px Arial, sans-serif";
    ctx.fillText(race.track.name.toUpperCase() + " · " + race.weather.name.toUpperCase(), VIEW_W / 2, 205);
    ctx.font = "17px Arial, sans-serif";
    ctx.fillStyle = "#bcd7f2";
    ctx.fillText("↑ drive · ←→ steer · SHIFT drift · SPACE nitro", VIEW_W / 2, 232);
    ctx.textAlign = "left";
  }

  // Banner and popups (owned by main).
  if (ui && ui.banner && ui.banner.t < ui.banner.dur) {
    const fade = clamp(1 - Math.max(0, ui.banner.t - ui.banner.dur + 0.4) / 0.4, 0, 1);
    ctx.save();
    ctx.globalAlpha = fade;
    ctx.textAlign = "center";
    ctx.font = "bold 52px Arial, sans-serif";
    ctx.fillStyle = ui.banner.color || "#ffffff";
    ctx.strokeStyle = "rgba(5,10,18,0.85)";
    ctx.lineWidth = 7;
    ctx.strokeText(ui.banner.text, VIEW_W / 2, 150);
    ctx.fillText(ui.banner.text, VIEW_W / 2, 150);
    if (ui.banner.sub) {
      ctx.font = "bold 21px Arial, sans-serif";
      ctx.fillStyle = "#dceeff";
      ctx.strokeText(ui.banner.sub, VIEW_W / 2, 182);
      ctx.fillText(ui.banner.sub, VIEW_W / 2, 182);
    }
    ctx.restore();
    ctx.textAlign = "left";
  }
  if (ui && ui.popups) {
    ctx.textAlign = "center";
    ui.popups.forEach((popup, i) => {
      ctx.save();
      ctx.globalAlpha = clamp(1 - popup.t / 1.6, 0, 1);
      ctx.font = "bold 21px Arial, sans-serif";
      ctx.fillStyle = popup.color || "#ffd23f";
      ctx.fillText(popup.text, VIEW_W / 2, VIEW_H - 238 - i * 26 - popup.t * 14);
      ctx.restore();
    });
    ctx.textAlign = "left";
  }
}
