// APEX GHOST GP headless bot test. Drives the pure simulation with the bot
// pilot across all four modes, all eight tracks and the cup flow, and
// asserts every count the submission title claims: 8 tracks, 8 cars, a
// 12-car grid, 4 modes, 4 cups, 20 upgrades, 30 feats, 6 conditions, plus
// ghost recording, slipstream, drift economy and determinism.

import {
  CONDITIONS, CUPS, FEATS, MEDALS, MODES, SIM_STEP, UPGRADE_LEVELS, UPGRADES,
  medalForLap, upgradeStats,
} from '../game/src/config.js';
import { CARS, RIVALS } from '../game/src/cars.js';
import { TRACK_COUNT, getTrack } from '../game/src/tracks.js';
import { idleInput } from '../game/src/input.js';
import {
  SCREEN_RESULTS, SCREEN_TITLE, buyUpgrade, createProfile, createWorld,
  hashState, pilotInput, pilotOpts, raceHud, startRace, stepWorld,
} from '../game/src/world.js';

let passed = 0;
let failed = 0;
const failures = [];

function check(name, condition, detail) {
  if (condition) {
    passed += 1;
    console.log('PASS ' + name + (detail ? ' — ' + detail : ''));
  } else {
    failed += 1;
    failures.push(name);
    console.log('FAIL ' + name + (detail ? ' — ' + detail : ''));
  }
}

function pilotFrame(world) {
  const frame = idleInput();
  const race = world.race;
  if (!race) return frame;
  const drive = pilotInput(race.track, race.player, race.rivals, 0.85, pilotOpts(race));
  frame.steer = drive.steer;
  frame.throttle = drive.throttle;
  frame.brake = drive.brake;
  frame.drift = drive.drift;
  frame.nitro = drive.nitro;
  return frame;
}

function runRace(world, maxSeconds) {
  const steps = Math.round(maxSeconds / SIM_STEP);
  for (let i = 0; i < steps; i++) {
    stepWorld(world, pilotFrame(world), SIM_STEP);
    if (world.screen === SCREEN_RESULTS) break;
  }
  return world.results;
}

// ---- Title counts -------------------------------------------------------
check('tracks = 8', TRACK_COUNT === 8, String(TRACK_COUNT));
check('cars = 8', CARS.length === 8, String(CARS.length));
check('rivals = 11 (12-car grid)', RIVALS.length === 11, String(RIVALS.length));
check('modes = 4', MODES.length === 4, MODES.map((m) => m.id).join(','));
check('cups = 4 x 4 races', CUPS.length === 4 && CUPS.every((c) => c.races.length === 4));
check('upgrades = 20 levels', UPGRADE_LEVELS === 20 && UPGRADES.length === 4);
check('feats = 30', FEATS.length === 30, String(FEATS.length));
check('conditions = 6', CONDITIONS.length === 6, CONDITIONS.map((c) => c.id).join(','));
check('medals = 3 tiers', MEDALS.length === 3);
check('every track has segments + minimap + par', (() => {
  for (let i = 0; i < TRACK_COUNT; i++) {
    const t = getTrack(i);
    if (t.segments.length < 240 || t.minimap.length !== t.segments.length || !(t.par > 20)) return false;
  }
  return true;
})());

// ---- Grand Prix yardstick ----------------------------------------------
function runGp(seed, upgrades, trackIdx, conditionId) {
  const profile = createProfile();
  profile.carIdx = 3;
  if (upgrades) profile.upgrades = upgrades;
  const world = createWorld(seed, profile);
  startRace(world, { mode: 'gp', trackIdx, conditionId });
  const results = runRace(world, 320);
  return { world, results };
}

const gp = runGp(42, null, 0, 'day');
check('GP completes to results', !!gp.results, gp.results ? 'P' + gp.results.summary.position : 'no results');
if (gp.results) {
  const s = gp.results.summary;
  check('GP bot finishes top 6 (stock car)', s.position <= 6, 'P' + s.position + ' of 12');
  check('GP best lap recorded', s.bestLap > 20 && s.bestLap < 120, s.bestLap.toFixed(1) + 's');
  check('GP ghost recorded from lap 1', !!(gp.world.race && gp.world.race.ghost && gp.world.race.ghost.samples.length > 100),
    gp.world.race && gp.world.race.ghost ? gp.world.race.ghost.samples.length + ' samples' : 'none');
  check('GP overtakes happen', gp.world.race.player.overtakes >= 3, String(gp.world.race.player.overtakes));
  check('GP drift points scored', s.driftPoints > 0, String(s.driftPoints));
  check('GP coins paid', s.coins > 0 && gp.world.profile.coins > 250, '+' + s.coins);
  check('GP standings cover 12 cars', gp.results.standings.length === 12);
  check('first_race feat earned', s.featsEarned.includes('first_race'), s.featsEarned.join(','));
  console.log('INFO GP seed42: P' + s.position + ' bestLap ' + s.bestLap.toFixed(2) + 's raceTime ' + s.raceTime.toFixed(1)
    + 's drift ' + s.driftPoints + ' slip ' + s.slipstreams + ' contacts ' + s.contacts
    + ' topSpeed ' + Math.round(gp.world.race.player.topSpeedKmh) + 'km/h');
}

const gpUpgraded = runGp(42, { engine: 5, tires: 5, nitro: 5, aero: 5 }, 0, 'day');
if (gpUpgraded.results && gp.results) {
  check('upgraded car laps faster than stock',
    gpUpgraded.results.summary.bestLap < gp.results.summary.bestLap,
    gpUpgraded.results.summary.bestLap.toFixed(2) + 's vs ' + gp.results.summary.bestLap.toFixed(2) + 's');
  check('upgraded car finishes no worse',
    gpUpgraded.results.summary.position <= gp.results.summary.position,
    'P' + gpUpgraded.results.summary.position + ' vs P' + gp.results.summary.position);
}

// ---- Time Trial + ghost -------------------------------------------------
const ttProfile = createProfile();
ttProfile.carIdx = 3;
const ttWorld = createWorld(7, ttProfile);
startRace(ttWorld, { mode: 'tt', trackIdx: 0, conditionId: 'day' });
check('TT house ghost generated', !!(ttWorld.race.ghost && ttWorld.race.ghost.samples.length > 100),
  ttWorld.race.ghost ? 'ghost lap ' + ttWorld.race.ghost.lapTime.toFixed(2) + 's' : 'none');
const ttResults = runRace(ttWorld, 320);
check('TT completes', !!ttResults);
if (ttResults) {
  const s = ttResults.summary;
  check('TT medal computed', s.medal !== null || s.bestLap > getTrack(0).par * 1.16,
    'best ' + s.bestLap.toFixed(2) + 's par ' + getTrack(0).par + ' medal ' + s.medal);
  console.log('INFO TT: best ' + s.bestLap.toFixed(2) + 's ghost ' + ttWorld.race.ghost.lapTime.toFixed(2)
    + 's ghostBeaten ' + s.ghostBeaten + ' medal ' + s.medal);
}

// ---- Drift Attack --------------------------------------------------------
const driftWorld = createWorld(11, createProfile());
startRace(driftWorld, { mode: 'drift', trackIdx: 4, conditionId: 'night' });
const driftResults = runRace(driftWorld, 200);
check('Drift Attack completes', !!driftResults);
if (driftResults) {
  const s = driftResults.summary;
  check('Drift score is substantial', s.driftScore > 2500, String(s.driftScore));
  check('Drift chain reached x3+', s.maxChain >= 3, 'x' + s.maxChain);
  console.log('INFO Drift: score ' + s.driftScore + ' nearMisses ' + s.nearMisses + ' chain x' + s.maxChain);
}

// ---- Knockout ------------------------------------------------------------
const koProfile = createProfile();
koProfile.carIdx = 3;
const koWorld = createWorld(13, koProfile);
startRace(koWorld, { mode: 'ko', trackIdx: 1, conditionId: 'day' });
const koResults = runRace(koWorld, 420);
check('Knockout completes', !!koResults);
if (koResults) {
  const eliminated = koResults.standings.filter((e) => e.eliminated).length;
  check('Knockout eliminated cars', eliminated >= 3, eliminated + ' eliminated, player P' + koResults.summary.position);
  console.log('INFO KO: P' + koResults.summary.position + ' eliminated ' + eliminated + ' alive ' + koWorld.race.aliveCount);
}

// ---- Cup flow -------------------------------------------------------------
const cupProfile = createProfile();
cupProfile.carIdx = 3;
const cupWorld = createWorld(21, cupProfile);
cupWorld.cupIdx = 0;
cupWorld.cup = { cupIdx: 0, raceIdx: 0, points: {} };
startRace(cupWorld, { mode: 'gp', trackIdx: CUPS[0].races[0].track, conditionId: CUPS[0].races[0].condition, cupRace: 0 });
const cupResults = runRace(cupWorld, 320);
check('Cup race 1 completes with standings', !!(cupResults && cupResults.cupStandings && cupResults.cupStandings.length >= 2));
if (cupResults && cupResults.cupStandings) {
  const totalPoints = cupResults.cupStandings.reduce((a, e) => a + e.points, 0);
  check('Cup points banked', totalPoints > 100, String(totalPoints));
  const next = idleInput();
  next.startPressed = true;
  stepWorld(cupWorld, next, SIM_STEP);
  check('Cup advances to race 2', cupWorld.screen === 'race' && cupWorld.cup.raceIdx === 1
    && cupWorld.race.track.index === CUPS[0].races[1].track,
    'track ' + (cupWorld.race ? cupWorld.race.track.name : 'none'));
}

// ---- Garage ---------------------------------------------------------------
const garageWorld = createWorld(5, createProfile());
garageWorld.profile.coins = 1000;
const before = upgradeStats(garageWorld.profile.upgrades).topSpeed;
check('buyUpgrade succeeds with coins', buyUpgrade(garageWorld, 'engine') === true);
check('upgrade raises top speed stat', upgradeStats(garageWorld.profile.upgrades).topSpeed > before);
garageWorld.profile.coins = 10;
check('buyUpgrade refused when broke', buyUpgrade(garageWorld, 'engine') === false);
garageWorld.profile.upgrades.engine = 5;
garageWorld.profile.coins = 99999;
check('buyUpgrade refused when maxed', buyUpgrade(garageWorld, 'engine') === false);

// ---- Physics units ---------------------------------------------------------
function soloRun(trackIdx, conditionId, seconds, tweak) {
  const world = createWorld(99, createProfile());
  startRace(world, { mode: 'tt', trackIdx, conditionId });
  world.race.phase = 'racing';
  world.race.countdown = 0;
  const steps = Math.round(seconds / SIM_STEP);
  for (let i = 0; i < steps; i++) {
    const frame = pilotFrame(world);
    if (tweak) tweak(world, frame, i);
    stepWorld(world, frame, SIM_STEP);
    if (world.screen === SCREEN_RESULTS) break;
  }
  return world;
}

const dayLap = soloRun(2, 'day', 140);
const rainLap = soloRun(2, 'rain', 140);
check('rain lap slower than day lap',
  rainLap.race.player.bestLap > dayLap.race.player.bestLap,
  'rain ' + rainLap.race.player.bestLap.toFixed(1) + 's vs day ' + dayLap.race.player.bestLap.toFixed(1) + 's');

const slipWorld = createWorld(31, createProfile());
startRace(slipWorld, { mode: 'gp', trackIdx: 0, conditionId: 'day' });
slipWorld.race.phase = 'racing';
const rival0 = slipWorld.race.rivals[0];
rival0.distance = slipWorld.race.player.distance + 900;
rival0.x = 0;
rival0.speed = 9000;
slipWorld.race.player.speed = 9500;
slipWorld.race.player.x = 0;
let slipSeen = false;
for (let i = 0; i < 60 * 6; i++) {
  const frame = idleInput();
  frame.throttle = true;
  frame.steer = Math.max(-1, Math.min(1, (rival0.x - slipWorld.race.player.x) * 3));
  rival0.distance = slipWorld.race.player.distance + 900;
  rival0.speed = slipWorld.race.player.speed;
  stepWorld(slipWorld, frame, SIM_STEP);
  if (slipWorld.race.player.slipActive) slipSeen = true;
}
check('slipstream engages behind a rival', slipSeen && slipWorld.race.player.slipstreams >= 1,
  'slipstreams ' + slipWorld.race.player.slipstreams);

const driftCharge = createWorld(33, createProfile());
startRace(driftCharge, { mode: 'tt', trackIdx: 0, conditionId: 'day' });
driftCharge.race.phase = 'racing';
driftCharge.race.player.nitro = 5;
for (let i = 0; i < 60 * 45; i++) {
  const frame = pilotFrame(driftCharge);
  frame.nitro = false;
  stepWorld(driftCharge, frame, SIM_STEP);
}
check('driving charges nitro (drift/slip economy)', driftCharge.race.player.nitro > 5,
  'nitro ' + driftCharge.race.player.nitro.toFixed(0));

// ---- Every track is lap-able (par calibration data) ------------------------
console.log('INFO track laps (bot, stock Comet, day):');
for (let i = 0; i < TRACK_COUNT; i++) {
  const w = soloRun(i, 'day', 200);
  const lap = w.race.player.bestLap;
  const track = getTrack(i);
  check('track lap-able: ' + track.name, lap > 15 && lap < 160, lap.toFixed(2) + 's (par ' + track.par + ')');
  console.log('INFO   ' + track.name + ': bot ' + lap.toFixed(2) + 's par ' + track.par
    + ' medal ' + medalForLap(track, lap) + ' segments ' + track.segments.length);
}

// ---- Determinism ------------------------------------------------------------
function hashAt(seed, seconds) {
  const world = createWorld(seed, createProfile());
  startRace(world, { mode: 'gp', trackIdx: 0, conditionId: 'day' });
  const steps = Math.round(seconds / SIM_STEP);
  for (let i = 0; i < steps; i++) stepWorld(world, pilotFrame(world), SIM_STEP);
  return hashState(world);
}
const h1 = hashAt(42, 40);
const h2 = hashAt(42, 40);
check('deterministic replay (same seed, same hash)', h1 === h2, h1 + ' vs ' + h2);
const h3 = hashAt(43, 40);
check('different seed diverges', h1 !== h3, h1 + ' vs ' + h3);

// ---- HUD sanity ---------------------------------------------------------------
const hudWorld = createWorld(42, createProfile());
startRace(hudWorld, { mode: 'gp', trackIdx: 0, conditionId: 'day' });
for (let i = 0; i < 60 * 20; i++) stepWorld(hudWorld, pilotFrame(hudWorld), SIM_STEP);
const hud = raceHud(hudWorld);
check('HUD exposes lap/position/speed', hud.lap >= 1 && hud.position >= 1 && hud.position <= 12 && hud.speedKmh > 0,
  'lap ' + hud.lap + '/' + hud.lapsTotal + ' pos ' + hud.position + ' ' + hud.speedKmh + 'km/h');
check('title screen reachable', (() => {
  const w = createWorld(1, createProfile());
  return w.screen === SCREEN_TITLE;
})());

console.log('');
console.log(passed + ' passed, ' + failed + ' failed');
if (failed > 0) {
  console.log('FAILURES: ' + failures.join(' | '));
  process.exitCode = 1;
}
