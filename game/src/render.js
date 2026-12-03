import { clamp, formatTime, formatDelta } from "./random.js";
import { SEGMENT_LENGTH, RUMBLE_LENGTH, THEME_GROUND, buildMapPoints } from "./tracks.js";
import { speedToKmh, tyreState, tyreWindow } from "./race.js";
import { drawEffects, drawSpeedLines, emitDriftSmoke, emitNitroFlame, emitSpray, emitSparks } from "./effects.js";

export const VIEW_W = 1280;
export const VIEW_H = 720;
const CAMERA_HEIGHT = 1050, ROAD_W = 2100, CAR_WORLD_W = 650, PLAYER_Z = 882, DEPTH = 0.84;

export function createView(seed) { return { seed: seed || 7, time: 0, shake: 0, mapCache: new Map() }; }

export function roundRect(c, x, y, w, h, r) {
 c.beginPath(); c.moveTo(x + r, y); c.lineTo(x + w - r, y);
 c.arcTo(x + w, y, x + w, y + r, r); c.lineTo(x + w, y + h - r);
 c.arcTo(x + w, y + h, x + w - r, y + h, r); c.lineTo(x + r, y + h);
 c.arcTo(x, y + h, x, y + h - r, r); c.lineTo(x, y + r);
 c.arcTo(x, y, x + r, y, r); c.closePath();
}

export function F(c, w, s) { c.font = w + " " + s + "px system-ui, sans-serif"; }
export function T(c, t, x, y, w, s, col) { c.fillStyle = col; F(c, w, s); c.fillText(t, x, y); }
export function R(c, x, y, w, h, col) { c.fillStyle = col; c.fillRect(x, y, w, h); }
export function RR(c, x, y, w, h, r, col) { c.fillStyle = col; roundRect(c, x, y, w, h, r); c.fill(); }
export function FM(c, w, s) { c.font = w + " " + s + "px ui-monospace, monospace"; }
function dot(c, x, y, r, col) { c.fillStyle = col; c.beginPath(); c.arc(x, y, r, 0, 6.2832); c.fill(); }

export function drawPanel(c, x, y, w, h, alpha = 0.72) {
 c.fillStyle = "rgba(8,16,32," + alpha + ")"; roundRect(c, x, y, w, h, 12); c.fill();
 c.strokeStyle = "rgba(140,190,255,0.35)"; c.lineWidth = 1.5; c.stroke();
}

export function shade(hex, factor) {
 const n = parseInt(hex.slice(1), 16), ch = (v) => clamp(Math.round(v * factor), 0, 255);
 return "rgb(" + ch((n >> 16) & 255) + "," + ch((n >> 8) & 255) + "," + ch(n & 255) + ")";
}

function mixToward(hex, target, t) {
 const a = parseInt(hex.slice(1), 16), b = parseInt(target.slice(1), 16);
 const ch = (v, u) => Math.round(v + (u - v) * t);
 return "rgb(" + ch((a >> 16) & 255, (b >> 16) & 255) + "," + ch((a >> 8) & 255, (b >> 8) & 255) + "," + ch(a & 255, b & 255) + ")";
}

const RIDGE_FAR = [0.42, 0.3, 0.46, 0.26, 0.38, 0.52, 0.33, 0.44, 0.28, 0.4, 0.5, 0.31];
const RIDGE_NEAR = [0.55, 0.4, 0.62, 0.44, 0.58, 0.38, 0.66, 0.47, 0.56, 0.42, 0.6, 0.45];

export function drawSky(c, weather, theme, view) {
 const grad = c.createLinearGradient(0, 0, 0, VIEW_H * 0.62);
 grad.addColorStop(0, weather.skyTop); grad.addColorStop(0.55, weather.skyMid); grad.addColorStop(1, weather.skyLow);
 R(c, 0, 0, VIEW_W, VIEW_H, grad);
 c.globalAlpha = weather.id === "fog" ? 0.35 : 0.9;
 dot(c, theme === "aurora" ? 300 : 1010, 108, weather.id === "night" ? 30 : 44, weather.sun);
 c.globalAlpha = 1;
 if (weather.id === "night") for (let i = 0; i < 60; i++) R(c, (i * 173 + 41) % VIEW_W, (i * 97 + 13) % 240, 2, 2, "rgba(255,255,255,0.8)");
 if (theme === "aurora") {
  c.save(); c.globalAlpha = 0.35;
  for (let band = 0; band < 3; band++) {
   c.fillStyle = ["#3dffb0", "#38e1ff", "#c9a7ff"][band]; c.beginPath(); c.moveTo(0, 60 + band * 26);
   for (let x = 0; x <= VIEW_W; x += 80) c.lineTo(x, 60 + band * 26 + Math.sin(x / 140 + view.time * 0.4 + band) * 16);
   c.lineTo(VIEW_W, 0); c.lineTo(0, 0); c.closePath(); c.fill();
  }
  c.restore();
 }
 const horizon = VIEW_H * 0.52;
 if (theme === "neon" || theme === "oldtown" || theme === "harbor") {
  const sc = shade(weather.skyTop, 0.7);
  for (let i = 0; i < 22; i++) { const bh = 60 + ((i * 113) % 130); R(c, i * 60 - 10, horizon - bh, 40 + ((i * 67) % 50), bh, sc); }
 } else {
  drawRidge(c, RIDGE_FAR, horizon, 150, mixToward(weather.skyMid, "#22304d", 0.45));
  drawRidge(c, RIDGE_NEAR, horizon, 100, mixToward(weather.skyMid, "#16233c", 0.6));
 }
 drawLandmarks(c, theme, weather, view, horizon);
}

function drawLandmarks(c, theme, weather, view, H) {
 const px = ((view.parallax || 0) % 480 + 480) % 480;
 const far = mixToward(weather.skyMid, "#1d2c47", 0.55), mid = mixToward(weather.skyMid, "#142238", 0.7);
 c.save();
 if (theme === "coast" || theme === "tide" || theme === "harbor") {
  R(c, 0, H - 26, VIEW_W, 26, mixToward(weather.skyMid, "#1f6f9f", 0.45));
  for (let i = 0; i < 26; i++) R(c, (i * 97 + px * 0.4) % VIEW_W, H - 20 + (i % 3) * 6, 22, 2, "rgba(255,255,255,0.35)");
  const bx = 190 - px * 0.25;
  c.strokeStyle = mid; c.lineWidth = 7;
  c.beginPath(); c.moveTo(bx - 260, H - 34); c.lineTo(bx + 660, H - 34); c.stroke();
  c.lineWidth = 5;
  for (const tx of [bx, bx + 400]) { c.beginPath(); c.moveTo(tx, H); c.lineTo(tx, H - 128); c.stroke(); }
  c.lineWidth = 2.5;
  c.beginPath(); c.moveTo(bx - 260, H - 36); c.quadraticCurveTo(bx + 200, H - 150, bx + 660, H - 36); c.stroke();
  c.lineWidth = 1.5;
  for (let i = 0; i <= 10; i++) { const cx = bx - 40 + i * 52; c.beginPath(); c.moveTo(cx, H - 128 + Math.abs(i - 5) * 13); c.lineTo(cx, H - 34); c.stroke(); }
  polygon(c, 0, H, 0, H - 92, 120, H - 62, 210, H, far);
  polygon(c, VIEW_W, H, VIEW_W, H - 104, VIEW_W - 150, H - 70, VIEW_W - 240, H, far);
 } else if (theme === "volcano") {
  const vx = 830 - px * 0.2;
  polygon(c, vx - 300, H, vx - 40, H - 190, vx + 40, H - 190, vx + 300, H, mid);
  c.fillStyle = "#ff7a2f";
  c.beginPath(); c.moveTo(vx - 40, H - 190); c.lineTo(vx + 40, H - 190); c.lineTo(vx + 16, H - 96); c.lineTo(vx - 8, H - 150); c.lineTo(vx - 22, H - 96); c.closePath(); c.fill();
  for (let i = 0; i < 4; i++) dot(c, vx + Math.sin(view.time * 0.7 + i) * 14, H - 205 - i * 22, 15 + i * 7, "rgba(240,240,245,0.5)");
  tri(c, 0, H, 170, H - 80, 340, H, far);
 } else if (theme === "alpine" || theme === "aurora") {
  for (let layer = 0; layer < 3; layer++) {
   const base = H - layer * 8, hh = 190 - layer * 42, off = px * (0.12 + layer * 0.1);
   for (let i = -1; i < 5; i++) {
    const cx = i * 330 - off + layer * 90, w = 300 - layer * 30;
    tri(c, cx - w / 2, base, cx, base - hh, cx + w / 2, base, layer === 2 ? mid : far);
    c.fillStyle = "#ffffff";
    c.beginPath(); c.moveTo(cx - w * 0.13, base - hh * 0.72); c.lineTo(cx, base - hh); c.lineTo(cx + w * 0.13, base - hh * 0.72); c.lineTo(cx + w * 0.05, base - hh * 0.62); c.lineTo(cx - w * 0.04, base - hh * 0.66); c.closePath(); c.fill();
   }
  }
 } else if (theme === "canyon" || theme === "desert") {
  for (let layer = 0; layer < 2; layer++) {
   const off = px * (0.15 + layer * 0.12), hh = 120 - layer * 34;
   for (let i = -1; i < 4; i++) { const cx = i * 420 - off + layer * 130;
    polygon(c, cx - 170, H, cx - 102, H - hh, cx + 102, H - hh, cx + 170, H, layer ? mid : far); }
  }
  R(c, 0, H - 118, VIEW_W, 5, "rgba(255,255,255,0.16)"); R(c, 0, H - 84, VIEW_W, 4, "rgba(255,255,255,0.16)");
 } else if (theme === "jungle" || theme === "sakura") {
  c.fillStyle = far; c.beginPath(); c.moveTo(0, H);
  for (let x = 0; x <= VIEW_W; x += 80) c.lineTo(x, H - 70 - Math.sin((x + px) / 130) * 26);
  c.lineTo(VIEW_W, H); c.closePath(); c.fill();
  c.fillStyle = mid; c.beginPath(); c.moveTo(0, H);
  for (let x = 0; x <= VIEW_W; x += 80) c.lineTo(x, H - 34 - Math.cos((x + px * 1.6) / 110) * 16);
  c.lineTo(VIEW_W, H); c.closePath(); c.fill();
  if (theme === "sakura") for (let i = 0; i < 20; i++) R(c, (i * 131 + px * 2) % VIEW_W, H - 60 - (i % 4) * 14, 5, 3, "rgba(255,183,213,0.8)");
 }
 drawLandmarkLayer(c, theme, weather, view, H, px, far, mid);
 c.restore();
}

function drawLandmarkLayer(c, theme, weather, view, H, px, far, mid) {
 const near = mixToward(weather.skyMid, "#0d1830", 0.82);
 if (theme === "coast" || theme === "tide" || theme === "oldtown") {
  const fx = 1080 - px * 0.55, fy = H - 96, r = 62;
  c.strokeStyle = near; c.lineWidth = 4;
  c.beginPath(); c.moveTo(fx - 34, H); c.lineTo(fx, fy); c.lineTo(fx + 34, H); c.stroke();
  c.beginPath(); c.arc(fx, fy, r, 0, 6.2832); c.stroke();
  for (let i = 0; i < 8; i++) { const a = view.time * 0.2 + (i / 8) * 6.2832;
   c.beginPath(); c.moveTo(fx, fy); c.lineTo(fx + Math.cos(a) * r, fy + Math.sin(a) * r); c.stroke();
   dot(c, fx + Math.cos(a) * r, fy + Math.sin(a) * r + 4, 4, NEON_COLORS[i % 6]); }
  const gx = 60 - px * 0.4;
  R(c, gx, H - 58, 190, 58, near); R(c, gx - 8, H - 70, 206, 12, near);
  for (let r2 = 0; r2 < 3; r2++) for (let cc = 0; cc < 14; cc++) R(c, gx + 8 + cc * 13, H - 50 + r2 * 14, 7, 7, NEON_COLORS[(r2 * 5 + cc * 3) % 6]);
 } else if (theme === "harbor") {
  const sx = 880 - px * 0.5;
  polygon(c, sx - 150, H - 8, sx - 110, H - 34, sx + 110, H - 34, sx + 150, H - 8, near);
  R(c, sx - 70, H - 66, 80, 32, near); R(c, sx + 30, H - 84, 22, 50, near);
  for (let i = 0; i < 5; i++) R(c, sx - 60 + i * 16, H - 56, 7, 7, "#ffd23f");
 } else if (theme === "desert" || theme === "canyon" || theme === "volcano") {
  for (let i = -1; i < 4; i++) { const sx = i * 380 - px * 0.45 + 140, sh = 120 + (i % 2) * 36;
   polygon(c, sx - 34, H, sx - 12, H - sh, sx + 10, H - sh, sx + 34, H, i % 2 ? near : mid);
   R(c, sx - 20, H - sh * 0.55, 40, 4, "rgba(255,235,200,0.25)"); }
  if (theme === "volcano") { c.strokeStyle = "#ff7a2f"; c.lineWidth = 5;
   c.beginPath(); c.moveTo(830 - px * 0.2, H - 186); c.lineTo(806 - px * 0.2, H - 60); c.stroke();
   c.beginPath(); c.moveTo(842 - px * 0.2, H - 186); c.lineTo(866 - px * 0.2, H - 84); c.stroke(); }
 } else if (theme === "alpine" || theme === "aurora") {
  c.strokeStyle = near; c.lineWidth = 3;
  c.beginPath(); c.moveTo(-20, H - 150); c.lineTo(VIEW_W + 20, H - 178); c.stroke();
  for (let i = 0; i < 5; i++) { const t = ((view.time * 0.03 + i / 5) % 1), cx = t * (VIEW_W + 60) - 30, cy = H - 150 - t * 28;
   c.beginPath(); c.moveTo(cx, cy); c.lineTo(cx, cy + 12); c.stroke(); R(c, cx - 9, cy + 12, 18, 13, "#c93a3a"); }
  for (const tx of [180 - px * 0.5, 760 - px * 0.5, 1180 - px * 0.5]) { c.beginPath(); c.moveTo(tx, H); c.lineTo(tx, H - 148); c.stroke(); }
 } else if (theme === "neon") {
  for (let i = 0; i < 3; i++) { const hx = 240 + i * 400 - px * 0.5, hy = H - 190 - (i % 2) * 36;
   c.strokeStyle = NEON_COLORS[i % 6]; c.lineWidth = 4; c.globalAlpha = 0.8;
   c.beginPath(); c.arc(hx, hy, 34, 0, 6.2832); c.stroke();
   c.beginPath(); c.arc(hx, hy, 19, 0, 6.2832); c.stroke(); c.globalAlpha = 1; }
 } else if (theme === "sakura") {
  const tx = 1010 - px * 0.5;
  R(c, tx - 52, H - 96, 13, 96, "#8e2a20"); R(c, tx + 39, H - 96, 13, 96, "#8e2a20");
  R(c, tx - 78, H - 116, 156, 12, "#75221a"); R(c, tx - 62, H - 84, 124, 9, "#75221a");
 } else if (theme === "jungle") {
  for (let i = 0; i < 4; i++) { const cx = 140 + i * 330 - px * 0.5;
   c.fillStyle = near;
   c.beginPath(); c.arc(cx, H - 62, 58, 0, 6.2832); c.arc(cx - 44, H - 44, 38, 0, 6.2832); c.arc(cx + 46, H - 46, 40, 0, 6.2832); c.fill();
   R(c, cx - 5, H - 40, 10, 40, near); }
 }
}

function drawRidge(c, ridge, horizon, height, color) {
 c.fillStyle = color; c.beginPath(); c.moveTo(0, horizon);
 const step = VIEW_W / (ridge.length - 1);
 for (let i = 0; i < ridge.length; i++) c.lineTo(i * step, horizon - ridge[i] * height);
 c.lineTo(VIEW_W, horizon); c.closePath(); c.fill();
}

function project(point, cameraX, cameraY, cameraZ) {
 const scale = DEPTH / Math.max(1, point.z - cameraZ);
 point.screenX = Math.round(VIEW_W / 2 + scale * (point.x - cameraX) * VIEW_W / 2);
 point.screenY = Math.round(VIEW_H / 2 - scale * (point.y - cameraY) * VIEW_H / 2);
 point.screenW = Math.round(scale * ROAD_W * VIEW_W / 2);
 point.scale = scale;
 return point;
}

function polygon(c, x1, y1, x2, y2, x3, y3, x4, y4, color) {
 c.fillStyle = color; c.beginPath();
 c.moveTo(x1, y1); c.lineTo(x2, y2); c.lineTo(x3, y3); c.lineTo(x4, y4);
 c.closePath(); c.fill();
}

const FOG_DENSITY = { day: 0, dusk: 1.1, night: 2.0, rain: 3.0, fog: 6.5, snow: 3.6 };

function roadColors(theme, weatherId, group) {
 const ground = THEME_GROUND[theme] || THEME_GROUND.coast, dark = group === 0;
 return { ground: ground[group], road: dark ? "#3a3f47" : "#42474f", rumble: dark ? "#c93a3a" : "#eef1f4", lane: "#e8edf4", fog: FOG_DENSITY[weatherId] || 0 };
}

export function brakePaintFor(seg, braking) {
 if (!seg || !(seg.brakeLine > 0)) return null;
 const deep = seg.brakeLine >= 0.45;
 return { color: braking && deep ? "#7dff8a" : deep ? "#ff7847" : "#ffb340", alpha: 0.65 + 0.35 * seg.brakeLine, width: deep ? 0.13 : 0.1, deep };
}

function renderSegment(c, seg, theme, weatherId, braking) {
 const p1 = seg.p1, p2 = seg.p2;
 const x1 = p1.screenX, y1 = p1.screenY, w1 = p1.screenW, x2 = p2.screenX, y2 = p2.screenY, w2 = p2.screenW;
 const group = Math.floor(seg.index / RUMBLE_LENGTH) % 2;
 const colors = roadColors(theme, weatherId, group);
 const fogT = clamp(1 - Math.exp(-colors.fog * (seg.fog || 0)), 0, 0.92);
 const ground = fogT > 0.02 ? mixToward(colors.ground.startsWith("#") ? colors.ground : "#57a85a", "#aebfd0", fogT * 0.7) : colors.ground;
 c.fillStyle = ground; c.fillRect(0, y2, VIEW_W, y1 - y2);
 const rumble = seg.sand ? "#e8c88a" : colors.rumble;
 polygon(c, x1 - w1 - w1 / 6, y1, x1 - w1, y1, x2 - w2, y2, x2 - w2 - w2 / 6, y2, rumble);
 polygon(c, x1 + w1 + w1 / 6, y1, x1 + w1, y1, x2 + w2, y2, x2 + w2 + w2 / 6, y2, rumble);
 polygon(c, x1 - w1, y1, x1 + w1, y1, x2 + w2, y2, x2 - w2, y2, seg.sand ? "#4c463c" : colors.road);
 if (seg.sand) {
  polygon(c, x1 - w1, y1, x1 - w1 * 0.68, y1, x2 - w2 * 0.68, y2, x2 - w2, y2, "rgba(232,200,138,0.55)");
  polygon(c, x1 + w1 * 0.68, y1, x1 + w1, y1, x2 + w2, y2, x2 + w2 * 0.68, y2, "rgba(232,200,138,0.55)");
  if (group === 0) polygon(c, x1 - w1 * 0.34, y1, x1 + w1 * 0.34, y1, x2 + w2 * 0.34, y2, x2 - w2 * 0.34, y2, "rgba(232,200,138,0.16)");
 }
 if (group === 0) {
  const lw1 = w1 * 0.02, lw2 = w2 * 0.02;
  for (const f of [0, -0.5, 0.5]) polygon(c, x1 + f * w1 - lw1, y1, x1 + f * w1 + lw1, y1, x2 + f * w2 + lw2, y2, x2 + f * w2 - lw2, y2, colors.lane);
 }
 const paint = w1 > 480 ? null : brakePaintFor(seg, braking);
 if (paint) {
  const cx1 = x1 + seg.brakeX * w1, cx2 = x2 + seg.brakeX * w2;
  const pw1 = Math.max(1, w1 * paint.width), pw2 = Math.max(1, w2 * paint.width);
  c.save(); c.globalAlpha = paint.alpha;
  polygon(c, cx1 - pw1, y1, cx1 + pw1, y1, cx2 + pw2, y2, cx2 - pw2, y2, paint.color);
  if (seg.brakeDist === 6) polygon(c, cx1 - pw1 * 2.6, y1, cx1 + pw1 * 2.6, y1, cx2 + pw2 * 2.6, y2, cx2 - pw2 * 2.6, y2, "#ff2d2d");
  c.restore();
 }
 if (seg.golden) polygon(c, x1 - w1, y1, x1 + w1, y1, x2 + w2, y2, x2 - w2, y2, "rgba(255,196,0,0.5)");
 if (seg.index === 0) {
  for (let i = 0; i < 8; i++) {
   const fx1 = x1 - w1 + (2 * w1 * i) / 8, fx2 = x1 - w1 + (2 * w1 * (i + 1)) / 8;
   const gx1 = x2 - w2 + (2 * w2 * i) / 8, gx2 = x2 - w2 + (2 * w2 * (i + 1)) / 8;
   polygon(c, fx1, y1, fx2, y1, gx2, y2, gx1, y2, i % 2 ? "#11151d" : "#eef1f4");
  }
 }
}

const BODY_SHAPES = {
 formula: [[-0.5, 0], [-0.18, -0.55], [-0.08, -0.95], [0.08, -0.95], [0.18, -0.55], [0.5, 0]],
 muscle: [[-0.5, 0], [-0.5, -0.45], [-0.3, -0.5], [-0.22, -0.85], [0.22, -0.85], [0.3, -0.5], [0.5, -0.45], [0.5, 0]],
 hatch: [[-0.46, 0], [-0.44, -0.6], [-0.26, -0.92], [0.26, -0.92], [0.44, -0.6], [0.46, 0]],
 proto: [[-0.5, 0], [-0.48, -0.4], [-0.16, -0.55], [-0.12, -0.9], [0.12, -0.9], [0.16, -0.55], [0.48, -0.4], [0.5, 0]],
 endurance: [[-0.5, 0], [-0.48, -0.4], [-0.16, -0.55], [-0.12, -0.9], [0.12, -0.9], [0.16, -0.55], [0.48, -0.4], [0.5, 0]],
 rally: [[-0.48, 0], [-0.46, -0.55], [-0.24, -0.88], [0.24, -0.88], [0.46, -0.55], [0.48, 0]],
 classic: [[-0.5, 0], [-0.48, -0.4], [-0.3, -0.8], [0, -0.95], [0.3, -0.8], [0.48, -0.4], [0.5, 0]],
 electric: [[-0.5, 0], [-0.42, -0.5], [-0.2, -0.85], [0, -0.95], [0.2, -0.85], [0.42, -0.5], [0.5, 0]],
 drift: [[-0.5, 0], [-0.48, -0.42], [-0.24, -0.5], [-0.18, -0.84], [0.18, -0.84], [0.24, -0.5], [0.48, -0.42], [0.5, 0]],
 buggy: [[-0.44, 0], [-0.4, -0.35], [-0.2, -0.4], [-0.16, -0.8], [0.16, -0.8], [0.2, -0.4], [0.4, -0.35], [0.44, 0]],
 hyper: [[-0.5, 0], [-0.46, -0.38], [-0.14, -0.52], [-0.1, -0.82], [0.1, -0.82], [0.14, -0.52], [0.46, -0.38], [0.5, 0]],
 gt: [[-0.5, 0], [-0.48, -0.42], [-0.26, -0.5], [-0.2, -0.86], [0.2, -0.86], [0.26, -0.5], [0.48, -0.42], [0.5, 0]],
};

function carBodyPath(c, x, y, w, h, shape) {
 const pts = BODY_SHAPES[shape] || BODY_SHAPES.gt;
 c.beginPath();
 pts.forEach((p, i) => { const px = x + p[0] * w, py = y + p[1] * h; i ? c.lineTo(px, py) : c.moveTo(px, py); });
 c.closePath();
}

export function drawCarSprite(c, x, y, w, car, opts = {}) {
 const h = w * 0.52, ghost = opts.ghost;
 c.save();
 if (ghost) c.globalAlpha = 0.45;
 if (opts.angle) { c.translate(x, y); c.rotate(opts.angle * 0.18); c.translate(-x, -y); }
 c.fillStyle = "rgba(0,0,0,0.3)"; c.beginPath();
 c.ellipse(x, y + h * 0.04, w * 0.52, h * 0.1, 0, 0, 6.2832); c.fill();
 const buggy = car.shape === "buggy", wheelW = w * (buggy ? 0.2 : 0.16), wheelH = h * (buggy ? 0.42 : 0.3);
 R(c, x - w * 0.5, y - wheelH, wheelW, wheelH, "#14181f"); R(c, x + w * 0.5 - wheelW, y - wheelH, wheelW, wheelH, "#14181f");
 c.fillStyle = ghost ? "#9fd8ff" : car.color;
 carBodyPath(c, x, y, w, h, car.shape); c.fill();
 c.strokeStyle = "rgba(10,14,24,0.55)"; c.lineWidth = Math.max(1, w * 0.012); c.stroke();
 polygon(c, x - w * 0.17, y - h * 0.52, x - w * 0.12, y - h * 0.84, x + w * 0.12, y - h * 0.84, x + w * 0.17, y - h * 0.52, ghost ? "rgba(200,235,255,0.8)" : "#1c2430");
 R(c, x - w * 0.46, y - h * 0.3, w * 0.92, h * 0.09, ghost ? "#d8f2ff" : car.accent);
 if (["gt", "formula", "proto", "hyper", "drift", "endurance", "rally"].includes(car.shape)) {
  const wc = ghost ? "#bfe6ff" : "#1c2430";
  R(c, x - w * 0.44, y - h * 1.02, w * 0.88, h * 0.09, wc); R(c, x - w * 0.3, y - h * 0.95, w * 0.06, h * 0.2, wc); R(c, x + w * 0.24, y - h * 0.95, w * 0.06, h * 0.2, wc);
 }
 const tail = opts.braking ? "#ff2d2d" : "#a83232";
 R(c, x - w * 0.42, y - h * 0.42, w * 0.14, h * 0.08, tail); R(c, x + w * 0.28, y - h * 0.42, w * 0.14, h * 0.08, tail);
 if (buggy) {
  c.strokeStyle = "#1c2430"; c.lineWidth = Math.max(1.5, w * 0.02); c.beginPath();
  c.moveTo(x - w * 0.2, y - h * 0.4); c.lineTo(x - w * 0.16, y - h * 0.82); c.lineTo(x + w * 0.16, y - h * 0.82); c.lineTo(x + w * 0.2, y - h * 0.4); c.stroke();
 }
 c.restore();
}

export function drawCarLabel(c, x, yTop, text, kind, carW) {
 c.save(); F(c, 700, clamp(carW * 0.11, 11, 17));
 const tw = c.measureText(text).width + 16, lx = x - tw / 2, ly = yTop - 26;
 c.fillStyle = kind === "ghost" ? "rgba(20,90,140,0.85)" : "rgba(8,16,32,0.82)";
 roundRect(c, lx, ly, tw, 22, 11); c.fill();
 c.strokeStyle = kind === "ghost" ? "#38e1ff" : "rgba(180,215,255,0.6)"; c.lineWidth = 1.2; c.stroke();
 c.fillStyle = "#ffffff"; c.textAlign = "center"; c.fillText(text, x, ly + 15);
 c.restore();
}

function drawBeam(c, x, y, w, len, alpha) {
 const h = w * 0.52, topY = y - h * 0.32 - len;
 const grad = c.createLinearGradient(0, y - h * 0.3, 0, topY);
 grad.addColorStop(0, "rgba(255,244,190," + alpha + ")"); grad.addColorStop(1, "rgba(255,244,190,0)");
 c.save(); c.globalCompositeOperation = "lighter"; c.fillStyle = grad;
 for (const side of [-1, 1]) {
  const hx = x + side * w * 0.3;
  c.beginPath(); c.moveTo(hx - w * 0.05, y - h * 0.32); c.lineTo(hx + w * 0.05, y - h * 0.32);
  c.lineTo(hx + side * w * 0.34, topY); c.lineTo(hx - side * w * 0.1, topY); c.closePath(); c.fill();
 }
 c.restore();
}

function drawTowStreaks(c, x, y, w, time) {
 c.save(); c.strokeStyle = "rgba(56,225,255,0.75)"; c.lineWidth = 3; c.lineCap = "round";
 const dash = (time * 520) % 46;
 for (const side of [-1, 1]) for (let i = 0; i < 3; i++) {
  const sx = x + side * (w * 0.42 + i * 9), sy = y - 6 + i * 7 + dash * 0.4;
  c.beginPath(); c.moveTo(sx, sy - 30); c.lineTo(sx + side * 7, sy + 12); c.stroke();
 }
 c.restore();
}

const NEON_WORDS = ["APEX", "GHOST GP", "RAMEN", "HOTEL", "NEON", "CLUB 9", "SUSHI", "TURBO"];
const NEON_COLORS = ["#ff5470", "#38e1ff", "#ffe14d", "#7dff8a", "#c9a7ff", "#ff9f43"];

function tri(ctx, a, b, c, d, e, f, col) { ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(a, b); ctx.lineTo(c, d); ctx.lineTo(e, f); ctx.closePath(); ctx.fill(); }

function drawObject(c, kind, x, y, w, seed, weatherId, time) {
 const h = w * 1.6, X = (f) => x + w * f, Y = (f) => y - h * f;
 c.save();
 switch (kind) {
  case "palm": {
   c.strokeStyle = "#7a4a2b"; c.lineWidth = Math.max(2, w * 0.08);
   c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(X(0.1), Y(0.6), X(0.22), Y(0.85)); c.stroke();
   c.strokeStyle = "#2f9e44"; c.lineWidth = Math.max(2, w * 0.06);
   for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI - 0.2;
    c.beginPath(); c.moveTo(X(0.22), Y(0.85));
    c.quadraticCurveTo(X(0.22) + Math.cos(a) * w * 0.4, Y(0.85) - Math.sin(a) * h * 0.25, X(0.22) + Math.cos(a) * w * 0.55, Y(0.7) - Math.sin(a) * h * 0.18);
    c.stroke(); }
   break;
  }
  case "pine": {
   R(c, X(-0.05), Y(0.25), w * 0.1, h * 0.25, "#5a3d24");
   for (let i = 0; i < 3; i++) { const tw = w * (0.9 - i * 0.22), ty = Y(0.2 + i * 0.24);
    tri(c, x - tw / 2, ty, x, ty - h * 0.34, x + tw / 2, ty, "#1f6b3a"); }
   break;
  }
  case "broadleaf": {
   R(c, X(-0.06), Y(0.4), w * 0.12, h * 0.4, "#5a3d24");
   c.fillStyle = "#2e7d32"; c.beginPath();
   c.arc(x, Y(0.62), w * 0.42, 0, 6.2832); c.arc(X(-0.3), Y(0.48), w * 0.3, 0, 6.2832); c.arc(X(0.3), Y(0.48), w * 0.3, 0, 6.2832); c.fill();
   break;
  }
  case "sign": {
   R(c, X(-0.04), Y(0.55), w * 0.08, h * 0.55, "#39424f"); R(c, X(-0.4), Y(0.85), w * 0.8, h * 0.32, "#f4f6f8");
   c.strokeStyle = "#c93a3a"; c.lineWidth = Math.max(2, w * 0.05); c.strokeRect(X(-0.4), Y(0.85), w * 0.8, h * 0.32);
   c.textAlign = "center"; T(c, "GP", x, Y(0.62), 700, Math.max(8, w * 0.2), "#1c2430");
   break;
  }
  case "grandstand": {
   R(c, X(-0.7), Y(0.55), w * 1.4, h * 0.55, "#39424f"); R(c, X(-0.8), Y(0.68), w * 1.6, h * 0.12, "#232a36");
   const dc = ["#ff5470", "#38e1ff", "#ffe14d", "#7dff8a", "#f4f6f8"];
   for (let r = 0; r < 4; r++) for (let cc = 0; cc < 12; cc++) R(c, X(-0.62) + cc * w * 0.105, Y(0.5) + r * h * 0.11, w * 0.07, h * 0.07, dc[(seed + r * 7 + cc * 3) % 5]);
   break;
  }
  case "lighthouse": {
   polygon(c, X(-0.18), y, X(-0.12), Y(0.85), X(0.12), Y(0.85), X(0.18), y, "#f4f6f8");
   R(c, X(-0.155), Y(0.62), w * 0.31, h * 0.16, "#c93a3a"); R(c, X(-0.135), Y(0.3), w * 0.27, h * 0.16, "#c93a3a");
   dot(c, x, Y(0.9), w * 0.09, "#ffd23f");
   break;
  }
  case "rock": {
   c.fillStyle = "#8a8f96"; c.beginPath();
   c.moveTo(X(-0.5), y); c.lineTo(X(-0.25), Y(0.4)); c.lineTo(X(0.05), Y(0.55)); c.lineTo(X(0.4), Y(0.3)); c.lineTo(X(0.5), y); c.closePath(); c.fill();
   tri(c, X(-0.25), Y(0.4), X(0.05), Y(0.55), X(0.12), Y(0.25), "rgba(255,255,255,0.18)");
   break;
  }
  case "tower": {
   const th = h * (1.1 + (seed % 5) * 0.12);
   R(c, X(-0.3), y - th, w * 0.6, th, weatherId === "night" ? "#141c2e" : "#4a5568");
   for (let r = 0; r < 8; r++) for (let cc = 0; cc < 3; cc++) {
    const lit = (seed + r * 3 + cc) % 3 !== 0;
    R(c, X(-0.22) + cc * w * 0.16, y - th + h * 0.08 + r * h * 0.13, w * 0.1, h * 0.08, weatherId === "night" && lit ? "#ffd23f" : "rgba(200,225,255,0.35)"); }
   break;
  }
  case "neon-sign": {
   R(c, X(-0.45), Y(0.8), w * 0.9, h * 0.8, "#141c2e");
   const color = NEON_COLORS[seed % 6];
   c.strokeStyle = color; c.lineWidth = Math.max(2, w * 0.04); c.strokeRect(X(-0.4), Y(0.75), w * 0.8, h * 0.5);
   c.textAlign = "center"; T(c, NEON_WORDS[seed % NEON_WORDS.length], x, Y(0.44), 700, Math.max(9, w * 0.16), color);
   break;
  }
  case "billboard": {
   R(c, X(-0.05), Y(0.5), w * 0.1, h * 0.5, "#39424f"); R(c, X(-0.6), Y(0.95), w * 1.2, h * 0.48, "#e8402f");
   c.textAlign = "center"; T(c, "APEX", x, Y(0.63), 800, Math.max(9, w * 0.2), "#ffffff");
   break;
  }
  case "lamp": {
   c.strokeStyle = "#39424f"; c.lineWidth = Math.max(2, w * 0.05);
   c.beginPath(); c.moveTo(x, y); c.lineTo(x, Y(0.8)); c.lineTo(X(0.25), Y(0.85)); c.stroke();
   dot(c, X(0.27), Y(0.84), w * 0.07, weatherId === "night" || weatherId === "dusk" ? "#ffd23f" : "#d8e2ee");
   break;
  }
  case "chalet": {
   R(c, X(-0.45), Y(0.45), w * 0.9, h * 0.45, "#7a4a2b");
   tri(c, X(-0.55), Y(0.45), x, Y(0.75), X(0.55), Y(0.45), "#4a2f1c");
   R(c, X(-0.25), Y(0.32), w * 0.14, h * 0.14, "#ffd23f"); R(c, X(0.12), Y(0.32), w * 0.14, h * 0.14, "#ffd23f");
   break;
  }
  case "cactus": {
   R(c, X(-0.09), Y(0.7), w * 0.18, h * 0.7, "#2f9e44");
   R(c, X(-0.3), Y(0.5), w * 0.12, h * 0.25, "#2f9e44"); R(c, X(0.18), Y(0.58), w * 0.12, h * 0.3, "#2f9e44");
   break;
  }
  case "mesa": {
   polygon(c, X(-0.8), y, X(-0.45), Y(0.55), X(0.45), Y(0.55), X(0.8), y, "#b0653a");
   R(c, X(-0.45), Y(0.55), w * 0.9, h * 0.08, "rgba(255,255,255,0.15)");
   break;
  }
  case "dune": {
   c.fillStyle = "#e0b878"; c.beginPath();
   c.moveTo(X(-0.8), y); c.quadraticCurveTo(x, Y(0.4), X(0.8), y); c.closePath(); c.fill();
   break;
  }
  case "vine-post": {
   c.strokeStyle = "#5a3d24"; c.lineWidth = Math.max(2, w * 0.05); c.beginPath();
   c.moveTo(X(-0.3), y); c.lineTo(X(-0.3), Y(0.6)); c.moveTo(X(0.3), y); c.lineTo(X(0.3), Y(0.6));
   c.moveTo(X(-0.3), Y(0.6)); c.lineTo(X(0.3), Y(0.6)); c.stroke();
   dot(c, x, Y(0.62), w * 0.3, "#2e7d32");
   break;
  }
  case "waterfall": {
   R(c, X(-0.5), Y(0.9), w, h * 0.9, "#6b7a7c");
   R(c, X(-0.14) + Math.sin(time * 6 + seed) * w * 0.02, Y(0.9), w * 0.28, h * 0.9, "rgba(140,210,255,0.85)");
   break;
  }
  case "crane": {
   c.strokeStyle = "#c9542f"; c.lineWidth = Math.max(2, w * 0.06); c.beginPath();
   c.moveTo(X(-0.25), y); c.lineTo(X(-0.25), Y(0.95)); c.lineTo(X(0.65), Y(0.95));
   c.moveTo(X(-0.25), Y(0.95)); c.lineTo(X(-0.5), Y(0.7));
   c.moveTo(X(0.45), Y(0.95)); c.lineTo(X(0.45), Y(0.55)); c.stroke();
   R(c, X(0.32), Y(0.55), w * 0.26, h * 0.14, "#39424f");
   break;
  }
  case "container": {
   R(c, X(-0.55), Y(0.32), w * 1.1, h * 0.32, ["#c93a3a", "#3f7fbf", "#37c978", "#ffb340"][seed % 4]);
   c.strokeStyle = "rgba(10,14,24,0.4)"; c.lineWidth = Math.max(1, w * 0.02);
   for (let i = 1; i < 5; i++) { c.beginPath(); c.moveTo(X(-0.55) + i * w * 0.22, Y(0.32)); c.lineTo(X(-0.55) + i * w * 0.22, y); c.stroke(); }
   break;
  }
  case "arch": {
   c.fillStyle = "#b0653a"; c.beginPath();
   c.moveTo(X(-0.55), y); c.lineTo(X(-0.55), Y(0.7));
   c.quadraticCurveTo(x, Y(1.05), X(0.55), Y(0.7)); c.lineTo(X(0.55), y); c.lineTo(X(0.28), y); c.lineTo(X(0.28), Y(0.55));
   c.quadraticCurveTo(x, Y(0.8), X(-0.28), Y(0.55)); c.lineTo(X(-0.28), y); c.closePath(); c.fill();
   break;
  }
  case "ice-spike": {
   tri(c, X(-0.25), y, x, Y(0.85), X(0.25), y, "#bfe6ff");
   tri(c, x, Y(0.85), X(0.1), Y(0.3), X(-0.05), Y(0.3), "rgba(255,255,255,0.5)");
   break;
  }
  case "ferris": {
   const cy = Y(0.62), r = w * 0.46, spin = time * 0.25 + seed;
   c.strokeStyle = "#39424f"; c.lineWidth = Math.max(2, w * 0.045);
   c.beginPath(); c.moveTo(X(-0.3), y); c.lineTo(x, cy); c.lineTo(X(0.3), y); c.stroke();
   c.beginPath(); c.arc(x, cy, r, 0, 6.2832); c.stroke();
   for (let i = 0; i < 6; i++) { const a = spin + (i / 6) * 6.2832, px = x + Math.cos(a) * r, py = cy + Math.sin(a) * r;
    c.beginPath(); c.moveTo(x, cy); c.lineTo(px, py); c.stroke();
    R(c, px - w * 0.05, py, w * 0.1, h * 0.07, NEON_COLORS[(seed + i) % 6]); }
   break;
  }
  case "spire": {
   polygon(c, X(-0.34), y, X(-0.13), Y(0.92), X(0.1), Y(0.92), X(0.34), y, "#a85f36");
   polygon(c, X(-0.13), Y(0.92), X(0.1), Y(0.92), X(0.16), Y(0.6), X(-0.18), Y(0.6), "#c47a48");
   R(c, X(-0.24), Y(0.42), w * 0.48, h * 0.05, "rgba(255,235,200,0.35)"); R(c, X(-0.2), Y(0.24), w * 0.4, h * 0.04, "rgba(255,235,200,0.3)");
   break;
  }
  case "lift": {
   c.strokeStyle = "#39424f"; c.lineWidth = Math.max(2, w * 0.04);
   for (const px of [X(-0.42), X(0.42)]) { c.beginPath(); c.moveTo(px, y); c.lineTo(px, Y(0.78)); c.stroke(); }
   c.beginPath(); c.moveTo(X(-0.55), Y(0.72)); c.lineTo(X(0.55), Y(0.84)); c.stroke();
   for (let i = 0; i < 3; i++) { const t = ((time * 0.06 + i / 3 + (seed % 7) * 0.05) % 1), cx = X(-0.5) + t * w, cy = Y(0.74 + t * 0.1);
    c.beginPath(); c.moveTo(cx, cy); c.lineTo(cx, cy + h * 0.1); c.stroke(); R(c, cx - w * 0.07, cy + h * 0.1, w * 0.14, h * 0.11, "#c93a3a"); }
   break;
  }
  case "torii": {
   R(c, X(-0.34), Y(0.78), w * 0.1, h * 0.78, "#c93a2e"); R(c, X(0.24), Y(0.78), w * 0.1, h * 0.78, "#c93a2e");
   R(c, X(-0.52), Y(0.92), w * 1.04, h * 0.09, "#a82e24"); R(c, X(-0.42), Y(0.66), w * 0.84, h * 0.07, "#a82e24");
   R(c, X(-0.03), Y(0.83), w * 0.06, h * 0.17, "#a82e24");
   break;
  }
  case "ship": {
   polygon(c, X(-0.55), Y(0.1), X(-0.42), Y(0.3), X(0.42), Y(0.3), X(0.55), Y(0.1), "#2b3648");
   R(c, X(-0.3), Y(0.52), w * 0.34, h * 0.22, "#e8edf4"); R(c, X(0.1), Y(0.62), w * 0.12, h * 0.32, "#c9542f");
   for (let i = 0; i < 4; i++) R(c, X(-0.26) + i * w * 0.08, Y(0.44), w * 0.045, h * 0.05, "#ffd23f");
   R(c, X(-0.55), Y(0.08), w * 1.1, h * 0.03, "rgba(255,255,255,0.4)");
   break;
  }
  case "holo": {
   c.save(); c.globalAlpha = 0.75 + 0.25 * Math.sin(time * 3 + seed);
   c.strokeStyle = NEON_COLORS[seed % 6]; c.lineWidth = Math.max(2, w * 0.06);
   c.beginPath(); c.arc(x, Y(0.55), w * 0.3, 0, 6.2832); c.stroke();
   c.beginPath(); c.arc(x, Y(0.55), w * 0.17, 0, 6.2832); c.stroke(); c.restore();
   R(c, X(-0.03), Y(0.2), w * 0.06, h * 0.2, "#39424f");
   break;
  }
  case "canopy": {
   R(c, X(-0.05), Y(0.5), w * 0.1, h * 0.5, "#4a3220");
   dot(c, x, Y(0.66), w * 0.44, "#256b2e");
   c.fillStyle = "#2e7d32"; c.beginPath(); c.arc(X(-0.24), Y(0.54), w * 0.3, 0, 6.2832); c.arc(X(0.26), Y(0.56), w * 0.32, 0, 6.2832); c.fill();
   c.strokeStyle = "#1f6b3a"; c.lineWidth = Math.max(1.5, w * 0.03);
   for (let i = 0; i < 3; i++) { c.beginPath(); c.moveTo(X(-0.2) + i * w * 0.2, Y(0.5)); c.lineTo(X(-0.16) + i * w * 0.2, Y(0.3)); c.stroke(); }
   break;
  }
  default: {
   R(c, x - w * 0.3, y - h * 0.4, w * 0.6, h * 0.4, "#8a8f96");
  }
 }
 c.restore();
}

const OBJECT_WIDTHS = {
 palm: 0.5, sign: 0.4, grandstand: 1.6, lighthouse: 0.4, rock: 0.7,
 tower: 0.8, "neon-sign": 0.8, billboard: 1.1, lamp: 0.3, pine: 0.6,
 chalet: 0.9, cactus: 0.4, mesa: 1.6, dune: 1.4, broadleaf: 0.8,
 "vine-post": 0.6, waterfall: 1.0, crane: 1.2, container: 1.1, arch: 1.0, "ice-spike": 0.4,
 ferris: 1.5, spire: 0.7, lift: 1.4, torii: 1.1, ship: 1.7, holo: 0.8, canopy: 1.2,
};
const STYLE_TAGS = { blocker: "BLK", latebrake: "LATE", hunter: "TOW", clean: "" };

function drawGantry(c, seg) {
 const p2 = seg.p2, y = p2.screenY, s10 = p2.scale * 10;
 const leftX = p2.screenX - p2.screenW - 30 * s10, rightX = p2.screenX + p2.screenW + 30 * s10, topY = y - 2600 * s10;
 R(c, leftX, topY, Math.max(3, 90 * s10), y - topY, "#232a36"); R(c, rightX, topY, Math.max(3, 90 * s10), y - topY, "#232a36");
 R(c, leftX, topY, rightX - leftX, Math.max(4, 160 * s10), "#232a36");
 c.fillStyle = "#ffffff"; F(c, 800, clamp(300 * s10, 8, 34)); c.textAlign = "center";
 if (s10 > 0.04) c.fillText("APEX CHAIN GP", (leftX + rightX) / 2, topY + 120 * s10);
}

function drawBrakingBoard(c, seg) {
 const p = seg.p1, bw = 340 * p.scale * 10;
 if (bw < 6) return;
 const x = p.screenX + p.screenW + bw * 0.7, y = p.screenY, hot = seg.board === 1;
 R(c, x - bw / 2, y - bw * 1.3, bw, bw * 1.05, hot ? "#ffd23f" : "#f4f6f8");
 c.strokeStyle = hot ? "#ff2d2d" : "#1c2430"; c.lineWidth = Math.max(1, bw * (hot ? 0.1 : 0.06));
 c.strokeRect(x - bw / 2, y - bw * 1.3, bw, bw * 1.05);
 c.fillStyle = "#1c2430"; F(c, 800, bw * 0.7); c.textAlign = "center";
 c.fillText(String(seg.board), x, y - bw * 0.5);
 if (hot && bw > 26) { F(c, 800, bw * 0.22); c.fillText("BRAKE", x, y - bw * 0.32); }
 R(c, x - bw * 0.06, y - bw * 0.25, bw * 0.12, bw * 0.25, "#39424f");
}

function drawGoldenMarker(c, seg, view) {
 const p = seg.p1, w = p.screenW;
 if (w < 14) return;
 const postH = Math.min(w * 0.85, 170);
 c.save(); c.globalAlpha = 0.8 + 0.2 * Math.sin(view.time * 6);
 for (const side of [-1, 1]) {
  const x = p.screenX + side * w * 1.08;
  R(c, x - Math.max(2, w * 0.03), p.screenY - postH, Math.max(3, w * 0.06), postH, "#ffc400");
  tri(c, x - w * 0.09, p.screenY - postH, x + w * 0.09, p.screenY - postH, x, p.screenY - postH - w * 0.16, "#ffc400");
 }
 if (w > 55) {
  F(c, 800, clamp(w * 0.11, 11, 30)); c.textAlign = "center";
  c.strokeStyle = "rgba(60,40,0,0.85)"; c.lineWidth = 4;
  c.strokeText("GOLDEN APEX", p.screenX, p.screenY - postH - w * 0.22);
  c.fillStyle = "#ffd23f"; c.fillText("GOLDEN APEX", p.screenX, p.screenY - postH - w * 0.22);
 }
 c.restore();
}

export function renderRace(c, race, fx, view, ui, dt) {
 view.time += dt;
 const player = race.player, segments = race.segments, trackLen = race.trackLen;
 const playerZ = ((player.progress % trackLen) + trackLen) % trackLen;
 const baseIndex = Math.floor(playerZ / SEGMENT_LENGTH) % segments.length;
 const basePercent = (playerZ % SEGMENT_LENGTH) / SEGMENT_LENGTH;
 const playerSeg = segments[baseIndex];
 const playerY = playerSeg.y + (segments[(baseIndex + 1) % segments.length].y - playerSeg.y) * basePercent;
 const cameraZ = player.progress - PLAYER_Z, cameraY = CAMERA_HEIGHT + playerY, cameraX = player.x * ROAD_W;
 view.parallax = player.progress * 0.004;
 drawSky(c, race.weather, race.track.theme, view);
 const drawCount = race.weather.drawSegments;
 let maxY = VIEW_H, x = 0, dx = -(playerSeg.curve * basePercent);
 const visible = [];
 for (let n = 0; n < drawCount; n++) {
  const seg = segments[(baseIndex + n) % segments.length];
  const z1 = (Math.floor(player.progress / trackLen) * trackLen) + (baseIndex + n) * SEGMENT_LENGTH;
  const p1 = project({ x, y: seg.y, z: z1 }, cameraX, cameraY, cameraZ);
  const p2 = project({ x: x + dx, y: segments[(baseIndex + n + 1) % segments.length].y, z: z1 + SEGMENT_LENGTH }, cameraX, cameraY, cameraZ);
  x += dx; dx += seg.curve;
  const viewSeg = { index: seg.index, curve: seg.curve, p1, p2, objects: seg.objects, board: seg.board, fog: n / drawCount, clip: maxY, golden: race.chain && seg.index === race.chain.goldenSeg, brakeLine: seg.brakeLine, brakeX: seg.brakeX, brakeDist: seg.brakeDist, sand: seg.sand };
  seg._view = viewSeg;
  if (!(p1.screenY >= maxY || p2.screenY >= p1.screenY)) { renderSegment(c, viewSeg, race.track.theme, race.weather.id, player.braking); maxY = p1.screenY; }
  visible.push(viewSeg);
 }
 const sprites = [];
 for (const viewSeg of visible) {
  for (const obj of viewSeg.objects) sprites.push({ kind: "object", seg: viewSeg, obj });
  if (viewSeg.board) sprites.push({ kind: "board", seg: viewSeg });
  if (viewSeg.golden) sprites.push({ kind: "golden", seg: viewSeg });
  if (viewSeg.index === 0) sprites.push({ kind: "gantry", seg: viewSeg });
 }
 const lapBase = Math.floor(player.progress / trackLen) * trackLen;
 const segViewAt = (prog) => segments[Math.floor((((prog % trackLen) + trackLen) % trackLen) / SEGMENT_LENGTH) % segments.length]._view;
 for (const car of race.cars) {
  if (car.isPlayer || car.eliminated) continue;
  const dz = car.progress - player.progress;
  if (dz < -400 || dz > drawCount * SEGMENT_LENGTH) continue;
  const viewSeg = segViewAt(car.progress);
  if (viewSeg) sprites.push({ kind: "car", seg: viewSeg, car, dz });
 }
 if (race.ghost.active) {
  const ghostProgress = lapBase + race.ghost.dist, dz = ghostProgress - player.progress;
  if (dz > -400 && dz < drawCount * SEGMENT_LENGTH) {
   const viewSeg = segViewAt(ghostProgress);
   if (viewSeg) sprites.push({ kind: "ghost", seg: viewSeg, dz });
  }
 }
 sprites.sort((a, b) => b.seg.p1.z - a.seg.p1.z);
 for (const sprite of sprites) {
  const seg = sprite.seg, scale = seg.p1.scale;
  if (seg.p1.screenY > seg.clip + 4) continue;
  if (sprite.kind === "object") {
   const obj = sprite.obj;
   const destX = seg.p1.screenX + scale * obj.side * obj.offset * ROAD_W * VIEW_W / 2;
   const destW = (OBJECT_WIDTHS[obj.kind] || 0.6) * scale * ROAD_W * VIEW_W / 2;
   if (destW > 4 && destW < 460 && destX > -destW && destX < VIEW_W + destW) drawObject(c, obj.kind, destX, seg.p1.screenY, destW, obj.seed, race.weather.id, view.time);
  } else if (sprite.kind === "board") drawBrakingBoard(c, seg);
  else if (sprite.kind === "golden") drawGoldenMarker(c, seg, view);
  else if (sprite.kind === "gantry") drawGantry(c, seg);
  else if (sprite.kind === "car") {
   const car = sprite.car;
   const destX = seg.p1.screenX + scale * car.x * ROAD_W * VIEW_W / 2, destW = CAR_WORLD_W * scale * VIEW_W / 2;
   if (destW > 6) {
    if (race.headlights) drawBeam(c, destX, seg.p1.screenY, destW, destW * 1.5, 0.13);
    drawCarSprite(c, destX, seg.p1.screenY, destW, car, { braking: car.braking, angle: car.driftAngle });
    if (destW > 90) {
     const tag = car.rival ? STYLE_TAGS[car.rival.style] || "" : "";
     drawCarLabel(c, destX, seg.p1.screenY - destW * 0.55, "P" + car.position + " " + car.name.split(" ")[0].toUpperCase() + (tag ? " · " + tag : ""), "rival", destW);
    }
   }
  } else if (sprite.kind === "ghost") {
   const destX = seg.p1.screenX + scale * race.ghost.x * ROAD_W * VIEW_W / 2, destW = CAR_WORLD_W * scale * VIEW_W / 2;
   if (destW > 6) {
    drawCarSprite(c, destX, seg.p1.screenY, destW, player, { ghost: true });
    if (destW > 70) drawCarLabel(c, destX, seg.p1.screenY - destW * 0.55, "GHOST " + formatDelta(-race.ghost.chainDelta), "ghost", destW);
   }
  }
 }
 drawPlayerCar(c, race, fx, view, ui);
 drawEffects(c, fx);
 const speedRatio = clamp(player.speed / 12000, 0, 1.2);
 drawSpeedLines(c, VIEW_W, VIEW_H, player.nitroActive ? 1 : speedRatio > 0.85 ? 0.5 : 0, view.time);
 drawHud(c, race, view, ui);
 if (race.phase === "countdown") drawStartLights(c, race);
 if (ui.banner) drawBanner(c, ui.banner);
 if (ui.popups) drawPopups(c, ui.popups);
}

function drawPlayerCar(c, race, fx, view, ui) {
 const p = race.player, steer = ui.steer || 0;
 const x = VIEW_W / 2 + steer * 26 + p.x * 40, y = VIEW_H - 26 + Math.sin(view.time * 18) * (p.speed / 12000) * 2;
 const w = 330, h = w * 0.52;
 if (race.headlights) drawBeam(c, x, y, w, 300, 0.2);
 if (p.slipstream) drawTowStreaks(c, x, y, w, view.time);
 if (p.drifting) { emitDriftSmoke(fx, x - w * 0.32, y - 6, 1.1); emitDriftSmoke(fx, x + w * 0.32, y - 6, 1.1); }
 if (p.nitroActive) { emitNitroFlame(fx, x - w * 0.12, y - h * 0.05); emitNitroFlame(fx, x + w * 0.12, y - h * 0.05); }
 if (p.brakeBoosting) emitNitroFlame(fx, x, y - h * 0.02);
 if (p.burnT > 0) { emitNitroFlame(fx, x - w * 0.2, y - h * 0.04); emitNitroFlame(fx, x + w * 0.2, y - h * 0.04); emitNitroFlame(fx, x, y - h * 0.06); }
 if (p.emberT > 0) {
  emitSparks(fx, x - w * 0.14, y - h * 0.04, 2); emitSparks(fx, x + w * 0.14, y - h * 0.04, 2);
  c.save(); c.globalAlpha = 0.22; c.fillStyle = "#ff8a3c";
  c.beginPath(); c.ellipse(x, y - h * 0.3, w * 0.62, h * 0.55, 0, 0, 6.2832); c.fill(); c.restore();
 }
 if (race.weather.id === "rain" && p.speed > 4000) emitSpray(fx, x, y - 4, 1);
 if (p.scraping) emitSparks(fx, x + (p.x > 0 ? w * 0.5 : -w * 0.5), y - h * 0.2, 3);
 c.save(); c.translate(x, y); c.rotate(steer * 0.03 + p.driftAngle * 0.1); c.translate(-x, -y);
 drawCarSprite(c, x, y, w, p, { braking: p.braking, angle: 0 });
 c.restore();
}

function drawMinimap(c, race, view, x, y, w, h) {
 let points = view.mapCache.get(race.track.id);
 if (!points) { points = buildMapPoints(race.segments); view.mapCache.set(race.track.id, points); }
 c.strokeStyle = "rgba(160,210,255,0.9)"; c.lineWidth = 3.2; c.beginPath();
 points.forEach((p, i) => { const px = x + p.x * w, py = y + p.y * h; if (i === 0) c.moveTo(px, py); else c.lineTo(px, py); });
 c.stroke();
 const total = race.trackLen, at = (frac) => points[Math.min(points.length - 1, Math.floor(frac * (points.length - 1)))];
 if (race.brakeCue && race.brakeCue.distM >= 0) {
  const bp = at(((((race.player.progress + race.brakeCue.distM * 10) % total) + total) % total) / total);
  dot(c, x + bp.x * w, y + bp.y * h, 4, "#ffb340");
 }
 if (race.chain && race.chain.goldenSeg >= 0) {
  const gp = at(race.chain.goldenSeg / race.segments.length);
  dot(c, x + gp.x * w, y + gp.y * h, 5, "#ffc400");
  c.strokeStyle = "#fff3b0"; c.lineWidth = 1.5; c.stroke();
 }
 for (const car of race.cars) {
  if (car.eliminated) continue;
  const p = at((((car.progress % total) + total) % total) / total);
  dot(c, x + p.x * w, y + p.y * h, car.isPlayer ? 4 : 2.6, car.isPlayer ? "#ffd23f" : "#ff5470");
 }
}

function bar(c, x, y, w, h, frac, color) {
 RR(c, x, y, w, h, h / 2, "rgba(255,255,255,0.16)");
 RR(c, x, y, Math.max(h, w * clamp(frac, 0, 1)), h, h / 2, color);
}

function drawHud(c, race, view, ui) {
 const p = race.player, W = VIEW_W, H = VIEW_H;
 c.save(); c.textAlign = "left";
 drawPanel(c, 12, 12, 310, 104);
 const lapNow = clamp(Math.floor(p.progress / race.trackLen) + 1, 1, race.laps);
 T(c, "LAP " + lapNow + "/" + race.laps, 28, 56, 800, 40, "#ffffff");
 FM(c, 700, 22); c.fillText("TIME " + formatTime(race.time), 28, 86);
 FM(c, 600, 16); c.fillStyle = "#bcd6f5";
 const last = race.lapTimes.length ? formatTime(race.lapTimes[race.lapTimes.length - 1]) : "--:--.---";
 c.fillText("BEST " + formatTime(race.bestLap ?? -1) + "  LAST " + last, 28, 108);
 drawPanel(c, W - 252, 12, 240, 66);
 c.textAlign = "center"; T(c, "POS " + p.position + "/" + race.cars.length, W - 132, 58, 800, 40, "#ffffff"); c.textAlign = "left";
 if (race.cars.length > 1) {
  drawPanel(c, W - 252, 86, 240, 16 * 21 + 12, 0.86);
  race.standings.forEach((row, i) => {
   const ry = 86 + 22 + i * 21, rc = row.isPlayer ? "#ffd23f" : "#dbe9fa";
   T(c, String(row.position), W - 238, ry, 600, 14, rc);
   const rivalCar = race.cars.find((car) => car.name === row.name);
   const tag = rivalCar && rivalCar.rival ? STYLE_TAGS[rivalCar.rival.style] || "" : "";
   T(c, row.isPlayer ? "YOU" : row.name.split(" ")[0].toUpperCase() + (tag ? " " + tag : ""), W - 212, ry, 600, 14, rc);
   c.textAlign = "right"; T(c, row.isPlayer ? "—" : formatDelta(row.gapSeconds), W - 24, ry, 600, 14, rc); c.textAlign = "left";
  });
 }
 if (race.mode === "drift" || race.mode === "heat" || race.mode === "knockout") {
  drawPanel(c, W / 2 - 150, 12, 300, 66); c.textAlign = "center";
  if (race.mode === "drift") T(c, "DRIFT " + race.stats.driftScore.toLocaleString("en-US") + "  x" + race.drift.chain, W / 2, 56, 800, 30, "#ffd23f");
  else if (race.mode === "heat") T(c, "HEAT " + race.stats.heatScore.toLocaleString("en-US"), W / 2, 56, 800, 30, "#ffb340");
  else T(c, "ELIMINATION IN " + Math.max(0, race.knockout.timer).toFixed(0) + "s", W / 2, 54, 800, 26, "#ff5470");
  c.textAlign = "left";
 }
 if (race.mode === "tt" && race.ghost.active) {
  c.fillStyle = race.ghost.delta <= 0 ? "#7dff8a" : "#ff5470"; FM(c, 800, 26); c.textAlign = "center";
  c.fillText("GHOST " + formatDelta(-race.ghost.delta), W / 2, 120); c.textAlign = "left";
 }
 drawPanel(c, 12, H - 196, 232, 184);
 drawMinimap(c, race, view, 32, H - 186, 192, 118);
 T(c, race.weather.name.toUpperCase() + " · GRIP " + Math.round(p.effGrip * 100) + "%", 28, H - 48, 700, 14, "#bcd6f5");
 if (race.ghost.active) {
  c.fillStyle = race.ghost.chainDelta <= 0 ? "#7dff8a" : "#ff8a5c"; FM(c, 800, 20);
  c.fillText("GHOST " + formatDelta(-race.ghost.chainDelta), 28, H - 22);
  T(c, race.ghost.source === "house" ? "HOUSE" : "BEST LAP", 190, H - 22, 600, 11, "#8fa9c9");
 }
 drawPanel(c, W - 282, H - 196, 270, 184);
 c.textAlign = "right";
 T(c, String(speedToKmh(p.speed)), W - 86, H - 118, 800, 74, "#38e1ff");
 T(c, "km/h", W - 28, H - 118, 700, 22, "#38e1ff");
 c.textAlign = "left";
 T(c, p.nitroActive ? "NITRO!" : "NITRO", W - 266, H - 96, 800, 15, "#ffffff");
 bar(c, W - 266, H - 88, 238, 12, p.meter / 100, "#38b6ff");
 const win = tyreWindow(p.stats), state = tyreState(p.tyre, p.stats);
 const tyreCol = state === "WINDOW" ? "#7dff8a" : state === "HOT" ? "#ff5470" : "#8fa9c9";
 T(c, "TYRE " + state + " " + Math.round(p.tyre) + "°", W - 266, H - 60, 800, 15, tyreCol);
 bar(c, W - 266, H - 52, 238, 12, p.tyre / 100, state === "WINDOW" ? "#7dff8a" : state === "HOT" ? "#ff5470" : "#5b8fd6");
 c.strokeStyle = "#ffffff"; c.lineWidth = 1.5;
 c.strokeRect(W - 266 + (win.lo / 100) * 238, H - 54, ((win.hi - win.lo) / 100) * 238, 16);
 T(c, p.brakeBoosting ? "BRAKE BOOST!" : "BRAKE HEAT", W - 266, H - 26, 800, 15, p.brakeBoosting ? "#ffb340" : "#ffffff");
 bar(c, W - 266, H - 20, 238, 8, p.brakeHeat / 100, p.brakeBoosting ? "#ffb340" : "#ff8a5c");

 {
  const ch = race.chain, cw = 310, cx = 12, cy = 124;
  drawPanel(c, cx, cy, cw, 74, 0.88); c.textAlign = "center";
  const mult = (1 + ch.count * 0.2).toFixed(1);
  T(c, p.burnT > 0 ? "CHAIN BURN x" + p.burnPower + "!" : "APEX CHAIN x" + ch.count + "  ·  MULT x" + mult, cx + cw / 2, cy + 26, 800, 19, p.burnT > 0 ? "#ffb340" : "#ffd23f");
  for (let i = 0; i < 12; i++) RR(c, cx + 14 + i * 22, cy + 34, 18, 10, 5, i < ch.count ? (ch.count >= 3 ? "#ffc400" : "#7dff8a") : "rgba(255,255,255,0.16)");
  const lapDist = ((p.progress % race.trackLen) + race.trackLen) % race.trackLen;
  const gDz = ch.goldenSeg >= 0 ? (ch.goldenSeg * 200 - lapDist + race.trackLen) % race.trackLen : -1;
  T(c, (ch.count >= 3 ? "BURN READY [C]  ·  " : "") + "GOLDEN APEX " + (gDz < 20000 ? Math.max(0, Math.round(gDz / 10)) + "m" : (gDz / 10000).toFixed(1) + "km"), cx + cw / 2, cy + 62, 700, 13, ch.count >= 3 ? "#ffb340" : "#bcd6f5");
  c.textAlign = "left";
 }
 {
  const cue = race.brakeCue, cw = 310, cx = 12, cy = 204;
  drawPanel(c, cx, cy, cw, 46, 0.88); c.textAlign = "center";
  if (cue.onLine) T(c, "ON THE BRAKE LINE · HITS " + race.stats.brakeLineHits, cx + cw / 2, cy + 29, 800, 17, "#7dff8a");
  else if (cue.urgent) T(c, "BRAKE NOW!", cx + cw / 2, cy + 29, 800, 17, "#ff5470");
  else if (cue.distM >= 0) T(c, "BRAKE POINT " + cue.distM + "m", cx + cw / 2, cy + 29, 800, 17, "#ffb340");
  else T(c, "BRAKE LINE · HITS " + race.stats.brakeLineHits, cx + cw / 2, cy + 29, 800, 17, "#8fa9c9");
  c.textAlign = "left";
 }
 if (race.cars.length > 1) {
  const cw = 310, cx = 12, cy = 254;
  drawPanel(c, cx, cy, cw, 52, 0.88); c.textAlign = "center";
  if (p.emberLock > 0) T(c, "EMBER OVERHEATED!", cx + cw / 2, cy + 21, 800, 16, "#ff5470");
  else if (p.emberT > 0) T(c, "EMBER BURN x" + Math.round(p.emberPow) + "!", cx + cw / 2, cy + 21, 800, 16, "#ff9f43");
  else T(c, "EMBER BANK " + Math.round(p.ember) + (p.ember >= 25 ? " · BURN [V]" : ""), cx + cw / 2, cy + 21, 800, 16, p.ember >= 25 ? "#ffb340" : "#dbe9fa");
  bar(c, cx + 14, cy + 29, 282, 9, p.emberT > 0 ? p.emberT / 2.7 : p.ember / 100, p.emberLock > 0 ? "#ff5470" : "#ff8a3c");
  bar(c, cx + 14, cy + 41, 282, 5, p.emberHeat / 100, p.emberHeat > 70 ? "#ff2d2d" : "#ffd23f");
  c.textAlign = "left";
 }
 c.textAlign = "center";
 if (p.slipstream) T(c, "SLIPSTREAM · TOW " + p.towT.toFixed(1) + "s" + (p.towArmT > 0 ? " · ARMED" : ""), W / 2, H - 196, 800, 24, "#38e1ff");
 if (p.towBoostT > 0) T(c, "TOW BOOST!", W / 2, H - 168, 800, 20, "#38e1ff");
 if (p.emberT > 0) T(c, "EMBER BURN!", W / 2, H - 252, 800, 22, "#ff9f43");
 if (race.headlights) { c.textAlign = "left"; T(c, "HEADLIGHTS ON", 28, 326, 700, 14, "#fff3b0"); c.textAlign = "center"; }
 if (p.apexPulse > 0) T(c, p.apexPulse > 1 ? "GOLDEN APEX x" + race.chain.count + "!" : "APEX x" + race.chain.count + "!", W / 2, H - 224, 800, 24, p.apexPulse > 1 ? "#ffd23f" : "#7dff8a");
 if (p.drifting && race.mode !== "drift") T(c, "DRIFT x" + race.drift.chain, W / 2, H - 140, 800, 20, "#ffd23f");
 c.restore();
}

function drawStartLights(c, race) {
 const launch = race.launch;
 c.save(); drawPanel(c, VIEW_W / 2 - 190, 150, 380, 130, 0.85);
 c.fillStyle = "#ffffff"; F(c, 800, 26); c.textAlign = "center";
 c.fillText("GET READY", VIEW_W / 2, 188);
 for (let i = 0; i < 5; i++) {
  dot(c, VIEW_W / 2 - 120 + i * 60, 232, 22, i < launch.lights ? "#ff2d2d" : "#3a4356");
  c.strokeStyle = "rgba(255,255,255,0.5)"; c.lineWidth = 2; c.stroke();
 }
 F(c, 600, 15); T(c, "Throttle on lights-out — early is a jump start", VIEW_W / 2, 272, 600, 15, "#bcd6f5");
 c.restore();
}

function drawBanner(c, banner) {
 const t = banner.t / banner.dur, alpha = t < 0.15 ? t / 0.15 : t > 0.8 ? (1 - t) / 0.2 : 1;
 c.save(); c.globalAlpha = clamp(alpha, 0, 1); c.textAlign = "center";
 F(c, 800, 64); c.strokeStyle = "rgba(8,16,32,0.85)"; c.lineWidth = 8;
 c.strokeText(banner.text, VIEW_W / 2, 150);
 c.fillStyle = banner.color || "#ffffff"; c.fillText(banner.text, VIEW_W / 2, 150);
 if (banner.sub) {
  F(c, 700, 24); c.lineWidth = 5; c.strokeText(banner.sub, VIEW_W / 2, 186);
  c.fillStyle = "#dbe9fa"; c.fillText(banner.sub, VIEW_W / 2, 186);
 }
 c.restore();
}

function drawPopups(c, popups) {
 c.save(); c.textAlign = "center";
 popups.forEach((popup, i) => {
  c.globalAlpha = clamp(1 - popup.t / 2.2, 0, 1);
  F(c, 800, 30); c.strokeStyle = "rgba(8,16,32,0.85)"; c.lineWidth = 6;
  const y = 250 + i * 38 - popup.t * 14;
  c.strokeText(popup.text, VIEW_W / 2, y);
  c.fillStyle = popup.color || "#ffd23f"; c.fillText(popup.text, VIEW_W / 2, y);
 });
 c.restore();
}
