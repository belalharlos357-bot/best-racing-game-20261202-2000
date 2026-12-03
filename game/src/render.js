import { clamp, formatTime, formatDelta } from "./random.js";
import { SEGMENT_LENGTH, RUMBLE_LENGTH, THEME_GROUND, buildMapPoints } from "./tracks.js";
import { speedToKmh, tyreState, tyreWindow } from "./race.js";
import { drawEffects, drawSpeedLines, emitDriftSmoke, emitNitroFlame, emitSpray, emitSparks } from "./effects.js";

export const VIEW_W = 1280, VIEW_H = 720;
const CAMERA_HEIGHT = 1050, ROAD_W = 2100, CAR_WORLD_W = 650, PLAYER_Z = 882, DEPTH = .84;
const mx = Math.max, mn = Math.min, ab = Math.abs, fl = Math.floor, rd = Math.round, sn = Math.sin, cs = Math.cos, PI = Math.PI, GD = "#ffd23f", WH = "#ffffff", GR = "#7dff8a";
const DK = "#39424f", LT = "#f4f6f8", RD = "#c93a3a", BR = "#5a3d24", NV = "#141c2e", GN = "#2f9e44", W16 = "rgba(255,255,255,.16)", HW = VIEW_W / 2, TAU = 6.2832;
export function createView(seed) { return { seed: seed || 7, time: 0, shake: 0, mapCache: new Map() }; }
export function roundRect(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.lineTo(x + w - r, y); c.arcTo(x + w, y, x + w, y + r, r); c.lineTo(x + w, y + h - r); c.arcTo(x + w, y + h, x + w - r, y + h, r); c.lineTo(x + r, y + h); c.arcTo(x, y + h, x, y + h - r, r); c.lineTo(x, y + r); c.arcTo(x, y, x + r, y, r); c.closePath(); }

export function F(c, w, s) { c.font = w + " " + s + "px system-ui, sans-serif"; }
export function T(c, t, x, y, w, s, col) { c.fillStyle = col; F(c, w, s); c.fillText(t, x, y); }
export function R(c, x, y, w, h, col) { c.fillStyle = col; c.fillRect(x, y, w, h); }
export function RR(c, x, y, w, h, r, col) { c.fillStyle = col; roundRect(c, x, y, w, h, r); c.fill(); }
export function FM(c, w, s) { c.font = w + " " + s + "px ui-monospace, monospace"; }
function dot(c, x, y, r, col) { c.fillStyle = col; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); }

export function drawPanel(c, x, y, w, h, alpha = .72) { c.fillStyle = "rgba(8,16,32," + alpha + ")"; roundRect(c, x, y, w, h, 12); c.fill(); c.strokeStyle = "rgba(140,190,255,.35)"; c.lineWidth = 1.5; c.stroke(); }
export function shade(hex, factor) { const n = parseInt(hex.slice(1), 16), ch = (v) => clamp(rd(v * factor), 0, 255); return "rgb(" + ch((n >> 16) & 255) + "," + ch((n >> 8) & 255) + "," + ch(n & 255) + ")"; }
function mixToward(hex, target, t) { const a = parseInt(hex.slice(1), 16), b = parseInt(target.slice(1), 16), ch = (v, u) => rd(v + (u - v) * t); return "rgb(" + ch((a >> 16) & 255, (b >> 16) & 255) + "," + ch((a >> 8) & 255, (b >> 8) & 255) + "," + ch(a & 255, b & 255) + ")"; }
const RIDGE_FAR = [.42, .3, .46, .26, .38, .52, .33, .44, .28, .4, .5, .31], RIDGE_NEAR = [.55, .4, .62, .44, .58, .38, .66, .47, .56, .42, .6, .45];

export function drawSky(c, weather, theme, view) { const grad = c.createLinearGradient(0, 0, 0, VIEW_H * .62);
 grad.addColorStop(0, weather.skyTop); grad.addColorStop(.55, weather.skyMid); grad.addColorStop(1, weather.skyLow); R(c, 0, 0, VIEW_W, VIEW_H, grad);
 c.globalAlpha = weather.id === "fog" ? .35 : .9; dot(c, theme === "aurora" ? 300 : 1010, 108, weather.id === "night" ? 30 : 44, weather.sun); c.globalAlpha = 1;
 if (weather.id === "night") for (let i = 0; i < 60; i++) R(c, (i * 173 + 41) % VIEW_W, (i * 97 + 13) % 240, 2, 2, "rgba(255,255,255,.8)");
 if (theme === "aurora") { c.save(); c.globalAlpha = .35;
  for (let band = 0; band < 3; band++) { c.fillStyle = ["#3dffb0", "#38e1ff", "#c9a7ff"][band]; c.beginPath(); c.moveTo(0, 60 + band * 26);
   for (let x = 0; x <= VIEW_W; x += 80) c.lineTo(x, 60 + band * 26 + sn(x / 140 + view.time * .4 + band) * 16);
   c.lineTo(VIEW_W, 0); c.lineTo(0, 0); c.closePath(); c.fill(); }
  c.restore(); }
 const horizon = VIEW_H * .52;
 if (theme === "neon" || theme === "oldtown" || theme === "harbor") { const sc = shade(weather.skyTop, .7);
  for (let i = 0; i < 22; i++) { const bh = 60 + ((i * 113) % 130); R(c, i * 60 - 10, horizon - bh, 40 + ((i * 67) % 50), bh, sc); } }
 else { drawRidge(c, RIDGE_FAR, horizon, 150, mixToward(weather.skyMid, "#22304d", .45)); drawRidge(c, RIDGE_NEAR, horizon, 100, mixToward(weather.skyMid, "#16233c", .6)); }
 drawLandmarks(c, theme, weather, view, horizon); }
function drawLandmarks(c, theme, weather, view, H) { const px = ((view.parallax || 0) % 480 + 480) % 480, far = mixToward(weather.skyMid, "#1d2c47", .55), mid = mixToward(weather.skyMid, "#142238", .7);
 c.save();
 if (theme === "coast" || theme === "tide" || theme === "harbor") {
  R(c, 0, H - 26, VIEW_W, 26, mixToward(weather.skyMid, "#1f6f9f", .45));
  for (let i = 0; i < 26; i++) R(c, (i * 97 + px * .4) % VIEW_W, H - 20 + (i % 3) * 6, 22, 2, "rgba(255,255,255,.35)");
  const bx = 190 - px * .25; c.strokeStyle = mid; c.lineWidth = 7;
  c.beginPath(); c.moveTo(bx - 260, H - 34); c.lineTo(bx + 660, H - 34); c.stroke(); c.lineWidth = 5;
  for (const tx of [bx, bx + 400]) { c.beginPath(); c.moveTo(tx, H); c.lineTo(tx, H - 128); c.stroke(); }
  c.lineWidth = 2.5; c.beginPath(); c.moveTo(bx - 260, H - 36); c.quadraticCurveTo(bx + 200, H - 150, bx + 660, H - 36); c.stroke(); c.lineWidth = 1.5;
  for (let i = 0; i <= 10; i++) { const cx = bx - 40 + i * 52; c.beginPath(); c.moveTo(cx, H - 128 + ab(i - 5) * 13); c.lineTo(cx, H - 34); c.stroke(); }
  polygon(c, 0, H, 0, H - 92, 120, H - 62, 210, H, far); polygon(c, VIEW_W, H, VIEW_W, H - 104, VIEW_W - 150, H - 70, VIEW_W - 240, H, far);
 } else if (theme === "volcano") {
  const vx = 830 - px * .2; polygon(c, vx - 300, H, vx - 40, H - 190, vx + 40, H - 190, vx + 300, H, mid);
  c.fillStyle = "#ff7a2f"; c.beginPath(); c.moveTo(vx - 40, H - 190); c.lineTo(vx + 40, H - 190); c.lineTo(vx + 16, H - 96); c.lineTo(vx - 8, H - 150); c.lineTo(vx - 22, H - 96); c.closePath(); c.fill();
  for (let i = 0; i < 4; i++) dot(c, vx + sn(view.time * .7 + i) * 14, H - 205 - i * 22, 15 + i * 7, "rgba(240,240,245,.5)"); tri(c, 0, H, 170, H - 80, 340, H, far);
 } else if (theme === "alpine" || theme === "aurora") {
  for (let layer = 0; layer < 3; layer++) { const base = H - layer * 8, hh = 190 - layer * 42, off = px * (.12 + layer * .1);
   for (let i = -1; i < 5; i++) { const cx = i * 330 - off + layer * 90, w = 300 - layer * 30;
    tri(c, cx - w / 2, base, cx, base - hh, cx + w / 2, base, layer === 2 ? mid : far); c.fillStyle = WH;
    c.beginPath(); c.moveTo(cx - w * .13, base - hh * .72); c.lineTo(cx, base - hh); c.lineTo(cx + w * .13, base - hh * .72); c.lineTo(cx + w * .05, base - hh * .62); c.lineTo(cx - w * .04, base - hh * .66); c.closePath(); c.fill(); } }
 } else if (theme === "canyon" || theme === "desert") {
  for (let layer = 0; layer < 2; layer++) { const off = px * (.15 + layer * .12), hh = 120 - layer * 34;
   for (let i = -1; i < 4; i++) { const cx = i * 420 - off + layer * 130; polygon(c, cx - 170, H, cx - 102, H - hh, cx + 102, H - hh, cx + 170, H, layer ? mid : far); } }
  R(c, 0, H - 118, VIEW_W, 5, "rgba(255,255,255,.16)"); R(c, 0, H - 84, VIEW_W, 4, "rgba(255,255,255,.16)");
 } else if (theme === "jungle" || theme === "sakura") {
  c.fillStyle = far; c.beginPath(); c.moveTo(0, H);
  for (let x = 0; x <= VIEW_W; x += 80) c.lineTo(x, H - 70 - sn((x + px) / 130) * 26);
  c.lineTo(VIEW_W, H); c.closePath(); c.fill(); c.fillStyle = mid; c.beginPath(); c.moveTo(0, H);
  for (let x = 0; x <= VIEW_W; x += 80) c.lineTo(x, H - 34 - cs((x + px * 1.6) / 110) * 16);
  c.lineTo(VIEW_W, H); c.closePath(); c.fill();
  if (theme === "sakura") for (let i = 0; i < 20; i++) R(c, (i * 131 + px * 2) % VIEW_W, H - 60 - (i % 4) * 14, 5, 3, "rgba(255,183,213,.8)");
 }
 drawLandmarkLayer(c, theme, weather, view, H, px, far, mid); c.restore();
}

function drawLandmarkLayer(c, theme, weather, view, H, px, far, mid) { const near = mixToward(weather.skyMid, "#0d1830", .82);
 if (theme === "coast" || theme === "tide" || theme === "oldtown") { const fx = 1080 - px * .55, fy = H - 96, r = 62; c.strokeStyle = near; c.lineWidth = 4;
  c.beginPath(); c.moveTo(fx - 34, H); c.lineTo(fx, fy); c.lineTo(fx + 34, H); c.stroke(); c.beginPath(); c.arc(fx, fy, r, 0, TAU); c.stroke();
  for (let i = 0; i < 8; i++) { const a = view.time * .2 + (i / 8) * TAU;
   c.beginPath(); c.moveTo(fx, fy); c.lineTo(fx + cs(a) * r, fy + sn(a) * r); c.stroke(); dot(c, fx + cs(a) * r, fy + sn(a) * r + 4, 4, NEON_COLORS[i % 6]); }
  const gx = 60 - px * .4; R(c, gx, H - 58, 190, 58, near); R(c, gx - 8, H - 70, 206, 12, near);
  for (let r2 = 0; r2 < 3; r2++) for (let cc = 0; cc < 14; cc++) R(c, gx + 8 + cc * 13, H - 50 + r2 * 14, 7, 7, NEON_COLORS[(r2 * 5 + cc * 3) % 6]);
 } else if (theme === "harbor") { const sx = 880 - px * .5; polygon(c, sx - 150, H - 8, sx - 110, H - 34, sx + 110, H - 34, sx + 150, H - 8, near);
  R(c, sx - 70, H - 66, 80, 32, near); R(c, sx + 30, H - 84, 22, 50, near);
  for (let i = 0; i < 5; i++) R(c, sx - 60 + i * 16, H - 56, 7, 7, GD);
 } else if (theme === "desert" || theme === "canyon" || theme === "volcano") {
  for (let i = -1; i < 4; i++) { const sx = i * 380 - px * .45 + 140, sh = 120 + (i % 2) * 36;
   polygon(c, sx - 34, H, sx - 12, H - sh, sx + 10, H - sh, sx + 34, H, i % 2 ? near : mid); R(c, sx - 20, H - sh * .55, 40, 4, "rgba(255,235,200,.25)"); }
  if (theme === "volcano") { c.strokeStyle = "#ff7a2f"; c.lineWidth = 5;
   c.beginPath(); c.moveTo(830 - px * .2, H - 186); c.lineTo(806 - px * .2, H - 60); c.stroke();
   c.beginPath(); c.moveTo(842 - px * .2, H - 186); c.lineTo(866 - px * .2, H - 84); c.stroke(); }
 } else if (theme === "alpine" || theme === "aurora") { c.strokeStyle = near; c.lineWidth = 3; c.beginPath(); c.moveTo(-20, H - 150); c.lineTo(VIEW_W + 20, H - 178); c.stroke();
  for (let i = 0; i < 5; i++) { const t = ((view.time * .03 + i / 5) % 1), cx = t * (VIEW_W + 60) - 30, cy = H - 150 - t * 28;
   c.beginPath(); c.moveTo(cx, cy); c.lineTo(cx, cy + 12); c.stroke(); R(c, cx - 9, cy + 12, 18, 13, "#c93a3a"); }
  for (const tx of [180 - px * .5, 760 - px * .5, 1180 - px * .5]) { c.beginPath(); c.moveTo(tx, H); c.lineTo(tx, H - 148); c.stroke(); }
 } else if (theme === "neon") { for (let i = 0; i < 3; i++) { const hx = 240 + i * 400 - px * .5, hy = H - 190 - (i % 2) * 36;
   c.strokeStyle = NEON_COLORS[i % 6]; c.lineWidth = 4; c.globalAlpha = .8;
   c.beginPath(); c.arc(hx, hy, 34, 0, TAU); c.stroke(); c.beginPath(); c.arc(hx, hy, 19, 0, TAU); c.stroke(); c.globalAlpha = 1; }
 } else if (theme === "sakura") { const tx = 1010 - px * .5; R(c, tx - 52, H - 96, 13, 96, "#8e2a20"); R(c, tx + 39, H - 96, 13, 96, "#8e2a20");
  R(c, tx - 78, H - 116, 156, 12, "#75221a"); R(c, tx - 62, H - 84, 124, 9, "#75221a");
 } else if (theme === "jungle") { for (let i = 0; i < 4; i++) { const cx = 140 + i * 330 - px * .5; c.fillStyle = near;
   c.beginPath(); c.arc(cx, H - 62, 58, 0, TAU); c.arc(cx - 44, H - 44, 38, 0, TAU); c.arc(cx + 46, H - 46, 40, 0, TAU); c.fill(); R(c, cx - 5, H - 40, 10, 40, near); } } }
function drawRidge(c, ridge, horizon, height, color) { c.fillStyle = color; c.beginPath(); c.moveTo(0, horizon); const step = VIEW_W / (ridge.length - 1); for (let i = 0; i < ridge.length; i++) c.lineTo(i * step, horizon - ridge[i] * height); c.lineTo(VIEW_W, horizon); c.closePath(); c.fill(); }
function project(point, cameraX, cameraY, cameraZ) { const scale = DEPTH / mx(1, point.z - cameraZ); point.screenX = rd(HW + scale * (point.x - cameraX) * HW); point.screenY = rd(VIEW_H / 2 - scale * (point.y - cameraY) * VIEW_H / 2); point.screenW = rd(scale * ROAD_W * HW); point.scale = scale; return point; }

function polygon(c, x1, y1, x2, y2, x3, y3, x4, y4, color) { c.fillStyle = color; c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.lineTo(x3, y3); c.lineTo(x4, y4); c.closePath(); c.fill(); }
const FOG_DENSITY = { day: 0, dusk: 1.1, night: 2, rain: 3, fog: 6.5, snow: 3.6 };
function roadColors(theme, weatherId, group) { const ground = THEME_GROUND[theme] || THEME_GROUND.coast, dark = group === 0; return { ground: ground[group], road: dark ? "#3a3f47" : "#42474f", rumble: dark ? "#c93a3a" : "#eef1f4", lane: "#e8edf4", fog: FOG_DENSITY[weatherId] || 0 }; }
export function brakePaintFor(seg, braking) { if (!seg || !(seg.brakeLine > 0)) return null; const deep = seg.brakeLine >= .45; return { color: braking && deep ? GR : deep ? "#ff7847" : "#ffb340", alpha: .65 + .35 * seg.brakeLine, width: deep ? .13 : .1, deep }; }
function renderSegment(c, seg, theme, weatherId, braking) {
 const p1 = seg.p1, p2 = seg.p2, x1 = p1.screenX, y1 = p1.screenY, w1 = p1.screenW, x2 = p2.screenX, y2 = p2.screenY, w2 = p2.screenW;
 const group = fl(seg.index / RUMBLE_LENGTH) % 2, colors = roadColors(theme, weatherId, group);
 const fogT = clamp(1 - Math.exp(-colors.fog * (seg.fog || 0)), 0, .92);
 const ground = fogT > .02 ? mixToward(colors.ground.startsWith("#") ? colors.ground : "#57a85a", "#aebfd0", fogT * .7) : colors.ground;
 c.fillStyle = ground; c.fillRect(0, y2, VIEW_W, y1 - y2);
 const rumble = seg.sand ? "#e8c88a" : colors.rumble;
 polygon(c, x1 - w1 - w1 / 6, y1, x1 - w1, y1, x2 - w2, y2, x2 - w2 - w2 / 6, y2, rumble); polygon(c, x1 + w1 + w1 / 6, y1, x1 + w1, y1, x2 + w2, y2, x2 + w2 + w2 / 6, y2, rumble);
 polygon(c, x1 - w1, y1, x1 + w1, y1, x2 + w2, y2, x2 - w2, y2, seg.sand ? "#4c463c" : colors.road);
 if (seg.sand) { polygon(c, x1 - w1, y1, x1 - w1 * .68, y1, x2 - w2 * .68, y2, x2 - w2, y2, "rgba(232,200,138,.55)");
  polygon(c, x1 + w1 * .68, y1, x1 + w1, y1, x2 + w2, y2, x2 + w2 * .68, y2, "rgba(232,200,138,.55)");
  if (group === 0) polygon(c, x1 - w1 * .34, y1, x1 + w1 * .34, y1, x2 + w2 * .34, y2, x2 - w2 * .34, y2, "rgba(232,200,138,.16)"); }
 if (group === 0) { const lw1 = w1 * .02, lw2 = w2 * .02;
  for (const f of [0, -.5, .5]) polygon(c, x1 + f * w1 - lw1, y1, x1 + f * w1 + lw1, y1, x2 + f * w2 + lw2, y2, x2 + f * w2 - lw2, y2, colors.lane); }
 const paint = w1 > 480 ? null : brakePaintFor(seg, braking);
 if (paint) { const cx1 = x1 + seg.brakeX * w1, cx2 = x2 + seg.brakeX * w2, pw1 = mx(1, w1 * paint.width), pw2 = mx(1, w2 * paint.width);
  c.save(); c.globalAlpha = paint.alpha; polygon(c, cx1 - pw1, y1, cx1 + pw1, y1, cx2 + pw2, y2, cx2 - pw2, y2, paint.color);
  if (seg.brakeDist === 6) polygon(c, cx1 - pw1 * 2.6, y1, cx1 + pw1 * 2.6, y1, cx2 + pw2 * 2.6, y2, cx2 - pw2 * 2.6, y2, "#ff2d2d");
  c.restore(); }
 if (seg.golden) polygon(c, x1 - w1, y1, x1 + w1, y1, x2 + w2, y2, x2 - w2, y2, "rgba(255,196,0,.5)");
 if (seg.index === 0) for (let i = 0; i < 8; i++) { const fx1 = x1 - w1 + (2 * w1 * i) / 8, fx2 = x1 - w1 + (2 * w1 * (i + 1)) / 8, gx1 = x2 - w2 + (2 * w2 * i) / 8, gx2 = x2 - w2 + (2 * w2 * (i + 1)) / 8;
  polygon(c, fx1, y1, fx2, y1, gx2, y2, gx1, y2, i % 2 ? "#11151d" : "#eef1f4"); }
}

const BODY_SHAPES = Object.fromEntries(Object.entries({
 formula:"-.5,0;-.18,-.55;-.08,-.95;.08,-.95;.18,-.55;.5,0", muscle:"-.5,0;-.5,-.45;-.3,-.5;-.22,-.85;.22,-.85;.3,-.5;.5,-.45;.5,0",
 hatch:"-.46,0;-.44,-.6;-.26,-.92;.26,-.92;.44,-.6;.46,0", proto:"-.5,0;-.48,-.4;-.16,-.55;-.12,-.9;.12,-.9;.16,-.55;.48,-.4;.5,0",
 rally:"-.48,0;-.46,-.55;-.24,-.88;.24,-.88;.46,-.55;.48,0", classic:"-.5,0;-.48,-.4;-.3,-.8;0,-.95;.3,-.8;.48,-.4;.5,0",
 electric:"-.5,0;-.42,-.5;-.2,-.85;0,-.95;.2,-.85;.42,-.5;.5,0", drift:"-.5,0;-.48,-.42;-.24,-.5;-.18,-.84;.18,-.84;.24,-.5;.48,-.42;.5,0",
 buggy:"-.44,0;-.4,-.35;-.2,-.4;-.16,-.8;.16,-.8;.2,-.4;.4,-.35;.44,0", hyper:"-.5,0;-.46,-.38;-.14,-.52;-.1,-.82;.1,-.82;.14,-.52;.46,-.38;.5,0",
 gt:"-.5,0;-.48,-.42;-.26,-.5;-.2,-.86;.2,-.86;.26,-.5;.48,-.42;.5,0",
}).map(([k, v]) => [k, v.split(";").map((p) => p.split(",").map(Number))]));
BODY_SHAPES.endurance = BODY_SHAPES.proto;
function carBodyPath(c, x, y, w, h, shape) { const pts = BODY_SHAPES[shape] || BODY_SHAPES.gt; c.beginPath(); pts.forEach((p, i) => { const px = x + p[0] * w, py = y + p[1] * h; i ? c.lineTo(px, py) : c.moveTo(px, py); }); c.closePath(); }

export function drawCarSprite(c, x, y, w, car, opts = {}) {
 const h = w * .52, ghost = opts.ghost; c.save(); if (ghost) c.globalAlpha = .45;
 if (opts.angle) { c.translate(x, y); c.rotate(opts.angle * .18); c.translate(-x, -y); }
 c.fillStyle = "rgba(0,0,0,.32)"; c.beginPath(); c.ellipse(x, y + h * .05, w * .54, h * .11, 0, 0, TAU); c.fill();
 const buggy = car.shape === "buggy", wheelW = w * (buggy ? .21 : .17), wheelH = h * (buggy ? .44 : .32);
 for (const side of [-1, 1]) { const wx = x + side * w * .5 - (side < 0 ? 0 : wheelW);
  R(c, wx, y - wheelH, wheelW, wheelH, "#10141c"); R(c, wx + wheelW * .18, y - wheelH * .82, wheelW * .64, wheelH * .2, "#2c3646");
  dot(c, wx + wheelW / 2, y - wheelH * .34, mx(1.2, wheelW * .2), ghost ? "#d8f2ff" : "#8fa3ba"); }
 if (ghost) { c.fillStyle = "#9fd8ff"; carBodyPath(c, x, y, w, h, car.shape); c.fill(); }
 else { const grad = c.createLinearGradient(0, y - h, 0, y);
  grad.addColorStop(0, shade(car.color, 1.32)); grad.addColorStop(.45, car.color); grad.addColorStop(1, shade(car.color, .58));
  c.fillStyle = grad; carBodyPath(c, x, y, w, h, car.shape); c.fill(); c.save(); carBodyPath(c, x, y, w, h, car.shape); c.clip();
  R(c, x - w * .5, y - h * .22, w, h * .22, "rgba(6,10,18,.28)");
  polygon(c, x - w * .09, y - h * .52, x - w * .055, y - h * .9, x + w * .055, y - h * .9, x + w * .09, y - h * .52, car.accent);
  R(c, x - w * .07, y - h * .52, w * .14, h * .52, car.accent); c.restore(); }
 c.strokeStyle = "rgba(8,12,22,.65)"; c.lineWidth = mx(1, w * .014); carBodyPath(c, x, y, w, h, car.shape); c.stroke();
 polygon(c, x - w * .17, y - h * .52, x - w * .12, y - h * .84, x + w * .12, y - h * .84, x + w * .17, y - h * .52, ghost ? "rgba(200,235,255,.8)" : "#141e2c");
 if (!ghost) polygon(c, x - w * .1, y - h * .56, x - w * .07, y - h * .8, x - w * .02, y - h * .8, x - w * .04, y - h * .56, "rgba(170,220,255,.5)");
 R(c, x - w * .46, y - h * .3, w * .92, h * .07, ghost ? "#d8f2ff" : car.accent);
 if (["gt", "formula", "proto", "hyper", "drift", "endurance", "rally"].includes(car.shape)) { const wc = ghost ? "#bfe6ff" : "#141a26";
  R(c, x - w * .46, y - h * 1.04, w * .92, h * .1, wc); R(c, x - w * .46, y - h * 1.04, w * .92, h * .035, ghost ? "#d8f2ff" : car.accent);
  R(c, x - w * .48, y - h * 1.08, w * .05, h * .18, wc); R(c, x + w * .43, y - h * 1.08, w * .05, h * .18, wc);
  R(c, x - w * .3, y - h * .95, w * .06, h * .2, wc); R(c, x + w * .24, y - h * .95, w * .06, h * .2, wc); }
 const tail = opts.braking ? "#ff4040" : "#b03030";
 if (opts.braking && !ghost) { c.save(); c.globalAlpha = .35; R(c, x - w * .44, y - h * .46, w * .88, h * .16, "#ff2d2d"); c.restore(); }
 R(c, x - w * .42, y - h * .42, w * .84, h * .075, tail); R(c, x - w * .42, y - h * .42, w * .84, h * .025, opts.braking ? "#ffb3b3" : "#d96a6a");
 if (!ghost) for (const fx of [-.16, 0, .16]) R(c, x + fx * w - w * .012, y - h * .13, w * .024, h * .13, "#0c1018");
 if (buggy) { c.strokeStyle = "#1c2430"; c.lineWidth = mx(1.5, w * .02); c.beginPath();
  c.moveTo(x - w * .2, y - h * .4); c.lineTo(x - w * .16, y - h * .82); c.lineTo(x + w * .16, y - h * .82); c.lineTo(x + w * .2, y - h * .4); c.stroke(); }
 c.restore();
}

export function drawCarLabel(c, x, yTop, text, kind, carW) { c.save(); F(c, 700, clamp(carW * .11, 11, 17));
 const tw = c.measureText(text).width + 16, lx = x - tw / 2, ly = yTop - 26, gh = kind === "ghost";
 c.fillStyle = gh ? "rgba(20,90,140,.85)" : "rgba(8,16,32,.82)"; roundRect(c, lx, ly, tw, 22, 11); c.fill();
 c.strokeStyle = gh ? "#38e1ff" : "rgba(180,215,255,.6)"; c.lineWidth = 1.2; c.stroke();
 c.fillStyle = WH; c.textAlign = "center"; c.fillText(text, x, ly + 15); c.restore(); }
function drawBeam(c, x, y, w, len, alpha) { const h = w * .52, topY = y - h * .32 - len, grad = c.createLinearGradient(0, y - h * .3, 0, topY);
 grad.addColorStop(0, "rgba(255,244,190," + alpha + ")"); grad.addColorStop(1, "rgba(255,244,190,0)");
 c.save(); c.globalCompositeOperation = "lighter"; c.fillStyle = grad;
 for (const side of [-1, 1]) { const hx = x + side * w * .3;
  c.beginPath(); c.moveTo(hx - w * .05, y - h * .32); c.lineTo(hx + w * .05, y - h * .32); c.lineTo(hx + side * w * .34, topY); c.lineTo(hx - side * w * .1, topY); c.closePath(); c.fill(); }
 c.restore(); }
function drawTowStreaks(c, x, y, w, time) { c.save(); c.strokeStyle = "rgba(56,225,255,.75)"; c.lineWidth = 3; c.lineCap = "round";
 const dash = (time * 520) % 46;
 for (const side of [-1, 1]) for (let i = 0; i < 3; i++) { const sx = x + side * (w * .42 + i * 9), sy = y - 6 + i * 7 + dash * .4;
  c.beginPath(); c.moveTo(sx, sy - 30); c.lineTo(sx + side * 7, sy + 12); c.stroke(); }
 c.restore(); }
const NEON_WORDS = ["APEX","CHAIN GP","RAMEN","HOTEL","NEON","CLUB 9","SUSHI","TURBO"], NEON_COLORS = ["#ff5470","#38e1ff","#ffe14d",GR,"#c9a7ff","#ff9f43"];

function tri(ctx, a, b, c, d, e, f, col) { ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(a, b); ctx.lineTo(c, d); ctx.lineTo(e, f); ctx.closePath(); ctx.fill(); }

function drawObject(c, kind, x, y, w, seed, weatherId, time) {
 const h = w * 1.6, X = (f) => x + w * f, Y = (f) => y - h * f;
 c.save();
 switch (kind) {
  case "palm": { c.strokeStyle = "#7a4a2b"; c.lineWidth = mx(2, w * .08);
   c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(X(.1), Y(.6), X(.22), Y(.85)); c.stroke();
   c.strokeStyle = GN; c.lineWidth = mx(2, w * .06);
   for (let i = 0; i < 6; i++) { const a = (i / 6) * PI - .2;
    c.beginPath(); c.moveTo(X(.22), Y(.85)); c.quadraticCurveTo(X(.22) + cs(a) * w * .4, Y(.85) - sn(a) * h * .25, X(.22) + cs(a) * w * .55, Y(.7) - sn(a) * h * .18); c.stroke(); }
   break; }
  case "pine": { R(c, X(-.05), Y(.25), w * .1, h * .25, BR);
   for (let i = 0; i < 3; i++) { const tw = w * (.9 - i * .22), ty = Y(.2 + i * .24); tri(c, x - tw / 2, ty, x, ty - h * .34, x + tw / 2, ty, "#1f6b3a"); }
   break; }
  case "broadleaf": { R(c, X(-.06), Y(.4), w * .12, h * .4, BR);
   c.fillStyle = "#2e7d32"; c.beginPath(); c.arc(x, Y(.62), w * .42, 0, TAU); c.arc(X(-.3), Y(.48), w * .3, 0, TAU); c.arc(X(.3), Y(.48), w * .3, 0, TAU); c.fill();
   break; }
  case "sign": { R(c,X(-.04),Y(.55),w*.08,h*.55,DK); R(c,X(-.4),Y(.85),w*.8,h*.32,LT);
   c.strokeStyle=RD; c.lineWidth=mx(2,w*.05); c.strokeRect(X(-.4),Y(.85),w*.8,h*.32);
   c.textAlign="center"; T(c,"GP",x,Y(.62),700,mx(8,w*.2),"#1c2430"); break; }
  case "grandstand": { R(c,X(-.7),Y(.55),w*1.4,h*.55,DK); R(c,X(-.8),Y(.68),w*1.6,h*.12,"#232a36");
   const dc=["#ff5470","#38e1ff","#ffe14d",GR,LT];
   for(let r=0;r<4;r++) for(let cc=0;cc<12;cc++) R(c,X(-.62)+cc*w*.105,Y(.5)+r*h*.11,w*.07,h*.07,dc[(seed+r*7+cc*3)%5]); break; }
  case "lighthouse": { polygon(c,X(-.18),y,X(-.12),Y(.85),X(.12),Y(.85),X(.18),y,LT);
   R(c,X(-.155),Y(.62),w*.31,h*.16,RD); R(c,X(-.135),Y(.3),w*.27,h*.16,RD); dot(c,x,Y(.9),w*.09,GD); break; }
  case "rock": { c.fillStyle="#8a8f96"; c.beginPath(); c.moveTo(X(-.5),y); c.lineTo(X(-.25),Y(.4)); c.lineTo(X(.05),Y(.55)); c.lineTo(X(.4),Y(.3)); c.lineTo(X(.5),y); c.closePath(); c.fill();
   tri(c,X(-.25),Y(.4),X(.05),Y(.55),X(.12),Y(.25),"rgba(255,255,255,.18)"); break; }
  case "tower": { const th=h*(1.1+(seed%5)*.12); R(c,X(-.3),y-th,w*.6,th,weatherId==="night"?NV:"#4a5568");
   for(let r=0;r<8;r++) for(let cc=0;cc<3;cc++){ const lit=(seed+r*3+cc)%3!==0; R(c,X(-.22)+cc*w*.16,y-th+h*.08+r*h*.13,w*.1,h*.08,weatherId==="night"&&lit?GD:"rgba(200,225,255,.35)"); } break; }
  case "neon-sign": { R(c,X(-.45),Y(.8),w*.9,h*.8,NV); const color=NEON_COLORS[seed%6];
   c.strokeStyle=color; c.lineWidth=mx(2,w*.04); c.strokeRect(X(-.4),Y(.75),w*.8,h*.5);
   c.textAlign="center"; T(c,NEON_WORDS[seed%NEON_WORDS.length],x,Y(.44),700,mx(9,w*.16),color); break; }
  case "billboard": { R(c,X(-.05),Y(.5),w*.1,h*.5,DK); R(c,X(-.6),Y(.95),w*1.2,h*.48,"#e8402f");
   c.textAlign="center"; T(c,"APEX",x,Y(.63),800,mx(9,w*.2),WH); break; }
  case "lamp": { c.strokeStyle=DK; c.lineWidth=mx(2,w*.05); c.beginPath(); c.moveTo(x,y); c.lineTo(x,Y(.8)); c.lineTo(X(.25),Y(.85)); c.stroke();
   dot(c,X(.27),Y(.84),w*.07,weatherId==="night"||weatherId==="dusk"?GD:"#d8e2ee"); break; }
  case "chalet": { R(c,X(-.45),Y(.45),w*.9,h*.45,"#7a4a2b"); tri(c,X(-.55),Y(.45),x,Y(.75),X(.55),Y(.45),"#4a2f1c");
   R(c,X(-.25),Y(.32),w*.14,h*.14,GD); R(c,X(.12),Y(.32),w*.14,h*.14,GD); break; }
  case "cactus": { R(c,X(-.09),Y(.7),w*.18,h*.7,GN); R(c,X(-.3),Y(.5),w*.12,h*.25,GN); R(c,X(.18),Y(.58),w*.12,h*.3,GN); break; }
  case "mesa": { polygon(c,X(-.8),y,X(-.45),Y(.55),X(.45),Y(.55),X(.8),y,"#b0653a"); R(c,X(-.45),Y(.55),w*.9,h*.08,"rgba(255,255,255,.15)"); break; }
  case "dune": { c.fillStyle="#e0b878"; c.beginPath(); c.moveTo(X(-.8),y); c.quadraticCurveTo(x,Y(.4),X(.8),y); c.closePath(); c.fill(); break; }
  case "vine-post": { c.strokeStyle=BR; c.lineWidth=mx(2,w*.05); c.beginPath(); c.moveTo(X(-.3),y); c.lineTo(X(-.3),Y(.6)); c.moveTo(X(.3),y); c.lineTo(X(.3),Y(.6)); c.moveTo(X(-.3),Y(.6)); c.lineTo(X(.3),Y(.6)); c.stroke(); dot(c,x,Y(.62),w*.3,"#2e7d32"); break; }
  case "waterfall": { R(c,X(-.5),Y(.9),w,h*.9,"#6b7a7c"); R(c,X(-.14)+sn(time*6+seed)*w*.02,Y(.9),w*.28,h*.9,"rgba(140,210,255,.85)"); break; }
  case "crane": { c.strokeStyle="#c9542f"; c.lineWidth=mx(2,w*.06); c.beginPath(); c.moveTo(X(-.25),y); c.lineTo(X(-.25),Y(.95)); c.lineTo(X(.65),Y(.95)); c.moveTo(X(-.25),Y(.95)); c.lineTo(X(-.5),Y(.7)); c.moveTo(X(.45),Y(.95)); c.lineTo(X(.45),Y(.55)); c.stroke(); R(c,X(.32),Y(.55),w*.26,h*.14,DK); break; }
  case "container": { R(c,X(-.55),Y(.32),w*1.1,h*.32,[RD,"#3f7fbf","#37c978","#ffb340"][seed%4]);
   c.strokeStyle="rgba(10,14,24,.4)"; c.lineWidth=mx(1,w*.02);
   for(let i=1;i<5;i++){ c.beginPath(); c.moveTo(X(-.55)+i*w*.22,Y(.32)); c.lineTo(X(-.55)+i*w*.22,y); c.stroke(); } break; }
  case "arch": { c.fillStyle="#b0653a"; c.beginPath(); c.moveTo(X(-.55),y); c.lineTo(X(-.55),Y(.7)); c.quadraticCurveTo(x,Y(1.05),X(.55),Y(.7)); c.lineTo(X(.55),y); c.lineTo(X(.28),y); c.lineTo(X(.28),Y(.55)); c.quadraticCurveTo(x,Y(.8),X(-.28),Y(.55)); c.lineTo(X(-.28),y); c.closePath(); c.fill(); break; }
  case "ice-spike": { tri(c,X(-.25),y,x,Y(.85),X(.25),y,"#bfe6ff"); tri(c,x,Y(.85),X(.1),Y(.3),X(-.05),Y(.3),"rgba(255,255,255,.5)"); break; }
  case "ferris": { const cy=Y(.62), r=w*.46, spin=time*.25+seed; c.strokeStyle=DK; c.lineWidth=mx(2,w*.045);
   c.beginPath(); c.moveTo(X(-.3),y); c.lineTo(x,cy); c.lineTo(X(.3),y); c.stroke(); c.beginPath(); c.arc(x,cy,r,0,TAU); c.stroke();
   for(let i=0;i<6;i++){ const a=spin+(i/6)*TAU, px=x+cs(a)*r, py=cy+sn(a)*r; c.beginPath(); c.moveTo(x,cy); c.lineTo(px,py); c.stroke(); R(c,px-w*.05,py,w*.1,h*.07,NEON_COLORS[(seed+i)%6]); } break; }
  case "spire": { polygon(c,X(-.34),y,X(-.13),Y(.92),X(.1),Y(.92),X(.34),y,"#a85f36"); polygon(c,X(-.13),Y(.92),X(.1),Y(.92),X(.16),Y(.6),X(-.18),Y(.6),"#c47a48");
   R(c,X(-.24),Y(.42),w*.48,h*.05,"rgba(255,235,200,.35)"); R(c,X(-.2),Y(.24),w*.4,h*.04,"rgba(255,235,200,.3)"); break; }
  case "lift": { c.strokeStyle=DK; c.lineWidth=mx(2,w*.04);
   for(const px of [X(-.42),X(.42)]){ c.beginPath(); c.moveTo(px,y); c.lineTo(px,Y(.78)); c.stroke(); }
   c.beginPath(); c.moveTo(X(-.55),Y(.72)); c.lineTo(X(.55),Y(.84)); c.stroke();
   for(let i=0;i<3;i++){ const t=((time*.06+i/3+(seed%7)*.05)%1), cx=X(-.5)+t*w, cy=Y(.74+t*.1); c.beginPath(); c.moveTo(cx,cy); c.lineTo(cx,cy+h*.1); c.stroke(); R(c,cx-w*.07,cy+h*.1,w*.14,h*.11,RD); } break; }
  case "torii": { R(c,X(-.34),Y(.78),w*.1,h*.78,"#c93a2e"); R(c,X(.24),Y(.78),w*.1,h*.78,"#c93a2e");
   R(c,X(-.52),Y(.92),w*1.04,h*.09,"#a82e24"); R(c,X(-.42),Y(.66),w*.84,h*.07,"#a82e24"); R(c,X(-.03),Y(.83),w*.06,h*.17,"#a82e24"); break; }
  case "ship": { polygon(c,X(-.55),Y(.1),X(-.42),Y(.3),X(.42),Y(.3),X(.55),Y(.1),"#2b3648");
   R(c,X(-.3),Y(.52),w*.34,h*.22,"#e8edf4"); R(c,X(.1),Y(.62),w*.12,h*.32,"#c9542f");
   for(let i=0;i<4;i++) R(c,X(-.26)+i*w*.08,Y(.44),w*.045,h*.05,GD); R(c,X(-.55),Y(.08),w*1.1,h*.03,"rgba(255,255,255,.4)"); break; }
  case "holo": { c.save(); c.globalAlpha=.75+.25*sn(time*3+seed); c.strokeStyle=NEON_COLORS[seed%6]; c.lineWidth=mx(2,w*.06);
   c.beginPath(); c.arc(x,Y(.55),w*.3,0,TAU); c.stroke(); c.beginPath(); c.arc(x,Y(.55),w*.17,0,TAU); c.stroke(); c.restore(); R(c,X(-.03),Y(.2),w*.06,h*.2,DK); break; }
  case "canopy": { R(c,X(-.05),Y(.5),w*.1,h*.5,"#4a3220"); dot(c,x,Y(.66),w*.44,"#256b2e");
   c.fillStyle="#2e7d32"; c.beginPath(); c.arc(X(-.24),Y(.54),w*.3,0,TAU); c.arc(X(.26),Y(.56),w*.32,0,TAU); c.fill();
   c.strokeStyle="#1f6b3a"; c.lineWidth=mx(1.5,w*.03);
   for(let i=0;i<3;i++){ c.beginPath(); c.moveTo(X(-.2)+i*w*.2,Y(.5)); c.lineTo(X(-.16)+i*w*.2,Y(.3)); c.stroke(); } break; }
  default: { R(c,x-w*.3,y-h*.4,w*.6,h*.4,"#8a8f96"); }
 }
 c.restore();
}

const OBJECT_WIDTHS = { palm:.5,sign:.4,grandstand:1.6,lighthouse:.4,rock:.7,tower:.8,"neon-sign":.8,billboard:1.1,lamp:.3,pine:.6,chalet:.9,cactus:.4,mesa:1.6,dune:1.4,broadleaf:.8,"vine-post":.6,waterfall:1,crane:1.2,container:1.1,arch:1,"ice-spike":.4,ferris:1.5,spire:.7,lift:1.4,torii:1.1,ship:1.7,holo:.8,canopy:1.2 };
const STYLE_TAGS = { blocker: "BLK", latebrake: "LATE", hunter: "TOW", clean: "" };
function drawGantry(c, seg) { const p2 = seg.p2, y = p2.screenY, s10 = p2.scale * 10;
 const leftX = p2.screenX - p2.screenW - 30 * s10, rightX = p2.screenX + p2.screenW + 30 * s10, topY = y - 2600 * s10;
 R(c, leftX, topY, mx(3, 90 * s10), y - topY, "#232a36"); R(c, rightX, topY, mx(3, 90 * s10), y - topY, "#232a36");
 const beamH = mx(4, 160 * s10); R(c, leftX, topY, rightX - leftX, beamH, "#232a36");
 const sq = mx(3, beamH * .34), bandY = topY + beamH;
 for (let sx = leftX, k = 0; sx < rightX; sx += sq, k++) R(c, sx, bandY, mn(sq, rightX - sx), sq, k % 2 ? "#14181f" : LT);
 c.fillStyle = GD; F(c, 800, clamp(300 * s10, 8, 34)); c.textAlign = "center";
 if (s10 > .04) c.fillText("FINISH · APEX CHAIN GP", (leftX + rightX) / 2, topY + 120 * s10); }
function drawBrakingBoard(c, seg) { const p = seg.p1, bw = 340 * p.scale * 10;
 if (bw < 6) return;
 const x = p.screenX + p.screenW + bw * .7, y = p.screenY, hot = seg.board === 1;
 R(c, x - bw / 2, y - bw * 1.3, bw, bw * 1.05, hot ? GD : "#f4f6f8");
 c.strokeStyle = hot ? "#ff2d2d" : "#1c2430"; c.lineWidth = mx(1, bw * (hot ? .1 : .06)); c.strokeRect(x - bw / 2, y - bw * 1.3, bw, bw * 1.05);
 c.fillStyle = "#1c2430"; F(c, 800, bw * .7); c.textAlign = "center"; c.fillText(String(seg.board), x, y - bw * .5);
 if (hot && bw > 26) { F(c, 800, bw * .22); c.fillText("BRAKE", x, y - bw * .32); }
 R(c, x - bw * .06, y - bw * .25, bw * .12, bw * .25, "#39424f"); }
export function goldCornerLabel(turn) { return "GOLD CORNER · TURN " + turn; }
export function goldPillarFor(screenW) { return screenW < 10 ? null : { beamW: mx(4, screenW * .1), postH: mn(screenW * .85, 170) }; }
function drawGoldenMarker(c, seg, view) { const p = seg.p1, w = p.screenW;
 if (w < 10) return;
 const postH = mn(w * .85, 170), pulse = .8 + .2 * sn(view.time * 6); c.save();
 const beamW = mx(4, w * .1), beamTop = mx(8, p.screenY - postH - w * 1.15), grad = c.createLinearGradient(0, p.screenY, 0, beamTop);
 grad.addColorStop(0, "rgba(255,210,63,.75)"); grad.addColorStop(1, "rgba(255,210,63,0)"); c.globalAlpha = pulse; c.fillStyle = grad;
 c.beginPath(); c.moveTo(p.screenX - beamW, p.screenY); c.lineTo(p.screenX + beamW, p.screenY);
 c.lineTo(p.screenX + beamW * .35, beamTop); c.lineTo(p.screenX - beamW * .35, beamTop); c.closePath(); c.fill();
 dot(c, p.screenX, beamTop + 6, mx(3, w * .05), GD);
 for (const side of [-1, 1]) { const x = p.screenX + side * w * 1.08;
  R(c, x - mx(2, w * .03), p.screenY - postH, mx(3, w * .06), postH, "#ffc400");
  tri(c, x - w * .09, p.screenY - postH, x + w * .09, p.screenY - postH, x, p.screenY - postH - w * .16, "#ffc400"); }
 if (w > 40) { const label = goldCornerLabel(seg.goldTurn || 1);
  F(c, 800, clamp(w * .11, 11, 30)); c.textAlign = "center"; c.strokeStyle = "rgba(60,40,0,.85)"; c.lineWidth = 4;
  c.strokeText(label, p.screenX, p.screenY - postH - w * .22); c.fillStyle = GD; c.fillText(label, p.screenX, p.screenY - postH - w * .22); }
 c.restore(); }

export function renderRace(c, race, fx, view, ui, dt) { view.time += dt;
 const player = race.player, segments = race.segments, trackLen = race.trackLen;
 const playerZ = ((player.progress % trackLen) + trackLen) % trackLen;
 const baseIndex = fl(playerZ / SEGMENT_LENGTH) % segments.length, basePercent = (playerZ % SEGMENT_LENGTH) / SEGMENT_LENGTH;
 const playerSeg = segments[baseIndex];
 const playerY = playerSeg.y + (segments[(baseIndex + 1) % segments.length].y - playerSeg.y) * basePercent;
 const cameraZ = player.progress - PLAYER_Z, cameraY = CAMERA_HEIGHT + playerY, cameraX = player.x * ROAD_W;
 view.parallax = player.progress * .004; drawSky(c, race.weather, race.track.theme, view);
 const drawCount = race.weather.drawSegments;
 let maxY = VIEW_H, x = 0, dx = -(playerSeg.curve * basePercent);
 const visible = [];
 for (let n = 0; n < drawCount; n++) { const seg = segments[(baseIndex + n) % segments.length];
  const z1 = (fl(player.progress / trackLen) * trackLen) + (baseIndex + n) * SEGMENT_LENGTH;
  const p1 = project({ x, y: seg.y, z: z1 }, cameraX, cameraY, cameraZ);
  const p2 = project({ x: x + dx, y: segments[(baseIndex + n + 1) % segments.length].y, z: z1 + SEGMENT_LENGTH }, cameraX, cameraY, cameraZ);
  x += dx; dx += seg.curve;
  const viewSeg = { index: seg.index, curve: seg.curve, p1, p2, objects: seg.objects, board: seg.board, fog: n / drawCount, clip: maxY, golden: race.chain && seg.index === race.chain.goldenSeg, goldTurn: race.chain ? race.chain.goldenTurn : 0, brakeLine: seg.brakeLine, brakeX: seg.brakeX, brakeDist: seg.brakeDist, sand: seg.sand };
  seg._view = viewSeg;
  if (!(p1.screenY >= maxY || p2.screenY >= p1.screenY)) { renderSegment(c, viewSeg, race.track.theme, race.weather.id, player.braking); maxY = p1.screenY; }
  visible.push(viewSeg); }
 const sprites = [];
 for (const viewSeg of visible) { for (const obj of viewSeg.objects) sprites.push({ kind: "object", seg: viewSeg, obj });
  if (viewSeg.board) sprites.push({ kind: "board", seg: viewSeg });
  if (viewSeg.golden) sprites.push({ kind: "golden", seg: viewSeg });
  if (viewSeg.index === 0) sprites.push({ kind: "gantry", seg: viewSeg }); }
 const lapBase = fl(player.progress / trackLen) * trackLen;
 const segViewAt = (prog) => segments[fl((((prog % trackLen) + trackLen) % trackLen) / SEGMENT_LENGTH) % segments.length]._view;
 for (const car of race.cars) { if (car.isPlayer || car.eliminated) continue;
  const dz = car.progress - player.progress; if (dz < -400 || dz > drawCount * SEGMENT_LENGTH) continue;
  const viewSeg = segViewAt(car.progress); if (viewSeg) sprites.push({ kind: "car", seg: viewSeg, car, dz }); }
 if (race.ghost.active) { const ghostProgress = lapBase + race.ghost.dist, dz = ghostProgress - player.progress;
  if (dz > -400 && dz < drawCount * SEGMENT_LENGTH) { const viewSeg = segViewAt(ghostProgress); if (viewSeg) sprites.push({ kind: "ghost", seg: viewSeg, dz }); } }
 sprites.sort((a, b) => b.seg.p1.z - a.seg.p1.z);
 for (const sprite of sprites) { const seg = sprite.seg, scale = seg.p1.scale; if (seg.p1.screenY > seg.clip + 4) continue;
  if (sprite.kind === "object") { const obj = sprite.obj, destX = seg.p1.screenX + scale * obj.side * obj.offset * ROAD_W * HW;
   const destW = (OBJECT_WIDTHS[obj.kind] || .6) * scale * ROAD_W * HW;
   if (destW > 4 && destW < 460 && destX > -destW && destX < VIEW_W + destW) drawObject(c, obj.kind, destX, seg.p1.screenY, destW, obj.seed, race.weather.id, view.time);
  } else if (sprite.kind === "board") drawBrakingBoard(c, seg);
  else if (sprite.kind === "golden") drawGoldenMarker(c, seg, view);
  else if (sprite.kind === "gantry") drawGantry(c, seg);
  else if (sprite.kind === "car") { const car = sprite.car, destX = seg.p1.screenX + scale * car.x * ROAD_W * HW, destW = CAR_WORLD_W * scale * HW;
   if (destW > 6) { if (race.headlights) drawBeam(c, destX, seg.p1.screenY, destW, destW * 1.5, .13);
    drawCarSprite(c, destX, seg.p1.screenY, destW, car, { braking: car.braking, angle: car.driftAngle });
    if (destW > 90) { const tag = car.rival ? STYLE_TAGS[car.rival.style] || "" : "";
     drawCarLabel(c, destX, seg.p1.screenY - destW * .55, "P" + car.position + " " + car.name.split(" ")[0].toUpperCase() + (tag ? " · " + tag : ""), "rival", destW); } }
  } else if (sprite.kind === "ghost") { const destX = seg.p1.screenX + scale * race.ghost.x * ROAD_W * HW, destW = CAR_WORLD_W * scale * HW;
   if (destW > 6) { drawCarSprite(c, destX, seg.p1.screenY, destW, player, { ghost: true });
    if (destW > 70) drawCarLabel(c, destX, seg.p1.screenY - destW * .55, "GHOST " + formatDelta(-race.ghost.chainDelta), "ghost", destW); } } }
 drawPlayerCar(c, race, fx, view, ui); drawEffects(c, fx);
 const speedRatio = clamp(player.speed / 12000, 0, 1.2);
 drawSpeedLines(c, VIEW_W, VIEW_H, player.nitroActive ? 1 : speedRatio > .85 ? .5 : 0, view.time);
 drawHud(c, race, view, ui);
 if (race.phase === "countdown") drawStartLights(c, race);
 if (ui.banner) drawBanner(c, ui.banner);
 if (ui.popups) drawPopups(c, ui.popups); }

function drawPlayerCar(c, race, fx, view, ui) { const p = race.player, steer = ui.steer || 0;
 const x = HW + steer * 26 + p.x * 40, y = VIEW_H - 26 + sn(view.time * 18) * (p.speed / 12000) * 2, w = 330, h = w * .52;
 if (race.headlights) drawBeam(c, x, y, w, 300, .2);
 if (p.slipstream) drawTowStreaks(c, x, y, w, view.time);
 if (p.drifting) { emitDriftSmoke(fx, x - w * .32, y - 6, 1.1); emitDriftSmoke(fx, x + w * .32, y - 6, 1.1); }
 if (p.nitroActive) { emitNitroFlame(fx, x - w * .12, y - h * .05); emitNitroFlame(fx, x + w * .12, y - h * .05); }
 if (p.brakeBoosting) emitNitroFlame(fx, x, y - h * .02);
 if (p.burnT > 0) { emitNitroFlame(fx, x - w * .2, y - h * .04); emitNitroFlame(fx, x + w * .2, y - h * .04); emitNitroFlame(fx, x, y - h * .06); }
 if (p.emberT > 0) { emitSparks(fx, x - w * .14, y - h * .04, 2); emitSparks(fx, x + w * .14, y - h * .04, 2);
  c.save(); c.globalAlpha = .22; c.fillStyle = "#ff8a3c";
  c.beginPath(); c.ellipse(x, y - h * .3, w * .62, h * .55, 0, 0, TAU); c.fill(); c.restore(); }
 if (race.weather.id === "rain" && p.speed > 4000) emitSpray(fx, x, y - 4, 1);
 if (p.scraping) emitSparks(fx, x + (p.x > 0 ? w * .5 : -w * .5), y - h * .2, 3);
 c.save(); c.translate(x, y); c.rotate(steer * .05 + p.driftAngle * .22); c.translate(-x, -y);
 drawCarSprite(c, x, y, w, p, { braking: p.braking, angle: 0 }); c.restore(); }
function drawMinimap(c, race, view, x, y, w, h) { let points = view.mapCache.get(race.track.id);
 if (!points) { points = buildMapPoints(race.segments); view.mapCache.set(race.track.id, points); }
 c.strokeStyle = "rgba(160,210,255,.9)"; c.lineWidth = 3.2; c.beginPath();
 points.forEach((p, i) => { const px = x + p.x * w, py = y + p.y * h; if (i === 0) c.moveTo(px, py); else c.lineTo(px, py); }); c.stroke();
 const total = race.trackLen, at = (frac) => points[mn(points.length - 1, fl(frac * (points.length - 1)))];
 if (race.brakeCue && race.brakeCue.distM >= 0) { const bp = at(((((race.player.progress + race.brakeCue.distM * 10) % total) + total) % total) / total); dot(c, x + bp.x * w, y + bp.y * h, 4, "#ffb340"); }
 if (race.chain && race.chain.goldenSeg >= 0) { const gp = at(race.chain.goldenSeg / race.segments.length); dot(c, x + gp.x * w, y + gp.y * h, 5, "#ffc400"); c.strokeStyle = "#fff3b0"; c.lineWidth = 1.5; c.stroke(); }
 for (const frac of [1 / 3, 2 / 3]) { const sp = at(frac); dot(c, x + sp.x * w, y + sp.y * h, 3.4, "#d28bff"); }
 for (const car of race.cars) { if (car.eliminated) continue; const p = at((((car.progress % total) + total) % total) / total); dot(c, x + p.x * w, y + p.y * h, car.isPlayer ? 4 : 2.6, car.isPlayer ? GD : "#ff5470"); } }
function bar(c, x, y, w, h, frac, color) { RR(c, x, y, w, h, h / 2, W16); RR(c, x, y, mx(h, w * clamp(frac, 0, 1)), h, h / 2, color); }
function drawHud(c, race, view, ui) { const p = race.player, W = VIEW_W, H = VIEW_H;
 c.save(); c.textAlign = "left"; drawPanel(c, 12, 12, 310, 104);
 const lapNow = clamp(fl(p.progress / race.trackLen) + 1, 1, race.laps);
 T(c, "LAP " + lapNow + "/" + race.laps, 28, 56, 800, 40, WH);
 FM(c, 700, 22); c.fillText("TIME " + formatTime(race.time), 28, 86); FM(c, 600, 16); c.fillStyle = "#bcd6f5";
 const last = race.lapTimes.length ? formatTime(race.lapTimes[race.lapTimes.length - 1]) : "--:--.---";
 c.fillText("BEST " + formatTime(race.bestLap ?? -1) + "  LAST " + last, 28, 108);
 drawPanel(c, W - 252, 12, 240, 66); c.textAlign = "center"; T(c, "POS " + p.position + "/" + race.cars.length, W - 132, 58, 800, 40, WH); c.textAlign = "left";
 if (race.cars.length > 1) { drawPanel(c, W - 252, 86, 240, 16 * 21 + 12, .86);
  race.standings.forEach((row, i) => { const ry = 86 + 22 + i * 21, rc = row.isPlayer ? GD : "#dbe9fa";
   T(c, String(row.position), W - 238, ry, 600, 14, rc);
   const rivalCar = race.cars.find((car) => car.name === row.name), tag = rivalCar && rivalCar.rival ? STYLE_TAGS[rivalCar.rival.style] || "" : "";
   T(c, row.isPlayer ? "YOU" : row.name.split(" ")[0].toUpperCase() + (tag ? " " + tag : ""), W - 212, ry, 600, 14, rc);
   c.textAlign = "right"; T(c, row.isPlayer ? "—" : formatDelta(row.gapSeconds), W - 24, ry, 600, 14, rc); c.textAlign = "left"; }); }

 if (race.mode === "drift" || race.mode === "heat" || race.mode === "knockout") { drawPanel(c, HW - 150, 12, 300, 66); c.textAlign = "center";
  if (race.mode === "drift") T(c, "DRIFT " + race.stats.driftScore.toLocaleString("en-US") + "  x" + race.drift.chain, HW, 56, 800, 30, GD);
  else if (race.mode === "heat") T(c, "HEAT " + race.stats.heatScore.toLocaleString("en-US"), HW, 56, 800, 30, "#ffb340");
  else T(c, "ELIMINATION IN " + mx(0, race.knockout.timer).toFixed(0) + "s", HW, 54, 800, 26, "#ff5470");
  c.textAlign = "left"; }
 if (race.mode === "tt" && race.ghost.active) { c.fillStyle = race.ghost.delta <= 0 ? GR : "#ff5470"; FM(c, 800, 26); c.textAlign = "center";
  c.fillText("GHOST " + formatDelta(-race.ghost.delta), HW, 120); c.textAlign = "left"; }
 if (race.sectors && p.progress >= 0 && race.mode !== "drift" && race.mode !== "heat") {
  const sec = race.sectors, last = sec.last, cur = mn(3, sec.idx + 1);
  const ideal = sec.best.every((t) => t !== null) ? sec.best.reduce((a, b) => a + b, 0) : null;
  drawPanel(c, HW - 180, 84, 360, 58, .9); c.textAlign = "center";
  const head = last && last.delta !== null
   ? "SECTOR DUEL · S" + last.sector + " " + (last.delta <= 0 ? "-" : "+") + ab(last.delta).toFixed(2) + "s" + (last.purple ? (last.delta <= 0 ? " PURPLE" : " · PB") : "")
   : "SECTOR DUEL · S" + cur + " LIVE";
  const headCol = last && last.purple && last.delta <= 0 ? "#d28bff" : last && last.delta !== null ? (last.delta <= 0 ? GR : "#ff8a5c") : WH;
  T(c, head + (ideal !== null ? " · IDEAL " + ideal.toFixed(2) : ""), HW, 106, 800, 18, headCol);
  for (let i = 0; i < 3; i++) { const cx = HW - 168 + i * 114, isLast = last && last.sector === i + 1, isCur = cur === i + 1;
   const bg = isLast && last.purple ? "#6d28c9" : isLast && last.delta !== null ? (last.delta <= 0 ? "#1d6b34" : "#8a3c14") : "rgba(255,255,255,.1)";
   RR(c, cx, 114, 106, 20, 6, bg);
   if (isCur) { c.strokeStyle = GD; c.lineWidth = 2; roundRect(c, cx, 114, 106, 20, 6); c.stroke(); }
   T(c, "S" + (i + 1) + " " + (sec.best[i] === null ? "--.--" : sec.best[i].toFixed(2)), cx + 53, 129, 800, 14, WH); }
  c.textAlign = "left"; }
 drawPanel(c, 12, H - 196, 232, 184); drawMinimap(c, race, view, 32, H - 186, 192, 118);
 T(c, race.weather.name.toUpperCase() + " · GRIP " + rd(p.effGrip * 100) + "%", 28, H - 48, 700, 14, "#bcd6f5");
 if (race.ghost.active) { c.fillStyle = race.ghost.chainDelta <= 0 ? GR : "#ff8a5c"; FM(c, 800, 20);
  c.fillText("GHOST " + formatDelta(-race.ghost.chainDelta), 28, H - 22);
  T(c, race.ghost.source === "house" ? "HOUSE" : "BEST LAP", 190, H - 22, 600, 11, "#8fa9c9"); }
 drawPanel(c, W - 282, H - 196, 270, 184); c.textAlign = "right";
 T(c, String(speedToKmh(p.speed)), W - 86, H - 118, 800, 74, "#38e1ff"); T(c, "km/h", W - 28, H - 118, 700, 22, "#38e1ff"); c.textAlign = "left";
 T(c, p.nitroActive ? "NITRO!" : "NITRO", W - 266, H - 96, 800, 15, WH); bar(c, W - 266, H - 88, 238, 12, p.meter / 100, "#38b6ff");
 const win = tyreWindow(p.stats), state = tyreState(p.tyre, p.stats), tyreCol = state === "WINDOW" ? GR : state === "HOT" ? "#ff5470" : "#8fa9c9";
 T(c, "TYRE " + state + " " + rd(p.tyre) + "°", W - 266, H - 60, 800, 15, tyreCol);
 bar(c, W - 266, H - 52, 238, 12, p.tyre / 100, state === "WINDOW" ? GR : state === "HOT" ? "#ff5470" : "#5b8fd6");
 c.strokeStyle = WH; c.lineWidth = 1.5; c.strokeRect(W - 266 + (win.lo / 100) * 238, H - 54, ((win.hi - win.lo) / 100) * 238, 16);
 T(c, p.brakeBoosting ? "BRAKE BOOST!" : "BRAKE HEAT", W - 266, H - 26, 800, 15, p.brakeBoosting ? "#ffb340" : WH);
 bar(c, W - 266, H - 20, 238, 8, p.brakeHeat / 100, p.brakeBoosting ? "#ffb340" : "#ff8a5c");
 { const ch = race.chain, cw = 310, cx = 12, cy = 124;
  drawPanel(c, cx, cy, cw, 74, .88); c.textAlign = "center"; const mult = (1 + ch.count * .2).toFixed(1);
  T(c, p.burnT > 0 ? "CHAIN BURN x" + p.burnPower + "!" : "CHAIN x" + ch.count + " · MULT x" + mult, cx + cw / 2, cy + 26, 800, 19, p.burnT > 0 ? "#ffb340" : GD);
  for (let i = 0; i < 12; i++) RR(c, cx + 14 + i * 22, cy + 34, 18, 10, 5, i < ch.count ? (ch.count >= 3 ? "#ffc400" : GR) : W16);
  const lapDist = ((p.progress % race.trackLen) + race.trackLen) % race.trackLen;
  const gDz = ch.goldenSeg >= 0 ? (ch.goldenSeg * 200 - lapDist + race.trackLen) % race.trackLen : -1;
  T(c, (ch.count >= 3 ? "BURN [C] · " : "") + "GOLD T" + ch.goldenTurn + " " + (gDz < 20000 ? mx(0, rd(gDz / 10)) + "m" : (gDz / 10000).toFixed(1) + "km") + (ch.count > 0 ? " · 2x EMBER" : " · MOVES LAP"), cx + cw / 2, cy + 62, 700, 13, ch.count >= 3 ? "#ffb340" : "#bcd6f5");
  c.textAlign = "left"; }
 { const cue = race.brakeCue, cw = 310, cx = 12, cy = 204;
  drawPanel(c, cx, cy, cw, 46, .88); c.textAlign = "center";
  if (cue.onLine) T(c, "ON THE BRAKE LINE · HITS " + race.stats.brakeLineHits, cx + cw / 2, cy + 29, 800, 17, GR);
  else if (cue.urgent) T(c, "BRAKE NOW!", cx + cw / 2, cy + 29, 800, 17, "#ff5470");
  else if (cue.distM >= 0) T(c, "BRAKE POINT " + cue.distM + "m", cx + cw / 2, cy + 29, 800, 17, "#ffb340");
  else T(c, "BRAKE LINE · HITS " + race.stats.brakeLineHits, cx + cw / 2, cy + 29, 800, 17, "#8fa9c9");
  c.textAlign = "left"; }
 if (race.cars.length > 1) { const cw = 310, cx = 12, cy = 254;
  drawPanel(c, cx, cy, cw, 52, .88); c.textAlign = "center";
  if (p.emberLock > 0) T(c, "EMBER OVERHEATED!", cx + cw / 2, cy + 21, 800, 16, "#ff5470");
  else if (p.emberT > 0) T(c, "EMBER BURN x" + rd(p.emberPow) + "!", cx + cw / 2, cy + 21, 800, 16, "#ff9f43");
  else T(c, "EMBER BANK " + rd(p.ember) + (p.ember >= 25 ? " · BURN [V]" : ""), cx + cw / 2, cy + 21, 800, 16, p.ember >= 25 ? "#ffb340" : "#dbe9fa");
  bar(c, cx + 14, cy + 29, 282, 9, p.emberT > 0 ? p.emberT / 2.7 : p.ember / 100, p.emberLock > 0 ? "#ff5470" : "#ff8a3c");
  bar(c, cx + 14, cy + 41, 282, 5, p.emberHeat / 100, p.emberHeat > 70 ? "#ff2d2d" : GD);
  c.textAlign = "left"; }

 c.textAlign = "center";
 if (p.slipstream) T(c, "SLIPSTREAM · TOW " + p.towT.toFixed(1) + "s" + (p.towArmT > 0 ? " · ARMED" : ""), HW, H - 196, 800, 24, "#38e1ff");
 if (p.towBoostT > 0) T(c, "TOW BOOST!", HW, H - 168, 800, 20, "#38e1ff");
 if (p.emberT > 0) T(c, "EMBER BURN!", HW, H - 252, 800, 22, "#ff9f43");
 if (race.headlights) { c.textAlign = "left"; T(c, "HEADLIGHTS ON", 28, 326, 700, 14, "#fff3b0"); c.textAlign = "center"; }
 if (p.apexPulse > 0) T(c, p.apexPulse > 1 ? "GOLD CORNER x" + race.chain.count + "!" : "APEX x" + race.chain.count + "!", HW, H - 224, 800, 24, p.apexPulse > 1 ? GD : GR);
 if (p.drifting && race.mode !== "drift") T(c, "DRIFT x" + race.drift.chain, HW, H - 140, 800, 20, GD);
 c.restore();
}
function drawStartLights(c, race) { const launch = race.launch;
 c.save(); drawPanel(c, HW - 190, 150, 380, 130, .85);
 c.fillStyle = WH; F(c, 800, 26); c.textAlign = "center"; c.fillText("GET READY", HW, 188);
 for (let i = 0; i < 5; i++) { dot(c, HW - 120 + i * 60, 232, 22, i < launch.lights ? "#ff2d2d" : "#3a4356");
  c.strokeStyle = "rgba(255,255,255,.5)"; c.lineWidth = 2; c.stroke(); }
 F(c, 600, 15); T(c, "Throttle on lights-out — early is a jump start", HW, 272, 600, 15, "#bcd6f5"); c.restore(); }
function drawBanner(c, banner) { const t = banner.t / banner.dur, alpha = t < .15 ? t / .15 : t > .8 ? (1 - t) / .2 : 1;
 c.save(); c.globalAlpha = clamp(alpha, 0, 1); c.textAlign = "center";
 F(c, 800, 52); let textW = c.measureText(banner.text).width; const fs = textW > 560 ? 42 : 52;
 if (fs !== 52) { F(c, 800, fs); textW = c.measureText(banner.text).width; }
 let panelW = mn(640, textW + 64);
 if (banner.sub) { F(c, 700, 22); panelW = mn(640, mx(panelW, c.measureText(banner.sub).width + 56)); }
 drawPanel(c, HW - panelW / 2, 144, panelW, banner.sub ? 92 : 62, .78);
 F(c, 800, fs); c.strokeStyle = "rgba(8,16,32,.85)"; c.lineWidth = 8; c.strokeText(banner.text, HW, 192);
 c.fillStyle = banner.color || WH; c.fillText(banner.text, HW, 192);
 if (banner.sub) { F(c, 700, 22); c.lineWidth = 5; c.strokeText(banner.sub, HW, 222);
  c.fillStyle = "#dbe9fa"; c.fillText(banner.sub, HW, 222); }
 c.restore(); }
function drawPopups(c, popups) { c.save(); c.textAlign = "center";
 popups.forEach((popup, i) => { c.globalAlpha = clamp(1 - popup.t / 2.2, 0, 1);
  F(c, 800, 30); c.strokeStyle = "rgba(8,16,32,.85)"; c.lineWidth = 6;
  const y = 250 + i * 38 - popup.t * 14; c.strokeText(popup.text, HW, y);
  c.fillStyle = popup.color || GD; c.fillText(popup.text, HW, y); });
 c.restore(); }
