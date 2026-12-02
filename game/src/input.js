// Keyboard and mouse sampling. Driving keys are held-state; menu keys
// and clicks are edge-triggered events the main loop drains each frame.

export function createInput(canvas) {
  const input = {
    keys: {},
    pressed: [],
    mouseX: 0, mouseY: 0, mouseDown: false, clicks: [],
    mouseSteerActive: false,
  };
  const press = (code) => { input.pressed.push(code); };
  window.addEventListener("keydown", (event) => {
    if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(event.code)) event.preventDefault();
    if (!input.keys[event.code]) press(event.code);
    input.keys[event.code] = true;
  });
  window.addEventListener("keyup", (event) => { input.keys[event.code] = false; });
  window.addEventListener("blur", () => { input.keys = {}; input.mouseDown = false; });
  const toCanvas = (event) => {
    const rect = canvas.getBoundingClientRect();
    return {
      x: (event.clientX - rect.left) * (canvas.width / rect.width),
      y: (event.clientY - rect.top) * (canvas.height / rect.height),
    };
  };
  canvas.addEventListener("mousemove", (event) => {
    const point = toCanvas(event);
    input.mouseX = point.x;
    input.mouseY = point.y;
  });
  canvas.addEventListener("mousedown", (event) => {
    const point = toCanvas(event);
    input.mouseX = point.x;
    input.mouseY = point.y;
    input.mouseDown = true;
    input.mouseSteerActive = true;
    input.clicks.push({ x: point.x, y: point.y });
  });
  window.addEventListener("mouseup", () => {
    input.mouseDown = false;
    input.mouseSteerActive = false;
  });
  canvas.addEventListener("touchstart", (event) => {
    const touch = event.touches[0];
    if (touch) {
      const point = toCanvas(touch);
      input.clicks.push({ x: point.x, y: point.y });
    }
  }, { passive: true });
  return input;
}

export function drainPressed(input) {
  const out = input.pressed;
  input.pressed = [];
  return out;
}

export function drainClicks(input) {
  const out = input.clicks;
  input.clicks = [];
  return out;
}

// The driving input for one simulation step. Holding the mouse button
// steers toward the pointer; the keyboard always works.
export function driveInput(input, canvasWidth) {
  const keys = input.keys;
  let steer = 0;
  if (keys.ArrowLeft || keys.KeyA) steer -= 1;
  if (keys.ArrowRight || keys.KeyD) steer += 1;
  if (steer === 0 && input.mouseSteerActive) {
    steer = Math.max(-1, Math.min(1, (input.mouseX - canvasWidth / 2) / 230));
  }
  return {
    steer,
    throttle: !!(keys.ArrowUp || keys.KeyW),
    brake: !!(keys.ArrowDown || keys.KeyS),
    drift: !!(keys.ShiftLeft || keys.ShiftRight || keys.KeyX),
    nitro: !!(keys.Space || keys.KeyZ),
  };
}
