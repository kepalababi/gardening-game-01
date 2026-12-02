// Keyboard and pointer input. One-shot key presses (start, pause, end day, tool
// picks) are queued as bit flags and taken once by the loop, so a press between two
// frames is never lost and never counted twice. Pointer clicks are queued with
// their canvas position; while the button is held, moves keep coming so the
// watering can can paint across the beds.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_END_DAY = 4;
export const ACTION_TOOL_RADISH = 8;
export const ACTION_TOOL_CARROT = 16;
export const ACTION_TOOL_TOMATO = 32;
export const ACTION_TOOL_PUMPKIN = 64;
export const ACTION_TOOL_WATER = 128;
export const ACTION_TOOL_HOE = 256;
export const ACTION_TOOL_HARVEST = 512;

const CONFIRM = new Set(['Space', 'Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);
const END_DAY = new Set(['KeyN']);
const TOOL_KEYS = new Map([
  ['Digit1', ACTION_TOOL_RADISH],
  ['Digit2', ACTION_TOOL_CARROT],
  ['Digit3', ACTION_TOOL_TOMATO],
  ['Digit4', ACTION_TOOL_PUMPKIN],
  ['KeyW', ACTION_TOOL_WATER],
  ['KeyX', ACTION_TOOL_HOE],
  ['KeyH', ACTION_TOOL_HARVEST],
]);

export function createInput(target) {
  let actions = 0;
  let pos = { x: 0, y: 0 };
  let down = false;
  const clicks = [];

  function notePosition(event) {
    const rect = target.getBoundingClientRect();
    pos = { x: event.clientX - rect.left, y: event.clientY - rect.top };
  }

  window.addEventListener('keydown', (event) => {
    if (CONFIRM.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CONFIRM;
    } else if (PAUSE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
    } else if (END_DAY.has(event.code)) {
      if (!event.repeat) actions |= ACTION_END_DAY;
    } else if (TOOL_KEYS.has(event.code)) {
      if (!event.repeat) actions |= TOOL_KEYS.get(event.code);
    } else return;
    event.preventDefault();
  });
  window.addEventListener('blur', () => {
    down = false;
  });

  target.addEventListener('pointerdown', (event) => {
    notePosition(event);
    down = true;
    clicks.push({ x: pos.x, y: pos.y });
    target.setPointerCapture?.(event.pointerId);
  });
  target.addEventListener('pointermove', (event) => {
    notePosition(event);
  });
  target.addEventListener('pointerup', () => {
    down = false;
  });
  target.addEventListener('pointercancel', () => {
    down = false;
  });

  return {
    /** The pointer's position in canvas CSS pixels, and whether it is held down. */
    pointer() {
      return { x: pos.x, y: pos.y, down };
    },
    /** Clicks since the last call, each {x, y} in canvas CSS pixels. */
    takeClicks() {
      const taken = clicks.splice(0, clicks.length);
      return taken;
    },
    /** The one-shot key presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}
