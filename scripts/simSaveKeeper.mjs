/**
 * Round 1219: the save keeper, on real saves of all 21 long games.
 *
 * src/lib/saveKeeper.ts stages a "Put that save back" and applies it while
 * the next page loads, before any game is in memory, and copies a held save
 * aside before a newer version of its game refuses or migrates it. The unit
 * tests (src/test/saveKeeper.test.ts) hold its logic on short strings and
 * scripts/playSaveKeeper.mjs holds it in a real browser with a game open.
 * This harness holds it on SAVES THE GAMES REALLY WRITE, built at run time by
 * each game's own engine (scripts/lib/realSaves.mjs).
 *
 * SECTIONS
 *   0  the fixtures. All 21 games, SEEDS saves each; sizes printed; each
 *      fixture's top level keys are the keys of the literal its game's writer
 *      stringifies (read on the TypeScript tree); the writer is found by the
 *      fact, the setItem that names the game's key; every game with a pure
 *      loader accepts its own fixtures.
 *   1  the version table (SAVE_VERSIONS). Every row's real save holds exactly
 *      `current` where the row says; and where the game exports a loader, a
 *      real save one version down and one version up is handed to it and the
 *      row's `other` and `oldest` must agree with what the loader answered.
 *      Every other game's real saves are searched for a whole number named
 *      v, version or saveVersion at the top level or one level down. Five
 *      games hold one on a PART of the save (PART_VERSIONS: Soccer Career's
 *      season plan, the four US careers' road to the draft): each must be
 *      found on a real save, hold the number the row says, and its own reader
 *      must do with another number what the row says. A number named in
 *      neither table is red. (Release AU fix pass: the fixtures are played
 *      saves now. As start states they held no parts, and this section said
 *      "none" over five games that had one.)
 *      Soccer Career's part checks still run alongside its whole-save version.
 *      Whole-save rows without a part table retain their previous scope. The
 *      Club Manager ledger added in Round 1250
 *      (worldRoster.version, read by readWorldRoster in
 *      src/lib/clubManagerWorldRoster.ts) is invisible here. That reader holds
 *      its own number: a ledger of another version reads as no ledger, held
 *      by src/lib/clubManagerWorldRoster.test.ts.
 *   2  an ordinary boot writes nothing. A fixture of every game planted,
 *      runSaveKeeper through the real seam: zero writes, zero removes, the
 *      exact set of keys read, and every stored save byte equal before and
 *      after.
 *   3  the put back on real saves, and every crash point. For each game a
 *      save A kept aside and a different save B at the key: staged through
 *      restoreNow, applied by runSaveKeeper. Then the store dies at every
 *      storage call in turn and a healthy store boots over the same map.
 *   4  the copy before a version step, on real saves with the version
 *      lowered by one (declared as altered): exactly one copy, byte equal,
 *      three older backups untouched, a second boot writes nothing, and what
 *      the card then offers is printed.
 *   5  what the boot pass costs: the time of one pass with every versioned
 *      save held, beside a pass over an empty store. Printed, not asserted
 *      (node on a runner is not a phone; the walk measures it in Chromium
 *      under a CPU throttle).
 *   6  the wiring, read on the TypeScript tree: src/main.tsx calls
 *      runSaveKeeper once before the app is mounted, and reopenGame loads
 *      the game with window.location.replace and nothing else.
 *
 * ADDED BY THE ROUND'S REVIEW (2026-10-10), all on the same real saves:
 *   3  the undo: after the first put back, four more presses, and after
 *      every one the card (offeredBackup) offers the OTHER save, with one
 *      copy of each kept and nothing marked answered. Put back, broken
 *      again, fresh start, three times over: one copy of each save, and the
 *      career he had still kept. And a store with room for the save and none
 *      for its copy: refused, the key exactly as it was (the full store case
 *      cannot see that rule, because there the key's own write throws too).
 *   4  a save with NO whole number where its version should be (removed, or
 *      written as text) gets its copy, and where the game exports its loader
 *      the loader is asked and must refuse that save.
 *
 * NEGATIVE CONTROLS, SIM_SAVE_KEEPER_CONTROL=<name>. Each one changes the
 * keeper's source IN MEMORY (or a fixture), refuses to run when the text it
 * changes is not there, and must turn its own section red:
 *   dropkey       one top level key is dropped from one fixture        (0)
 *   versiontable  Club Manager's current becomes 4                     (1)
 *   norow         Stadium Tycoon's row is removed                      (1)
 *   onebyte       one character of one stored save changes after boot  (2)
 *   bootwrite     the keeper writes a marker on every boot             (2)
 *   noaside       the apply skips the copy aside                       (3)
 *   journalfirst  the journal is removed before the key is written     (3)
 *   pileup        the byte equal check before a quiet copy is skipped  (4)
 *   nocopycheck   the apply carries on when the copy aside failed      (3)
 *   hidebehind    the card offers nothing when the newest backup is
 *                 the save being played (src/lib/brokenSaveRecovery.ts) (3)
 *   twins         a fresh start no longer removes an older backup with
 *                 the same bytes (src/lib/brokenSaveRecovery.ts)        (3)
 *   numberonly    no copy for a save with no version number            (4)
 *   nomaincall    runSaveKeeper(); is taken out of src/main.tsx        (6)
 *   assign        reopenGame uses window.location.assign               (6)
 *   partrow       Soccer Career's season plan row is left out of
 *                 PART_VERSIONS                                        (1)
 *   soccerslot    Soccer Career writes to its legacy key from each slot (0)
 *   fightwriter   Fight Career saves the inner fighter without its phase (0)
 *   sharedwriter  the local writer stores every turn at the wrong key (0)
 *   soccerversion Soccer Career drops the version on writes            (0)
 *   partshield    the Community Shield qualification row is left out   (1)
 *   partgerman    the German Supercup qualification row is left out     (1)
 *   partrowus     the NFL career's row is left out of PART_VERSIONS    (1)
 *   partbrief     the transferBrief row is left out of PART_VERSIONS   (1)
 *   partagent     the agentReview row is left out                      (1)
 *   partreturn    the internationalReturn row is left out              (1)
 *   partfarewell  the farewellSeason row is left out                   (1)
 *   partpress     the pressRoom row is left out                        (1)
 *   partgamelog   the NFL front office's gameLog row is left out       (1)
 *   partballon    the generatedBallonPool row is left out              (1)
 *   partplayoffs  the NFL front office's playoffs row is left out      (1)
 * A control that fired exits 1 and its last line says FIRED. One that did not
 * fire, or could not run, exits 2 and says so. A green run exits 0. The ten
 * part controls must also fire on their OWN sentence (the failure that names
 * the part they left out as a version number with no row): the line before
 * FIRED prints it, and without it the control exits 2.
 *
 * RELEASE AW CLOSING PASS (2026-10-11, the lead's rulings C3 and C4). Section
 * 1's PART_VERSIONS takes a list of parts for a route, and Soccer Career has
 * four more: transferBrief, agentReview, internationalReturn, farewellSeason.
 * Their rows say `absent`: with another number the reader does not read the
 * part, the game behaves as if it were not there, and the next honest write
 * overwrites it (partAbsent in scripts/lib/realSaves.mjs asks the game each
 * of those sentences, one number down and one up). The fixtures hold the four
 * on two more played saves: seed 2 is a veteran's hub, seed 3 a transfer
 * window with a brief filed.
 *
 * PROJECTED APPEARANCE MINIMUM: transferBrief now uses `preserves`. An unreadable
 * part is not acted on or replaced: editing, clearing and requesting hold the
 * whole source state and consume no career draws. Other parts keep their own
 * declared policies, including `absent` and its overwrite requirement.
 *
 * RELEASE AX (2026-10-11). The Press room of the other lane's Rounds 1230 to
 * 1234 is a fifth part of the Soccer Career save one level down, pressRoom
 * with version 1. Its row says `absent` too, and it had to be MADE true: as
 * it merged, a part the reader could not verify shut the room for the rest
 * of the career, and natural play gets there (the Golden Boot Arithmetic deal
 * rewrites a season that settled a promise). The reader now reads such a part
 * as no press room and the next answer writes a fresh one
 * (src/test/soccerPressRoomReadAsAbsent.test.tsx holds the road and the
 * ruling). The veteran's hub of seed 2 answers the press once, so one save
 * holds four parts. Control partpress leaves the row out.
 *
 * ROUND 1318 (2026-10-12). The other lane's Ballon d'Or pool of generated
 * rivals (Rounds 1280 to 1282) is a sixth part one level down,
 * generatedBallonPool with version 1. As it came, a pool that failed its
 * check refused the WHOLE save; the round made it read as absent (ruling C3):
 * the save opens, isGeneratedBallonPool (src/lib/soccerCareerEngine.ts)
 * refuses the part, and the next night is the night of the same save without
 * it, draw for draw, after which a fresh pool is written. The veteran's hub of
 * seed 2 holds one (careers from 2020 pass 2028, the first year a generated
 * rival is drawn). Control partballon leaves the row out.
 * WHAT THIS TABLE CANNOT SEE: a part with no version number. The same release
 * saves contractTalk beside the career in the four US careers, with no number
 * on it, so no row here can hold it: restoreMarketTalk
 * (src/lib/usCareerMarket.ts) reads a talk it cannot verify as no talk, and
 * the US board recording holds that on the named save extCut
 * (scripts/simUsBoardParity.mjs). A part of a game that has a whole save row
 * (SAVE_VERSIONS) is not looked into either.
 *
 * ROUND 1305. The NFL Front Office keeps his club's told games of the season
 * in the save as gameLog, `{ v: 1, season, games }`: a version number one
 * level down. Its row says `absent` (readGmGameLog answers null for another
 * number, the save still opens, and the next press writes a fresh log of
 * that week's game alone). Its fixture was a start state typed by hand, which
 * can hold no log; the odd seeds are now a save after one played week, made
 * by the calls the board's press makes. NOT HELD YET, and said so the round
 * found it: the GM desk's own number, gm.v. Every new franchise of the four
 * front offices saves `gm: { v, blocks }` since Round 1019 and all four
 * fixtures are typed without it, so no row reads it. readGmDesk
 * (src/lib/gmDesk.ts) answers another number with a FRESH desk (the blocks
 * dropped, the desk still on), which is neither `refuses` nor `absent` as
 * this table words them: it wants a ruling before it gets a row.
 * RULED at the Release AX join (2026-10-12, the lead): that answer is
 * ACCEPTED as read as absent. Another number at gm.v is not read, the save
 * still opens, and the desk starts fresh. The row itself is still owed, and
 * it is `absent` when it comes: it needs a played fixture with the desk on
 * and its reader and judge in scripts/lib/realSaves.mjs (partReads,
 * partAbsent), with the judge worded for a fresh desk.
 *
 * MEASURED (first green run, 2026-10-10, GitHub runner, node 24): see the
 * summary block this harness prints; the numbers are copied into
 * docs/audits/ROUND-1219-NOTES.md.
 *
 * Reads no network and no database. Each run bundles into its own temp
 * folder, so two runs at once cannot mix trees.
 * SIM_SAVE_KEEPER_WRITER_ROUTE limits section 0's writer check to one game.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import ts from 'typescript';
import { buildRealSaves, WRITERS, PURE_LOADERS } from './lib/realSaves.mjs';
import { noteNbaSaves } from './lib/intlCallNote.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CONTROL = process.env.SIM_SAVE_KEEPER_CONTROL || '';
const WRITER_ROUTE = process.env.SIM_SAVE_KEEPER_WRITER_ROUTE || '';
const CONTROLS = ['dropkey', 'versiontable', 'norow', 'onebyte', 'bootwrite', 'noaside', 'journalfirst', 'pileup',
  'nocopycheck', 'hidebehind', 'twins', 'numberonly', 'nomaincall', 'unwaited', 'assign', 'partrow', 'partrowus',
  'partbrief', 'partagent', 'partreturn', 'partfarewell', 'partpress', 'partgamelog', 'partballon', 'partplayoffs',
  'soccerslot', 'soccerversion', 'fightwriter', 'sharedwriter', 'partshield', 'partgerman'];
if (CONTROL && !CONTROLS.includes(CONTROL)) { console.error(`SIM_SAVE_KEEPER_CONTROL=${CONTROL} is not a control this harness knows`); process.exit(2); }
if (WRITER_ROUTE && !Object.hasOwn(WRITERS, WRITER_ROUTE)) { console.error(`SIM_SAVE_KEEPER_WRITER_ROUTE=${WRITER_ROUTE} is not a writer this harness knows`); process.exit(2); }
const SEEDS = [0, 1, 2, 3];
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'simSaveKeeper-'));

const failed = new Set();
let section = '';
const failLines = [];
const fail = msg => { failed.add(section); failLines.push(msg); console.log(`   FAIL  ${msg}`); };
const ok = msg => console.log(`   ok    ${msg}`);
const check = (cond, good, bad) => (cond ? ok(good) : fail(bad ?? good));
const sha = text => crypto.createHash('sha256').update(text, 'utf16le').digest('hex').slice(0, 12);
const readLF = rel => fs.readFileSync(path.join(ROOT, rel), 'utf8').replace(/\r\n/g, '\n');

/* ------------------------------------------------------------------ */
/* The keeper under test, bundled with the real seam. A control rewrites
   saveKeeper.ts in memory and refuses to run when its anchor is gone. */
const KEEPER = 'src/lib/saveKeeper.ts';
const RECOVERY = 'src/lib/brokenSaveRecovery.ts';
const MAIN = 'src/main.tsx';
const SOCCER_CAREER_WRITER = WRITERS['/soccer-career'].file;
const FIGHT_CAREER_WRITER = WRITERS['/fight-career'].file;
const LOCAL_CAREER_WRITER = 'src/hooks/useLocalCareerSave.ts';
const SWAPS = {
  versiontable: ["'/club-manager': { at: ['saveVersion'], current: 3, oldest: 3, other: 'refuses' },", "'/club-manager': { at: ['saveVersion'], current: 4, oldest: 4, other: 'refuses' },"],
  norow: ["  '/stadium-tycoon': { at: ['v'], current: 1, oldest: 1, other: 'refuses' },\n", ''],
  bootwrite: ['    const staged = readStaged(storage);\n', "    try { storage.setItem('dukb-control-marker', '1'); } catch { /* control */ }\n    const staged = readStaged(storage);\n"],
  noaside: ["      const copied = copyAside(entry, storage, now);\n      if (!copied.ok) return done(false, { why: 'no-room' });\n      made = copied.backupKey;", '      const copied = { ok: true, backupKey: null as string | null };\n      made = copied.backupKey;'],
  journalfirst: ['  try {\n    /* Written OVER the old save', '  forget(storage);\n  try {\n    /* Written OVER the old save'],
  pileup: ['      if (heldAside(entry, storage, raw)) continue;\n', ''],
  /* Round 1219 review. */
  nocopycheck: ["      if (!copied.ok) return done(false, { why: 'no-room' });\n", '      if (!copied.ok) { /* control: carry on without the copy */ }\n'],
  numberonly: ['      if (versionIn(raw, row.at) === row.current) continue;\n', '      const heldNumber = versionIn(raw, row.at);\n      if (heldNumber === null || heldNumber === row.current) continue;\n'],
  assign: ['  window.location.replace(path);\n', '  window.location.assign(path);\n'],
};
/* The same, for the controls that rewrite another file. */
const SWAPS_ELSEWHERE = {
  hidebehind: [RECOVERY, '      if (playing !== null && storage.getItem(k) === playing) continue;\n', '      if (playing !== null && storage.getItem(k) === playing) return null;\n'],
  twins: [RECOVERY, '      if (kept !== null && storage.getItem(k) === kept) storage.removeItem(k);\n      else others.push(k);\n', '      others.push(k);\n'],
  nomaincall: [MAIN, 'const pendingRestore = runSaveKeeper();\n', 'const pendingRestore = undefined;\n'],
  unwaited: [MAIN, '  if (pendingRestore) void pendingRestore.then(render);\n  else render();\n', '  render();\n'],
  soccerslot: [SOCCER_CAREER_WRITER, 'localStorage.setItem(saveKey, raw);', 'localStorage.setItem(SAVE_KEY, raw);'],
  fightwriter: [FIGHT_CAREER_WRITER, 'write(JSON.stringify(save),', 'write(JSON.stringify(save.st),'],
  sharedwriter: [LOCAL_CAREER_WRITER, 'localStorage.setItem(saveKey, task.bytes);', 'localStorage.setItem("wrong-save", task.bytes);'],
  soccerversion: [SOCCER_CAREER_WRITER, 'const raw = serializeSoccerCareerSave(career, SOCCER_CAREER_SAVE_VERSION);', 'const raw = serializeSoccerCareerSave(career);'],
};
/* Every source file a section reads or the bundle loads, as the control left it. */
const sources = { [KEEPER]: readLF(KEEPER), [RECOVERY]: readLF(RECOVERY), [MAIN]: readLF(MAIN), [SOCCER_CAREER_WRITER]: readLF(SOCCER_CAREER_WRITER), [FIGHT_CAREER_WRITER]: readLF(FIGHT_CAREER_WRITER) };
if (CONTROL in SWAPS || CONTROL in SWAPS_ELSEWHERE) {
  const [file, from, to] = CONTROL in SWAPS ? [KEEPER, ...SWAPS[CONTROL]] : SWAPS_ELSEWHERE[CONTROL];
  const source = sources[file] ?? readLF(file);
  if (!source.includes(from)) { console.error(`simSaveKeeper control ${CONTROL}: CANNOT RUN. The text it rewrites is not in ${file}, so the control would change nothing.`); process.exit(2); }
  sources[file] = source.replace(from, to);
  console.log(`NEGATIVE CONTROL ON: ${CONTROL} (${file} rewritten in memory)`);
} else if (CONTROL) {
  console.log(`NEGATIVE CONTROL ON: ${CONTROL} (harness side, no source changed)`);
}
const keeperSrc = sources[KEEPER];

/** A Map backed storage that counts, records the keys it was read at, and can die at call N. */
function makeStore(m = new Map()) {
  const s = { m, calls: 0, dieAt: Infinity, sets: 0, removes: 0, read: new Set(), wrote: [] };
  const tick = () => { s.calls += 1; if (s.calls >= s.dieAt) throw new Error('the store died'); };
  s.api = {
    get length() { tick(); return s.m.size; },
    key: i => { tick(); return [...s.m.keys()][i] ?? null; },
    getItem: k => { tick(); s.read.add(String(k)); return s.m.has(k) ? s.m.get(k) : null; },
    setItem: (k, v) => { tick(); if (s.full || (s.refuse && s.refuse(String(k)))) throw new Error('QuotaExceededError'); s.sets += 1; s.wrote.push(String(k)); s.m.set(String(k), String(v)); },
    removeItem: k => { tick(); s.removes += 1; s.wrote.push(String(k)); s.m.delete(String(k)); },
    clear: () => { s.m.clear(); },
  };
  s.reset = () => { s.calls = 0; s.sets = 0; s.removes = 0; s.read = new Set(); s.wrote = []; s.dieAt = Infinity; };
  return s;
}

/* The engines first, while there is no window: an engine that sees one would
   reach for a browser this process does not have. Their loaders are called
   the same way later (noWindow). */
console.log('simSaveKeeper: building a real save of every long game with its own engine...');
let real;
try {
  real = await buildRealSaves({ root: ROOT, tmpDir: path.join(TMP, 'real'), seeds: SEEDS });
} catch (err) {
  console.error(`simSaveKeeper: the fixtures could not be built: ${String(err?.stack || err).split('\n').slice(0, 4).join(' | ')}`);
  process.exit(2);
}
const fleet = real.fleet;
/* Round 1557 (critic-1541 correction 9): the NBA saves say whether they meet the national team's call. */
await noteNbaSaves('simSaveKeeper', ROOT, fleet['/nba-my-career'] ?? []);
const noWindow = fn => { const w = globalThis.window; delete globalThis.window; try { return fn(); } finally { globalThis.window = w; } };
const accepts = Object.fromEntries(Object.entries(real.accepts).map(([r, f]) => [r, raw => noWindow(() => f(raw))]));
/* Control dropkey: one fixture loses a top level key its writer always writes.
   Only section 0's shape check reads this copy, so only section 0 can go red. */
let shapeFleet = fleet;
if (CONTROL === 'dropkey') {
  const route = '/cfb-dynasty';
  const o = JSON.parse(fleet[route][0]);
  if (!('portal' in o)) { console.error('simSaveKeeper control dropkey: CANNOT RUN. The CFB Dynasty fixture has no top level key portal to drop.'); process.exit(2); }
  delete o.portal;
  shapeFleet = { ...fleet, [route]: [JSON.stringify(o), ...fleet[route].slice(1)] };
}

/* The seam (src/lib/safeStorage.ts) decides what the browser's storage is AS
   IT LOADS. Under node with no window it resolves to "blocked" and the keeper
   returns at once, so every check below would pass by doing nothing. The
   window is therefore set up BEFORE the bundle is imported, and the first
   assertion is that the seam reads it as ok. */
const page = makeStore();
globalThis.window = {
  localStorage: page.api,
  sessionStorage: makeStore().api,
  location: { pathname: '/', replace() {}, assign() {} },
  navigator: {},
};

const keeperBundle = path.join(TMP, 'keeper.bundle.mjs');
await build({
  stdin: {
    contents: `
      export * from './src/lib/saveKeeper';
      export { CONTINUE_SAVES, describeSave } from './src/data/continueSaves';
      export { BROKEN_SAVE_MARK, BACKUPS_KEPT, SET_ASIDE_SEEN_KEY, backupKeysOf, offeredBackup, setAsideSave } from './src/lib/brokenSaveRecovery';
      export { getStorageTrouble } from './src/lib/safeStorage';
    `,
    resolveDir: ROOT, loader: 'ts',
  },
  bundle: true, format: 'esm', platform: 'node', outfile: keeperBundle, logLevel: 'error',
  alias: { '@': path.join(ROOT, 'src') },
  plugins: [{
    name: 'keeper-control',
    setup(b) {
      b.onLoad({ filter: /[\\/]src[\\/]lib[\\/]saveKeeper\.ts$/ }, args => ({ contents: keeperSrc, loader: 'ts', resolveDir: path.dirname(args.path) }));
      b.onLoad({ filter: /[\\/]src[\\/]lib[\\/]brokenSaveRecovery\.ts$/ }, args => ({ contents: sources[RECOVERY], loader: 'ts', resolveDir: path.dirname(args.path) }));
    },
  }],
});
const K = await import(pathToFileURL(keeperBundle).href);
const ENTRIES = K.CONTINUE_SAVES;
const byPath = Object.fromEntries(ENTRIES.map(e => [e.path, e]));
const MARK = K.BROKEN_SAVE_MARK;
const backupsIn = (m, e) => [...m.keys()].filter(k => k.startsWith(`${e.saveKey}${MARK}`));

/* ------------------------------------------------------------------ */
section = '0';
console.log(`\n0. the fixtures: real saves of all ${ENTRIES.length} games, and each one is what its game writes`);
const stripComments = s => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
const topKeys = raw => { const o = JSON.parse(raw); return o && typeof o === 'object' && !Array.isArray(o) ? Object.keys(o) : null; };
{
  const routes = ENTRIES.map(e => e.path);
  const missing = routes.filter(r => !fleet[r] || fleet[r].length !== SEEDS.length);
  check(routes.length >= 21 && missing.length === 0, `${routes.length} long games, ${SEEDS.length} real saves each (${routes.length * SEEDS.length} saves)`,
    `the fleet is short: ${routes.length} games listed, missing or short: ${missing.join(', ') || 'none'}`);
  let largest = ['', 0];
  for (const r of routes) {
    const lens = (fleet[r] || []).map(s => s.length).sort((a, b) => a - b);
    if (!lens.length) continue;
    if (lens[lens.length - 1] > largest[1]) largest = [r, lens[lens.length - 1]];
    const keys = topKeys(fleet[r][0]);
    console.log(`         ${r.padEnd(22)} ${String(lens[0]).padStart(7)} to ${String(lens[lens.length - 1]).padStart(7)} chars, median ${String(lens[lens.length >> 1]).padStart(7)}, ${new Set(fleet[r]).size} distinct, keys: ${keys ? keys.slice(0, 9).join(' ') + (keys.length > 9 ? ` (+${keys.length - 9})` : '') : 'NOT AN OBJECT'}`);
    if (!keys) fail(`${r}: a real save is not a JSON object`);
    if (new Set(fleet[r]).size < 2) fail(`${r}: every seed made the same save, so the put back section could not tell two games apart`);
  }
  console.log(`         largest real save: ${largest[0]} at ${largest[1]} chars`);
}

/* The writer, found by the fact: a .setItem( whose first argument IS the
   game's key (a string, or a constant that resolves to it in that file or in
   the module it is imported from). Read on the TypeScript tree, so a comment
   or a string that merely mentions the key finds nothing. */
const parse = rel => ts.createSourceFile(rel, sources[rel] ?? readLF(rel), ts.ScriptTarget.Latest, true, rel.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
const walkTree = (node, visit) => { visit(node); ts.forEachChild(node, c => walkTree(c, visit)); };
const unwrap = n => { let c = n; while (c && (ts.isParenthesizedExpression(c) || ts.isAsExpression(c) || ts.isSatisfiesExpression(c) || ts.isNonNullExpression(c))) c = c.expression; return c; };
const constsOf = sf => {
  const out = new Map();
  walkTree(sf, n => { if (ts.isVariableDeclaration(n) && ts.isIdentifier(n.name) && n.initializer && ts.isStringLiteralLike(n.initializer)) out.set(n.name.text, n.initializer.text); });
  return out;
};
/* An engine is imported by many files; its constants are read once. */
const constCache = new Map();
const constsOfFile = rel => { if (!constCache.has(rel)) constCache.set(rel, constsOf(parse(rel))); return constCache.get(rel); };
const resolveModule = (fromRel, spec) => {
  const base = spec.startsWith('@/') ? path.join('src', spec.slice(2)) : spec.startsWith('.') ? path.join(path.dirname(fromRel), spec) : null;
  if (!base) return null;
  for (const ext of ['.ts', '.tsx', '/index.ts']) { const p = (base + ext).replace(/\\/g, '/'); if (fs.existsSync(path.join(ROOT, p))) return p; }
  return null;
};
/** Resolve the first argument of a storage write or shared writer binding. */
function keyCalls(rel, sharedLocal = false) {
  const sf = parse(rel);
  const local = constsOf(sf);
  const imported = new Map();
  walkTree(sf, n => {
    if (!ts.isImportDeclaration(n) || !n.importClause?.namedBindings || !ts.isNamedImports(n.importClause.namedBindings)) return;
    const target = resolveModule(rel, n.moduleSpecifier.text);
    if (!target) return;
    const theirs = constsOfFile(target);
    for (const el of n.importClause.namedBindings.elements) {
      const v = theirs.get((el.propertyName ?? el.name).text);
      if (v !== undefined) imported.set(el.name.text, v);
    }
  });
  const out = [];
  walkTree(sf, n => {
    if (!ts.isCallExpression(n)) return;
    if (sharedLocal) {
      if (!ts.isIdentifier(n.expression) || n.expression.text !== 'useLocalCareerSave' || n.arguments.length !== 1) return;
    } else if (!ts.isPropertyAccessExpression(n.expression) || n.expression.name.text !== 'setItem' || n.arguments.length < 2) return;
    const a = unwrap(n.arguments[0]);
    const key = ts.isStringLiteralLike(a) ? a.text : ts.isIdentifier(a) ? (local.get(a.text) ?? imported.get(a.text)) : undefined;
    if (key !== undefined) out.push({ key, value: n.arguments[1]?.getText(sf) });
  });
  return out;
}
/** Read literals handed to JSON.stringify, including a registered writer that stores its serialized argument. */
function stringifiedLiterals(rel, writer) {
  const sf = parse(rel);
  if (writer) {
    let stored = false;
    walkTree(sf, n => {
      if (!ts.isVariableDeclaration(n) || n.name.getText(sf) !== writer || !n.initializer || !ts.isArrowFunction(n.initializer)) return;
      const param = n.initializer.parameters[0]?.name.getText(sf);
      walkTree(n.initializer.body, node => {
        if (!ts.isCallExpression(node) || node.expression.getText(sf) !== 'write') return;
        const value = node.arguments[0];
        if (value && ts.isCallExpression(value) && value.expression.getText(sf) === 'JSON.stringify'
          && value.arguments[0]?.getText(sf) === param) stored = true;
      });
    });
    if (!stored) return [];
  }
  /* A literal declared under a name and stringified by that name (const base = {...}; JSON.stringify(base)).
     A name can be declared more than once in a file, so every such literal is a candidate. */
  const declared = new Map();
  walkTree(sf, n => {
    if (!ts.isVariableDeclaration(n) || !ts.isIdentifier(n.name) || !n.initializer || !ts.isObjectLiteralExpression(unwrap(n.initializer))) return;
    if (!declared.has(n.name.text)) declared.set(n.name.text, []);
    declared.get(n.name.text).push(unwrap(n.initializer));
  });
  const out = [];
  walkTree(sf, n => {
    if (!ts.isCallExpression(n) || n.expression.getText(sf) !== (writer ?? 'JSON.stringify') || n.arguments.length < 1) return;
    const arg = unwrap(n.arguments[0]);
    const lits = ts.isObjectLiteralExpression(arg) ? [arg] : ts.isIdentifier(arg) ? (declared.get(arg.text) ?? []) : [];
    for (const lit of lits) {
      const direct = []; const spread = [];
      for (const p of lit.properties) {
        if (ts.isPropertyAssignment(p) || ts.isShorthandPropertyAssignment(p)) direct.push(p.name.getText(sf));
        else if (ts.isSpreadAssignment(p)) walkTree(p.expression, c => { if (ts.isObjectLiteralExpression(c)) for (const q of c.properties) if (q.name) spread.push(q.name.getText(sf)); });
      }
      out.push({ direct, spread });
    }
  });
  return out;
}
{
  const srcFiles = [];
  const scan = dir => { for (const f of fs.readdirSync(path.join(ROOT, dir), { withFileTypes: true })) { const rel = `${dir}/${f.name}`; if (f.isDirectory()) scan(rel); else if (/\.tsx?$/.test(f.name) && !/\.test\.tsx?$/.test(f.name) && !rel.startsWith('src/test/') && stripComments(readLF(rel)).includes('.setItem(')) srcFiles.push(rel); } };
  scan('src');
  const writersByKey = new Map();
  for (const rel of srcFiles) for (const w of keyCalls(rel)) { if (!writersByKey.has(w.key)) writersByKey.set(w.key, []); writersByKey.get(w.key).push({ rel, value: w.value }); }
  const localWriter = stripComments(sources[LOCAL_CAREER_WRITER] ?? readLF(LOCAL_CAREER_WRITER));
  let held = 0;
  const writerEntries = WRITER_ROUTE ? ENTRIES.filter(e => e.path === WRITER_ROUTE) : ENTRIES;
  for (const e of writerEntries) {
    const row = WRITERS[e.path];
    if (!row) { fail(`${e.path}: no row in WRITERS (scripts/lib/realSaves.mjs), so nothing says how its save is written`); continue; }
    const found = writersByKey.get(e.saveKey) ?? [];
    const here = found.filter(w => w.rel === row.file);
    if (row.sharedLocal && (!localWriter.includes('localStorage.setItem(saveKey, task.bytes);')
      || !keyCalls(row.file, true).some(call => call.key === e.saveKey))) {
      fail(`${e.path}: the shared local writer does not write ${e.saveKey} through ${row.file}`);
      continue;
    }
    if (row.indirect) {
      const code = stripComments(sources[row.file] ?? readLF(row.file));
      const gone = row.indirect.filter(a => !code.includes(a));
      if (gone.length) { fail(`${e.path}: its writer reaches the key through a binding, and the anchor(s) that show it are gone from ${row.file}: ${gone.join(' | ')}`); continue; }
    } else if (!row.sharedLocal && here.length === 0) {
      fail(`${e.path}: no .setItem( in ${row.file} names the key ${e.saveKey} (writers found for that key: ${found.map(w => w.rel).join(', ') || 'none anywhere in src'})`);
      continue;
    }
    if (row.kind === 'serializer' && !row.indirect && !here.some(w => w.value.includes(`${row.fn}(`))) { fail(`${e.path}: ${row.file} writes ${e.saveKey} but not with ${row.fn}(...), so the fixture is not the writer's own output`); continue; }
    if (row.kind === 'whole' && !row.indirect && !here.some(w => /^JSON\.stringify\(\s*[A-Za-z_$][\w$]*\s*\)$/.test(w.value))) { fail(`${e.path}: ${row.file} no longer writes ${e.saveKey} as JSON.stringify of one state object`); continue; }
    if (e.path === '/soccer-career') {
      const entry = stripComments(readLF('src/pages/SoccerCareerEntry.tsx'));
      const anchors = [
        'const slot = resolveContinueSave(SOCCER_CAREER_SAVE, search);',
        '<SoccerCareerSlot key={slot.saveKey} slot={slot} />',
        'const { saveKey } = slot;',
        '<SavedSoccerCareer entry={{ saved, saveKey, savesPath }} />',
        '<loaded.default entry={{ started, saveKey, savesPath }} />',
      ];
      const gone = anchors.filter(anchor => !entry.includes(anchor));
      if (gone.length) { fail(`Soccer Career no longer passes the selected save key to both entry paths: ${gone.join(' | ')}`); continue; }
    }
    if (e.path === '/nrl-team-manager' && !stripComments(readLF('src/lib/nrlSaveSlots.ts')).includes('localStorage.setItem(key, next)')) {
      fail('NRL no longer writes the whole save at the selected slot key');
      continue;
    }
    if (row.kind === 'literal') {
      const lits = stringifiedLiterals(row.file, row.literalWriter);
      const unset = Object.keys(row.unset ?? {});
      const bad = [];
      for (const raw of shapeFleet[e.path] ?? []) {
        const keys = topKeys(raw) ?? [];
        const fits = lits.some(l => keys.every(k => l.direct.includes(k) || l.spread.includes(k)) && l.direct.every(k => keys.includes(k) || unset.includes(k)));
        if (!fits) bad.push(keys.join(' '));
      }
      if (bad.length) { fail(`${e.path}: a fixture's top level keys (${bad[0]}) are not the keys of any literal ${row.file} stringifies (${lits.map(l => l.direct.join(' ')).join(' | ') || 'none found'})`); continue; }
      /* A wrapper that grew its own version number would be invisible to section 1's table. Only the literals shaped
         like this save count: Release BU's Hall wall writes its own { v: 1, entries } under another key from the same
         file, and that number is the wall's, not the save's. */
      const saveLits = lits.filter(l => (shapeFleet[e.path] ?? []).some(raw => { const keys = topKeys(raw) ?? []; return keys.every(k => l.direct.includes(k) || l.spread.includes(k)) && l.direct.every(k => keys.includes(k) || unset.includes(k)); }));
      const versioned = saveLits.flatMap(l => [...l.direct, ...l.spread]).filter(k => ['v', 'version', 'saveVersion'].includes(k));
      if (versioned.length) { fail(`${e.path}: the literal ${row.file} stringifies has a top level ${versioned[0]}, which SAVE_VERSIONS does not know`); continue; }
    }
    held += 1;
  }
  check(held > 0 && held === writerEntries.length, `${held} of ${writerEntries.length} games: the writer is found by its setItem (or its named binding) and the fixture is shaped as it writes`);
  let accepted = 0;
  const refused = [];
  for (const r of PURE_LOADERS) for (const raw of fleet[r] ?? []) { if (accepts[r](raw)) accepted += 1; else refused.push(r); }
  check(refused.length === 0 && accepted === PURE_LOADERS.length * SEEDS.length, `${accepted} fixtures over ${PURE_LOADERS.length} games are accepted by the game's own loader`,
    `the game's own loader refuses its fixture on: ${[...new Set(refused)].join(', ')} (${accepted} accepted)`);
}

/* ------------------------------------------------------------------ */
section = '1';
console.log('\n1. the version table: what each save really holds, and what its game does with another number');
const V = K.SAVE_VERSIONS;
/* Release AU fix pass (ruling R5). SAVE_VERSIONS holds the version of the WHOLE
   save: the number the keeper acts on. A version number can also sit on a PART
   of a save, written only once a career has that part and read by that part's
   own reader. These are the ones a played save of this head holds. The keeper
   makes NO copy before a step of one (a missing part is fine, which a missing
   whole save version never is, so SAVE_VERSIONS cannot carry them as rows): a
   round that moves one of these numbers migrates that part itself or gives the
   keeper a rule for it. A number found on a real save and named in neither
   table turns this section red, which is what the first version of this check
   could not do: its fixtures were start states, and a start state has no parts. */
/* Release AW closing pass (ruling C4): a route takes a LIST of parts. Soccer Career gains four, the parts the
   other lane's Rounds 1235 to 1246 put one level down in the save, each `version: 1`. What their readers do
   with another number is the lead's ruling C3, read from the code and then held here: the number is a part the
   reader cannot verify, and a part it cannot verify is read as ABSENT (`other: 'absent'`). The reader does not
   read it and never throws on it, the game behaves as if the part were not there, and the next honest write
   of that part overwrites it:
     transferBrief        preserves the unreadable source and refuses edit, clear and request (the current policy).
     agentReview          the once a season review is offered again (one more use that season).
     internationalReturn  the once a season comeback is judged as if it had not been used.
     farewellSeason       no plan is held and the card is judged as on the same save without the part, so it
                          is offered again and a new announcement overwrites the old plan. The save's own
                          isFinalSeason flag, which the announcement sets with the plan, is not read for this:
                          the engine ends nothing by the flag alone, so a card kept closed for it (the closing
                          pass's first reading of ruling C3) left a banner and no way to the farewell it names.
   So the day a later round moves one of these four numbers, the old part costs a player one receipt and
   nothing else, and that round migrates the part itself if it wants more. scripts/lib/realSaves.mjs holds the
   four on two played saves (a veteran's hub, a transfer window) and partAbsent there asks the game each
   sentence above. pressRoom came with Release AX and generatedBallonPool with Round 1318: theirs are the last rows below. */
const PART_VERSIONS = {
  '/soccer-career': [
    { at: ['programme', 'version'], current: 1, other: 'refuses', reader: 'the season plan reader (stateOf, src/lib/soccerCareerProgramme.ts)' },
    { at: ['transferBrief', 'version'], current: 1, other: 'preserves', reader: 'readTransferBrief (src/lib/soccerCareerTransferBrief.ts)' },
    { at: ['agentReview', 'version'], current: 1, other: 'absent', reader: 'readAgentReview (src/lib/soccerAgentReview.ts)' },
    { at: ['internationalReturn', 'version'], current: 1, other: 'absent', reader: 'readInternationalReturn (src/lib/soccerInternationalReturn.ts)' },
    { at: ['farewellSeason', 'version'], current: 1, other: 'absent', reader: 'readSoccerFarewell (src/lib/soccerCareerFarewell.ts)' },
    /* Release AX: the Press room. With another number nothing is read out of it, no played year settles on it,
       the room is offered as on a save with no part and the next answer writes a fresh part over it. */
    { at: ['pressRoom', 'version'], current: 1, other: 'absent', reader: 'the Press room reader (stateOf, read through pressRoomView, src/lib/soccerCareerPress.ts)' },
    /* Round 1318: the Ballon d'Or pool of generated rivals. With another number the save still opens, the reader
       refuses the part, the next night is the night of the same save without it and writes a fresh pool. */
    { at: ['generatedBallonPool', 'version'], current: 1, other: 'absent', reader: 'isGeneratedBallonPool, read in calculateBallonDor (src/lib/soccerCareerEngine.ts)' },
    { at: ['extraCupQualification', 'version'], current: 1, other: 'refuses', reader: 'playCommunityShield (src/lib/soccerCareerExtraCups.ts)' },
    { at: ['germanSupercupQualification', 'version'], current: 1, other: 'refuses', reader: 'playGermanSupercup (src/lib/soccerCareerExtraCups.ts)' },
  ],
  '/front-office': [
    { at: ['gameLog', 'v'], current: 1, other: 'absent', reader: 'readGmGameLog (src/lib/gmGameLog.ts)' },
    /* Round 1309: the playoff bracket of a save in the NFL playoffs. With another number nothing of it is read: the
       board plays a fresh unplayed bracket from the engine's own seeds, says so in the feed, and writes it at once. */
    { at: ['playoffs', 'v'], current: 1, other: 'absent', reader: 'loadGmPostseason (src/lib/gmPostseason.ts)' },
  ],
  '/nfl-my-career': [{ at: ['prospect', 'v'], current: 1, other: 'refuses', reader: 'loadUsCareerProspect (src/lib/usCareerProspect.ts)' }],
  '/nba-my-career': [{ at: ['prospect', 'v'], current: 1, other: 'refuses', reader: 'loadUsCareerProspect (src/lib/usCareerProspect.ts)' }],
  '/mlb-my-career': [{ at: ['prospect', 'v'], current: 1, other: 'refuses', reader: 'loadUsCareerProspect (src/lib/usCareerProspect.ts)' }],
  '/nhl-my-career': [{ at: ['prospect', 'v'], current: 1, other: 'refuses', reader: 'loadUsCareerProspect (src/lib/usCareerProspect.ts)' }],
};
/* Controls partrow, partrowus and the four of Release AW: one part a played save holds is left out of the table. */
const PART_CONTROLS = {
  partrow: ['/soccer-career', 'programme.version'], partrowus: ['/nfl-my-career', 'prospect.v'],
  partbrief: ['/soccer-career', 'transferBrief.version'], partagent: ['/soccer-career', 'agentReview.version'],
  partreturn: ['/soccer-career', 'internationalReturn.version'], partfarewell: ['/soccer-career', 'farewellSeason.version'],
  partpress: ['/soccer-career', 'pressRoom.version'],
  partgamelog: ['/front-office', 'gameLog.v'],
  partballon: ['/soccer-career', 'generatedBallonPool.version'],
  partshield: ['/soccer-career', 'extraCupQualification.version'],
  partgerman: ['/soccer-career', 'germanSupercupQualification.version'],
  partplayoffs: ['/front-office', 'playoffs.v'],
};
if (PART_CONTROLS[CONTROL]) {
  const [route, where] = PART_CONTROLS[CONTROL];
  const before = PART_VERSIONS[route] ?? [];
  const kept = before.filter(row => row.at.join('.') !== where);
  if (kept.length !== before.length - 1) { console.error(`simSaveKeeper control ${CONTROL}: CANNOT RUN. PART_VERSIONS has no row for ${where} on ${route}, so the control would change nothing.`); process.exit(2); }
  if (kept.length) PART_VERSIONS[route] = kept; else delete PART_VERSIONS[route];
}
/** The same save with the number at a path changed (declared as altered: it is parsed and written again). */
const withVersion = (raw, at, n) => {
  const o = JSON.parse(raw);
  let cur = o;
  for (let i = 0; i < at.length - 1; i += 1) cur = cur[at[i]];
  cur[at[at.length - 1]] = n;
  return JSON.stringify(o);
};
{
  const rows = Object.keys(V);
  check(rows.length > 0 && rows.every(r => byPath[r]), `all ${rows.length} rows of SAVE_VERSIONS are long games on the list`, `a row of SAVE_VERSIONS is not a path on CONTINUE_SAVES: ${rows.filter(r => !byPath[r]).join(', ')}`);
  for (const r of rows) {
    const row = V[r];
    const got = (fleet[r] ?? []).map(raw => K.versionIn(raw, row.at));
    check(got.length === SEEDS.length && got.every(n => n === row.current), `${r}: every real save holds ${row.current} at ${row.at.join('.')}`,
      `${r}: real saves hold ${[...new Set(got)].join(', ') || 'nothing'} at ${row.at.join('.')}, the table says ${row.current}`);
  }
  const NAMES = ['v', 'version', 'saveVersion'];
  const clean = [];
  const parts = [];
  const partRows = Object.values(PART_VERSIONS).reduce((n, list) => n + list.length, 0);
  let heldRows = 0;
  let covered = 0;
  const strayParts = Object.keys(PART_VERSIONS).filter(r => !byPath[r]);
  check(strayParts.length === 0, `all ${Object.keys(PART_VERSIONS).length} games of PART_VERSIONS (${partRows} rows) are long games`, `a game of PART_VERSIONS is not a long game: ${strayParts.join(', ')}`);
  for (const e of ENTRIES) {
    const version = V[e.path];
    const here = PART_VERSIONS[e.path] ?? [];
    /* Soccer already had part-version coverage before its whole-save version. */
    if (version && !version.backupAtWrite && !here.length) { covered += 1; continue; }
    /* where -> the numbers found there, over every real save of the game */
    const hits = new Map();
    for (const raw of fleet[e.path] ?? []) {
      const o = JSON.parse(raw);
      const look = (obj, where) => { for (const n of NAMES) if (Object.prototype.hasOwnProperty.call(obj, n) && Number.isInteger(obj[n])) { if (!hits.has(where + n)) hits.set(where + n, []); hits.get(where + n).push(obj[n]); } };
      look(o, '');
      for (const [k, v] of Object.entries(o)) if (v && typeof v === 'object' && !Array.isArray(v)) look(v, `${k}.`);
    }
    const named = new Set(here.map(part => part.at.join('.')));
    if (version) named.add(version.at.join('.'));
    const unknown = [...hits.entries()].filter(([where]) => !named.has(where));
    if (unknown.length) { fail(`${e.path}: its real save holds a version number (${unknown.map(([where, ns]) => `${where}=${[...new Set(ns)].join('/')}`).join(', ')}) and neither SAVE_VERSIONS nor PART_VERSIONS has a row for it`); continue; }
    if (!here.length) {
      if (!version) clean.push(e.path);
      covered += 1;
      continue;
    }
    let heldHere = 0;
    for (const part of here) {
      const known = part.at.join('.');
      const found = hits.get(known) ?? [];
      if (found.length === 0 || found.some(n => n !== part.current)) {
        fail(`${e.path}: PART_VERSIONS says its real saves hold ${part.current} at ${known}, and ${found.length ? `they hold ${[...new Set(found)].join(', ')}` : 'no fixture holds a number there, so nothing here has read that row'}`);
        continue;
      }
      /* What the game does with another number there, asked of the game's own reader of that part. */
      const read = real.partReads?.[e.path]?.[known];
      const holder = (fleet[e.path] ?? []).find(raw => K.versionIn(raw, part.at) === part.current);
      if (!read || !holder) { fail(`${e.path}: PART_VERSIONS names ${known} and scripts/lib/realSaves.mjs has no reader for that part (partReads)`); continue; }
      const same = noWindow(() => read(withVersion(holder, part.at, part.current)));
      const down = noWindow(() => read(withVersion(holder, part.at, part.current - 1)));
      const up = noWindow(() => read(withVersion(holder, part.at, part.current + 1)));
      const want = part.other === 'ignores';
      if (!(same === true && down === want && up === want)) {
        fail(`${e.path}: PART_VERSIONS says ${part.reader} ${part.other === 'absent' ? 'does not read' : part.other} another number at ${known}, but the reader answered: written again at current ${same}, one down ${down}, one up ${up}`);
        continue;
      }
      /* Release AW closing pass: "absent" is more than a refusal. The game is asked, with one number down and
         one up, whether it then behaves as if the part were not there and lets an honest write overwrite it. */
      if (part.other === 'absent') {
        const judge = real.partAbsent?.[e.path]?.[known];
        if (!judge) { fail(`${e.path}: PART_VERSIONS says ${known} is read as absent with another number and scripts/lib/realSaves.mjs has no check of that (partAbsent)`); continue; }
        const why = [part.current - 1, part.current + 1].map(n => noWindow(() => judge(withVersion(holder, part.at, n)))).find(answer => answer !== null);
        if (why !== undefined) { fail(`${e.path}: PART_VERSIONS says ${part.reader} reads ${known} as absent with another number, but ${why}`); continue; }
      }
      if (part.other === 'preserves') {
        const judge = real.partPreserved?.[e.path]?.[known];
        if (!judge) { fail(`${e.path}: PRESERVED_PART_WRITE: PART_VERSIONS names ${known} as preserved but scripts/lib/realSaves.mjs has no action check (partPreserved)`); continue; }
        const answers = [part.current - 1, part.current + 1].map(n => noWindow(() => judge(withVersion(holder, part.at, n))));
        if (answers.some(answer => answer !== null)) { fail(`${e.path}: PRESERVED_PART_WRITE: ${known} with another version must be kept without an action or draw, but ${answers.map(String).join('; ')}`); continue; }
      }
      ok(`${e.path}: ${found.length} of ${fleet[e.path].length} real saves hold ${part.current} at ${known}, a PART of the save; ${part.reader} ${part.other === 'absent' ? 'reads the part as absent with' : part.other === 'preserves' ? 'refuses and preserves the part with' : part.other} another number there (asked: one down ${down ? 'read' : 'refused'}, one up ${up ? 'read' : 'refused'}${part.other === 'absent' ? '; then the game behaves as with no part and a new write overwrites it' : part.other === 'preserves' ? '; then edit, clear and request keep the whole source state and serialized bytes with zero draws' : ''}), and the keeper makes no copy before a step of it`);
      heldHere += 1;
    }
    heldRows += heldHere;
    if (heldHere === here.length) { parts.push(e.path); covered += 1; }
  }
  check(covered === ENTRIES.length && parts.length === Object.keys(PART_VERSIONS).length && heldRows === partRows,
    `all ${covered} games hold only known versions: ${clean.length} hold no whole or part number, and ${parts.length} hold one on a part named in PART_VERSIONS (${heldRows} of ${partRows} rows held)`,
    `${covered} of ${ENTRIES.length} games hold only known versions; ${parts.length} of the ${Object.keys(PART_VERSIONS).length} games of PART_VERSIONS held (${heldRows} of ${partRows} rows)`);
  for (const r of rows) {
    const row = V[r];
    const load = accepts[r];
    if (!load) { console.log(`         ${r}: no pure loader is exported, so "${row.other}" is held by reading its engine only`); continue; }
    const same = load(withVersion(fleet[r][0], row.at, row.current));
    const legacy = r === '/soccer-career' ? real.soccerLegacySave(fleet[r][0])
      : r === '/nrl-team-manager' ? real.nrlLegacySave() : withVersion(fleet[r][0], row.at, row.current - 1);
    const down = load(legacy);
    const up = load(withVersion(fleet[r][0], row.at, row.current + 1));
    const wantDown = row.other === 'ignores' || (row.other === 'migrates' && row.current - 1 >= row.oldest);
    const wantUp = row.other === 'ignores';
    check(same === true && down === wantDown && up === wantUp,
      `${r}: its own loader ${down ? 'opens' : 'refuses'} a real save one version down and ${up ? 'opens' : 'refuses'} one up, as the row says (${row.other}, oldest ${row.oldest})`,
      `${r}: the row says ${row.other} with oldest ${row.oldest}, but its loader answered: written again at current ${same}, one down ${down}, one up ${up}`);
  }
}

/* ------------------------------------------------------------------ */
section = '2';
console.log('\n2. an ordinary boot writes nothing');
const PENDING = K.PENDING_RESTORE_KEY;
const acting = ENTRIES.filter(e => V[e.path] && V[e.path].other !== 'ignores' && !V[e.path].backupAtWrite);
{
  const trouble = K.getStorageTrouble();
  check(trouble === null, 'the seam reads the page storage as ok, so the keeper really runs', `the seam answers "${trouble}": the keeper returns at once and every check below would pass by doing nothing`);
  page.m = new Map(ENTRIES.map(e => [e.saveKey, fleet[e.path][0]]));
  page.m.set('cookie-consent', 'accepted');
  const before = new Map(page.m);
  page.reset();
  K.runSaveKeeper();
  if (CONTROL === 'onebyte') {
    const k = ENTRIES[0].saveKey;
    const v = page.m.get(k);
    page.m.set(k, `${v.slice(0, 40)}${v[40] === 'x' ? 'y' : 'x'}${v.slice(41)}`);
  }
  const changed = [...before].filter(([k, v]) => page.m.get(k) !== v).map(([k]) => k);
  const extra = [...page.m.keys()].filter(k => !before.has(k));
  check(page.sets === 0 && page.removes === 0, `zero writes and zero removes in ${page.calls} storage calls`, `the boot wrote or removed: ${page.wrote.join(', ')}`);
  check(changed.length === 0 && extra.length === 0, `all ${before.size} stored values are byte equal before and after (one fixture of every game; sha256 of the whole store ${sha([...page.m].sort().join('\u0000'))})`,
    `not byte equal after a boot. Changed: ${changed.join(', ') || 'none'}. New keys: ${extra.join(', ') || 'none'}`);
  const want = [PENDING, ...acting.flatMap(e => [e.saveKey, ...(e.alternateSaveKeys ?? [])])].sort();
  const got = [...page.read].sort();
  check(JSON.stringify(got) === JSON.stringify(want), `the keys read are exactly the journal and the ${acting.length} games that act on a version (${got.length} keys)`, `read ${got.join(', ')}; expected exactly ${want.join(', ')}`);
}

/* ------------------------------------------------------------------ */
section = '3';
console.log('\n3. the put back on real saves, and every crash point');
const T0 = new Date('2026-10-10T08:00:00Z');
const at = ms => new Date(T0.getTime() + ms);
{
  let whole = 0; let points = 0; let applied = 0; let untouched = 0; let refusedFull = 0;
  let swapped = 0; let refusedCopy = 0; let conserved = 0;
  const broken = [];
  for (const e of ENTRIES) {
    const [A, B] = fleet[e.path];
    const src = `${e.saveKey}${MARK}2026-01-02T03-04-05`;
    const other = ENTRIES.find(x => x.path !== e.path);
    const bystander = fleet[other.path][2];
    const seed = () => new Map([[e.saveKey, B], [src, A], [other.saveKey, bystander]]);

    /* The whole thing through the real seam: restoreNow stages, the boot applies. */
    page.m = seed();
    page.reset();
    const staged = K.restoreNow(e, src);
    const untouchedByStage = page.m.get(e.saveKey) === B && page.m.has(PENDING);
    await K.runSaveKeeper();
    const out = K.takeOutcome(e.path);
    const copies = backupsIn(page.m, e).filter(k => page.m.get(k) === B);
    const good = staged.ok === true && untouchedByStage && page.m.get(e.saveKey) === A && page.m.get(src) === A && copies.length === 1
      && backupsIn(page.m, e).length === 2 && !page.m.has(PENDING) && !!out && out.ok === true && out.kept === true && page.m.get(other.saveKey) === bystander;
    if (good) whole += 1;
    else broken.push(`${e.path}: staged ${JSON.stringify(staged)}, key is ${page.m.get(e.saveKey) === A ? 'A' : page.m.get(e.saveKey) === B ? 'B' : 'neither'}, copies of B ${copies.length}, backups ${backupsIn(page.m, e).length}, journal left ${page.m.has(PENDING)}, outcome ${JSON.stringify(out)}`);

    /* Round 1219 review, THE UNDO: he puts the other save back, and again, and again. After every press the card
       must offer the OTHER save. It used to offer nothing after the second press, with the first career kept in
       storage and no screen that reached it. What the card would offer is asked of offeredBackup, as the card does. */
    if (good) {
      let turns = 0;
      let holds = A;
      for (let press = 2; press <= 5; press += 1) {
        const offered = K.offeredBackup(e, page.api);
        const asked = offered ? page.m.get(offered) : null;
        if (asked !== (holds === A ? B : A)) break;
        const st = K.restoreNow(e, offered);
        await K.runSaveKeeper();
        const o = K.takeOutcome(e.path);
        const texts = backupsIn(page.m, e).map(k => page.m.get(k)).sort();
        if (!(st.ok === true && o && o.ok === true && page.m.get(e.saveKey) === asked && JSON.stringify(texts) === JSON.stringify([A, B].sort()))) break;
        holds = asked;
        turns += 1;
      }
      const still = K.offeredBackup(e, page.api);
      if (turns === 4 && still && page.m.get(still) === (holds === A ? B : A) && !page.m.has(K.SET_ASIDE_SEEN_KEY)) swapped += 1;
      else broken.push(`${e.path}: the undo stopped after ${turns} of 4 more presses. The key holds ${page.m.get(e.saveKey) === A ? 'A' : page.m.get(e.saveKey) === B ? 'B' : 'neither'}, the card offers ${still ? (page.m.get(still) === A ? 'A' : page.m.get(still) === B ? 'B' : 'another save') : 'NOTHING'}, backups ${backupsIn(page.m, e).length}, something marked answered ${page.m.has(K.SET_ASIDE_SEEN_KEY)}`);
    }

    /* Round 1219 review, PUT BACK, BROKEN AGAIN, FRESH START, three times over (the save still breaks its page, so
       he presses Start a fresh game each time). The backup a put back came from stays, so the fresh start used to
       set the same bytes aside a second and a third time and the cap then dropped the career he had been playing. */
    {
      const again = makeStore(new Map([[e.saveKey, B], [src, A]]));
      let tries = 0;
      for (let n = 1; n <= 3; n += 1) {
        const from = backupsIn(again.m, e).find(k => again.m.get(k) === A);
        if (!from || !K.stageRestore(e, from, again.api, at(n * 60000)).ok) break;
        const o = K.applyPending(again.api, at(n * 60000 + 1000));
        if (!o || o.ok !== true || again.m.get(e.saveKey) !== A) break;
        const moved = K.setAsideSave(e, again.api, at(n * 60000 + 30000));
        const texts = backupsIn(again.m, e).map(k => again.m.get(k)).sort();
        if (!(moved.ok === true && !again.m.has(e.saveKey) && JSON.stringify(texts) === JSON.stringify([A, B].sort()))) break;
        tries += 1;
      }
      if (tries === 3) conserved += 1;
      else broken.push(`${e.path}: put back, broken again, fresh start: stopped at try ${tries + 1} of 3 with ${backupsIn(again.m, e).length} backups (${backupsIn(again.m, e).filter(k => again.m.get(k) === A).length} of the save put back, ${backupsIn(again.m, e).filter(k => again.m.get(k) === B).length} of the career he had)`);
    }

    /* Round 1219 review, ROOM FOR THE SAVE AND NONE FOR THE COPY: the store takes every write but a new backup.
       The full store below cannot tell "the copy failed, so the key was left alone" from "the key's own write
       failed too". This one can: a copy that cannot be written must leave the key exactly as it was. */
    {
      const tight = makeStore(seed());
      K.stageRestore(e, src, tight.api, T0);
      tight.refuse = k => k.startsWith(`${e.saveKey}${MARK}`);
      const tightOut = K.applyPending(tight.api, at(1000));
      if (tightOut && tightOut.ok === false && tightOut.why === 'no-room' && JSON.stringify([...tight.m].sort()) === JSON.stringify([...seed()].sort())) refusedCopy += 1;
      else broken.push(`${e.path}: with room for the save and none for its copy the put back answered ${JSON.stringify(tightOut)} and the key holds ${tight.m.get(e.saveKey) === B ? 'B' : tight.m.get(e.saveKey) === A ? 'A: the save he had was written over with no copy kept' : 'neither'}`);
    }

    /* A full store (writes throw, removes work): refused, and nothing but the journal's own absence differs. */
    const full = makeStore(seed());
    K.stageRestore(e, src, full.api, T0);
    full.full = true;
    const fullOut = K.applyPending(full.api, at(1000));
    if (fullOut && fullOut.ok === false && fullOut.why === 'no-room' && JSON.stringify([...full.m].sort()) === JSON.stringify([...seed()].sort())) refusedFull += 1;
    else broken.push(`${e.path}: a full store answered ${JSON.stringify(fullOut)} and left ${[...full.m.keys()].sort().join(', ')}`);

    /* THE LOOP: the store dies at call N (that call and every later one throw), then a healthy store boots over the same map. */
    const count = makeStore(seed());
    K.stageRestore(e, src, count.api, T0);
    K.applyPending(count.api, at(1000));
    const total = count.calls;
    for (let n = 1; n <= total + 1; n += 1) {
      const dying = makeStore(seed());
      dying.dieAt = n;
      const answered = K.stageRestore(e, src, dying.api, T0).ok;
      const landed = dying.m.has(PENDING);
      if (answered) K.applyPending(dying.api, at(1000));
      const outcome = K.applyPending(makeStore(dying.m).api, at(3000));
      const m = dying.m;
      const held = m.get(e.saveKey);
      const texts = backupsIn(m, e).map(k => m.get(k));
      const wrong = [];
      if (m.has(PENDING)) wrong.push('a journal is left');
      if (held !== A && held !== B) wrong.push('the key holds neither save');
      if (![...m.values()].includes(B)) wrong.push('the save he had is in no key');
      if (![...m.values()].includes(A)) wrong.push('the save asked for is in no key');
      if (new Set(texts).size !== texts.length) wrong.push('two backups hold the same bytes');
      if (m.get(other.saveKey) !== bystander) wrong.push('another game\'s save moved');
      if (outcome && outcome.ok !== (held === A)) wrong.push('the outcome does not say what the key holds');
      if (landed && held !== A) wrong.push('LIVENESS: the journal landed and the put back never happened');
      if (!landed && JSON.stringify([...m].sort()) !== JSON.stringify([...seed()].sort())) wrong.push('nothing was staged, yet the store changed');
      points += 1;
      if (landed) applied += 1; else untouched += 1;
      if (wrong.length) { broken.push(`${e.path}, the store dies at call ${n} of ${total}: ${wrong.join('; ')}`); break; }
    }
  }
  for (const b of broken.slice(0, 8)) fail(b);
  if (broken.length > 8) fail(`and ${broken.length - 8} more`);
  check(whole === ENTRIES.length, `${whole} of ${ENTRIES.length} games: staged by restoreNow (key untouched), applied by the boot, the save he had kept aside once, the source backup still there, no journal left`);
  check(refusedFull === ENTRIES.length, `${refusedFull} of ${ENTRIES.length} games: a full store refuses the put back and the whole store is as it was`);
  check(refusedCopy === ENTRIES.length, `${refusedCopy} of ${ENTRIES.length} games: with room for the save and none for its copy the put back is refused and the key is left exactly as it was`);
  check(swapped === ENTRIES.length, `${swapped} of ${ENTRIES.length} games: the put back undone, and three more presses: after every one the card offers the other save, each save is kept once, nothing is marked answered`);
  check(conserved === ENTRIES.length, `${conserved} of ${ENTRIES.length} games: put back, broken again, fresh start, three times over: one copy of each save every time, and the career he had is still kept`);
  check(broken.length === 0 && points > ENTRIES.length * 8 && untouched > 0 && applied > untouched,
    `${points} crash points over ${ENTRIES.length} games: ${applied} ended applied (the journal had landed), ${untouched} untouched (it had not), and at none of them was a save lost, a key emptied or a copy stacked twice`);
}

/* ------------------------------------------------------------------ */
section = '4';
console.log('\n4. the copy before a version step, on real saves one version down (declared as altered)');
{
  let held = 0;
  for (const e of acting) {
    const row = V[e.path];
    const lowered = e.path === '/nrl-team-manager' ? real.nrlLegacySave() : withVersion(fleet[e.path][0], row.at, row.current - 1);
    const three = [['2025-09-01T09-00-00', fleet[e.path][1]], ['2025-09-02T09-00-00', fleet[e.path][2]], ['2025-09-03T09-00-00', fleet[e.path][3]]].map(([s, v]) => [`${e.saveKey}${MARK}${s}`, v]);
    page.m = new Map([[e.saveKey, lowered], ...three]);
    page.reset();
    K.runSaveKeeper();
    const all = backupsIn(page.m, e);
    const copies = all.filter(k => page.m.get(k) === lowered);
    const olderKept = three.every(([k, v]) => page.m.get(k) === v);
    const removes = page.removes;
    const offered = K.offeredBackup(e, page.api);
    page.reset();
    K.runSaveKeeper();
    const secondQuiet = page.sets === 0 && page.removes === 0;
    /* Round 1219 review: the quiet copy is marked answered and is the save at
       the key, so the card passes over it and still offers the newest of the
       three older ones the player never answered. It used to offer nothing. */
    const newestOlder = three[2][0];
    const good = copies.length === 1 && all.length === 4 && olderKept && removes === 0 && page.m.get(e.saveKey) === lowered && secondQuiet && offered === newestOlder;
    if (good) held += 1;
    else fail(`${e.path}: copies of the old save ${copies.length} (want 1), backups ${all.length} (want 4), the three older ones kept ${olderKept}, removes ${removes}, a second boot quiet ${secondQuiet}, the card offers ${offered ?? 'nothing'} (want ${newestOlder})`);
  }
  check(held === acting.length, `${held} of ${acting.length} games that act on a version: one byte equal copy, the three older backups untouched (nothing is pruned without a press), a second boot writes nothing, and the card still offers the newest older backup the player never answered`);
  /* Round 1219 review: a real save with NO whole number where its version should be (the field removed, or the
     number written as text; both declared as altered). The copy used to be skipped for these, yet every one of
     these games refuses such a save exactly as it refuses another number. Where the game exports its loader the
     refusal is asked of the loader, so "it gets a copy because the game will not open it" is held to an outcome. */
  {
    let cases = 0; let kept = 0; let asked = 0;
    for (const e of acting) {
      const row = V[e.path];
      for (const [what, value] of [['removed', undefined], ['written as text', String(row.current)]]) {
        cases += 1;
        const odd = withVersion(fleet[e.path][0], row.at, value);
        const opens = accepts[e.path] ? accepts[e.path](odd) : null;
        if (opens !== null) asked += 1;
        page.m = new Map([[e.saveKey, odd]]);
        page.reset();
        K.runSaveKeeper();
        const all = backupsIn(page.m, e);
        const copies = all.filter(k => page.m.get(k) === odd);
        const offered = K.offeredBackup(e, page.api);
        page.reset();
        K.runSaveKeeper();
        const secondQuiet = page.sets === 0 && page.removes === 0;
        if (opens !== true && K.versionIn(odd, row.at) === null && copies.length === 1 && all.length === 1 && page.m.get(e.saveKey) === odd && secondQuiet && offered === null) kept += 1;
        else fail(`${e.path}, its version number ${what}: its own loader ${opens === null ? 'is not exported' : opens ? 'OPENS it, so the keeper\'s claim that the game refuses it is wrong' : 'refuses it'}, copies kept ${copies.length} (want 1), backups ${all.length} (want 1), a second boot quiet ${secondQuiet}, the card offers ${offered ?? 'nothing'}`);
      }
    }
    check(kept === cases && cases === acting.length * 2, `${kept} of ${cases} cases (${acting.length} games, the version number removed and written as text): one byte equal copy, quiet, and a second boot writes nothing; ${asked} of them were handed to the game's own loader, which refused every one`,
      `a save with no whole number where its version should be: ${kept} of ${cases} cases held (want ${acting.length * 2}), see the lines above`);
  }
  const ignoring = ENTRIES.filter(e => V[e.path] && V[e.path].other === 'ignores');
  page.m = new Map(ignoring.map(e => [e.saveKey, withVersion(fleet[e.path][0], V[e.path].at, V[e.path].current - 1)]));
  page.reset();
  K.runSaveKeeper();
  check(ignoring.length === 4 && page.sets === 0 && page.removes === 0 && ignoring.every(e => !page.read.has(e.saveKey)),
    `the ${ignoring.length} games that ignore their version (${ignoring.map(e => e.path).join(', ')}) get no copy and are not even read`);
}

/* ------------------------------------------------------------------ */
section = '5';
console.log('\n5. what the boot pass costs (printed, not asserted)');
{
  const time = runs => { const ts = []; for (let i = 0; i < runs; i += 1) { const t = performance.now(); K.runSaveKeeper(); ts.push(performance.now() - t); } ts.sort((a, b) => a - b); return ts; };
  const biggest = r => [...fleet[r]].sort((a, b) => b.length - a.length)[0];
  page.m = new Map(ENTRIES.map(e => [e.saveKey, biggest(e.path)]));
  page.reset();
  time(50);
  const heldAll = time(300);
  const chars = acting.reduce((n, e) => n + page.m.get(e.saveKey).length, 0);
  const writes = page.sets + page.removes;
  page.m = new Map();
  time(50);
  const empty = time(300);
  const ms = x => x.toFixed(3);
  console.log(`         all ${ENTRIES.length} saves held (the ${acting.length} that are parsed total ${chars} chars): median ${ms(heldAll[150])} ms, 95th ${ms(heldAll[285])} ms a pass`);
  console.log(`         an empty store:                                                   median ${ms(empty[150])} ms, 95th ${ms(empty[285])} ms a pass`);
  if (writes !== 0) fail(`the timed passes wrote ${writes} time(s); an ordinary boot must write nothing`);
}

/* ------------------------------------------------------------------ */
section = '6';
console.log('\n6. the wiring: the boot call, and the load that leaves no way back');
{
  /* Read on the TypeScript tree of each file as the control left it, so a
     comment or a string that mentions the call counts for nothing. */
  const calledIn = node => { const out = []; walkTree(node, n => { if (ts.isCallExpression(n)) out.push(n.expression.getText().replace(/\s+/g, '')); }); return out; };
  const mainSf = ts.createSourceFile(MAIN, sources[MAIN], ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const top = [...mainSf.statements];
  const isBootCall = node => !!node && ts.isCallExpression(node)
    && ts.isIdentifier(node.expression) && node.expression.text === 'runSaveKeeper';
  const declarations = st => ts.isVariableStatement(st) ? [...st.declarationList.declarations] : [];
  const bootDeclaration = st => declarations(st).find(decl => ts.isIdentifier(decl.name) && isBootCall(decl.initializer));
  const bootAt = top.findIndex(st => !!bootDeclaration(st));
  const bootName = bootAt < 0 ? undefined : bootDeclaration(top[bootAt]).name.text;
  const bootCalls = top.flatMap(st => calledIn(st)).filter(call => call === 'runSaveKeeper').length;
  const mountAt = top.findIndex(st => calledIn(st).includes('createRoot'));
  const imported = top.some(st => ts.isImportDeclaration(st) && /(^|\/)lib\/saveKeeper$/.test(st.moduleSpecifier.text)
    && !!st.importClause?.namedBindings && ts.isNamedImports(st.importClause.namedBindings)
    && st.importClause.namedBindings.elements.some(el => el.name.text === 'runSaveKeeper'));
  check(imported && bootCalls === 1 && mountAt > -1 && bootAt > -1 && bootAt < mountAt,
    `${MAIN} imports runSaveKeeper from the keeper and calls it once, as statement ${bootAt + 1}, before the app is mounted (createRoot, statement ${mountAt + 1})`,
    `${MAIN}: runSaveKeeper imported from the keeper ${imported}, called ${bootCalls} time(s) at the top level (want 1), ${bootAt < 0 ? 'no call' : `call at statement ${bootAt + 1}`}, createRoot ${mountAt < 0 ? 'not found' : `at statement ${mountAt + 1}`}. Without that call before the mount, Put that save back stages, reloads and does nothing, with no word on screen`);
  const render = mountAt < 0 ? undefined : declarations(top[mountAt]).find(decl =>
    ts.isIdentifier(decl.name) && decl.initializer && calledIn(decl.initializer).includes('createRoot'));
  let gated = false;
  walkTree(mainSf, node => {
    if (!bootName || !render || !ts.isIfStatement(node) || !ts.isIdentifier(node.expression)
      || node.expression.text !== bootName || !ts.isExpressionStatement(node.thenStatement) || !node.elseStatement) return;
    const body = node.thenStatement.expression;
    const wait = ts.isVoidExpression(body) ? body.expression : body;
    if (!ts.isCallExpression(wait) || !ts.isPropertyAccessExpression(wait.expression)
      || !ts.isIdentifier(wait.expression.expression)) return;
    gated ||= wait.expression.expression.text === bootName && wait.expression.name.text === 'then'
      && wait.arguments.length === 1 && ts.isIdentifier(wait.arguments[0]) && wait.arguments[0].text === render.name.text
      && calledIn(node.elseStatement).includes(render.name.text);
  });
  check(gated, 'the pending restore settles before the render callback, with immediate rendering on an ordinary boot',
    `${MAIN}: the career restore promise does not guard the render callback`);

  const keeperSf = ts.createSourceFile(KEEPER, sources[KEEPER], ts.ScriptTarget.Latest, true, ts.ScriptKind.TS);
  let reopen = null;
  walkTree(keeperSf, n => { if (ts.isFunctionDeclaration(n) && n.name?.text === 'reopenGame') reopen = n; });
  const reopenCalls = reopen ? calledIn(reopen) : [];
  check(reopenCalls.length === 1 && reopenCalls[0] === 'window.location.replace',
    'reopenGame loads the game with window.location.replace and nothing else, so no way back into the page that held the old game is left',
    `reopenGame ${reopen ? `calls ${reopenCalls.join(', ') || 'nothing'}` : 'is not in the keeper'}; it must call window.location.replace and only that (with assign the old page is one Back press away, its save timer still running)`);
}

/* ------------------------------------------------------------------ */
const red = [...failed].sort();
console.log('');
const OWN = { dropkey: '0', versiontable: '1', norow: '1', onebyte: '2', bootwrite: '2', noaside: '3', journalfirst: '3', pileup: '4',
  nocopycheck: '3', hidebehind: '3', twins: '3', numberonly: '4', nomaincall: '6', unwaited: '6', assign: '6', partrow: '1', partrowus: '1', partbrief: '1', partagent: '1', partreturn: '1', partfarewell: '1', partpress: '1', partgamelog: '1', partballon: '1', partplayoffs: '1',
  soccerslot: '0', soccerversion: '0', fightwriter: '0', sharedwriter: '0', partshield: '1', partgerman: '1' };
/* A lie in the table or a write on every boot is also seen by the sections that boot the keeper. A card that hides
   behind the save being played is also seen where the quiet copy sits in front of older backups. */
const ALSO = { versiontable: ['2', '3', '4', '5'], bootwrite: ['3', '4', '5'], norow: ['4'], hidebehind: ['4'] };
if (CONTROL) {
  const stray = red.filter(s => s !== OWN[CONTROL] && !(ALSO[CONTROL] ?? []).includes(s));
  /* Release AW closing pass: a part control must fire on its OWN sentence, the one that names the part it left
     out, and on no other part. A red section alone would also be what a broken fixture gives. */
  const ownPart = PART_CONTROLS[CONTROL]?.[1];
  const ownLine = ownPart ? failLines.find(line => line.includes(`(${ownPart}=`) && line.includes('has a row for it')) : null;
  if (CONTROL === 'fightwriter' && !failLines.some(line => line.startsWith('/fight-career: a fixture\'s top level keys'))) {
    console.error('simSaveKeeper control fightwriter: DID NOT FIRE on the Fight Career save shape.');
    process.exit(2);
  }
  if (CONTROL === 'sharedwriter' && !failLines.some(line => line.includes('the shared local writer does not write'))) {
    console.error('simSaveKeeper control sharedwriter: DID NOT FIRE on the local save key.');
    process.exit(2);
  }
  if (ownPart && !ownLine) {
    console.log(`simSaveKeeper control ${CONTROL}: DID NOT FIRE on its own sentence. No failure names ${ownPart} as a version number without a row. Failures: ${failLines.join(' | ') || 'none'}`);
    process.exit(2);
  }
  if (ownLine) console.log(`simSaveKeeper control ${CONTROL}: its own sentence: ${ownLine}`);
  if (failed.has(OWN[CONTROL]) && stray.length === 0) {
    console.log(`simSaveKeeper control ${CONTROL}: FIRED. Section ${OWN[CONTROL]} is red${red.length > 1 ? ` (and ${red.filter(s => s !== OWN[CONTROL]).join(', ')}, which the same change reaches)` : ''}.`);
    process.exit(1);
  }
  console.log(`simSaveKeeper control ${CONTROL}: DID NOT FIRE. Red sections: ${red.join(', ') || 'none'}; section ${OWN[CONTROL]} had to be red${stray.length ? ` and ${stray.join(', ')} had to stay green` : ''}.`);
  process.exit(2);
}
if (red.length) { console.log(`simSaveKeeper: RED in section(s) ${red.join(', ')}.`); process.exit(1); }
console.log(`simSaveKeeper: all green. The keeper holds on real saves of all ${ENTRIES.length} long games.`);

