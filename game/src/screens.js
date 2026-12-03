import { VIEW_W, VIEW_H, drawPanel, roundRect, drawCarSprite, drawSky, F, T, R, RR } from "./render.js";
import { TRACKS, LAYOUT_COUNT, layoutIdOf, layoutNameOf } from "./tracks.js";
import { CARS } from "./cars.js";
import { WEATHERS } from "./weather.js";
import { FEATS, CUPS, UPGRADE_TRACKS, applyUpgrades, medalForLap } from "./progression.js";
import { formatTime, clamp } from "./random.js";

export const MODES = [
 { id: "gp", name: "GRAND PRIX", desc: "16 cars · 3 laps · contact racing" },
 { id: "tt", name: "TIME TRIAL", desc: "Solo · 3 laps · chase your ghost" },
 { id: "drift", name: "DRIFT ATTACK", desc: "Solo · score by sliding" },
 { id: "knockout", name: "KNOCKOUT", desc: "Last place out every 12s" },
 { id: "heat", name: "HEAT RUN", desc: "Solo · hold the tyre window" },
];

export function drawButton(c, ui, id, x, y, w, h, label, opts = {}) {
 ui.buttons.push({ id, x, y, w, h });
 const hover = ui.mouseX >= x && ui.mouseX <= x + w && ui.mouseY >= y && ui.mouseY <= y + h, active = opts.active;
 RR(c, x, y, w, h, 10, active ? "#ffd23f" : hover ? "#1d3a5f" : "rgba(10,22,42,0.88)");
 c.strokeStyle = active ? "#fff3b0" : "rgba(140,190,255,0.5)"; c.lineWidth = active ? 2.5 : 1.5;
 roundRect(c, x, y, w, h, 10); c.stroke();
 c.textAlign = "center";
 T(c, label, x + w / 2, y + h / 2 + 7, 800, opts.size || 17, active ? "#1c2430" : "#eaf3ff");
 c.textAlign = "left";
}

function drawBackdrop(c, ui, track, weather) {
 drawSky(c, weather, track.theme, { time: ui.time || 0 });
 const horizon = VIEW_H * 0.52;
 c.fillStyle = "rgba(10,20,38,0.55)"; c.beginPath();
 c.moveTo(0, VIEW_H); c.lineTo(VIEW_W * 0.38, horizon); c.lineTo(VIEW_W * 0.62, horizon); c.lineTo(VIEW_W, VIEW_H);
 c.closePath(); c.fill();
}

function medalLabel(profile, trackId, reversed = false) {
 const best = profile.bestLap && profile.bestLap[layoutIdOf(TRACKS.find((t) => t.id === trackId), reversed)];
 return best == null ? "NO TIME" : medalForLap(TRACKS.find((t) => t.id === trackId), best) || "NO MEDAL";
}

export function drawTitle(c, ui) {
 const track = TRACKS[ui.trackIdx], car = CARS[ui.carIdx];
 drawBackdrop(c, ui, track, WEATHERS.find((w) => w.id === ui.weatherId) || WEATHERS[0]);
 c.textAlign = "center"; F(c, 800, 92);
 c.strokeStyle = "rgba(8,16,32,0.9)"; c.lineWidth = 10;
 c.strokeText("APEX GHOST GP", VIEW_W / 2, 118);
 c.fillStyle = "#ffd23f"; c.fillText("APEX GHOST GP", VIEW_W / 2, 118);
 T(c, "MOVING GOLD CORNER · 24 LAYOUTS · APEX CHAIN · EMBER BANK", VIEW_W / 2, 152, 700, 19, "#dbe9fa");
 drawCarSprite(c, VIEW_W / 2, 275, 220, car, {});
 T(c, car.name.toUpperCase() + " · " + car.cls.toUpperCase(), VIEW_W / 2, 300, 700, 17, "#dbe9fa");
 T(c, "CREDITS " + ui.profile.credits.toLocaleString("en-US") + " · FEATS " + ui.profile.feats.length + "/" + FEATS.length, VIEW_W / 2, 324, 700, 16, "#8fa9c9");
 const modeW = 200, gap = 12, startX = VIEW_W / 2 - (MODES.length * modeW + (MODES.length - 1) * gap) / 2;
 MODES.forEach((mode, i) => drawButton(c, ui, "mode:" + mode.id, startX + i * (modeW + gap), 338, modeW, 44, mode.name, { active: ui.modeId === mode.id, size: 16 }));
 c.textAlign = "center";
 T(c, (MODES.find((m) => m.id === ui.modeId) || MODES[0]).desc, VIEW_W / 2, 410, 600, 16, "#bcd6f5");
 drawPanel(c, 90, 428, 1100, 150);
 drawButton(c, ui, "track-prev", 110, 448, 46, 46, "◀"); drawButton(c, ui, "track-next", 1124, 448, 46, 46, "▶");
 drawButton(c, ui, "dir-toggle", 170, 444, 248, 38, ui.reversed ? "DIRECTION: REVERSE" : "DIRECTION: FORWARD", { active: !!ui.reversed, size: 14 });
 c.textAlign = "center";
 T(c, layoutNameOf(track, ui.reversed).toUpperCase(), VIEW_W / 2, 476, 800, 28, "#ffffff");
 T(c, LAYOUT_COUNT + " LAYOUTS · 12 CIRCUITS × FWD/REV · GOLD CORNER MOVES EACH LAP", VIEW_W / 2, 498, 700, 15, "#ffd23f");
 T(c, "GOLD " + formatTime(track.gold) + " · SILVER " + formatTime(track.silver) + " · BRONZE " + formatTime(track.bronze) + " · MEDAL " + medalLabel(ui.profile, track.id, ui.reversed), VIEW_W / 2, 520, 600, 16, "#bcd6f5");
 if (ui.bests[ui.modeId]) T(c, ui.bests[ui.modeId], VIEW_W / 2, 541, 600, 14, "#ffd23f");
 drawButton(c, ui, "car-prev", 110, 496, 46, 46, "◀"); drawButton(c, ui, "car-next", 1124, 496, 46, 46, "▶");
 c.textAlign = "center";
 T(c, "CAR: " + car.name.toUpperCase() + " (" + car.cls.toUpperCase() + ")", VIEW_W / 2, 560, 700, 16, "#dbe9fa");
 drawButton(c, ui, "cup-toggle", 90, 592, 200, 40, ui.cupMode ? "CUP: ON" : "CUP: OFF", { active: ui.cupMode, size: 15 });
 WEATHERS.forEach((w, i) => drawButton(c, ui, "weather:" + w.id, 310 + i * 96, 592, 88, 40, w.name.toUpperCase().split(" ")[0], { active: ui.weatherId === w.id, size: 13 }));
 c.textAlign = "center";
 if (ui.cupMode) { const cup = CUPS[ui.cupIdx]; T(c, cup.name.toUpperCase() + " · " + cup.races.length + " RACES · " + cup.blurb, VIEW_W / 2, 648, 700, 16, "#ffd23f"); }
 drawButton(c, ui, "start", VIEW_W / 2 - 110, 656, 220, 40, "START RACE", { active: true, size: 20 });
 drawButton(c, ui, "garage", 90, 656, 150, 40, "GARAGE", { size: 16 });
 drawButton(c, ui, "help", VIEW_W - 240, 656, 150, 40, "HELP", { size: 16 });
 c.textAlign = "center";
 T(c, "ARROWS drive · SPACE nitro · C chain burn · V ember burn · R direction · H help", VIEW_W / 2, 712, 600, 14, "#8fa9c9");
 c.textAlign = "left";
}

const STAT_ROWS = [
 ["SPEED", "top", 1.3], ["ACCEL", "accel", 1.5], ["GRIP", "grip", 1.3], ["NITRO", "nitro", 1.5], ["BRAKE", "brake", 1.5],
];

export function drawGarage(c, ui) {
 drawBackdrop(c, ui, TRACKS[ui.trackIdx], WEATHERS.find((w) => w.id === ui.weatherId) || WEATHERS[0]);
 drawPanel(c, 60, 40, 1160, 640);
 c.textAlign = "center";
 T(c, "GARAGE", VIEW_W / 2, 92, 800, 44, "#ffd23f");
 T(c, "CREDITS " + ui.profile.credits.toLocaleString("en-US") + " · FEATS " + ui.profile.feats.length + "/" + FEATS.length + " · MEDALS " + countMedals(ui.profile), VIEW_W / 2, 122, 700, 18, "#dbe9fa");
 c.textAlign = "left";
 const carX = 100, carY = 150, carW = 520;
 CARS.forEach((car, i) => { const owned = ui.profile.ownedCars.includes(car.id);
  drawButton(c, ui, "garage-car:" + car.id, carX, carY + i * 40, carW, 34, car.name + " · " + car.cls + (owned ? "" : " · " + car.price + " CR"), { active: ui.profile.carId === car.id, size: 15 }); });
 const car = CARS.find((cc) => cc.id === ui.profile.carId) || CARS[0];
 drawCarSprite(c, carX + carW / 2, 668, 240, car, {});
 const partX = 680, partY = 150;
 T(c, "PARTS — " + car.name.toUpperCase(), partX, partY + 6, 800, 20, "#ffffff");
 UPGRADE_TRACKS.forEach((part, i) => {
  const lvl = ui.profile.upgrades[part.id] || 0, maxed = lvl >= part.levels.length, y = partY + 20 + i * 44;
  T(c, part.name + " Lv" + lvl, partX, y + 22, 700, 16, "#dbe9fa");
  for (let s = 0; s < part.levels.length; s++) RR(c, partX + 200 + s * 26, y + 10, 22, 12, 4, s < lvl ? "#7dff8a" : "rgba(255,255,255,0.16)");
  drawButton(c, ui, "buy:" + part.id, partX + 330, y, 150, 34, maxed ? "MAX" : "BUY " + part.levels[lvl].cost, { size: 14, active: false });
 });
 const statY = partY + 20 + UPGRADE_TRACKS.length * 44 + 10, stats = applyUpgrades(car, ui.profile.upgrades);
 STAT_ROWS.forEach(([label, key, scale], i) => {
  const y = statY + i * 22;
  T(c, label, partX, y, 700, 14, "#8fa9c9");
  RR(c, partX + 90, y - 11, 300, 10, 5, "rgba(255,255,255,0.14)");
  RR(c, partX + 90, y - 11, 300 * clamp(stats[key] / scale, 0, 1), 10, 5, "#38b6ff");
  T(c, "x" + stats[key].toFixed(2), partX + 400, y, 700, 14, "#dbe9fa");
 });
 const trackY = statY + STAT_ROWS.length * 22 + 12;
 T(c, "LAYOUT MEDALS · 24 LAYOUTS", partX, trackY, 800, 17, "#ffffff");
 TRACKS.forEach((t, i) => {
  const mf = medalLabel(ui.profile, t.id, false), mr = medalLabel(ui.profile, t.id, true);
  const tx = partX + (i % 2) * 260, ty = trackY + 22 + Math.floor(i / 2) * 18;
  T(c, t.name, tx, ty, 600, 12, "#bcd6f5"); T(c, "F:" + mf + " R:" + mr, tx + 150, ty, 700, 11, mf === "GOLD" || mr === "GOLD" ? "#ffd23f" : "#8fa9c9");
 });
 if (ui.garageMessage) { c.textAlign = "center"; T(c, ui.garageMessage, VIEW_W / 2, 146, 700, 16, "#ffb340"); c.textAlign = "left"; }
 drawButton(c, ui, "back", 90, 668, 150, 44, "BACK", { size: 16 });
}

function countMedals(profile) {
 let count = 0;
 for (const track of TRACKS) for (const rev of [false, true]) { const medal = medalLabel(profile, track.id, rev); if (medal === "GOLD" || medal === "SILVER" || medal === "BRONZE") count++; }
 return count + "/" + LAYOUT_COUNT;
}

export function drawResults(c, ui) {
 const race = ui.race, result = ui.result, S = result.stats;
 drawBackdrop(c, ui, race.track, race.weather);
 drawPanel(c, 190, 30, 900, 660);
 c.textAlign = "center";
 T(c, result.finished ? "P" + result.position + (result.photoFinish ? " · PHOTO FINISH" : "") : "DNF", VIEW_W / 2, 104, 800, 62, result.position === 1 ? "#ffd23f" : "#ffffff");
 T(c, (race.layoutName || race.track.name).toUpperCase() + " · " + race.weather.name.toUpperCase() + " · " + race.mode.toUpperCase(), VIEW_W / 2, 138, 700, 18, "#bcd6f5");
 if (ui.cupInfo) T(c, ui.cupInfo, VIEW_W / 2, 164, 700, 16, "#ffd23f");
 if (ui.newFeats && ui.newFeats.length) T(c, "FEATS UNLOCKED: " + ui.newFeats.map((f) => f.name).join(" · "), VIEW_W / 2, 184, 700, 15, "#7dff8a");
 const rows = [
  ["Total time", formatTime(result.time)], ["Best lap", formatTime(result.bestLap)],
  ["Margin", result.marginSeconds == null ? "—" : result.marginSeconds.toFixed(2) + "s"],
  ["Launch", result.launchQuality + (result.launchReaction != null ? " (" + result.launchReaction.toFixed(2) + "s)" : "")],
  ["Top speed", Math.round(S.topSpeedKmh) + " km/h"], ["Overtakes", String(S.overtakes)], ["Nitro uses", String(S.nitroUses)],
  ["Slipstream", S.slipstreamSeconds.toFixed(1) + "s"], ["Apex chain peak", "x" + S.chainPeak], ["Chain burns", String(S.chainBurns)],
  ["Gold corner hits · 2x ember", S.goldenHits + " · " + (S.goldDouble || 0)], ["Gold corner moves", String(S.goldMoves || 0)],
  ["Layout", (result.layoutName || race.track.name) + " · 24 layouts"], ["Brake-line hits", String(S.brakeLineHits)],
  ["Tow passes · pack peak", S.towPasses + " · " + S.packPeak],
  ["Ember bank peak · burns", Math.round(S.emberPeak || 0) + " · " + (S.emberBurns || 0)],
  ["Rival styles block/late/tow", (S.blockMoves || 0) + " · " + (S.lateBrakes || 0) + " · " + (S.hunterTows || 0)],
  ["Beam brake hits", String(S.beamBrakeHits)], ["Brake boosts", String(S.brakeBoosts)],
  ["Drift score", S.driftScore.toLocaleString("en-US")], ["Heat score", S.heatScore.toLocaleString("en-US")],
  ["Credits earned", "+" + ui.creditsEarned],
 ];
 c.textAlign = "left";
 rows.forEach(([label, value], i) => {
  const y = 202 + i * 15;
  T(c, label, 280, y, 600, 14, "#8fa9c9");
  c.textAlign = "right"; T(c, value, 1000, y, 700, 14, "#ffffff"); c.textAlign = "left";
 });
 const standingsY = 202 + rows.length * 15 + 10;
 T(c, "STANDINGS", 280, standingsY, 800, 17, "#ffd23f");
 result.standings.slice(0, 6).forEach((row, i) => {
  const y = standingsY + 18 + i * 16, color = row.isPlayer ? "#ffd23f" : "#dbe9fa";
  T(c, "P" + (i + 1) + " " + (row.isPlayer ? "YOU" : row.name), 280, y, 600, 15, color);
  c.textAlign = "right"; T(c, row.time == null ? "DNF" : formatTime(row.time), 1000, y, 600, 15, color); c.textAlign = "left";
 });
 drawButton(c, ui, "again", VIEW_W / 2 - 320, 652, 200, 40, "RACE AGAIN", { size: 16 });
 drawButton(c, ui, "menu", VIEW_W / 2 - 100, 652, 200, 40, "MENU", { size: 16 });
 if (ui.cupNext) drawButton(c, ui, "cup-next", VIEW_W / 2 + 120, 652, 200, 40, "NEXT CUP RACE", { active: true, size: 15 });
}

export function drawPause(c, ui) {
 R(c, 0, 0, VIEW_W, VIEW_H, "rgba(4,8,18,0.6)");
 drawPanel(c, VIEW_W / 2 - 220, 200, 440, 300);
 c.textAlign = "center"; T(c, "PAUSED", VIEW_W / 2, 268, 800, 44, "#ffd23f"); c.textAlign = "left";
 drawButton(c, ui, "resume", VIEW_W / 2 - 140, 300, 280, 48, "RESUME", { size: 18 });
 drawButton(c, ui, "restart", VIEW_W / 2 - 140, 362, 280, 48, "RESTART", { size: 18 });
 drawButton(c, ui, "quit", VIEW_W / 2 - 140, 424, 280, 48, "QUIT TO MENU", { size: 18 });
}

export function drawHelp(c, ui) {
 drawBackdrop(c, ui, TRACKS[ui.trackIdx], WEATHERS.find((w) => w.id === ui.weatherId) || WEATHERS[0]);
 drawPanel(c, 140, 40, 1000, 640);
 c.textAlign = "center"; T(c, "HOW TO PLAY", VIEW_W / 2, 96, 800, 40, "#ffd23f"); c.textAlign = "left";
 const lines = [
  ["Drive", "Arrows / WASD. Brake before corners — watch boards."],
  ["Launch", "Throttle as lights go out. Early = jump start."],
  ["Nitro", "Space burns meter from apexes, drifts, tow passes."],
  ["Apex Chain", "Clip apexes cleanly to grow the chain; wide lines break it."],
  ["Gold Corner", "Gold corner MOVES each lap — banner + pillar mark it."],
  ["Gold 2x Ember", "Hit gold in-chain for double embers (16)."],
  ["Reverse Layouts", "Every circuit FWD or REV: 24 layouts, own medals."],
  ["Chain Burn", "Press C at chain x3+ to burn the chain into a surge."],
  ["Brake Line", "Paint sweeps outside to apex. Brake on it for boost."],
  ["Brake Boost", "Full brake heat auto-fires. On-line braking charges faster."],
  ["Tow Chain", "Hold slipstream, then pass: steal nitro, block tow 3.5s."],
  ["Ember Bank", "Clean corners bank embers. V burns — watch heat bar."],
  ["Rival Styles", "BLK covers, LATE brakes deep, TOW hunts slipstreams."],
  ["Beams + Sand", "Dusk/night/fog: beams +35% charge. Sand: +40% drift."],
  ["Landmarks", "Ferris, spires, lifts, torii, ships mark each circuit."],
  ["Ghost + Tyres", "Beat your ghost lap; keep tyres in window for grip."],
 ];
 lines.forEach(([title, body], i) => {
  const y = 140 + i * 33;
  T(c, title, 190, y, 800, 18, "#ffd23f"); T(c, body, 420, y, 500, 15, "#dbe9fa");
 });
 drawButton(c, ui, "back", 90, 668, 150, 44, "BACK", { size: 16 });
}
