// The screenshot scenes behind ?shot=versus|fight|special|ko. Each one plays
// the real rules forward from a fresh world for a fixed number of steps,
// steered by scripted inputs (walk in, trade blows, fire a special, land a
// KO), so the frame is what a short game really looks like and the same seed
// always gives the same frame.
import { STEP } from './config.js';
import { SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const IDLE = { move: 0, jump: false, block: false, jab: false, kick: false, special: false };

function inputsFor(script, t) {
  const a = { ...IDLE };
  const b = { ...IDLE };
  script(t, a, b);
  return [a, b];
}

function walkIn(t, a, b) {
  if (t < 1.1) { a.move = 1; b.move = -1; }
}

function brawl(t, a, b) {
  walkIn(t, a, b);
  if (t >= 1.1 && t < 1.2) { a.jab = true; }
  if (t >= 1.5 && t < 1.6) { b.kick = true; }
  if (t >= 1.9 && t < 2.0) { a.kick = true; }
  if (t >= 2.3 && t < 2.4) { b.jab = true; }
  if (t >= 2.7 && t < 2.8) { a.jab = true; b.block = true; }
  if (t >= 3.1 && t < 3.2) { b.kick = true; }
}

/**
 * Set `world` to the named scene and return the screen to draw over it.
 * versus: the title screen over the arena. fight: mid-brawl. special: an
 * Ember Burst projectile crossing the arena. ko: the K.O. banner over a
 * fallen fighter.
 */
export function stageShot(name, world) {
  world.reset();
  const state = world.state;
  if (name !== 'fight' && name !== 'special' && name !== 'ko') {
    return { screen: SCREEN_TITLE };
  }
  // Skip the intro countdown: step through it with no inputs.
  let t = 0;
  while (state.phase === 'intro') { world.step(STEP, [IDLE, IDLE]); t += STEP; }
  if (name === 'fight') {
    const end = 3.18;
    for (let elapsed = 0; elapsed < end; elapsed += STEP) {
      world.step(STEP, inputsFor(brawl, elapsed));
    }
    return { screen: SCREEN_PLAY };
  }
  if (name === 'special') {
    state.fighters[0].meter = 100;
    state.fighters[1].meter = 100;
    // Walk in a little, then Ember fires — capture while the Ember Burst
    // projectile is still crossing the arena, before it reaches Tide.
    for (let elapsed = 0; elapsed < 0.80; elapsed += STEP) {
      const [a, b] = inputsFor(walkIn, elapsed);
      if (elapsed >= 0.5 && elapsed < 0.55) a.special = true;
      if (elapsed >= 0.55) { a.move = 0; b.move = 0; }
      world.step(STEP, [a, b]);
    }
    return { screen: SCREEN_PLAY };
  }
  // ko: soften Tide, then Ember finishes the round.
  state.fighters[1].health = 12;
  for (let elapsed = 0; elapsed < 6; elapsed += STEP) {
    const [a, b] = inputsFor(brawl, elapsed);
    world.step(STEP, [a, b]);
    if (state.phase === 'roundEnd' || state.phase === 'matchEnd') break;
  }
  // Let the KO banner and burst settle for half a second.
  for (let i = 0; i < 30; i += 1) world.step(STEP, [IDLE, IDLE]);
  return { screen: SCREEN_PLAY };
}
