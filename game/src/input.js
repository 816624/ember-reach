// Keyboard and mouse, in one place: the game reads actions, never raw keys.

export const ACTION_CONFIRM = 'confirm';
export const ACTION_PAUSE = 'pause';
export const ACTION_SCAN = 'scan';
export const ACTION_SURVEY = 'survey';
export const ACTION_BRAKE = 'brake';
export const ACTION_MUTE = 'mute';
export const ACTION_HELP = 'help';
export const ACTION_RESTART = 'restart';

/**
 * Build the input for a canvas. `onNav(x, y)` is called with world coordinates
 * when the player clicks the star map; the game turns that into a nav target.
 */
export function createInput(canvas, onNav) {
  const keys = new Set();
  const pressed = new Set();
  let muted = false;

  function key(e) {
    return e.key.length === 1 ? e.key.toLowerCase() : e.key;
  }
  function down(e) {
    const k = key(e);
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) e.preventDefault();
    if (!keys.has(k)) pressed.add(k);
    keys.add(k);
  }
  function up(e) {
    keys.delete(key(e));
  }
  function blur() {
    keys.clear();
  }
  window.addEventListener('keydown', down);
  window.addEventListener('keyup', up);
  window.addEventListener('blur', blur);

  function click(e) {
    if (typeof onNav !== 'function') return;
    const rect = canvas.getBoundingClientRect();
    onNav(e.clientX - rect.left, e.clientY - rect.top);
  }
  canvas.addEventListener('click', click);

  function thrust() {
    let x = 0;
    let y = 0;
    if (keys.has('a') || keys.has('ArrowLeft')) x -= 1;
    if (keys.has('d') || keys.has('ArrowRight')) x += 1;
    if (keys.has('w') || keys.has('ArrowUp')) y -= 1;
    if (keys.has('s') || keys.has('ArrowDown')) y += 1;
    return { x, y };
  }

  return {
    /** The thrust direction held right now, as {x, y}. */
    thrust,
    /** True while the named action's key is held. */
    held(action) {
      if (action === ACTION_BRAKE) return keys.has(' ');
      if (action === ACTION_SURVEY) return keys.has('f');
      return false;
    },
    /** True once, on the frame the named action's key went down. */
    tapped(action) {
      if (action === ACTION_CONFIRM) return pressed.has('Enter') || pressed.has(' ');
      if (action === ACTION_PAUSE) return pressed.has('p') || pressed.has('Escape');
      if (action === ACTION_SCAN) return pressed.has('e');
      if (action === ACTION_MUTE) return pressed.has('m');
      if (action === ACTION_HELP) return pressed.has('h');
      if (action === ACTION_RESTART) return pressed.has('r');
      return false;
    },
    /** The scan key, E, also fires from a click on a nearby body — the game asks this. */
    scanTapped() {
      return pressed.has('e');
    },
    isMuted() {
      return muted;
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    /** Clear the once-per-frame presses; the loop calls this after every frame. */
    endFrame() {
      pressed.clear();
    },
    destroy() {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
      window.removeEventListener('blur', blur);
      canvas.removeEventListener('click', click);
    },
  };
}
