// APEX GHOST GP effects: drift smoke, contact sparks, nitro flames, rain and
// snow particles, speed lines and floating score text. Screen-space
// particles fed by race events; purely cosmetic, never feeds the sim.

import { VIEW_HEIGHT, VIEW_WIDTH } from './config.js';
import { createRandom } from './random.js';

export function createEffects(seed) {
  return {
    rng: createRandom(seed * 31 + 7),
    smoke: [], sparks: [], flames: [], rain: [], floats: [],
    shake: 0, flash: 0, clock: 0,
  };
}

function spawn(effects, list, particle) {
  list.push(particle);
  if (list.length > 420) list.splice(0, list.length - 420);
}

export function applyEvent(effects, event) {
  if (event.type === 'contact' || event.type === 'crash') {
    effects.shake = Math.max(effects.shake, event.type === 'crash' ? 0.5 : 0.3);
    for (let i = 0; i < 14; i++) {
      spawn(effects, effects.sparks, {
        x: VIEW_WIDTH / 2 + effects.rng.range(-70, 70), y: VIEW_HEIGHT - 150 + effects.rng.range(-20, 20),
        vx: effects.rng.range(-260, 260), vy: effects.rng.range(-240, 40), life: effects.rng.range(0.25, 0.6),
      });
    }
  }
  if (event.type === 'nearMiss') {
    effects.floats.push({ text: 'NEAR MISS +' + event.points, x: VIEW_WIDTH / 2, y: 300, life: 1.3, color: '#ffd23f' });
  }
  if (event.type === 'slipstream') {
    effects.floats.push({ text: 'SLIPSTREAM!', x: VIEW_WIDTH / 2, y: 340, life: 1.1, color: '#7df9ff' });
  }
  if (event.type === 'feat') {
    effects.floats.push({ text: 'FEAT: ' + event.name, x: VIEW_WIDTH / 2, y: 210, life: 2.2, color: '#b8e62e' });
  }
  if (event.type === 'go') effects.flash = 0.35;
  if (event.type === 'finish') effects.flash = 0.6;
}

export function emitDrivingEffects(effects, hud, dt) {
  effects.clock += dt;
  if (hud && hud.drifting) {
    for (let i = 0; i < 3; i++) {
      const side = effects.rng.chance(0.5) ? -1 : 1;
      spawn(effects, effects.smoke, {
        x: VIEW_WIDTH / 2 + side * effects.rng.range(58, 104), y: VIEW_HEIGHT - 54 + effects.rng.range(-6, 8),
        vx: effects.rng.range(-30, 30), vy: effects.rng.range(-8, 30),
        r: effects.rng.range(8, 17), life: effects.rng.range(0.5, 1.1),
      });
    }
  }
  if (hud && hud.nitroActive) {
    spawn(effects, effects.flames, {
      x: VIEW_WIDTH / 2 + effects.rng.range(-52, 52), y: VIEW_HEIGHT - 44,
      vx: effects.rng.range(-16, 16), vy: effects.rng.range(120, 230),
      r: effects.rng.range(4, 7), life: effects.rng.range(0.16, 0.32),
    });
  }
}

export function updateEffects(effects, dt, conditionId) {
  effects.shake = Math.max(0, effects.shake - dt * 1.6);
  effects.flash = Math.max(0, effects.flash - dt * 1.8);
  const step = (list, gravity) => {
    for (let i = list.length - 1; i >= 0; i--) {
      const p = list[i];
      p.life -= dt;
      if (p.life <= 0) { list.splice(i, 1); continue; }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += gravity * dt;
      if (p.r) p.r += dt * 16;
    }
  };
  step(effects.smoke, -30);
  step(effects.sparks, 620);
  step(effects.flames, 60);
  for (let i = effects.floats.length - 1; i >= 0; i--) {
    const f = effects.floats[i];
    f.life -= dt;
    f.y -= dt * 26;
    if (f.life <= 0) effects.floats.splice(i, 1);
  }
  if (conditionId === 'rain' || conditionId === 'snow') {
    const rate = conditionId === 'rain' ? 260 : 90;
    const want = Math.floor(rate * dt) + (effects.rng.chance(rate * dt % 1) ? 1 : 0);
    for (let i = 0; i < want; i++) {
      spawn(effects, effects.rain, {
        x: effects.rng.range(-60, VIEW_WIDTH + 60), y: -12,
        vx: conditionId === 'rain' ? -150 : effects.rng.range(-30, 30),
        vy: conditionId === 'rain' ? effects.rng.range(620, 900) : effects.rng.range(60, 140),
        life: 2.4, snow: conditionId === 'snow',
      });
    }
  }
  for (let i = effects.rain.length - 1; i >= 0; i--) {
    const p = effects.rain[i];
    p.life -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    if (p.y > VIEW_HEIGHT + 16 || p.life <= 0) effects.rain.splice(i, 1);
  }
}

export function drawEffects(ctx, effects) {
  ctx.save();
  for (const p of effects.smoke) {
    ctx.globalAlpha = Math.min(0.4, p.life * 0.4);
    ctx.fillStyle = '#cfd6dd';
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  for (const p of effects.flames) {
    ctx.globalAlpha = Math.min(0.85, p.life * 3);
    ctx.fillStyle = p.r > 11 ? '#ff8c1a' : '#ffd23f';
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.strokeStyle = '#ffe66d';
  ctx.lineWidth = 2;
  for (const p of effects.sparks) {
    ctx.globalAlpha = Math.min(1, p.life * 2.4);
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(p.x - p.vx * 0.03, p.y - p.vy * 0.03);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  for (const p of effects.rain) {
    if (p.snow) {
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      ctx.beginPath();
      ctx.arc(p.x, p.y, 2.2, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.strokeStyle = 'rgba(170,205,255,0.5)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(p.x + 7, p.y + 22);
      ctx.stroke();
    }
  }
  ctx.textAlign = 'center';
  for (const f of effects.floats) {
    ctx.globalAlpha = Math.min(1, f.life);
    ctx.font = 'bold 26px system-ui, sans-serif';
    ctx.fillStyle = f.color;
    ctx.strokeStyle = 'rgba(0,0,0,0.55)';
    ctx.lineWidth = 4;
    ctx.strokeText(f.text, f.x, f.y);
    ctx.fillText(f.text, f.x, f.y);
  }
  ctx.globalAlpha = 1;
  if (effects.flash > 0) {
    ctx.fillStyle = 'rgba(255,255,255,' + (effects.flash * 0.5).toFixed(3) + ')';
    ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
  }
  ctx.restore();
}
