// Menu screens: title with mode cards, the garage, race results with a
// podium, pause and help. Each draw registers its buttons on ui.buttons;
// the main loop hit-tests clicks and keys against them.

import { clamp, formatTime } from "./random.js";
import { TRACKS, buildMapPoints, buildSegments } from "./tracks.js";
import { CARS, carById } from "./cars.js";
import { WEATHERS } from "./weather.js";
import { CUPS, UPGRADE_TRACKS, FEATS, applyUpgrades, CREDITS_TABLE } from "./progression.js";
import { VIEW_W, VIEW_H, roundRect, drawPanel, drawSky, drawCarSprite, createView } from "./render.js";

export const MODES = [
  { id: "gp", name: "GRAND PRIX", desc: "Twelve cars, three laps, one winner. Your best lap chases you as a ghost from lap two." },
  { id: "tt", name: "TIME TRIAL", desc: "Beat the house ghost and chase gold, silver and bronze pars on every circuit." },
  { id: "drift", name: "DRIFT ATTACK", desc: "Two laps of sideways scoring. Chain drifts to multiply, bank before the chain dies." },
  { id: "knockout", name: "KNOCKOUT", desc: "Last place is eliminated every twelve seconds. Be the last car standing." },
];

const vistaView = createView(31);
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
    const trial = line ? line + " " + word : word;
    if (ctx.measureText(trial).width > maxWidth && line) {
      ctx.fillText(line, x, cy);
      line = word;
      cy += lineHeight;
    } else {
      line = trial;
    }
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
  ctx.fillStyle = options.primary ? (hover ? "#2fb9e8" : "#1f9fd0") : hover ? "rgba(70,110,160,0.85)" : "rgba(24,36,56,0.88)";
  roundRect(ctx, x, y, w, h, 9);
  ctx.fill();
  ctx.strokeStyle = options.primary ? "#bdf3ff" : "rgba(140,200,255,0.5)";
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = "#ffffff";
  ctx.font = "bold " + (options.fontSize || 17) + "px Arial, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(label, x + w / 2, y + h / 2 + 1);
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
}

function drawStatBar(ctx, label, value, x, y, w, pips) {
  ctx.font = "bold 12px Arial, sans-serif";
  ctx.fillStyle = "#bcd7f2";
  ctx.fillText(label, x, y + 11);
  ctx.fillStyle = "rgba(255,255,255,0.14)";
  roundRect(ctx, x + 52, y, w - 52, 11, 5);
  ctx.fill();
  const frac = clamp((value - 0.82) / 0.42, 0.04, 1);
  const grad = ctx.createLinearGradient(x + 52, 0, x + w, 0);
  grad.addColorStop(0, "#2f7dff");
  grad.addColorStop(1, "#57e6ff");
  ctx.fillStyle = grad;
  roundRect(ctx, x + 52, y, (w - 52) * frac, 11, 5);
  ctx.fill();
  if (pips) {
    ctx.fillStyle = "#ffd23f";
    ctx.font = "bold 11px Arial, sans-serif";
    ctx.fillText("+" + pips, x + w + 6, y + 11);
  }
}

function drawVista(ctx, weather, theme) {
  drawSky(ctx, weather, theme, vistaView);
  // A simple road vista under the menus.
  const horizon = VIEW_H * 0.52;
  ctx.fillStyle = "#2c4630";
  ctx.fillRect(0, horizon, VIEW_W, VIEW_H - horizon);
  ctx.fillStyle = "#3a3f4a";
  ctx.beginPath();
  ctx.moveTo(VIEW_W * 0.44, horizon);
  ctx.lineTo(VIEW_W * 0.56, horizon);
  ctx.lineTo(VIEW_W * 0.86, VIEW_H);
  ctx.lineTo(VIEW_W * 0.14, VIEW_H);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#e8ecf2";
  for (let i = 0; i < 5; i++) {
    const t = i / 5;
    const y = horizon + (VIEW_H - horizon) * t * t;
    const wdt = 3 + t * 16;
    ctx.fillRect(VIEW_W / 2 - wdt / 2, y, wdt, 4 + t * 22);
  }
  ctx.fillStyle = "rgba(6,10,18,0.45)";
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
}

export function drawTitle(ctx, ui) {
  ui.buttons = [];
  const profile = ui.profile;
  const track = TRACKS[ui.trackIdx];
  const car = CARS[ui.carIdx];
  drawVista(ctx, WEATHERS[1], track.theme);

  ctx.fillStyle = "#ffffff";
  ctx.font = "bold 54px Arial, sans-serif";
  ctx.fillText("APEX GHOST GP", 40, 66);
  ctx.font = "18px Arial, sans-serif";
  ctx.fillStyle = "#bcd7f2";
  ctx.fillText("Race your own ghost. Twelve cars. Eight circuits. Six skies.", 42, 94);
  drawPanel(ctx, VIEW_W - 330, 22, 290, 52);
  ctx.font = "bold 17px Arial, sans-serif";
  ctx.fillStyle = "#ffd23f";
  ctx.fillText("CREDITS " + profile.credits.toLocaleString("en-US"), VIEW_W - 312, 46);
  ctx.fillStyle = "#ffffff";
  ctx.fillText("FEATS " + profile.feats.length + "/30", VIEW_W - 312, 68);

  // Mode cards.
  MODES.forEach((mode, i) => {
    const y = 118 + i * 98;
    const selected = ui.modeId === mode.id;
    ctx.fillStyle = selected ? "rgba(16,52,80,0.92)" : "rgba(10,16,28,0.82)";
    roundRect(ctx, 40, y, 432, 88, 10);
    ctx.fill();
    ctx.strokeStyle = selected ? "#38e1ff" : "rgba(140,200,255,0.35)";
    ctx.lineWidth = selected ? 2.5 : 1.2;
    ctx.stroke();
    addButton(ui, "mode-" + mode.id, 40, y, 432, 88);
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 22px Arial, sans-serif";
    ctx.fillText((i + 1) + "  " + mode.name, 58, y + 27);
    ctx.font = "13px Arial, sans-serif";
    ctx.fillStyle = "#cfe4f7";
    wrapText(ctx, mode.desc, 58, y + 47, 398, 16);
    ctx.font = "bold 12.5px Arial, sans-serif";
    ctx.fillStyle = "#57e6ff";
    ctx.fillText(ui.bests[mode.id] || "", 58, y + 81);
  });
  // Cup toggle under the mode cards.
  const cup = CUPS[ui.cupIdx];
  drawPanel(ctx, 40, 516, 432, 62);
  ctx.font = "bold 15px Arial, sans-serif";
  ctx.fillStyle = "#ffffff";
  ctx.fillText(ui.cupMode ? "CUP: " + cup.name.toUpperCase() + " · 4 RACES" : "SINGLE RACE", 58, 540);
  ctx.font = "12.5px Arial, sans-serif";
  ctx.fillStyle = "#bcd7f2";
  ctx.fillText(cup.blurb, 58, 560);
  drawButton(ctx, ui, "cup-toggle", 356, 528, 100, 38, ui.cupMode ? "CUP ▸" : "CUP OFF", { fontSize: 14 });
  // Feats mini-panel and help.
  drawPanel(ctx, 40, 590, 432, 74);
  ctx.font = "bold 15px Arial, sans-serif";
  ctx.fillStyle = "#ffffff";
  ctx.fillText("FEATS " + profile.feats.length + "/30", 58, 614);
  ctx.font = "12.5px Arial, sans-serif";
  ctx.fillStyle = "#bcd7f2";
  const recent = profile.feats.slice(-3).map((id) => FEATS.find((f) => f.id === id)?.name).filter(Boolean);
  ctx.fillText(recent.length ? "Latest: " + recent.join(" · ") : "Win races, beat ghosts, drift sideways.", 58, 636);
  drawButton(ctx, ui, "help", 356, 602, 100, 38, "HELP", { fontSize: 14 });

  // Car card.
  drawPanel(ctx, 500, 118, 740, 204);
  const owned = profile.ownedCars.includes(car.id);
  const stats = applyUpgrades(car, profile.upgrades);
  drawCarSprite(ctx, 648, 300, 270, car, { time: ui.time });
  ctx.fillStyle = "#ffffff";
  ctx.font = "bold 27px Arial, sans-serif";
  ctx.fillText(car.name, 806, 152);
  ctx.font = "13.5px Arial, sans-serif";
  ctx.fillStyle = "#cfe4f7";
  wrapText(ctx, car.blurb, 806, 174, 400, 17);
  const statRows = [
    ["TOP", stats.top, profile.upgrades.engine + profile.upgrades.aero],
    ["ACC", stats.accel, profile.upgrades.engine],
    ["GRIP", stats.grip, profile.upgrades.tires + profile.upgrades.aero],
    ["DRIFT", stats.drift, profile.upgrades.brakes],
    ["NITRO", stats.nitro, profile.upgrades.nitro],
  ];
  statRows.forEach(([label, value, pips], i) => {
    drawStatBar(ctx, label, value, 806, 196 + i * 20, 276, pips > 0 ? pips : 0);
  });
  ctx.font = "bold 14px Arial, sans-serif";
  ctx.fillStyle = owned ? "#5dff8a" : "#ffd23f";
  ctx.fillText(owned ? (profile.carId === car.id ? "SELECTED" : "OWNED") : car.price.toLocaleString("en-US") + " CR", 806, 306);
  drawButton(ctx, ui, "car-prev", 512, 268, 44, 40, "◀");
  drawButton(ctx, ui, "car-next", 562, 268, 44, 40, "▶");
  drawButton(ctx, ui, "garage", 1116, 268, 110, 40, "GARAGE", { fontSize: 14 });

  // Track card.
  drawPanel(ctx, 500, 334, 740, 196);
  const points = mapPointsFor(track);
  ctx.strokeStyle = "#57e6ff";
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  points.forEach((p, i) => {
    const px = 524 + p.x * 210;
    const py = 356 + p.y * 140;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  });
  ctx.closePath();
  ctx.stroke();
  ctx.fillStyle = "#ffd23f";
  ctx.fillRect(524 + points[0].x * 210 - 3, 356 + points[0].y * 140 - 3, 6, 6);
  ctx.fillStyle = "#ffffff";
  ctx.font = "bold 26px Arial, sans-serif";
  ctx.fillText(track.name, 758, 372);
  ctx.font = "14px Arial, sans-serif";
  ctx.fillStyle = "#bcd7f2";
  ctx.fillText(track.place + " · " + track.laps + " laps · gold " + formatTime(track.gold) + " · difficulty " + "●".repeat(track.difficulty) + "○".repeat(5 - track.difficulty), 758, 396);
  ctx.fillStyle = "#cfe4f7";
  wrapText(ctx, track.blurb, 758, 420, 452, 18);
  ctx.font = "bold 13px Arial, sans-serif";
  ctx.fillStyle = "#8fb6d9";
  ctx.fillText("TRACK " + (ui.trackIdx + 1) + "/8 · home weather " + WEATHERS.find((w) => w.id === track.weather).name, 758, 478);
  drawButton(ctx, ui, "track-prev", 758, 488, 44, 32, "◀", { fontSize: 14 });
  drawButton(ctx, ui, "track-next", 808, 488, 44, 32, "▶", { fontSize: 14 });

  // Weather chips.
  WEATHERS.forEach((weather, i) => {
    const x = 500 + i * 125;
    const selected = ui.weatherId === weather.id;
    ctx.fillStyle = selected ? "rgba(16,52,80,0.95)" : "rgba(10,16,28,0.82)";
    roundRect(ctx, x, 542, 116, 50, 8);
    ctx.fill();
    ctx.strokeStyle = selected ? "#38e1ff" : "rgba(140,200,255,0.3)";
    ctx.lineWidth = selected ? 2 : 1;
    ctx.stroke();
    addButton(ui, "weather-" + weather.id, x, 542, 116, 50);
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 12.5px Arial, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(weather.name.replace(" ", "\n").split("\n")[0] === weather.name ? weather.name : weather.name, x + 58, 564);
    ctx.font = "11px Arial, sans-serif";
    ctx.fillStyle = "#8fb6d9";
    ctx.fillText("grip " + Math.round(weather.grip * 100) + "%", x + 58, 581);
    ctx.textAlign = "left";
  });

  drawButton(ctx, ui, "start", 500, 606, 740, 58, ui.cupMode && ui.modeId === "gp" ? "START CUP — " + cup.name.toUpperCase() : "START RACE", { primary: true, fontSize: 24 });
  ctx.font = "12.5px Arial, sans-serif";
  ctx.fillStyle = "#8fb6d9";
  ctx.fillText("8 TRACKS · 8 CARS · 12-CAR GRID · 4 MODES · 4 CUPS × 4 RACES · 20 UPGRADES · 30 FEATS · 6 WEATHERS · GHOST RIVAL", 40, 700);
}

export function drawGarage(ctx, ui) {
  ui.buttons = [];
  const profile = ui.profile;
  const car = CARS[ui.carIdx];
  drawVista(ctx, WEATHERS[0], "coast");
  ctx.fillStyle = "#ffffff";
  ctx.font = "bold 40px Arial, sans-serif";
  ctx.fillText("GARAGE", 40, 60);
  ctx.font = "bold 18px Arial, sans-serif";
  ctx.fillStyle = "#ffd23f";
  ctx.fillText("CREDITS " + profile.credits.toLocaleString("en-US"), 40, 90);

  drawPanel(ctx, 40, 108, 560, 470);
  ctx.font = "bold 17px Arial, sans-serif";
  ctx.fillStyle = "#ffffff";
  ctx.fillText("CARS — click to select or buy", 60, 138);
  CARS.forEach((entry, i) => {
    const y = 152 + i * 52;
    const owned = profile.ownedCars.includes(entry.id);
    const selected = profile.carId === entry.id;
    ctx.fillStyle = selected ? "rgba(16,52,80,0.95)" : "rgba(14,22,38,0.85)";
    roundRect(ctx, 56, y, 528, 44, 8);
    ctx.fill();
    ctx.strokeStyle = selected ? "#38e1ff" : "rgba(140,200,255,0.25)";
    ctx.stroke();
    addButton(ui, "garage-car-" + entry.id, 56, y, 528, 44);
    drawCarSprite(ctx, 104, y + 40, 74, entry, { time: ui.time });
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 16px Arial, sans-serif";
    ctx.fillText(entry.name, 156, y + 28);
    ctx.font = "12px Arial, sans-serif";
    ctx.fillStyle = "#8fb6d9";
    ctx.fillText("TOP " + entry.top.toFixed(2) + " · GRIP " + entry.grip.toFixed(2) + " · DRIFT " + entry.drift.toFixed(2), 300, y + 28);
    ctx.textAlign = "right";
    ctx.font = "bold 14px Arial, sans-serif";
    ctx.fillStyle = selected ? "#5dff8a" : owned ? "#bcd7f2" : "#ffd23f";
    ctx.fillText(selected ? "SELECTED" : owned ? "OWNED" : entry.price.toLocaleString("en-US") + " CR", 568, y + 28);
    ctx.textAlign = "left";
  });

  drawPanel(ctx, 624, 108, 616, 470);
  ctx.font = "bold 17px Arial, sans-serif";
  ctx.fillStyle = "#ffffff";
  const ownedUpgrades = Object.values(profile.upgrades).reduce((a, b) => a + b, 0);
  ctx.fillText("UPGRADES — " + ownedUpgrades + "/20 fitted to every car", 644, 138);
  UPGRADE_TRACKS.forEach((track, i) => {
    const y = 158 + i * 80;
    const level = profile.upgrades[track.id] || 0;
    ctx.font = "bold 16px Arial, sans-serif";
    ctx.fillStyle = "#ffffff";
    ctx.fillText(track.name + " · " + track.stat, 644, y + 20);
    for (let pip = 0; pip < 4; pip++) {
      ctx.fillStyle = pip < level ? "#ffd23f" : "rgba(255,255,255,0.16)";
      roundRect(ctx, 644 + pip * 52, y + 30, 44, 16, 4);
      ctx.fill();
    }
    if (level < 4) {
      const cost = track.levels[level].cost;
      const afford = profile.credits >= cost;
      drawButton(ctx, ui, "buy-" + track.id, 1050, y + 8, 160, 40, "BUY " + cost.toLocaleString("en-US") + " CR", { fontSize: 14, primary: afford });
    } else {
      ctx.font = "bold 14px Arial, sans-serif";
      ctx.fillStyle = "#5dff8a";
      ctx.fillText("MAXED", 1080, y + 34);
    }
  });
  const stats = applyUpgrades(car, profile.upgrades);
  ctx.font = "bold 15px Arial, sans-serif";
  ctx.fillStyle = "#ffffff";
  ctx.fillText(car.name + " with upgrades fitted:", 644, 580 - 118);
  const rows = [["TOP", stats.top], ["ACC", stats.accel], ["GRIP", stats.grip], ["DRIFT", stats.drift], ["NITRO", stats.nitro]];
  rows.forEach(([label, value], i) => drawStatBar(ctx, label, value, 644, 474 + i * 20, 380, 0));

  drawButton(ctx, ui, "back", 40, 600, 200, 50, "◀ TITLE", { fontSize: 17 });
  if (ui.garageMessage) {
    ctx.font = "bold 16px Arial, sans-serif";
    ctx.fillStyle = "#ffd23f";
    ctx.fillText(ui.garageMessage, 270, 632);
  }
}

export function drawResults(ctx, ui) {
  ui.buttons = [];
  const result = ui.result;
  const race = ui.race;
  drawVista(ctx, race.weather, race.track.theme);
  ctx.fillStyle = "#ffffff";
  ctx.font = "bold 38px Arial, sans-serif";
  ctx.textAlign = "center";
  const title = result.mode === "tt"
    ? (result.medal ? result.medal + " MEDAL" : "TIME TRIAL COMPLETE")
    : result.position === 1 ? "VICTORY — P1" : "FINISHED P" + result.position;
  ctx.fillText(title, VIEW_W / 2, 58);
  ctx.font = "16px Arial, sans-serif";
  ctx.fillStyle = "#bcd7f2";
  ctx.fillText(race.track.name + " · " + race.weather.name + (ui.cupInfo ? " · " + ui.cupInfo : ""), VIEW_W / 2, 84);
  ctx.textAlign = "left";

  // Podium (race modes) or medal panel (time trial).
  if (result.mode === "tt") {
    drawPanel(ctx, 430, 110, 420, 190);
    ctx.textAlign = "center";
    ctx.fillStyle = result.medal === "GOLD" ? "#ffd23f" : result.medal === "SILVER" ? "#dfe7f0" : result.medal === "BRONZE" ? "#e0a06a" : "#ffffff";
    ctx.font = "bold 44px Arial, sans-serif";
    ctx.fillText(result.medal || "NO MEDAL", VIEW_W / 2, 168);
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 24px 'Courier New', monospace";
    ctx.fillText("BEST " + formatTime(result.bestLap), VIEW_W / 2, 206);
    ctx.font = "16px Arial, sans-serif";
    ctx.fillStyle = "#bcd7f2";
    ctx.fillText("GOLD " + formatTime(race.track.gold) + " · SILVER " + formatTime(race.track.silver) + " · BRONZE " + formatTime(race.track.bronze), VIEW_W / 2, 234);
    ctx.fillStyle = result.beatHouseGhost ? "#5dff8a" : "#ff7d6b";
    ctx.font = "bold 17px Arial, sans-serif";
    ctx.fillText(result.beatHouseGhost ? "HOUSE GHOST BEATEN" : "HOUSE GHOST SURVIVES", VIEW_W / 2, 262);
    ctx.textAlign = "left";
    drawCarSprite(ctx, VIEW_W / 2, 392, 300, race.player, { time: ui.time });
  } else {
    const top3 = result.standings.slice(0, 3);
    const blocks = [
      { x: VIEW_W / 2 - 300, h: 74, label: "2" },
      { x: VIEW_W / 2 - 95, h: 118, label: "1" },
      { x: VIEW_W / 2 + 110, h: 52, label: "3" },
    ];
    const order = [top3[1], top3[0], top3[2]];
    blocks.forEach((block, i) => {
      const entry = order[i];
      if (!entry) return;
      const baseY = 316;
      ctx.fillStyle = i === 1 ? "#c9a13b" : i === 0 ? "#9fb2c8" : "#b07a4e";
      ctx.fillRect(block.x, baseY - block.h, 190, block.h);
      ctx.fillStyle = "rgba(10,16,28,0.9)";
      ctx.font = "bold 30px Arial, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(block.label, block.x + 95, baseY - block.h + 36);
      const carEntry = entry.isPlayer ? race.player : race.cars.find((c) => c.name === entry.name);
      if (carEntry) drawCarSprite(ctx, block.x + 95, baseY - block.h - 6, 168, carEntry, { time: ui.time });
      ctx.font = "bold 16px Arial, sans-serif";
      ctx.fillStyle = entry.isPlayer ? "#57e6ff" : "#ffffff";
      ctx.fillText(entry.isPlayer ? "YOU" : entry.name.toUpperCase(), block.x + 95, baseY + 24);
      ctx.textAlign = "left";
    });
  }

  // Standings.
  drawPanel(ctx, 40, 356, 560, 268);
  ctx.font = "bold 17px Arial, sans-serif";
  ctx.fillStyle = "#ffffff";
  ctx.fillText(result.mode === "tt" ? "LAP TIMES" : "FULL STANDINGS", 60, 384);
  ctx.font = "14px Arial, sans-serif";
  if (result.mode === "tt") {
    result.lapTimes.forEach((lap, i) => {
      ctx.fillStyle = lap === result.bestLap ? "#ffd23f" : "#ffffff";
      ctx.fillText("LAP " + (i + 1) + "   " + formatTime(lap) + (lap === result.bestLap ? "   BEST" : ""), 60, 414 + i * 24);
    });
    ctx.fillStyle = "#bcd7f2";
    ctx.fillText("House ghost lap: " + formatTime(race.houseGhostLap), 60, 414 + result.lapTimes.length * 24 + 8);
  } else {
    result.standings.forEach((entry, i) => {
      const y = 410 + i * 18;
      if (entry.isPlayer) {
        ctx.fillStyle = "rgba(56,225,255,0.22)";
        ctx.fillRect(52, y - 13, 536, 17);
      }
      ctx.fillStyle = entry.eliminated ? "#7d8794" : "#ffffff";
      ctx.fillText(String(i + 1).padStart(2, " "), 60, y);
      ctx.fillText(entry.isPlayer ? "YOU" : entry.name, 92, y);
      ctx.textAlign = "right";
      ctx.fillText(entry.eliminated ? "ELIMINATED" : i === 0 ? formatTime(entry.time) : "+" + (entry.time - result.standings[0].time).toFixed(1), 580, y);
      ctx.textAlign = "left";
    });
  }

  // Race report.
  drawPanel(ctx, 624, 356, 616, 268);
  ctx.font = "bold 17px Arial, sans-serif";
  ctx.fillStyle = "#ffffff";
  ctx.fillText("RACE REPORT", 644, 384);
  const stats = result.stats;
  const rows = [
    ["Best lap", formatTime(result.bestLap)],
    ["Top speed", stats.topSpeedKmh + " km/h"],
    ["Overtakes", String(stats.overtakes)],
    ["Near misses", String(stats.nearMisses)],
    ["Slipstream", stats.slipstreamSeconds.toFixed(1) + " s"],
    ["Nitro fires", String(stats.nitroUses)],
    ["Drift points", stats.driftScore.toLocaleString("en-US") + " (chain ×" + stats.maxChain + ")"],
    ["Clean corners", String(stats.cleanCorners)],
    ["Contact", stats.collisions === 0 ? "none — clean sheet" : stats.collisions + " bumps"],
    ["Credits earned", "+" + (ui.creditsEarned || 0).toLocaleString("en-US") + " CR"],
  ];
  ctx.font = "14.5px Arial, sans-serif";
  rows.forEach(([label, value], i) => {
    const y = 412 + i * 21;
    ctx.fillStyle = "#8fb6d9";
    ctx.fillText(label, 644, y);
    ctx.fillStyle = "#ffffff";
    ctx.textAlign = "right";
    ctx.fillText(value, 1216, y);
    ctx.textAlign = "left";
  });
  if (ui.newFeats && ui.newFeats.length > 0) {
    ctx.font = "bold 14px Arial, sans-serif";
    ctx.fillStyle = "#ffd23f";
    ctx.fillText("FEATS EARNED: " + ui.newFeats.map((id) => FEATS.find((f) => f.id === id)?.name).filter(Boolean).join(" · "), 644, 618);
  }

  let bx = 40;
  if (ui.cupNext) {
    drawButton(ctx, ui, "next-race", bx, 644, 300, 52, "NEXT CUP RACE ▸", { primary: true, fontSize: 19 });
    bx += 316;
  }
  drawButton(ctx, ui, "rematch", bx, 644, 240, 52, "REMATCH", { fontSize: 18 });
  bx += 256;
  drawButton(ctx, ui, "title-btn", bx, 644, 240, 52, "TITLE", { fontSize: 18 });
}

export function drawPause(ctx, ui) {
  ui.buttons = [];
  ctx.fillStyle = "rgba(4,8,16,0.72)";
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  drawPanel(ctx, VIEW_W / 2 - 230, 190, 460, 320);
  ctx.textAlign = "center";
  ctx.fillStyle = "#ffffff";
  ctx.font = "bold 36px Arial, sans-serif";
  ctx.fillText("PAUSED", VIEW_W / 2, 248);
  ctx.font = "15px Arial, sans-serif";
  ctx.fillStyle = "#bcd7f2";
  ctx.fillText("↑ drive · ↓ brake · ←→ steer · SHIFT drift · SPACE nitro", VIEW_W / 2, 280);
  ctx.textAlign = "left";
  drawButton(ctx, ui, "resume", VIEW_W / 2 - 150, 306, 300, 50, "RESUME", { primary: true });
  drawButton(ctx, ui, "restart", VIEW_W / 2 - 150, 368, 300, 50, "RESTART RACE");
  drawButton(ctx, ui, "quit-title", VIEW_W / 2 - 150, 430, 300, 50, "QUIT TO TITLE");
}

export function drawHelp(ctx, ui) {
  ui.buttons = [];
  drawVista(ctx, WEATHERS[2], "neon");
  drawPanel(ctx, 140, 40, 1000, 600, 0.92);
  ctx.fillStyle = "#ffffff";
  ctx.font = "bold 32px Arial, sans-serif";
  ctx.fillText("HOW TO RACE", 176, 92);
  ctx.font = "15.5px Arial, sans-serif";
  ctx.fillStyle = "#dceeff";
  let y = 128;
  const para = (text, dy) => { y = wrapText(ctx, text, 176, y, 928, 21) + (dy || 12); };
  para("THE GHOST RIVAL — From lap two, your best lap of the race replays beside you as a translucent ghost car. The HUD delta turns green when you are ahead of it and red when it pulls away. In Time Trial a house ghost is recorded by the bot pilot before you start: beat it, then chase the gold par.");
  para("CONTROLS — Arrow keys or WASD drive and steer. SHIFT drifts (handbrake plus steering at speed), SPACE fires nitro. P or Esc pauses, M mutes, R restarts. Menus take the mouse; holding the mouse button while racing steers toward the pointer.");
  para("CORNERS — Every bend has a speed limit shown by braking boards (300 / 200 / 100). Arrive too fast and the car slides wide, scrubbing speed. Brake early, apex late, and clean corners feed your nitro meter.");
  para("NITRO, DRIFT, SLIPSTREAM — Drifting, riding a rival's slipstream and threading near misses all charge nitro. Drifts build a chain multiplier up to ×5; bank the run by driving straight before the chain dies.");
  para("WEATHER — Six skies change the racing, not just the view: rain and snow cut grip and corner speeds, fog hides the road until the last moment, night racing runs on headlights. The HUD shows live grip.");
  para("CUPS AND FEATS — Grand Prix cups run four races for championship points (25 for a win). Credits buy eight cars and twenty upgrades in the garage. Thirty feats track everything from photo finishes to cup titles.");
  drawButton(ctx, ui, "back", 176, 574, 200, 46, "◀ BACK", { fontSize: 16 });
}
