// Every tuning number and colour for The Last Light of Gull Rock, in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to the
// window, so no rule below depends on the screen size.
export const VIEW = { width: 1280, height: 720 };

// Layout bands of the fixed view.
export const HUD_H = 46; // top bar: objective on the left, ship timer on the right
export const INV_H = 78; // inventory strip along the bottom
export const SCENE_TOP = HUD_H;
export const SCENE_BOTTOM = VIEW.height - INV_H; // 642
export const FLOOR_Y = 596; // where feet stand in the cottage and lamp room
export const CLIFF_FLOOR_Y = 604; // where feet stand on the cliff path

/** The simulation's fixed step, in seconds. */
export const STEP = 1 / 60;

/** How long Mara has, in seconds, before the Merry Meg reaches the rocks. */
export const TIMER_SECONDS = 420;

/** Mara's walk speed in logical pixels per second. */
export const WALK_SPEED = 210;

/** How close Mara must be to a hotspot's walk-to point before it fires. */
export const ARRIVE_DIST = 14;

/** Seconds a feedback line stays on screen when no dialogue is open. */
export const TOAST_SECONDS = 4.5;

export const PALETTE = {
  // Storm night outside.
  nightSkyTop: '#0b1026',
  nightSkyMid: '#1b2a4a',
  nightSkyLow: '#2c3d5e',
  seaDark: '#0d1b2e',
  seaLight: '#274b6d',
  rain: 'rgba(180, 200, 230, 0.35)',
  // Warm cottage.
  cottageWall: '#5a3d28',
  cottageWallDark: '#3e2a1b',
  cottageFloor: '#4a3220',
  fireGlow: '#ff9a3c',
  fireCore: '#ffd27a',
  lampWarm: '#ffb85c',
  // Lamp room.
  brass: '#c9973f',
  brassDark: '#8a6a24',
  lensGlass: '#bfe3ff',
  beam: 'rgba(255, 236, 170, 0.55)',
  // Mara: yellow oilskin against the blue-grey storm, so she reads at a glance.
  maraCoat: '#f2b705',
  maraCoatDark: '#c78d02',
  maraSkin: '#e8b98a',
  maraBoots: '#3a2a1a',
  // Bram.
  bramCoat: '#6b4a5e',
  bramBeard: '#e8e4da',
  // Interface.
  panel: 'rgba(10, 14, 26, 0.88)',
  panelEdge: '#8a6a24',
  text: '#f4ead2',
  muted: '#b9ac8e',
  danger: '#ff6b5e',
  ok: '#8fd694',
  hotspotGlow: 'rgba(255, 214, 110, 0.9)',
};

export const FONT = '"Georgia", "Times New Roman", serif';
export const FONT_UI = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best (fastest) win is kept between visits, this browser only. */
export const BEST_KEY = 'gull-rock.best-seconds-left';
