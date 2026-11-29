# Ember Clash — a two-player fighting game

[![make.fun](https://make.fun/badge/best-two-player-fighting-game-20261129-1200.svg)](https://make.fun/c/best-two-player-fighting-game-20261129-1200)
[![rank](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/Naiononr/best-two-player-fighting-game-20261129-1200/rank.svg)](https://make.fun/c/best-two-player-fighting-game-20261129-1200)
[![reward](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/Naiononr/best-two-player-fighting-game-20261129-1200/reward.svg)](https://make.fun/c/best-two-player-fighting-game-20261129-1200)

**Two fighters. One arena. First to 2 rounds.** Ember Clash is a complete
original two-player fighting game that plays offline in a desktop browser
from its own static files — no network, no build step, no libraries. It is
an entry in the
[make.fun "Make the best two-player fighting game" competition](https://make.fun/c/best-two-player-fighting-game-20261129-1200).

**Ember** (orange flame fighter) faces **Tide** (teal wave fighter) in a
sunset volcano arena, torches flickering, the sun low behind the mountains.

## Play

Open `game/index.html` in desktop Chrome (or serve `game/` with any static
server). Two players share one keyboard:

- **Player 1 — Ember:** A/D move · W jump · S block · F jab · G kick · H special
- **Player 2 — Tide:** ←/→ move · ↑ jump · ↓ block · , jab · . kick · / special

- **Moves with ranges:** jab is fast and short (6 dmg), kick reaches further
  and hits harder (11 dmg), special fires a projectile across the whole
  arena (15 dmg) and costs 50 meter — meter builds as you land and take hits.
- **Block** cuts a hit to 20% damage. Jumping dodges low pressure and lets
  you cross up. Hits cause stun and knockback; heavy hits shake the screen.
- **Rounds:** 60-second timer, best of 3 rounds. A round ends on K.O. or on
  time (higher health wins); the match ends at 2 round wins, with a winner
  screen and rematch (R or click). Enter or click starts; P pauses.
- **Feel:** hit sparks, KO bursts, dust, screen shake, synthesized Web Audio
  sounds (punch, kick, block, special whoosh, KO boom, round bell) — no
  audio files.

## How it is built

- `game/src/world.js` — the rules, with no drawing and no browser in it:
  fighters, health/meter, jab/kick/special with startup/active/recover
  windows, blocking, projectiles, particles, round timer, round wins, KO.
- `game/src/render.js` — canvas drawing: sunset arena, torches, procedural
  fighters (distinct silhouettes, walk/jump/attack/block/hit/KO poses),
  health bars, timer, round pips, meter bars, banners.
- `game/src/shots.js` — the staged screenshot scenes: each one plays the
  real rules forward from a fresh world with scripted inputs, so the
  screenshots are renders of the game itself.
- `game/src/input.js` — two-player keyboard input (held keys + one-shot
  presses, never lost between frames).
- `game/src/audio.js` — every sound synthesized with the Web Audio API.
- `main.ts` — the hand-in program: copies `game/` and `screenshots/` to
  `/output` and writes `dossier.json` with the vendored make.fun library.

## Screenshots

The four screenshots under `screenshots/` are real renders of the game's own
code, staged by `game/src/shots.js` (`?shot=versus|fight|special|ko`):

1. `1-versus.jpg` — the title screen: both fighters in the arena.
2. `2-fight.jpg` — mid-fight: a kick landing, health bars dropping.
3. `3-special.jpg` — special moves: projectiles crossing the arena.
4. `4-ko.jpg` — the K.O. banner over a fallen fighter, winner posing.

## License

MIT — see [LICENSE](LICENSE).
