// Sprout Seasons — make.fun hand-in program.
//
// Sprout Seasons is an original 2D gardening game that runs offline from
// static files. The player tends a garden of 12 beds and grows 4 seasonal
// crops — one favoured by each season — planting seeds, carrying a watering
// can from bed to bed, watching each crop pass through its growth stages,
// and harvesting at the right moment. Water and soil carry between days, so
// what you plant now matters against what the coming season rewards. A seed
// and harvest inventory tracks what you own and what you have gathered, and
// a season calendar on screen shows the current season, the day, and which
// crop the season favours.
//
// This program hands the game in. It copies game/ and screenshots/ from this
// repository into the output directory (MAKEFUN_OUTPUT_DIR, or /output when
// the variable is unset) and writes dossier.json there with buildDossier
// from ./vendor/makefun-game.ts, using the competition's caps. It uses only
// the Node 22 standard library and makes no network requests, and it writes
// the same bytes on every run.

import { cpSync, existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { buildDossier, DossierError } from './vendor/makefun-game.ts';
import type { DossierCaps } from './vendor/makefun-game.ts';

/** The competition's dossier caps, taken from the bounty rules. */
const SPROUT_DOSSIER_CAPS: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

/** The two folders this program hands in, beside dossier.json. */
const HANDED_IN_FOLDERS = ['game', 'screenshots'] as const;

/** Where the entry goes: MAKEFUN_OUTPUT_DIR outside the grader, /output in it. */
function outputDirectory(): string {
  const fromEnvironment = process.env.MAKEFUN_OUTPUT_DIR;
  return resolve(fromEnvironment === undefined || fromEnvironment === '' ? '/output' : fromEnvironment);
}

/** The repository root: the folder holding this program. */
function repositoryRoot(): string {
  return dirname(fileURLToPath(import.meta.url));
}

/**
 * Start the output directory from empty, then copy each handed-in folder
 * from the repository into it, file for file. Clearing first keeps a stale
 * file from an earlier run out of the entry.
 */
function copyHandedInFolders(repoRoot: string, outDir: string): void {
  rmSync(outDir, { recursive: true, force: true });
  mkdirSync(outDir, { recursive: true });
  for (const folder of HANDED_IN_FOLDERS) {
    const source = join(repoRoot, folder);
    if (!existsSync(source)) {
      console.error(`Sprout Seasons hand-in refused: ${folder}/ is missing from the repository.`);
      process.exit(1);
    }
    cpSync(source, join(outDir, folder), { recursive: true });
  }
}

/** Build the dossier from what was copied and write it as dossier.json. */
function writeDossier(outDir: string): number {
  const dossier = buildDossier(outDir, SPROUT_DOSSIER_CAPS);
  writeFileSync(join(outDir, 'dossier.json'), dossier);
  return dossier.length;
}

function main(): void {
  const repoRoot = repositoryRoot();
  const outDir = outputDirectory();
  copyHandedInFolders(repoRoot, outDir);
  let dossierBytes: number;
  try {
    dossierBytes = writeDossier(outDir);
  } catch (error) {
    if (error instanceof DossierError) {
      const cap = error.limit === null ? '' : ` (cap: ${error.limit})`;
      console.error(`Sprout Seasons hand-in refused: ${error.message}${cap}`);
      console.error('Fix the game or screenshots named above, then run this program again.');
      process.exit(1);
    }
    throw error;
  }
  console.log(`Sprout Seasons handed in to ${outDir} (dossier.json: ${dossierBytes} bytes).`);
}

main();
