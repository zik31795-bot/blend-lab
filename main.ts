// Blend Lab's hand-in (Node 22, standard library only): the game is this directory's
// game/ folder — plain static files a desktop browser loads offline (game/index.html
// and its ES modules, no library, no network request) — and this program hands it in.
// It copies game/ and screenshots/ from beside this file to /output and writes
// /output/dossier.json, the summary the judge reads, with the vendored make.fun
// library. Put your 3 or 4 PNG or JPEG screenshots in screenshots/ (the first by name
// is the cover) and run it.
//
// Serve it locally with `node serve.ts`, then open http://localhost:8080.
// Outside the grader's container, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });

// The scorer's own caps (reference/gate.json): only text_max_bytes shapes the bytes;
// the rest refuse an entry the scorer would refuse — more than 4 screenshots or one
// over 256 KiB; more than 993 files in game/ or 48 MiB of game files in all, or a path
// under game/ over 1000 bytes. game/ counts beside /output's own 1000-entry cap,
// its screenshots/ and dossier.json.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  // buildDossier stops at its first refusal; list every problem we can find ourselves,
  // each with the path and the cap it breaks, then exit 1. The grader keeps a run's
  // output from you, so a local run (above) is where you read this before you submit.
  const problems = checkOutput(out);
  if (problems.length === 0) console.error(`main.ts: no dossier.json written: ${err.message}`);
  else {
    console.error(`main.ts: no dossier.json written: buildDossier refuses this entry (${problems.length} ${problems.length === 1 ? 'reason' : 'reasons'}):`);
    for (const problem of problems) console.error(`  ${problem}`);
    console.error(`(buildDossier stopped at the first it met: ${err.message})`);
  }
  process.exitCode = 1;
}

/**
 * Every refusal buildDossier would make of the copied output, one line each, found by
 * walking the tree ourselves: the game/ file and byte caps, a path over 1000 bytes, a
 * missing or oversized index.html, and the screenshots/ count, names, sizes and magic
 * bytes. It reads only directory listings, file sizes and each screenshot's first 8 bytes.
 */
function checkOutput(dir: string): string[] {
  const problems: string[] = [];
  const pretty = (v: number): string => v.toLocaleString('en-US');

  // game/: every file, directory and link is an entry, and the files' sizes are summed.
  const gameDir = join(dir, 'game');
  let entries = 0;
  let totalBytes = 0;
  let indexBytes = -1;
  const stack: string[] = [''];
  let gameReadable = true;
  try {
    if (!lstatSync(gameDir).isDirectory()) gameReadable = false;
  } catch {
    gameReadable = false;
  }
  if (!gameReadable) {
    problems.push('dossier: game/ is missing or not a directory (it is a directory of static files, its index.html at its root)');
  } else {
    while (stack.length > 0) {
      const rel = stack.pop()!;
      let listing;
      try {
        listing = readdirSync(rel === '' ? gameDir : join(gameDir, rel), { withFileTypes: true });
      } catch {
        problems.push(`dossier: game/${rel === '' ? '' : `${rel}/`} cannot be read`);
        continue;
      }
      for (const entry of listing) {
        const path = rel === '' ? entry.name : `${rel}/${entry.name}`;
        if (Buffer.byteLength(path) > caps.game_path_max_bytes) {
          problems.push(`dossier cap: game/${path} is a path of ${pretty(Buffer.byteLength(path))} bytes (max ${pretty(caps.game_path_max_bytes)})`);
        }
        entries += 1;
        const full = join(gameDir, path);
        const stat = lstatSync(full);
        if (stat.isDirectory()) stack.push(path);
        else if (stat.isFile()) {
          totalBytes += stat.size;
          if (path === 'index.html') indexBytes = stat.size;
        } else {
          problems.push(`dossier: game/${path} is a symbolic link or special file (game/ holds plain files and directories only)`);
        }
      }
    }
    if (entries > caps.game_max_files) problems.push(`dossier cap: game/ has ${pretty(entries)} files and directories (max ${pretty(caps.game_max_files)})`);
    if (totalBytes > caps.game_max_bytes) problems.push(`dossier cap: game/'s files come to ${pretty(totalBytes)} bytes (max ${pretty(caps.game_max_bytes)})`);
    if (indexBytes === -1) problems.push('dossier: game/index.html is missing (the page a browser opens, at game/\'s root)');
    else if (indexBytes > 1048576) problems.push(`dossier cap: game/index.html is ${pretty(indexBytes)} bytes (max 1,048,576)`);
  }

  // screenshots/: its plain files whose names do not start with '.', in name order.
  const shotsDir = join(dir, 'screenshots');
  let shotsReadable = true;
  try {
    if (!lstatSync(shotsDir).isDirectory()) shotsReadable = false;
  } catch {
    shotsReadable = false;
  }
  if (!shotsReadable) {
    problems.push('dossier: screenshots/ is missing or not a directory (it holds your PNG or JPEG screenshots, the first by name the cover)');
  } else {
    let shots: string[] = [];
    try {
      shots = readdirSync(shotsDir, { withFileTypes: true })
        .filter((entry) => entry.isFile() && !entry.name.startsWith('.'))
        .map((entry) => entry.name)
        .sort();
    } catch {
      problems.push('dossier: screenshots/ cannot be read');
    }
    if (shots.length === 0) problems.push('dossier: screenshots/ holds no image (the first by name is the cover)');
    if (shots.length > caps.screenshots.max) problems.push(`dossier cap: screenshots/ has ${pretty(shots.length)} files (max ${pretty(caps.screenshots.max)}): ${shots.join(', ')}`);
    const pngMagic = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    for (const name of shots) {
      const path = join(shotsDir, name);
      if (!/^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/.test(name)) {
        problems.push(`dossier: screenshots/${name}: a name is letters, digits and . _ -, 1 to 128 characters, not starting with . or -`);
      }
      const bytes = lstatSync(path).size;
      if (bytes > caps.screenshots.max_bytes) problems.push(`dossier cap: screenshots/${name} is ${pretty(bytes)} bytes (max ${pretty(caps.screenshots.max_bytes)})`);
      const head = readFileSync(path).subarray(0, 8);
      if (!head.equals(pngMagic) && !(head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff)) {
        problems.push(`dossier: screenshots/${name} is neither a PNG nor a JPEG (screenshots/ holds only the images: keep a file such as shots.json beside it)`);
      }
    }
  }
  return problems;
}
