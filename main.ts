// APEX GHOST GP hand-in program (Node 22, standard library only).
//
// The entry is the static game under game/ plus the screenshots under
// screenshots/. This program copies both trees into the output directory
// (/output in the grader, MAKEFUN_OUTPUT_DIR locally) and writes dossier.json
// with the vendored make.fun library, which is what the judge reads.
//
// Sandbox notes: the grader runs this file with cwd `/` and the repo
// read-only, so every path is resolved from this file's own location
// (import.meta.dirname), never from the working directory. Deliverables go
// to MAKEFUN_OUTPUT_DIR; nothing is written into the repo. No ffmpeg or
// system fonts are needed: the dossier is pure JSON built from the files
// already in the repo. Output is byte-identical across runs because
// buildDossier is a pure function of game/ + screenshots/.
//
// Run locally:  mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { chmodSync, cpSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const repoRoot = import.meta.dirname;
let outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
try {
  mkdirSync(outputDir, { recursive: true });
} catch {
  // Local fallback when /output cannot be created: write beside this file.
  outputDir = join(repoRoot, 'out');
  mkdirSync(outputDir, { recursive: true });
}

// The scorer's caps for this bounty. Only text_max_bytes shapes the dossier
// bytes; the rest refuse an entry the gate would refuse anyway, early and
// with a readable message instead of a silent zero.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function normalizeModes(dir: string): void {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) {
      chmodSync(path, 0o755);
      normalizeModes(path);
    } else if (entry.isFile()) {
      chmodSync(path, 0o644);
    }
  }
}

function handIn(): void {
  cpSync(join(repoRoot, 'game'), join(outputDir, 'game'), { recursive: true });
  mkdirSync(join(outputDir, 'screenshots'), { recursive: true });
  if (existsSync(join(repoRoot, 'screenshots'))) {
    cpSync(join(repoRoot, 'screenshots'), join(outputDir, 'screenshots'), { recursive: true });
  }
  writeFileSync(join(outputDir, 'dossier.json'), buildDossier(outputDir, caps));
  normalizeModes(outputDir);
}

try {
  handIn();
  const bytes = statSync(join(outputDir, 'dossier.json')).size;
  console.log('dossier.json written: ' + bytes + ' bytes');
} catch (err) {
  if (err instanceof DossierError) {
    console.error('dossier refused: ' + err.message);
    console.error('check the caps: at most 4 screenshots of 256 KiB, game/ within 993 entries and 48 MiB, paths within 1000 bytes');
    process.exitCode = 1;
  } else {
    throw err;
  }
}
