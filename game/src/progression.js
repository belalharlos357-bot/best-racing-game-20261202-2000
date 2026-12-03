export const POINTS_TABLE = [25, 18, 15, 12, 10, 8, 6, 4, 2, 1, 0, 0, 0, 0, 0, 0];
export const CREDITS_TABLE = [900, 650, 500, 380, 300, 240, 190, 150, 120, 90, 70, 60, 50, 45, 40, 35];
export const MEDAL_COUNT = 36; import { tierById } from "./cars.js"; export const CUPS = [
 { id: "ember", name: "Ember Cup", blurb: "Coast to canyon.", races: [
   { track: "azure-coast", weather: "day" }, { track: "sakura-sprint", weather: "dusk" },
   { track: "canyon-sprint", weather: "day" }, { track: "desert-mirage", weather: "dusk" }, { track: "neon-district", weather: "night" }, ] },
 { id: "frost", name: "Frost Cup", blurb: "Ice, fog, long night.", races: [
   { track: "alpine-pass", weather: "snow" }, { track: "harbor-fog", weather: "fog" },
   { track: "tidewater-loop", weather: "rain" }, { track: "rainforest-loop", weather: "rain" }, { track: "aurora-finale", weather: "night" },
  ] }, { id: "tempest", name: "Tempest Cup", blurb: "Every foul sky, back to back.", races: [
   { track: "rainforest-loop", weather: "rain" }, { track: "harbor-fog", weather: "fog" },
   { track: "neon-district", weather: "rain" }, { track: "volcano-ridge", weather: "day" }, { track: "alpine-pass", weather: "snow" }, ] },
 { id: "apex", name: "Apex Cup", blurb: "Five finales in a row.", races: [
   { track: "old-town-gp", weather: "day" }, { track: "canyon-sprint", weather: "dusk" },
   { track: "desert-mirage", weather: "day" }, { track: "aurora-finale", weather: "night" }, { track: "azure-coast", weather: "day" }, ] },
]; export function cupById(id) { for (const cup of CUPS) if (cup.id === id) return cup; return CUPS[0]; }
export const UPGRADE_TRACKS = [
 { id: "engine", name: "Engine", stat: "Power", levels: [
  { cost: 400, top: 0.012, accel: 0.03 }, { cost: 900, top: 0.012, accel: 0.03 },
  { cost: 1800, top: 0.014, accel: 0.04 }, { cost: 3400, top: 0.016, accel: 0.05 } ] }, { id: "tires", name: "Tires", stat: "Grip", levels: [
  { cost: 350, grip: 0.02 }, { cost: 800, grip: 0.02 }, { cost: 1600, grip: 0.025 }, { cost: 3000, grip: 0.03 } ] },
 { id: "nitro", name: "Nitro Kit", stat: "Boost", levels: [
  { cost: 450, nitro: 0.05 }, { cost: 1000, nitro: 0.05 }, { cost: 1900, nitro: 0.06 }, { cost: 3600, nitro: 0.07 } ] },
 { id: "aero", name: "Aero", stat: "Cornering", levels: [
  { cost: 500, grip: 0.012, top: 0.006 }, { cost: 1100, grip: 0.012, top: 0.006 },
  { cost: 2100, grip: 0.016, top: 0.008 }, { cost: 3900, grip: 0.02, top: 0.01 } ] }, { id: "brakes", name: "Brakes", stat: "Control", levels: [
  { cost: 300, drift: 0.03, brake: 0.06 }, { cost: 700, drift: 0.03, brake: 0.06 },
  { cost: 1400, drift: 0.04, brake: 0.08 }, { cost: 2700, drift: 0.05, brake: 0.10 } ] },
 { id: "cooling", name: "Cooling", stat: "Heat Window", levels: [
  { cost: 350, cool: 1 }, { cost: 850, cool: 1 }, { cost: 1700, cool: 1 }, { cost: 3200, cool: 1 } ] },
]; export const UPGRADE_COUNT = UPGRADE_TRACKS.reduce((n, t) => n + t.levels.length, 0); export function applyUpgrades(car, owned) {
 const tier = tierById(car.tier); const stats = { top: car.top, accel: car.accel, grip: car.grip,
  drift: car.drift * tier.driftRec, nitro: car.nitro, brake: 1.0, cool: 0, steer: tier.steer, burnMul: tier.burn, tier: tier.id,
 }; for (const track of UPGRADE_TRACKS) { const level = Math.min(owned[track.id] || 0, track.levels.length); for (let i = 0; i < level; i++) {
   const fx = track.levels[i]; if (fx.top) stats.top += fx.top; if (fx.accel) stats.accel += fx.accel;
   if (fx.grip) stats.grip += fx.grip; if (fx.drift) stats.drift += fx.drift; if (fx.nitro) stats.nitro += fx.nitro;
   if (fx.brake) stats.brake += fx.brake; if (fx.cool) stats.cool += fx.cool; }
 }
 return stats; }
// Feat rows: id, name, desc.
export const FEATS = [
 ["first-start", "Lights Out", "Start your first race"], ["first-finish", "Chequered Flag", "Finish a race"],
 ["podium", "Champagne", "Finish on the podium"], ["first-win", "Top Step", "Win a Grand Prix"],
 ["photo-finish", "Photo Finish", "Win by <0.5s"], ["comeback", "Comeback Kid", "Gain 6 places"],
 ["clean-race", "Clean Sheet", "No contact"], ["overtaker", "Overtaker", "Pass 8 rivals"],
 ["slipstream-5", "In The Tow", "Slipstream 5s"], ["ember-bank", "Ember Banker", "Bank 50 embers"],
 ["top-speed", "300 Club", "Reach 300 km/h"], ["drift-5k", "Drift Apprentice", "Drift 5,000"],
 ["drift-15k", "Drift King", "Drift 15,000"], ["brake-line-8", "Line Discipline", "8 brake-line hits"],
 ["gold-medal", "Gold Standard", "Beat a gold par"], ["ghost-beater", "Ghost Buster", "Beat the house ghost"],
 ["ghost-self", "Beat Yourself", "Beat your own ghost lap"], ["knockout-win", "Last Car Standing", "Win a Knockout"],
 ["cup-champion", "Cup Champion", "Win a cup"], ["cup-podium", "Cup Podium", "Cup top three"],
 ["rain-win", "Rain Master", "Win in the rain"], ["snow-win", "Ice Road Royalty", "Win in the snow"],
 ["fog-finish", "Fog Walker", "Finish a race in fog"], ["night-win", "Night Owl", "Win at night"],
 ["all-tracks", "Grand Tourist", "Race 12 circuits"], ["all-weathers", "All-Weather Racer", "Race 6 weathers"],
 ["tow-pass-3", "Tow Chain", "3 tow passes"], ["garage-24", "Master Tuner", "Own 24 parts"],
 ["beam-brake-8", "Beam Rider", "8 beam brake hits"], ["apex-legend", "Apex Legend", "Win the Apex Cup"],
 ["brake-line-16", "Brake Point Master", "16 brake-line hits"], ["chain-burn", "Burn The Chain", "Burn chain x3"],
 ["apex-chain", "Apex Chain", "Chain of five"], ["perfect-launch", "Perfect Launch", "Beat the lights out cleanly"],
 ["heat-run-win", "Heat Merchant", "Win a Heat Run"], ["photo-win", "By A Whisker", "Photo win <0.2s"],
].map(([id, name, desc]) => ({ id, name, desc })); export function medalForLap(track, lapSeconds) { if (lapSeconds <= track.gold) return "GOLD"; if (lapSeconds <= track.silver) return "SILVER";
 if (lapSeconds <= track.bronze) return "BRONZE"; return ""; }
export function freshProfile() { return { credits: 1500, ownedCars: ["kestrel", "pico"], carId: "kestrel",
  upgrades: { engine: 0, tires: 0, nitro: 0, aero: 0, brakes: 0, cooling: 0 }, feats: [],
  bests: { gp: null, tt: null, drift: 0, knockout: null, heat: 0 }, tracksRaced: [], weathersRaced: [], wins: 0, races: 0, cup: null, }; }
export function evaluateFeats(profile, result) {
 const earned = []; const has = (id) => profile.feats.includes(id); const award = (id, condition) => { if (condition && !has(id)) {
   profile.feats.push(id); earned.push(id); }
 }; const stats = result.stats || {}; award("first-start", profile.races >= 1);
 award("first-finish", result.finished); award("podium", result.finished && result.position <= 3);
 award("first-win", result.finished && result.position === 1 && result.mode === "gp");
 award("photo-finish", result.position === 1 && result.marginSeconds !== null && result.marginSeconds < 0.5);
 award("comeback", (stats.placesGained || 0) >= 6); award("clean-race", result.finished && (stats.collisions || 0) === 0);
 award("overtaker", (stats.overtakes || 0) >= 8); award("slipstream-5", (stats.slipstreamSeconds || 0) >= 5);
 award("ember-bank", (stats.emberPeak || 0) >= 50); award("top-speed", (stats.topSpeedKmh || 0) >= 300);
 award("drift-5k", (stats.driftScore || 0) >= 5000); award("drift-15k", (stats.driftScore || 0) >= 15000);
 award("brake-line-8", (stats.brakeLineHits || 0) >= 8); award("gold-medal", result.medal === "GOLD");
 award("ghost-beater", result.beatHouseGhost === true); award("ghost-self", result.beatOwnGhost === true);
 award("knockout-win", result.mode === "knockout" && result.position === 1); award("cup-champion", result.cupPosition === 1);
 award("cup-podium", result.cupPosition !== null && result.cupPosition <= 3);
 award("rain-win", result.weather === "rain" && result.position === 1); award("snow-win", result.weather === "snow" && result.position === 1);
 award("fog-finish", result.weather === "fog" && result.finished); award("night-win", result.weather === "night" && result.position === 1);
 award("all-tracks", profile.tracksRaced.length >= 12); award("all-weathers", profile.weathersRaced.length >= 6);
 const ownedUpgrades = Object.values(profile.upgrades).reduce((a, b) => a + b, 0);
 award("tow-pass-3", (stats.towPasses || 0) >= 3); award("garage-24", ownedUpgrades >= 24);
 award("beam-brake-8", (stats.beamBrakeHits || 0) >= 8); award("apex-legend", result.cupId === "apex" && result.cupPosition === 1);
 award("brake-line-16", (stats.brakeLineHits || 0) >= 16); award("chain-burn", (stats.chainBurns || 0) >= 3);
 award("apex-chain", (stats.chainPeak || 0) >= 5); award("perfect-launch", result.launchQuality === "PERFECT");
 award("heat-run-win", result.mode === "heat" && result.position === 1);
 award("photo-win", result.position === 1 && result.marginSeconds !== null && result.marginSeconds < 0.2); return earned; }
