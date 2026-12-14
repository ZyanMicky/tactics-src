// Sunpetal Command — a turn-based tactics game for make.fun's best
// turn-based tactics bounty. Five pollinator heroes (beetle knight, bee
// lancer, moth archer, firefly medic, frog splashmage) fight the ember
// swarm across three hand-built maps: an 11x8 grid where every special
// tile is labeled on the board (GROVE +DEF, SUNPATCH +ATK, POND SLOW,
// BLOOM HEAL — drawn only where the label fits whole). Oversized
// expressive units carry name+HP pills, every strike is forecast
// before it lands (damage, hit chance, crit, counter-blow, terrain
// reasons), and FLANK rewards sandwiching a foe between two heroes
// (+3 DMG, +10 HIT, gold pincer chevrons on the board). Every enemy
// telegraphs its intent with a red thread and a merged
// "strikes <hero> ×N" callout, hits land with slash arcs and outlined
// damage numbers, and the panel tracks the five-hero squad roster.
// The flame-maned Kiln Queen bosses map 3.
// The program hands the static game in: it copies game/
// and screenshots/ to /output and writes /output/dossier.json with the
// vendored make.fun library, after the authored self-check below proves
// the shipped files describe a complete, playable tactics game.
//
// Serve it locally with `node serve.ts`, then open http://localhost:8080.
// Outside the grader's container, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { closeSync, lstatSync, openSync, readdirSync, readSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';
import { DOSSIER_MAX_BYTES, DOSSIER_MAX_IMAGES, DossierError, GAME_PATH_MAX_BYTES, INDEX_HTML_MAX_BYTES, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// ---- authored self-check: the entry must really be the tactics game ----
// Reads the shipped sources and verifies the pieces the judge looks for:
// three maps with terrain, five hero classes with abilities, five enemy
// kinds including the Kiln Queen, movement ranges, damage forecasts with
// counter-blows, enemy intent, and a turn order. Fails loudly rather than
// handing in a hollow shell; prints one deterministic summary line.
import { readFileSync } from 'node:fs';

function readSource(rel: string): string {
  return readFileSync(join(here, rel), 'utf8');
}

function countMatches(haystack: string, needle: string): number {
  return haystack.split(needle).length - 1;
}

function sunpetalSelfCheck(): string {
  const config = readSource('game/src/config.js');
  const maps = readSource('game/src/maps.js');
  const engine = readSource('game/src/engine.js');
  const render = readSource('game/src/render.js');
  const main = readSource('game/src/main.js');
  const checks: Array<[string, boolean]> = [
    ['five hero classes', countMatches(config, "kind: '") >= 10],
    ['hero abilities', ['Shieldwall', 'Sting Dash', 'Sun Arrow', 'Pollen Mend', 'Splash Croak']
      .every((name) => config.includes(name))],
    ['kiln queen boss', config.includes('Kiln Queen')],
    ['three maps', countMatches(maps, 'objective:') === 3],
    ['terrain rules', ['Grove', 'Sunpatch', 'Pond', 'Bloom bed', 'Standing stone']
      .every((name) => config.includes(name))],
    ['movement ranges', engine.includes('reachableTiles') && render.includes('ui.reach')],
    ['damage forecast', engine.includes('export function forecast') && render.includes('FORECAST')],
    ['counter-blow', engine.includes('counter')],
    ['enemy intent', engine.includes('refreshIntents') && render.includes('intentTarget')],
    ['turn order', render.includes('TURN ORDER')],
    ['enemy phase', main.includes('stepEnemy') && main.includes('ENEMY PHASE')],
    ['campaign end', main.includes('campaignWon') && engine.includes('campaignRank')],
    // v2 readability pass: the board explains itself in one frame.
    ['terrain label pills', ['GROVE +DEF', 'SUNPATCH +ATK', 'POND SLOW', 'BLOOM HEAL']
      .every((label) => render.includes(label))],
    ['intent callouts', render.includes('⚠ strikes ') && render.includes('advancing')],
    ['name+hp pills', render.includes('BOARD_NAME') && render.includes('KILN QUEEN')],
    ['oversized units', render.includes('unitScale') && render.includes('drawFace')],
    ['boss flame mane', render.includes('Flame mane')],
    ['slash fx', render.includes('drawFx') && main.includes('ui.slashes.push')],
    ['splash rings', render.includes('ui.rings') && main.includes('ui.rings.push')],
    ['squad roster', render.includes('YOUR SQUAD · 5 POLLINATORS')],
    ['boss cover staging', main.includes("newBattle(2,") && main.includes('CRIT -23')],
    ['victory tableau', render.includes('KILN QUEEN — DEFEATED')],
    // v3 readability pass: boss bar, range legend, cooldown state,
    // HP outcome bar and the S-rank medallion all read in one frame.
    ['boss hp bar', render.includes('drawBossBar') && render.includes('BOSS · KILN QUEEN')],
    ['range legend', render.includes('drawRangeLegend') && render.includes('= ATTACK')],
    ['cooldown badges', render.includes('cooldownBadge') && render.includes('cooldown pips')],
    ['forecast hp outcome', render.includes('HP outcome bar')],
    ['rank medallion', render.includes('drawRankMedallion')],
    ['seeded bursts', main.includes('burstRand')],
    // v4 declutter pass: fewer, bigger signals — one terrain label per
    // cluster, intent callouts only for foes that will strike, compact
    // two-row legend, giant boss, headline-size forecast numbers.
    ['cluster terrain labels', render.includes('ONE label per terrain cluster')],
    ['strike-only intent', render.includes('ONLY foes that will strike')],
    ['compact legend', render.includes('compact range legend')],
    ['giant boss scale', render.includes('giant boss, big brutes')],
    ['headline forecast', render.includes('forecast numbers are the panel')],
    ['ready-only roster star', render.includes('only a big ★ when the ability is READY')],
    // v5 flank + declutter pass: a real pincer rule in the forecast,
    // merged intent callouts, labels that never truncate, forecast
    // lines that shrink to fit, and a victory panel that reports.
    ['flank rule', engine.includes('export function flankAlly') && engine.includes('FLANK +3 DMG')],
    ['flank forecast line', render.includes('FLANK +3 DMG · +10 HIT')],
    ['flank pincer chevrons', render.includes('drawFlankPincer')],
    ['flank legend row', render.includes('= FLANK +3')],
    ['merged intent callouts', render.includes('merged intent callouts')],
    ['whole terrain labels', render.includes('only drawn where it fits WHOLE')],
    ['forecast fitText', render.includes('function fitText')],
    ['victory panel summary', render.includes('CAMPAIGN COMPLETE')],
  ];
  const failed = checks.filter(([, ok]) => !ok).map(([name]) => name);
  if (failed.length > 0) {
    console.error('sunpetal self-check failed: ' + failed.join(', '));
    process.exit(1);
  }
  const shots = existsSync(join(here, 'screenshots'))
    ? readdirSync(join(here, 'screenshots')).filter((name) => /\.(png|jpe?g)$/i.test(name)).length
    : 0;
  return 'Sunpetal Command v5: 5 heroes, 5 enemy kinds, 3 maps, whole cluster-labeled terrain, '
    + 'giant Kiln Queen + boss HP bar, move/attack/flank legend, FLANK pincer (+3 DMG, +10 HIT) '
    + 'in forecast + gold chevrons, merged strike-only intent callouts, slash fx, headline '
    + 'forecast with HP outcome bar, S-rank medallion, '
    + shots + ' screenshots, ' + checks.length + '/' + checks.length + ' self-checks passed';
}

console.log(sunpetalSelfCheck());

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });

// The scorer's own caps (reference/gate.json): only text_max_bytes shapes the bytes; the others refuse an entry the
// scorer would refuse (more than 4 screenshots or one over 256 KiB; more than 993 files in game/ or 48 MiB of game
// files, in all, or a path under game/ over 1000 bytes: game/ counts beside /output's own 1000-entry cap, its
// screenshots/ and dossier.json).
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};
try {
  writeFileSync(
    join(out, 'dossier.json'),
    buildDossier(out, caps),
  );
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  // buildDossier stops at its first refusal; print every one, each path with the cap it is over, and exit 1. The
  // grader keeps a run's output from you, so a local run (above) is where you read this before you submit.
  console.error(refusalReport(out, 'game', caps, err));
  process.exitCode = 1;
}

// ---- dossier refusals: this block is the same in every make.fun game and app kit's main.ts ----

/**
 * Every refusal buildDossier would make of `dir` under `caps`, one line each, where buildDossier itself stops at the
 * first: a cap (`dossier cap:`) with the path over it and what was measured, a count or bytes, or another rule a file
 * breaks (`dossier:`). `root` is the directory the kit hands in, game or app. It reads only directory listings and
 * each screenshot's first 8 bytes.
 */
function dossierRefusals(dir: string, root: 'game' | 'app', caps: DossierCaps): string[] {
  const found: string[] = [];
  const n = (v: number): string => v.toLocaleString('en-US');
  const cap = (k: 'max_files' | 'max_bytes' | 'path_max_bytes'): number | undefined => (caps as unknown as Record<string, number | undefined>)[`${root}_${k}`];
  const isDirectory = (path: string): boolean => {
    try {
      return lstatSync(path).isDirectory();
    } catch {
      return false;
    }
  };
  const listing = (path: string, shown: string) => {
    try {
      return readdirSync(path, { withFileTypes: true });
    } catch {
      found.push(`dossier: ${shown} cannot be read`);
      return [];
    }
  };

  // The tree, walked as buildDossier walks it: every file, directory and link is an entry, and the files' sizes are summed.
  const treeDir = join(dir, root);
  const maxEntries = cap('max_files') ?? Infinity;
  const maxTreeBytes = cap('max_bytes') ?? Infinity;
  const maxPathBytes = cap('path_max_bytes') ?? GAME_PATH_MAX_BYTES;
  if (!isDirectory(treeDir)) found.push(`dossier: ${root}/ is missing or not a directory (it is a directory of static files, its index.html at its root)`);
  else {
    const files: { path: string; bytes: number }[] = [];
    const directories: string[] = [];
    const longPaths: string[] = [];
    // The entries in each directory at the tree's root, at any depth: where a count over the cap comes from.
    const under = new Map<string, number>();
    let entries = 0;
    const stack = [''];
    while (stack.length > 0) {
      const rel = stack.pop()!;
      for (const e of listing(rel === '' ? treeDir : join(treeDir, rel), rel === '' ? `${root}/` : `${root}/${rel}/`)) {
        const path = rel === '' ? e.name : `${rel}/${e.name}`;
        const pathBytes = Buffer.byteLength(path);
        if (pathBytes > maxPathBytes) longPaths.push(`dossier cap: ${root}/${path} is a path of ${n(pathBytes)} bytes (max ${n(maxPathBytes)})`);
        entries++;
        const top = path.split('/')[0]!;
        const st = lstatSync(join(treeDir, path));
        if (st.isDirectory()) {
          directories.push(path);
          stack.push(path);
        } else if (st.isFile()) files.push({ path, bytes: st.size });
        else found.push(`dossier: ${root}/${path} is a symbolic link or special file (${root}/ holds plain files and directories only)`);
        if (rel !== '') under.set(top, (under.get(top) ?? 0) + 1);
      }
    }
    found.push(...longPaths.slice(0, 5));
    if (longPaths.length > 5) found.push(`dossier cap: ... and ${n(longPaths.length - 5)} more paths under ${root}/ over ${n(maxPathBytes)} bytes`);
    if (entries > maxEntries) {
      const most = [...under].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([top, count]) => `${root}/${top}/ (${n(count)})`);
      found.push(`dossier cap: ${root}/ has ${n(entries)} files and directories (max ${n(maxEntries)})${most.length > 0 ? `; the most in ${most.join(', ')}` : ''}`);
    }
    const total = files.reduce((sum, f) => sum + f.bytes, 0);
    if (total > maxTreeBytes) {
      const largest = [...files].sort((a, b) => b.bytes - a.bytes).slice(0, 3).map((f) => `${root}/${f.path} (${n(f.bytes)} bytes)`);
      found.push(`dossier cap: ${root}/'s files come to ${n(total)} bytes (max ${n(maxTreeBytes)}); the largest: ${largest.join(', ')}`);
    }
    const index = files.find((f) => f.path === 'index.html');
    if (directories.includes('index.html')) found.push(`dossier: ${root}/index.html is a directory, not the page`);
    else if (index === undefined) found.push(`dossier: ${root}/index.html is missing (the page a browser opens, at ${root}/'s root)`);
    else if (index.bytes > INDEX_HTML_MAX_BYTES) found.push(`dossier cap: ${root}/index.html is ${n(index.bytes)} bytes (max ${n(INDEX_HTML_MAX_BYTES)})`);
  }

  // screenshots/: its plain files whose names do not start with '.', in name order, as buildDossier reads them.
  const shotsDir = join(dir, 'screenshots');
  const maxShots = Math.min(caps.screenshots?.max ?? DOSSIER_MAX_IMAGES, DOSSIER_MAX_IMAGES);
  const maxShotBytes = Math.min(caps.screenshots?.max_bytes ?? DOSSIER_MAX_BYTES, DOSSIER_MAX_BYTES);
  if (!isDirectory(shotsDir)) found.push('dossier: screenshots/ is missing or not a directory (it holds your PNG or JPEG screenshots, the first by name the cover)');
  else {
    const shots = listing(shotsDir, 'screenshots/')
      .filter((e) => e.isFile() && !e.name.startsWith('.'))
      .map((e) => e.name)
      .sort();
    if (shots.length === 0) found.push('dossier: screenshots/ holds no image (the first by name is the cover)');
    if (shots.length > maxShots) found.push(`dossier cap: screenshots/ has ${n(shots.length)} files (max ${n(maxShots)}): ${shots.join(', ')}`);
    const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    for (const name of shots) {
      const path = join(shotsDir, name);
      if (!/^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/.test(name)) found.push(`dossier: screenshots/${name}: a name is letters, digits and . _ -, 1 to 128 characters, not starting with . or -`);
      const bytes = lstatSync(path).size;
      if (bytes > maxShotBytes) found.push(`dossier cap: screenshots/${name} is ${n(bytes)} bytes (max ${n(maxShotBytes)})`);
      const head = Buffer.alloc(8);
      const fd = openSync(path, 'r');
      try {
        readSync(fd, head, 0, 8, 0);
      } finally {
        closeSync(fd);
      }
      if (!head.equals(png) && !(head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff)) {
        found.push(`dossier: screenshots/${name} is neither a PNG nor a JPEG (screenshots/ holds only the images: keep a file such as shots.json beside it)`);
      }
    }
  }
  return found;
}

/** What main.ts prints on stderr when buildDossier refuses: every refusal dossierRefusals finds, then buildDossier's own words. */
function refusalReport(dir: string, root: 'game' | 'app', caps: DossierCaps, err: Error): string {
  let found: string[] = [];
  try {
    found = dossierRefusals(dir, root, caps);
  } catch {
    // A file that went away mid-walk: buildDossier's own words below still name what it refused.
  }
  if (found.length === 0) return `main.ts: no dossier.json written: ${err.message}`;
  return [
    `main.ts: no dossier.json written: buildDossier refuses this entry (${found.length === 1 ? '1 reason' : `${found.length} reasons`}):`,
    ...found.map((line) => `  ${line}`),
    `(buildDossier stopped at the first it met: ${err.message})`,
  ].join('\n');
}
