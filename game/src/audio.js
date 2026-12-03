// Synthesized sound: engine, nitro, drift screech, bumps, start lights,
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
    const noiseBuffer = audio.ctx.createBuffer(1, audio.ctx.sampleRate, audio.ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    const noise = audio.ctx.createBufferSource();
    noise.buffer = noiseBuffer;
    noise.loop = true;
    const noiseFilter = audio.ctx.createBiquadFilter();
    noiseFilter.type = "bandpass";
    noiseFilter.frequency.value = 2400;
    audio.noiseGain = audio.ctx.createGain();
    audio.noiseGain.gain.value = 0;
    noise.connect(noiseFilter);
    noiseFilter.connect(audio.noiseGain);
    audio.noiseGain.connect(audio.master);
    noise.start();
  } catch { /* audio is optional */ }
}

function beep(audio, freq, dur, type = "square", gain = 0.16, slide = 0) {
  if (!audio.ctx || audio.muted) return;
  const t = audio.ctx.currentTime;
  const osc = audio.ctx.createOscillator();
  const g = audio.ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  osc.connect(g);
  g.connect(audio.master);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

export function playEvent(audio, type) {
  if (!audio.ctx || audio.muted) return;
  switch (type) {
    case "light": beep(audio, 440, 0.12, "square", 0.14); break;
    case "go": beep(audio, 880, 0.3, "square", 0.2); break;
    case "perfect-launch": beep(audio, 660, 0.12, "square", 0.16); beep(audio, 990, 0.2, "square", 0.16); break;
    case "countdown": beep(audio, 440, 0.12, "square", 0.14); break;
    case "nitro": beep(audio, 300, 0.35, "sawtooth", 0.12, 700); break;
    case "brake-boost": beep(audio, 520, 0.18, "sawtooth", 0.12, 260); break;
    case "apex": beep(audio, 1180, 0.08, "sine", 0.14); break;
    case "bump": beep(audio, 120, 0.15, "triangle", 0.22, -60); break;
    case "scrape": beep(audio, 1900, 0.06, "sawtooth", 0.05, -800); break;
    case "slipstream": beep(audio, 700, 0.2, "sine", 0.06, 200); break;
    case "nearmiss": beep(audio, 990, 0.12, "sine", 0.12); break;
    case "lap": beep(audio, 740, 0.15, "square", 0.14); break;
    case "final-lap": beep(audio, 740, 0.12, "square", 0.16); beep(audio, 988, 0.22, "square", 0.16); break;
    case "drift-bank": beep(audio, 880, 0.14, "triangle", 0.14, 220); break;
    case "eliminate": beep(audio, 220, 0.3, "sawtooth", 0.16, -140); break;
    case "finish": {
      beep(audio, 523, 0.16, "square", 0.16);
      setTimeout(() => beep(audio, 659, 0.16, "square", 0.16), 130);
      setTimeout(() => beep(audio, 784, 0.3, "square", 0.18), 260);
      break;
    }
    case "click": beep(audio, 600, 0.05, "square", 0.08); break;
    case "buy": beep(audio, 1046, 0.12, "triangle", 0.14); break;
    case "denied": beep(audio, 180, 0.15, "square", 0.12); break;
  }
}

const MENU_NOTES = [262, 330, 392, 330, 294, 349, 440, 349];
const RACE_NOTES = [220, 220, 262, 330, 220, 220, 294, 262];

export function updateAudio(audio, race, dt) {
  if (!audio.ctx) return;
  const t = audio.ctx.currentTime;
  if (race && race.phase === "racing") {
    const ratio = Math.min(1.2, race.player.speed / 12000);
    audio.engineOsc.frequency.setTargetAtTime(55 + ratio * 220 + (race.player.nitroActive ? 40 : 0), t, 0.05);
    audio.engineGain.gain.setTargetAtTime(audio.muted ? 0 : 0.05 + ratio * 0.05, t, 0.08);
    audio.engineFilter.frequency.setTargetAtTime(400 + ratio * 1400, t, 0.08);
    audio.noiseGain.gain.setTargetAtTime(race.player.drifting && !audio.muted ? 0.05 : 0, t, 0.05);
    audio.mode = "race";
  } else {
    audio.engineGain.gain.setTargetAtTime(0, t, 0.1);
    audio.noiseGain.gain.setTargetAtTime(0, t, 0.1);
    audio.mode = "menu";
  }
  audio.musicTimer -= dt;
  if (audio.musicTimer <= 0 && !audio.muted) {
    audio.musicTimer = audio.mode === "race" ? 0.24 : 0.42;
    const notes = audio.mode === "race" ? RACE_NOTES : MENU_NOTES;
    beep(audio, notes[audio.musicStep % notes.length], audio.mode === "race" ? 0.16 : 0.3, "triangle", 0.045);
    audio.musicStep++;
  }
}
