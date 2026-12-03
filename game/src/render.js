// Canvas renderer: pseudo-3D road, sky/ridges, objects, twelve car
// silhouettes, ghost, particles, HUD (tower, minimap, speed, nitro,
// tyre window, brake heat, start lights, photo-finish banner).

import { clamp, formatTime, formatDelta } from "./random.js";
import { SEGMENT_LENGTH, RUMBLE_LENGTH, THEME_GROUND, buildMapPoints } from "./tracks.js";
import { speedToKmh, tyreState, tyreWindow } from "./race.js";
import { drawEffects, drawSpeedLines, emitDriftSmoke, emitNitroFlame, emitSpray, emitSparks } from "./effects.js";

export const VIEW_W = 1280;
export const VIEW_H = 720;
const CAMERA_HEIGHT = 1050;
const ROAD_W = 2100;
const CAR_WORLD_W = 650;
const PLAYER_Z = 882;
const DEPTH = 0.84;

export function createView(seed) {
  return { seed: seed || 7, time: 0, shake: 0, mapCache: new Map() };
}

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.arcTo(x + w, y, x + w, y + r, r);
  ctx.lineTo(x + w, y + h - r);
  ctx.arcTo(x + w, y + h, x + w - r, y + h, r);
  ctx.lineTo(x + r, y + h);
  ctx.arcTo(x, y + h, x, y + h - r, r);
  ctx.lineTo(x, y + r);
  ctx.arcTo(x, y, x + r, y, r);
  ctx.closePath();
}

export function drawPanel(ctx, x, y, w, h, alpha = 0.72) {
  ctx.fillStyle = "rgba(8,16,32," + alpha + ")";
  roundRect(ctx, x, y, w, h, 12);
  ctx.fill();
  ctx.strokeStyle = "rgba(140,190,255,0.35)";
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
  const r = Math.round(((a >> 16) & 255) + (((b >> 16) & 255) - ((a >> 16) & 255)) * t);
  const g = Math.round(((a >> 8) & 255) + (((b >> 8) & 255) - ((a >> 8) & 255)) * t);
  const bl = Math.round((a & 255) + ((b & 255) - (a & 255)) * t);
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
  // Sun/moon.
  const sunX = theme === "aurora" ? 300 : 1010;
  ctx.fillStyle = weather.sun;
  ctx.globalAlpha = weather.id === "fog" ? 0.35 : 0.9;
  ctx.beginPath();
  ctx.arc(sunX, 108, weather.id === "night" ? 30 : 44, 0, 6.2832);
  ctx.fill();
  ctx.globalAlpha = 1;
  if (weather.id === "night") {
    ctx.fillStyle = "rgba(255,255,255,0.8)";
    for (let i = 0; i < 60; i++) {
      const sx = (i * 173 + 41) % VIEW_W;
      const sy = (i * 97 + 13) % 240;
      ctx.fillRect(sx, sy, 2, 2);
    }
  }
  if (theme === "aurora") {
    ctx.save();
    ctx.globalAlpha = 0.35;
    for (let band = 0; band < 3; band++) {
      ctx.fillStyle = ["#3dffb0", "#38e1ff", "#c9a7ff"][band];
      ctx.beginPath();
      ctx.moveTo(0, 60 + band * 26);
      for (let x = 0; x <= VIEW_W; x += 80) {
        ctx.lineTo(x, 60 + band * 26 + Math.sin(x / 140 + view.time * 0.4 + band) * 16);
      }
      ctx.lineTo(VIEW_W, 0);
      ctx.lineTo(0, 0);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }
  const horizon = VIEW_H * 0.52;
  const skyline = theme === "neon" || theme === "oldtown" || theme === "harbor";
  if (skyline) {
    ctx.fillStyle = shade(weather.skyTop, 0.7);
    for (let i = 0; i < 22; i++) {
      const bw = 40 + ((i * 67) % 50);
      const bh = 60 + ((i * 113) % 130);
      ctx.fillRect(i * 60 - 10, horizon - bh, bw, bh);
    }
  } else {
    drawRidge(ctx, RIDGE_FAR, horizon, 150, view.time * 2, mixToward(weather.skyMid, "#22304d", 0.45));
    drawRidge(ctx, RIDGE_NEAR, horizon, 100, view.time * 5, mixToward(weather.skyMid, "#16233c", 0.6));
  }
}

function drawRidge(ctx, ridge, horizon, height, offset, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, horizon);
  const step = VIEW_W / (ridge.length - 1);
  for (let i = 0; i < ridge.length; i++) {
    ctx.lineTo(i * step, horizon - ridge[i] * height);
  }
  ctx.lineTo(VIEW_W, horizon);
  ctx.closePath();
  ctx.fill();
}

function project(point, cameraX, cameraY, cameraZ) {
  const dz = point.z - cameraZ;
  const scale = DEPTH / Math.max(1, dz);
  point.screenX = Math.round(VIEW_W / 2 + scale * (point.x - cameraX) * VIEW_W / 2);
  point.screenY = Math.round(VIEW_H / 2 - scale * (point.y - cameraY) * VIEW_H / 2);
  point.screenW = Math.round(scale * ROAD_W * VIEW_W / 2);
  point.scale = scale;
  return point;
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

const FOG_DENSITY = { day: 0, dusk: 1.1, night: 2.0, rain: 3.0, fog: 6.5, snow: 3.6 };

function roadColors(theme, weatherId, group) {
  const ground = THEME_GROUND[theme] || THEME_GROUND.coast;
  const dark = group === 0;
  return {
    ground: ground[group],
    road: dark ? "#3a3f47" : "#42474f",
    rumble: dark ? "#c93a3a" : "#eef1f4",
    lane: "#e8edf4",
    fog: FOG_DENSITY[weatherId] || 0,
  };
}

function renderSegment(ctx, seg, theme, weatherId) {
  const p1 = seg.p1;
  const p2 = seg.p2;
  const group = Math.floor(seg.index / RUMBLE_LENGTH) % 2;
  const colors = roadColors(theme, weatherId, group);
  const fogT = clamp(1 - Math.exp(-colors.fog * (seg.fog || 0)), 0, 0.92);
  const ground = fogT > 0.02 ? mixToward(colors.ground.startsWith("#") ? colors.ground : "#57a85a", "#aebfd0", fogT * 0.7) : colors.ground;
  ctx.fillStyle = ground;
  ctx.fillRect(0, p2.screenY, VIEW_W, p1.screenY - p2.screenY);
  const r1 = p1.screenW / 6;
  const r2 = p2.screenW / 6;
  polygon(ctx, p1.screenX - p1.screenW - r1, p1.screenY, p1.screenX - p1.screenW, p1.screenY, p2.screenX - p2.screenW, p2.screenY, p2.screenX - p2.screenW - r2, p2.screenY, colors.rumble);
  polygon(ctx, p1.screenX + p1.screenW + r1, p1.screenY, p1.screenX + p1.screenW, p1.screenY, p2.screenX + p2.screenW, p2.screenY, p2.screenX + p2.screenW + r2, p2.screenY, colors.rumble);
  polygon(ctx, p1.screenX - p1.screenW, p1.screenY, p1.screenX + p1.screenW, p1.screenY, p2.screenX + p2.screenW, p2.screenY, p2.screenX - p2.screenW, p2.screenY, colors.road);
  if (group === 0) {
    const lw1 = p1.screenW * 0.02;
    const lw2 = p2.screenW * 0.02;
    polygon(ctx, p1.screenX - lw1, p1.screenY, p1.screenX + lw1, p1.screenY, p2.screenX + lw2, p2.screenY, p2.screenX - lw2, p2.screenY, colors.lane);
    polygon(ctx, p1.screenX - p1.screenW * 0.5 - lw1, p1.screenY, p1.screenX - p1.screenW * 0.5 + lw1, p1.screenY, p2.screenX - p2.screenW * 0.5 + lw2, p2.screenY, p2.screenX - p2.screenW * 0.5 - lw2, p2.screenY, colors.lane);
    polygon(ctx, p1.screenX + p1.screenW * 0.5 - lw1, p1.screenY, p1.screenX + p1.screenW * 0.5 + lw1, p1.screenY, p2.screenX + p2.screenW * 0.5 + lw2, p2.screenY, p2.screenX + p2.screenW * 0.5 - lw2, p2.screenY, colors.lane);
  }
  if (seg.index === 0) {
    // Chequer band.
    const cols = 8;
    for (let i = 0; i < cols; i++) {
      const fx1 = p1.screenX - p1.screenW + (2 * p1.screenW * i) / cols;
      const fx2 = p1.screenX - p1.screenW + (2 * p1.screenW * (i + 1)) / cols;
      const gx1 = p2.screenX - p2.screenW + (2 * p2.screenW * i) / cols;
      const gx2 = p2.screenX - p2.screenW + (2 * p2.screenW * (i + 1)) / cols;
      polygon(ctx, fx1, p1.screenY, fx2, p1.screenY, gx2, p2.screenY, gx1, p2.screenY, i % 2 ? "#11151d" : "#eef1f4");
    }
  }
}

function carBodyPath(ctx, x, y, w, h, shape) {
  ctx.beginPath();
  switch (shape) {
    case "formula":
      ctx.moveTo(x - w * 0.5, y);
      ctx.lineTo(x - w * 0.18, y - h * 0.55);
      ctx.lineTo(x - w * 0.08, y - h * 0.95);
      ctx.lineTo(x + w * 0.08, y - h * 0.95);
      ctx.lineTo(x + w * 0.18, y - h * 0.55);
      ctx.lineTo(x + w * 0.5, y);
      break;
    case "muscle":
      ctx.moveTo(x - w * 0.5, y);
      ctx.lineTo(x - w * 0.5, y - h * 0.45);
      ctx.lineTo(x - w * 0.3, y - h * 0.5);
      ctx.lineTo(x - w * 0.22, y - h * 0.85);
      ctx.lineTo(x + w * 0.22, y - h * 0.85);
      ctx.lineTo(x + w * 0.3, y - h * 0.5);
      ctx.lineTo(x + w * 0.5, y - h * 0.45);
      ctx.lineTo(x + w * 0.5, y);
      break;
    case "hatch":
      ctx.moveTo(x - w * 0.46, y);
      ctx.lineTo(x - w * 0.44, y - h * 0.6);
      ctx.lineTo(x - w * 0.26, y - h * 0.92);
      ctx.lineTo(x + w * 0.26, y - h * 0.92);
      ctx.lineTo(x + w * 0.44, y - h * 0.6);
      ctx.lineTo(x + w * 0.46, y);
      break;
    case "proto":
    case "endurance":
      ctx.moveTo(x - w * 0.5, y);
      ctx.lineTo(x - w * 0.48, y - h * 0.4);
      ctx.lineTo(x - w * 0.16, y - h * 0.55);
      ctx.lineTo(x - w * 0.12, y - h * 0.9);
      ctx.lineTo(x + w * 0.12, y - h * 0.9);
      ctx.lineTo(x + w * 0.16, y - h * 0.55);
      ctx.lineTo(x + w * 0.48, y - h * 0.4);
      ctx.lineTo(x + w * 0.5, y);
      break;
    case "rally":
      ctx.moveTo(x - w * 0.48, y);
      ctx.lineTo(x - w * 0.46, y - h * 0.55);
      ctx.lineTo(x - w * 0.24, y - h * 0.88);
      ctx.lineTo(x + w * 0.24, y - h * 0.88);
      ctx.lineTo(x + w * 0.46, y - h * 0.55);
      ctx.lineTo(x + w * 0.48, y);
      break;
    case "classic":
      ctx.moveTo(x - w * 0.5, y);
      ctx.lineTo(x - w * 0.48, y - h * 0.4);
      ctx.quadraticCurveTo(x - w * 0.3, y - h * 0.95, x, y - h * 0.95);
      ctx.quadraticCurveTo(x + w * 0.3, y - h * 0.95, x + w * 0.48, y - h * 0.4);
      ctx.lineTo(x + w * 0.5, y);
      break;
    case "electric":
      ctx.moveTo(x - w * 0.5, y);
      ctx.lineTo(x - w * 0.42, y - h * 0.5);
      ctx.quadraticCurveTo(x, y - h * 1.0, x + w * 0.42, y - h * 0.5);
      ctx.lineTo(x + w * 0.5, y);
      break;
    case "drift":
      ctx.moveTo(x - w * 0.5, y);
      ctx.lineTo(x - w * 0.48, y - h * 0.42);
      ctx.lineTo(x - w * 0.24, y - h * 0.5);
      ctx.lineTo(x - w * 0.18, y - h * 0.84);
      ctx.lineTo(x + w * 0.18, y - h * 0.84);
      ctx.lineTo(x + w * 0.24, y - h * 0.5);
      ctx.lineTo(x + w * 0.48, y - h * 0.42);
      ctx.lineTo(x + w * 0.5, y);
      break;
    case "buggy":
      ctx.moveTo(x - w * 0.44, y);
      ctx.lineTo(x - w * 0.4, y - h * 0.35);
      ctx.lineTo(x - w * 0.2, y - h * 0.4);
      ctx.lineTo(x - w * 0.16, y - h * 0.8);
      ctx.lineTo(x + w * 0.16, y - h * 0.8);
      ctx.lineTo(x + w * 0.2, y - h * 0.4);
      ctx.lineTo(x + w * 0.4, y - h * 0.35);
      ctx.lineTo(x + w * 0.44, y);
      break;
    case "hyper":
      ctx.moveTo(x - w * 0.5, y);
      ctx.lineTo(x - w * 0.46, y - h * 0.38);
      ctx.lineTo(x - w * 0.14, y - h * 0.52);
      ctx.lineTo(x - w * 0.1, y - h * 0.82);
      ctx.lineTo(x + w * 0.1, y - h * 0.82);
      ctx.lineTo(x + w * 0.14, y - h * 0.52);
      ctx.lineTo(x + w * 0.46, y - h * 0.38);
      ctx.lineTo(x + w * 0.5, y);
      break;
    default: // gt
      ctx.moveTo(x - w * 0.5, y);
      ctx.lineTo(x - w * 0.48, y - h * 0.42);
      ctx.lineTo(x - w * 0.26, y - h * 0.5);
      ctx.lineTo(x - w * 0.2, y - h * 0.86);
      ctx.lineTo(x + w * 0.2, y - h * 0.86);
      ctx.lineTo(x + w * 0.26, y - h * 0.5);
      ctx.lineTo(x + w * 0.48, y - h * 0.42);
      ctx.lineTo(x + w * 0.5, y);
  }
  ctx.closePath();
}

export function drawCarSprite(ctx, x, y, w, car, opts = {}) {
  const h = w * 0.52;
  const ghost = opts.ghost;
  ctx.save();
  if (ghost) ctx.globalAlpha = 0.45;
  if (opts.angle) {
    ctx.translate(x, y);
    ctx.rotate(opts.angle * 0.18);
    ctx.translate(-x, -y);
  }
  // Shadow.
  ctx.fillStyle = "rgba(0,0,0,0.3)";
  ctx.beginPath();
  ctx.ellipse(x, y + h * 0.04, w * 0.52, h * 0.1, 0, 0, 6.2832);
  ctx.fill();
  // Wheels.
  ctx.fillStyle = "#14181f";
  const wheelW = w * (car.shape === "buggy" ? 0.2 : 0.16);
  const wheelH = h * (car.shape === "buggy" ? 0.42 : 0.3);
  ctx.fillRect(x - w * 0.5, y - wheelH, wheelW, wheelH);
  ctx.fillRect(x + w * 0.5 - wheelW, y - wheelH, wheelW, wheelH);
  // Body.
  ctx.fillStyle = ghost ? "#9fd8ff" : car.color;
  carBodyPath(ctx, x, y, w, h, car.shape);
  ctx.fill();
  ctx.strokeStyle = "rgba(10,14,24,0.55)";
  ctx.lineWidth = Math.max(1, w * 0.012);
  ctx.stroke();
  // Canopy.
  ctx.fillStyle = ghost ? "rgba(200,235,255,0.8)" : "#1c2430";
  ctx.beginPath();
  ctx.moveTo(x - w * 0.17, y - h * 0.52);
  ctx.lineTo(x - w * 0.12, y - h * 0.84);
  ctx.lineTo(x + w * 0.12, y - h * 0.84);
  ctx.lineTo(x + w * 0.17, y - h * 0.52);
  ctx.closePath();
  ctx.fill();
  // Accent stripe + rear wing.
  ctx.fillStyle = ghost ? "#d8f2ff" : car.accent;
  ctx.fillRect(x - w * 0.46, y - h * 0.3, w * 0.92, h * 0.09);
  const wingShapes = ["gt", "formula", "proto", "hyper", "drift", "endurance", "rally"];
  if (wingShapes.includes(car.shape)) {
    ctx.fillStyle = ghost ? "#bfe6ff" : "#1c2430";
    ctx.fillRect(x - w * 0.44, y - h * 1.02, w * 0.88, h * 0.09);
    ctx.fillRect(x - w * 0.3, y - h * 0.95, w * 0.06, h * 0.2);
    ctx.fillRect(x + w * 0.24, y - h * 0.95, w * 0.06, h * 0.2);
  }
  // Tail lights.
  ctx.fillStyle = opts.braking ? "#ff2d2d" : "#a83232";
  ctx.fillRect(x - w * 0.42, y - h * 0.42, w * 0.14, h * 0.08);
  ctx.fillRect(x + w * 0.28, y - h * 0.42, w * 0.14, h * 0.08);
  if (car.shape === "buggy") {
    ctx.strokeStyle = "#1c2430";
    ctx.lineWidth = Math.max(1.5, w * 0.02);
    ctx.beginPath();
    ctx.moveTo(x - w * 0.2, y - h * 0.4);
    ctx.lineTo(x - w * 0.16, y - h * 0.82);
    ctx.lineTo(x + w * 0.16, y - h * 0.82);
    ctx.lineTo(x + w * 0.2, y - h * 0.4);
    ctx.stroke();
  }
  ctx.restore();
}

export function drawCarLabel(ctx, x, yTop, text, kind, carW) {
  ctx.save();
  ctx.font = "700 " + clamp(carW * 0.11, 11, 17) + "px system-ui, sans-serif";
  const tw = ctx.measureText(text).width + 16;
  const lx = x - tw / 2;
  const ly = yTop - 26;
  ctx.fillStyle = kind === "ghost" ? "rgba(20,90,140,0.85)" : "rgba(8,16,32,0.82)";
  roundRect(ctx, lx, ly, tw, 22, 11);
  ctx.fill();
  ctx.strokeStyle = kind === "ghost" ? "#38e1ff" : "rgba(180,215,255,0.6)";
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.fillStyle = "#ffffff";
  ctx.textAlign = "center";
  ctx.fillText(text, x, ly + 15);
  ctx.restore();
}

const NEON_WORDS = ["APEX", "GHOST GP", "RAMEN", "HOTEL", "NEON", "CLUB 9", "SUSHI", "TURBO"];
const NEON_COLORS = ["#ff5470", "#38e1ff", "#ffe14d", "#7dff8a", "#c9a7ff", "#ff9f43"];

function drawObject(ctx, kind, x, y, w, seed, weatherId, time) {
  const h = w * 1.6;
  ctx.save();
  switch (kind) {
    case "palm": {
      ctx.strokeStyle = "#7a4a2b";
      ctx.lineWidth = Math.max(2, w * 0.08);
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x + w * 0.1, y - h * 0.6, x + w * 0.22, y - h * 0.85);
      ctx.stroke();
      ctx.strokeStyle = "#2f9e44";
      ctx.lineWidth = Math.max(2, w * 0.06);
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI - 0.2;
        ctx.beginPath();
        ctx.moveTo(x + w * 0.22, y - h * 0.85);
        ctx.quadraticCurveTo(x + w * 0.22 + Math.cos(a) * w * 0.4, y - h * 0.85 - Math.sin(a) * h * 0.25, x + w * 0.22 + Math.cos(a) * w * 0.55, y - h * 0.7 - Math.sin(a) * h * 0.18);
        ctx.stroke();
      }
      break;
    }
    case "pine": {
      ctx.fillStyle = "#5a3d24";
      ctx.fillRect(x - w * 0.05, y - h * 0.25, w * 0.1, h * 0.25);
      ctx.fillStyle = "#1f6b3a";
      for (let i = 0; i < 3; i++) {
        const tw = w * (0.9 - i * 0.22);
        const ty = y - h * (0.2 + i * 0.24);
        ctx.beginPath();
        ctx.moveTo(x - tw / 2, ty);
        ctx.lineTo(x, ty - h * 0.34);
        ctx.lineTo(x + tw / 2, ty);
        ctx.closePath();
        ctx.fill();
      }
      break;
    }
    case "broadleaf": {
      ctx.fillStyle = "#5a3d24";
      ctx.fillRect(x - w * 0.06, y - h * 0.4, w * 0.12, h * 0.4);
      ctx.fillStyle = "#2e7d32";
      ctx.beginPath();
      ctx.arc(x, y - h * 0.62, w * 0.42, 0, 6.2832);
      ctx.arc(x - w * 0.3, y - h * 0.48, w * 0.3, 0, 6.2832);
      ctx.arc(x + w * 0.3, y - h * 0.48, w * 0.3, 0, 6.2832);
      ctx.fill();
      break;
    }
    case "sign": {
      ctx.fillStyle = "#39424f";
      ctx.fillRect(x - w * 0.04, y - h * 0.55, w * 0.08, h * 0.55);
      ctx.fillStyle = "#f4f6f8";
      ctx.fillRect(x - w * 0.4, y - h * 0.85, w * 0.8, h * 0.32);
      ctx.strokeStyle = "#c93a3a";
      ctx.lineWidth = Math.max(2, w * 0.05);
      ctx.strokeRect(x - w * 0.4, y - h * 0.85, w * 0.8, h * 0.32);
      ctx.fillStyle = "#1c2430";
      ctx.font = "700 " + Math.max(8, w * 0.2) + "px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("GP", x, y - h * 0.62);
      break;
    }
    case "grandstand": {
      ctx.fillStyle = "#39424f";
      ctx.fillRect(x - w * 0.7, y - h * 0.55, w * 1.4, h * 0.55);
      ctx.fillStyle = "#232a36";
      ctx.fillRect(x - w * 0.8, y - h * 0.68, w * 1.6, h * 0.12);
      const dotColors = ["#ff5470", "#38e1ff", "#ffe14d", "#7dff8a", "#f4f6f8"];
      for (let r = 0; r < 4; r++) {
        for (let c = 0; c < 12; c++) {
          ctx.fillStyle = dotColors[(seed + r * 7 + c * 3) % dotColors.length];
          ctx.fillRect(x - w * 0.62 + c * w * 0.105, y - h * 0.5 + r * h * 0.11, w * 0.07, h * 0.07);
        }
      }
      break;
    }
    case "lighthouse": {
      ctx.fillStyle = "#f4f6f8";
      ctx.beginPath();
      ctx.moveTo(x - w * 0.18, y);
      ctx.lineTo(x - w * 0.12, y - h * 0.85);
      ctx.lineTo(x + w * 0.12, y - h * 0.85);
      ctx.lineTo(x + w * 0.18, y);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "#c93a3a";
      ctx.fillRect(x - w * 0.155, y - h * 0.62, w * 0.31, h * 0.16);
      ctx.fillRect(x - w * 0.135, y - h * 0.3, w * 0.27, h * 0.16);
      ctx.fillStyle = "#ffd23f";
      ctx.beginPath();
      ctx.arc(x, y - h * 0.9, w * 0.09, 0, 6.2832);
      ctx.fill();
      break;
    }
    case "rock": {
      ctx.fillStyle = "#8a8f96";
      ctx.beginPath();
      ctx.moveTo(x - w * 0.5, y);
      ctx.lineTo(x - w * 0.25, y - h * 0.4);
      ctx.lineTo(x + w * 0.05, y - h * 0.55);
      ctx.lineTo(x + w * 0.4, y - h * 0.3);
      ctx.lineTo(x + w * 0.5, y);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "rgba(255,255,255,0.18)";
      ctx.beginPath();
      ctx.moveTo(x - w * 0.25, y - h * 0.4);
      ctx.lineTo(x + w * 0.05, y - h * 0.55);
      ctx.lineTo(x + w * 0.12, y - h * 0.25);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case "tower": {
      const th = h * (1.1 + (seed % 5) * 0.12);
      ctx.fillStyle = weatherId === "night" ? "#141c2e" : "#4a5568";
      ctx.fillRect(x - w * 0.3, y - th, w * 0.6, th);
      for (let r = 0; r < 8; r++) {
        for (let c = 0; c < 3; c++) {
          const lit = (seed + r * 3 + c) % 3 !== 0;
          ctx.fillStyle = weatherId === "night" && lit ? "#ffd23f" : "rgba(200,225,255,0.35)";
          ctx.fillRect(x - w * 0.22 + c * w * 0.16, y - th + h * 0.08 + r * h * 0.13, w * 0.1, h * 0.08);
        }
      }
      break;
    }
    case "neon-sign": {
      ctx.fillStyle = "#141c2e";
      ctx.fillRect(x - w * 0.45, y - h * 0.8, w * 0.9, h * 0.8);
      const color = NEON_COLORS[seed % NEON_COLORS.length];
      ctx.strokeStyle = color;
      ctx.lineWidth = Math.max(2, w * 0.04);
      ctx.strokeRect(x - w * 0.4, y - h * 0.75, w * 0.8, h * 0.5);
      ctx.fillStyle = color;
      ctx.font = "700 " + Math.max(9, w * 0.16) + "px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(NEON_WORDS[seed % NEON_WORDS.length], x, y - h * 0.44);
      break;
    }
    case "billboard": {
      ctx.fillStyle = "#39424f";
      ctx.fillRect(x - w * 0.05, y - h * 0.5, w * 0.1, h * 0.5);
      ctx.fillStyle = "#e8402f";
      ctx.fillRect(x - w * 0.6, y - h * 0.95, w * 1.2, h * 0.48);
      ctx.fillStyle = "#ffffff";
      ctx.font = "800 " + Math.max(9, w * 0.2) + "px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("APEX", x, y - h * 0.63);
      break;
    }
    case "lamp": {
      ctx.strokeStyle = "#39424f";
      ctx.lineWidth = Math.max(2, w * 0.05);
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x, y - h * 0.8);
      ctx.lineTo(x + w * 0.25, y - h * 0.85);
      ctx.stroke();
      ctx.fillStyle = weatherId === "night" || weatherId === "dusk" ? "#ffd23f" : "#d8e2ee";
      ctx.beginPath();
      ctx.arc(x + w * 0.27, y - h * 0.84, w * 0.07, 0, 6.2832);
      ctx.fill();
      break;
    }
    case "chalet": {
      ctx.fillStyle = "#7a4a2b";
      ctx.fillRect(x - w * 0.45, y - h * 0.45, w * 0.9, h * 0.45);
      ctx.fillStyle = "#4a2f1c";
      ctx.beginPath();
      ctx.moveTo(x - w * 0.55, y - h * 0.45);
      ctx.lineTo(x, y - h * 0.75);
      ctx.lineTo(x + w * 0.55, y - h * 0.45);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "#ffd23f";
      ctx.fillRect(x - w * 0.25, y - h * 0.32, w * 0.14, h * 0.14);
      ctx.fillRect(x + w * 0.12, y - h * 0.32, w * 0.14, h * 0.14);
      break;
    }
    case "cactus": {
      ctx.fillStyle = "#2f9e44";
      ctx.fillRect(x - w * 0.09, y - h * 0.7, w * 0.18, h * 0.7);
      ctx.fillRect(x - w * 0.3, y - h * 0.5, w * 0.12, h * 0.25);
      ctx.fillRect(x + w * 0.18, y - h * 0.58, w * 0.12, h * 0.3);
      break;
    }
    case "mesa": {
      ctx.fillStyle = "#b0653a";
      ctx.beginPath();
      ctx.moveTo(x - w * 0.8, y);
      ctx.lineTo(x - w * 0.45, y - h * 0.55);
      ctx.lineTo(x + w * 0.45, y - h * 0.55);
      ctx.lineTo(x + w * 0.8, y);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "rgba(255,255,255,0.15)";
      ctx.fillRect(x - w * 0.45, y - h * 0.55, w * 0.9, h * 0.08);
      break;
    }
    case "dune": {
      ctx.fillStyle = "#e0b878";
      ctx.beginPath();
      ctx.moveTo(x - w * 0.8, y);
      ctx.quadraticCurveTo(x, y - h * 0.4, x + w * 0.8, y);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case "vine-post": {
      ctx.strokeStyle = "#5a3d24";
      ctx.lineWidth = Math.max(2, w * 0.05);
      ctx.beginPath();
      ctx.moveTo(x - w * 0.3, y);
      ctx.lineTo(x - w * 0.3, y - h * 0.6);
      ctx.moveTo(x + w * 0.3, y);
      ctx.lineTo(x + w * 0.3, y - h * 0.6);
      ctx.moveTo(x - w * 0.3, y - h * 0.6);
      ctx.lineTo(x + w * 0.3, y - h * 0.6);
      ctx.stroke();
      ctx.fillStyle = "#2e7d32";
      ctx.beginPath();
      ctx.arc(x, y - h * 0.62, w * 0.3, 0, 6.2832);
      ctx.fill();
      break;
    }
    case "waterfall": {
      ctx.fillStyle = "#6b7a7c";
      ctx.fillRect(x - w * 0.5, y - h * 0.9, w, h * 0.9);
      ctx.fillStyle = "rgba(140,210,255,0.85)";
      const shimmer = Math.sin(time * 6 + seed) * w * 0.02;
      ctx.fillRect(x - w * 0.14 + shimmer, y - h * 0.9, w * 0.28, h * 0.9);
      break;
    }
    case "crane": {
      ctx.strokeStyle = "#c9542f";
      ctx.lineWidth = Math.max(2, w * 0.06);
      ctx.beginPath();
      ctx.moveTo(x - w * 0.25, y);
      ctx.lineTo(x - w * 0.25, y - h * 0.95);
      ctx.lineTo(x + w * 0.65, y - h * 0.95);
      ctx.moveTo(x - w * 0.25, y - h * 0.95);
      ctx.lineTo(x - w * 0.5, y - h * 0.7);
      ctx.moveTo(x + w * 0.45, y - h * 0.95);
      ctx.lineTo(x + w * 0.45, y - h * 0.55);
      ctx.stroke();
      ctx.fillStyle = "#39424f";
      ctx.fillRect(x + w * 0.32, y - h * 0.55, w * 0.26, h * 0.14);
      break;
    }
    case "container": {
      const colors = ["#c93a3a", "#3f7fbf", "#37c978", "#ffb340"];
      ctx.fillStyle = colors[seed % colors.length];
      ctx.fillRect(x - w * 0.55, y - h * 0.32, w * 1.1, h * 0.32);
      ctx.strokeStyle = "rgba(10,14,24,0.4)";
      ctx.lineWidth = Math.max(1, w * 0.02);
      for (let i = 1; i < 5; i++) {
        ctx.beginPath();
        ctx.moveTo(x - w * 0.55 + i * w * 0.22, y - h * 0.32);
        ctx.lineTo(x - w * 0.55 + i * w * 0.22, y);
        ctx.stroke();
      }
      break;
    }
    case "arch": {
      ctx.fillStyle = "#b0653a";
      ctx.beginPath();
      ctx.moveTo(x - w * 0.55, y);
      ctx.lineTo(x - w * 0.55, y - h * 0.7);
      ctx.quadraticCurveTo(x, y - h * 1.05, x + w * 0.55, y - h * 0.7);
      ctx.lineTo(x + w * 0.55, y);
      ctx.lineTo(x + w * 0.28, y);
      ctx.lineTo(x + w * 0.28, y - h * 0.55);
      ctx.quadraticCurveTo(x, y - h * 0.8, x - w * 0.28, y - h * 0.55);
      ctx.lineTo(x - w * 0.28, y);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case "ice-spike": {
      ctx.fillStyle = "#bfe6ff";
      ctx.beginPath();
      ctx.moveTo(x - w * 0.25, y);
      ctx.lineTo(x, y - h * 0.85);
      ctx.lineTo(x + w * 0.25, y);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "rgba(255,255,255,0.5)";
      ctx.beginPath();
      ctx.moveTo(x, y - h * 0.85);
      ctx.lineTo(x + w * 0.1, y - h * 0.3);
      ctx.lineTo(x - w * 0.05, y - h * 0.3);
      ctx.closePath();
      ctx.fill();
      break;
    }
    default: {
      ctx.fillStyle = "#8a8f96";
      ctx.fillRect(x - w * 0.3, y - h * 0.4, w * 0.6, h * 0.4);
    }
  }
  ctx.restore();
}

const OBJECT_WIDTHS = {
  palm: 0.5, sign: 0.4, grandstand: 1.6, lighthouse: 0.4, rock: 0.7,
  tower: 0.8, "neon-sign": 0.8, billboard: 1.1, lamp: 0.3, pine: 0.6,
  chalet: 0.9, cactus: 0.4, mesa: 1.6, dune: 1.4, broadleaf: 0.8,
  "vine-post": 0.6, waterfall: 1.0, crane: 1.2, container: 1.1, arch: 1.0, "ice-spike": 0.4,
};

function drawGantry(ctx, seg) {
  const p1 = seg.p1;
  const p2 = seg.p2;
  const y = p2.screenY;
  const scale = p2.scale;
  const leftX = p2.screenX - p2.screenW - 30 * scale * 10;
  const rightX = p2.screenX + p2.screenW + 30 * scale * 10;
  const topY = y - 2600 * scale * 10;
  ctx.fillStyle = "#232a36";
  ctx.fillRect(leftX, topY, Math.max(3, 90 * scale * 10), y - topY);
  ctx.fillRect(rightX, topY, Math.max(3, 90 * scale * 10), y - topY);
  ctx.fillRect(leftX, topY, rightX - leftX, Math.max(4, 160 * scale * 10));
  ctx.fillStyle = "#ffffff";
  ctx.font = "800 " + clamp(300 * scale * 10, 8, 34) + "px system-ui, sans-serif";
  ctx.textAlign = "center";
  if (scale * 10 > 0.04) ctx.fillText("APEX GHOST GP", (leftX + rightX) / 2, topY + 120 * scale * 10);
  void p1;
}

function drawBrakingBoard(ctx, seg) {
  const p = seg.p1;
  const scale = p.scale;
  const bw = 340 * scale * 10;
  if (bw < 6) return;
  const x = p.screenX + p.screenW + bw * 0.7;
  const y = p.screenY;
  ctx.fillStyle = "#f4f6f8";
  ctx.fillRect(x - bw / 2, y - bw * 1.3, bw, bw * 1.05);
  ctx.strokeStyle = "#1c2430";
  ctx.lineWidth = Math.max(1, bw * 0.06);
  ctx.strokeRect(x - bw / 2, y - bw * 1.3, bw, bw * 1.05);
  ctx.fillStyle = "#1c2430";
  ctx.font = "800 " + bw * 0.7 + "px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText(String(seg.board), x, y - bw * 0.5);
  ctx.fillStyle = "#39424f";
  ctx.fillRect(x - bw * 0.06, y - bw * 0.25, bw * 0.12, bw * 0.25);
}

export function renderRace(ctx, race, fx, view, ui, dt) {
  view.time += dt;
  const player = race.player;
  const segments = race.segments;
  const trackLen = race.trackLen;
  const playerZ = ((player.progress % trackLen) + trackLen) % trackLen;
  const baseIndex = Math.floor(playerZ / SEGMENT_LENGTH) % segments.length;
  const basePercent = (playerZ % SEGMENT_LENGTH) / SEGMENT_LENGTH;
  const playerSeg = segments[baseIndex];
  const playerY = playerSeg.y + (segments[(baseIndex + 1) % segments.length].y - playerSeg.y) * basePercent;
  const cameraZ = player.progress - PLAYER_Z;
  const cameraY = CAMERA_HEIGHT + playerY;
  const cameraX = player.x * ROAD_W;

  drawSky(ctx, race.weather, race.track.theme, view);

  const drawCount = race.weather.drawSegments;
  let maxY = VIEW_H;
  let x = 0;
  let dx = -(playerSeg.curve * basePercent);
  const visible = [];
  for (let n = 0; n < drawCount; n++) {
    const seg = segments[(baseIndex + n) % segments.length];
    const looped = baseIndex + n >= segments.length;
    const segZ = (baseIndex + n) * SEGMENT_LENGTH;
    const worldZ = looped ? segZ + Math.floor(player.progress / trackLen) * trackLen : segZ + Math.floor(player.progress / trackLen) * trackLen;
    void worldZ;
    const camZ = cameraZ;
    const z1 = (Math.floor(player.progress / trackLen) * trackLen) + (baseIndex + n) * SEGMENT_LENGTH;
    const z2 = z1 + SEGMENT_LENGTH;
    const p1 = project({ x: x, y: seg.y, z: z1 }, cameraX, cameraY, camZ);
    const p2 = project({ x: x + dx, y: segments[(baseIndex + n + 1) % segments.length].y, z: z2 }, cameraX, cameraY, camZ);
    x += dx;
    dx += seg.curve;
    const viewSeg = { index: seg.index, curve: seg.curve, p1, p2, objects: seg.objects, board: seg.board, fog: n / drawCount, clip: maxY };
    seg._view = viewSeg;
    if (p1.screenY >= maxY || p2.screenY >= p1.screenY) {
      visible.push(viewSeg);
      continue;
    }
    renderSegment(ctx, viewSeg, race.track.theme, race.weather.id);
    maxY = p1.screenY;
    visible.push(viewSeg);
  }

  // Sprites far-to-near.
  const sprites = [];
  for (const viewSeg of visible) {
    for (const obj of viewSeg.objects) {
      sprites.push({ kind: "object", seg: viewSeg, obj });
    }
    if (viewSeg.board) sprites.push({ kind: "board", seg: viewSeg });
    if (viewSeg.index === 0) sprites.push({ kind: "gantry", seg: viewSeg });
  }
  const lapBase = Math.floor(player.progress / trackLen) * trackLen;
  for (const car of race.cars) {
    if (car.isPlayer || car.eliminated) continue;
    const dz = car.progress - player.progress;
    if (dz < -400 || dz > drawCount * SEGMENT_LENGTH) continue;
    const segIdx = Math.floor((((car.progress % trackLen) + trackLen) % trackLen) / SEGMENT_LENGTH) % segments.length;
    const viewSeg = segments[segIdx]._view;
    if (viewSeg) sprites.push({ kind: "car", seg: viewSeg, car, dz });
  }
  if (race.ghost.active) {
    const ghostProgress = lapBase + race.ghost.dist;
    const dz = ghostProgress - player.progress;
    if (dz > -400 && dz < drawCount * SEGMENT_LENGTH) {
      const segIdx = Math.floor((((ghostProgress % trackLen) + trackLen) % trackLen) / SEGMENT_LENGTH) % segments.length;
      const viewSeg = segments[segIdx]._view;
      if (viewSeg) sprites.push({ kind: "ghost", seg: viewSeg, dz });
    }
  }
  sprites.sort((a, b) => b.seg.p1.z - a.seg.p1.z);
  for (const sprite of sprites) {
    const seg = sprite.seg;
    if (seg.p1.screenY > seg.clip + 4) continue;
    if (sprite.kind === "object") {
      const obj = sprite.obj;
      const scale = seg.p1.scale;
      const destX = seg.p1.screenX + scale * obj.side * obj.offset * ROAD_W * VIEW_W / 2;
      const destW = (OBJECT_WIDTHS[obj.kind] || 0.6) * scale * ROAD_W * VIEW_W / 2;
      // Skip objects beside the camera (they would fill the screen).
      if (destW > 4 && destW < 460 && destX > -destW && destX < VIEW_W + destW) {
        drawObject(ctx, obj.kind, destX, seg.p1.screenY, destW, obj.seed, race.weather.id, view.time);
      }
    } else if (sprite.kind === "board") {
      drawBrakingBoard(ctx, seg);
    } else if (sprite.kind === "gantry") {
      drawGantry(ctx, seg);
    } else if (sprite.kind === "car") {
      const car = sprite.car;
      const scale = seg.p1.scale;
      const destX = seg.p1.screenX + scale * car.x * ROAD_W * VIEW_W / 2;
      const destW = CAR_WORLD_W * scale * VIEW_W / 2;
      if (destW > 6) {
        drawCarSprite(ctx, destX, seg.p1.screenY, destW, car, { braking: car.braking, angle: car.driftAngle });
        if (destW > 90) drawCarLabel(ctx, destX, seg.p1.screenY - destW * 0.55, "P" + car.position + " " + car.name.split(" ")[0].toUpperCase(), "rival", destW);
      }
    } else if (sprite.kind === "ghost") {
      const scale = seg.p1.scale;
      const destX = seg.p1.screenX + scale * race.ghost.x * ROAD_W * VIEW_W / 2;
      const destW = CAR_WORLD_W * scale * VIEW_W / 2;
      if (destW > 6) {
        drawCarSprite(ctx, destX, seg.p1.screenY, destW, player, { ghost: true });
        if (destW > 70) drawCarLabel(ctx, destX, seg.p1.screenY - destW * 0.55, "GHOST " + formatDelta(-race.ghost.delta), "ghost", destW);
      }
    }
  }

  // Player car + particles.
  drawPlayerCar(ctx, race, fx, view, ui);
  drawEffects(ctx, fx);
  const speedRatio = clamp(player.speed / 12000, 0, 1.2);
  drawSpeedLines(ctx, VIEW_W, VIEW_H, player.nitroActive ? 1 : speedRatio > 0.85 ? 0.5 : 0, view.time);

  drawHud(ctx, race, view, ui);
  if (race.phase === "countdown") drawStartLights(ctx, race);
  if (ui.banner) drawBanner(ctx, ui.banner);
  if (ui.popups) drawPopups(ctx, ui.popups);
}

function drawPlayerCar(ctx, race, fx, view, ui) {
  const player = race.player;
  const steer = ui.steer || 0;
  const bounce = Math.sin(view.time * 18) * (player.speed / 12000) * 2;
  const x = VIEW_W / 2 + steer * 26 + player.x * 40;
  const y = VIEW_H - 26 + bounce;
  const w = 330;
  const h = w * 0.52;
  if (player.drifting) {
    emitDriftSmoke(fx, x - w * 0.32, y - 6, 1.1);
    emitDriftSmoke(fx, x + w * 0.32, y - 6, 1.1);
  }
  if (player.nitroActive) {
    emitNitroFlame(fx, x - w * 0.12, y - h * 0.05);
    emitNitroFlame(fx, x + w * 0.12, y - h * 0.05);
  }
  if (player.brakeBoosting) emitNitroFlame(fx, x, y - h * 0.02);
  if (race.weather.id === "rain" && player.speed > 4000) emitSpray(fx, x, y - 4, 1);
  if (player.scraping) emitSparks(fx, x + (player.x > 0 ? w * 0.5 : -w * 0.5), y - h * 0.2, 3);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(steer * 0.03 + player.driftAngle * 0.1);
  ctx.translate(-x, -y);
  drawCarSprite(ctx, x, y, w, player, { braking: player.braking, angle: 0 });
  ctx.restore();
}

function drawMinimap(ctx, race, view, x, y, w, h) {
  let points = view.mapCache.get(race.track.id);
  if (!points) {
    points = buildMapPoints(race.segments);
    view.mapCache.set(race.track.id, points);
  }
  ctx.strokeStyle = "rgba(160,210,255,0.9)";
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  points.forEach((p, i) => {
    const px = x + p.x * w;
    const py = y + p.y * h;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  });
  ctx.stroke();
  const total = race.trackLen;
  for (const car of race.cars) {
    if (car.eliminated) continue;
    const frac = (((car.progress % total) + total) % total) / total;
    const idx = Math.min(points.length - 1, Math.floor(frac * (points.length - 1)));
    const p = points[idx];
    ctx.fillStyle = car.isPlayer ? "#ffd23f" : "#ff5470";
    ctx.beginPath();
    ctx.arc(x + p.x * w, y + p.y * h, car.isPlayer ? 4 : 2.6, 0, 6.2832);
    ctx.fill();
  }
}

function bar(ctx, x, y, w, h, frac, color) {
  ctx.fillStyle = "rgba(255,255,255,0.16)";
  roundRect(ctx, x, y, w, h, h / 2);
  ctx.fill();
  ctx.fillStyle = color;
  roundRect(ctx, x, y, Math.max(h, w * clamp(frac, 0, 1)), h, h / 2);
  ctx.fill();
}

function drawHud(ctx, race, view, ui) {
  const player = race.player;
  ctx.save();
  ctx.textAlign = "left";
  // Lap / time panel.
  drawPanel(ctx, 12, 12, 310, 104);
  const lapNow = clamp(Math.floor(player.progress / race.trackLen) + 1, 1, race.laps);
  ctx.fillStyle = "#ffffff";
  ctx.font = "800 40px system-ui, sans-serif";
  ctx.fillText("LAP " + lapNow + "/" + race.laps, 28, 56);
  ctx.font = "700 22px ui-monospace, monospace";
  ctx.fillText("TIME " + formatTime(race.time), 28, 86);
  ctx.font = "600 16px ui-monospace, monospace";
  ctx.fillStyle = "#bcd6f5";
  const last = race.lapTimes.length ? formatTime(race.lapTimes[race.lapTimes.length - 1]) : "--:--.---";
  ctx.fillText("BEST " + formatTime(race.bestLap ?? -1) + "  LAST " + last, 28, 108);

  // Position + tower.
  drawPanel(ctx, VIEW_W - 252, 12, 240, 66);
  ctx.fillStyle = "#ffffff";
  ctx.font = "800 40px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("POS " + player.position + "/" + race.cars.length, VIEW_W - 132, 58);
  ctx.textAlign = "left";
  if (race.cars.length > 1) {
    drawPanel(ctx, VIEW_W - 252, 86, 240, 16 * 21 + 12, 0.86);
    ctx.font = "600 14px system-ui, sans-serif";
    race.standings.forEach((row, i) => {
      const ry = 86 + 22 + i * 21;
      ctx.fillStyle = row.isPlayer ? "#ffd23f" : "#dbe9fa";
      ctx.fillText(String(row.position), VIEW_W - 238, ry);
      ctx.fillText(row.isPlayer ? "YOU" : row.name.split(" ")[0].toUpperCase(), VIEW_W - 212, ry);
      ctx.textAlign = "right";
      ctx.fillText(row.isPlayer ? "—" : (row.gapSeconds <= 0 ? formatDelta(row.gapSeconds) : formatDelta(row.gapSeconds)), VIEW_W - 24, ry);
      ctx.textAlign = "left";
    });
  }

  // Mode panels.
  if (race.mode === "drift") {
    drawPanel(ctx, VIEW_W / 2 - 150, 12, 300, 66);
    ctx.fillStyle = "#ffd23f";
    ctx.font = "800 30px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("DRIFT " + race.stats.driftScore.toLocaleString("en-US") + "  x" + race.drift.chain, VIEW_W / 2, 56);
    ctx.textAlign = "left";
  }
  if (race.mode === "heat") {
    drawPanel(ctx, VIEW_W / 2 - 150, 12, 300, 66);
    ctx.fillStyle = "#ffb340";
    ctx.font = "800 30px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("HEAT " + race.stats.heatScore.toLocaleString("en-US"), VIEW_W / 2, 56);
    ctx.textAlign = "left";
  }
  if (race.mode === "knockout") {
    drawPanel(ctx, VIEW_W / 2 - 150, 12, 300, 66);
    ctx.fillStyle = "#ff5470";
    ctx.font = "800 26px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("ELIMINATION IN " + Math.max(0, race.knockout.timer).toFixed(0) + "s", VIEW_W / 2, 54);
    ctx.textAlign = "left";
  }
  if (race.mode === "tt" && race.ghost.active) {
    ctx.fillStyle = race.ghost.delta <= 0 ? "#7dff8a" : "#ff5470";
    ctx.font = "800 26px ui-monospace, monospace";
    ctx.textAlign = "center";
    ctx.fillText("GHOST " + formatDelta(-race.ghost.delta), VIEW_W / 2, 120);
    ctx.textAlign = "left";
  }

  // Minimap panel.
  drawPanel(ctx, 12, VIEW_H - 196, 232, 184);
  drawMinimap(ctx, race, view, 32, VIEW_H - 186, 192, 118);
  ctx.fillStyle = "#bcd6f5";
  ctx.font = "700 14px system-ui, sans-serif";
  ctx.fillText(race.weather.name.toUpperCase() + " · GRIP " + Math.round(player.effGrip * 100) + "%", 28, VIEW_H - 48);
  if (race.ghost.active) {
    ctx.fillStyle = race.ghost.delta <= 0 ? "#7dff8a" : "#ff8a5c";
    ctx.font = "800 20px ui-monospace, monospace";
    ctx.fillText("GHOST " + formatDelta(-race.ghost.delta), 28, VIEW_H - 22);
    ctx.fillStyle = "#8fa9c9";
    ctx.font = "600 11px system-ui, sans-serif";
    ctx.fillText(race.ghost.source === "house" ? "HOUSE" : "BEST LAP", 190, VIEW_H - 22);
  }

  // Speed/heat panel.
  drawPanel(ctx, VIEW_W - 282, VIEW_H - 196, 270, 184);
  ctx.fillStyle = "#38e1ff";
  ctx.font = "800 74px system-ui, sans-serif";
  ctx.textAlign = "right";
  ctx.fillText(String(speedToKmh(player.speed)), VIEW_W - 86, VIEW_H - 118);
  ctx.font = "700 22px system-ui, sans-serif";
  ctx.fillText("km/h", VIEW_W - 28, VIEW_H - 118);
  ctx.textAlign = "left";
  ctx.fillStyle = "#ffffff";
  ctx.font = "800 15px system-ui, sans-serif";
  ctx.fillText(player.nitroActive ? "NITRO!" : "NITRO", VIEW_W - 266, VIEW_H - 96);
  bar(ctx, VIEW_W - 266, VIEW_H - 88, 238, 12, player.meter / 100, "#38b6ff");
  // Tyre bar (white band = window).
  const win = tyreWindow(player.stats);
  const state = tyreState(player.tyre, player.stats);
  ctx.fillStyle = state === "WINDOW" ? "#7dff8a" : state === "HOT" ? "#ff5470" : "#8fa9c9";
  ctx.fillText("TYRE " + state + " " + Math.round(player.tyre) + "°", VIEW_W - 266, VIEW_H - 60);
  bar(ctx, VIEW_W - 266, VIEW_H - 52, 238, 12, player.tyre / 100, state === "WINDOW" ? "#7dff8a" : state === "HOT" ? "#ff5470" : "#5b8fd6");
  ctx.strokeStyle = "#ffffff";
  ctx.lineWidth = 1.5;
  ctx.strokeRect(VIEW_W - 266 + (win.lo / 100) * 238, VIEW_H - 54, ((win.hi - win.lo) / 100) * 238, 16);
  // Brake bar.
  ctx.fillStyle = player.brakeBoosting ? "#ffb340" : "#ffffff";
  ctx.fillText(player.brakeBoosting ? "BRAKE BOOST!" : "BRAKE HEAT", VIEW_W - 266, VIEW_H - 26);
  bar(ctx, VIEW_W - 266, VIEW_H - 18, 238, 10, player.brakeHeat / 100, player.brakeBoosting ? "#ffb340" : "#ff8a5c");

  // Centre calls.
  ctx.textAlign = "center";
  if (player.slipstream) {
    ctx.fillStyle = "#38e1ff";
    ctx.font = "800 24px system-ui, sans-serif";
    ctx.fillText("SLIPSTREAM", VIEW_W / 2, VIEW_H - 196);
  }
  if (player.apexPulse > 0) {
    ctx.fillStyle = "#7dff8a";
    ctx.font = "800 24px system-ui, sans-serif";
    ctx.fillText("APEX!", VIEW_W / 2, VIEW_H - 224);
  }
  if (player.drifting && race.mode !== "drift") {
    ctx.fillStyle = "#ffd23f";
    ctx.font = "800 20px system-ui, sans-serif";
    ctx.fillText("DRIFT x" + race.drift.chain, VIEW_W / 2, VIEW_H - 168);
  }
  ctx.restore();
}

function drawStartLights(ctx, race) {
  const launch = race.launch;
  ctx.save();
  drawPanel(ctx, VIEW_W / 2 - 190, 150, 380, 130, 0.85);
  ctx.fillStyle = "#ffffff";
  ctx.font = "800 26px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("GET READY", VIEW_W / 2, 188);
  for (let i = 0; i < 5; i++) {
    const lit = i < launch.lights;
    ctx.fillStyle = lit ? "#ff2d2d" : "#3a4356";
    ctx.beginPath();
    ctx.arc(VIEW_W / 2 - 120 + i * 60, 232, 22, 0, 6.2832);
    ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,0.5)";
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  ctx.font = "600 15px system-ui, sans-serif";
  ctx.fillStyle = "#bcd6f5";
  ctx.fillText("Throttle on lights-out — early throttle is a jump start", VIEW_W / 2, 272);
  ctx.restore();
}

function drawBanner(ctx, banner) {
  const t = banner.t / banner.dur;
  const alpha = t < 0.15 ? t / 0.15 : t > 0.8 ? (1 - t) / 0.2 : 1;
  ctx.save();
  ctx.globalAlpha = clamp(alpha, 0, 1);
  ctx.textAlign = "center";
  ctx.font = "800 64px system-ui, sans-serif";
  ctx.strokeStyle = "rgba(8,16,32,0.85)";
  ctx.lineWidth = 8;
  ctx.strokeText(banner.text, VIEW_W / 2, 150);
  ctx.fillStyle = banner.color || "#ffffff";
  ctx.fillText(banner.text, VIEW_W / 2, 150);
  if (banner.sub) {
    ctx.font = "700 24px system-ui, sans-serif";
    ctx.lineWidth = 5;
    ctx.strokeText(banner.sub, VIEW_W / 2, 186);
    ctx.fillStyle = "#dbe9fa";
    ctx.fillText(banner.sub, VIEW_W / 2, 186);
  }
  ctx.restore();
}

function drawPopups(ctx, popups) {
  ctx.save();
  ctx.textAlign = "center";
  popups.forEach((popup, i) => {
    ctx.globalAlpha = clamp(1 - popup.t / 2.2, 0, 1);
    ctx.font = "800 30px system-ui, sans-serif";
    ctx.strokeStyle = "rgba(8,16,32,0.85)";
    ctx.lineWidth = 6;
    const y = 250 + i * 38 - popup.t * 14;
    ctx.strokeText(popup.text, VIEW_W / 2, y);
    ctx.fillStyle = popup.color || "#ffd23f";
    ctx.fillText(popup.text, VIEW_W / 2, y);
  });
  ctx.restore();
}
