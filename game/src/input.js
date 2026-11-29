// Keyboard and pointer input for two players on one keyboard.
// Held keys steer; one-shot presses (jump, attacks, confirm, pause) are queued
// as flags and taken once by the loop, so a press between frames is never lost.
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_RESTART = 4;

// P1: A/D move, W jump, S block, F jab, G kick, H special.
// P2: arrows move/jump/block, Comma jab, Period kick, Slash special.
const P1_MOVE = { KeyA: -1, KeyD: 1 };
const P2_MOVE = { ArrowLeft: -1, ArrowRight: 1 };

export function createInput(target) {
  const held = new Set();
  let actions = 0;
  let p1Press = { jump: false, jab: false, kick: false, special: false };
  let p2Press = { jump: false, jab: false, kick: false, special: false };

  function press(player, kind) {
    const slot = player === 0 ? p1Press : p2Press;
    slot[kind] = true;
  }

  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    held.add(event.code);
    switch (event.code) {
      case 'KeyW': press(0, 'jump'); break;
      case 'KeyF': press(0, 'jab'); break;
      case 'KeyG': press(0, 'kick'); break;
      case 'KeyH': press(0, 'special'); break;
      case 'ArrowUp': press(1, 'jump'); break;
      case 'Comma': press(1, 'jab'); break;
      case 'Period': press(1, 'kick'); break;
      case 'Slash': press(1, 'special'); break;
      case 'Enter': case 'Space': actions |= ACTION_CONFIRM; break;
      case 'KeyP': case 'Escape': actions |= ACTION_PAUSE; break;
      case 'KeyR': actions |= ACTION_RESTART; break;
      default: return;
    }
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => held.delete(event.code));
  window.addEventListener('blur', () => held.clear());
  target.addEventListener('pointerdown', () => { actions |= ACTION_CONFIRM; });

  function moveOf(player) {
    const map = player === 0 ? P1_MOVE : P2_MOVE;
    let dir = 0;
    for (const code of held) if (map[code] !== undefined) dir += map[code];
    return Math.max(-1, Math.min(1, dir));
  }

  return {
    /** The two fighters' inputs for this frame: {move, jump, block, jab, kick, special}. */
    takeInputs() {
      const out = [];
      for (let i = 0; i < 2; i += 1) {
        const slot = i === 0 ? p1Press : p2Press;
        const blockCode = i === 0 ? 'KeyS' : 'ArrowDown';
        out.push({
          move: moveOf(i),
          jump: slot.jump,
          block: held.has(blockCode),
          jab: slot.jab,
          kick: slot.kick,
          special: slot.special,
        });
      }
      p1Press = { jump: false, jab: false, kick: false, special: false };
      p2Press = { jump: false, jab: false, kick: false, special: false };
      return out;
    },
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}
