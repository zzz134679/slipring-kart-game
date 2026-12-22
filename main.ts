// SLIPRING KART 风环卡丁 — hand-in program (Node 22, standard library only).
//
// The game is the static site under game/ (index.html plus ES modules, no
// build step, no network): every kart trails a glowing wind-ring, and
// threading the centre of a rival's ring slingshots you past them, with
// chain multipliers, drift boosts, comeback items and a golden shortcut
// across three tracks of three laps against seven rivals.
// This program copies game/ and screenshots/ from beside itself into the
// output directory and writes dossier.json there with the kit's vendored
// buildDossier — the summary the judge reads.
//
// Local check, outside the grader's container:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  buildDossier,
  DOSSIER_MAX_BYTES,
  DOSSIER_MAX_IMAGES,
  DossierError,
  GAME_PATH_MAX_BYTES,
  INDEX_HTML_MAX_BYTES,
  type DossierCaps,
} from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// Mirror the scorer's caps so a refusal happens here, with the same
// numbers, instead of at the gate after submission.
const caps: DossierCaps = {
  text_max_bytes: Math.min(DOSSIER_MAX_BYTES, 1572864),
  screenshots: { max: Math.min(DOSSIER_MAX_IMAGES, 4), max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: GAME_PATH_MAX_BYTES,
  index_html_max_bytes: INDEX_HTML_MAX_BYTES,
};

function handIn(): void {
  mkdirSync(out, { recursive: true });
  cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
  mkdirSync(join(out, 'screenshots'), { recursive: true });
  if (existsSync(join(here, 'screenshots'))) {
    cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
  }
  try {
    writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
  } catch (err) {
    if (err instanceof DossierError) {
      console.error(`dossier refused: ${err.message}`);
      process.exitCode = 1;
      return;
    }
    throw err;
  }
  console.log('SLIPRING KART handed in: game/, screenshots/ and dossier.json written.');
}

handIn();
