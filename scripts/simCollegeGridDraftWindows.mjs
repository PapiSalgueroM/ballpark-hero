/* Verify the frozen Draft Windows deck against the browser judge and the two-source College key. */
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { canFillAll } from './genCollegeGridBoards.mjs';
import { readKeyFile } from './genCollegeGridData.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = async file => JSON.parse(await readFile(path.join(root, file), 'utf8'));
const [deck, full, search, judge] = await Promise.all([
  read('src/data/collegeGrid/draftWindowsV1.json'), read('scripts/data/collegeGridPlayers.json'),
  read('src/data/collegeGrid/collegeGridSearch.json'), read('src/data/collegeGrid/collegeGridJudge.json'),
]);
const digest = createHash('sha256').update(JSON.stringify(deck) + '\n').digest('hex');
assert.equal(digest, '0eb8b017936af9309d22109fa01201453606da1f10d1de9c2cbd498966f6d9b9', 'shuffling a v1 recipe changes saved daily boards');

const bundle = await build({
  absWorkingDir: root, tsconfig: path.join(root, 'tsconfig.app.json'), bundle: true, write: false, platform: 'node', format: 'esm',
  stdin: { resolveDir: root, contents: `export * from './src/lib/collegeGrid.ts'; export * from './src/lib/collegeGridDraftWindows.ts';
    export { normalizeGridName } from './src/lib/gridEngine.ts'; export { dayNumber, dateSeed } from './src/lib/dateUtils.ts';` },
  plugins: [{ name: 'offline-guard', setup(build) {
    build.onResolve({ filter: /^@\/integrations\/supabase\/client$/ }, () => ({ path: 'supabase', namespace: 'offline' }));
    build.onLoad({ filter: /.*/, namespace: 'offline' }, () => ({ contents: `export const supabase = new Proxy({}, {
      get() { throw new Error('The Draft Windows harness cannot access Supabase'); } });` }));
  } }],
});
const lib = await import(`data:text/javascript;base64,${Buffer.from(bundle.outputFiles[0].contents).toString('base64')}`);
assert.equal(lib.DRAFT_WINDOWS_GAME_SLUG, 'college-grid-draft-windows-v1');
assert.equal(lib.DRAFT_WINDOWS_GUESS_LIMIT, 9);

let fixtureReads = 0;
const fixtureUrls = { search: 'https://draft-windows.invalid/search', judge: 'https://draft-windows.invalid/judge' };
globalThis.fetch = async url => {
  assert(Object.values(fixtureUrls).includes(url), 'unexpected request');
  fixtureReads++;
  return Response.json(url === fixtureUrls.search ? search : judge);
};
assert(await lib.draftWindowsKeyMatches(fixtureUrls));
assert(await lib.draftWindowsKeyMatches(fixtureUrls));
assert.equal(fixtureReads, 2, 'each certified file must use the shared static cache');
assert.equal(lib.draftWindowsKeyPairMatches(search, { ...judge, stamp: 'mismatched-judge' }), false);
assert.equal(lib.draftWindowsKeyPairMatches({ ...search, count: 0 }, judge), false);
assert.equal(lib.draftWindowsKeyPairMatches(search, { ...judge, count: judge.count - 1 }), false);

const raw = readKeyFile(full);
const records = lib.indexCollegeEntries(raw);
const browserRows = lib.decodeCollegeKey([search, judge]);
assert(browserRows && browserRows.length === records.length && records.length === 35598);
const browser = browserRows.map(lib.toCollegeJudgeEntry);
const byName = new Map(browser.map(row => [row.name, row]));
assert.equal(byName.size, browser.length);
const proofs = new Map(raw.map(row => [row.id, row.proof]));
const nameCounts = new Map();
const bySchool = new Map();
for (const row of records) {
  const live = byName.get(row.name);
  assert(live && live.bestPick === row.bestPick && live.identityOpen === row.identityOpen && live.undrafted === row.undrafted);
  assert.deepEqual(live.groups, row.groups);
  assert.deepEqual(live.colleges, row.colleges);
  nameCounts.set(row.nameNorm, (nameCounts.get(row.nameNorm) ?? 0) + 1);
  for (const school of new Set(row.colleges)) {
    const list = bySchool.get(school) ?? [];
    list.push(row);
    bySchool.set(school, list);
  }
}
const evidence = new Map();
let verifiedBrowserAnswers = 0;
function cell(school, window) {
  const key = `${school.label}|${window.position.group}|${window.first}|${window.last}`;
  if (evidence.has(key)) return evidence.get(key);
  const answers = new Set();
  const people = new Set();
  for (const entry of bySchool.get(school.label) ?? []) {
    const runtime = byName.get(entry.name);
    const verdict = lib.judgeDraftWindow(runtime, school, window);
    assert.equal(verdict, lib.judgeDraftWindow(entry, school, window));
    if (verdict !== 'yes') continue;
    assert.equal(lib.judgeCollegeCell(runtime, school, window.position.label), 'yes');
    verifiedBrowserAnswers++;
    answers.add(lib.normalizeGridName(runtime.name));
    const proof = proofs.get(entry.id);
    if (nameCounts.get(entry.nameNorm) === 1 && entry.collegesAgreed.includes(school.label)
      && proof.draft_groups.includes(window.position.group) && proof.roster_groups.includes(window.position.group)
      && proof.roster_pick === entry.bestPick) people.add(entry.nameNorm);
  }
  const result = { answers, people };
  evidence.set(key, result);
  return result;
}
const slots = deck.recipes.length;
assert.equal(slots, 256);
const start = Math.floor(lib.dayNumber('2027-01-01') / slots) * slots;
const keyOf = board => board.rows.map(row => row.label).sort().join('|') + '/' + board.cols.map(col => col.label).sort().join('|');
const boards = Array.from({ length: slots }, (_, offset) => {
  const day = new Date((start + offset) * 86400000).toISOString().slice(0, 10);
  const board = lib.draftWindowsBoardFor(day);
  assert.equal(board.id, `cg-draft-windows-v1-${lib.dateSeed(day)}`);
  assert.deepEqual(lib.draftWindowsBoardFor(day), board);
  return board;
});
assert.equal(new Set(boards.map(keyOf)).size, slots);
const nextCycle = lib.draftWindowsBoardFor(new Date((start + slots) * 86400000).toISOString().slice(0, 10));
assert.notEqual(keyOf(boards.at(-1)), keyOf(nextCycle), 'last board repeated across daily-cycle boundary');

const browserData = { players: browser, byNormalizedName: new Map() };
const enough = entry => entry.people.size >= 3 && entry.answers.size <= 18;
const hasProof = board => board.every(enough) && canFillAll(board);
const allCells = [];
let floorBoard;
for (const board of boards) {
  assert(lib.draftWindowsBoardPlayable(board, browserData), board.id + ' must pass the runtime safety gate');
  const rows = board.rows.flatMap(row => board.windows.map(window => cell(row, window)));
  assert(hasProof(rows), board.id + ' lacks nine distinct supported answers');
  allCells.push(...rows);
  floorBoard ??= rows.some(entry => entry.people.size === 3) ? rows : undefined;
}
assert(floorBoard && hasProof(floorBoard));
const proofIndex = floorBoard.findIndex(entry => entry.people.size === 3);
const held = floorBoard[proofIndex];
const weakened = { ...held, people: new Set([...held.people].slice(1)) };
assert.equal(weakened.people.size, 2);
assert.equal(hasProof(floorBoard.map((entry, index) => index === proofIndex ? weakened : entry)), false);
const eight = new Set(Array.from({ length: 8 }, (_, i) => 'fixture-person-' + i));
const shared = Array.from({ length: 9 }, () => ({ people: eight, answers: eight }));
assert(shared.every(enough) && !hasProof(shared), 'count-only proof would accept a board with only eight identities');
assert.equal(lib.draftWindowsBoardPlayable(boards[0], { ...browserData, players: [] }), false);
assert.equal(lib.draftWindowsBoardPlayable({ ...boards[0], windows: [boards[0].windows[0], boards[0].windows[0], boards[0].windows[2]] }, browserData), false);

const row = boards[0].rows[0];
const pos = boards[0].windows[0].position;
for (const [first, last] of deck.bands) {
  const range = { position: pos, first, last };
  const valid = { colleges: [row.label], groups: new Set([pos.group]), identityOpen: false, bestPick: first, undrafted: false };
  assert.equal(lib.judgeDraftWindow(valid, row, range), 'yes');
  assert.equal(lib.judgeDraftWindow({ ...valid, bestPick: last }, row, range), 'yes');
  assert.equal(lib.judgeDraftWindow({ ...valid, bestPick: first - 1 }, row, range), first === 1 ? 'unknown' : 'no');
  assert.equal(lib.judgeDraftWindow({ ...valid, bestPick: last + 1 }, row, range), 'no');
  for (const change of [{ colleges: [] }, { groups: new Set() }, { bestPick: null }, { identityOpen: true }, { undrafted: true }]) {
    assert.equal(lib.judgeDraftWindow({ ...valid, ...change }, row, range), 'unknown');
  }
  assert.equal(lib.judgeDraftWindow({ ...valid, bestPick: null, undrafted: true }, row, range), 'no');
  assert.equal(lib.judgeDraftWindow(valid, row, { ...range, last: last + 1 }), 'unknown');
}

const span = values => `${Math.min(...values)}-${Math.max(...values)}`;
console.log(`simCollegeGridDraftWindows: green. ${slots} daily boards, ${allCells.length} cells, `
  + `${records.length} paired proof/browser records, ${verifiedBrowserAnswers} distinct cell-and-record approvals agree with Classic. `
  + `Two-source per cell ${span(allCells.map(entry => entry.people.size))}, browser answers ${span(allCells.map(entry => entry.answers.size))}. `
  + 'Proof-floor, shared-eight, empty key, repeated-window, mismatched-stamp and incomplete-record controls passed. No outbound requests.');
