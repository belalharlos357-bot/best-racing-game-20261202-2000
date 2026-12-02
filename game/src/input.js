// APEX GHOST GP input: keyboard driving (arrows/WASD, Space nitro, Shift
// drift), menu navigation edges and mouse clicks mapped by main.js through
// the renderer's hit regions. One-shot actions are edge-triggered.

const KEY_EDGES = {
  Enter: 'start', KeyR: 'restart', KeyP: 'pause', Escape: 'back', KeyM: 'mute',
  KeyG: 'garage', KeyB: 'buy', KeyH: 'help', ArrowUp: 'rowUp', KeyW: 'rowUp', ArrowDown: 'rowDown',
  KeyS: 'rowDown', ArrowLeft: 'valLeft', KeyA: 'valLeft', ArrowRight: 'valRight', KeyD: 'valRight',
  Digit1: 0, Digit2: 1, Digit3: 2, Digit4: 3,
};

function freshEdges() {
  return {
    start: false, restart: false, pause: false, back: false, mute: false,
    garage: false, buy: false, help: false, rowUp: false, rowDown: false,
    valLeft: false, valRight: false, modePick: -1,
  };
}

export function createInput(canvas, toLogical) {
  const input = {
    keys: new Set(), edges: freshEdges(), interacted: false,
    click: null, mouseX: 640, mouseY: 360,
  };
  window.addEventListener('keydown', (event) => {
    input.interacted = true;
    const code = event.code;
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(code)) event.preventDefault();
    if (event.repeat) return;
    input.keys.add(code);
    const edge = KEY_EDGES[code];
    if (typeof edge === 'number') input.edges.modePick = edge;
    else if (edge) input.edges[edge] = true;
  });
  window.addEventListener('keyup', (event) => input.keys.delete(event.code));
  window.addEventListener('blur', () => input.keys.clear());
  canvas.addEventListener('mousemove', (event) => {
    const point = toLogical(event.clientX, event.clientY);
    input.mouseX = point.x;
    input.mouseY = point.y;
  });
  canvas.addEventListener('mousedown', (event) => {
    input.interacted = true;
    if (event.button === 0) input.click = toLogical(event.clientX, event.clientY);
  });
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());
  return input;
}

export function readInput(input) {
  const keys = input.keys;
  let steer = 0;
  if (keys.has('KeyA') || keys.has('ArrowLeft')) steer -= 1;
  if (keys.has('KeyD') || keys.has('ArrowRight')) steer += 1;
  const e = input.edges;
  const frame = {
    steer,
    throttle: keys.has('KeyW') || keys.has('ArrowUp'),
    brake: keys.has('KeyS') || keys.has('ArrowDown'),
    drift: keys.has('ShiftLeft') || keys.has('ShiftRight') || keys.has('KeyC'),
    nitro: keys.has('Space') || keys.has('KeyX'),
    startPressed: e.start, restartPressed: e.restart, pausePressed: e.pause || e.back,
    backPressed: e.back, mutePressed: e.mute, garagePressed: e.garage, buyPressed: e.buy,
    helpPressed: e.help, setRow: -1, garageRowPick: -1,
    rowDelta: (e.rowDown ? 1 : 0) - (e.rowUp ? 1 : 0),
    valueDelta: (e.valRight ? 1 : 0) - (e.valLeft ? 1 : 0),
    modePick: e.modePick, click: input.click, interacted: input.interacted,
    mouseX: input.mouseX, mouseY: input.mouseY,
  };
  input.edges = freshEdges();
  input.click = null;
  return frame;
}

export function idleInput() {
  return {
    steer: 0, throttle: false, brake: false, drift: false, nitro: false,
    startPressed: false, restartPressed: false, pausePressed: false,
    backPressed: false, mutePressed: false, garagePressed: false, buyPressed: false,
    helpPressed: false, setRow: -1, garageRowPick: -1,
    rowDelta: 0, valueDelta: 0, modePick: -1, click: null, interacted: false,
    mouseX: 640, mouseY: 360,
  };
}
