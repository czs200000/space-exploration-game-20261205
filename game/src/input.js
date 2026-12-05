// Keyboard and mouse input: WASD/arrows thrust, Space brakes, E scans,
// click sets an autopilot waypoint (or scans a body in range), P pauses.

export function createInput() {
  return {
    up: false,
    down: false,
    left: false,
    right: false,
    brake: false,
    waypoint: null, // { x, y } in sector coordinates, or null
    scanPressed: false, // consumed by main.js each frame
    pausePressed: false,
    restartPressed: false,
  };
}

const KEYMAP = {
  KeyW: 'up',
  ArrowUp: 'up',
  KeyS: 'down',
  ArrowDown: 'down',
  KeyA: 'left',
  ArrowLeft: 'left',
  KeyD: 'right',
  ArrowRight: 'right',
  Space: 'brake',
};

export function bindInput(input, canvas, toSector) {
  window.addEventListener('keydown', (e) => {
    if (e.code === 'KeyE') {
      input.scanPressed = true;
      e.preventDefault();
      return;
    }
    if (e.code === 'KeyP') {
      input.pausePressed = true;
      return;
    }
    if (e.code === 'KeyR') {
      input.restartPressed = true;
      return;
    }
    const field = KEYMAP[e.code];
    if (field) {
      input[field] = true;
      e.preventDefault();
    }
  });
  window.addEventListener('keyup', (e) => {
    const field = KEYMAP[e.code];
    if (field) input[field] = false;
  });
  // Click the map: set a waypoint the autopilot burns toward.
  canvas.addEventListener('mousedown', (e) => {
    const rect = canvas.getBoundingClientRect();
    const px = (e.clientX - rect.left) * (canvas.width / rect.width);
    const py = (e.clientY - rect.top) * (canvas.height / rect.height);
    input.waypoint = toSector(px, py);
  });
  // Losing focus must not leave a key stuck on.
  window.addEventListener('blur', () => {
    input.up = input.down = input.left = input.right = input.brake = false;
  });
}
