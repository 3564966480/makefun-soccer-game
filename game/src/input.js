// Keyboard and pointer input. Held keys steer the striker; one-shot presses
// (pass, shoot, pause, confirm) are queued as bit flags and taken once by the
// loop, so a press between two frames is never lost and never counted twice.
// The mouse aims: where the pointer sits is where a pass or shot goes.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;

const UP = new Set(['ArrowUp', 'KeyW']);
const DOWN = new Set(['ArrowDown', 'KeyS']);
const LEFT = new Set(['ArrowLeft', 'KeyA']);
const RIGHT = new Set(['ArrowRight', 'KeyD']);
const PASS = new Set(['KeyX', 'KeyK']);
const SHOOT = new Set(['Space', 'KeyJ']);
const SPRINT = new Set(['ShiftLeft', 'ShiftRight']);
const CONFIRM = new Set(['Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);

export function createInput(canvas) {
  const held = { up: false, down: false, left: false, right: false, sprint: false };
  let actions = 0;
  let passPressed = false;
  let shootPressed = false;
  let aimX = 0;
  let aimY = 0;
  let aimSet = false;

  window.addEventListener('keydown', (event) => {
    if (UP.has(event.code)) held.up = true;
    else if (DOWN.has(event.code)) held.down = true;
    else if (LEFT.has(event.code)) held.left = true;
    else if (RIGHT.has(event.code)) held.right = true;
    else if (SPRINT.has(event.code)) held.sprint = true;
    else if (PASS.has(event.code)) {
      if (!event.repeat) passPressed = true;
    } else if (SHOOT.has(event.code)) {
      if (!event.repeat) shootPressed = true;
    } else if (CONFIRM.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CONFIRM;
    } else if (PAUSE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
    } else return;
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    if (UP.has(event.code)) held.up = false;
    else if (DOWN.has(event.code)) held.down = false;
    else if (LEFT.has(event.code)) held.left = false;
    else if (RIGHT.has(event.code)) held.right = false;
    else if (SPRINT.has(event.code)) held.sprint = false;
  });
  // A key released while the tab is hidden never sends keyup: let go of everything on blur.
  window.addEventListener('blur', () => {
    held.up = false;
    held.down = false;
    held.left = false;
    held.right = false;
    held.sprint = false;
  });

  function trackAim(event) {
    const rect = canvas.getBoundingClientRect();
    aimX = event.clientX - rect.left;
    aimY = event.clientY - rect.top;
    aimSet = true;
  }
  canvas.addEventListener('pointermove', trackAim);
  canvas.addEventListener('pointerdown', (event) => {
    trackAim(event);
    // Clicking aims a shot at the pointer when the striker has the ball,
    // and confirms on the title and full-time screens.
    shootPressed = true;
    actions |= ACTION_CONFIRM;
  });

  return {
    /** The steering for this frame: -1..1 on each axis, plus sprint and aim. */
    move() {
      return {
        mx: (held.right ? 1 : 0) - (held.left ? 1 : 0),
        my: (held.down ? 1 : 0) - (held.up ? 1 : 0),
        sprint: held.sprint,
        pass: false,
        shoot: false,
        aimX,
        aimY,
        aimSet,
      };
    },
    /** The one-shot presses since the last call, as { pass, shoot } flags. */
    takeShots() {
      const taken = { pass: passPressed, shoot: shootPressed };
      passPressed = false;
      shootPressed = false;
      return taken;
    },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}
