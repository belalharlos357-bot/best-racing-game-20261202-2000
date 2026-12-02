// Synthesized sound: engine, nitro, drift screech, bumps, countdown,
// fanfares and a small music sequencer. Everything is WebAudio; the game
// is fully playable muted and audio only starts after a user gesture.

export function createAudio() {
  return {
    ctx: null, master: null, engineOsc: null, engineGain: null,
    engineFilter: null, noiseGain: null, muted: false,
    musicTimer: 0, musicStep: 0, mode: "menu",
  };
}

export function initAudio(audio) {
  if (audio.ctx) return;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    audio.ctx = new AC();
    audio.master = audio.ctx.createGain();
    audio.master.gain.value = 0.5;
    audio.master.connect(audio.ctx.destination);
    // Engine: a sawtooth through a lowpass, pitch follows road speed.
    audio.engineOsc = audio.ctx.createOscillator();
    audio.engineOsc.type = "sawtooth";
    audio.engineOsc.frequency.value = 55;
    audio.engineFilter = audio.ctx.createBiquadFilter();
    audio.engineFilter.type = "lowpass";
    audio.engineFilter.frequency.value = 420;
    audio.engineGain = audio.ctx.createGain();
    audio.engineGain.gain.value = 0;
    audio.engineOsc.connect(audio.engineFilter);
    audio.engineFilter.connect(audio.engineGain);
    audio.engineGain.connect(audio.master);
    audio.engineOsc.start();
    // Looping noise for drift screech and weather.
    const len = audio.ctx.sampleRate * 1.5;
    const buffer = audio.ctx.createBuffer(1, len, audio.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const noise = audio.ctx.createBufferSource();
    noise.buffer = buffer;
    noise.loop = true;
    const band = audio.ctx.createBiquadFilter();
    band.type = "bandpass";
    band.frequency.value = 1400;
    band.Q.value = 0.7;
    audio.noiseGain = audio.ctx.createGain();
    audio.noiseGain.gain.value = 0;
    noise.connect(band);
    band.connect(audio.noiseGain);
    audio.noiseGain.connect(audio.master);
    noise.start();
  } catch (err) {
    audio.ctx = null;
  }
}

function tone(audio, freq, dur, type, gain, slideTo, delay) {
  if (!audio.ctx || audio.muted) return;
  const t0 = audio.ctx.currentTime + (delay || 0);
  const osc = audio.ctx.createOscillator();
  const g = audio.ctx.createGain();
  osc.type = type || "square";
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  g.gain.setValueAtTime(gain || 0.12, t0);
  g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  osc.connect(g);
  g.connect(audio.master);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

export function playEvent(audio, type) {
  if (!audio.ctx || audio.muted) return;
  if (type === "countdown") tone(audio, 440, 0.16, "square", 0.14);
  else if (type === "go") tone(audio, 880, 0.4, "square", 0.16);
  else if (type === "lap") { tone(audio, 660, 0.12, "triangle", 0.12); tone(audio, 990, 0.18, "triangle", 0.12, null, 0.1); }
  else if (type === "final-lap") { tone(audio, 784, 0.14, "triangle", 0.14); tone(audio, 1046, 0.22, "triangle", 0.14, null, 0.12); }
  else if (type === "bump") tone(audio, 140, 0.16, "sine", 0.3, 55);
  else if (type === "scrape") tone(audio, 2200, 0.07, "sawtooth", 0.05, 900);
  else if (type === "nearmiss") tone(audio, 1180, 0.12, "sine", 0.1, 1760);
  else if (type === "nitro") tone(audio, 300, 0.35, "sawtooth", 0.08, 1400);
  else if (type === "drift-bank") tone(audio, 1046, 0.1, "triangle", 0.1);
  else if (type === "eliminate") tone(audio, 392, 0.3, "square", 0.12, 196);
  else if (type === "click") tone(audio, 740, 0.05, "square", 0.07);
  else if (type === "buy") { tone(audio, 880, 0.09, "triangle", 0.11); tone(audio, 1318, 0.14, "triangle", 0.11, null, 0.07); }
  else if (type === "finish") {
    const notes = [523, 659, 784, 1046, 784, 1046];
    notes.forEach((freq, i) => tone(audio, freq, 0.22, "triangle", 0.13, null, i * 0.13));
  }
}

const BASS_LINE = [110, 110, 130.8, 110, 98, 98, 146.8, 164.8];
const ARP_LINE = [440, 523.3, 659.3, 523.3, 587.3, 659.3, 783.99, 659.3];

export function updateAudio(audio, dt, race) {
  if (!audio.ctx) return;
  const racing = race && (race.phase === "racing" || race.phase === "countdown");
  if (audio.engineGain) {
    const target = audio.muted || !racing ? 0 : 0.05 + (race.player.speed / 12000) * 0.05;
    audio.engineGain.gain.setTargetAtTime(target, audio.ctx.currentTime, 0.08);
    const rev = race && race.phase === "countdown" ? 0.35 : race ? race.player.speed / 12000 : 0;
    audio.engineOsc.frequency.setTargetAtTime(55 + rev * 215, audio.ctx.currentTime, 0.05);
    audio.engineFilter.frequency.setTargetAtTime(380 + rev * 1500, audio.ctx.currentTime, 0.08);
  }
  if (audio.noiseGain) {
    let noise = 0;
    if (racing && !audio.muted) {
      if (race.player.drifting) noise = 0.11;
      else if (race.player.slipstream) noise = 0.035;
      if (race.weather.id === "rain") noise = Math.max(noise, 0.03);
    }
    audio.noiseGain.gain.setTargetAtTime(noise, audio.ctx.currentTime, 0.06);
  }
  // Music sequencer: eighth notes, menu calm, race driving.
  audio.musicTimer -= dt;
  if (audio.musicTimer <= 0 && !audio.muted) {
    const stepDur = racing ? 0.21 : 0.34;
    audio.musicTimer = stepDur;
    const i = audio.musicStep % 8;
    tone(audio, BASS_LINE[i], stepDur * 0.9, "triangle", racing ? 0.09 : 0.06);
    if (audio.musicStep % 2 === 0) tone(audio, ARP_LINE[i], stepDur * 0.8, "sine", racing ? 0.045 : 0.03);
    audio.musicStep++;
  }
}
