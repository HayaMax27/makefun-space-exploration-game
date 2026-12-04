// Keyboard and mouse: WASD/arrows thrust, E survey/dock, Q scan, F buy fuel,
// R repair, P pause, M mute, R restart after a run ends, Enter/click confirm.
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_SURVEY = 4;
export const ACTION_SCAN = 8;
export const ACTION_BUY_FUEL = 16;
export const ACTION_REPAIR = 32;
export const ACTION_RESTART = 64;
export const ACTION_MUTE = 128;

const KEY_ACTIONS = {
  Enter: ACTION_CONFIRM,
  Space: ACTION_CONFIRM,
  KeyE: ACTION_SURVEY,
  KeyQ: ACTION_SCAN,
  KeyF: ACTION_BUY_FUEL,
  KeyR: ACTION_REPAIR,
  KeyP: ACTION_PAUSE,
  KeyM: ACTION_MUTE,
};

export function createInput(canvas) {
  const held = new Set();
  const pressed = new Set();
  let pointerX = 0;
  let pointerY = 0;
  let pointerDown = false;

  function onKeyDown(event) {
    if (event.repeat) return;
    held.add(event.code);
    pressed.add(event.code);
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) event.preventDefault();
  }
  function onKeyUp(event) {
    held.delete(event.code);
  }
  function onPointerMove(event) {
    const rect = canvas.getBoundingClientRect();
    pointerX = event.clientX - rect.left;
    pointerY = event.clientY - rect.top;
  }
  function onPointerDown(event) {
    onPointerMove(event);
    pointerDown = true;
    pressed.add('Pointer');
  }
  function onPointerUp() {
    pointerDown = false;
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('pointermove', onPointerMove);
  canvas.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('pointerup', onPointerUp);

  /** True while the named key is held down (for channels such as the survey). */
  function isHeld(code) {
    return held.has(code);
  }

  /** Thrust direction this frame, from WASD or the arrow keys. */
  function direction() {
    let x = 0;
    let y = 0;
    if (held.has('KeyA') || held.has('ArrowLeft')) x -= 1;
    if (held.has('KeyD') || held.has('ArrowRight')) x += 1;
    if (held.has('KeyW') || held.has('ArrowUp')) y -= 1;
    if (held.has('KeyS') || held.has('ArrowDown')) y += 1;
    if (x !== 0 && y !== 0) {
      const len = Math.hypot(x, y);
      x /= len;
      y /= len;
    }
    return { x, y };
  }

  /** Actions pressed since the last read; each key fires once per press. */
  function takeActions() {
    let actions = 0;
    for (const code of pressed) {
      if (code === 'Pointer') actions |= ACTION_CONFIRM;
      else actions |= KEY_ACTIONS[code] ?? 0;
    }
    pressed.clear();
    return actions;
  }

  function pointer() {
    return { x: pointerX, y: pointerY, down: pointerDown };
  }

  return { direction, takeActions, pointer, isHeld };
}
