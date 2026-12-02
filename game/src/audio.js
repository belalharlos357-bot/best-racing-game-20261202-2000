// APEX GHOST GP audio: WebAudio engine hum pitched by speed, wind, drift
// screech, nitro whoosh and event stingers. Everything is synthesized; the
// game ships no audio files and stays silent until the first interaction.

export function createAudio() {
  return {
    ctx: null, master: null, engine: null, engineGain: null, wind: null, windGain: null,
    driftGain: null, muted: false, started: false,
  };
}

function noiseBuffer(ctx) {
  const buffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  return buffer;
}

export function ensureAudio(audio) {
  if (audio.started || typeof window === 'undefined' || !window.AudioContext) return;
  try {
    const ctx = new window.AudioContext();
    audio.ctx = ctx;
    audio.master = ctx.createGain();
    audio.master.gain.value = audio.muted ? 0 : 0.5;
    audio.master.connect(ctx.destination);
    const noise = noiseBuffer(ctx);
    // Engine: two detuned saws through a lowpass, pitch follows speed.
    audio.engine = ctx.createOscillator();
    audio.engine.type = 'sawtooth';
    audio.engine.frequency.value = 55;
    const engineFilter = ctx.createBiquadFilter();
    engineFilter.type = 'lowpass';
    engineFilter.frequency.value = 620;
    audio.engineGain = ctx.createGain();
    audio.engineGain.gain.value = 0;
    audio.engine.connect(engineFilter);
    engineFilter.connect(audio.engineGain);
    audio.engineGain.connect(audio.master);
    audio.engine.start();
    // Wind: filtered noise, gain follows speed.
    const windSource = ctx.createBufferSource();
    windSource.buffer = noise;
    windSource.loop = true;
    const windFilter = ctx.createBiquadFilter();
    windFilter.type = 'bandpass';
    windFilter.frequency.value = 900;
    audio.windGain = ctx.createGain();
    audio.windGain.gain.value = 0;
    windSource.connect(windFilter);
    windFilter.connect(audio.windGain);
    audio.windGain.connect(audio.master);
    windSource.start();
    // Drift screech: high band noise.
    const driftSource = ctx.createBufferSource();
    driftSource.buffer = noise;
    driftSource.loop = true;
    driftSource.playbackRate.value = 1.7;
    const driftFilter = ctx.createBiquadFilter();
    driftFilter.type = 'bandpass';
    driftFilter.frequency.value = 2400;
    driftFilter.Q.value = 6;
    audio.driftGain = ctx.createGain();
    audio.driftGain.gain.value = 0;
    driftSource.connect(driftFilter);
    driftFilter.connect(audio.driftGain);
    audio.driftGain.connect(audio.master);
    driftSource.start();
    audio.noise = noise;
    audio.started = true;
  } catch (err) {
    audio.started = false;
  }
}

export function toggleMute(audio) {
  audio.muted = !audio.muted;
  if (audio.master) audio.master.gain.value = audio.muted ? 0 : 0.5;
}

export function updateDrivingAudio(audio, hud, racing) {
  if (!audio.started) return;
  const t = audio.ctx.currentTime;
  const speedPct = hud ? hud.speedKmh / 300 : 0;
  const engineOn = racing && hud;
  audio.engine.frequency.setTargetAtTime(52 + speedPct * 210 + (hud && hud.nitroActive ? 26 : 0), t, 0.06);
  audio.engineGain.gain.setTargetAtTime(engineOn ? 0.05 + speedPct * 0.075 : 0, t, 0.09);
  audio.windGain.gain.setTargetAtTime(engineOn ? speedPct * speedPct * 0.16 : 0, t, 0.12);
  audio.driftGain.gain.setTargetAtTime(engineOn && hud.drifting ? 0.05 : 0, t, 0.05);
}

function blip(audio, freq, seconds, type, gain, delay) {
  if (!audio.started) return;
  const ctx = audio.ctx;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  const start = ctx.currentTime + (delay || 0);
  osc.type = type || 'square';
  osc.frequency.value = freq;
  g.gain.setValueAtTime(gain || 0.12, start);
  g.gain.exponentialRampToValueAtTime(0.001, start + seconds);
  osc.connect(g);
  g.connect(audio.master);
  osc.start(start);
  osc.stop(start + seconds + 0.02);
}

function thud(audio) {
  if (!audio.started) return;
  const ctx = audio.ctx;
  const source = ctx.createBufferSource();
  source.buffer = audio.noise;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 240;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.3, ctx.currentTime);
  g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.22);
  source.connect(filter);
  filter.connect(g);
  g.connect(audio.master);
  source.start();
  source.stop(ctx.currentTime + 0.25);
}

export function playEventSound(audio, event) {
  if (!audio.started) return;
  switch (event.type) {
    case 'countBeep': blip(audio, 440, 0.16, 'square', 0.14); break;
    case 'go': blip(audio, 880, 0.34, 'square', 0.16); break;
    case 'lap': blip(audio, 660, 0.12, 'triangle', 0.12); blip(audio, 990, 0.16, 'triangle', 0.12, 0.09); break;
    case 'finalLap': blip(audio, 523, 0.12, 'triangle', 0.13); blip(audio, 659, 0.12, 'triangle', 0.13, 0.1); blip(audio, 784, 0.2, 'triangle', 0.13, 0.2); break;
    case 'finish':
      [523, 659, 784, 1047].forEach((f, i) => blip(audio, f, 0.22, 'triangle', 0.14, i * 0.11));
      break;
    case 'contact': thud(audio); break;
    case 'crash': thud(audio); blip(audio, 130, 0.3, 'sawtooth', 0.12); break;
    case 'slipstream': blip(audio, 1180, 0.18, 'sine', 0.1); break;
    case 'nearMiss': blip(audio, 1560, 0.1, 'sine', 0.1); break;
    case 'elim': blip(audio, 392, 0.16, 'square', 0.12); blip(audio, 262, 0.26, 'square', 0.12, 0.13); break;
    case 'feat': blip(audio, 1047, 0.14, 'triangle', 0.12); blip(audio, 1319, 0.2, 'triangle', 0.12, 0.1); break;
    case 'upgrade': blip(audio, 784, 0.12, 'triangle', 0.12); blip(audio, 1175, 0.18, 'triangle', 0.12, 0.09); break;
    case 'ui': blip(audio, 740, 0.05, 'square', 0.05); break;
    default: break;
  }
}
