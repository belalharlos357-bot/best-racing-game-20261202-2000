export function createAudio() { return { ctx: null, master: null, engineOsc: null, engineGain: null,
  engineFilter: null, noiseGain: null, muted: false, musicTimer: 0, musicStep: 0, mode: "menu" }; }
export function initAudio(audio) { if (audio.ctx) return; try {
  const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return; audio.ctx = new AC();
  audio.master = audio.ctx.createGain(); audio.master.gain.value = .5; audio.master.connect(audio.ctx.destination);
  audio.engineOsc = audio.ctx.createOscillator(); audio.engineOsc.type = "sawtooth";
  audio.engineOsc.frequency.value = 55; audio.engineFilter = audio.ctx.createBiquadFilter();
  audio.engineFilter.type = "lowpass"; audio.engineFilter.frequency.value = 420;
  audio.engineGain = audio.ctx.createGain(); audio.engineGain.gain.value = 0;
  audio.engineOsc.connect(audio.engineFilter); audio.engineFilter.connect(audio.engineGain);
  audio.engineGain.connect(audio.master); audio.engineOsc.start();
  const noiseBuffer = audio.ctx.createBuffer(1, audio.ctx.sampleRate, audio.ctx.sampleRate);
  const data = noiseBuffer.getChannelData(0); for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  const noise = audio.ctx.createBufferSource(); noise.buffer = noiseBuffer; noise.loop = true;
  const noiseFilter = audio.ctx.createBiquadFilter(); noiseFilter.type = "bandpass";
  noiseFilter.frequency.value = 2400; audio.noiseGain = audio.ctx.createGain(); audio.noiseGain.gain.value = 0;
  noise.connect(noiseFilter); noiseFilter.connect(audio.noiseGain); audio.noiseGain.connect(audio.master);
  noise.start(); } catch {} }
function beep(audio, freq, dur, type = "square", gain = .16, slide = 0) {
 if (!audio.ctx || audio.muted) return; const t = audio.ctx.currentTime; const osc = audio.ctx.createOscillator();
 const g = audio.ctx.createGain(); osc.type = type; osc.frequency.setValueAtTime(freq, t);
 if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
 g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(.001, t + dur); osc.connect(g);
 g.connect(audio.master); osc.start(t); osc.stop(t + dur + .02); }
const EV = { light: [440, .12, "square", .14], countdown: [440, .12, "square", .14], go: [880, .3, "square", .2],
 "perfect-launch": [660, .12, "square", .16, 0, [990, .2, "square", .16]], nitro: [300, .35, "sawtooth", .12, 700],
 "brake-boost": [520, .18, "sawtooth", .12, 260], "ember-burn": [240, .4, "sawtooth", .13, 900],
 "ember-overheat": [160, .35, "square", .16, -90], apex: [1180, .08, "sine", .14],
 "golden-apex": [1320, .12, "sine", .16, 0, [1760, .18, "sine", .12]], "gold-corner": [880, .14, "triangle", .16, 440],
 bump: [120, .15, "triangle", .22, -60], scrape: [1900, .06, "sawtooth", .05, -800], slipstream: [700, .2, "sine", .06, 200],
 nearmiss: [990, .12, "sine", .12], lap: [740, .15, "square", .14], "final-lap": [740, .12, "square", .16, 0, [988, .22, "square", .16]],
 "drift-bank": [880, .14, "triangle", .14, 220], eliminate: [220, .3, "sawtooth", .16, -140],
 sector: [1046, .1, "sine", .12, 180], click: [600, .05, "square", .08], buy: [1046, .12, "triangle", .14], denied: [180, .15, "square", .12] };
export function playEvent(audio, type) { if (!audio.ctx || audio.muted) return;
 if (type === "finish") { beep(audio, 523, .16, "square", .16); setTimeout(() => beep(audio, 659, .16, "square", .16), 130);
  setTimeout(() => beep(audio, 784, .3, "square", .18), 260); return; }
 const e = EV[type]; if (!e) return;
 beep(audio, e[0], e[1], e[2], e[3], e[4] || 0);
 if (e[5]) beep(audio, e[5][0], e[5][1], e[5][2], e[5][3]); }
const MENU_NOTES = [262, 330, 392, 330, 294, 349, 440, 349];
const RACE_NOTES = [220, 220, 262, 330, 220, 220, 294, 262]; export function updateAudio(audio, race, dt) {
 if (!audio.ctx) return; const t = audio.ctx.currentTime; if (race && race.phase === "racing") {
  const ratio = Math.min(1.2, race.player.speed / 12000);
  audio.engineOsc.frequency.setTargetAtTime(55 + ratio * 220 + (race.player.nitroActive ? 40 : 0), t, .05);
  audio.engineGain.gain.setTargetAtTime(audio.muted ? 0 : .05 + ratio * .05, t, .08);
  audio.engineFilter.frequency.setTargetAtTime(400 + ratio * 1400, t, .08);
  audio.noiseGain.gain.setTargetAtTime(race.player.drifting && !audio.muted ? .05 : 0, t, .05); audio.mode = "race"; } else {
  audio.engineGain.gain.setTargetAtTime(0, t, .1); audio.noiseGain.gain.setTargetAtTime(0, t, .1); audio.mode = "menu"; }
 audio.musicTimer -= dt; if (audio.musicTimer <= 0 && !audio.muted) { audio.musicTimer = audio.mode === "race" ? .24 : .42;
  const notes = audio.mode === "race" ? RACE_NOTES : MENU_NOTES;
  beep(audio, notes[audio.musicStep % notes.length], audio.mode === "race" ? .16 : .3, "triangle", .045); audio.musicStep++; } }
