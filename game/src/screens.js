import { VIEW_W, VIEW_H, drawPanel, roundRect, drawCarSprite, drawSky, F, T, R, RR } from "./render.js";
import { TRACKS } from "./tracks.js";
import { CARS } from "./cars.js";
import { WEATHERS } from "./weather.js";
import { FEATS, CUPS, UPGRADE_TRACKS, applyUpgrades, medalForLap } from "./progression.js";
import { formatTime, clamp } from "./random.js";

export const MODES = [
 { id: "gp", name: "GRAND PRIX", desc: "16 cars · 3 laps · full contact racing" },
 { id: "tt", name: "TIME TRIAL", desc: "Solo · 3 laps · chase your ghost" },
 { id: "drift", name: "DRIFT ATTACK", desc: "Solo · 3 laps · score by sliding" },
 { id: "knockout", name: "KNOCKOUT", desc: "Last place eliminated every 12s" },
 { id: "heat", name: "HEAT RUN", desc: "Solo · keep tyres in the window" },
];

export function drawButton(ctx, ui, id, x, y, w, h, label, opts = {}) {
 ui.buttons.push({ id, x, y, w, h });
 const hover = ui.mouseX >= x && ui.mouseX <= x + w && ui.mouseY >= y && ui.mouseY <= y + h;
 const active = opts.active;
 RR(ctx, x, y, w, h, 10, active ? "#ffd23f" : hover ? "#1d3a5f" : "rgba(10,22,42,0.88)");
 ctx.strokeStyle = active ? "#fff3b0" : "rgba(140,190,255,0.5)";
 ctx.lineWidth = active ? 2.5 : 1.5;
 roundRect(ctx, x, y, w, h, 10);
 ctx.stroke();
 ctx.textAlign = "center";
 T(ctx, label, x + w / 2, y + h / 2 + 7, 800, opts.size || 17, active ? "#1c2430" : "#eaf3ff");
 ctx.textAlign = "left";
}

function drawBackdrop(ctx, ui, track, weather) {
 drawSky(ctx, weather, track.theme, { time: ui.time || 0 });
 const horizon = VIEW_H * 0.52;
 ctx.fillStyle = "rgba(10,20,38,0.55)";
 ctx.beginPath();
 ctx.moveTo(0, VIEW_H);
 ctx.lineTo(VIEW_W * 0.38, horizon);
 ctx.lineTo(VIEW_W * 0.62, horizon);
 ctx.lineTo(VIEW_W, VIEW_H);
 ctx.closePath();
 ctx.fill();
}

function medalLabel(profile, trackId) {
 const best = profile.bestLap && profile.bestLap[trackId];
 if (best == null) return "NO TIME";
 const track = TRACKS.find((t) => t.id === trackId);
 return medalForLap(track, best) || "NO MEDAL";
}

export function drawTitle(ctx, ui) {
 const track = TRACKS[ui.trackIdx];
 const weather = WEATHERS.find((w) => w.id === ui.weatherId) || WEATHERS[0];
 const car = CARS[ui.carIdx];
 drawBackdrop(ctx, ui, track, weather);
 ctx.textAlign = "center";
 F(ctx, 800, 92);
 ctx.strokeStyle = "rgba(8,16,32,0.9)";
 ctx.lineWidth = 10;
 ctx.strokeText("APEX GHOST GP", VIEW_W / 2, 118);
 ctx.fillStyle = "#ffd23f";
 ctx.fillText("APEX GHOST GP", VIEW_W / 2, 118);
 T(ctx, "APEX CHAIN · GOLDEN APEXES · CHAIN BURN · BRAKE-LINE PAINT · TOW CHAIN", VIEW_W / 2, 152, 700, 19, "#dbe9fa");
 drawCarSprite(ctx, VIEW_W / 2, 262, 300, car, {});
 T(ctx, car.name.toUpperCase() + " · " + car.cls.toUpperCase(), VIEW_W / 2, 290, 700, 17, "#dbe9fa");
 T(ctx, "CREDITS " + ui.profile.credits.toLocaleString("en-US") + " · FEATS " + ui.profile.feats.length + "/" + FEATS.length, VIEW_W / 2, 318, 700, 16, "#8fa9c9");

 const modeW = 200, gap = 12, startX = VIEW_W / 2 - (MODES.length * modeW + (MODES.length - 1) * gap) / 2;
 MODES.forEach((mode, i) => {
  drawButton(ctx, ui, "mode:" + mode.id, startX + i * (modeW + gap), 338, modeW, 44, mode.name, { active: ui.modeId === mode.id, size: 16 });
 });
 const mode = MODES.find((m) => m.id === ui.modeId) || MODES[0];
 T(ctx, mode.desc, VIEW_W / 2, 410, 600, 16, "#bcd6f5");

 drawPanel(ctx, 90, 428, 1100, 150);
 drawButton(ctx, ui, "track-prev", 110, 448, 46, 46, "◀");
 drawButton(ctx, ui, "track-next", 1124, 448, 46, 46, "▶");
 T(ctx, track.name.toUpperCase(), VIEW_W / 2, 476, 800, 28, "#ffffff");
 T(ctx, "GOLD " + formatTime(track.gold) + " · SILVER " + formatTime(track.silver) + " · BRONZE " + formatTime(track.bronze) + " · MEDAL " + medalLabel(ui.profile, track.id), VIEW_W / 2, 504, 600, 16, "#bcd6f5");
 if (ui.bests[ui.modeId]) T(ctx, ui.bests[ui.modeId], VIEW_W / 2, 532, 600, 15, "#ffd23f");
 drawButton(ctx, ui, "car-prev", 110, 496, 46, 46, "◀");
 drawButton(ctx, ui, "car-next", 1124, 496, 46, 46, "▶");
 T(ctx, "CAR: " + car.name.toUpperCase() + " (" + car.cls.toUpperCase() + ")", VIEW_W / 2, 560, 700, 16, "#dbe9fa");

 drawButton(ctx, ui, "cup-toggle", 90, 592, 200, 40, ui.cupMode ? "CUP: ON" : "CUP: OFF", { active: ui.cupMode, size: 15 });
 WEATHERS.forEach((w, i) => {
  drawButton(ctx, ui, "weather:" + w.id, 310 + i * 96, 592, 88, 40, w.name.toUpperCase(), { active: ui.weatherId === w.id, size: 13 });
 });
 if (ui.cupMode) {
  const cup = CUPS[ui.cupIdx];
  T(ctx, cup.name.toUpperCase() + " · " + cup.races.length + " RACES · " + cup.blurb, VIEW_W / 2, 648, 700, 16, "#ffd23f");
 }

 drawButton(ctx, ui, "start", VIEW_W / 2 - 110, 656, 220, 40, "START RACE", { active: true, size: 20 });
 drawButton(ctx, ui, "garage", 90, 656, 150, 40, "GARAGE", { size: 16 });
 drawButton(ctx, ui, "help", VIEW_W - 240, 656, 150, 40, "HELP", { size: 16 });
 T(ctx, "ARROWS drive · SPACE nitro · SHIFT handbrake · C chain burn · H help · M mute", VIEW_W / 2, 712, 600, 14, "#8fa9c9");
 ctx.textAlign = "left";
}

const STAT_ROWS = [
 ["SPEED", "top", 1.3], ["ACCEL", "accel", 1.5], ["GRIP", "grip", 1.3], ["NITRO", "nitro", 1.5], ["BRAKE", "brake", 1.5],
];

export function drawGarage(ctx, ui) {
 const track = TRACKS[ui.trackIdx];
 const weather = WEATHERS.find((w) => w.id === ui.weatherId) || WEATHERS[0];
 drawBackdrop(ctx, ui, track, weather);
 drawPanel(ctx, 60, 40, 1160, 640);
 ctx.textAlign = "center";
 T(ctx, "GARAGE", VIEW_W / 2, 92, 800, 44, "#ffd23f");
 T(ctx, "CREDITS " + ui.profile.credits.toLocaleString("en-US") + " · FEATS " + ui.profile.feats.length + "/" + FEATS.length + " · MEDALS " + countMedals(ui.profile), VIEW_W / 2, 122, 700, 18, "#dbe9fa");
 ctx.textAlign = "left";

 const carX = 100, carY = 150, carW = 520;
 CARS.forEach((car, i) => {
  const owned = ui.profile.ownedCars.includes(car.id);
  const y = carY + i * 40;
  drawButton(ctx, ui, "garage-car:" + car.id, carX, y, carW, 34, car.name + " · " + car.cls + (owned ? "" : " · " + car.price + " CR"), { active: ui.profile.carId === car.id, size: 15 });
 });
 const car = CARS.find((c) => c.id === ui.profile.carId) || CARS[0];
 drawCarSprite(ctx, carX + carW / 2, 668, 240, car, {});

 const partX = 680, partY = 150;
 T(ctx, "PARTS — " + car.name.toUpperCase(), partX, partY + 6, 800, 20, "#ffffff");
 UPGRADE_TRACKS.forEach((part, i) => {
  const lvl = ui.profile.upgrades[part.id] || 0;
  const maxed = lvl >= part.levels.length;
  const cost = maxed ? 0 : part.levels[lvl].cost;
  const y = partY + 20 + i * 44;
  T(ctx, part.name + " Lv" + lvl, partX, y + 22, 700, 16, "#dbe9fa");
  for (let s = 0; s < part.levels.length; s++) RR(ctx, partX + 200 + s * 26, y + 10, 22, 12, 4, s < lvl ? "#7dff8a" : "rgba(255,255,255,0.16)");
  drawButton(ctx, ui, "buy:" + part.id, partX + 330, y, 150, 34, maxed ? "MAX" : "BUY " + cost, { size: 14, active: false });
 });

 const statY = partY + 20 + UPGRADE_TRACKS.length * 44 + 10;
 const stats = applyUpgrades(car, ui.profile.upgrades);
 STAT_ROWS.forEach(([label, key, scale], i) => {
  const y = statY + i * 22;
  T(ctx, label, partX, y, 700, 14, "#8fa9c9");
  RR(ctx, partX + 90, y - 11, 300, 10, 5, "rgba(255,255,255,0.14)");
  RR(ctx, partX + 90, y - 11, 300 * clamp(stats[key] / scale, 0, 1), 10, 5, "#38b6ff");
  T(ctx, "x" + stats[key].toFixed(2), partX + 400, y, 700, 14, "#dbe9fa");
 });

 const trackY = statY + STAT_ROWS.length * 22 + 12;
 T(ctx, "TRACK MEDALS", partX, trackY, 800, 17, "#ffffff");
 TRACKS.forEach((t, i) => {
  const medal = medalLabel(ui.profile, t.id);
  const color = medal === "GOLD" ? "#ffd23f" : medal === "SILVER" ? "#dbe9fa" : medal === "BRONZE" ? "#ff9f43" : "#5b7a9e";
  T(ctx, t.name, partX + (i % 2) * 260, trackY + 22 + Math.floor(i / 2) * 18, 600, 13, "#bcd6f5");
  T(ctx, medal, partX + (i % 2) * 260 + 190, trackY + 22 + Math.floor(i / 2) * 18, 700, 13, color);
 });

 if (ui.garageMessage) {
  ctx.textAlign = "center";
  T(ctx, ui.garageMessage, VIEW_W / 2, 146, 700, 16, "#ffb340");
  ctx.textAlign = "left";
 }
 drawButton(ctx, ui, "back", 90, 668, 150, 44, "BACK", { size: 16 });
}

function countMedals(profile) {
 let count = 0;
 for (const track of TRACKS) {
  const medal = medalLabel(profile, track.id);
  if (medal === "GOLD" || medal === "SILVER" || medal === "BRONZE") count++;
 }
 return count + "/" + TRACKS.length;
}

export function drawResults(ctx, ui) {
 const race = ui.race;
 const result = ui.result;
 drawBackdrop(ctx, ui, race.track, race.weather);
 drawPanel(ctx, 190, 30, 900, 660);
 ctx.textAlign = "center";
 const headline = result.finished ? "P" + result.position + (result.photoFinish ? " · PHOTO FINISH" : "") : "DNF";
 T(ctx, headline, VIEW_W / 2, 104, 800, 62, result.position === 1 ? "#ffd23f" : "#ffffff");
 T(ctx, race.track.name.toUpperCase() + " · " + race.weather.name.toUpperCase() + " · " + race.mode.toUpperCase(), VIEW_W / 2, 138, 700, 18, "#bcd6f5");
 if (ui.cupInfo) T(ctx, ui.cupInfo, VIEW_W / 2, 164, 700, 16, "#ffd23f");
 if (ui.newFeats && ui.newFeats.length) T(ctx, "FEATS UNLOCKED: " + ui.newFeats.map((f) => f.name).join(" · "), VIEW_W / 2, 184, 700, 15, "#7dff8a");

 const rows = [
  ["Total time", formatTime(result.time)],
  ["Best lap", formatTime(result.bestLap)],
  ["Margin", result.marginSeconds == null ? "—" : result.marginSeconds.toFixed(2) + "s"],
  ["Launch", result.launchQuality + (result.launchReaction != null ? " (" + result.launchReaction.toFixed(2) + "s)" : "")],
  ["Top speed", Math.round(result.stats.topSpeedKmh) + " km/h"],
  ["Overtakes", String(result.stats.overtakes)],
  ["Nitro uses", String(result.stats.nitroUses)],
  ["Slipstream", result.stats.slipstreamSeconds.toFixed(1) + "s"],
  ["Apex chain peak", "x" + result.stats.chainPeak],
  ["Chain burns", String(result.stats.chainBurns)],
  ["Golden apexes", String(result.stats.goldenHits)],
  ["Brake-line hits", String(result.stats.brakeLineHits)],
  ["Tow passes · pack peak", result.stats.towPasses + " · " + result.stats.packPeak],
  ["Beam brake hits", String(result.stats.beamBrakeHits)],
  ["Brake boosts", String(result.stats.brakeBoosts)],
  ["Drift score", result.stats.driftScore.toLocaleString("en-US")],
  ["Heat score", result.stats.heatScore.toLocaleString("en-US")],
  ["Credits earned", "+" + ui.creditsEarned],
 ];
 ctx.textAlign = "left";
 rows.forEach(([label, value], i) => {
  const y = 210 + i * 18;
  T(ctx, label, 280, y, 600, 16, "#8fa9c9");
  ctx.textAlign = "right";
  T(ctx, value, 1000, y, 700, 16, "#ffffff");
  ctx.textAlign = "left";
 });

 const standingsY = 210 + rows.length * 18 + 12;
 T(ctx, "STANDINGS", 280, standingsY, 800, 17, "#ffd23f");
 result.standings.slice(0, 6).forEach((row, i) => {
  const y = standingsY + 20 + i * 17;
  const color = row.isPlayer ? "#ffd23f" : "#dbe9fa";
  T(ctx, "P" + (i + 1) + " " + (row.isPlayer ? "YOU" : row.name), 280, y, 600, 15, color);
  ctx.textAlign = "right";
  T(ctx, row.time == null ? "DNF" : formatTime(row.time), 1000, y, 600, 15, color);
  ctx.textAlign = "left";
 });

 drawButton(ctx, ui, "again", VIEW_W / 2 - 320, 652, 200, 40, "RACE AGAIN", { size: 16 });
 drawButton(ctx, ui, "menu", VIEW_W / 2 - 100, 652, 200, 40, "MENU", { size: 16 });
 if (ui.cupNext) drawButton(ctx, ui, "cup-next", VIEW_W / 2 + 120, 652, 200, 40, "NEXT CUP RACE", { active: true, size: 15 });
}

export function drawPause(ctx, ui) {
 ctx.fillStyle = "rgba(4,8,18,0.6)";
 ctx.fillRect(0, 0, VIEW_W, VIEW_H);
 drawPanel(ctx, VIEW_W / 2 - 220, 200, 440, 300);
 ctx.textAlign = "center";
 T(ctx, "PAUSED", VIEW_W / 2, 268, 800, 44, "#ffd23f");
 ctx.textAlign = "left";
 drawButton(ctx, ui, "resume", VIEW_W / 2 - 140, 300, 280, 48, "RESUME", { size: 18 });
 drawButton(ctx, ui, "restart", VIEW_W / 2 - 140, 362, 280, 48, "RESTART", { size: 18 });
 drawButton(ctx, ui, "quit", VIEW_W / 2 - 140, 424, 280, 48, "QUIT TO MENU", { size: 18 });
}

export function drawHelp(ctx, ui) {
 drawBackdrop(ctx, ui, TRACKS[ui.trackIdx], WEATHERS.find((w) => w.id === ui.weatherId) || WEATHERS[0]);
 drawPanel(ctx, 140, 40, 1000, 640);
 ctx.textAlign = "center";
 T(ctx, "HOW TO PLAY", VIEW_W / 2, 96, 800, 40, "#ffd23f");
 ctx.textAlign = "left";
 const lines = [
  ["Drive", "Arrow keys / WASD. Brake (Down) before corners — watch the boards."],
  ["Launch", "Throttle the instant the lights go out. Early throttle = jump start."],
  ["Nitro", "Space burns meter. Earn meter from apexes, drifts, slipstream, tow passes."],
  ["Apex Chain", "Clip each apex cleanly to grow the chain. Crashes and wide lines break it."],
  ["Golden Apex", "One golden apex per lap. Hit it to bank a bigger chain bonus."],
  ["Chain Burn", "Press C with chain x3+ to burn the whole chain into a speed surge."],
  ["Brake-Line Paint", "The painted line sweeps outside to inside. Brake on it to charge boost."],
  ["Brake Boost", "Full brake heat auto-fires a boost. On-line braking charges 35% faster."],
  ["Tow Chain", "Hold a slipstream, then pass to steal nitro and block their tow for 3.5s."],
  ["Headlight Beams", "Dusk, night and fog switch the beams on: brake charge +35%, wider apexes."],
  ["Sand Sectors", "Desert sand traps wide lines but pays +40% drift. Nomad and Cinder shrug it off."],
  ["Ghost", "Your best lap rides along as a ghost. Beat it to set a new one."],
  ["Tyres", "Keep tyre temp in the window for max grip. Drifting and burning heat them up."],
 ];
 lines.forEach(([title, body], i) => {
  const y = 142 + i * 38;
  T(ctx, title, 190, y, 800, 19, "#ffd23f");
  T(ctx, body, 420, y, 500, 16, "#dbe9fa");
 });
 drawButton(ctx, ui, "back", 90, 668, 150, 44, "BACK", { size: 16 });
}
