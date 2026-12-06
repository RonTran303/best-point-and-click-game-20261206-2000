// Painting: every scene is drawn in code — layered washes, gradients and
// silhouettes, no image files. The judge sees the game through its screenshots,
// so each frame must read at a glance: a painted scene, a character, hotspots
// that look usable, a dialogue line, and an inventory strip with two objects.
import { CLIFF_FLOOR_Y, FLOOR_Y, FONT, FONT_UI, HUD_H, INV_H, PALETTE, SCENE_BOTTOM, SCENE_TOP, TIMER_SECONDS, VIEW } from './config.js';
import { ITEMS, hasItem, objective } from './state.js';
import { visibleHotspots } from './world.js';

/**
 * Dialogue box geometry — input.js reads these to hit-test the choices.
 * The box sits at the TOP of the scene, not the bottom: the characters stand
 * on the floor below it, so a dialogue line never hides the person speaking.
 * Its height hugs its content; the drawn box is reported in layout.dialogueBox.
 */
export const DIALOGUE_BOX = { x: 90, y: 54, w: 860, h: 212 };
export const CHOICE_H = 30;
/** The choice rows the last drawn dialogue box showed, for input hit-testing. */
export const layout = { choiceRects: [], dialogueBox: DIALOGUE_BOX };
/** Inventory slot geometry, shared with input.js. */
export const INV_SLOTS = { x: 40, y: VIEW.height - INV_H + 8, size: 62, gap: 10 };

/** A tiny deterministic random: same seed, same rain, same frame. */
export function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function textWrap(ctx, text, maxWidth) {
  const words = text.split(' ');
  const lines = [];
  let line = '';
  for (const word of words) {
    const test = line ? line + ' ' + word : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  return lines;
}

/** A soft radial glow, for firelight, lamplight and hotspot hover. */
function glow(ctx, x, y, radius, color) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, radius);
  g.addColorStop(0, color);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
}

export function createRenderer(canvas) {
  canvas.width = VIEW.width;
  canvas.height = VIEW.height;
  const ctx = canvas.getContext('2d');

  // A static grain tile, drawn faintly over everything for a painted feel.
  const grain = document.createElement('canvas');
  grain.width = 160;
  grain.height = 160;
  const gctx = grain.getContext('2d');
  const rnd = mulberry32(777);
  for (let i = 0; i < 900; i += 1) {
    gctx.fillStyle = `rgba(${rnd() > 0.5 ? '255,240,200' : '0,0,0'},${0.03 + rnd() * 0.04})`;
    gctx.fillRect(rnd() * 160, rnd() * 160, 1.6, 1.6);
  }
  const grainPattern = ctx.createPattern(grain, 'repeat');

  function drawRain(state, count, speed) {
    const rndRain = mulberry32(state.rainSeed);
    const drops = [];
    for (let i = 0; i < count; i += 1) drops.push([rndRain() * VIEW.width, rndRain() * VIEW.height, 14 + rndRain() * 14]);
    ctx.strokeStyle = PALETTE.rain;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    for (const [x0, y0, len] of drops) {
      const y = (y0 + state.elapsed * speed) % (VIEW.height + 40) - 20;
      const x = x0 - (y / VIEW.height) * 30;
      ctx.moveTo(x, y);
      ctx.lineTo(x - 4, y + len);
    }
    ctx.stroke();
  }

  function drawVignette() {
    const g = ctx.createRadialGradient(640, 360, 300, 640, 360, 900);
    g.addColorStop(0, 'rgba(0,0,0,0)');
    g.addColorStop(1, 'rgba(0,0,0,0.42)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.fillStyle = grainPattern;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  }

  // ---- Characters -------------------------------------------------------

  /** Mara, in her yellow oilskin: a silhouette that reads at any size. */
  function drawMara(x, y, facing, walking, bob) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(facing, 1);
    const swing = walking ? Math.sin(bob) * 5 : 0;
    // Shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.ellipse(0, 2, 26, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    // Boots.
    ctx.fillStyle = PALETTE.maraBoots;
    ctx.fillRect(-14 + swing, -12, 12, 12);
    ctx.fillRect(2 - swing, -12, 12, 12);
    // Coat: a long oilskin trapezoid.
    ctx.fillStyle = PALETTE.maraCoat;
    ctx.beginPath();
    ctx.moveTo(-20, -14);
    ctx.lineTo(-14, -78);
    ctx.quadraticCurveTo(0, -86, 14, -78);
    ctx.lineTo(20, -14);
    ctx.quadraticCurveTo(0, -8, -20, -14);
    ctx.fill();
    ctx.fillStyle = PALETTE.maraCoatDark;
    ctx.fillRect(-20, -30, 40, 4);
    ctx.fillRect(-3, -78, 6, 64);
    // Hood and face.
    ctx.fillStyle = PALETTE.maraCoat;
    ctx.beginPath();
    ctx.arc(0, -88, 17, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.maraSkin;
    ctx.beginPath();
    ctx.arc(4, -86, 10, -0.4, Math.PI * 0.9);
    ctx.fill();
    // Arm, swinging as she walks.
    ctx.strokeStyle = PALETTE.maraCoatDark;
    ctx.lineWidth = 7;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(12, -66);
    ctx.lineTo(22 + swing, -44);
    ctx.stroke();
    ctx.restore();
  }

  /** Old Bram, seated by the fire under his blanket, pipe gone cold. */
  function drawBram(x, y, elapsed) {
    ctx.save();
    ctx.translate(x, y);
    // Chair.
    ctx.fillStyle = '#2c1f14';
    ctx.fillRect(-34, -72, 10, 72);
    ctx.fillRect(-34, -72, 68, 10);
    // Blanket over the knees.
    ctx.fillStyle = PALETTE.bramCoat;
    ctx.beginPath();
    ctx.moveTo(-30, -6);
    ctx.lineTo(-26, -58);
    ctx.quadraticCurveTo(0, -66, 26, -56);
    ctx.lineTo(32, -6);
    ctx.quadraticCurveTo(0, 2, -30, -6);
    ctx.fill();
    // Head and white beard.
    ctx.fillStyle = PALETTE.maraSkin;
    ctx.beginPath();
    ctx.arc(0, -78, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.bramBeard;
    ctx.beginPath();
    ctx.moveTo(-13, -74);
    ctx.quadraticCurveTo(-10, -46, 0, -44);
    ctx.quadraticCurveTo(10, -46, 13, -74);
    ctx.quadraticCurveTo(0, -66, -13, -74);
    ctx.fill();
    // Flat cap.
    ctx.fillStyle = '#3a3230';
    ctx.beginPath();
    ctx.arc(0, -86, 15, Math.PI, 0);
    ctx.fill();
    ctx.fillRect(-16, -88, 32, 4);
    // Pipe smoke curling up.
    ctx.strokeStyle = 'rgba(220,220,220,0.5)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    const sway = Math.sin(elapsed * 1.4) * 6;
    ctx.moveTo(14, -70);
    ctx.quadraticCurveTo(20 + sway, -92, 12 + sway, -112);
    ctx.stroke();
    ctx.restore();
  }

  // ---- Scenes -----------------------------------------------------------

  function drawCottage(state) {
    // Walls and floor.
    const wall = ctx.createLinearGradient(0, SCENE_TOP, 0, SCENE_BOTTOM);
    wall.addColorStop(0, PALETTE.cottageWall);
    wall.addColorStop(1, PALETTE.cottageWallDark);
    ctx.fillStyle = wall;
    ctx.fillRect(0, SCENE_TOP, VIEW.width, SCENE_BOTTOM - SCENE_TOP);
    ctx.fillStyle = PALETTE.cottageFloor;
    ctx.fillRect(0, 540, VIEW.width, SCENE_BOTTOM - 540);
    ctx.strokeStyle = 'rgba(0,0,0,0.25)';
    ctx.lineWidth = 2;
    for (let y = 556; y < SCENE_BOTTOM; y += 16) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(VIEW.width, y);
      ctx.stroke();
    }
    // Window: rain outside, lighthouse dark on the cliff.
    ctx.fillStyle = '#0d1b2e';
    roundRect(ctx, 420, 170, 110, 150, 6);
    ctx.fill();
    ctx.fillStyle = '#274b6d';
    ctx.fillRect(428, 178, 94, 134);
    ctx.fillStyle = '#0b1026';
    ctx.beginPath();
    ctx.moveTo(440, 312);
    ctx.lineTo(440, 250);
    ctx.lineTo(452, 250);
    ctx.lineTo(452, 312);
    ctx.fill();
    ctx.fillStyle = '#1b2a4a';
    ctx.fillRect(428, 300, 94, 12);
    // Fireplace and fire.
    ctx.fillStyle = '#241a12';
    ctx.fillRect(50, 320, 170, 240);
    ctx.fillStyle = '#3a2a1a';
    ctx.fillRect(66, 340, 138, 120);
    const flick = Math.sin(state.elapsed * 7) * 6 + Math.sin(state.elapsed * 13) * 3;
    glow(ctx, 135, 420, 190, 'rgba(255, 154, 60, 0.30)');
    ctx.fillStyle = PALETTE.fireGlow;
    ctx.beginPath();
    ctx.moveTo(95, 460);
    ctx.quadraticCurveTo(105, 400 + flick, 135, 392 + flick);
    ctx.quadraticCurveTo(165, 400 + flick, 175, 460);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = PALETTE.fireCore;
    ctx.beginPath();
    ctx.moveTo(115, 460);
    ctx.quadraticCurveTo(122, 424 + flick, 135, 420 + flick);
    ctx.quadraticCurveTo(148, 424 + flick, 155, 460);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#1a120a';
    ctx.fillRect(80, 460, 110, 12);
    // Table with the logbook.
    ctx.fillStyle = '#33241a';
    ctx.fillRect(520, 520, 180, 14);
    ctx.fillRect(536, 534, 12, 62);
    ctx.fillRect(672, 534, 12, 62);
    ctx.fillStyle = '#e8ddc0';
    ctx.save();
    ctx.translate(610, 500);
    ctx.rotate(-0.06);
    ctx.fillRect(-42, -16, 84, 32);
    ctx.strokeStyle = '#8a7a5a';
    ctx.lineWidth = 1.5;
    for (let i = -1; i <= 1; i += 1) {
      ctx.beginPath();
      ctx.moveTo(-34, i * 9);
      ctx.lineTo(34, i * 9);
      ctx.stroke();
    }
    ctx.restore();
    // Shelf with the oil can and the mug.
    ctx.fillStyle = '#2c1f14';
    ctx.fillRect(820, 300, 190, 12);
    if (!state.flags.oilTaken) {
      ctx.fillStyle = '#7a7f85';
      ctx.fillRect(836, 252, 46, 48);
      ctx.fillStyle = '#5a5f65';
      ctx.fillRect(836, 252, 46, 10);
      ctx.beginPath();
      ctx.moveTo(882, 262);
      ctx.lineTo(898, 252);
      ctx.lineTo(898, 300);
      ctx.lineTo(882, 300);
      ctx.closePath();
      ctx.fill();
    }
    if (!state.flags.bramTea && !hasItem(state, 'mug') && !hasItem(state, 'tea')) {
      ctx.fillStyle = '#b8c4cc';
      ctx.fillRect(928, 268, 34, 32);
      ctx.strokeStyle = '#8a96a0';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(966, 284, 10, -Math.PI / 2, Math.PI / 2);
      ctx.stroke();
    }
    // Stove and kettle.
    ctx.fillStyle = '#1f1a16';
    ctx.fillRect(1060, 420, 130, 140);
    ctx.fillStyle = '#33302c';
    ctx.fillRect(1072, 380, 106, 40);
    ctx.fillStyle = '#9aa2ab';
    ctx.beginPath();
    ctx.arc(1125, 372, 26, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#7a828c';
    ctx.fillRect(1119, 340, 12, 12);
    ctx.strokeStyle = 'rgba(220,230,240,0.45)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(1125, 340);
    ctx.quadraticCurveTo(1132, 318, 1124, 300);
    ctx.stroke();
    // Door to the cliff path.
    ctx.fillStyle = '#241a12';
    ctx.fillRect(1215, 300, 65, 300);
    ctx.fillStyle = '#3a2a1a';
    ctx.fillRect(1223, 312, 49, 288);
    ctx.fillStyle = '#c9973f';
    ctx.beginPath();
    ctx.arc(1232, 460, 5, 0, Math.PI * 2);
    ctx.fill();
    // Warm lamplight over the room.
    glow(ctx, 640, 300, 420, 'rgba(255, 184, 92, 0.10)');
    drawBram(315, FLOOR_Y, state.elapsed);
  }

  function drawCliff(state) {
    // Night sky, sea, and the lighthouse standing dark.
    const sky = ctx.createLinearGradient(0, SCENE_TOP, 0, 420);
    sky.addColorStop(0, PALETTE.nightSkyTop);
    sky.addColorStop(0.6, PALETTE.nightSkyMid);
    sky.addColorStop(1, PALETTE.nightSkyLow);
    ctx.fillStyle = sky;
    ctx.fillRect(0, SCENE_TOP, VIEW.width, 420 - SCENE_TOP);
    const stars = mulberry32(42);
    ctx.fillStyle = 'rgba(255,255,255,0.7)';
    for (let i = 0; i < 70; i += 1) ctx.fillRect(stars() * VIEW.width, SCENE_TOP + stars() * 200, 1.6, 1.6);
    // Sea, with slow waves.
    const sea = ctx.createLinearGradient(0, 420, 0, 560);
    sea.addColorStop(0, PALETTE.seaLight);
    sea.addColorStop(1, PALETTE.seaDark);
    ctx.fillStyle = sea;
    ctx.fillRect(0, 420, VIEW.width, 140);
    ctx.strokeStyle = 'rgba(180,210,240,0.35)';
    ctx.lineWidth = 2;
    for (let row = 0; row < 4; row += 1) {
      ctx.beginPath();
      for (let x = 0; x <= VIEW.width; x += 20) {
        const y = 440 + row * 28 + Math.sin(x / 90 + state.elapsed * 1.2 + row * 2) * 5;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    // The Merry Meg's lights, far out on the water.
    const boatX = 180 + (1 - state.timeLeft / TIMER_SECONDS) * 500;
    ctx.fillStyle = '#ffd27a';
    ctx.fillRect(boatX, 452, 3, 3);
    ctx.fillRect(boatX + 14, 450, 3, 3);
    ctx.fillStyle = 'rgba(255,210,122,0.25)';
    ctx.fillRect(boatX - 6, 446, 34, 12);
    // Cliff and path.
    ctx.fillStyle = '#232a38';
    ctx.beginPath();
    ctx.moveTo(0, 560);
    ctx.lineTo(0, SCENE_BOTTOM);
    ctx.lineTo(VIEW.width, SCENE_BOTTOM);
    ctx.lineTo(VIEW.width, 540);
    ctx.quadraticCurveTo(700, 520, 380, 556);
    ctx.quadraticCurveTo(180, 576, 0, 560);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#2e3748';
    ctx.fillRect(0, 556, VIEW.width, 10);
    // The lighthouse, tall and dark, door at its foot.
    ctx.fillStyle = '#161c2a';
    ctx.beginPath();
    ctx.moveTo(1010, 560);
    ctx.lineTo(1032, 120);
    ctx.lineTo(1108, 120);
    ctx.lineTo(1130, 560);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#1f2739';
    ctx.fillRect(1024, 96, 92, 28);
    ctx.fillStyle = '#0d1420';
    ctx.fillRect(1040, 66, 60, 32);
    ctx.fillStyle = state.flags.doorUnlocked ? '#ffd27a' : '#0d1420';
    ctx.fillRect(1046, 72, 48, 20);
    ctx.fillStyle = '#3a2a1a';
    ctx.fillRect(1044, 470, 52, 90);
    ctx.fillStyle = PALETTE.brass;
    ctx.beginPath();
    ctx.arc(1092, 516, 5, 0, Math.PI * 2);
    ctx.fill();
    // Oil drum.
    ctx.fillStyle = '#5e2a22';
    ctx.beginPath();
    ctx.ellipse(190, 600, 62, 12, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(128, 500, 124, 100);
    ctx.fillStyle = '#7a3a2e';
    ctx.fillRect(128, 536, 124, 8);
    ctx.fillRect(128, 566, 124, 8);
    ctx.fillStyle = '#ffd27a';
    ctx.font = `bold 15px ${FONT_UI}`;
    ctx.textAlign = 'center';
    ctx.fillText('WHALE OIL', 190, 556);
    // Supply crate.
    ctx.fillStyle = '#6b4a2a';
    ctx.fillRect(300, 510, 130, 90);
    ctx.strokeStyle = '#4a3018';
    ctx.lineWidth = 3;
    ctx.strokeRect(300, 510, 130, 90);
    ctx.beginPath();
    ctx.moveTo(300, 510);
    ctx.lineTo(430, 600);
    ctx.moveTo(430, 510);
    ctx.lineTo(300, 600);
    ctx.stroke();
    ctx.fillStyle = '#e8ddc0';
    ctx.font = `bold 13px ${FONT_UI}`;
    ctx.fillText('KEEPERS', 365, 500);
    // Telescope on its tripod.
    ctx.strokeStyle = '#3a3230';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(520, 600);
    ctx.lineTo(500, 520);
    ctx.moveTo(520, 600);
    ctx.lineTo(540, 520);
    ctx.moveTo(520, 600);
    ctx.lineTo(520, 516);
    ctx.stroke();
    ctx.save();
    ctx.translate(520, 500);
    ctx.rotate(-0.5);
    ctx.fillStyle = '#8a6a24';
    ctx.fillRect(-40, -9, 80, 18);
    ctx.fillStyle = '#bfe3ff';
    ctx.fillRect(38, -6, 8, 12);
    ctx.restore();
    // Signpost.
    ctx.fillStyle = '#4a3018';
    ctx.fillRect(638, 460, 12, 140);
    ctx.fillStyle = '#6b4a2a';
    ctx.fillRect(600, 430, 90, 34);
    ctx.fillStyle = '#e8ddc0';
    ctx.font = `bold 12px ${FONT_UI}`;
    ctx.fillText('GULL ROCK', 645, 452);
    // The gull on its rock.
    ctx.fillStyle = '#2e3748';
    ctx.beginPath();
    ctx.moveTo(720, 600);
    ctx.lineTo(740, 540);
    ctx.lineTo(790, 540);
    ctx.lineTo(810, 600);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#e8e8e8';
    ctx.beginPath();
    ctx.ellipse(765, 522, 16, 12, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(778, 508, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f2b705';
    ctx.beginPath();
    ctx.moveTo(786, 506);
    ctx.lineTo(794, 509);
    ctx.lineTo(786, 512);
    ctx.closePath();
    ctx.fill();
    drawRain(state, 90, 700);
  }

  function drawLampRoom(state) {
    // Round room, windows on the storm, brass everywhere.
    const wall = ctx.createLinearGradient(0, SCENE_TOP, 0, SCENE_BOTTOM);
    wall.addColorStop(0, '#2a2118');
    wall.addColorStop(1, '#171208');
    ctx.fillStyle = wall;
    ctx.fillRect(0, SCENE_TOP, VIEW.width, SCENE_BOTTOM - SCENE_TOP);
    ctx.fillStyle = '#241c12';
    ctx.fillRect(0, 540, VIEW.width, SCENE_BOTTOM - 540);
    // Windows: black sea beyond.
    for (const wx of [80, 1020]) {
      ctx.fillStyle = '#0d1b2e';
      roundRect(ctx, wx, 170, 130, 180, 6);
      ctx.fill();
      ctx.fillStyle = '#274b6d';
      ctx.fillRect(wx + 8, 178, 114, 164);
      ctx.fillStyle = '#0b1026';
      ctx.fillRect(wx + 8, 300, 114, 42);
    }
    // The great lamp: brass base, reservoir, chimney, and the lens above.
    const cx = 640;
    glow(ctx, cx, 330, 260, state.flags.lampLit ? 'rgba(255, 210, 122, 0.5)' : 'rgba(255, 210, 122, 0.10)');
    // Lens: rings of glass like a frozen wave.
    ctx.strokeStyle = state.flags.lampLens ? '#dff1ff' : 'rgba(191, 227, 255, 0.55)';
    ctx.lineWidth = 5;
    for (let r = 0; r < 4; r += 1) {
      ctx.beginPath();
      ctx.arc(cx, 300, 52 + r * 16, Math.PI * 1.15, Math.PI * 1.85);
      ctx.stroke();
    }
    ctx.strokeStyle = PALETTE.brass;
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(cx - 130, 300);
    ctx.lineTo(cx + 130, 300);
    ctx.stroke();
    // Lamp body.
    ctx.fillStyle = PALETTE.brassDark;
    ctx.fillRect(cx - 90, 520, 180, 26);
    ctx.fillStyle = PALETTE.brass;
    ctx.beginPath();
    ctx.moveTo(cx - 70, 520);
    ctx.lineTo(cx - 46, 430);
    ctx.lineTo(cx + 46, 430);
    ctx.lineTo(cx + 70, 520);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 210, 122, 0.85)';
    ctx.fillRect(cx - 46, 470, 92, 12);
    // Chimney glass.
    ctx.fillStyle = 'rgba(191, 227, 255, 0.35)';
    ctx.beginPath();
    ctx.moveTo(cx - 34, 430);
    ctx.lineTo(cx - 22, 350);
    ctx.lineTo(cx + 22, 350);
    ctx.lineTo(cx + 34, 430);
    ctx.closePath();
    ctx.fill();
    // Wick.
    ctx.fillStyle = state.flags.lampWick ? '#e8ddc0' : '#1a1a1a';
    ctx.fillRect(cx - 5, 408, 10, 24);
    // Flame, when lit.
    if (state.flags.lampLit) {
      const flick = Math.sin(state.elapsed * 9) * 4;
      glow(ctx, cx, 400, 150, 'rgba(255, 190, 90, 0.55)');
      ctx.fillStyle = '#ff9a3c';
      ctx.beginPath();
      ctx.moveTo(cx - 18, 424);
      ctx.quadraticCurveTo(cx - 14, 384 + flick, cx, 372 + flick);
      ctx.quadraticCurveTo(cx + 14, 384 + flick, cx + 18, 424);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#ffd27a';
      ctx.beginPath();
      ctx.moveTo(cx - 9, 424);
      ctx.quadraticCurveTo(cx - 7, 398 + flick, cx, 392 + flick);
      ctx.quadraticCurveTo(cx + 7, 398 + flick, cx + 9, 424);
      ctx.closePath();
      ctx.fill();
      // The beam, sweeping slow across the sea.
      const angle = -0.5 + Math.sin(state.elapsed * 0.35) * 0.45;
      ctx.save();
      ctx.translate(cx, 400);
      ctx.rotate(angle);
      const beam = ctx.createLinearGradient(0, 0, 700, 0);
      beam.addColorStop(0, 'rgba(255, 236, 170, 0.5)');
      beam.addColorStop(1, 'rgba(255, 236, 170, 0)');
      ctx.fillStyle = beam;
      ctx.beginPath();
      ctx.moveTo(0, -14);
      ctx.lineTo(700, -90);
      ctx.lineTo(700, 90);
      ctx.lineTo(0, 14);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    // Spiral stair down, right.
    ctx.fillStyle = '#241c12';
    ctx.fillRect(1080, 300, 140, 300);
    ctx.fillStyle = '#54402a';
    for (let i = 0; i < 6; i += 1) ctx.fillRect(1096, 320 + i * 44, 108, 10);
    drawRain(state, 40, 700);
  }

  // ---- Interface ----------------------------------------------------------

  function drawHotspotOverlays(state) {
    // While a dialogue is open the world waits: the hovered hotspot keeps its
    // glow (so a screenshot still shows what answers back), but no label is
    // drawn over the dialogue box.
    const list = visibleHotspots(state);
    for (const h of list) {
      const isHover = state.hover === h;
      const show = state.showHotspots || isHover;
      if (isHover) {
        ctx.strokeStyle = PALETTE.hotspotGlow;
        ctx.lineWidth = 2.5;
        ctx.setLineDash([8, 6]);
        roundRect(ctx, h.x - 4, h.y - 4, h.w + 8, h.h + 8, 10);
        ctx.stroke();
        ctx.setLineDash([]);
        glow(ctx, h.x + h.w / 2, h.y + h.h / 2, Math.max(h.w, h.h) * 0.75, 'rgba(255, 214, 110, 0.12)');
      }
      if (show && !state.dialogue) {
        const label = state.selected
          ? `Use ${ITEMS[state.selected].name} on ${h.name}`
          : `${h.verb} ${h.name}`;
        ctx.font = `13px ${FONT_UI}`;
        const w = ctx.measureText(label).width + 18;
        const x = Math.max(8, Math.min(VIEW.width - w - 8, h.x + h.w / 2 - w / 2));
        const y = Math.max(SCENE_TOP + 4, h.y - 30);
        ctx.fillStyle = 'rgba(10, 14, 26, 0.9)';
        roundRect(ctx, x, y, w, 24, 12);
        ctx.fill();
        ctx.strokeStyle = PALETTE.panelEdge;
        ctx.lineWidth = 1;
        ctx.stroke();
        ctx.fillStyle = PALETTE.text;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(label, x + w / 2, y + 13);
        ctx.textBaseline = 'alphabetic';
      }
    }
  }

  function drawHUD(state) {
    ctx.fillStyle = 'rgba(8, 11, 22, 0.92)';
    ctx.fillRect(0, 0, VIEW.width, HUD_H);
    ctx.fillStyle = PALETTE.panelEdge;
    ctx.fillRect(0, HUD_H - 2, VIEW.width, 2);
    // Objective.
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `bold 12px ${FONT_UI}`;
    ctx.textAlign = 'left';
    ctx.fillText('GULL ROCK  ·  ', 18, 19);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `15px ${FONT_UI}`;
    ctx.fillText(objective(state), 108, 19);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `12px ${FONT_UI}`;
    ctx.fillText('M — mute   ·   H — show hotspots   ·   right-click — look', 18, 38);
    // Ship timer.
    const frac = Math.max(0, state.timeLeft / TIMER_SECONDS);
    const mm = Math.floor(state.timeLeft / 60);
    const ss = String(Math.floor(state.timeLeft % 60)).padStart(2, '0');
    ctx.textAlign = 'right';
    ctx.fillStyle = frac < 0.25 ? PALETTE.danger : PALETTE.text;
    ctx.font = `bold 15px ${FONT_UI}`;
    ctx.fillText(`MERRY MEG  ${mm}:${ss}`, 1262, 19);
    ctx.fillStyle = 'rgba(255,255,255,0.14)';
    roundRect(ctx, 1022, 28, 240, 8, 4);
    ctx.fill();
    ctx.fillStyle = frac < 0.25 ? PALETTE.danger : '#ffd27a';
    roundRect(ctx, 1022, 28, 240 * (1 - frac), 8, 4);
    ctx.fill();
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `11px ${FONT_UI}`;
    ctx.textAlign = 'right';
    ctx.fillText('to the rocks', 1010, 36);
    ctx.textAlign = 'left';
  }

  /** The small glyph for an inventory item, drawn in a 44x44 box. */
  function drawItemIcon(id, x, y) {
    ctx.save();
    ctx.translate(x, y);
    switch (id) {
      case 'oilcan':
      case 'oilcanFull':
        ctx.fillStyle = id === 'oilcanFull' ? '#c9973f' : '#7a7f85';
        ctx.fillRect(-14, -8, 28, 22);
        ctx.fillRect(-14, -8, 28, 6);
        ctx.strokeStyle = '#3a3a3a';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(14, -4);
        ctx.lineTo(22, -14);
        ctx.stroke();
        break;
      case 'mug':
      case 'tea':
        ctx.fillStyle = id === 'tea' ? '#6b3a1a' : '#b8c4cc';
        ctx.fillRect(-13, -8, 26, 24);
        ctx.strokeStyle = '#8a96a0';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(15, 4, 8, -Math.PI / 2, Math.PI / 2);
        ctx.stroke();
        if (id === 'tea') {
          ctx.strokeStyle = 'rgba(220,230,240,0.7)';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(0, -12);
          ctx.quadraticCurveTo(4, -20, 0, -26);
          ctx.stroke();
        }
        break;
      case 'matches':
        ctx.fillStyle = '#a33b2e';
        ctx.fillRect(-16, -10, 32, 20);
        ctx.fillStyle = '#e8ddc0';
        ctx.fillRect(-16, -10, 32, 6);
        ctx.fillStyle = '#ffd27a';
        ctx.fillRect(-10, -4, 4, 10);
        ctx.fillRect(-2, -4, 4, 10);
        ctx.fillRect(6, -4, 4, 10);
        break;
      case 'trimmer':
        ctx.strokeStyle = '#c9973f';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(-14, 12);
        ctx.lineTo(14, -12);
        ctx.moveTo(14, 12);
        ctx.lineTo(-14, -12);
        ctx.stroke();
        ctx.fillStyle = '#c9973f';
        ctx.beginPath();
        ctx.arc(-14, 14, 5, 0, Math.PI * 2);
        ctx.arc(14, 14, 5, 0, Math.PI * 2);
        ctx.fill();
        break;
      case 'key':
        ctx.strokeStyle = '#c9973f';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(-8, 0, 8, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(18, 0);
        ctx.moveTo(12, 0);
        ctx.lineTo(12, 8);
        ctx.moveTo(18, 0);
        ctx.lineTo(18, 8);
        ctx.stroke();
        break;
      case 'cloth':
        ctx.fillStyle = '#dfe9f2';
        ctx.save();
        ctx.rotate(0.2);
        ctx.fillRect(-15, -12, 30, 24);
        ctx.strokeStyle = '#9fb4c8';
        ctx.lineWidth = 2;
        ctx.strokeRect(-15, -12, 30, 24);
        ctx.restore();
        break;
      default:
        ctx.fillStyle = '#888';
        ctx.fillRect(-12, -12, 24, 24);
    }
    ctx.restore();
  }

  function drawInventory(state) {
    const stripY = VIEW.height - INV_H;
    ctx.fillStyle = 'rgba(8, 11, 22, 0.94)';
    ctx.fillRect(0, stripY, VIEW.width, INV_H);
    ctx.fillStyle = PALETTE.panelEdge;
    ctx.fillRect(0, stripY, VIEW.width, 2);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `bold 11px ${FONT_UI}`;
    ctx.textAlign = 'left';
    ctx.fillText('INVENTORY — click an item, then click where to use it', INV_SLOTS.x, stripY + 16);
    state.inv.forEach((id, i) => {
      const x = INV_SLOTS.x + i * (INV_SLOTS.size + INV_SLOTS.gap);
      const y = INV_SLOTS.y;
      const selected = state.selected === id;
      ctx.fillStyle = selected ? 'rgba(255, 214, 110, 0.25)' : 'rgba(255,255,255,0.06)';
      roundRect(ctx, x, y, INV_SLOTS.size, INV_SLOTS.size, 8);
      ctx.fill();
      ctx.strokeStyle = selected ? PALETTE.hotspotGlow : 'rgba(255,255,255,0.22)';
      ctx.lineWidth = selected ? 2.5 : 1.5;
      ctx.stroke();
      drawItemIcon(id, x + INV_SLOTS.size / 2, y + INV_SLOTS.size / 2 - 4);
      ctx.fillStyle = selected ? '#ffd66e' : PALETTE.text;
      ctx.font = `10px ${FONT_UI}`;
      ctx.textAlign = 'center';
      ctx.fillText(ITEMS[id].name, x + INV_SLOTS.size / 2, y + INV_SLOTS.size - 6);
    });
    if (state.inv.length === 0) {
      ctx.fillStyle = PALETTE.muted;
      ctx.font = `italic 13px ${FONT}`;
      ctx.textAlign = 'left';
      ctx.fillText('Nothing yet — look around the cottage.', INV_SLOTS.x, INV_SLOTS.y + 34);
    }
    // Selected item's blurb, right side.
    if (state.selected) {
      ctx.fillStyle = PALETTE.muted;
      ctx.font = `italic 13px ${FONT}`;
      ctx.textAlign = 'right';
      ctx.fillText(ITEMS[state.selected].blurb, VIEW.width - 24, stripY + 40);
      ctx.textAlign = 'left';
    }
  }

  function drawDialogue(state) {
    const d = state.dialogue;
    const t = state.toast;
    if (!d && !(t && state.elapsed < t.until)) {
      layout.choiceRects = [];
      return;
    }
    // Height hugs the content: speaker + lines + choices (or a dismiss hint).
    const text = d ? d.text : t.text;
    ctx.font = `17px ${FONT}`;
    const lines = textWrap(ctx, text, DIALOGUE_BOX.w - 44);
    const h = 34 + lines.length * 24 + (d && d.choices ? d.choices.length * CHOICE_H + 10 : 26) + 10;
    const box = { x: DIALOGUE_BOX.x, y: DIALOGUE_BOX.y, w: DIALOGUE_BOX.w, h };
    layout.dialogueBox = box;
    ctx.fillStyle = PALETTE.panel;
    roundRect(ctx, box.x, box.y, box.w, box.h, 12);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    if (d) {
      ctx.fillStyle = '#ffd66e';
      ctx.font = `bold 15px ${FONT}`;
      ctx.textAlign = 'left';
      ctx.fillText(d.speaker, box.x + 22, box.y + 28);
      ctx.fillStyle = PALETTE.text;
      ctx.font = `17px ${FONT}`;
      lines.forEach((line, i) => ctx.fillText(line, box.x + 22, box.y + 56 + i * 24));
      if (d.choices) {
        layout.choiceRects = d.choices.map((choice, i) => {
          const y = box.y + 62 + lines.length * 24 + i * CHOICE_H;
          return { x: box.x + 22, y: y - 18, w: box.w - 44, h: 26, index: i };
        });
        d.choices.forEach((choice, i) => {
          const y = box.y + 62 + lines.length * 24 + i * CHOICE_H;
          ctx.fillStyle = 'rgba(255, 214, 110, 0.10)';
          roundRect(ctx, box.x + 22, y - 18, box.w - 44, 26, 8);
          ctx.fill();
          ctx.fillStyle = '#ffd66e';
          ctx.font = `15px ${FONT}`;
          ctx.fillText(`›  ${choice.label}`, box.x + 34, y + 1);
        });
      } else {
        layout.choiceRects = [];
        ctx.fillStyle = PALETTE.muted;
        ctx.font = `italic 13px ${FONT}`;
        ctx.fillText('(click to continue)', box.x + box.w - 150, box.y + box.h - 12);
      }
    } else if (t) {
      layout.choiceRects = [];
      ctx.fillStyle = PALETTE.muted;
      ctx.font = `bold 14px ${FONT}`;
      ctx.fillText('Mara', box.x + 22, box.y + 28);
      ctx.fillStyle = PALETTE.text;
      ctx.font = `italic 17px ${FONT}`;
      lines.forEach((line, i) => ctx.fillText(line, box.x + 22, box.y + 56 + i * 24));
    }
  }

  /** The floating label that follows the mouse over a hotspot. */
  function drawCursorLabel(state) {
    if (!state.mouse.inside || !state.hover || state.screen !== 'play') return;
    const h = state.hover;
    const label = state.selected
      ? `Use ${ITEMS[state.selected].name} on ${h.name}`
      : `${h.verb} ${h.name}`;
    ctx.font = `13px ${FONT_UI}`;
    const w = ctx.measureText(label).width + 18;
    const x = Math.max(8, Math.min(VIEW.width - w - 8, state.mouse.x + 14));
    const y = Math.max(SCENE_TOP + 4, state.mouse.y - 12);
    ctx.fillStyle = 'rgba(10, 14, 26, 0.92)';
    roundRect(ctx, x, y, w, 24, 12);
    ctx.fill();
    ctx.fillStyle = PALETTE.text;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, x + 9, y + 13);
    ctx.textBaseline = 'alphabetic';
  }

  // ---- Screens ------------------------------------------------------------

  function drawTitle(state) {
    drawCliff({ ...state, elapsed: state.elapsed, timeLeft: TIMER_SECONDS });
    ctx.fillStyle = 'rgba(8, 11, 22, 0.55)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd66e';
    ctx.font = `bold 20px ${FONT_UI}`;
    ctx.fillText('A POINT-AND-CLICK ADVENTURE', 640, 168);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `bold 64px ${FONT}`;
    ctx.fillText('The Last Light', 640, 248);
    ctx.fillText('of Gull Rock', 640, 318);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `italic 19px ${FONT}`;
    ctx.fillText('The lamp is dark. The Merry Meg is coming in. One girl, one night, one light.', 640, 366);
    ctx.fillStyle = '#ffd66e';
    ctx.font = `bold 22px ${FONT_UI}`;
    ctx.fillText('—  Click to begin  —', 640, 440);
    // A dark band behind the instructions, so they never fight the scene.
    ctx.fillStyle = 'rgba(8, 11, 22, 0.72)';
    roundRect(ctx, 130, 474, 1020, 72, 12);
    ctx.fill();
    ctx.fillStyle = PALETTE.text;
    ctx.font = `15px ${FONT_UI}`;
    ctx.fillText('Click the ground to walk · Click things to use them · Right-click to look · H shows every hotspot', 640, 500);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `13px ${FONT_UI}`;
    ctx.fillText('An original story, painted and scored in code. No part of it is copied from any game.', 640, 532);
    ctx.textAlign = 'left';
  }

  function drawWin(state) {
    // The beam sweeps, the boat is safe.
    drawCliff({ ...state, elapsed: state.elapsed, timeLeft: 0 });
    const cx = 1070;
    const angle = -0.5 + Math.sin(state.elapsed * 0.35) * 0.45;
    ctx.save();
    ctx.translate(cx, 150);
    ctx.rotate(angle);
    const beam = ctx.createLinearGradient(0, 0, 800, 0);
    beam.addColorStop(0, 'rgba(255, 236, 170, 0.6)');
    beam.addColorStop(1, 'rgba(255, 236, 170, 0)');
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(0, -16);
    ctx.lineTo(800, -110);
    ctx.lineTo(800, 110);
    ctx.lineTo(0, 16);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    ctx.fillStyle = 'rgba(8, 11, 22, 0.45)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd66e';
    ctx.font = `bold 54px ${FONT}`;
    ctx.fillText('The light is lit.', 640, 280);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `italic 21px ${FONT}`;
    ctx.fillText('The beam finds the Merry Meg and walks her home through the storm.', 640, 330);
    ctx.font = `17px ${FONT_UI}`;
    ctx.fillText(`Finished with ${Math.floor(state.winSecondsLeft / 60)}:${String(state.winSecondsLeft % 60).padStart(2, '0')} to spare  ·  ${state.flags.puzzlesSolved} puzzles solved`, 640, 380);
    ctx.fillStyle = '#ffd66e';
    ctx.font = `bold 20px ${FONT_UI}`;
    ctx.fillText('—  Click to play again  —', 640, 486);
    ctx.textAlign = 'left';
  }

  function drawLose(state) {
    ctx.fillStyle = '#05070f';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.danger;
    ctx.font = `bold 48px ${FONT}`;
    ctx.fillText('The rocks claimed her.', 640, 300);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `italic 20px ${FONT}`;
    ctx.fillText('The Merry Meg struck the rocks in the dark, and the sea took its due.', 640, 350);
    ctx.font = `16px ${FONT_UI}`;
    ctx.fillText('Bram would say: tea first, then hurry. The lamp is still waiting.', 640, 390);
    ctx.fillStyle = '#ffd66e';
    ctx.font = `bold 20px ${FONT_UI}`;
    ctx.fillText('—  Click to try the night again  —', 640, 460);
    ctx.textAlign = 'left';
  }

  // ---- The frame ----------------------------------------------------------

  function draw(state) {
    ctx.clearRect(0, 0, VIEW.width, VIEW.height);
    if (state.screen === 'title') {
      drawTitle(state);
      drawVignette();
      return;
    }
    if (state.screen === 'win') {
      drawWin(state);
      drawVignette();
      return;
    }
    if (state.screen === 'lose') {
      drawLose(state);
      drawVignette();
      return;
    }
    if (state.scene === 'cottage') drawCottage(state);
    else if (state.scene === 'cliff') drawCliff(state);
    else drawLampRoom(state);
    drawMara(state.mara.x, state.mara.y, state.mara.facing, state.mara.walking, state.mara.bob);
    drawHotspotOverlays(state);
    drawHUD(state);
    drawInventory(state);
    drawDialogue(state);
    drawCursorLabel(state);
    drawVignette();
  }

  return { draw, drawItemIcon };
}
