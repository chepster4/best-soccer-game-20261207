// main.ts — entrypoint for the best-soccer-game entry.
// Copies game/ and screenshots/ into the output directory and writes
// /output/dossier.json with buildDossier from vendor/makefun-game.ts.
// Node 22 standard library only; no network, no install.

import { chmodSync, cpSync, existsSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

// Resolve game/ and screenshots/ beside this file, not from the working
// directory: the grader runs `node /bot/main.ts` with cwd `/`, so bare
// relative paths ('game') would fail with ENOENT.
const here = fileURLToPath(new URL('.', import.meta.url));

const outputDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';

// The grader reads /output as a different user, so every file left there
// must be world-readable (0644) and every directory world-readable and
// enterable (0755), whatever the umask is. Copied files keep their source
// mode, and a freshly written dossier.json takes the umask's mode, so fix
// both explicitly before exiting.
function chmodTree(dir: string): void {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) {
      chmodTree(path);
      chmodSync(path, 0o755);
    } else if (entry.isFile()) {
      chmodSync(path, 0o644);
    }
  }
  chmodSync(dir, 0o755);
}

function main(): void {
  mkdirSync(outputDir, { recursive: true });
  const gameDir = join(outputDir, 'game');
  const shotsDir = join(outputDir, 'screenshots');
  cpSync(join(here, 'game'), gameDir, { recursive: true });
  cpSync(join(here, 'screenshots'), shotsDir, { recursive: true });
  chmodTree(gameDir);
  chmodTree(shotsDir);
  if (!existsSync(join(gameDir, 'index.html'))) {
    throw new Error('main.ts: game/index.html is missing after the copy');
  }
  const dossier = buildDossier(outputDir, {
    text_max_bytes: 163840,
    screenshots: { max: 4, max_bytes: 262144 },
    game_max_files: 993,
    game_max_bytes: 50331648,
  });
  const dossierPath = join(outputDir, 'dossier.json');
  writeFileSync(dossierPath, dossier);
  chmodSync(dossierPath, 0o644);
}

main();
