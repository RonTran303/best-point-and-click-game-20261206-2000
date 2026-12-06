// Mouse and keyboard: the whole game is played with clicks, as a point and
// click game should be. Click the ground to walk, click a thing to use it,
// right-click a thing to look at it, H holds every hotspot's label up.
import { VIEW } from './config.js';
import { INV_SLOTS, layout } from './render.js';
import { chooseDialogue } from './dialogue.js';
import { blip, ensureAudio, setMuted } from './audio.js';
import { hotspotAt, walkTo, walkToHotspot, lookAt } from './world.js';
import { createState } from './state.js';

/** Client pixels to logical playfield pixels. */
function toLogical(canvas, clientX, clientY) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((clientX - rect.left) / rect.width) * VIEW.width,
    y: ((clientY - rect.top) / rect.height) * VIEW.height,
  };
}

function inRect(x, y, r) {
  return x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
}

/** The inventory slot under the point, or -1. */
function slotAt(x, y, count) {
  for (let i = 0; i < count; i += 1) {
    const r = { x: INV_SLOTS.x + i * (INV_SLOTS.size + INV_SLOTS.gap), y: INV_SLOTS.y, w: INV_SLOTS.size, h: INV_SLOTS.size };
    if (inRect(x, y, r)) return i;
  }
  return -1;
}

/**
 * Wire the canvas up. `onRestart` is called with a fresh state when the
 * player clicks through from the win/lose screen; the loop owns the state.
 */
export function createInput(canvas, getState, setState) {
  function updateHover(event) {
    const state = getState();
    const p = toLogical(canvas, event.clientX, event.clientY);
    state.mouse = { x: p.x, y: p.y, inside: true };
    if (state.screen !== 'play') {
      state.hover = null;
      canvas.style.cursor = 'pointer';
      return;
    }
    state.hover = hotspotAt(state, p.x, p.y);
    const overChoice = state.dialogue && state.dialogue.choices
      && layout.choiceRects.some((r) => inRect(p.x, p.y, r));
    const overSlot = slotAt(p.x, p.y, state.inv.length) !== -1;
    canvas.style.cursor = state.hover || overChoice || overSlot ? 'pointer' : 'default';
  }

  function click(event) {
    const state = getState();
    ensureAudio();
    const p = toLogical(canvas, event.clientX, event.clientY);

    if (state.screen === 'title') {
      setState(createState());
      getState().screen = 'play';
      blip(660);
      return;
    }
    if (state.screen === 'win' || state.screen === 'lose') {
      setState(createState());
      getState().screen = 'play';
      blip(660);
      return;
    }

    // A dialogue is open: choices answer, a click on the box dismisses a
    // plain line, and the world waits — the story finishes its sentence.
    if (state.dialogue) {
      if (state.dialogue.choices) {
        const hit = layout.choiceRects.find((r) => inRect(p.x, p.y, r));
        if (hit) {
          chooseDialogue(state, hit.index);
          blip(520);
          return;
        }
      } else {
        if (inRect(p.x, p.y, layout.dialogueBox)) {
          state.dialogue = null;
          blip(520);
        }
      }
      return;
    }

    // Inventory: click an item to hold it out, click it again to put it away.
    const slot = slotAt(p.x, p.y, state.inv.length);
    if (slot !== -1) {
      const id = state.inv[slot];
      state.selected = state.selected === id ? null : id;
      blip(state.selected ? 740 : 520);
      return;
    }

    // A hotspot: walk over, then use it (with the held item, if any).
    const hotspot = hotspotAt(state, p.x, p.y);
    if (hotspot) {
      walkToHotspot(state, hotspot);
      blip(600);
      return;
    }

    // Open floor: just walk there.
    walkTo(state, p.x, p.y);
    blip(440, 0.04, 0.07);
  }

  function rightClick(event) {
    event.preventDefault();
    const state = getState();
    if (state.screen !== 'play' || state.dialogue) return;
    const p = toLogical(canvas, event.clientX, event.clientY);
    const hotspot = hotspotAt(state, p.x, p.y);
    if (hotspot) {
      lookAt(state, hotspot);
      blip(500);
    }
  }

  function keyDown(event) {
    const state = getState();
    if (event.key === 'Escape') {
      if (state.selected) state.selected = null;
      else if (state.dialogue && !state.dialogue.choices) state.dialogue = null;
    } else if (event.key === 'm' || event.key === 'M') {
      state.muted = !state.muted;
      setMuted(state.muted);
    } else if (event.key === 'h' || event.key === 'H') {
      state.showHotspots = true;
    }
  }

  function keyUp(event) {
    const state = getState();
    if (event.key === 'h' || event.key === 'H') state.showHotspots = false;
  }

  canvas.addEventListener('mousemove', updateHover);
  canvas.addEventListener('mouseleave', () => {
    const state = getState();
    state.mouse.inside = false;
    state.hover = null;
  });
  canvas.addEventListener('click', click);
  canvas.addEventListener('contextmenu', rightClick);
  window.addEventListener('keydown', keyDown);
  window.addEventListener('keyup', keyUp);
}
