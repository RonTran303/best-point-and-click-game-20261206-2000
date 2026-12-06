// Boot and the one loop: input is read every frame, the world advances in
// fixed 1/60 s steps (several in a slow frame, none in a fast one), and the
// renderer paints what is there. The game moves between four screens: title,
// play, win and lose.
//
// ?seed=N fixes the rain. ?shot=cottage|cliff|lamp|win (with &seed=N) stages
// that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.
import { STEP, WALK_SPEED, ARRIVE_DIST } from './config.js';
import { createState } from './state.js';
import { createRenderer, layout } from './render.js';
import { createInput } from './input.js';
import { arrive } from './world.js';
import { stageShot } from './shots.js';
import { thunder } from './audio.js';
import { toast } from './state.js';

/** The longest frame the loop catches up on; a longer stall is dropped. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const renderer = createRenderer(canvas);

let state = shot ? stageShot(shot) : createState();
if (shot) state.rainSeed = seed;
createInput(canvas, () => state, (next) => { state = next; });

// A read-only handle for play-testing: the driver asks the game itself
// what screen, scene and inventory it is in, instead of guessing from pixels.
window.__gullRock = () => ({
  screen: state.screen,
  scene: state.scene,
  inv: [...state.inv],
  selected: state.selected,
  timeLeft: Math.ceil(state.timeLeft),
  flags: { ...state.flags },
  dialogue: state.dialogue ? state.dialogue.speaker : null,
  choices: layout.choiceRects.map((r) => ({ x: r.x, y: r.y, w: r.w, h: r.h })),
});

function announce(text) {
  if (status) status.textContent = text;
}

/** One fixed step of the world: Mara walks, the clock runs, thunder rolls. */
function step(dt) {
  if (state.screen !== 'play' || state.shotMode) return;
  state.elapsed += dt;

  // Mara walks toward her target, one step at a time.
  const mara = state.mara;
  if (mara.walking) {
    const dx = mara.targetX - mara.x;
    const dy = mara.targetY - mara.y;
    const dist = Math.hypot(dx, dy);
    const move = WALK_SPEED * dt;
    if (dist <= Math.max(move, ARRIVE_DIST)) {
      mara.x = mara.targetX;
      mara.y = mara.targetY;
      mara.walking = false;
      arrive(state);
    } else {
      mara.x += (dx / dist) * move;
      mara.y += (dy / dist) * move;
      mara.facing = dx < 0 ? -1 : 1;
      mara.bob += dt * 11;
    }
  }

  // The Merry Meg keeps coming. Two warnings, then the rocks.
  state.timeLeft -= dt;
  if (state.timeLeft <= 120 && !state.flags.warnedTwoMin) {
    state.flags.warnedTwoMin = true;
    thunder();
    toast(state, 'Somewhere out in the dark, the Merry Meg sounds her horn — two minutes to the rocks.');
  }
  if (state.timeLeft <= 60 && !state.flags.warnedOneMin) {
    state.flags.warnedOneMin = true;
    thunder();
    toast(state, 'One minute. The boat’s lights are plain to see now — and so are the rocks.');
  }
  if (state.timeLeft <= 0) {
    state.timeLeft = 0;
    state.screen = 'lose';
    state.dialogue = null;
    state.toast = null;
    announce('The Merry Meg struck the rocks in the dark.');
  }

  // Distant thunder, now and then, while the storm lasts.
  if (Math.random() < dt / 45) thunder();
}

/** A staged screenshot: paint twice so the grain and glow settle, then flag. */
function runShot() {
  let painted = 0;
  function paint() {
    renderer.draw(state);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

/** The live game: fixed steps, then one paint per frame. */
function runGame() {
  let accumulator = 0;
  let last = performance.now();
  let announcedScreen = '';
  function frame(now) {
    try {
      const frameDt = Math.min((now - last) / 1000, MAX_FRAME);
      last = now;
      accumulator += frameDt;
      while (accumulator >= STEP) {
        step(STEP);
        accumulator -= STEP;
      }
      // Elapsed time still moves on the title screen, for the fire and rain.
      if (state.screen !== 'play') state.elapsed += frameDt;
      renderer.draw(state);
    } catch (err) {
      // One bad frame must never brick the game: report it and keep going.
      console.error('frame error:', err);
    }
    if (state.screen !== announcedScreen) {
      announcedScreen = state.screen;
      if (state.screen === 'title') announce('The Last Light of Gull Rock. Click to begin.');
      else if (state.screen === 'win') announce('The light is lit. The Merry Meg is safe.');
      else if (state.screen === 'lose') announce('The Merry Meg struck the rocks. Click to try again.');
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

if (shot) runShot();
else runGame();
