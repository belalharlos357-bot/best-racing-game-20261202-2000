// Menu/results screens: title, garage, results, pause, help. Screens
// draw and register buttons; main.js owns the state machine.

import { clamp, formatTime, formatDelta } from "./random.js";
import { TRACKS, buildSegments, buildMapPoints, countCorners, totalCorners } from "./tracks.js";
import { CARS } from "./cars.js";
import { WEATHERS, weatherById } from "./weather.js";
import { CUPS, FEATS, UPGRADE_TRACKS, applyUpgrades } from "./progression.js";
import { VIEW_W, VIEW_H, drawPanel, roundRect, drawCarSprite, drawSky } from "./render.js";

export const MODES = [
  { id: "gp", name: "GRAND PRIX", desc: "Sixteen cars, three laps, one winner. Your best lap chases you as a ghost from lap two." },
  { id: "tt", name: "TIME TRIAL", desc: "Beat the house ghost and chase gold, silver and bronze pars on every circuit." },
  { id: "drift", name: "DRIFT ATTACK", desc: "Two laps of sideways scoring. Chain drifts to multiply, bank before the chain dies." },
  { id: "knockout", name: "KNOCKOUT", desc: "Last place is eliminated every twelve seconds. Be the last car standing." },
  { id: "heat", name: "HEAT RUN", desc: "Hold the tyre window, bank brake heat into boost, clip apexes. Heat is the score." },
];

const mapCache = new Map();
function mapPointsFor(track) {
  if (!mapCache.has(track.id)) mapCache.set(track.id, buildMapPoints(buildSegments(track)));
  return mapCache.get(track.id);
}

function wrapText(ctx, text, x, y, maxWidth, lineHeight) {
  const words = text.split(" ");
  let line = "";
  let cy = y;
  for (const word of words) {
    const test = line ? line + " " + word : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      ctx.fillText(line, x, cy);
      line = word;
      cy += lineHeight;
    } else line = test;
  }
  if (line) ctx.fillText(line, x, cy);
  return cy;
}

function addButton(ui, id, x, y, w, h) {
  ui.buttons.push({ id, x, y, w, h });
}

export function drawButton(ctx, ui, id, x, y, w, h, label, options = {}) {
  addButton(ui, id, x, y, w, h);
  const hover = ui.mouseX >= x && ui.mouseX <= x + w && ui.mouseY >= y && ui.mouseY <= y + h;
  ctx.fillStyle = options.primary ? (hover ? "#2f9df0" : "#1f8fe0") : hover ? "rgba(60,110,180,0.55)" : "rgba(20,40,75,0.6)";
  roundRect(ctx, x, y, w, h, 10);
  ctx.fill();
  ctx.strokeStyle = options.primary ? "#bfe6ff" : "rgba(140,190,255,0.5)";
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = "#ffffff";
  ctx.font = "800 " + (options.fontSize || 17) + "px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText(label, x + w / 2, y + h / 2 + (options.fontSize || 17) * 0.36);
  ctx.textAlign = "left";
}

function drawStatBar(ctx, label, value, x, y, w, bonus) {
  ctx.fillStyle = "#bcd6f5";
  ctx.font = "700 14px system-ui, sans-serif";
  ctx.fillText(label, x, y + 5);
  const bx = x + 64;
  const bw = w - 64 - 44;
  ctx.fillStyle = "rgba(255,255,255,0.14)";
  roundRect(ctx, bx, y - 6, bw, 11, 5);
  ctx.fill();
  ctx.fillStyle = "#38b6ff";
  roundRect(ctx, bx, y - 6, bw * clamp(value, 0, 1), 11, 5);
  ctx.fill();
  if (bonus) {
    ctx.fillStyle = "#ffd23f";
    ctx.font = "700 13px system-ui, sans-serif";
    ctx.fillText(bonus, bx + bw + 8, y + 5);
  }
}

function drawBackdrop(ctx, ui, weather, theme) {
  drawSky(ctx, weather, theme, { time: ui.time || 0 });
  ctx.fillStyle = "rgba(6,12,26,0.45)";
  ctx.fillRect(0, VIEW_H * 0.55, VIEW_W, VIEW_H * 0.45);
}

export function drawTitle(ctx, ui) {
  const profile = ui.profile;
  const track = TRACKS[ui.trackIdx];
  const weather = weatherById(ui.weatherId);
  drawBackdrop(ctx, ui, weather, track.theme);
  ctx.textAlign = "left";
  ctx.fillStyle = "#ffffff";
  ctx.font = "800 54px system-ui, sans-serif";
  ctx.fillText("APEX GHOST GP", 40, 72);
  ctx.font = "600 19px system-ui, sans-serif";
  ctx.fillStyle = "#dbe9fa";
  ctx.fillText("Race your own ghost. Sixteen cars. Twelve circuits. Hot tyres, hotter brakes.", 42, 102);
  drawPanel(ctx, VIEW_W - 330, 24, 290, 64);
  ctx.fillStyle = "#ffd23f";
  ctx.font = "800 22px system-ui, sans-serif";
  ctx.fillText("CREDITS " + profile.credits.toLocaleString("en-US"), VIEW_W - 310, 54);
  ctx.fillStyle = "#ffffff";
  ctx.fillText("FEATS " + profile.feats.length + "/" + FEATS.length, VIEW_W - 310, 80);

  // Mode cards.
  MODES.forEach((mode, i) => {
    const y = 124 + i * 92;
    const selected = ui.modeId === mode.id;
    ctx.fillStyle = selected ? "rgba(20,90,160,0.75)" : "rgba(8,16,32,0.72)";
    roundRect(ctx, 40, y, 440, 84, 12);
    ctx.fill();
    ctx.strokeStyle = selected ? "#38e1ff" : "rgba(140,190,255,0.35)";
    ctx.lineWidth = selected ? 2.5 : 1.5;
    ctx.stroke();
    addButton(ui, "mode:" + mode.id, 40, y, 440, 84);
    ctx.fillStyle = "#ffffff";
    ctx.font = "800 24px system-ui, sans-serif";
    ctx.fillText((i + 1) + "  " + mode.name, 58, y + 30);
    ctx.font = "500 13.5px system-ui, sans-serif";
    ctx.fillStyle = "#cfe2f7";
    wrapText(ctx, mode.desc, 58, y + 50, 404, 16);
    ctx.fillStyle = "#38e1ff";
    ctx.font = "700 13px system-ui, sans-serif";
    ctx.fillText(ui.bests[mode.id] || "", 58, y + 78);
  });

  // Cup/feats strip.
  const cup = CUPS[ui.cupIdx];
  drawPanel(ctx, 40, 592, 440, 56);
  ctx.fillStyle = "#ffffff";
  ctx.font = "800 17px system-ui, sans-serif";
  ctx.fillText("CUP: " + cup.name.toUpperCase() + " · 5 RACES", 58, 616);
  ctx.font = "500 13px system-ui, sans-serif";
  ctx.fillStyle = "#cfe2f7";
  ctx.fillText(cup.blurb, 58, 636);
  drawButton(ctx, ui, "cup-toggle", 356, 602, 108, 38, ui.cupMode ? "CUP ON" : "CUP OFF");
  drawPanel(ctx, 40, 656, 440, 48);
  ctx.fillStyle = "#ffffff";
  ctx.font = "800 15px system-ui, sans-serif";
  ctx.fillText("FEATS " + profile.feats.length + "/" + FEATS.length, 58, 678);
  ctx.font = "500 12.5px system-ui, sans-serif";
  ctx.fillStyle = "#cfe2f7";
  const latest = profile.feats.slice(-3).map((id) => FEATS.find((f) => f.id === id)?.name).filter(Boolean).join(" · ");
  ctx.fillText(latest ? "Latest: " + latest : "No feats yet — go race.", 58, 696);
  drawButton(ctx, ui, "help", 356, 662, 108, 36, "HELP");

  // Car panel.
  const car = CARS[ui.carIdx];
  const stats = applyUpgrades(car, profile.upgrades);
  drawPanel(ctx, 500, 124, 740, 216);
  drawCarSprite(ctx, 660, 316, 300, car, {});
  drawButton(ctx, ui, "car-prev", 522, 268, 44, 44, "◀");
  drawButton(ctx, ui, "car-next", 574, 268, 44, 44, "▶");
  ctx.fillStyle = "#ffffff";
  ctx.font = "800 32px system-ui, sans-serif";
  ctx.fillText(car.name, 806, 162);
  ctx.font = "600 15px system-ui, sans-serif";
  ctx.fillStyle = "#38e1ff";
  ctx.fillText(car.cls.toUpperCase() + " CLASS · CAR " + (ui.carIdx + 1) + "/" + CARS.length, 806, 186);
  ctx.font = "500 14px system-ui, sans-serif";
  ctx.fillStyle = "#cfe2f7";
  wrapText(ctx, car.blurb, 806, 208, 400, 17);
  const owned = profile.ownedCars.includes(car.id);
  const bonus = (v) => v > 0 ? "+" + Math.round(v * 100) : "";
  drawStatBar(ctx, "TOP", (stats.top - 0.85) / 0.4, 806, 234, 330, bonus(stats.top - car.top));
  drawStatBar(ctx, "ACC", (stats.accel - 0.85) / 0.45, 806, 254, 330, bonus(stats.accel - car.accel));
  drawStatBar(ctx, "GRIP", (stats.grip - 0.85) / 0.4, 806, 274, 330, bonus(stats.grip - car.grip));
  drawStatBar(ctx, "DRIFT", (stats.drift - 0.8) / 0.55, 806, 294, 330, bonus(stats.drift - car.drift));
  drawStatBar(ctx, "NITRO", (stats.nitro - 0.85) / 0.45, 806, 314, 330, bonus(stats.nitro - car.nitro));
  ctx.fillStyle = owned ? "#7dff8a" : "#ffb340";
  ctx.font = "800 14px system-ui, sans-serif";
  ctx.fillText(owned ? "SELECTED" : "PRICE " + car.price.toLocaleString("en-US"), 522, 336);
  drawButton(ctx, ui, "garage", 1100, 268, 118, 44, "GARAGE");

  // Track panel.
  drawPanel(ctx, 500, 352, 740, 168);
  const points = mapPointsFor(track);
  ctx.strokeStyle = "#38e1ff";
  ctx.lineWidth = 3;
  ctx.beginPath();
  points.forEach((p, i) => {
    const px = 540 + p.x * 180;
    const py = 368 + p.y * 118;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  });
  ctx.stroke();
  ctx.fillStyle = "#ffffff";
  ctx.font = "800 30px system-ui, sans-serif";
  ctx.fillText(track.name, 758, 392);
  ctx.font = "600 14.5px system-ui, sans-serif";
  ctx.fillStyle = "#cfe2f7";
  const dots = "●".repeat(track.difficulty) + "○".repeat(5 - track.difficulty);
  ctx.fillText(track.place + " · " + track.laps + " laps · gold " + formatTime(track.gold) + " · difficulty " + dots, 758, 416);
  ctx.fillText(countCorners(track) + " corners · home weather " + weatherById(track.weather).name, 758, 438);
  ctx.font = "500 14px system-ui, sans-serif";
  wrapText(ctx, track.blurb, 758, 462, 440, 17);
  drawButton(ctx, ui, "track-prev", 758, 480, 42, 32, "◀");
  drawButton(ctx, ui, "track-next", 808, 480, 42, 32, "▶");
  ctx.font = "600 13px system-ui, sans-serif";
  ctx.fillStyle = "#8fa9c9";
  ctx.fillText("TRACK " + (ui.trackIdx + 1) + "/" + TRACKS.length, 862, 501);

  // Weather.
  WEATHERS.forEach((w, i) => {
    const x = 500 + i * 124;
    const selected = ui.weatherId === w.id;
    ctx.fillStyle = selected ? "rgba(20,90,160,0.8)" : "rgba(8,16,32,0.72)";
    roundRect(ctx, x, 532, 116, 52, 10);
    ctx.fill();
    ctx.strokeStyle = selected ? "#38e1ff" : "rgba(140,190,255,0.35)";
    ctx.lineWidth = selected ? 2.5 : 1.5;
    ctx.stroke();
    addButton(ui, "weather:" + w.id, x, 532, 116, 52);
    ctx.fillStyle = "#ffffff";
    ctx.font = "700 13px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(w.name, x + 58, 556);
    ctx.font = "500 11.5px system-ui, sans-serif";
    ctx.fillStyle = "#bcd6f5";
    ctx.fillText("grip " + Math.round(w.grip * 100) + "%", x + 58, 574);
    ctx.textAlign = "left";
  });

  drawButton(ctx, ui, "start", 500, 596, 740, 62, ui.cupMode ? "START CUP — " + cup.name.toUpperCase() : "START RACE", { primary: true, fontSize: 26 });
  ctx.fillStyle = "#8fa9c9";
  ctx.font = "600 12.5px system-ui, sans-serif";
  ctx.fillText("12 TRACKS · 12 CARS · 16-CAR GRID · 5 MODES · 4 CUPS × 5 · 24 PARTS · 36 FEATS · 36 MEDALS · " + totalCorners() + " CORNERS · 6 WEATHERS · TYRE WINDOW · BRAKE BOOST · GHOST RIVAL", 40, 715);
}

export function drawGarage(ctx, ui) {
  const profile = ui.profile;
  drawBackdrop(ctx, ui, weatherById("night"), "neon");
  ctx.fillStyle = "#ffffff";
  ctx.font = "800 42px system-ui, sans-serif";
  ctx.fillText("GARAGE", 40, 64);
  ctx.font = "600 17px system-ui, sans-serif";
  ctx.fillStyle = "#dbe9fa";
  ctx.fillText("Twelve cars, twenty-four parts. Cooling widens the tyre window and cools the brakes faster.", 42, 90);
  drawPanel(ctx, VIEW_W - 330, 24, 290, 52);
  ctx.fillStyle = "#ffd23f";
  ctx.font = "800 22px system-ui, sans-serif";
  ctx.fillText("CREDITS " + profile.credits.toLocaleString("en-US"), VIEW_W - 310, 58);
  drawButton(ctx, ui, "back", 40, 106, 120, 40, "◀ BACK");

  // Cars.
  CARS.forEach((car, i) => {
    const col = i % 4;
    const row = Math.floor(i / 4);
    const x = 40 + col * 196;
    const y = 162 + row * 122;
    const owned = profile.ownedCars.includes(car.id);
    const selected = profile.carId === car.id;
    ctx.fillStyle = selected ? "rgba(20,90,160,0.75)" : "rgba(8,16,32,0.72)";
    roundRect(ctx, x, y, 186, 112, 10);
    ctx.fill();
    ctx.strokeStyle = selected ? "#38e1ff" : "rgba(140,190,255,0.3)";
    ctx.lineWidth = selected ? 2.5 : 1.2;
    ctx.stroke();
    addButton(ui, "garage-car:" + car.id, x, y, 186, 112);
    drawCarSprite(ctx, x + 93, y + 62, 120, car, {});
    ctx.fillStyle = "#ffffff";
    ctx.font = "700 14px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(car.name, x + 93, y + 84);
    ctx.font = "600 11.5px system-ui, sans-serif";
    ctx.fillStyle = owned ? "#7dff8a" : "#ffb340";
    ctx.fillText(owned ? (selected ? "SELECTED" : "OWNED") : car.price.toLocaleString("en-US") + " CR", x + 93, y + 102);
    ctx.textAlign = "left";
  });

  // Parts.
  drawPanel(ctx, 850, 162, 390, 366);
  ctx.fillStyle = "#ffffff";
  ctx.font = "800 22px system-ui, sans-serif";
  ctx.fillText("PARTS · 24", 874, 196);
  UPGRADE_TRACKS.forEach((track, i) => {
    const y = 216 + i * 50;
    const level = profile.upgrades[track.id] || 0;
    ctx.fillStyle = "#dbe9fa";
    ctx.font = "700 15px system-ui, sans-serif";
    ctx.fillText(track.name + " · " + track.stat, 874, y);
    for (let p = 0; p < 4; p++) {
      ctx.fillStyle = p < level ? "#38b6ff" : "rgba(255,255,255,0.18)";
      roundRect(ctx, 874 + p * 26, y + 8, 20, 10, 4);
      ctx.fill();
    }
    if (level < 4) {
      drawButton(ctx, ui, "buy:" + track.id, 1096, y - 14, 120, 34, track.levels[level].cost.toLocaleString("en-US") + " CR");
    } else {
      ctx.fillStyle = "#7dff8a";
      ctx.font = "800 14px system-ui, sans-serif";
      ctx.fillText("MAX", 1128, y + 6);
    }
  });
  if (ui.garageMessage) {
    ctx.fillStyle = "#ffd23f";
    ctx.font = "700 15px system-ui, sans-serif";
    ctx.fillText(ui.garageMessage, 874, 512);
  }

  // Detail.
  const car = CARS.find((c) => c.id === profile.carId) || CARS[0];
  const stats = applyUpgrades(car, profile.upgrades);
  drawPanel(ctx, 40, 536, 800, 168);
  drawCarSprite(ctx, 220, 664, 280, car, {});
  ctx.fillStyle = "#ffffff";
  ctx.font = "800 28px system-ui, sans-serif";
  ctx.fillText(car.name + " · " + car.cls, 400, 580);
  ctx.font = "500 14px system-ui, sans-serif";
  ctx.fillStyle = "#cfe2f7";
  wrapText(ctx, car.blurb, 400, 604, 400, 17);
  drawStatBar(ctx, "TOP", (stats.top - 0.85) / 0.4, 400, 634, 320, "");
  drawStatBar(ctx, "GRIP", (stats.grip - 0.85) / 0.4, 400, 656, 320, "");
  drawStatBar(ctx, "NITRO", (stats.nitro - 0.85) / 0.45, 400, 678, 320, "");
}

function ordinal(n) {
  return n === 1 ? "1ST" : n === 2 ? "2ND" : n === 3 ? "3RD" : n + "TH";
}

export function drawResults(ctx, ui) {
  const result = ui.result;
  const race = ui.race;
  drawBackdrop(ctx, ui, weatherById(result.weather), race.track.theme);
  ctx.textAlign = "center";
  const won = result.position === 1;
  ctx.fillStyle = won ? "#ffd23f" : "#ffffff";
  ctx.font = "800 56px system-ui, sans-serif";
  const headline = result.mode === "tt"
    ? (result.medal ? result.medal + " MEDAL" : "TIME TRIAL")
    : won ? "VICTORY — P1" : "P" + result.position + " FINISH";
  ctx.fillText(headline, VIEW_W / 2, 76);
  ctx.font = "600 18px system-ui, sans-serif";
  ctx.fillStyle = "#dbe9fa";
  const sub = race.track.name + " · " + weatherById(result.weather).name + " · " + formatTime(result.time) +
    (result.bestLap ? " · best lap " + formatTime(result.bestLap) : "");
  ctx.fillText(sub, VIEW_W / 2, 104);
  if (result.photoFinish) {
    ctx.fillStyle = "#ff5470";
    ctx.font = "800 30px system-ui, sans-serif";
    ctx.fillText("PHOTO FINISH — " + formatDelta(result.marginSeconds).replace("+", "") + "s at the line!", VIEW_W / 2, 140);
  } else if (result.marginSeconds !== null && result.mode === "gp") {
    ctx.font = "600 16px system-ui, sans-serif";
    ctx.fillStyle = "#bcd6f5";
    ctx.fillText(won ? "Won by " + result.marginSeconds.toFixed(2) + "s" : "Gap to the car ahead: " + result.marginSeconds.toFixed(2) + "s", VIEW_W / 2, 140);
  }
  ctx.textAlign = "left";

  // Podium.
  const podium = result.standings.slice(0, 3);
  const podiumX = [VIEW_W / 2, VIEW_W / 2 - 190, VIEW_W / 2 + 190];
  const podiumH = [86, 58, 42];
  const order = [1, 0, 2];
  order.forEach((idx) => {
    const row = podium[idx];
    if (!row) return;
    const x = podiumX[idx];
    const baseY = 296;
    ctx.fillStyle = idx === 0 ? "#c9a227" : idx === 1 ? "#9aa7b8" : "#a8734a";
    ctx.fillRect(x - 80, baseY - podiumH[idx], 160, podiumH[idx]);
    ctx.fillStyle = "#101827";
    ctx.font = "800 30px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(String(idx + 1), x, baseY - podiumH[idx] + 36);
    const carObj = race.cars.find((c) => c.name === row.name);
    if (carObj) drawCarSprite(ctx, x, baseY - podiumH[idx] - 6, 150, carObj, {});
    ctx.fillStyle = row.isPlayer ? "#ffd23f" : "#ffffff";
    ctx.font = "700 16px system-ui, sans-serif";
    ctx.fillText(row.isPlayer ? "YOU" : row.name.toUpperCase(), x, baseY + 24);
    ctx.textAlign = "left";
  });

  // Standings.
  drawPanel(ctx, 60, 372, 420, 320);
  ctx.fillStyle = "#ffffff";
  ctx.font = "800 19px system-ui, sans-serif";
  ctx.fillText("STANDINGS", 84, 402);
  ctx.font = "600 14.5px system-ui, sans-serif";
  result.standings.forEach((row, i) => {
    const y = 428 + i * 16.5;
    if (y > 682) return;
    ctx.fillStyle = row.isPlayer ? "#ffd23f" : "#dbe9fa";
    ctx.fillText(String(i + 1), 84, y);
    ctx.fillText(row.isPlayer ? "YOU" : row.name, 118, y);
    ctx.textAlign = "right";
    ctx.fillText(row.eliminated ? "OUT" : i === 0 ? formatTime(row.time) : "+" + (row.time - result.standings[0].time).toFixed(1) + "s", 456, y);
    ctx.textAlign = "left";
  });

  // Race report.
  const s = result.stats;
  drawPanel(ctx, 510, 372, 350, 320);
  ctx.fillStyle = "#ffffff";
  ctx.font = "800 19px system-ui, sans-serif";
  ctx.fillText("RACE REPORT", 534, 402);
  const rows = [
    ["Launch", result.launchQuality ? result.launchQuality + (result.launchReaction !== null ? " (" + result.launchReaction.toFixed(2) + "s)" : "") : "—"],
    ["Tyre window", s.windowSeconds.toFixed(1) + "s"],
    ["Brake boosts", s.brakeBoosts + " (" + s.brakeBoostSeconds.toFixed(1) + "s)"],
    ["Apex hits", String(s.apexHits)],
    ["Top speed", s.topSpeedKmh + " km/h"],
    ["Overtakes", String(s.overtakes)],
    ["Slipstream", s.slipstreamSeconds.toFixed(1) + "s"],
    ["Nitro uses", String(s.nitroUses)],
    ["Drift score", s.driftScore.toLocaleString("en-US")],
    ["Heat score", s.heatScore.toLocaleString("en-US")],
    ["Near misses", String(s.nearMisses)],
    ["Clean corners", String(s.cleanCorners)],
    ["Contact", String(s.collisions)],
    ["Ghost", result.beatHouseGhost ? "House ghost beaten" : result.beatOwnGhost ? "Own ghost beaten" : "—"],
  ];
  ctx.font = "600 14.5px system-ui, sans-serif";
  rows.forEach(([label, value], i) => {
    const y = 430 + i * 18.5;
    ctx.fillStyle = "#8fa9c9";
    ctx.fillText(label, 534, y);
    ctx.fillStyle = "#ffffff";
    ctx.textAlign = "right";
    ctx.fillText(value, 836, y);
    ctx.textAlign = "left";
  });

  // Rewards.
  drawPanel(ctx, 890, 372, 330, 320);
  ctx.fillStyle = "#ffffff";
  ctx.font = "800 19px system-ui, sans-serif";
  ctx.fillText("REWARDS", 914, 402);
  ctx.fillStyle = "#ffd23f";
  ctx.font = "800 24px system-ui, sans-serif";
  ctx.fillText("+" + ui.creditsEarned.toLocaleString("en-US") + " CREDITS", 914, 434);
  ctx.font = "600 14.5px system-ui, sans-serif";
  ctx.fillStyle = "#dbe9fa";
  if (ui.cupInfo) {
    ctx.fillText(ui.cupInfo, 914, 462);
  }
  ctx.fillStyle = "#ffffff";
  ctx.font = "700 15px system-ui, sans-serif";
  ctx.fillText("FEATS EARNED", 914, 492);
  ctx.font = "600 14px system-ui, sans-serif";
  if (ui.newFeats.length === 0) {
    ctx.fillStyle = "#8fa9c9";
    ctx.fillText("None this race.", 914, 516);
  } else {
    ui.newFeats.slice(0, 7).forEach((id, i) => {
      const feat = FEATS.find((f) => f.id === id);
      ctx.fillStyle = "#7dff8a";
      ctx.fillText("★ " + (feat ? feat.name : id), 914, 516 + i * 20);
    });
  }
  ctx.fillStyle = "#bcd6f5";
  ctx.font = "600 13.5px system-ui, sans-serif";
  ctx.fillText("Balance: " + ui.profile.credits.toLocaleString("en-US") + " CR · Feats " + ui.profile.feats.length + "/" + FEATS.length, 914, 664);

  if (ui.cupNext) {
    drawButton(ctx, ui, "cup-next", VIEW_W / 2 - 260, 344, 240, 44, "NEXT CUP RACE", { primary: true });
    drawButton(ctx, ui, "menu", VIEW_W / 2 + 20, 344, 240, 44, "MENU");
  } else {
    drawButton(ctx, ui, "again", VIEW_W / 2 - 260, 344, 240, 44, "RACE AGAIN", { primary: true });
    drawButton(ctx, ui, "menu", VIEW_W / 2 + 20, 344, 240, 44, "MENU");
  }
}

export function drawPause(ctx, ui) {
  ctx.fillStyle = "rgba(6,12,26,0.7)";
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  drawPanel(ctx, VIEW_W / 2 - 210, 220, 420, 280);
  ctx.fillStyle = "#ffffff";
  ctx.font = "800 40px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("PAUSED", VIEW_W / 2, 290);
  ctx.textAlign = "left";
  drawButton(ctx, ui, "resume", VIEW_W / 2 - 140, 320, 280, 48, "RESUME", { primary: true });
  drawButton(ctx, ui, "restart", VIEW_W / 2 - 140, 380, 280, 48, "RESTART RACE");
  drawButton(ctx, ui, "quit", VIEW_W / 2 - 140, 440, 280, 48, "QUIT TO MENU");
}

export function drawHelp(ctx, ui) {
  drawBackdrop(ctx, ui, weatherById("day"), "coast");
  drawPanel(ctx, 140, 60, 1000, 600);
  ctx.fillStyle = "#ffffff";
  ctx.font = "800 38px system-ui, sans-serif";
  ctx.fillText("HOW TO RACE", 180, 118);
  const lines = [
    ["Drive", "Arrow keys or WASD. Space/Z fires nitro, Shift/X handbrakes into a drift."],
    ["Start lights", "Five reds, then out. Throttle within 0.22s for a PERFECT launch boost; throttle early and you jump-start."],
    ["Tyre window", "Cornering heats the tyres. Inside the white TYRE band you grip 5% harder; cold/cooked tyres slide. Cooling widens the band."],
    ["Brake boost", "Hard braking banks BRAKE heat. Throttle above 40 and it pays back as boost."],
    ["Apex", "Clip the tightest point of a corner on the racing line, at pace, for APEX! — nitro and a grip pulse."],
    ["Ghost rival", "From lap two your best lap replays beside you. In TT, beat the house ghost and medal pars."],
    ["Slipstream", "Sit behind a rival to charge nitro, then pull out and pass. Near misses pay nitro too."],
    ["Braking boards", "3-2-1 boards mark every tight corner. Brake at the boards, not at the wall."],
    ["Modes", "Grand Prix · Time Trial · Drift Attack · Knockout · Heat Run, plus four five-race cups."],
    ["Garage", "Win credits, buy cars and 24 parts. Progress saves in your browser."],
  ];
  let y = 156;
  for (const [title, body] of lines) {
    ctx.fillStyle = "#38e1ff";
    ctx.font = "800 17px system-ui, sans-serif";
    ctx.fillText(title, 180, y);
    ctx.fillStyle = "#e6f0fc";
    ctx.font = "500 15px system-ui, sans-serif";
    y = wrapText(ctx, body, 180, y + 22, 920, 19) + 16;
  }
  drawButton(ctx, ui, "back", 180, 600, 160, 44, "◀ BACK", { primary: true });
}
