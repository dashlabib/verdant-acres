// Keyboard and mouse, translated into game actions. The canvas reports its
// pointer in CSS pixels; the game works in its own 1280x720 space, so the
// pointer is scaled into that space before anyone asks where it is.
export const ACTION_CONFIRM = 1;
export const ACTION_SLEEP = 2;
export const ACTION_SELL = 4;
export const ACTION_SHOP = 8;
export const ACTION_MUTE = 16;

export function createInput(canvas) {
  let actions = 0;
  let direction = 0;
  const keys = new Set();
  const taps = new Set();
  const mouse = { x: -1, y: -1, down: false, clicked: false, clickedX: 0, clickedY: 0 };

  function toGame(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((clientX - rect.left) / rect.width) * 1280,
      y: ((clientY - rect.top) / rect.height) * 720,
    };
  }

  canvas.addEventListener('mousemove', (event) => {
    const point = toGame(event.clientX, event.clientY);
    mouse.x = point.x;
    mouse.y = point.y;
  });
  canvas.addEventListener('mousedown', (event) => {
    const point = toGame(event.clientX, event.clientY);
    mouse.down = true;
    mouse.clicked = true;
    mouse.clickedX = point.x;
    mouse.clickedY = point.y;
  });
  canvas.addEventListener('mouseup', () => {
    mouse.down = false;
  });
  canvas.addEventListener('mouseleave', () => {
    mouse.x = -1;
    mouse.y = -1;
    mouse.down = false;
  });

  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    keys.add(event.key.toLowerCase());
    taps.add(event.key.toLowerCase());
    if (event.key === ' ' || event.key === 'Enter') {
      actions |= ACTION_CONFIRM;
      event.preventDefault();
    }
    if (event.key.toLowerCase() === 's') actions |= ACTION_SELL;
    if (event.key.toLowerCase() === 'b') actions |= ACTION_SHOP;
    if (event.key.toLowerCase() === 'm') actions |= ACTION_MUTE;
    if (event.key === 'ArrowLeft') direction = -1;
    if (event.key === 'ArrowRight') direction = 1;
  });
  window.addEventListener('keyup', (event) => {
    keys.delete(event.key.toLowerCase());
    if ((event.key === 'ArrowLeft' && direction === -1) || (event.key === 'ArrowRight' && direction === 1)) direction = 0;
  });

  return {
    mouse,
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    /** Keys tapped since the last call, each once — a quick tap between two
        frames is still seen, which a held-key check would miss. */
    takeTaps() {
      const taken = new Set(taps);
      taps.clear();
      return taken;
    },
    takeClick() {
      if (!mouse.clicked) return null;
      mouse.clicked = false;
      return { x: mouse.clickedX, y: mouse.clickedY };
    },
    pressed(key) {
      return keys.has(key.toLowerCase());
    },
    direction() {
      return direction;
    },
  };
}
