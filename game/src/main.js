// Boot and game flow: profile persistence, the screen state machine,
// the fixed-timestep race loop, cup progression and screenshot staging.

import { clamp, formatTime } from "./random.js";
import { TRACKS, trackById } from "./tracks.js";
import { CARS, carById } from "./cars.js";
import { WEATHERS } from "./weather.js";
import {
  CUPS, UPGRADE_TRACKS, POINTS_TABLE, CREDITS_TABLE,
  freshProfile, evaluateFeats, cupById,
} from "./progression.js";
import { createRace, stepRace, DT } from "./race.js";
import { generateHouseGhost } from "./bot.js";
import { createEffects, updateEffects, emitConfetti } from "./effects.js";
import { createAudio, initAudio, playEvent, updateAudio } from "./audio.js";
import { createInput, drainPressed, drainClicks, driveInput } from "./input.js";
import { VIEW_W, VIEW_H, createView, renderRace } from "./render.js";
import { drawTitle, drawGarage, drawResults, drawPause, drawHelp } from "./screens.js";
import { stageShot, BOT_BESTS } from "./shots.js";

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
const statusLine = document.getElementById("status");
canvas.width = VIEW_W;
canvas.height = VIEW_H;

const PROFILE_KEY = "apex-ghost-gp-v1";

function loadProfile() {
  try {
    const raw = localStorage.getItem(PROFILE_KEY);
    if (!raw) return freshProfile();
    const parsed = JSON.parse(raw);
    const profile = freshProfile();
    for (const key of Object.keys(profile)) {
      if (parsed[key] !== undefined) profile[key] = parsed[key];
    }
    return profile;
  } catch (err) {
    return freshProfile();
  }
}

function saveProfile(profile) {
  try {
    localStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
  } catch (err) {
    // Storage may be unavailable; the game still plays for the session.
  }
}

function bestsDisplay(profile) {
  const bests = { ...BOT_BESTS };
  if (profile.bests.gp) bests.gp = "YOUR BEST P" + profile.bests.gp.position + " · " + formatTime(profile.bests.gp.time) + " · " + profile.bests.gp.track.toUpperCase();
  if (profile.bests.tt) bests.tt = "YOUR BEST " + formatTime(profile.bests.tt.lap) + " " + (profile.bests.tt.medal || "") + " · " + profile.bests.tt.track.toUpperCase();
  if (profile.bests.drift > 0) bests.drift = "YOUR BEST " + profile.bests.drift.toLocaleString("en-US") + " PTS";
  if (profile.bests.knockout) bests.knockout = "YOUR BEST P" + profile.bests.knockout.position + " · KNOCKOUT";
  return bests;
}

// Screenshot mode: stage one honest frame and stop.
const params = new URLSearchParams(location.search);
if (params.has("shot")) {
  const staged = stageShot(params.get("shot"), Number(params.get("seed") || 7));
  staged.ui.time = 1.25;
  const drawStaged = () => {
    if (staged.screen === "title") drawTitle(ctx, staged.ui);
    else if (staged.screen === "results") {
      drawResults(ctx, staged.ui);
      // Confetti falls over the podium.
      const fx = staged.fx;
      for (const p of fx.particles) {
        if (p.kind !== "confetti") continue;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.spin);
        ctx.fillStyle = p.color;
        ctx.globalAlpha = Math.min(1, (1 - p.age / p.life) * 2);
        ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
        ctx.restore();
      }
      ctx.globalAlpha = 1;
    } else {
      renderRace(ctx, staged.race, staged.fx, staged.view, staged.ui, 0.016);
    }
    window.__shotReady = true;
  };
  requestAnimationFrame(() => requestAnimationFrame(drawStaged));
} else {
  boot();
}

function boot() {
  const profile = loadProfile();
  const audio = createAudio();
  const input = createInput(canvas);
  const fx = createEffects(1234);
  const view = createView(1234);
  const ui = {
    buttons: [], mouseX: -10, mouseY: -10, time: 0,
    modeId: "gp",
    trackIdx: Math.max(0, TRACKS.findIndex((t) => t.id === "azure-coast")),
    carIdx: Math.max(0, CARS.findIndex((c) => c.id === profile.carId)),
    weatherId: "day", cupMode: false, cupIdx: 0,
    profile, bests: bestsDisplay(profile),
    banner: null, popups: [], result: null, race: null,
    newFeats: [], creditsEarned: 0, cupInfo: null, cupNext: false,
    garageMessage: "",
  };
  let screen = "title";
  let race = null;
  let finishTimer = -1;
  let accumulator = 0;
  let lastTimestamp = performance.now();
  let statusClock = 0;

  function setBanner(text, sub, color, dur) {
    ui.banner = { text, sub: sub || "", color: color || "#ffffff", t: 0, dur: dur || 2.2 };
  }

  function addPopup(text, color) {
    ui.popups.push({ text, color: color || "#ffd23f", t: 0 });
    if (ui.popups.length > 3) ui.popups.shift();
  }

  function startRace(cupLeg) {
    const car = CARS[ui.carIdx];
    if (!profile.ownedCars.includes(car.id)) {
      ui.garageMessage = car.name + " costs " + car.price.toLocaleString("en-US") + " CR — visit the garage.";
      screen = "garage";
      return;
    }
    profile.carId = car.id;
    let trackId = TRACKS[ui.trackIdx].id;
    let weatherId = ui.weatherId;
    let mode = ui.modeId;
    if (cupLeg) {
      const cup = cupById(profile.cup.cupId);
      const leg = cup.races[profile.cup.idx];
      trackId = leg.track;
      weatherId = leg.weather;
      mode = "gp";
    }
    const options = {
      trackId, weatherId, mode, carId: car.id,
      upgrades: profile.upgrades, seed: (Date.now() % 100000) + 17,
    };
    if (mode === "tt") {
      options.houseGhost = generateHouseGhost(trackId, weatherId, car.id, profile.upgrades, options.seed);
    }
    race = createRace(options);
    ui.race = race;
    view.projReady = false;
    finishTimer = -1;
    ui.banner = null;
    ui.popups = [];
    screen = "race";
    saveProfile(profile);
  }

  function startCup() {
    profile.cup = { cupId: CUPS[ui.cupIdx].id, idx: 0, points: {} };
    startRace(true);
  }

  function settleRace() {
    const result = race.result;
    profile.races++;
    if (result.position === 1 && result.mode !== "tt") profile.wins++;
    if (!profile.tracksRaced.includes(result.trackId)) profile.tracksRaced.push(result.trackId);
    if (!profile.weathersRaced.includes(result.weather)) profile.weathersRaced.push(result.weather);
    if (result.mode === "gp" && (!profile.bests.gp || result.position < profile.bests.gp.position)) {
      profile.bests.gp = { position: result.position, time: result.time, track: race.track.name };
    }
    if (result.mode === "tt" && result.bestLap !== null && (!profile.bests.tt || result.bestLap < profile.bests.tt.lap)) {
      profile.bests.tt = { lap: result.bestLap, track: race.track.name, medal: result.medal };
    }
    if (result.mode === "drift") profile.bests.drift = Math.max(profile.bests.drift, result.stats.driftScore);
    if (result.mode === "knockout" && (!profile.bests.knockout || result.position < profile.bests.knockout.position)) {
      profile.bests.knockout = { position: result.position };
    }
    ui.cupInfo = null;
    ui.cupNext = false;
    if (profile.cup && result.mode === "gp") {
      const cup = cupById(profile.cup.cupId);
      result.standings.forEach((entry, i) => {
        profile.cup.points[entry.name] = (profile.cup.points[entry.name] || 0) + (POINTS_TABLE[i] || 0);
      });
      const table = Object.entries(profile.cup.points).sort((a, b) => b[1] - a[1]);
      const myPos = table.findIndex(([name]) => name === "YOU") + 1;
      ui.cupInfo = cup.name.toUpperCase() + " · RACE " + (profile.cup.idx + 1) + "/4 · YOU P" + myPos + " (" + (profile.cup.points.YOU || 0) + " PTS)";
      if (profile.cup.idx < 3) {
        profile.cup.idx++;
        ui.cupNext = true;
      } else {
        result.cupPosition = myPos;
        result.cupId = cup.id;
        ui.cupInfo = cup.name.toUpperCase() + " FINAL · YOU P" + myPos + " (" + (profile.cup.points.YOU || 0) + " PTS)";
        profile.cup = null;
      }
    }
    const newFeats = evaluateFeats(profile, result);
    ui.newFeats = newFeats;
    ui.creditsEarned = (CREDITS_TABLE[result.position - 1] || 50) + newFeats.length * 40;
    profile.credits += ui.creditsEarned;
    ui.result = result;
    ui.bests = bestsDisplay(profile);
    saveProfile(profile);
    if (result.position <= 3 && result.mode !== "tt") emitConfetti(fx, VIEW_W);
    if (result.mode === "tt" && result.medal === "GOLD") emitConfetti(fx, VIEW_W);
    screen = "results";
  }

  function handleRaceEvents() {
    for (const event of race.events) {
      playEvent(audio, event.type);
      if (event.type === "go") setBanner("GO!", "Beat your ghost from lap 2", "#5dff8a", 1.4);
      else if (event.type === "lap") setBanner("LAP " + event.lap, "Last lap " + formatTime(event.lapTime) + " · best " + formatTime(event.best), "#ffffff", 2.0);
      else if (event.type === "final-lap") setBanner("FINAL LAP", "Bring it home", "#ffd23f", 2.2);
      else if (event.type === "nearmiss") addPopup("NEAR MISS — " + event.name.split(" ")[0] + " +NITRO", "#57e6ff");
      else if (event.type === "drift-bank") addPopup("DRIFT BANKED +" + event.points.toLocaleString("en-US") + " ×" + event.chain, "#ffd23f");
      else if (event.type === "eliminate") addPopup("ELIMINATED: " + event.name.toUpperCase() + " · " + event.remaining + " LEFT", "#ff7d6b");
      else if (event.type === "finish") {
        setBanner(event.position === 1 ? "VICTORY!" : "FINISH P" + event.position, "", event.position === 1 ? "#ffd23f" : "#ffffff", 1.6);
        finishTimer = 1.5;
      }
    }
  }

  function hitButton(click) {
    for (const button of ui.buttons) {
      if (click.x >= button.x && click.x <= button.x + button.w && click.y >= button.y && click.y <= button.y + button.h) {
        return button.id;
      }
    }
    return null;
  }

  function activate(id) {
    playEvent(audio, "click");
    if (id.startsWith("mode-")) ui.modeId = id.slice(5);
    else if (id.startsWith("weather-")) ui.weatherId = id.slice(8);
    else if (id === "cup-toggle") {
      if (ui.cupMode) ui.cupIdx = (ui.cupIdx + 1) % CUPS.length;
      else ui.cupMode = true;
      if (ui.cupIdx === 0 && ui.cupMode && ui._cupCycled) ui.cupMode = false;
      ui._cupCycled = ui.cupMode;
    } else if (id === "car-prev") ui.carIdx = (ui.carIdx + CARS.length - 1) % CARS.length;
    else if (id === "car-next") ui.carIdx = (ui.carIdx + 1) % CARS.length;
    else if (id === "track-prev") { ui.trackIdx = (ui.trackIdx + TRACKS.length - 1) % TRACKS.length; ui.weatherId = TRACKS[ui.trackIdx].weather; }
    else if (id === "track-next") { ui.trackIdx = (ui.trackIdx + 1) % TRACKS.length; ui.weatherId = TRACKS[ui.trackIdx].weather; }
    else if (id === "start") {
      if (ui.cupMode && ui.modeId === "gp") startCup();
      else startRace(false);
    } else if (id === "garage") screen = "garage";
    else if (id === "help") screen = "help";
    else if (id === "back") { screen = "title"; ui.garageMessage = ""; }
    else if (id.startsWith("garage-car-")) {
      const car = carById(id.slice(11));
      ui.carIdx = CARS.findIndex((c) => c.id === car.id);
      if (profile.ownedCars.includes(car.id)) {
        profile.carId = car.id;
        ui.garageMessage = car.name + " selected.";
      } else if (profile.credits >= car.price) {
        profile.credits -= car.price;
        profile.ownedCars.push(car.id);
        profile.carId = car.id;
        ui.garageMessage = car.name + " is yours. " + profile.credits.toLocaleString("en-US") + " CR left.";
        playEvent(audio, "buy");
      } else {
        ui.garageMessage = "Need " + (car.price - profile.credits).toLocaleString("en-US") + " more CR for the " + car.name + ".";
      }
      saveProfile(profile);
    } else if (id.startsWith("buy-")) {
      const track = UPGRADE_TRACKS.find((t) => t.id === id.slice(4));
      const level = profile.upgrades[track.id] || 0;
      if (level < 4 && profile.credits >= track.levels[level].cost) {
        profile.credits -= track.levels[level].cost;
        profile.upgrades[track.id] = level + 1;
        ui.garageMessage = track.name + " level " + (level + 1) + " fitted.";
        playEvent(audio, "buy");
        saveProfile(profile);
      } else if (level < 4) {
        ui.garageMessage = "Need " + (track.levels[level].cost - profile.credits).toLocaleString("en-US") + " more CR.";
      }
    } else if (id === "resume") screen = "race";
    else if (id === "restart") startRace(!!profile.cup);
    else if (id === "quit-title") { screen = "title"; profile.cup = null; saveProfile(profile); }
    else if (id === "rematch") startRace(false);
    else if (id === "next-race") startRace(true);
    else if (id === "title-btn") screen = "title";
  }

  function handleKeys(pressed) {
    for (const code of pressed) {
      if (code === "KeyM") { audio.muted = !audio.muted; continue; }
      if (screen === "title") {
        if (code === "Digit1") ui.modeId = "gp";
        else if (code === "Digit2") ui.modeId = "tt";
        else if (code === "Digit3") ui.modeId = "drift";
        else if (code === "Digit4") ui.modeId = "knockout";
        else if (code === "ArrowLeft") activate("car-prev");
        else if (code === "ArrowRight") activate("car-next");
        else if (code === "ArrowUp") activate("track-prev");
        else if (code === "ArrowDown") activate("track-next");
        else if (code === "Enter") activate("start");
        else if (code === "KeyG") screen = "garage";
        else if (code === "KeyH") screen = "help";
      } else if (screen === "garage" || screen === "help") {
        if (code === "Escape" || code === "Enter") { screen = "title"; ui.garageMessage = ""; }
      } else if (screen === "race") {
        if (code === "KeyP" || code === "Escape") screen = "pause";
        else if (code === "KeyR") startRace(!!profile.cup);
      } else if (screen === "pause") {
        if (code === "KeyP" || code === "Escape" || code === "Enter") screen = "race";
      } else if (screen === "results") {
        if (code === "Enter") activate(ui.cupNext ? "next-race" : "rematch");
        else if (code === "Escape") screen = "title";
      }
    }
  }

  function frame(timestamp) {
    requestAnimationFrame(frame);
    const dt = clamp((timestamp - lastTimestamp) / 1000, 0, 0.1);
    lastTimestamp = timestamp;
    ui.time += dt;
    ui.mouseX = input.mouseX;
    ui.mouseY = input.mouseY;

    const pressed = drainPressed(input);
    if (pressed.length > 0 || input.clicks.length > 0) initAudio(audio);
    handleKeys(pressed);
    for (const click of drainClicks(input)) {
      initAudio(audio);
      const id = hitButton(click);
      if (id) activate(id);
    }

    if (ui.banner) {
      ui.banner.t += dt;
      if (ui.banner.t >= ui.banner.dur) ui.banner = null;
    }
    for (let i = ui.popups.length - 1; i >= 0; i--) {
      ui.popups[i].t += dt;
      if (ui.popups[i].t > 1.6) ui.popups.splice(i, 1);
    }

    if (screen === "race" && race) {
      accumulator += dt;
      let steps = 0;
      while (accumulator >= DT && steps < 5) {
        const driving = driveInput(input, VIEW_W);
        race._lastSteer = driving.steer;
        stepRace(race, driving);
        handleRaceEvents();
        accumulator -= DT;
        steps++;
      }
      if (steps === 5) accumulator = 0;
      updateEffects(fx, dt, race.weather.id, VIEW_W, VIEW_H);
      if (finishTimer > 0) {
        finishTimer -= dt;
        if (finishTimer <= 0) settleRace();
      }
      statusClock += dt;
      if (statusClock > 1) {
        statusClock = 0;
        statusLine.textContent = "Lap " + clamp(Math.floor(race.player.progress / race.trackLen) + 1, 1, race.laps) +
          " of " + race.laps + ", position " + race.player.position + " of 12, speed " +
          Math.round(race.player.speed / 12000 * 315) + " kilometres per hour.";
      }
      renderRace(ctx, race, fx, view, ui, dt);
    } else if (screen === "pause" && race) {
      renderRace(ctx, race, fx, view, ui, 0);
      drawPause(ctx, ui);
    } else if (screen === "title") {
      drawTitle(ctx, ui);
    } else if (screen === "garage") {
      drawGarage(ctx, ui);
    } else if (screen === "help") {
      drawHelp(ctx, ui);
    } else if (screen === "results") {
      updateEffects(fx, dt, race ? race.weather.id : "day", VIEW_W, VIEW_H);
      drawResults(ctx, ui);
      // Confetti over the podium.
      for (const p of fx.particles) {
        if (p.kind !== "confetti") continue;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.spin);
        ctx.fillStyle = p.color;
        ctx.globalAlpha = Math.min(1, (1 - p.age / p.life) * 2);
        ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
        ctx.restore();
      }
      ctx.globalAlpha = 1;
    }
    updateAudio(audio, dt, screen === "race" || screen === "pause" ? race : null);
  }
  requestAnimationFrame(frame);
}
