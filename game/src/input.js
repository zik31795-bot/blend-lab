// Keyboard and mouse, turned into game actions. Letters type into the answer, Enter
// submits, H asks for a hint, S skips the round, R restarts, and a click on a button
// does what the button says. The canvas reports clicks in device pixels; this module
// converts them into the renderer's logical 1280x800 space.

import { VIEW } from './config.js';
import { currentButtons } from './render.js';

export const ACTION_START = 1;
export const ACTION_SUBMIT = 2;
export const ACTION_HINT = 4;
export const ACTION_SKIP = 8;
export const ACTION_RESTART = 16;

export function createInput(canvas) {
  let pending = 0;
  let typed = '';

  function keyToAction(key) {
    const lower = key.toLowerCase();
    if (lower === 'enter' || lower === ' ') return ACTION_START | ACTION_SUBMIT;
    if (lower === 'h') return ACTION_HINT;
    if (lower === 's') return ACTION_SKIP;
    if (lower === 'r') return ACTION_RESTART;
    return 0;
  }

  window.addEventListener('keydown', (event) => {
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    const key = event.key;
    if (/^[a-zA-Z]$/.test(key)) {
      typed += key.toUpperCase();
      event.preventDefault();
      return;
    }
    if (key === 'Backspace') {
      typed += '\b';
      event.preventDefault();
      return;
    }
    const action = keyToAction(key);
    if (action !== 0) {
      pending |= action;
      event.preventDefault();
    }
  });

  canvas.addEventListener('click', (event) => {
    const rect = canvas.getBoundingClientRect();
    const scale = Math.min(rect.width / VIEW.width, rect.height / VIEW.height);
    const offsetX = (rect.width - VIEW.width * scale) / 2;
    const offsetY = (rect.height - VIEW.height * scale) / 2;
    const x = (event.clientX - rect.left - offsetX) / scale;
    const y = (event.clientY - rect.top - offsetY) / scale;
    for (const button of currentButtons()) {
      if (x >= button.x && x <= button.x + button.w && y >= button.y && y <= button.y + button.h) {
        if (button.id === 'start') pending |= ACTION_START;
        else if (button.id === 'submit') pending |= ACTION_SUBMIT;
        else if (button.id === 'hint') pending |= ACTION_HINT;
        else if (button.id === 'skip') pending |= ACTION_SKIP;
        else if (button.id === 'again') pending |= ACTION_RESTART;
        return;
      }
    }
    // A click anywhere else on the title or end screen also starts a game.
    pending |= ACTION_START;
  });

  return {
    /** The actions pressed since the last read, then cleared. */
    takeActions() {
      const actions = pending;
      pending = 0;
      return actions;
    },
    /** The letters typed since the last read (Backspace as '\b'), then cleared. */
    takeTyped() {
      const letters = typed;
      typed = '';
      return letters;
    },
  };
}
