/* Audit the versioned Deep Cuts schedule against the committed NFL answer key.
   Use --generate only when deliberately creating or replacing an unpublished recipe cycle. */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import Module from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildSync } from 'esbuild';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const manifest = path.join(root, 'src', 'lib', 'nflGridDeepCutsRecipes.json');
const bundle = path.join(root, 'nfl-deep-cuts-in-memory.cjs');
const mod = new Module(bundle);
mod.filename = bundle;
mod.paths = Module._nodeModulePaths(root);
globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
mod._compile(buildSync({
  stdin: { contents: "export * from '@/lib/nflGrid'; export { normalizeGridName, mulberry32 } from '@/lib/gridEngine'", resolveDir: root },
  alias: { '@': path.join(root, 'src') }, bundle: true, write: false, platform: 'node', format: 'cjs', logLevel: 'warning',
}).outputFiles[0].text, bundle);
const grid = mod.exports;
const source = JSON.parse(fs.readFileSync(path.join(root, 'scripts', 'data', 'nflGridPlayers.json'), 'utf8'));
assert.equal(source.players.length, 22_008);
assert.match(source.coverage.stats, /1999 to 2024 regular season/);
const players = source.players.map(p => ({
  name: p.display, franchises: new Set(p.teams), groups: new Set(p.pos.map(grid.positionGroup)),
  draftRound: p.draft?.round ?? null, draftPick: p.draft?.pick ?? null, undrafted: p.draft === 'undrafted',
  pass4k: p.pass4k, rush1k: p.rush1k, rec1k: p.rec1k, sbWins: p.sbWins,
}));
const rows = grid.FRANCHISE_POOL;
const cols = grid.NFL_DEEP_CUTS_CATEGORIES;
const recipeCount = 512;
const lowest = grid.NFL_DEEP_CUTS_MIN_ANSWERS;
const recipeCeiling = 10;
const names = players.map(p => grid.normalizeGridName(p.name));
assert.equal(new Set(names).size, players.length, 'the solution identity must match the search key');
const cell = cols.map(col => rows.map(row => players.flatMap((p, i) => grid.playerMatchesCell(p, { row, col }) ? [names[i]] : [])));

function inRange(pool) { return pool.length >= lowest && pool.length <= recipeCeiling; }
function supports(team, clue) { return inRange(cell[clue][team]); }
function recipePools(teams, clues) { return clues.flatMap(clue => teams.map(team => cell[clue][team])); }
function containsAllClues(clues) { return new Set(clues.map(i => cols[i]?.stat)).size === 3; }
function readRecipe(code) { return Array.from(code, char => parseInt(char, 36)); }

function checkCorrectedClassicStints() {
  const cases = [
    { id: '00-0036139', name: 'Rico Dowdle', seed: 20261201, rowId: 'PIT', colId: 'CAR', addedTeam: 'PIT' },
    { id: '00-0033546', name: 'Dalvin Tomlinson', seed: 20261123, rowId: 'pos:DL', colId: 'LAC', addedTeam: 'LAC' },
  ];
  for (const { id, name, seed, rowId, colId, addedTeam } of cases) {
    const index = source.players.findIndex(player => player.id === id);
    const player = players[index];
    assert.equal(player?.name, name);
    assert.equal(source.players[index].seasons[1], 2026);
    const puzzle = grid.buildGridPuzzle(seed);
    const row = puzzle.rows.find(category => category.id === rowId);
    const col = puzzle.cols.find(category => category.id === colId);
    assert(row && col, `the Classic board for ${seed} changed`);
    assert(grid.playerMatchesCell(player, { row, col }), `rejected verified ${name} stint`);
    const withoutStint = { ...player, franchises: new Set([...player.franchises].filter(team => team !== addedTeam)) };
    assert(!grid.playerMatchesCell(withoutStint, { row, col }), `missing ${addedTeam} stint should reject ${name}`);
    const support = players.filter(p => grid.playerMatchesCell(p, { row, col })).length;
    console.log(`Classic ${puzzle.id} ${row.id} × ${col.id}: ${support - 1} → ${support} answers with the verified ${addedTeam} stint.`);
  }
}

function generate() {
  const rng = grid.mulberry32(20261202);
  const teamUsage = rows.map(() => 0);
  const clueUsage = cols.map(() => 0);
  const groups = ['pass4k', 'rush1k', 'rec1k'].map(stat => cols.flatMap((clue, index) => clue.stat === stat ? [index] : []));
  const triples = [];
  for (let a = 0; a < rows.length - 2; a++) {
    for (let b = a + 1; b < rows.length - 1; b++) {
      for (let c = b + 1; c < rows.length; c++) {
        const teams = [a, b, c];
        const allowed = groups.map(stat => stat.filter(clue => teams.every(team => supports(team, clue))));
        if (allowed.every(axis => axis.length > 0)) triples.push({ teams, allowed });
      }
    }
  }
  const series = [];
  const used = new Set();
  let priorTeams = [];
  let priorClues = [];
  while (series.length < recipeCount) {
    let best;
    for (let trial = 0; trial < 120; trial++) {
      const index = Math.floor(rng() * triples.length);
      if (used.has(index)) continue;
      const { teams, allowed } = triples[index];
      const clues = allowed.map(axis => axis.map(clue => ({ clue, cost: clueUsage[clue] + 8 * Number(priorClues.includes(clue)) + 6 * rng() }))
        .sort((a, b) => a.cost - b.cost)[0].clue);
      const pools = recipePools(teams, clues);
      if (!grid.hasDistinctNflDeepCutsAnswers(pools)) continue;
      const cost = teams.reduce((sum, team) => sum + teamUsage[team] + 12 * Number(priorTeams.includes(team)), 0)
        + 0.4 * clues.reduce((sum, clue) => sum + clueUsage[clue] + 8 * Number(priorClues.includes(clue)), 0)
        + pools.reduce((sum, pool) => sum + pool.length, 0) / 5 + rng();
      if (!best || cost < best.cost) best = { index, teams, clues, cost };
    }
    assert(best, `no valid recipe at day ${series.length + 1}`);
    used.add(best.index);
    priorTeams = best.teams;
    priorClues = best.clues;
    for (const team of priorTeams) teamUsage[team]++;
    for (const clue of priorClues) clueUsage[clue]++;
    const rotate = list => { const n = Math.floor(rng() * list.length); return list.slice(n).concat(list.slice(0, n)); };
    series.push([...rotate(priorTeams), ...rotate(priorClues)].map(index => index.toString(36)).join(''));
  }
  const lines = [];
  for (let i = 0; i < series.length; i += 8) lines.push('  ' + series.slice(i, i + 8).map(x => JSON.stringify(x)).join(', '));
  fs.writeFileSync(manifest, `[\n${lines.join(',\n')}\n]\n`);
  console.log(`Generated ${series.length} checked daily recipes.`);
}

function validate() {
  checkCorrectedClassicStints();
  const recipes = JSON.parse(fs.readFileSync(manifest, 'utf8'));
  assert.equal(recipes.length, recipeCount);
  const canonical = new Set();
  const usedClues = new Set();
  const usedTeams = new Set();
  const sizes = [];
  for (const recipe of recipes) {
    assert.match(recipe, /^[0-9a-v]{6}$/);
    const indices = readRecipe(recipe);
    const teams = indices.slice(0, 3);
    const clues = indices.slice(3);
    assert(teams.every(i => rows[i]) && clues.every(i => cols[i]));
    assert.equal(new Set(teams).size, 3);
    assert(containsAllClues(clues));
    const tag = teams.slice().sort().join(',');
    assert(!canonical.has(tag), `repeated franchise triple ${tag}`);
    canonical.add(tag);
    for (const i of teams) usedTeams.add(i);
    for (const i of clues) usedClues.add(i);
    const pools = recipePools(teams, clues);
    assert(pools.every(inRange), `support outside ${lowest} to ${recipeCeiling} for ${recipe}`);
    assert(grid.hasDistinctNflDeepCutsAnswers(pools), `no globally distinct solution for ${recipe}`);
    sizes.push(...pools.map(pool => pool.length));
  }

  const continuous = new Set();
  for (let i = 0; i < recipeCount; i++) {
    const date = new Date(Date.UTC(2026, 11, 2 + i)).toISOString().slice(0, 10);
    const seed = Number(date.replaceAll('-', ''));
    const puzzle = grid.buildNflDeepCutsPuzzle(seed);
    const raw = readRecipe(recipes[((Date.parse(date) / 86_400_000) % recipeCount + recipeCount) % recipeCount]);
    assert.equal(puzzle.id, `grid-deep-v1-${seed}`);
    assert.deepEqual(puzzle.rows, raw.slice(0, 3).map(i => rows[i]));
    assert.deepEqual(puzzle.cols, raw.slice(3).map(i => cols[i]));
    assert(!continuous.has(puzzle.rows.map(row => row.id).sort().join(',')), `repeated during calendar cycle ${date}`);
    continuous.add(puzzle.rows.map(row => row.id).sort().join(','));
    assert(grid.canSolveNflDeepCutsPuzzle(puzzle, players), `live-row check would reject ${date}`);
  }
  assert.equal(usedTeams.size, rows.length);
  assert.equal(usedClues.size, cols.length);

  const targets = Array.from({ length: 9 }, (_, index) => [`preferred-${index}`, `other-${index}`]);
  assert(grid.hasDistinctNflDeepCutsAnswers(targets));
  const collision = targets.map((pool, index) => index < 3 ? ['one', 'two'] : pool);
  assert(collision.every(pool => pool.length >= lowest));
  assert(!grid.hasDistinctNflDeepCutsAnswers(collision), 'positive individual counts hid a shared-answer collision');
  const today = grid.buildNflDeepCutsPuzzle(20261202);
  assert(!grid.canSolveNflDeepCutsPuzzle(today, players.map(p => ({ ...p, rush1k: 0 }))), 'lost stat coverage must fail closed');

  sizes.sort((a, b) => a - b);
  const quantile = p => sizes[Math.floor((sizes.length - 1) * p)];
  console.log(`simNflDeepCuts green: ${players.length} identities, ${recipes.length} consecutive distinct days, ${sizes.length} cells, ${usedTeams.size} franchises, ${usedClues.size} compound clues.`);
  console.log(`Cell support min/p10/p50/p90/max ${[0, 0.1, 0.5, 0.9, 1].map(quantile).join('/')}. Shared-answer and missing-stat controls rejected.`);
}

if (process.argv.includes('--generate')) generate();
else validate();
