// Ember Clash — tuning numbers and colours in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to
// the window, so no rule below depends on the screen size.

export const FIELD = { width: 1280, height: 720, groundY: 600 };

/** The simulation's fixed step, in seconds: 60 updates a second. */
export const STEP = 1 / 60;

/** A round lasts 60 seconds; first to 2 round wins takes the match. */
export const ROUND_TIME = 60;
export const ROUNDS_TO_WIN = 2;

export const FIGHTER = {
  width: 64,
  height: 118,
  walkSpeed: 300,
  jumpSpeed: 780,
  gravity: 2100,
  maxHealth: 100,
  maxMeter: 100,
  meterPerHit: 14,
  meterPerTaken: 8,
  specialCost: 50,
  hitStun: 0.32,
  blockStun: 0.14,
  koSlowmo: 1.1,
};

export const MOVES = {
  jab: { range: 92, damage: 6, startup: 0.07, active: 0.08, recover: 0.14, reach: 46, meter: 8 },
  kick: { range: 128, damage: 11, startup: 0.13, active: 0.10, recover: 0.24, reach: 78, meter: 12 },
  special: { range: 9999, damage: 15, startup: 0.22, active: 0.06, recover: 0.34, speed: 620, meter: 0 },
};

export const PALETTE = {
  backdrop: '#140a1e',
  skyTop: '#2b1055',
  skyMid: '#7b2d8b',
  skyLow: '#ff7e3d',
  sun: '#ffd166',
  mountainFar: '#4a235a',
  mountainNear: '#2c123f',
  ground: '#3a1c40',
  groundTop: '#6b2d5c',
  floorLine: '#ffb347',
  ember: '#ff5a2a',
  emberDark: '#c22e12',
  emberGlow: '#ffb347',
  tide: '#19c2d8',
  tideDark: '#0a6d8f',
  tideGlow: '#8ef1ff',
  text: '#fff6e8',
  muted: '#d9b8c4',
  panel: '#1d0f2a',
  ko: '#ff2e4d',
  gold: '#ffd166',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best result is kept between visits (this browser only). */
export const BEST_KEY = 'ember-clash.best';
