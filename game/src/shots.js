// The screenshot scenes behind ?shot=cottage|cliff|lamp|win. Each one sets the
// real game state directly — a frame a player could actually reach — and the
// main loop then paints it twice and sets window.__shotReady for a screenshot.
// The timer is frozen and the rain is seeded, so the same shot always gives
// the same frame.
import { FLOOR_Y, TIMER_SECONDS } from './config.js';
import { createState, giveItem, placeMara, say } from './state.js';
import { SCENES } from './world.js';

/** The real hotspot object of a scene, so hover glow matches by identity. */
function hotspotOf(scene, id) {
  return SCENES[scene].hotspots.find((h) => h.id === id) ?? null;
}

/**
 * Stage the named scene on a fresh state and return the state to paint.
 * Any other name stages the cottage.
 */
export function stageShot(name) {
  const state = createState();
  state.shotMode = true;
  state.screen = 'play';
  state.elapsed = 12; // mid-rain, fire flickering, sea mid-swell

  if (name === 'cliff') {
    state.scene = 'cliff';
    state.timeLeft = 301;
    placeMara(state, 420, 604);
    state.mara.facing = 1;
    giveItem(state, 'oilcanFull');
    giveItem(state, 'matches');
    giveItem(state, 'key');
    giveItem(state, 'cloth');
    state.flags.oilTaken = true;
    state.flags.oilFilled = true;
    state.flags.bramTea = true;
    state.flags.bramKit = true;
    state.flags.clothTaken = true;
    state.flags.readLog = true;
    state.hover = hotspotOf('cliff', 'door');
    say(state, 'Mara', 'Rain, dark, and the lighthouse door at last. The key is warm in my pocket — Bram’s key, Bram’s trust.');
    return state;
  }

  if (name === 'lamp') {
    state.scene = 'lamp';
    state.timeLeft = 143;
    placeMara(state, 640, FLOOR_Y);
    giveItem(state, 'matches');
    giveItem(state, 'trimmer');
    state.flags.oilTaken = true;
    state.flags.oilFilled = true;
    state.flags.bramTea = true;
    state.flags.bramKit = true;
    state.flags.clothTaken = true;
    state.flags.doorUnlocked = true;
    state.flags.readLog = true;
    state.flags.lampOil = true;
    state.flags.lampWick = true;
    state.flags.lampLens = true;
    state.hover = hotspotOf('lamp', 'lamp');
    say(state, 'Mara', 'Oil, wick, lens — all done. One match, and the dark loses.');
    return state;
  }

  if (name === 'win') {
    state.screen = 'win';
    state.winSecondsLeft = 187;
    state.flags.puzzlesSolved = 7;
    state.timeLeft = 0;
    return state;
  }

  // The cover: the cottage, Bram talking, Mara mid-room, two objects carried.
  state.scene = 'cottage';
  state.timeLeft = TIMER_SECONDS - 74;
  placeMara(state, 640, FLOOR_Y);
  state.mara.facing = -1;
  giveItem(state, 'oilcan');
  giveItem(state, 'mug');
  state.flags.readLog = true;
  state.hover = hotspotOf('cottage', 'oilcan');
  say(state, 'Bram', 'Tea first, heroics after. My throat’s like sandpaper and the kettle’s on the stove. There’s a mug on the shelf.', [
    { label: '“One tea, coming up.”', go: null },
    { label: '“The boat is coming in, Bram!”', go: 'boat' },
  ]);
  return state;
}
