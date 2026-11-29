// Drawing only: the world's state and the current screen in, pixels out.
// The 1280x720 playfield is scaled to fit the window and centred. Fighters
// are drawn procedurally (no image files): distinct silhouettes, poses for
// walk / jump / jab / kick / block / hit / KO, glow, and impact flashes.
import { FIELD, FONT, PALETTE } from './config.js';
import { STATE_ATTACK, STATE_BLOCK, STATE_HIT, STATE_JUMP, STATE_KO, STATE_WALK, STATE_WIN } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

function lerp(a, b, t) { return a + (b - a) * t; }

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  const fonts = new Map();
  function text(value, x, y, size, color, align, weight) {
    const key = `${size}:${weight || ''}`;
    if (!fonts.has(key)) fonts.set(key, `${weight ? weight + ' ' : ''}${size}px ${FONT}`);
    context.font = fonts.get(key);
    context.fillStyle = color;
    context.textAlign = align;
    context.textBaseline = 'alphabetic';
    context.fillText(value, x, y);
  }

  function bar(x, y, w, h, frac, fill, back, flip) {
    context.fillStyle = back;
    context.fillRect(x, y, w, h);
    const fw = Math.max(0, Math.min(1, frac)) * w;
    context.fillStyle = fill;
    if (flip) context.fillRect(x + w - fw, y, fw, h);
    else context.fillRect(x, y, fw, h);
    context.strokeStyle = 'rgba(0,0,0,0.55)';
    context.lineWidth = 2;
    context.strokeRect(x, y, w, h);
  }

  function drawArena(state, time) {
    const sky = context.createLinearGradient(0, 0, 0, FIELD.groundY);
    sky.addColorStop(0, PALETTE.skyTop);
    sky.addColorStop(0.55, PALETTE.skyMid);
    sky.addColorStop(1, PALETTE.skyLow);
    context.fillStyle = sky;
    context.fillRect(0, 0, FIELD.width, FIELD.groundY);
    // Sun.
    context.fillStyle = PALETTE.sun;
    context.beginPath();
    context.arc(640, 300, 86, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = 'rgba(255,209,102,0.25)';
    context.beginPath();
    context.arc(640, 300, 118, 0, Math.PI * 2);
    context.fill();
    // Mountains.
    context.fillStyle = PALETTE.mountainFar;
    context.beginPath();
    context.moveTo(0, 470); context.lineTo(180, 300); context.lineTo(360, 470);
    context.lineTo(560, 330); context.lineTo(760, 470); context.lineTo(980, 290);
    context.lineTo(1180, 470); context.lineTo(1280, 400); context.lineTo(1280, 600);
    context.lineTo(0, 600); context.closePath(); context.fill();
    context.fillStyle = PALETTE.mountainNear;
    context.beginPath();
    context.moveTo(0, 520); context.lineTo(260, 400); context.lineTo(520, 520);
    context.lineTo(820, 390); context.lineTo(1100, 520); context.lineTo(1280, 460);
    context.lineTo(1280, 600); context.lineTo(0, 600); context.closePath(); context.fill();
    // Torches.
    for (const tx of [90, 1190]) {
      context.fillStyle = '#241028';
      context.fillRect(tx - 6, 470, 12, 130);
      const flick = Math.sin(time * 9 + tx) * 4;
      context.fillStyle = '#ff9a2a';
      context.beginPath();
      context.ellipse(tx, 452 + flick * 0.4, 16, 24 + flick, 0, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = '#ffd166';
      context.beginPath();
      context.ellipse(tx, 458, 8, 13, 0, 0, Math.PI * 2);
      context.fill();
    }
    // Ground.
    context.fillStyle = PALETTE.ground;
    context.fillRect(0, FIELD.groundY, FIELD.width, FIELD.height - FIELD.groundY);
    context.fillStyle = PALETTE.groundTop;
    context.fillRect(0, FIELD.groundY, FIELD.width, 10);
    context.fillStyle = PALETTE.floorLine;
    context.fillRect(0, FIELD.groundY + 10, FIELD.width, 3);
    // Centre emblem.
    context.strokeStyle = 'rgba(255,179,71,0.5)';
    context.lineWidth = 3;
    context.beginPath();
    context.arc(640, FIELD.groundY + 58, 44, 0, Math.PI * 2);
    context.stroke();
    text('VS', 640, FIELD.groundY + 72, 26, 'rgba(255,179,71,0.7)', 'center', 'bold');
  }

  function drawFighter(f, time) {
    const x = f.x;
    const feetY = f.y;
    const dir = f.facing;
    const bob = f.state === STATE_WALK ? Math.sin(f.walkPhase) * 3 : Math.sin(time * 2.4 + f.id * 2) * 2;
    // Local (translated-frame) heights: hip at -58, head at -100.
    const hipY = -58 + bob * 0.4;
    const headY = hipY - 42;
    const flash = f.attackFlash > 0;
    const hitFlash = f.state === STATE_HIT && Math.floor(time * 20) % 2 === 0;
    const body = hitFlash ? '#ffffff' : f.color;
    const dark = hitFlash ? '#e8e8e8' : f.dark;
    const glow = f.glow;
    const ko = f.state === STATE_KO;
    const win = f.state === STATE_WIN;

    // Shadow.
    context.fillStyle = 'rgba(0,0,0,0.35)';
    context.beginPath();
    context.ellipse(x, FIELD.groundY + 8, 42, 8, 0, 0, Math.PI * 2);
    context.fill();

    context.save();
    context.translate(x, feetY);
    if (ko) { context.rotate(dir * 1.45); context.translate(0, -6); }
    else if (win) { context.translate(0, -10); }
    context.scale(dir, 1);

    // Aura for the special-ready fighter.
    if (f.meter >= 50 && f.state !== STATE_KO) {
      context.fillStyle = f.id === 0 ? 'rgba(255,90,42,0.18)' : 'rgba(25,194,216,0.18)';
      context.beginPath();
      context.ellipse(0, -58, 62, 74, 0, 0, Math.PI * 2);
      context.fill();
    }

    const legSwing = f.state === STATE_WALK ? Math.sin(f.walkPhase) * 14 : 0;
    const crouch = f.state === STATE_BLOCK ? 10 : 0;
    // Back leg.
    context.strokeStyle = dark; context.lineWidth = 13; context.lineCap = 'round';
    context.beginPath();
    context.moveTo(0, -58 + crouch);
    context.lineTo(-12 - legSwing, -2);
    context.stroke();
    // Front leg (extended for a kick).
    const kicking = f.state === STATE_ATTACK && f.move === 'kick';
    const kickExt = kicking ? lerp(0, 74, Math.min(1, f.moveTime / 0.13)) : 0;
    context.strokeStyle = body;
    context.beginPath();
    context.moveTo(0, -58 + crouch);
    if (kicking) context.lineTo(14 + kickExt, -58 + crouch - 6);
    else context.lineTo(12 + legSwing, -2);
    context.stroke();
    // Torso.
    context.fillStyle = body;
    context.beginPath();
    context.moveTo(-20, -96 + crouch);
    context.quadraticCurveTo(0, -104 + crouch, 20, -96 + crouch);
    context.lineTo(16, -54 + crouch);
    context.quadraticCurveTo(0, -46 + crouch, -16, -54 + crouch);
    context.closePath(); context.fill();
    // Belt / sash.
    context.fillStyle = glow;
    context.fillRect(-19, -66 + crouch, 38, 6);
    // Back arm.
    context.strokeStyle = dark; context.lineWidth = 11;
    context.beginPath();
    context.moveTo(-6, -88 + crouch);
    context.lineTo(-22, -58 + crouch);
    context.stroke();
    // Front arm: jab extends, block raises both.
    const jabbing = f.state === STATE_ATTACK && f.move === 'jab';
    const jabExt = jabbing ? lerp(0, 52, Math.min(1, f.moveTime / 0.07)) : 0;
    const specialing = f.state === STATE_ATTACK && f.move === 'special';
    context.strokeStyle = body;
    context.beginPath();
    context.moveTo(8, -88 + crouch);
    if (f.state === STATE_BLOCK) context.lineTo(30, -96 + crouch);
    else if (jabbing) context.lineTo(16 + jabExt, -86 + crouch);
    else if (specialing) context.lineTo(26, -100 + crouch);
    else context.lineTo(24, -62 + crouch);
    context.stroke();
    // Fist glow on attack.
    if (jabbing || kicking || specialing) {
      context.fillStyle = flash ? '#ffffff' : glow;
      context.beginPath();
      context.arc(jabbing ? 24 + jabExt : kicking ? 96 : 30, jabbing ? -86 + crouch : kicking ? -64 + crouch : -100 + crouch, 10, 0, Math.PI * 2);
      context.fill();
    }
    // Head.
    context.fillStyle = body;
    context.beginPath();
    context.arc(4, headY + crouch * 0.5, 17, 0, Math.PI * 2);
    context.fill();
    // Fighter-specific crest: Ember's flame tuft, Tide's wave fin.
    context.fillStyle = glow;
    if (f.id === 0) {
      context.beginPath();
      context.moveTo(-6, headY - 12);
      context.quadraticCurveTo(2, headY - 34, 12, headY - 14);
      context.quadraticCurveTo(4, headY - 20, 0, headY - 10);
      context.closePath(); context.fill();
    } else {
      context.beginPath();
      context.moveTo(-10, headY - 8);
      context.quadraticCurveTo(6, headY - 30, 20, headY - 6);
      context.quadraticCurveTo(4, headY - 12, -4, headY - 2);
      context.closePath(); context.fill();
    }
    // Eye.
    context.fillStyle = '#140a1e';
    context.beginPath();
    context.arc(12, headY - 2, ko ? 2.5 : 3.5, 0, Math.PI * 2);
    context.fill();
    if (ko) {
      context.strokeStyle = '#140a1e'; context.lineWidth = 2;
      context.beginPath();
      context.moveTo(6, headY - 8); context.lineTo(18, headY + 4);
      context.moveTo(18, headY - 8); context.lineTo(6, headY + 4);
      context.stroke();
    }
    // Win pose: raised fist.
    if (win) {
      context.strokeStyle = body; context.lineWidth = 11;
      context.beginPath(); context.moveTo(8, -88); context.lineTo(26, -128); context.stroke();
      context.fillStyle = glow;
      context.beginPath(); context.arc(26, -132, 9, 0, Math.PI * 2); context.fill();
    }
    context.restore();

    // Name tag above the fighter.
    text(f.name, x, feetY - 128 + (ko ? 30 : 0), 15, f.glow, 'center', 'bold');
  }

  function drawProjectiles(state) {
    for (const p of state.projectiles) {
      if (!p.active) continue;
      const c = p.kind === 0 ? '#ff6a2a' : '#2ad4ff';
      context.fillStyle = c;
      context.beginPath();
      context.arc(p.x, p.y, 20, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = '#ffffff';
      context.beginPath();
      context.arc(p.x, p.y, 9, 0, Math.PI * 2);
      context.fill();
      context.strokeStyle = c; context.lineWidth = 4;
      context.beginPath();
      context.moveTo(p.x - p.vx * 0.05, p.y);
      context.lineTo(p.x - p.vx * 0.12, p.y);
      context.stroke();
    }
  }

  function drawParticles(state) {
    for (const p of state.particles) {
      if (!p.active) continue;
      context.globalAlpha = Math.max(0, p.life / p.maxLife);
      context.fillStyle = p.color;
      context.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
    }
    context.globalAlpha = 1;
  }

  function drawHud(state) {
    const a = state.fighters[0]; const b = state.fighters[1];
    // Health bars.
    bar(40, 26, 480, 26, a.health / 100, '#ff5a2a', '#2a0f1e', true);
    bar(760, 26, 480, 26, b.health / 100, '#19c2d8', '#0a1a2a', false);
    text('EMBER', 40, 78, 22, '#ffb347', 'left', 'bold');
    text('TIDE', 1240, 78, 22, '#8ef1ff', 'right', 'bold');
    // Round pips.
    for (let i = 0; i < 2; i += 1) {
      context.fillStyle = i < a.wins ? '#ffd166' : 'rgba(255,255,255,0.25)';
      context.beginPath(); context.arc(56 + i * 26, 96, 9, 0, Math.PI * 2); context.fill();
      context.fillStyle = i < b.wins ? '#ffd166' : 'rgba(255,255,255,0.25)';
      context.beginPath(); context.arc(1224 - i * 26, 96, 9, 0, Math.PI * 2); context.fill();
    }
    // Timer.
    context.fillStyle = '#1d0f2a';
    context.fillRect(596, 18, 88, 62);
    context.strokeStyle = '#ffb347'; context.lineWidth = 3;
    context.strokeRect(596, 18, 88, 62);
    text(String(Math.ceil(state.timer)), 640, 66, 38, PALETTE.text, 'center', 'bold');
    text(`ROUND ${state.round}`, 640, 104, 18, PALETTE.muted, 'center', 'bold');
    // Meter bars (special charge).
    text('SPECIAL', 40, 128, 14, PALETTE.muted, 'left', 'bold');
    text('SPECIAL', 1240, 128, 14, PALETTE.muted, 'right', 'bold');
    bar(40, 134, 220, 10, a.meter / 100, '#ffb347', '#2a0f1e', false);
    bar(1020, 134, 220, 10, b.meter / 100, '#8ef1ff', '#0a1a2a', false);
    if (a.meter >= 50) text('READY — press H', 40, 166, 14, '#ffd166', 'left', 'bold');
    if (b.meter >= 50) text('READY — press /', 1240, 166, 14, '#8ef1ff', 'right', 'bold');
  }

  function drawBanner(lines, prompt, accent) {
    const width = 640;
    const height = 120 + lines.length * 44;
    const x = (FIELD.width - width) / 2;
    const y = (FIELD.height - height) / 2 - 40;
    context.fillStyle = 'rgba(20,10,30,0.88)';
    context.fillRect(x, y, width, height);
    context.strokeStyle = accent; context.lineWidth = 4;
    context.strokeRect(x, y, width, height);
    context.textBaseline = 'alphabetic';
    for (let i = 0; i < lines.length; i += 1) {
      text(lines[i].text, FIELD.width / 2, y + 78 + i * 44, lines[i].size, lines[i].color, 'center', 'bold');
    }
    if (prompt) text(prompt, FIELD.width / 2, y + height - 26, 20, PALETTE.gold, 'center');
  }

  function drawPanel(title, lines, prompt) {
    const width = 660;
    const height = 150 + lines.length * 34;
    const x = (FIELD.width - width) / 2;
    const y = (FIELD.height - height) / 2;
    context.fillStyle = 'rgba(29,15,42,0.94)';
    context.fillRect(x, y, width, height);
    context.strokeStyle = '#ffb347'; context.lineWidth = 3;
    context.strokeRect(x, y, width, height);
    text(title, FIELD.width / 2, y + 74, 52, '#ff5a2a', 'center', 'bold');
    for (let i = 0; i < lines.length; i += 1) {
      text(lines[i], FIELD.width / 2, y + 128 + i * 34, 20, PALETTE.muted, 'center');
    }
    text(prompt, FIELD.width / 2, y + height - 30, 22, PALETTE.gold, 'center');
  }

  /** Paint one frame: arena, fighters, HUD, then a banner/panel for the screen. */
  function draw(state, screen, time) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    const shx = state.shake ? (Math.random() - 0.5) * state.shake : 0;
    const shy = state.shake ? (Math.random() - 0.5) * state.shake : 0;
    context.setTransform(view.scale, 0, 0, view.scale, view.x + shx * view.scale, view.y + shy * view.scale);
    drawArena(state, time);
    drawProjectiles(state);
    drawFighter(state.fighters[0], time);
    drawFighter(state.fighters[1], time);
    drawParticles(state);
    if (screen === SCREEN_TITLE) {
      drawHud(state);
      drawPanel('EMBER CLASH', [
        'Two fighters. One arena. First to 2 rounds.',
        'P1 — A/D move · W jump · S block · F jab · G kick · H special',
        'P2 — ←/→ move · ↑ jump · ↓ block · , jab · . kick · / special',
        'Jab is fast, kick hits harder, special costs 50 meter.',
      ], 'Press Enter or click to fight');
      return;
    }
    drawHud(state);
    if (state.phase === 'intro') {
      drawBanner([{ text: state.introText, size: 64, color: PALETTE.text }], 'Get ready…', '#ffb347');
    } else if (state.phase === 'roundEnd' || state.phase === 'matchEnd') {
      const w = state.fighters[state.winner];
      const lines = [{ text: state.endText, size: 72, color: PALETTE.ko }];
      if (state.phase === 'matchEnd') lines.push({ text: `${w.name} takes the match ${w.wins}–${state.fighters[1 - state.winner].wins}`, size: 26, color: PALETTE.text });
      else lines.push({ text: `${w.name} takes round ${state.round}  (${w.wins}–${state.fighters[1 - state.winner].wins})`, size: 26, color: PALETTE.text });
      drawBanner(lines, state.phase === 'matchEnd' ? 'Press R or click for a rematch' : '', '#ff2e4d');
    } else if (screen === SCREEN_PAUSED) {
      drawBanner([{ text: 'PAUSED', size: 56, color: PALETTE.text }], 'Press P to resume', '#ffb347');
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw };
}
