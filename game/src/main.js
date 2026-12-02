// APEX GHOST GP entry: canvas boot, fixed-timestep loop, profile persistence
// (coins, garage upgrades, career stats, best laps), mouse hit mapping and
// the ?shot= staging hook used for the hand-in screenshots.

import { SIM_STEP, VIEW_HEIGHT, VIEW_WIDTH } from './config.js';
import { createAudio, ensureAudio, playEventSound, toggleMute, updateDrivingAudio } from './audio.js';
import { applyEvent, createEffects, emitDrivingEffects, updateEffects } from './effects.js';
import { createInput, idleInput, readInput } from './input.js';
import { drawFrame, hitTest } from './render.js';
import { stageShot } from './shots.js';
import { SCREEN_RACE, SCREEN_RESULTS, SCREEN_TITLE, createProfile, createWorld, raceHud, stepWorld } from './world.js';

const PROFILE_KEY = 'apex-ghost-gp-profile-v1';

function readProfile() {
  const profile = createProfile();
  try {
    const parsed = JSON.parse(window.localStorage.getItem(PROFILE_KEY) || '{}');
    if (parsed && typeof parsed === 'object') {
      profile.coins = Math.max(0, parsed.coins | 0);
      profile.carIdx = Math.max(0, Math.min(7, parsed.carIdx | 0));
      if (parsed.upgrades) {
        for (const id of Object.keys(profile.upgrades)) {
          profile.upgrades[id] = Math.max(0, Math.min(5, parsed.upgrades[id] | 0));
        }
      }
      if (parsed.stats) profile.stats = { ...profile.stats, ...parsed.stats };
      profile.modeBests = parsed.modeBests || null;
    }
  } catch (err) { /* storage unavailable: play without persistence */ }
  return profile;
}

function writeProfile(world) {
  try {
    window.localStorage.setItem(PROFILE_KEY, JSON.stringify({
      coins: world.profile.coins,
      carIdx: world.profile.carIdx,
      upgrades: world.profile.upgrades,
      stats: world.profile.stats,
      modeBests: world.modeBests,
    }));
  } catch (err) { /* ignore */ }
}

function parseQuery() {
  const params = new URLSearchParams(window.location.search);
  const seedRaw = parseInt(params.get('seed') || '7', 10);
  return { shot: params.get('shot') || '', seed: Number.isFinite(seedRaw) ? seedRaw : 7 };
}

function fitCanvas(canvas) {
  const scale = Math.min(window.innerWidth / VIEW_WIDTH, window.innerHeight / VIEW_HEIGHT);
  canvas.style.width = Math.floor(VIEW_WIDTH * scale) + 'px';
  canvas.style.height = Math.floor(VIEW_HEIGHT * scale) + 'px';
}

function applyClick(world, frame) {
  if (!frame.click) return;
  const action = hitTest(world, frame.click.x, frame.click.y);
  if (!action) return;
  if (action.type === 'mode') frame.modePick = action.index;
  else if (action.type === 'row') { frame.setRow = action.index; frame.valueDelta = action.delta; }
  else if (action.type === 'start' || action.type === 'next') frame.startPressed = true;
  else if (action.type === 'garage' || action.type === 'garageClose') frame.garagePressed = true;
  else if (action.type === 'garageRow') frame.garageRowPick = action.index;
  else if (action.type === 'help') frame.helpPressed = true;
  else if (action.type === 'retry') frame.restartPressed = true;
  else if (action.type === 'title') frame.backPressed = true;
}

function boot() {
  const canvas = document.getElementById('game');
  const status = document.getElementById('status');
  const ctx = canvas.getContext('2d');
  canvas.width = VIEW_WIDTH;
  canvas.height = VIEW_HEIGHT;
  fitCanvas(canvas);
  window.addEventListener('resize', () => fitCanvas(canvas));
  const { shot, seed } = parseQuery();
  const audio = createAudio();

  function toLogical(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((clientX - rect.left) / rect.width) * VIEW_WIDTH,
      y: ((clientY - rect.top) / rect.height) * VIEW_HEIGHT,
    };
  }

  if (shot) {
    const staged = stageShot(shot, seed);
    if (staged) {
      drawFrame(ctx, staged.world, staged.fx, { clock: staged.clock, muted: false, input: staged.input });
      status.textContent = 'APEX GHOST GP staged scene: ' + shot;
      return;
    }
  }

  const profile = readProfile();
  const world = createWorld(seed, profile);
  if (profile.modeBests) world.modeBests = { ...world.modeBests, ...profile.modeBests };
  const fx = createEffects(seed);
  const input = createInput(canvas, toLogical);
  let clock = 0;
  let accumulator = 0;
  let lastTimestamp = performance.now();
  let announced = '';
  let lastInput = idleInput();

  function announce() {
    let key = world.screen;
    if (world.screen === SCREEN_RACE && world.race) {
      const hud = raceHud(world);
      key += ':' + hud.lap + ':' + hud.position + ':' + hud.phase;
    }
    if (key === announced) return;
    announced = key;
    if (world.screen === SCREEN_TITLE) {
      status.textContent = 'APEX GHOST GP title. Choose a mode, track and car, then press Enter to race.';
    } else if (world.screen === SCREEN_RESULTS && world.results) {
      status.textContent = 'Race finished in position ' + world.results.summary.position + '. Press Enter to continue.';
    } else if (world.race) {
      const hud = raceHud(world);
      status.textContent = 'Lap ' + hud.lap + ' of ' + hud.lapsTotal + ', position ' + hud.position + ', ' + hud.speedKmh + ' kilometres per hour.';
    }
  }

  function frame(timestamp) {
    const realDt = Math.min(0.1, (timestamp - lastTimestamp) / 1000);
    lastTimestamp = timestamp;
    clock += realDt;
    const frameInput = readInput(input);
    applyClick(world, frameInput);
    lastInput = frameInput;
    if (frameInput.interacted) ensureAudio(audio);
    if (frameInput.mutePressed) toggleMute(audio);
    accumulator += realDt;
    let firstStep = true;
    while (accumulator >= SIM_STEP) {
      const stepInput = firstStep ? frameInput : {
        ...frameInput,
        startPressed: false, restartPressed: false, pausePressed: false, backPressed: false,
        mutePressed: false, garagePressed: false, buyPressed: false, helpPressed: false,
        rowDelta: 0, valueDelta: 0, modePick: -1, setRow: -1, garageRowPick: -1, click: null,
      };
      firstStep = false;
      const events = stepWorld(world, stepInput, SIM_STEP);
      for (const event of events) {
        applyEvent(fx, event);
        playEventSound(audio, event);
        if (event.type === 'results' || event.type === 'upgrade') writeProfile(world);
      }
      accumulator -= SIM_STEP;
    }
    const hud = world.race ? raceHud(world) : null;
    emitDrivingEffects(fx, hud, realDt);
    updateEffects(fx, realDt, world.race ? world.race.condition.id : 'day');
    updateDrivingAudio(audio, hud, world.screen === SCREEN_RACE && !world.paused);
    drawFrame(ctx, world, fx, { clock, muted: audio.muted, input: lastInput });
    announce();
    window.requestAnimationFrame(frame);
  }
  window.requestAnimationFrame(frame);
}

boot();
