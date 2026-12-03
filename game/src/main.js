// Game shell: profile, screen state machine, race/cup lifecycle,
// event wiring, staged-screenshot entry (tools/shoot.mjs).

import { clamp, formatTime } from "./random.js";
import { TRACKS, trackById } from "./tracks.js";
import { CARS, carById } from "./cars.js";
import { WEATHERS, weatherById } from "./weather.js";
import {
  CUPS, cupById, FEATS, UPGRADE_TRACKS, freshProfile, evaluateFeats,
  POINTS_TABLE, CREDITS_TABLE,
} from "./progression.js";
import { createRace, stepRace, DT } from "./race.js";
import { generateHouseGhost } from "./bot.js";
import { createEffects, updateEffects, emitConfetti, drawEffects } from "./effects.js";
import { createAudio, initAudio, playEvent, updateAudio } from "./audio.js";
import { createInput, drainPressed, drainClicks, driveInput } from "./input.js";
import { VIEW_W, VIEW_H, createView, renderRace } from "./render.js";
import { MODES, drawTitle, drawGarage, drawResults, drawPause, drawHelp } from "./screens.js";
import { stageShot, BOT_BESTS } from "./shots.js";

const STORAGE_KEY = "apex-ghost-gp-v3";

function loadProfile() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return freshProfile();
    const parsed = JSON.parse(raw);
    const base = freshProfile();
    return {
      ...base, ...parsed,
      upgrades: { ...base.upgrades, ...(parsed.upgrades || {}) },
      bests: { ...base.bests, ...(parsed.bests || {}) },
    };
  } catch {
    return freshProfile();
  }
}

function saveProfile(profile) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(profile));
  } catch { /* storage may be unavailable */ }
}

function bestsDisplay(profile) {
  const b = profile.bests;
  return {
    gp: b.gp ? "YOUR BEST P" + b.gp.position + " · " + formatTime(b.gp.time) : BOT_BESTS.gp,
    tt: b.tt ? "YOUR BEST " + formatTime(b.tt.time) + " " + b.tt.medal : BOT_BESTS.tt,
    drift: b.drift ? "YOUR BEST " + b.drift.toLocaleString("en-US") + " PTS" : BOT_BESTS.drift,
    knockout: b.knockout ? "YOUR BEST P" + b.knockout.position : BOT_BESTS.knockout,
    heat: b.heat ? "YOUR BEST " + b.heat.toLocaleString("en-US") + " PTS" : BOT_BESTS.heat,
  };
}

function boot() {
  const canvas = document.getElementById("game");
  const statusEl = document.getElementById("status");
  canvas.width = VIEW_W;
  canvas.height = VIEW_H;
  const ctx = canvas.getContext("2d");
  const params = new URLSearchParams(location.search);
  const shotName = params.get("shot");
  const seed = Number(params.get("seed") || 7);

  const profile = loadProfile();
  const audio = createAudio();
  const input = createInput(canvas);
  const fx = createEffects(seed);
  const view = createView(seed);

  const ui = {
    buttons: [], mouseX: -10, mouseY: -10, time: 0,
    modeId: "gp", trackIdx: 0, carIdx: Math.max(0, CARS.findIndex((c) => c.id === profile.carId)),
    weatherId: "day", cupMode: false, cupIdx: 0,
    profile, bests: bestsDisplay(profile),
    banner: null, popups: [], result: null, race: null,
    newFeats: [], creditsEarned: 0, cupInfo: null, cupNext: false,
    garageMessage: "", steer: 0,
  };

  let screen = "title";
  let race = null;
  let paused = false;
  let accumulator = 0;
  let lastTime = performance.now();
  let cupState = null;
  let shotScene = null;

  if (shotName) {
    shotScene = stageShot(shotName, seed);
    screen = shotScene.screen;
    race = shotScene.race;
    Object.assign(ui, shotScene.ui);
    ui.bests = BOT_BESTS;
    window.__shotReady = false;
    requestAnimationFrame(() => {
      draw();
      window.__shotReady = true;
    });
    return;
  }

  function setStatus(text) {
    if (statusEl) statusEl.textContent = text;
  }

  function startRace() {
    const mode = ui.cupMode ? "gp" : ui.modeId;
    const cup = cupState ? cupById(cupState.cupId) : null;
    const leg = cup ? cup.races[cupState.raceIdx] : null;
    const trackId = leg ? leg.track : TRACKS[ui.trackIdx].id;
    const weatherId = leg ? leg.weather : ui.weatherId;
    const carId = profile.carId;
    let houseGhost = null;
    if (mode === "tt") houseGhost = generateHouseGhost(trackId, weatherId, carId, profile.upgrades, seed);
    race = createRace({ trackId, weatherId, mode, carId, upgrades: profile.upgrades, seed: (Date.now() % 100000) || seed, houseGhost });
    ui.race = race;
    ui.banner = null;
    ui.popups = [];
    paused = false;
    screen = "race";
    setStatus("Race starting on " + race.track.name + ". Watch the five lights.");
  }

  function startCup() {
    cupState = { cupId: CUPS[ui.cupIdx].id, raceIdx: 0, points: {} };
    profile.cup = cupState;
    startRace();
  }

  function finishRaceFlow() {
    const result = race.result;
    profile.races++;
    if (result.position === 1) profile.wins++;
    if (!profile.tracksRaced.includes(result.trackId)) profile.tracksRaced.push(result.trackId);
    if (!profile.weathersRaced.includes(result.weather)) profile.weathersRaced.push(result.weather);
    let cupPosition = null;
    ui.cupInfo = null;
    ui.cupNext = false;
    if (cupState) {
      result.standings.forEach((row, idx) => {
        cupState.points[row.name] = (cupState.points[row.name] || 0) + (POINTS_TABLE[idx] || 0);
      });
      const table = Object.entries(cupState.points).sort((a, b) => b[1] - a[1]);
      cupPosition = table.findIndex(([name]) => name === "YOU") + 1;
      const cup = cupById(cupState.cupId);
      if (cupState.raceIdx < cup.races.length - 1) {
        ui.cupNext = true;
        ui.cupInfo = cup.name + " · race " + (cupState.raceIdx + 1) + "/" + cup.races.length + " · you are P" + cupPosition + " (" + cupState.points.YOU + " pts)";
      } else {
        result.cupPosition = cupPosition;
        result.cupId = cupState.cupId;
        ui.cupInfo = cup.name + " final: P" + cupPosition + " (" + cupState.points.YOU + " pts) — champion " + table[0][0];
        cupState = null;
        profile.cup = null;
      }
    }
    const newFeats = evaluateFeats(profile, result);
    const credits = (CREDITS_TABLE[result.position - 1] || 50) + newFeats.length * 40;
    profile.credits += credits;
    const b = profile.bests;
    if (result.mode === "gp" && (!b.gp || result.position < b.gp.position || (result.position === b.gp.position && result.time < b.gp.time))) b.gp = { position: result.position, time: result.time };
    if (result.mode === "tt" && result.bestLap && (!b.tt || result.bestLap < b.tt.time)) b.tt = { time: result.bestLap, medal: result.medal };
    if (result.mode === "drift") b.drift = Math.max(b.drift, result.stats.driftScore);
    if (result.mode === "heat") b.heat = Math.max(b.heat, result.stats.heatScore);
    if (result.mode === "knockout" && (!b.knockout || result.position < b.knockout.position)) b.knockout = { position: result.position };
    ui.bests = bestsDisplay(profile);
    ui.result = result;
    ui.newFeats = newFeats;
    ui.creditsEarned = credits;
    saveProfile(profile);
    if (result.position === 1) emitConfetti(fx, VIEW_W);
    screen = "results";
    setStatus("Finished P" + result.position + " on " + race.track.name + ".");
  }

  function handleRaceEvents() {
    for (const event of race.events) {
      playEvent(audio, event.type);
      if (event.type === "go") ui.banner = { text: "GO!", sub: "", t: 0, dur: 1.0, color: "#7dff8a" };
      if (event.type === "perfect-launch") ui.popups.push({ text: "PERFECT LAUNCH!", color: "#7dff8a", t: 0 });
      if (event.type === "apex") ui.popups.push({ text: "APEX!", color: "#7dff8a", t: 0 });
      if (event.type === "brake-boost") ui.popups.push({ text: "BRAKE BOOST!", color: "#ffb340", t: 0 });
      if (event.type === "lap") ui.banner = { text: "LAP " + event.lap, sub: "Last lap " + formatTime(event.lapTime), t: 0, dur: 1.8, color: "#ffffff" };
      if (event.type === "final-lap") ui.banner = { text: "FINAL LAP", sub: "Chasing your ghost — delta live", t: 0, dur: 2.2, color: "#ffffff" };
      if (event.type === "drift-bank") ui.popups.push({ text: "DRIFT BANKED +" + event.points.toLocaleString("en-US"), color: "#ffd23f", t: 0 });
      if (event.type === "nearmiss") ui.popups.push({ text: "NEAR MISS — " + event.name.split(" ")[0].toUpperCase(), color: "#38e1ff", t: 0 });
      if (event.type === "eliminate") ui.popups.push({ text: event.name.toUpperCase() + " ELIMINATED · " + event.remaining + " LEFT", color: "#ff5470", t: 0 });
      if (event.type === "finish" && event.photoFinish) ui.banner = { text: "PHOTO FINISH!", sub: "", t: 0, dur: 2.4, color: "#ff5470" };
    }
  }

  function handleButton(id) {
    playEvent(audio, "click");
    if (id.startsWith("mode:")) { ui.modeId = id.slice(5); ui.cupMode = false; }
    else if (id.startsWith("weather:")) ui.weatherId = id.slice(8);
    else if (id === "car-prev") ui.carIdx = (ui.carIdx + CARS.length - 1) % CARS.length;
    else if (id === "car-next") ui.carIdx = (ui.carIdx + 1) % CARS.length;
    else if (id === "track-prev") ui.trackIdx = (ui.trackIdx + TRACKS.length - 1) % TRACKS.length;
    else if (id === "track-next") ui.trackIdx = (ui.trackIdx + 1) % TRACKS.length;
    else if (id === "cup-toggle") { ui.cupMode = !ui.cupMode; if (ui.cupMode) ui.cupIdx = (ui.cupIdx + 1) % CUPS.length; }
    else if (id === "start") {
      const car = CARS[ui.carIdx];
      if (!profile.ownedCars.includes(car.id)) { screen = "garage"; return; }
      profile.carId = car.id;
      saveProfile(profile);
      if (ui.cupMode) startCup();
      else startRace();
    }
    else if (id === "garage") screen = "garage";
    else if (id === "help") screen = "help";
    else if (id === "back") screen = "title";
    else if (id.startsWith("garage-car:")) {
      const car = carById(id.slice(11));
      if (profile.ownedCars.includes(car.id)) {
        profile.carId = car.id;
        ui.garageMessage = car.name + " selected.";
        saveProfile(profile);
      } else if (profile.credits >= car.price) {
        profile.credits -= car.price;
        profile.ownedCars.push(car.id);
        profile.carId = car.id;
        ui.garageMessage = car.name + " bought and selected.";
        playEvent(audio, "buy");
        saveProfile(profile);
      } else {
        ui.garageMessage = "Not enough credits for " + car.name + ".";
        playEvent(audio, "denied");
      }
    }
    else if (id.startsWith("buy:")) {
      const track = UPGRADE_TRACKS.find((t) => t.id === id.slice(4));
      const level = profile.upgrades[track.id] || 0;
      if (level < 4 && profile.credits >= track.levels[level].cost) {
        profile.credits -= track.levels[level].cost;
        profile.upgrades[track.id] = level + 1;
        ui.garageMessage = track.name + " upgraded to level " + (level + 1) + ".";
        playEvent(audio, "buy");
        saveProfile(profile);
      } else {
        ui.garageMessage = "Not enough credits.";
        playEvent(audio, "denied");
      }
    }
    else if (id === "resume") paused = false;
    else if (id === "restart") startRace();
    else if (id === "quit" || id === "menu") { screen = "title"; cupState = null; }
    else if (id === "again") startRace();
    else if (id === "cup-next") { cupState.raceIdx++; startRace(); }
  }

  function draw() {
    ui.buttons = [];
    ui.mouseX = input.mouseX;
    ui.mouseY = input.mouseY;
    if (screen === "title") drawTitle(ctx, ui);
    else if (screen === "garage") drawGarage(ctx, ui);
    else if (screen === "help") drawHelp(ctx, ui);
    else if (screen === "results") {
      drawResults(ctx, ui);
      drawEffects(ctx, fx);
    } else if (screen === "race" && race) {
      renderRace(ctx, race, fx, view, ui, DT);
      if (paused) drawPause(ctx, ui);
    }
    if (shotScene) {
      if (shotScene.screen === "race") renderRace(ctx, shotScene.race, shotScene.fx, shotScene.view, ui, DT);
    }
  }

  function frame(now) {
    const dt = Math.min(0.1, (now - lastTime) / 1000);
    lastTime = now;
    ui.time += dt;
    initAudio(audio);
    const pressed = drainPressed(input);
    const clicks = drainClicks(input);
    for (const click of clicks) {
      const hit = ui.buttons.find((b) => click.x >= b.x && click.x <= b.x + b.w && click.y >= b.y && click.y <= b.y + b.h);
      if (hit) handleButton(hit.id);
    }
    for (const code of pressed) {
      if (screen === "title") {
        if (code === "Digit1") ui.modeId = "gp";
        if (code === "Digit2") ui.modeId = "tt";
        if (code === "Digit3") ui.modeId = "drift";
        if (code === "Digit4") ui.modeId = "knockout";
        if (code === "Digit5") ui.modeId = "heat";
        if (code === "Enter") handleButton("start");
        if (code === "ArrowLeft") handleButton("track-prev");
        if (code === "ArrowRight") handleButton("track-next");
        if (code === "KeyH") screen = "help";
        if (code === "KeyG") screen = "garage";
      } else if (screen === "race") {
        if (code === "Escape") paused = !paused;
      } else if (screen === "results") {
        if (code === "Enter") handleButton(ui.cupNext ? "cup-next" : "again");
        if (code === "Escape") handleButton("menu");
      } else if (screen === "garage" || screen === "help") {
        if (code === "Escape") screen = "title";
      }
      if (code === "KeyM") audio.muted = !audio.muted;
    }

    if (screen === "race" && race && !paused) {
      accumulator += dt;
      while (accumulator >= DT) {
        accumulator -= DT;
        const drive = driveInput(input, VIEW_W);
        ui.steer = drive.steer;
        stepRace(race, drive);
        handleRaceEvents();
        if (race.phase === "finished") {
          finishRaceFlow();
          break;
        }
      }
      const lapNow = clamp(Math.floor(race.player.progress / race.trackLen) + 1, 1, race.laps);
      setStatus("Lap " + lapNow + " of " + race.laps + ", position " + race.player.position + " of " + race.cars.length + " on " + race.track.name + ".");
    }
    if (ui.banner) {
      ui.banner.t += dt;
      if (ui.banner.t > ui.banner.dur) ui.banner = null;
    }
    ui.popups = ui.popups.filter((p) => (p.t += dt) < 2.2);
    updateEffects(fx, dt, race ? race.weather.id : "day", VIEW_W, VIEW_H);
    updateAudio(audio, screen === "race" ? race : null, dt);
    draw();
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

boot();
