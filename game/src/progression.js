// Persistent progression: 4 cups x 5, 24 parts, 36 feats, 36 medals,
// player profile. Results feed it; screens read it.

export const POINTS_TABLE = [25, 18, 15, 12, 10, 8, 6, 4, 2, 1, 0, 0, 0, 0, 0, 0];
export const CREDITS_TABLE = [900, 650, 500, 380, 300, 240, 190, 150, 120, 90, 70, 60, 50, 45, 40, 35];
export const MEDAL_COUNT = 36; // 12 tracks x gold/silver/bronze

export const CUPS = [
  { id: "ember", name: "Ember Cup", blurb: "Sunshine racing from coast to canyon.",
    races: [
      { track: "azure-coast", weather: "day" }, { track: "sakura-sprint", weather: "dusk" },
      { track: "canyon-sprint", weather: "day" }, { track: "desert-mirage", weather: "dusk" },
      { track: "neon-district", weather: "night" },
    ] },
  { id: "frost", name: "Frost Cup", blurb: "Ice, fog and the long northern night.",
    races: [
      { track: "alpine-pass", weather: "snow" }, { track: "harbor-fog", weather: "fog" },
      { track: "tidewater-loop", weather: "rain" }, { track: "rainforest-loop", weather: "rain" },
      { track: "aurora-finale", weather: "night" },
    ] },
  { id: "tempest", name: "Tempest Cup", blurb: "Every foul sky the calendar owns, back to back.",
    races: [
      { track: "rainforest-loop", weather: "rain" }, { track: "harbor-fog", weather: "fog" },
      { track: "neon-district", weather: "rain" }, { track: "volcano-ridge", weather: "day" },
      { track: "alpine-pass", weather: "snow" },
    ] },
  { id: "apex", name: "Apex Cup", blurb: "The championship decider: five finales in a row.",
    races: [
      { track: "old-town-gp", weather: "day" }, { track: "canyon-sprint", weather: "dusk" },
      { track: "desert-mirage", weather: "day" }, { track: "aurora-finale", weather: "night" },
      { track: "azure-coast", weather: "day" },
    ] },
];

export function cupById(id) {
  for (const cup of CUPS) if (cup.id === id) return cup;
  return CUPS[0];
}

// 24 parts (6x4). Cooling widens the tyre window, cools brakes faster.
export const UPGRADE_TRACKS = [
  { id: "engine", name: "Engine", stat: "Power", levels: [
    { cost: 400, top: 0.012, accel: 0.03 }, { cost: 900, top: 0.012, accel: 0.03 },
    { cost: 1800, top: 0.014, accel: 0.04 }, { cost: 3400, top: 0.016, accel: 0.05 } ] },
  { id: "tires", name: "Tires", stat: "Grip", levels: [
    { cost: 350, grip: 0.02 }, { cost: 800, grip: 0.02 },
    { cost: 1600, grip: 0.025 }, { cost: 3000, grip: 0.03 } ] },
  { id: "nitro", name: "Nitro Kit", stat: "Boost", levels: [
    { cost: 450, nitro: 0.05 }, { cost: 1000, nitro: 0.05 },
    { cost: 1900, nitro: 0.06 }, { cost: 3600, nitro: 0.07 } ] },
  { id: "aero", name: "Aero", stat: "Cornering", levels: [
    { cost: 500, grip: 0.012, top: 0.006 }, { cost: 1100, grip: 0.012, top: 0.006 },
    { cost: 2100, grip: 0.016, top: 0.008 }, { cost: 3900, grip: 0.02, top: 0.01 } ] },
  { id: "brakes", name: "Brakes", stat: "Control", levels: [
    { cost: 300, drift: 0.03, brake: 0.06 }, { cost: 700, drift: 0.03, brake: 0.06 },
    { cost: 1400, drift: 0.04, brake: 0.08 }, { cost: 2700, drift: 0.05, brake: 0.10 } ] },
  { id: "cooling", name: "Cooling", stat: "Heat Window", levels: [
    { cost: 350, cool: 1 }, { cost: 850, cool: 1 },
    { cost: 1700, cool: 1 }, { cost: 3200, cool: 1 } ] },
];

export const UPGRADE_COUNT = UPGRADE_TRACKS.reduce((n, t) => n + t.levels.length, 0);

export function applyUpgrades(car, owned) {
  const stats = {
    top: car.top, accel: car.accel, grip: car.grip,
    drift: car.drift, nitro: car.nitro, brake: 1.0, cool: 0,
  };
  for (const track of UPGRADE_TRACKS) {
    const level = Math.min(owned[track.id] || 0, track.levels.length);
    for (let i = 0; i < level; i++) {
      const fx = track.levels[i];
      if (fx.top) stats.top += fx.top;
      if (fx.accel) stats.accel += fx.accel;
      if (fx.grip) stats.grip += fx.grip;
      if (fx.drift) stats.drift += fx.drift;
      if (fx.nitro) stats.nitro += fx.nitro;
      if (fx.brake) stats.brake += fx.brake;
      if (fx.cool) stats.cool += fx.cool;
    }
  }
  return stats;
}

// 36 feats; the evaluator below is the single place that decides.
export const FEATS = [
  { id: "first-start", name: "Lights Out", desc: "Start your first race" },
  { id: "first-finish", name: "Chequered Flag", desc: "Finish a race" },
  { id: "podium", name: "Champagne", desc: "Finish on the podium" },
  { id: "first-win", name: "Top Step", desc: "Win a Grand Prix" },
  { id: "photo-finish", name: "Photo Finish", desc: "Win by under half a second" },
  { id: "comeback", name: "Comeback Kid", desc: "Gain six places in one race" },
  { id: "clean-race", name: "Clean Sheet", desc: "Finish with no contact" },
  { id: "overtaker", name: "Overtaker", desc: "Pass eight rivals in one race" },
  { id: "slipstream-5", name: "In The Tow", desc: "Ride a slipstream for 5 seconds" },
  { id: "nitro-10", name: "Nitrous Habit", desc: "Fire nitro ten times in a race" },
  { id: "top-speed", name: "300 Club", desc: "Reach 300 km/h" },
  { id: "drift-5k", name: "Drift Apprentice", desc: "Score 5,000 drift points" },
  { id: "drift-15k", name: "Drift King", desc: "Score 15,000 drift points" },
  { id: "chain-5", name: "Chain Reaction", desc: "Reach a x5 drift chain" },
  { id: "gold-medal", name: "Gold Standard", desc: "Beat a Time Trial gold par" },
  { id: "ghost-beater", name: "Ghost Buster", desc: "Beat the house ghost" },
  { id: "ghost-self", name: "Beat Yourself", desc: "Beat your own ghost lap" },
  { id: "knockout-win", name: "Last Car Standing", desc: "Win a Knockout" },
  { id: "cup-champion", name: "Cup Champion", desc: "Win a five-race cup" },
  { id: "cup-podium", name: "Cup Podium", desc: "Finish a cup in the top three" },
  { id: "rain-win", name: "Rain Master", desc: "Win in the rain" },
  { id: "snow-win", name: "Ice Road Royalty", desc: "Win in the snow" },
  { id: "fog-finish", name: "Fog Walker", desc: "Finish a race in fog" },
  { id: "night-win", name: "Night Owl", desc: "Win at night" },
  { id: "all-tracks", name: "Grand Tourist", desc: "Race all twelve circuits" },
  { id: "all-weathers", name: "All-Weather Racer", desc: "Race in all six weathers" },
  { id: "garage-12", name: "Tuner", desc: "Own twelve parts" },
  { id: "garage-24", name: "Master Tuner", desc: "Own all twenty-four parts" },
  { id: "five-wins", name: "Serial Winner", desc: "Win five races" },
  { id: "apex-legend", name: "Apex Legend", desc: "Win the Apex Cup" },
  { id: "window-master", name: "Window Master", desc: "Hold the tyre window 40s in one race" },
  { id: "brake-boost-5", name: "Brake Boost", desc: "Fire five brake boosts in one race" },
  { id: "apex-8", name: "Apex Hunter", desc: "Clip eight apexes in one race" },
  { id: "perfect-launch", name: "Perfect Launch", desc: "Beat the lights out cleanly" },
  { id: "heat-run-win", name: "Heat Merchant", desc: "Win a Heat Run" },
  { id: "photo-win", name: "By A Whisker", desc: "Win a photo finish under 0.2s" },
];

export function medalForLap(track, lapSeconds) {
  if (lapSeconds <= track.gold) return "GOLD";
  if (lapSeconds <= track.silver) return "SILVER";
  if (lapSeconds <= track.bronze) return "BRONZE";
  return "";
}

export function freshProfile() {
  return {
    credits: 1500,
    ownedCars: ["kestrel", "pico"],
    carId: "kestrel",
    upgrades: { engine: 0, tires: 0, nitro: 0, aero: 0, brakes: 0, cooling: 0 },
    feats: [],
    bests: { gp: null, tt: null, drift: 0, knockout: null, heat: 0 },
    tracksRaced: [], weathersRaced: [], wins: 0, races: 0,
    cup: null,
  };
}

// Awards every feat the race + profile earned.
export function evaluateFeats(profile, result) {
  const earned = [];
  const has = (id) => profile.feats.includes(id);
  const award = (id, condition) => {
    if (condition && !has(id)) {
      profile.feats.push(id);
      earned.push(id);
    }
  };
  const stats = result.stats || {};
  award("first-start", profile.races >= 1);
  award("first-finish", result.finished);
  award("podium", result.finished && result.position <= 3);
  award("first-win", result.finished && result.position === 1 && result.mode === "gp");
  award("photo-finish", result.position === 1 && result.marginSeconds !== null && result.marginSeconds < 0.5);
  award("comeback", (stats.placesGained || 0) >= 6);
  award("clean-race", result.finished && (stats.collisions || 0) === 0);
  award("overtaker", (stats.overtakes || 0) >= 8);
  award("slipstream-5", (stats.slipstreamSeconds || 0) >= 5);
  award("nitro-10", (stats.nitroUses || 0) >= 10);
  award("top-speed", (stats.topSpeedKmh || 0) >= 300);
  award("drift-5k", (stats.driftScore || 0) >= 5000);
  award("drift-15k", (stats.driftScore || 0) >= 15000);
  award("chain-5", (stats.maxChain || 0) >= 5);
  award("gold-medal", result.medal === "GOLD");
  award("ghost-beater", result.beatHouseGhost === true);
  award("ghost-self", result.beatOwnGhost === true);
  award("knockout-win", result.mode === "knockout" && result.position === 1);
  award("cup-champion", result.cupPosition === 1);
  award("cup-podium", result.cupPosition !== null && result.cupPosition <= 3);
  award("rain-win", result.weather === "rain" && result.position === 1);
  award("snow-win", result.weather === "snow" && result.position === 1);
  award("fog-finish", result.weather === "fog" && result.finished);
  award("night-win", result.weather === "night" && result.position === 1);
  award("all-tracks", profile.tracksRaced.length >= 12);
  award("all-weathers", profile.weathersRaced.length >= 6);
  const ownedUpgrades = Object.values(profile.upgrades).reduce((a, b) => a + b, 0);
  award("garage-12", ownedUpgrades >= 12);
  award("garage-24", ownedUpgrades >= 24);
  award("five-wins", profile.wins >= 5);
  award("apex-legend", result.cupId === "apex" && result.cupPosition === 1);
  award("window-master", (stats.windowSeconds || 0) >= 40);
  award("brake-boost-5", (stats.brakeBoosts || 0) >= 5);
  award("apex-8", (stats.apexHits || 0) >= 8);
  award("perfect-launch", result.launchQuality === "PERFECT");
  award("heat-run-win", result.mode === "heat" && result.position === 1);
  award("photo-win", result.position === 1 && result.marginSeconds !== null && result.marginSeconds < 0.2);
  return earned;
}
