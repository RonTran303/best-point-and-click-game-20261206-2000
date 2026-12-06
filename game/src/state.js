// The game's state: one plain object the world, renderer and input all share.
// Nothing here is read from disk; a fresh state is a fresh night.
import { TIMER_SECONDS, FLOOR_Y } from './config.js';

/** The items Mara can carry. `icon` names the glyph the renderer draws. */
export const ITEMS = {
  oilcan: { name: 'Oil can', icon: 'oilcan', blurb: 'Empty. It smells faintly of whale oil.' },
  oilcanFull: { name: 'Oil can (full)', icon: 'oilcanFull', blurb: 'Heavy with whale oil. The lamp will drink well.' },
  mug: { name: 'Mug', icon: 'mug', blurb: 'Bram’s chipped mug. Tea goes in here.' },
  tea: { name: 'Mug of tea', icon: 'tea', blurb: 'Hot, dark, and sweet with two sugars. Just how Bram likes it.' },
  matches: { name: 'Matches', icon: 'matches', blurb: 'A box of matches, dry as bone. One spark is all the lamp needs.' },
  trimmer: { name: 'Wick trimmer', icon: 'trimmer', blurb: 'Small brass scissors, made for one job: a clean wick.' },
  key: { name: 'Brass key', icon: 'key', blurb: 'Heavy brass, warm from Bram’s pocket. It opens the lighthouse door.' },
  cloth: { name: 'Lens cloth', icon: 'cloth', blurb: 'Soft cotton, folded neat. Salt fog wipes away with this.' },
};

/** A fresh night: Mara in the cottage, the lamp dark, the boat coming in. */
export function createState() {
  return {
    screen: 'title', // title | play | win | lose
    scene: 'cottage', // cottage | cliff | lamp
    timeLeft: TIMER_SECONDS,
    timeUp: false,
    // Mara's body on the floor.
    mara: { x: 640, y: FLOOR_Y, targetX: 640, targetY: FLOOR_Y, walking: false, facing: 1, bob: 0 },
    // Inventory: item ids in the order they were picked up. `selected` is the id
    // Mara is holding out, or null.
    inv: [],
    selected: null,
    // Story flags. Bram's dialogue reads these, so he remembers what Mara did.
    flags: {
      readLog: false,
      metBram: false,
      bramTea: false,
      bramKit: false,
      askedStorm: false,
      askedLamp: false,
      oilTaken: false,
      oilFilled: false,
      clothTaken: false,
      doorUnlocked: false,
      lampOil: false,
      lampWick: false,
      lampLens: false,
      lampLit: false,
      sawBoat: false,
      warnedTwoMin: false,
      warnedOneMin: false,
      puzzlesSolved: 0,
    },
    // Dialogue box: null when closed. { speaker, text, choices } — choices is an
    // array of { label, go } or null for a plain line Mara says.
    dialogue: null,
    // A one-line feedback note, shown where the dialogue box goes when no
    // dialogue is open. { text, until } with `until` in game seconds.
    toast: null,
    // What Mara is walking toward: { hotspot, itemId } — fired on arrival.
    pending: null,
    // Hover state for the cursor label: the hotspot under the mouse, or null.
    hover: null,
    mouse: { x: 0, y: 0, inside: false },
    showHotspots: false, // hold H: every hotspot wears its label
    muted: false,
    shotMode: false, // staged for a screenshot: timer frozen, rain seeded
    elapsed: 0, // game seconds since play began (drives rain, fire, beam)
    rainSeed: 12345,
    winSecondsLeft: 0,
  };
}

/** Put Mara back at the cottage door of a scene, standing still. */
export function placeMara(state, x, y) {
  state.mara.x = x;
  state.mara.y = y;
  state.mara.targetX = x;
  state.mara.targetY = y;
  state.mara.walking = false;
  state.mara.bob = 0;
  state.pending = null;
}

export function hasItem(state, id) {
  return state.inv.includes(id);
}

export function giveItem(state, id) {
  if (!state.inv.includes(id)) state.inv.push(id);
}

export function takeItem(state, id) {
  const at = state.inv.indexOf(id);
  if (at !== -1) state.inv.splice(at, 1);
  if (state.selected === id) state.selected = null;
}

/** Swap one carried item for another (empty can for a full one, mug for tea). */
export function swapItem(state, from, to) {
  const at = state.inv.indexOf(from);
  if (at !== -1) state.inv[at] = to;
  else state.inv.push(to);
  if (state.selected === from) state.selected = to;
}

/** Show a feedback line in the dialogue area for a few seconds. */
export function say(state, speaker, text, choices = null) {
  state.dialogue = { speaker, text, choices };
  state.toast = null;
}

/** Show a short note that fades on its own (Mara thinking aloud). */
export function toast(state, text) {
  state.dialogue = null;
  state.toast = { text, until: state.elapsed + 4.5 };
}

/** The current objective line for the top bar, from the story flags. */
export function objective(state) {
  const f = state.flags;
  if (f.lampLit) return 'The light is lit — bring her home.';
  if (f.doorUnlocked) return 'Oil the lamp, trim the wick, clean the lens, strike a match.';
  if (f.bramKit) return 'Fill the oil can at the drum, then unlock the lighthouse.';
  if (f.bramTea) return 'Bram gave you his kit. Fill the oil can at the drum.';
  if (f.readLog) return 'The lamp needs oil, a trimmed wick and a clean lens. Start with Bram’s tea.';
  return 'The lamp is dark and the Merry Meg is coming in. Relight it.';
}
