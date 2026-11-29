// Ember Clash — the rules and state, with no drawing and no browser in it:
// two fighters on one screen, health, meter, moves with ranges, blocking,
// projectiles, particles, a round timer, round wins and a KO. step() advances
// one fixed step and returns what happened as bit flags, so the caller can
// react (sounds, announcements) without the world knowing about screens.

import { FIELD, FIGHTER, MOVES, ROUND_TIME, ROUNDS_TO_WIN } from './config.js';

export const EVENT_HIT = 1;
export const EVENT_BLOCKED = 2;
export const EVENT_KO = 4;
export const EVENT_ROUND = 8;
export const EVENT_SPECIAL = 16;
export const EVENT_MATCH = 32;

export const STATE_IDLE = 'idle';
export const STATE_WALK = 'walk';
export const STATE_JUMP = 'jump';
export const STATE_ATTACK = 'attack';
export const STATE_BLOCK = 'block';
export const STATE_HIT = 'hit';
export const STATE_KO = 'ko';
export const STATE_WIN = 'win';

const ARENA_LEFT = 60;
const ARENA_RIGHT = FIELD.width - 60;

function makeFighter(id, name, x, facing, color, dark, glow, specialName) {
  return {
    id, name, x, y: FIELD.groundY, vx: 0, vy: 0, facing,
    width: FIGHTER.width, height: FIGHTER.height,
    health: FIGHTER.maxHealth, meter: 0,
    state: STATE_IDLE, stateTime: 0, move: null, moveTime: 0, moveHit: false,
    blocking: false, onGround: true, stun: 0, wins: 0,
    color, dark, glow, specialName,
    walkPhase: 0, attackFlash: 0,
  };
}

export function createWorld(random) {
  const fighters = [
    makeFighter(0, 'EMBER', 380, 1, '#ff5a2a', '#c22e12', '#ffb347', 'Ember Burst'),
    makeFighter(1, 'TIDE', 900, -1, '#19c2d8', '#0a6d8f', '#8ef1ff', 'Tide Surge'),
  ];
  const projectiles = [];
  for (let i = 0; i < 8; i += 1) {
    projectiles.push({ active: false, x: 0, y: 0, vx: 0, owner: 0, life: 0, kind: 0 });
  }
  const particles = [];
  for (let i = 0; i < 160; i += 1) {
    particles.push({ active: false, x: 0, y: 0, vx: 0, vy: 0, life: 0, maxLife: 1, size: 4, color: '#fff', gravity: 0 });
  }
  const state = {
    fighters, projectiles, particles,
    timer: ROUND_TIME, round: 1, phase: 'intro', // intro | fight | roundEnd | matchEnd
    phaseTime: 0, winner: -1, matchWinner: -1, koSlow: 0, shake: 0,
    introText: '', endText: '', announcements: [],
  };

  function spawnParticles(x, y, count, color, speed, gravity, size) {
    let made = 0;
    for (const p of particles) {
      if (made >= count) break;
      if (p.active) continue;
      const a = random() * Math.PI * 2;
      const s = speed * (0.4 + random() * 0.8);
      p.active = true; p.x = x; p.y = y;
      p.vx = Math.cos(a) * s; p.vy = Math.sin(a) * s - speed * 0.3;
      p.maxLife = 0.35 + random() * 0.45; p.life = p.maxLife;
      p.size = size * (0.6 + random() * 0.8); p.color = color; p.gravity = gravity;
      made += 1;
    }
  }

  function burst(x, y, color, count, speed) {
    spawnParticles(x, y, count, color, speed, 900, 6);
  }

  function resetPositions() {
    const a = fighters[0]; const b = fighters[1];
    a.x = 380; b.x = 900; a.y = FIELD.groundY; b.y = FIELD.groundY;
    for (const f of fighters) {
      f.vx = 0; f.vy = 0; f.health = FIGHTER.maxHealth;
      f.state = STATE_IDLE; f.stateTime = 0; f.move = null; f.moveTime = 0;
      f.blocking = false; f.onGround = true; f.stun = 0; f.attackFlash = 0;
    }
    fighters[0].facing = 1; fighters[1].facing = -1;
    for (const p of projectiles) p.active = false;
    for (const p of particles) p.active = false;
    state.timer = ROUND_TIME;
  }

  function startRound() {
    resetPositions();
    state.phase = 'intro';
    state.phaseTime = 0;
    state.winner = -1;
    state.introText = `ROUND ${state.round}`;
    state.endText = '';
  }

  function reset() {
    state.round = 1;
    state.matchWinner = -1;
    fighters[0].wins = 0; fighters[1].wins = 0;
    fighters[0].meter = 0; fighters[1].meter = 0;
    startRound();
  }

  function endRound(winnerIdx, byKo) {
    const loser = fighters[1 - winnerIdx];
    const winner = fighters[winnerIdx];
    winner.wins += 1;
    winner.state = STATE_WIN; winner.stateTime = 0;
    loser.state = STATE_KO; loser.stateTime = 0;
    state.winner = winnerIdx;
    state.phase = 'roundEnd';
    state.phaseTime = 0;
    state.koSlow = byKo ? FIGHTER.koSlowmo : 0;
    state.endText = byKo ? 'K.O.!' : 'TIME!';
    burst(loser.x, loser.y - 60, loser.glow, 46, 420);
    burst(loser.x, loser.y - 60, '#ffffff', 20, 300);
    state.shake = 14;
    if (winner.wins >= ROUNDS_TO_WIN) {
      state.matchWinner = winnerIdx;
      state.phase = 'matchEnd';
      state.endText = `${winner.name} WINS!`;
    }
    return winner.wins >= ROUNDS_TO_WIN ? EVENT_MATCH : EVENT_ROUND;
  }

  function applyHit(attacker, defender, move, damage) {
    const blocked = defender.blocking && defender.onGround && defender.state !== STATE_HIT && defender.state !== STATE_KO;
    const midX = defender.x + (defender.facing > 0 ? -20 : 20);
    if (blocked) {
      const dmg = Math.max(1, Math.round(damage * 0.2));
      defender.health = Math.max(0, defender.health - dmg);
      defender.stun = FIGHTER.blockStun;
      defender.state = STATE_HIT; defender.stateTime = 0;
      burst(midX, defender.y - 70, '#9fd8ff', 10, 220);
      attacker.meter = Math.min(FIGHTER.maxMeter, attacker.meter + 4);
      return EVENT_BLOCKED;
    }
    defender.health = Math.max(0, defender.health - damage);
    defender.stun = FIGHTER.hitStun;
    defender.state = STATE_HIT; defender.stateTime = 0;
    defender.vx = attacker.facing * (move === 'kick' ? 320 : 190);
    defender.y = Math.max(defender.y, defender.y);
    burst(midX, defender.y - 70, attacker.glow, 18, 380);
    burst(midX, defender.y - 70, '#ffffff', 8, 260);
    state.shake = Math.max(state.shake, move === 'kick' ? 9 : 5);
    attacker.meter = Math.min(FIGHTER.maxMeter, attacker.meter + MOVES[move].meter);
    defender.meter = Math.min(FIGHTER.maxMeter, defender.meter + FIGHTER.meterPerTaken);
    if (defender.health <= 0) return EVENT_HIT | EVENT_KO;
    return EVENT_HIT;
  }

  function tryAttack(f, moveName) {
    if (f.state === STATE_KO || f.state === STATE_WIN) return;
    if (f.state === STATE_ATTACK || f.stun > 0) return;
    if (moveName === 'special') {
      if (f.meter < FIGHTER.specialCost) return;
      f.meter -= FIGHTER.specialCost;
    }
    f.move = moveName; f.moveTime = 0; f.moveHit = false;
    f.state = STATE_ATTACK; f.stateTime = 0; f.attackFlash = 0.18;
    if (moveName === 'special') { f.vx = 0; return; }
    f.vx = f.facing * (moveName === 'kick' ? 120 : 60);
  }

  function fireSpecial(f) {
    let p = null;
    for (const q of projectiles) if (!q.active) { p = q; break; }
    if (!p) return;
    p.active = true; p.owner = f.id; p.kind = f.id;
    p.x = f.x + f.facing * 70; p.y = f.y - 72;
    p.vx = f.facing * MOVES.special.speed; p.life = 1.6;
    spawnParticles(p.x, p.y, 10, f.glow, 160, 0, 5);
  }

  function stepFighter(f, other, input, dt) {
    f.stateTime += dt;
    if (f.attackFlash > 0) f.attackFlash -= dt;
    if (f.stun > 0) f.stun -= dt;
    if (f.state === STATE_KO || f.state === STATE_WIN) {
      f.vx *= 0.8;
      f.x = Math.min(ARENA_RIGHT, Math.max(ARENA_LEFT, f.x + f.vx * dt));
      return;
    }
    if (f.state === STATE_HIT && f.stun <= 0) { f.state = STATE_IDLE; f.stateTime = 0; }
    if (f.state === STATE_ATTACK) {
      f.moveTime += dt;
      const mv = MOVES[f.move];
      const total = mv.startup + mv.active + mv.recover;
      if (f.move === 'special' && !f.moveHit && f.moveTime >= mv.startup) {
        fireSpecial(f); f.moveHit = true;
      } else if (f.move !== 'special' && !f.moveHit && f.moveTime >= mv.startup && f.moveTime <= mv.startup + mv.active + 0.05) {
        const dist = Math.abs(other.x - f.x);
        const inFront = (other.x - f.x) * f.facing > 0;
        if (inFront && dist < mv.range && Math.abs(other.y - f.y) < 90) {
          f.moveHit = true;
          const ev = applyHit(f, other, f.move, mv.damage);
          state.pendingEvents |= ev;
          if (ev & EVENT_KO) { state.pendingKo = f.id; }
        }
      }
      if (f.moveTime >= total) { f.state = STATE_IDLE; f.stateTime = 0; f.move = null; f.vx = 0; }
      f.x = Math.min(ARENA_RIGHT, Math.max(ARENA_LEFT, f.x + f.vx * dt));
      return;
    }
    if (f.stun > 0) {
      // Stunned: no input, just slide and fall.
      f.x = Math.min(ARENA_RIGHT, Math.max(ARENA_LEFT, f.x + f.vx * dt));
      f.vx *= 0.86;
      if (!f.onGround) {
        f.vy += FIGHTER.gravity * dt;
        f.y += f.vy * dt;
        if (f.y >= FIELD.groundY) { f.y = FIELD.groundY; f.vy = 0; f.onGround = true; }
      }
      return;
    }
    // Facing: always face the opponent while fighting.
    f.facing = other.x >= f.x ? 1 : -1;
    const dir = input.move;
    f.blocking = input.block && f.onGround;
    if (input.jump && f.onGround && !f.blocking) {
      f.vy = -FIGHTER.jumpSpeed; f.onGround = false; f.state = STATE_JUMP;
      spawnParticles(f.x, FIELD.groundY, 8, '#c9a0c9', 120, 300, 4);
    }
    if (input.jab) tryAttack(f, 'jab');
    else if (input.kick) tryAttack(f, 'kick');
    else if (input.special) tryAttack(f, 'special');
    if (f.state === STATE_ATTACK) return;
    if (!f.onGround) {
      f.state = STATE_JUMP;
    } else if (f.blocking) {
      f.state = STATE_BLOCK; f.vx = 0;
    } else if (dir !== 0) {
      f.state = STATE_WALK; f.vx = dir * FIGHTER.walkSpeed; f.walkPhase += dt * 11;
    } else {
      f.state = STATE_IDLE; f.vx = 0;
    }
    f.x = Math.min(ARENA_RIGHT, Math.max(ARENA_LEFT, f.x + f.vx * dt));
    // Keep fighters from walking through each other.
    const gap = 58;
    if (Math.abs(f.x - other.x) < gap && Math.abs(f.y - other.y) < 100) {
      f.x = other.x + (f.x < other.x ? -gap : gap);
      f.x = Math.min(ARENA_RIGHT, Math.max(ARENA_LEFT, f.x));
    }
    // Gravity.
    if (!f.onGround) {
      f.vy += FIGHTER.gravity * dt;
      f.y += f.vy * dt;
      if (f.y >= FIELD.groundY) { f.y = FIELD.groundY; f.vy = 0; f.onGround = true; spawnParticles(f.x, FIELD.groundY, 6, '#c9a0c9', 100, 300, 4); }
    }
  }

  function stepProjectiles(dt) {
    for (const p of projectiles) {
      if (!p.active) continue;
      p.life -= dt;
      p.x += p.vx * dt;
      spawnParticles(p.x, p.y, 1, p.kind === 0 ? '#ff8a3d' : '#4de3ff', 40, 0, 4);
      const target = fighters[1 - p.owner];
      const owner = fighters[p.owner];
      if (p.life <= 0 || p.x < 20 || p.x > FIELD.width - 20) { p.active = false; continue; }
      if (Math.abs(target.x - p.x) < 46 && Math.abs((target.y - 70) - p.y) < 80 && target.state !== STATE_KO) {
        p.active = false;
        const ev = applyHit(owner, target, 'special', MOVES.special.damage);
        state.pendingEvents |= ev;
        if (ev & EVENT_KO) state.pendingKo = p.owner;
      }
    }
  }

  function stepParticles(dt) {
    for (const p of particles) {
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) { p.active = false; continue; }
      p.vy += p.gravity * dt;
      p.x += p.vx * dt; p.y += p.vy * dt;
    }
  }

  /**
   * One fixed step. `inputs` is [{move, jump, block, jab, kick, special}, ...]
   * for the two fighters. Returns EVENT_* flags.
   */
  function step(dt, inputs) {
    state.pendingEvents = 0;
    state.pendingKo = -1;
    if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 26);
    if (state.koSlow > 0) state.koSlow -= dt;
    stepParticles(dt);
    if (state.phase === 'intro') {
      state.phaseTime += dt;
      if (state.phaseTime >= 1.4) { state.phase = 'fight'; state.phaseTime = 0; }
      return 0;
    }
    if (state.phase === 'roundEnd') {
      state.phaseTime += dt;
      stepFighter(fighters[0], fighters[1], { move: 0 }, dt);
      stepFighter(fighters[1], fighters[0], { move: 0 }, dt);
      if (state.phaseTime >= 2.0) {
        state.round += 1;
        startRound();
      }
      return 0;
    }
    if (state.phase === 'matchEnd') {
      state.phaseTime += dt;
      stepFighter(fighters[0], fighters[1], { move: 0 }, dt);
      stepFighter(fighters[1], fighters[0], { move: 0 }, dt);
      return 0;
    }
    // Fight phase.
    state.timer -= dt;
    stepFighter(fighters[0], fighters[1], inputs[0], dt);
    if (state.pendingKo === -1) stepFighter(fighters[1], fighters[0], inputs[1], dt);
    stepProjectiles(dt);
    let events = state.pendingEvents;
    if (state.pendingKo !== -1) {
      events |= EVENT_KO | endRound(state.pendingKo, true);
      state.pendingKo = -1;
      return events;
    }
    if (state.timer <= 0) {
      state.timer = 0;
      const a = fighters[0]; const b = fighters[1];
      const winnerIdx = a.health === b.health ? (a.meter >= b.meter ? 0 : 1) : (a.health > b.health ? 0 : 1);
      events |= EVENT_KO | endRound(winnerIdx, false);
    }
    return events;
  }

  reset();
  return { state, reset, step, startRound, burst, spawnParticles, fighters };
}
