// The three scenes of Gull Rock, their hotspots, and every puzzle in the game.
// A hotspot is a painted thing Mara can click: hovering it shows its verb, and
// clicking it sends Mara walking over before the action fires — walking and
// using answer at once, never one without the other.
import { CLIFF_FLOOR_Y, FLOOR_Y } from './config.js';
import { MARA_LINES, bramNode, talkToBram } from './dialogue.js';
import { giveItem, hasItem, placeMara, say, swapItem, takeItem, toast } from './state.js';

/**
 * Every hotspot, by scene. `verb` is the word the hover label shows.
 * `walk` is where Mara stands to use it. `gone` hides it once taken.
 */
export const SCENES = {
  cottage: {
    floorY: FLOOR_Y,
    hotspots: [
      { id: 'fire', name: 'the fire', verb: 'Look at', x: 60, y: 330, w: 150, h: 220, walk: { x: 175, y: FLOOR_Y } },
      { id: 'bram', name: 'Bram', verb: 'Talk to', x: 250, y: 380, w: 130, h: 200, walk: { x: 330, y: FLOOR_Y } },
      { id: 'window', name: 'the window', verb: 'Look at', x: 420, y: 170, w: 110, h: 150, walk: { x: 475, y: FLOOR_Y } },
      { id: 'logbook', name: 'the logbook', verb: 'Read', x: 520, y: 420, w: 180, h: 130, walk: { x: 610, y: FLOOR_Y } },
      { id: 'oilcan', name: 'the oil can', verb: 'Take', x: 830, y: 210, w: 80, h: 90, walk: { x: 870, y: FLOOR_Y }, gone: (s) => s.flags.oilTaken },
      { id: 'mug', name: 'the mug', verb: 'Take', x: 920, y: 210, w: 70, h: 90, walk: { x: 955, y: FLOOR_Y }, gone: (s) => hasItem(s, 'mug') || hasItem(s, 'tea') || s.flags.bramTea },
      { id: 'kettle', name: 'the kettle', verb: 'Use', x: 1060, y: 380, w: 130, h: 180, walk: { x: 1125, y: FLOOR_Y } },
      { id: 'door', name: 'the cliff path', verb: 'Go to', x: 1215, y: 300, w: 65, h: 300, walk: { x: 1235, y: FLOOR_Y } },
    ],
  },
  cliff: {
    floorY: CLIFF_FLOOR_Y,
    hotspots: [
      { id: 'back', name: 'the cottage', verb: 'Go to', x: 0, y: 300, w: 70, h: 300, walk: { x: 55, y: CLIFF_FLOOR_Y } },
      { id: 'drum', name: 'the oil drum', verb: 'Use', x: 120, y: 470, w: 140, h: 130, walk: { x: 200, y: CLIFF_FLOOR_Y } },
      { id: 'crate', name: 'the supply crate', verb: 'Open', x: 300, y: 490, w: 130, h: 110, walk: { x: 365, y: CLIFF_FLOOR_Y } },
      { id: 'telescope', name: 'the telescope', verb: 'Look through', x: 470, y: 380, w: 100, h: 220, walk: { x: 520, y: CLIFF_FLOOR_Y } },
      { id: 'signpost', name: 'the signpost', verb: 'Read', x: 600, y: 420, w: 90, h: 180, walk: { x: 645, y: CLIFF_FLOOR_Y } },
      { id: 'gull', name: 'the gull', verb: 'Look at', x: 720, y: 470, w: 90, h: 90, walk: { x: 765, y: CLIFF_FLOOR_Y } },
      { id: 'door', name: 'the lighthouse door', verb: 'Use', x: 1000, y: 240, w: 140, h: 360, walk: { x: 1070, y: CLIFF_FLOOR_Y } },
    ],
  },
  lamp: {
    floorY: FLOOR_Y,
    hotspots: [
      { id: 'window', name: 'the window', verb: 'Look at', x: 80, y: 170, w: 130, h: 180, walk: { x: 150, y: FLOOR_Y } },
      { id: 'lens', name: 'the great lens', verb: 'Use', x: 540, y: 190, w: 200, h: 170, walk: { x: 640, y: FLOOR_Y } },
      { id: 'wick', name: 'the wick', verb: 'Use', x: 600, y: 380, w: 80, h: 70, walk: { x: 640, y: FLOOR_Y } },
      { id: 'lamp', name: 'the great lamp', verb: 'Use', x: 480, y: 450, w: 320, h: 150, walk: { x: 640, y: FLOOR_Y } },
      { id: 'stairs', name: 'the stairs down', verb: 'Go to', x: 1080, y: 300, w: 140, h: 300, walk: { x: 1150, y: FLOOR_Y } },
    ],
  },
};

/** The hotspots of the current scene that are still there to click. */
export function visibleHotspots(state) {
  return SCENES[state.scene].hotspots.filter((h) => !(h.gone && h.gone(state)));
}

/** Topmost hotspot containing the point, or null. Later entries paint on top. */
export function hotspotAt(state, x, y) {
  const list = visibleHotspots(state);
  for (let i = list.length - 1; i >= 0; i -= 1) {
    const h = list[i];
    if (x >= h.x && x <= h.x + h.w && y >= h.y && y <= h.y + h.h) return h;
  }
  return null;
}

/** Walk Mara to a floor point, cancelling any pending use. */
export function walkTo(state, x, y) {
  const floorY = SCENES[state.scene].floorY;
  state.mara.targetX = Math.max(40, Math.min(1240, x));
  state.mara.targetY = Math.max(200, Math.min(floorY, y));
  state.mara.walking = true;
  state.pending = null;
}

/** Walk Mara to a hotspot, then fire it (with the selected item, if any). */
export function walkToHotspot(state, hotspot) {
  state.mara.targetX = hotspot.walk.x;
  state.mara.targetY = hotspot.walk.y;
  state.mara.walking = true;
  state.pending = { hotspot, itemId: state.selected };
}

/** Mara arrived: fire whatever she was walking toward. */
export function arrive(state) {
  const pending = state.pending;
  state.pending = null;
  if (!pending) return;
  interact(state, pending.hotspot, pending.itemId);
}

/** Change scene, placing Mara at the named entrance. */
export function goScene(state, scene, x) {
  state.scene = scene;
  state.dialogue = null;
  state.toast = null;
  placeMara(state, x, SCENES[scene].floorY);
  state.hover = null;
}

/** The look-line for a hotspot (right-click, or the Look verb). */
export function lookAt(state, hotspot) {
  const lines = {
    fire: MARA_LINES.fire,
    bram: MARA_LINES.bramLook,
    window: state.scene === 'lamp' ? MARA_LINES.windowLamp : MARA_LINES.windowCottage,
    logbook: MARA_LINES.logbook,
    oilcan: MARA_LINES.oilcanLook,
    mug: MARA_LINES.mugLook,
    kettle: MARA_LINES.kettleLook,
    door: state.scene === 'cliff' ? MARA_LINES.doorLocked : null,
    drum: MARA_LINES.drum,
    crate: MARA_LINES.crate,
    telescope: MARA_LINES.telescope,
    signpost: MARA_LINES.signpost,
    gull: MARA_LINES.gull,
    lens: MARA_LINES.lensLook,
    wick: MARA_LINES.wickLook,
    lamp: MARA_LINES.lampLook,
    stairs: MARA_LINES.stairs,
    back: null,
  };
  const text = lines[hotspot.id];
  if (text) say(state, 'Mara', text);
  return text !== null && text !== undefined;
}

/** Use an item on a hotspot. Returns true when the pair meant something. */
export function useOn(state, itemId, hotspot) {
  const f = state.flags;
  const id = hotspot.id;

  // --- The tea chain: mug + kettle, then tea + Bram. ---
  if (id === 'kettle' && itemId === 'mug') {
    swapItem(state, 'mug', 'tea');
    f.puzzlesSolved += 1;
    say(state, 'Mara', 'The kettle sings, the mug fills, two sugars — just how the old fox likes it. Hot enough to melt a winter.');
    return true;
  }
  if (id === 'bram' && itemId === 'tea') {
    takeItem(state, 'tea');
    f.bramTea = true;
    f.puzzlesSolved += 1;
    say(state, 'Bram', 'Ahh. That’s the stuff — hot, dark, two sugars. You’ve a keeper’s hands, girl. Now: matches, trimmer, and the door key. All yours.', [
      {
        label: 'Take the matches, the trimmer and the key.',
        go: null,
        do: (s) => {
          s.flags.bramKit = true;
          giveItem(s, 'matches');
          giveItem(s, 'trimmer');
          giveItem(s, 'key');
          s.flags.puzzlesSolved += 1;
        },
      },
    ]);
    return true;
  }

  // --- Oil: fill the can at the drum. ---
  if (id === 'drum' && itemId === 'oilcan') {
    swapItem(state, 'oilcan', 'oilcanFull');
    f.oilFilled = true;
    f.puzzlesSolved += 1;
    say(state, 'Mara', 'The oil runs gold and thick. One can of this and the lamp will burn like a small sun.');
    return true;
  }

  // --- The lighthouse door. ---
  if (id === 'door' && state.scene === 'cliff' && itemId === 'key') {
    if (!f.doorUnlocked) {
      f.doorUnlocked = true;
      f.puzzlesSolved += 1;
      say(state, 'Mara', 'The brass key turns like it was oiled yesterday. The door stands open — the lamp room waits above.');
    } else {
      // The key already did its job: using it again just walks Mara in.
      goScene(state, 'lamp', 1150);
    }
    return true;
  }

  // --- The lamp room: oil, wick, lens, then the match. ---
  if (id === 'lamp' && itemId === 'oilcanFull') {
    if (!f.lampOil) {
      swapItem(state, 'oilcanFull', 'oilcan');
      f.lampOil = true;
      f.puzzlesSolved += 1;
      say(state, 'Mara', 'The lamp drinks deep, glug by glug, until the reservoir shines gold. One step done.');
    } else {
      say(state, 'Mara', 'The reservoir is full already. No sense drowning the poor thing.');
    }
    return true;
  }
  if ((id === 'lamp' || id === 'wick') && itemId === 'trimmer') {
    if (!f.lampWick) {
      f.lampWick = true;
      f.puzzlesSolved += 1;
      say(state, 'Mara', 'Snip, snip — the wick stands square and clean, ready to carry a flame. Bram would nod at that cut.');
    } else {
      say(state, 'Mara', 'The wick is already trimmed square. Any more and there’d be nothing left to burn.');
    }
    return true;
  }
  if (id === 'lens' && itemId === 'cloth') {
    if (!f.lampLens) {
      f.lampLens = true;
      f.puzzlesSolved += 1;
      say(state, 'Mara', 'The cloth sweeps the salt away, ring by ring, until the glass sings. The beam will throw for miles now.');
    } else {
      say(state, 'Mara', 'The lens already gleams. Mara can see her own determined face in it.');
    }
    return true;
  }
  if (id === 'lamp' && itemId === 'matches') {
    lightTheLamp(state);
    return true;
  }

  // --- Wrong pairs get a witty refusal, never silence. ---
  const refusals = {
    cloth: { lamp: MARA_LINES.clothOnLamp, lens: null, wick: MARA_LINES.trimmerOnLens },
    trimmer: { lens: MARA_LINES.trimmerOnLens },
    oilcanFull: { lens: MARA_LINES.oilOnLens },
    matches: { default: MARA_LINES.matchOnWrong },
  };
  const byItem = refusals[itemId];
  if (byItem) {
    const line = byItem[id] ?? byItem.default;
    if (line) {
      say(state, 'Mara', line);
      return true;
    }
  }
  return false;
}

/** Strike the match: win when oil, wick and lens are ready, else say why not. */
export function lightTheLamp(state) {
  const f = state.flags;
  if (!f.lampOil) {
    say(state, 'Mara', MARA_LINES.lampDry);
    return;
  }
  if (!f.lampWick) {
    say(state, 'Mara', MARA_LINES.lampWick);
    return;
  }
  if (!f.lampLens) {
    say(state, 'Mara', MARA_LINES.lampLens);
    return;
  }
  f.lampLit = true;
  state.winSecondsLeft = Math.max(0, Math.ceil(state.timeLeft));
  try {
    const best = Number.parseInt(window.localStorage.getItem('gull-rock.best-seconds-left') ?? '0', 10) || 0;
    if (state.winSecondsLeft > best) window.localStorage.setItem('gull-rock.best-seconds-left', String(state.winSecondsLeft));
  } catch {
    // Storage can be off: the win still counts.
  }
  state.screen = 'win';
  state.dialogue = null;
  state.toast = null;
}

/** The default (no-item) action of a hotspot. */
export function interact(state, hotspot, itemId) {
  const f = state.flags;
  const id = hotspot.id;

  if (itemId) {
    if (useOn(state, itemId, hotspot)) return;
    say(state, 'Mara', 'That doesn’t work on the ' + hotspot.name + '. Mara puts it away and thinks again.');
    return;
  }

  switch (id) {
    case 'bram':
      talkToBram(state);
      return;
    case 'oilcan':
      giveItem(state, 'oilcan');
      f.oilTaken = true;
      f.puzzlesSolved += 1;
      say(state, 'Mara', 'The oil can, dented and honest. Empty — but the drum on the cliff path will fix that.');
      return;
    case 'mug':
      giveItem(state, 'mug');
      say(state, 'Mara', 'Bram’s chipped mug. One tea, coming up — and then, if the old fox keeps his word, matches.');
      return;
    case 'logbook':
      f.readLog = true;
      say(state, 'Mara', MARA_LINES.logbook);
      return;
    case 'kettle':
      if (hasItem(state, 'mug')) {
        useOn(state, 'mug', hotspot);
      } else if (hasItem(state, 'tea')) {
        say(state, 'Mara', 'The tea is already made and steaming in the mug. Bram is waiting — old men and tea wait for no one.');
      } else {
        say(state, 'Mara', MARA_LINES.needMug);
      }
      return;
    case 'door':
      if (state.scene === 'cottage') {
        goScene(state, 'cliff', 90);
      } else if (state.scene === 'cliff') {
        if (f.doorUnlocked) goScene(state, 'lamp', 1150);
        else say(state, 'Mara', MARA_LINES.doorLocked);
      }
      return;
    case 'back':
      goScene(state, 'cottage', 1180);
      return;
    case 'stairs':
      goScene(state, 'cliff', 1000);
      return;
    case 'drum':
      if (hasItem(state, 'oilcan')) useOn(state, 'oilcan', hotspot);
      else say(state, 'Mara', MARA_LINES.noCan);
      return;
    case 'crate':
      if (!f.clothTaken) {
        f.clothTaken = true;
        giveItem(state, 'cloth');
        f.puzzlesSolved += 1;
        say(state, 'Mara', MARA_LINES.crate);
      } else {
        say(state, 'Mara', 'The crate is empty now, save for straw and the smell of tar. The cloth did its job elsewhere.');
      }
      return;
    case 'lamp':
      if (!f.lampOil) say(state, 'Mara', 'The lamp is dry as a bone. Whale oil first — the drum on the cliff path, and the can from the cottage.');
      else if (!f.lampWick) say(state, 'Mara', 'The wick is a blackened stump. The trimmer will set it square.');
      else if (!f.lampLens) say(state, 'Mara', 'The lens is filmed white with salt. A cloth will bring it back.');
      else say(state, 'Mara', MARA_LINES.lampReady);
      return;
    case 'lens':
      if (hasItem(state, 'cloth')) useOn(state, 'cloth', hotspot);
      else say(state, 'Mara', MARA_LINES.lensLook);
      return;
    case 'wick':
      if (hasItem(state, 'trimmer')) useOn(state, 'trimmer', hotspot);
      else say(state, 'Mara', MARA_LINES.wickLook);
      return;
    default:
      lookAt(state, hotspot);
  }
}
