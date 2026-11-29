// Ember Clash — the hand-in program for best-two-player-fighting-game-20261129-1200.
//
// Node 22, standard library only. It stages the entry for the grader: the
// game/ folder and the screenshots/ folder are copied into the output
// directory (which the grader mounts at /output, or MAKEFUN_OUTPUT_DIR when
// you run it by hand), and then the vendored make.fun library writes
// dossier.json, the summary the judge reads. The program is deterministic —
// it never depends on the clock or on randomness — so the grader's two runs
// produce identical bytes.
//
// To play the game first, serve game/ with any static server and open
// game/index.html in desktop Chrome.

import { closeSync, cpSync, existsSync, lstatSync, mkdirSync, openSync, readSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DOSSIER_MAX_BYTES, DOSSIER_MAX_IMAGES, DossierError, GAME_PATH_MAX_BYTES, INDEX_HTML_MAX_BYTES } from './vendor/makefun-game.ts';
import type { DossierCaps } from './vendor/makefun-game.ts';

const repoRoot = fileURLToPath(new URL('.', import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// Stage the entry: the playable game, then the screenshots beside it.
mkdirSync(outputDir, { recursive: true });
cpSync(join(repoRoot, 'game'), join(outputDir, 'game'), { recursive: true });
mkdirSync(join(outputDir, 'screenshots'), { recursive: true });
if (existsSync(join(repoRoot, 'screenshots'))) {
  cpSync(join(repoRoot, 'screenshots'), join(outputDir, 'screenshots'), { recursive: true });
}

// The scorer's caps, as the kit documents them: text_max_bytes is the only
// one that shapes the dossier's size. The rest are refusals — an entry that
// breaks one would be refused by the scorer, so it is refused here first:
// more than 4 screenshots, or one over 256 KiB; more than 993 files in
// game/, or 48 MiB of game files in all; or a path under game/ over 1000
// bytes long.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  writeFileSync(join(outputDir, 'dossier.json'), buildDossier(outputDir, caps));
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  // buildDossier stops at the first refusal it meets. Print every refusal
  // instead, each with the path and the cap it breaks, and exit non-zero.
  // The grader keeps a run's output, so a local run is the place to read
  // this before submitting.
  console.error(explainRefusals(outputDir, caps, err));
  process.exitCode = 1;
}

/** True when `path` is a directory; false when it is missing or anything else. */
function isDirectory(path: string): boolean {
  try {
    return lstatSync(path).isDirectory();
  } catch {
    return false;
  }
}

/**
 * Every refusal buildDossier would make of the game/ tree, one line each.
 * Walks the tree the way buildDossier walks it and checks the caps: the
 * file and directory count, the total bytes, the path lengths, the presence
 * of index.html and its size, and that every entry is a plain file.
 */
function gameRefusals(out: string, caps: DossierCaps, lines: string[]): void {
  const fmt = (v: number): string => v.toLocaleString('en-US');
  const maxFiles = caps.game_max_files ?? 993;
  const maxBytes = caps.game_max_bytes ?? 50331648;
  const maxPath = caps.game_path_max_bytes ?? GAME_PATH_MAX_BYTES;
  const gameDir = join(out, 'game');
  if (!isDirectory(gameDir)) {
    lines.push('dossier: game/ is missing or not a directory (it is a directory of static files, its index.html at its root)');
    return;
  }
  const files: { path: string; bytes: number }[] = [];
  let entries = 0;
  const pending: string[] = [''];
  while (pending.length > 0) {
    const rel = pending.pop()!;
    let listing: ReturnType<typeof readdirSync>;
    try {
      listing = readdirSync(rel === '' ? gameDir : join(gameDir, rel), { withFileTypes: true });
    } catch {
      lines.push(`dossier: game/${rel} cannot be read`);
      continue;
    }
    for (const entry of listing) {
      const path = rel === '' ? entry.name : `${rel}/${entry.name}`;
      const pathBytes = Buffer.byteLength(path);
      if (pathBytes > maxPath) {
        lines.push(`dossier cap: game/${path} is a path of ${fmt(pathBytes)} bytes (max ${fmt(maxPath)})`);
      }
      entries += 1;
      const info = lstatSync(join(gameDir, path));
      if (info.isDirectory()) pending.push(path);
      else if (info.isFile()) files.push({ path, bytes: info.size });
      else lines.push(`dossier: game/${path} is a symbolic link or special file (game/ holds plain files and directories only)`);
    }
  }
  if (entries > maxFiles) {
    lines.push(`dossier cap: game/ has ${fmt(entries)} files and directories (max ${fmt(maxFiles)})`);
  }
  const total = files.reduce((sum, f) => sum + f.bytes, 0);
  if (total > maxBytes) {
    const biggest = [...files].sort((a, b) => b.bytes - a.bytes).slice(0, 3).map((f) => `game/${f.path} (${fmt(f.bytes)} bytes)`);
    lines.push(`dossier cap: game/'s files come to ${fmt(total)} bytes (max ${fmt(maxBytes)}); the largest: ${biggest.join(', ')}`);
  }
  const index = files.find((f) => f.path === 'index.html');
  if (index === undefined) lines.push(`dossier: game/index.html is missing (the page a browser opens, at game/'s root)`);
  else if (index.bytes > INDEX_HTML_MAX_BYTES) lines.push(`dossier cap: game/index.html is ${fmt(index.bytes)} bytes (max ${fmt(INDEX_HTML_MAX_BYTES)})`);
}

/**
 * Every refusal buildDossier would make of the screenshots/ folder, one
 * line each: the folder must exist and hold 1 to 4 images, each a PNG or a
 * JPEG under the byte cap, with a plain file name.
 */
function shotRefusals(out: string, caps: DossierCaps, lines: string[]): void {
  const fmt = (v: number): string => v.toLocaleString('en-US');
  const shotsDir = join(out, 'screenshots');
  const maxShots = Math.min(caps.screenshots?.max ?? DOSSIER_MAX_IMAGES, DOSSIER_MAX_IMAGES);
  const maxShotBytes = Math.min(caps.screenshots?.max_bytes ?? DOSSIER_MAX_BYTES, DOSSIER_MAX_BYTES);
  if (!isDirectory(shotsDir)) {
    lines.push('dossier: screenshots/ is missing or not a directory (it holds your PNG or JPEG screenshots, the first by name the cover)');
    return;
  }
  const shots = readdirSync(shotsDir, { withFileTypes: true })
    .filter((e) => e.isFile() && !e.name.startsWith('.'))
    .map((e) => e.name)
    .sort();
  if (shots.length === 0) lines.push('dossier: screenshots/ holds no image (the first by name is the cover)');
  if (shots.length > maxShots) {
    lines.push(`dossier cap: screenshots/ has ${fmt(shots.length)} files (max ${fmt(maxShots)}): ${shots.join(', ')}`);
  }
  const pngMagic = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  for (const name of shots) {
    const path = join(shotsDir, name);
    if (!/^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/.test(name)) {
      lines.push(`dossier: screenshots/${name}: a name is letters, digits and . _ -, 1 to 128 characters, not starting with . or -`);
    }
    const bytes = lstatSync(path).size;
    if (bytes > maxShotBytes) {
      lines.push(`dossier cap: screenshots/${name} is ${fmt(bytes)} bytes (max ${fmt(maxShotBytes)})`);
    }
    const head = Buffer.alloc(8);
    const fd = openSync(path, 'r');
    try {
      readSync(fd, head, 0, 8, 0);
    } finally {
      closeSync(fd);
    }
    const isPng = head.equals(pngMagic);
    const isJpeg = head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff;
    if (!isPng && !isJpeg) {
      lines.push(`dossier: screenshots/${name} is neither a PNG nor a JPEG (screenshots/ holds only the images)`);
    }
  }
}

/** What main.ts prints when buildDossier refuses: every refusal it would make, then its own words. */
function explainRefusals(out: string, caps: DossierCaps, err: Error): string {
  const found: string[] = [];
  gameRefusals(out, caps, found);
  shotRefusals(out, caps, found);
  if (found.length === 0) return `main.ts: no dossier.json written: ${err.message}`;
  return [
    `main.ts: no dossier.json written: buildDossier refuses this entry (${found.length === 1 ? '1 reason' : `${found.length} reasons`}):`,
    ...found.map((line) => `  ${line}`),
    `(buildDossier stopped at the first it met: ${err.message})`,
  ].join('\n');
}
