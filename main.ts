// Sprout Seasons — hand-in entrypoint for the make.fun gardening bounty.
//
// Sprout Seasons is a 2D gardening game that runs offline from static
// files. The player looks after a garden of twelve beds and grows four
// seasonal crops, one that thrives in each season: sowing seeds, hauling
// the watering can from bed to bed, watching each plant move through its
// growth stages, and gathering the harvest when the moment is right.
// Water and soil persist from day to day, so a planting choice made now
// plays against the crop the next season will favour. An inventory keeps
// track of seeds and harvested produce, and a calendar on screen shows
// the current season, the day, and which crop the season favours.
//
// This program hands the game in. It copies game/ and screenshots/ from
// the repository next to this file into the output directory —
// MAKEFUN_OUTPUT_DIR, or /output when that variable is unset — and writes
// dossier.json there, built with buildDossier from
// ./vendor/makefun-game.ts under the competition's caps. It uses only the
// Node 22 standard library, makes no network requests, and writes the
// same bytes on every run.
//
// One rule shapes how it writes: in the grader the output directory is a
// mount point owned by root, while this program runs as an unprivileged
// user. So the program only ever creates that directory if it is missing
// and writes files and folders inside it — it never deletes, renames,
// recreates, or re-permissions the directory itself. Copying over the
// same files on a second run writes the same bytes again.

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { buildDossier, DossierError } from './vendor/makefun-game.ts';
import type { DossierCaps } from './vendor/makefun-game.ts';

/** The dossier caps for this competition, taken from the bounty rules. */
const DOSSIER_CAPS: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

/** The folders handed in, beside the dossier.json this program writes. */
const FOLDERS_TO_HAND_IN = ['game', 'screenshots'] as const;

/** Where the entry goes: MAKEFUN_OUTPUT_DIR outside the grader, /output in it. */
function resolveOutputDir(): string {
  const fromEnv = process.env.MAKEFUN_OUTPUT_DIR;
  return resolve(fromEnv === undefined || fromEnv === '' ? '/output' : fromEnv);
}

/** The repository root: the folder holding this program. */
function repoRoot(): string {
  return dirname(fileURLToPath(import.meta.url));
}

/**
 * Make sure the output directory exists, then copy each handed-in folder
 * from the repository into it, file for file. Only the contents are
 * written: the output directory itself is never removed, renamed,
 * recreated, or given new permissions, because in the grader it is a
 * mount point owned by root while this program runs unprivileged.
 */
function handInFolders(root: string, outDir: string): void {
  mkdirSync(outDir, { recursive: true });
  for (const folder of FOLDERS_TO_HAND_IN) {
    const source = join(root, folder);
    if (!existsSync(source)) {
      console.error(`Sprout Seasons hand-in refused: ${folder}/ is missing from the repository.`);
      process.exit(1);
    }
    cpSync(source, join(outDir, folder), { recursive: true });
  }
}

/** Build the dossier from what was copied and write it as dossier.json. */
function writeDossierFile(outDir: string): number {
  const dossier = buildDossier(outDir, DOSSIER_CAPS);
  writeFileSync(join(outDir, 'dossier.json'), dossier);
  return dossier.length;
}

function main(): void {
  const root = repoRoot();
  const outDir = resolveOutputDir();
  handInFolders(root, outDir);
  let dossierBytes: number;
  try {
    dossierBytes = writeDossierFile(outDir);
  } catch (error) {
    if (error instanceof DossierError) {
      const limit = error.limit === null ? '' : ` (limit: ${error.limit})`;
      console.error(`Sprout Seasons hand-in refused: ${error.message}${limit}`);
      console.error('Fix the game or screenshots named above, then run this program again.');
      process.exit(1);
    }
    throw error;
  }
  console.log(`Sprout Seasons handed in to ${outDir} (dossier.json: ${dossierBytes} bytes).`);
}

main();
