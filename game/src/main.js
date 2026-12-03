import { VIEW_W, VIEW_H, createView, renderRace } from "./render.js";
import { MODES, drawTitle, drawGarage, drawResults, drawPause, drawHelp } from "./screens.js";
import { createRace, stepRace, DT } from "./race.js";
import { TRACKS, trackById } from "./tracks.js";
import { CARS, carById } from "./cars.js";
import { WEATHERS, weatherById } from "./weather.js";
import { FEATS, CUPS, POINTS_TABLE, CREDITS_TABLE, UPGRADE_TRACKS, freshProfile, evaluateFeats } from "./progression.js";
import { createInput, drainPressed, drainClicks, driveInput } from "./input.js";
import { createEffects, updateEffects, drawEffects, emitConfetti } from "./effects.js";
import { createAudio, initAudio, playEvent, updateAudio } from "./audio.js";
import { generateHouseGhost } from "./bot.js";
import { stageShot, BOT_BESTS } from "./shots.js";
import { formatTime } from "./random.js";

const SAVE_KEY = "apex-ghost-gp-v5";

function loadProfile() {
 const base = freshProfile();
 base.bestLap = {};
 try {
  const raw = localStorage.getItem(SAVE_KEY);
  if (raw) {
   const saved = JSON.parse(raw);
   const merged = { ...base, ...saved, upgrades: { ...base.upgrades, ...(saved.upgrades || {}) }, bests: { ...base.bests, ...(saved.bests || {}) } };
   if (!merged.bestLap) merged.bestLap = {};
   return merged;
  }
 } catch (err) { /* fresh start */ }
 return base;
}

function saveProfile(profile) {
 try { localStorage.setItem(SAVE_KEY, JSON.stringify(profile)); } catch (err) { /* ignore */ }
}

function bestsDisplay(profile) {
 const b = profile.bests;
 return {
  gp: b.gp != null ? "YOUR BEST " + formatTime(b.gp) + " · GRAND PRIX" : BOT_BESTS.gp,
  tt: b.tt != null ? "YOUR BEST " + formatTime(b.tt) + " · TIME TRIAL" : BOT_BESTS.tt,
  drift: b.drift > 0 ? "YOUR BEST " + b.drift.toLocaleString("en-US") + " PTS · DRIFT ATTACK" : BOT_BESTS.drift,
  knockout: b.knockout != null ? "YOUR BEST " + formatTime(b.knockout) + " · KNOCKOUT" : BOT_BESTS.knockout,
  heat: b.heat > 0 ? "YOUR BEST " + b.heat.toLocaleString("en-US") + " PTS · HEAT RUN" : BOT_BESTS.heat,
 };
}

function boot() {
 const canvas = document.getElementById("game");
 canvas.width = VIEW_W;
 canvas.height = VIEW_H;
 const ctx = canvas.getContext("2d");
 const status = document.getElementById("status");
 const input = createInput(canvas);
 const audio = createAudio();
 const profile = loadProfile();
 const ui = {
  screen: "title", profile, bests: bestsDisplay(profile),
  modeId: "gp", trackIdx: 0, carIdx: Math.max(0, CARS.findIndex((c) => c.id === profile.carId)),
  weatherId: TRACKS[0].weather, cupMode: false, cupIdx: 0, cup: null,
  buttons: [], mouseX: -99, mouseY: -99, time: 0,
  race: null, result: null, newFeats: [], creditsEarned: 0,
  cupInfo: "", cupNext: false, garageMessage: "",
  banner: null, popups: [], steer: 0, paused: false, finishT: 0,
 };
 const fx = createEffects(7);
 const view = createView(7);

 const params = new URLSearchParams(location.search);
 const shotName = params.get("shot");
 let scene = null;
 if (shotName) {
  scene = stageShot(shotName, Number(params.get("seed")) || 7);
  ui.screen = scene.screen;
  ui.race = scene.race;
  ui.result = scene.ui.result;
  ui.newFeats = scene.ui.newFeats;
  ui.creditsEarned = scene.ui.creditsEarned;
  ui.cupInfo = scene.ui.cupInfo;
  ui.cupNext = scene.ui.cupNext;
  ui.banner = scene.ui.banner;
  ui.popups = scene.ui.popups;
  ui.profile = scene.ui.profile;
  ui.bests = scene.ui.bests;
  ui.modeId = scene.ui.modeId;
  ui.trackIdx = scene.ui.trackIdx;
  ui.carIdx = scene.ui.carIdx;
  ui.weatherId = scene.ui.weatherId;
  Object.assign(fx, scene.fx);
  Object.assign(view, scene.view);
 }

 function setBanner(text, sub, color) { ui.banner = { text, sub: sub || "", color: color || "#ffffff", t: 0, dur: 2.4 }; }
 function addPopup(text, color) {
  ui.popups.push({ text, color: color || "#ffd23f", t: 0 });
  if (ui.popups.length > 4) ui.popups.shift();
 }

 function startRace(config) {
  const seed = config.seed != null ? config.seed : (Date.now() % 1000000000) | 0;
  const options = {
   trackId: config.trackId, weatherId: config.weatherId, mode: config.mode,
   carId: profile.carId, upgrades: profile.upgrades, seed,
  };
  if (config.mode === "tt") options.houseGhost = generateHouseGhost(config.trackId, config.weatherId, profile.carId, profile.upgrades, seed);
  ui.race = createRace(options);
  ui.result = null;
  ui.newFeats = [];
  ui.creditsEarned = 0;
  ui.finishT = 0;
  ui.paused = false;
  ui.banner = null;
  ui.popups = [];
  ui.screen = "race";
  setBanner(ui.race.track.name.toUpperCase(), MODES.find((m) => m.id === config.mode).name + " · " + ui.race.weather.name, "#ffd23f");
 }

 function startCup() {
  const cup = CUPS[ui.cupIdx];
  ui.cup = { cupId: cup.id, raceIdx: 0, points: { YOU: 0 } };
  for (const r of cup.races) { /* points filled per race */ }
  startCupRace();
 }

 function startCupRace() {
  const cup = CUPS[ui.cupIdx];
  const entry = cup.races[ui.cup.raceIdx];
  ui.cupInfo = cup.name.toUpperCase() + " · RACE " + (ui.cup.raceIdx + 1) + "/" + cup.races.length + " · YOU " + (ui.cup.points.YOU || 0) + " PTS";
  startRace({ trackId: entry.track, weatherId: entry.weather, mode: "gp" });
 }

 function finishRaceFlow() {
  const race = ui.race;
  const result = race.result;
  ui.result = result;
  profile.races += 1;
  if (!profile.tracksRaced.includes(result.trackId)) profile.tracksRaced.push(result.trackId);
  if (!profile.weathersRaced.includes(result.weather)) profile.weathersRaced.push(result.weather);
  if (result.finished && result.position === 1) profile.wins += 1;
  if (ui.cup) {
   result.standings.forEach((row, i) => {
    const pts = POINTS_TABLE[i] || 0;
    ui.cup.points[row.name] = (ui.cup.points[row.name] || 0) + pts;
   });
   const cup = CUPS[ui.cupIdx];
   const lastRace = ui.cup.raceIdx >= cup.races.length - 1;
   const table = Object.entries(ui.cup.points).sort((a, b) => b[1] - a[1]);
   const cupPos = table.findIndex(([name]) => name === "YOU") + 1;
   if (lastRace) {
    result.cupPosition = cupPos;
    result.cupId = cup.id;
    ui.cupInfo = cup.name.toUpperCase() + " FINAL · YOU P" + cupPos + " · " + ui.cup.points.YOU + " PTS";
    ui.cupNext = false;
    ui.cup = null;
   } else {
    ui.cupInfo = cup.name.toUpperCase() + " · AFTER RACE " + (ui.cup.raceIdx + 1) + "/" + cup.races.length + " · YOU P" + cupPos + " · " + ui.cup.points.YOU + " PTS";
    ui.cupNext = true;
   }
  } else {
   ui.cupInfo = "";
   ui.cupNext = false;
  }
  const earnedIds = evaluateFeats(profile, result);
  ui.newFeats = earnedIds.map((id) => FEATS.find((f) => f.id === id)).filter(Boolean);
  const base = result.finished ? (CREDITS_TABLE[result.position - 1] || 35) : 25;
  ui.creditsEarned = base + ui.newFeats.length * 40;
  profile.credits += ui.creditsEarned;
  if (result.finished) {
   if (result.mode === "drift") profile.bests.drift = Math.max(profile.bests.drift || 0, result.stats.driftScore);
   else if (result.mode === "heat") profile.bests.heat = Math.max(profile.bests.heat || 0, result.stats.heatScore);
   else if (profile.bests[result.mode] == null || result.time < profile.bests[result.mode]) profile.bests[result.mode] = result.time;
  }
  if (result.bestLap != null) {
   const prev = profile.bestLap[result.trackId];
   if (prev == null || result.bestLap < prev) profile.bestLap[result.trackId] = result.bestLap;
  }
  ui.bests = bestsDisplay(profile);
  saveProfile(profile);
  if (result.position === 1) { emitConfetti(fx, VIEW_W); emitConfetti(fx, VIEW_W); }
  ui.screen = "results";
 }

 function handleRaceEvents() {
  const race = ui.race;
  if (!race) return;
  for (const ev of race.events) {
   playEvent(audio, ev.type);
   switch (ev.type) {
    case "go": setBanner("GO!", "", "#7dff8a"); break;
    case "perfect-launch": addPopup("PERFECT LAUNCH!", "#7dff8a"); break;
    case "lap": addPopup("LAP " + ev.lap + " · " + formatTime(ev.lapTime), "#dbe9fa"); break;
    case "final-lap": setBanner("FINAL LAP", "", "#ffd23f"); break;
    case "golden-next": addPopup("GOLDEN APEX AHEAD", "#ffd23f"); break;
    case "golden-apex": addPopup("GOLDEN APEX x" + ev.chain + "!", "#ffd23f"); break;
    case "chain-burn": addPopup("CHAIN BURN x" + ev.power + "!", "#ffb340"); break;
    case "chain-lost": addPopup("CHAIN LOST", "#ff5470"); break;
    case "brake-boost": addPopup("BRAKE BOOST!", "#ffb340"); break;
    case "tow-pass": addPopup("TOW PASS — STOLE THE TOW!", "#38e1ff"); break;
    case "nearmiss": addPopup("NEAR MISS", "#dbe9fa"); break;
    case "drift-bank": addPopup("DRIFT +" + ev.points.toLocaleString("en-US"), "#ffd23f"); break;
    case "eliminate": addPopup("ELIMINATED: " + ev.name.toUpperCase(), "#ff5470"); break;
    case "rival-finish": addPopup(ev.name.toUpperCase() + " FINISHED", "#8fa9c9"); break;
    case "finish": setBanner(ev.photoFinish ? "PHOTO FINISH!" : "FINISH!", "P" + ev.position, ev.position === 1 ? "#ffd23f" : "#ffffff"); break;
    default: break;
   }
  }
  race.events.length = 0;
 }

 function selectCarByIndex(idx) {
  ui.carIdx = ((idx % CARS.length) + CARS.length) % CARS.length;
  const car = CARS[ui.carIdx];
  if (profile.ownedCars.includes(car.id)) { profile.carId = car.id; saveProfile(profile); }
 }

 function handleButton(id) {
  initAudio(audio);
  playEvent(audio, "click");
  if (id.startsWith("mode:")) { ui.modeId = id.slice(5); return; }
  if (id.startsWith("weather:")) { ui.weatherId = id.slice(8); return; }
  if (id.startsWith("garage-car:")) {
   const car = carById(id.slice(11));
   if (profile.ownedCars.includes(car.id)) {
    profile.carId = car.id;
    ui.carIdx = CARS.findIndex((c) => c.id === car.id);
    ui.garageMessage = car.name.toUpperCase() + " SELECTED";
    playEvent(audio, "buy");
   } else if (profile.credits >= car.price) {
    profile.credits -= car.price;
    profile.ownedCars.push(car.id);
    profile.carId = car.id;
    ui.carIdx = CARS.findIndex((c) => c.id === car.id);
    ui.garageMessage = car.name.toUpperCase() + " PURCHASED";
    playEvent(audio, "buy");
   } else {
    ui.garageMessage = "NOT ENOUGH CREDITS FOR " + car.name.toUpperCase();
    playEvent(audio, "denied");
   }
   saveProfile(profile);
   return;
  }
  if (id.startsWith("buy:")) {
   const part = UPGRADE_TRACKS.find((p) => p.id === id.slice(4));
   const lvl = profile.upgrades[part.id] || 0;
   if (lvl >= part.levels.length) { ui.garageMessage = part.name.toUpperCase() + " IS MAXED"; playEvent(audio, "denied"); return; }
   const cost = part.levels[lvl].cost;
   if (profile.credits >= cost) {
    profile.credits -= cost;
    profile.upgrades[part.id] = lvl + 1;
    ui.garageMessage = part.name.toUpperCase() + " UPGRADED TO Lv" + (lvl + 1);
    playEvent(audio, "buy");
   } else {
    ui.garageMessage = "NOT ENOUGH CREDITS FOR " + part.name.toUpperCase();
    playEvent(audio, "denied");
   }
   saveProfile(profile);
   return;
  }
  switch (id) {
   case "track-prev": ui.trackIdx = (ui.trackIdx + TRACKS.length - 1) % TRACKS.length; ui.weatherId = TRACKS[ui.trackIdx].weather; break;
   case "track-next": ui.trackIdx = (ui.trackIdx + 1) % TRACKS.length; ui.weatherId = TRACKS[ui.trackIdx].weather; break;
   case "car-prev": selectCarByIndex(ui.carIdx - 1); break;
   case "car-next": selectCarByIndex(ui.carIdx + 1); break;
   case "cup-toggle": ui.cupMode = !ui.cupMode; break;
   case "start":
    if (ui.cupMode) startCup();
    else startRace({ trackId: TRACKS[ui.trackIdx].id, weatherId: ui.weatherId, mode: ui.modeId });
    break;
   case "garage": ui.screen = "garage"; ui.garageMessage = ""; break;
   case "help": ui.screen = "help"; break;
   case "back": ui.screen = "title"; break;
   case "resume": ui.paused = false; break;
   case "restart":
    if (ui.cup) startCupRace();
    else startRace({ trackId: ui.race.track.id, weatherId: ui.race.weather.id, mode: ui.race.mode });
    break;
   case "quit": ui.screen = "title"; ui.race = null; ui.cup = null; break;
   case "again":
    if (ui.cupMode && !ui.cup) startCup();
    else if (ui.cup) startCupRace();
    else startRace({ trackId: ui.result.trackId, weatherId: ui.result.weather, mode: ui.result.mode });
    break;
   case "menu": ui.screen = "title"; ui.race = null; ui.cup = null; break;
   case "cup-next":
    if (ui.cup) { ui.cup.raceIdx += 1; startCupRace(); }
    break;
   default: break;
  }
 }

 function handleKeys() {
  for (const code of drainPressed(input)) {
   initAudio(audio);
   if (code === "KeyM") { audio.muted = !audio.muted; continue; }
   if (ui.screen === "race") {
    if (code === "Escape") ui.paused = !ui.paused;
    continue;
   }
   if (code === "Escape") { ui.screen = "title"; continue; }
   if (ui.screen === "title") {
    if (code === "Enter") handleButton("start");
    else if (code === "KeyH") ui.screen = "help";
    else if (code === "KeyG") { ui.screen = "garage"; ui.garageMessage = ""; }
    else if (code === "ArrowLeft") handleButton("track-prev");
    else if (code === "ArrowRight") handleButton("track-next");
    else if (code === "ArrowUp") handleButton("car-prev");
    else if (code === "ArrowDown") handleButton("car-next");
    else if (code.startsWith("Digit")) {
     const n = Number(code.slice(5));
     if (n >= 1 && n <= MODES.length) ui.modeId = MODES[n - 1].id;
    }
   } else if (ui.screen === "results" && code === "Enter") {
    handleButton(ui.cupNext ? "cup-next" : "again");
   }
  }
 }

 function handleClicks() {
  for (const click of drainClicks(input)) {
   for (const btn of ui.buttons) {
    if (click.x >= btn.x && click.x <= btn.x + btn.w && click.y >= btn.y && click.y <= btn.y + btn.h) {
     handleButton(btn.id);
     break;
    }
   }
  }
 }

 let last = performance.now();
 let acc = 0;
 let firstFrame = true;

 function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  ui.time += dt;
  ui.mouseX = input.mouseX;
  ui.mouseY = input.mouseY;
  handleKeys();
  handleClicks();
  if (ui.banner) { ui.banner.t += dt; if (ui.banner.t >= ui.banner.dur) ui.banner = null; }
  for (let i = ui.popups.length - 1; i >= 0; i--) { ui.popups[i].t += dt; if (ui.popups[i].t > 2.2) ui.popups.splice(i, 1); }

  if (scene) {
   ui.buttons = [];
   if (ui.screen === "results") { drawResults(ctx, ui); drawEffects(ctx, fx); }
   else renderRace(ctx, ui.race, fx, view, ui, 0.016);
   updateEffects(fx, dt, ui.race.weather.id, VIEW_W, VIEW_H);
   if (status) status.textContent = "Screenshot scene: " + shotName;
   if (firstFrame) { firstFrame = false; window.__shotReady = true; }
   return;
  }

  if (ui.screen === "race" && ui.race && !ui.paused) {
   const drive = driveInput(input, VIEW_W);
   ui.steer = drive.steer;
   acc += dt;
   let steps = 0;
   while (acc >= DT && steps < 6) { stepRace(ui.race, drive); acc -= DT; steps++; }
   if (steps === 6) acc = 0;
   handleRaceEvents();
   if (ui.race.result) {
    ui.finishT += dt;
    if (ui.finishT > 1.1) finishRaceFlow();
   }
  }

  updateEffects(fx, dt, ui.race ? ui.race.weather.id : ui.weatherId, VIEW_W, VIEW_H);
  if (ui.race) updateAudio(audio, ui.race, dt);

  ui.buttons = [];
  if (ui.screen === "title") drawTitle(ctx, ui);
  else if (ui.screen === "garage") drawGarage(ctx, ui);
  else if (ui.screen === "help") drawHelp(ctx, ui);
  else if (ui.screen === "results") { drawResults(ctx, ui); drawEffects(ctx, fx); }
  else if (ui.screen === "race" && ui.race) {
   renderRace(ctx, ui.race, fx, view, ui, dt);
   if (ui.paused) drawPause(ctx, ui);
  }

  if (status) {
   if (ui.screen === "race" && ui.race) {
    const lap = Math.min(ui.race.laps, Math.floor(ui.race.player.progress / ui.race.trackLen) + 1);
    status.textContent = "Lap " + lap + "/" + ui.race.laps + " · Position " + ui.race.player.position + "/" + ui.race.cars.length + " · " + formatTime(ui.race.time);
   } else if (ui.screen === "results" && ui.result) {
    status.textContent = "Finished P" + ui.result.position + " · " + formatTime(ui.result.time);
   } else {
    status.textContent = "APEX GHOST GP — pick a mode and press START RACE";
   }
  }
  if (firstFrame) { firstFrame = false; window.__shotReady = true; }
 }
 requestAnimationFrame(frame);
}

if (typeof document !== "undefined") {
 if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
 else boot();
}
