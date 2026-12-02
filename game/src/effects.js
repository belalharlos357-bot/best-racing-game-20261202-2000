// Screen-space particles and weather dressing: drift smoke, scrape
// sparks, rain spray, snow, nitro flame licks and speed lines. Purely
// visual: the simulation never reads anything from here.

import { makeRng } from "./random.js";

const MAX_PARTICLES = 420;

export function createEffects(seed) {
  return {
    rng: makeRng(seed || 7),
    particles: [],
    rainDrops: [],
    snowFlakes: [],
    time: 0,
  };
}

function spawn(fx, particle) {
  if (fx.particles.length >= MAX_PARTICLES) fx.particles.shift();
  fx.particles.push(particle);
}

export function emitDriftSmoke(fx, x, y, strength) {
  const rng = fx.rng;
  spawn(fx, {
    kind: "smoke", x: x + (rng() - 0.5) * 26, y: y - rng() * 8,
    vx: (rng() - 0.5) * 60, vy: -30 - rng() * 50,
    life: 0.7 + rng() * 0.6, age: 0, size: 10 + rng() * 16 * strength,
  });
}

export function emitSparks(fx, x, y, count) {
  const rng = fx.rng;
  for (let i = 0; i < count; i++) {
    spawn(fx, {
      kind: "spark", x, y,
      vx: (rng() - 0.5) * 380, vy: -rng() * 220,
      life: 0.25 + rng() * 0.3, age: 0, size: 2 + rng() * 2,
    });
  }
}

export function emitSpray(fx, x, y, strength) {
  const rng = fx.rng;
  spawn(fx, {
    kind: "spray", x: x + (rng() - 0.5) * 40, y,
    vx: (rng() - 0.5) * 90, vy: -60 - rng() * 90 * strength,
    life: 0.4 + rng() * 0.4, age: 0, size: 6 + rng() * 12,
  });
}

export function emitNitroFlame(fx, x, y) {
  const rng = fx.rng;
  spawn(fx, {
    kind: "flame", x: x + (rng() - 0.5) * 10, y,
    vx: (rng() - 0.5) * 30, vy: 120 + rng() * 80,
    life: 0.16 + rng() * 0.12, age: 0, size: 8 + rng() * 10,
  });
}

export function emitConfetti(fx, width) {
  const rng = fx.rng;
  const colors = ["#38e1ff", "#ffb340", "#ff5470", "#7dff8a", "#c9a7ff"];
  for (let i = 0; i < 90; i++) {
    spawn(fx, {
      kind: "confetti", x: rng() * width, y: -20 - rng() * 160,
      vx: (rng() - 0.5) * 60, vy: 90 + rng() * 130,
      life: 2.6 + rng() * 1.6, age: 0, size: 5 + rng() * 6,
      color: colors[Math.floor(rng() * colors.length) % colors.length],
      spin: rng() * 6.28,
    });
  }
}

export function updateEffects(fx, dt, weatherId, width, height) {
  fx.time += dt;
  for (let i = fx.particles.length - 1; i >= 0; i--) {
    const p = fx.particles[i];
    p.age += dt;
    if (p.age >= p.life) {
      fx.particles.splice(i, 1);
      continue;
    }
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    if (p.kind === "smoke" || p.kind === "spray") {
      p.size += 26 * dt;
      p.vy -= 12 * dt;
    }
    if (p.kind === "spark") p.vy += 520 * dt;
    if (p.kind === "confetti") p.spin += dt * 4;
  }
  if (weatherId === "rain") {
    while (fx.rainDrops.length < 130) {
      fx.rainDrops.push({ x: fx.rng() * width, y: fx.rng() * height, speed: 620 + fx.rng() * 420 });
    }
    for (const drop of fx.rainDrops) {
      drop.y += drop.speed * dt;
      drop.x -= drop.speed * 0.18 * dt;
      if (drop.y > height) { drop.y = -12; drop.x = fx.rng() * (width + 120); }
    }
  } else {
    fx.rainDrops.length = 0;
  }
  if (weatherId === "snow") {
    while (fx.snowFlakes.length < 150) {
      fx.snowFlakes.push({ x: fx.rng() * width, y: fx.rng() * height, speed: 55 + fx.rng() * 85, sway: fx.rng() * 6.28, size: 1.6 + fx.rng() * 2.6 });
    }
    for (const flake of fx.snowFlakes) {
      flake.y += flake.speed * dt;
      flake.sway += dt * 1.7;
      flake.x += Math.sin(flake.sway) * 26 * dt;
      if (flake.y > height) { flake.y = -6; flake.x = fx.rng() * width; }
    }
  } else {
    fx.snowFlakes.length = 0;
  }
}

export function drawEffects(ctx, fx, width, height) {
  for (const p of fx.particles) {
    const t = 1 - p.age / p.life;
    if (p.kind === "smoke") {
      ctx.fillStyle = "rgba(225,230,238," + (0.34 * t).toFixed(3) + ")";
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, 6.2832);
      ctx.fill();
    } else if (p.kind === "spray") {
      ctx.fillStyle = "rgba(205,225,240," + (0.30 * t).toFixed(3) + ")";
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, 6.2832);
      ctx.fill();
    } else if (p.kind === "spark") {
      ctx.fillStyle = "rgba(255,196,64," + (0.95 * t).toFixed(3) + ")";
      ctx.fillRect(p.x, p.y, p.size, p.size);
    } else if (p.kind === "flame") {
      ctx.fillStyle = "rgba(84,190,255," + (0.75 * t).toFixed(3) + ")";
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * t, 0, 6.2832);
      ctx.fill();
    } else if (p.kind === "confetti") {
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.spin);
      ctx.fillStyle = p.color;
      ctx.globalAlpha = Math.min(1, t * 2);
      ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
      ctx.restore();
      ctx.globalAlpha = 1;
    }
  }
  if (fx.rainDrops.length > 0) {
    ctx.strokeStyle = "rgba(190,215,235,0.5)";
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    for (const drop of fx.rainDrops) {
      ctx.moveTo(drop.x, drop.y);
      ctx.lineTo(drop.x - 3, drop.y + 13);
    }
    ctx.stroke();
  }
  if (fx.snowFlakes.length > 0) {
    ctx.fillStyle = "rgba(255,255,255,0.85)";
    for (const flake of fx.snowFlakes) {
      ctx.beginPath();
      ctx.arc(flake.x, flake.y, flake.size, 0, 6.2832);
      ctx.fill();
    }
  }
}

// Radial speed lines at the frame edges when the car is truly flying.
export function drawSpeedLines(ctx, width, height, intensity, time) {
  if (intensity <= 0.05) return;
  ctx.save();
  ctx.strokeStyle = "rgba(255,255,255," + (0.11 * intensity).toFixed(3) + ")";
  ctx.lineWidth = 2;
  const cx = width / 2;
  const cy = height * 0.52;
  for (let i = 0; i < 14; i++) {
    const angle = (i / 14) * 6.2832 + Math.sin(time * 3 + i) * 0.05;
    const r0 = 400 + (i % 5) * 40;
    const len = 38 * intensity + (i % 3) * 14;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(angle) * r0, cy + Math.sin(angle) * r0 * 0.62);
    ctx.lineTo(cx + Math.cos(angle) * (r0 + len), cy + Math.sin(angle) * (r0 + len) * 0.62);
    ctx.stroke();
  }
  ctx.restore();
}
