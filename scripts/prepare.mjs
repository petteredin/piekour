// Copies the desktop frontend (src/) and the game (game/game.js) into dist/,
// the only folder the Tauri app bundles. Run by `tauri build`
// (beforeBuildCommand) or: node scripts/prepare.mjs
import { copyFileSync, mkdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const FILES = ['index.html', 'style.css', 'boot.js'];

export function prepare(out = join(root, 'dist')) {
  rmSync(out, { recursive: true, force: true });
  mkdirSync(out, { recursive: true });
  for (const f of FILES) copyFileSync(join(root, 'src', f), join(out, f));
  copyFileSync(join(root, 'game', 'game.js'), join(out, 'game.js'));
  return out;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  console.log(`Prepared ${prepare()}`);
}
