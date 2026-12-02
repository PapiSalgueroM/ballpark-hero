/* Offline certificate and replay for the Lineup Links daily deck.
   An exact-cover search over four-player sets independently checks the
   generator's player-by-player assignment. No generator code is imported. */
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { buildSync } from 'esbuild';

const root = new URL('../', import.meta.url);
const read = name => readFileSync(new URL(name, root));
const json = name => JSON.parse(read(name));
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const count = list => new Set(list).size;
const fullBoard = (1 << 16) - 1;
const control = process.env.SIM_LINEUP_LINKS_CONTROL ?? '';
assert(['', 'archive', 'source', 'ambiguous'].includes(control), 'unknown negative control');

const captureBytes = read('scripts/data/soccerGridStartingXisV1.json');
const shards = Array.from({ length: 6 }, (_, i) => read('scripts/data/missingXiVerified2026-10/shard-' + (i + 1) + '.json'));
const deck = json('src/data/soccerConnectionsLineupLinksV1.json');
const displayNames = new Map(json('src/data/soccerGridStartingXisV1.json').players.map(([id, name]) => [id, name]));

function openArchive(bytes, matchShards) {
  assert.equal(hash(bytes), '8768ef626000ed3da35f4f096558095ae88f6e12736a78055bc5360f79344796', 'identity capture changed');
  const capture = JSON.parse(bytes);
  assert.equal(hash(Buffer.concat(matchShards)), capture.inputHash, 'lineup archive bytes changed');
  const fixtures = new Map(capture.fixtures.map(side => [side.archiveId, side]));
  const sides = new Map(matchShards.flatMap(shard => JSON.parse(shard).lineups).map(side => [side.id, side]));
  return { fixtures, sides };
}

function certifyFixture(row, archive) {
  const [id, team, opponent, date, competition, href] = row;
  const side = archive.fixtures.get(id);
  const proof = archive.sides.get(id);
  assert(side && proof && proof.verdict !== 'held', 'fixture outside the verified archive');
  const { fields } = proof;
  assert.deepEqual([team, opponent, date, competition], [fields.team, fields.opponent, fields.matchDate, fields.competition]);
  assert.deepEqual([team, opponent, date, competition], [side.team, side.opponent, side.date, side.competition]);
  assert.match(date, /^\d{4}-\d{2}-\d{2}$/);
  assert.equal(new Date(date + 'T00:00:00Z').toISOString().slice(0, 10), date);
  const espn = proof.sources.find(source => source.xi && source.url === side.espn);
  assert(espn, 'missing exact ESPN starting side');
  assert.equal(espn.url.match(/(?:gameId\/|[?&](?:gameId|event)=)(\d+)/i)?.[1], side.event);
  const corroboration = proof.sources.filter(source => source.xi && side.corroboration.includes(source.url));
  assert(corroboration.some(source => !/(^|\.)espn\./i.test(new URL(source.url).hostname)), 'missing independent starting side');
  const link = new URL(href);
  assert.equal(link.protocol, 'https:');
  // Some proof rows append a human-readable research note after the link.
  assert([espn, ...corroboration].some(source => href === source.url.split(/\s/, 1)[0]), 'fixture source changed');
  assert(!/[\s]|%20/i.test(href), 'display link contains an encoded annotation');
  const starters = side.starters.map(([starterId]) => starterId);
  assert.equal(starters.length, 11);
  assert.equal(count(starters), 11);
  assert.deepEqual(side.starters.map(([, , printed]) => printed), proof.eleven);
  assert(starters.every(starterId => displayNames.has(starterId)), 'starter has no resolved identity');
  return { ...side, starters: new Set(starters) };
}

function fourPlayerMasks(pool) {
  const out = [];
  function choose(start, left, mask) {
    if (!left) {
      out.push(mask);
      return;
    }
    for (let j = start; j <= pool.length - left; j++) choose(j + 1, left - 1, mask | pool[j]);
  }
  choose(0, 4, 0);
  return out;
}

function certifyPartition(eligibleByGroup) {
  const [a, b, c, d] = eligibleByGroup.map(fourPlayerMasks);
  const end = new Set(d);
  let solution;
  for (const first of a) for (const second of b) {
    if (first & second) continue;
    for (const third of c) {
      if ((first | second) & third) continue;
      const fourth = fullBoard ^ (first | second | third);
      if (!end.has(fourth)) continue;
      assert.equal(solution, undefined, 'ambiguous full partition');
      solution = [first, second, third, fourth];
    }
  }
  assert(solution, 'no full partition');
  return solution;
}

async function readRuntime() {
  const built = buildSync({
    stdin: {
      contents: "export * from './src/lib/soccerConnectionsLineupLinks'; export * from './src/lib/soccerConnectionsLineupLinksState';",
      resolveDir: fileURLToPath(root),
    },
    alias: { '@': fileURLToPath(new URL('src/', root)) },
    bundle: true,
    write: false,
    format: 'esm',
    platform: 'node',
  });
  return import('data:text/javascript;base64,' + Buffer.from(built.outputFiles[0].text).toString('base64'));
}

const {
  getLineupLinksPuzzle, judgeLineupLinksGuess, lineupLinksStorageKey, emptyLineupLinksProgress,
  lineupLinksPhase, toggleLineupLinksPlayer, submitLineupLinksGuess,
  serializeLineupLinksProgress, restoreLineupLinksProgress,
} = await readRuntime();

function damagedArchive() {
  const wrong = Buffer.concat([shards[0], Buffer.from(' ')]);
  assert.notDeepEqual(wrong, shards[0], 'archive control changed nothing');
  return [wrong, ...shards.slice(1)];
}

const archive = openArchive(captureBytes, control === 'archive' ? damagedArchive() : shards);
assert.throws(() => openArchive(captureBytes, damagedArchive()), /lineup archive bytes changed/);
assert.equal(deck.version, 1);
assert.equal(deck.calendarStart, '2026-12-02');
assert.equal(deck.boards.length, 160);

function damagedSource() {
  const row = deck.fixtures[0].slice();
  const original = row.at(-1);
  const wrong = new URL(original);
  wrong.searchParams.set('wrong-match', 'true');
  row[row.length - 1] = wrong.href;
  assert.notEqual(row.at(-1), original, 'source control changed nothing');
  return row;
}

if (control === 'source') certifyFixture(damagedSource(), archive);
assert.throws(() => certifyFixture(damagedSource(), archive), /fixture source changed/);
const fixtures = deck.fixtures.map(row => certifyFixture(row, archive));
assert.equal(count(fixtures.map(fixture => fixture.archiveId)), fixtures.length);
assert.equal(count(fixtures.map(fixture => fixture.event + '|' + fixture.team)), fixtures.length);
for (const [id, name] of deck.players) assert.equal(name, displayNames.get(id));
assert.equal(count(deck.players.map(([id]) => id)), deck.players.length);
const groups = deck.groups.map(([a, b, eligible]) => {
  const first = fixtures[a];
  const second = fixtures[b];
  assert(first && second);
  assert.notEqual(first.event, second.event);
  assert.notEqual(first.date, second.date);
  const expected = [...first.starters].filter(id => second.starters.has(id)).sort();
  assert(expected.length >= 4);
  assert.deepEqual(eligible.map(i => deck.players[i][0]).sort(), expected, 'group uses players outside its exact two starting sides');
  return { eligible: expected, first, second };
});
assert.equal(count(groups.map(({ first, second }) => [first.archiveId, second.archiveId].sort().join('|'))), groups.length);

function addSecondPartition(pools) {
  const changed = pools.map(pool => [...pool]);
  const first = changed[0];
  const second = changed[1];
  if (!first.includes(1 << 4)) first.push(1 << 4);
  if (!second.includes(1)) second.push(1);
  assert.notDeepEqual(changed, pools, 'ambiguity control changed nothing');
  return changed;
}

const tileSets = new Set();
const pairSets = new Set();
const puzzleIds = new Set();
const detectedOverlaps = [];
const calendar = [];
let overlapCase;
const allSets = fourPlayerMasks(Array.from({ length: 16 }, (_, slot) => 1 << slot));
assert.equal(allSets.length, 1820);
let checkedSelections = 0, checkedOverlaps = 0;
for (const [i, recipe] of deck.boards.entries()) {
  assert.equal(recipe.length, 20);
  const groupIndices = recipe.slice(0, 4);
  const tiles = recipe.slice(4).map(index => deck.players[index][0]);
  assert.equal(count(groupIndices), 4);
  assert.equal(count(tiles), 16);
  const boardGroups = groupIndices.map(index => groups[index]);
  const scope = boardGroups.flatMap(({ first, second }) => [first, second]);
  assert(count(scope.map(side => side.team)) >= 3);
  assert(count(scope.map(side => side.competition)) >= 2);
  const pools = boardGroups.map(group => tiles.flatMap((id, slot) => group.eligible.includes(id) ? [1 << slot] : []));
  const solution = certifyPartition(pools);
  assert.deepEqual(solution, [0x000f, 0x00f0, 0x0f00, 0xf000]);
  if (i === 0) {
    if (control === 'ambiguous') certifyPartition(addSecondPartition(pools));
    assert.throws(() => certifyPartition(addSecondPartition(pools)), /ambiguous full partition/);
  }
  const crossover = tiles.filter((_, slot) => pools.filter(pool => pool.includes(1 << slot)).length > 1).length;
  assert(crossover >= 4, 'too few players fit more than one clue');
  detectedOverlaps.push(crossover);
  tileSets.add([...tiles].sort().join('|'));
  pairSets.add(groupIndices.sort((a, b) => a - b).join('|'));

  const day = new Date(Date.UTC(2026, 11, 2 + i)).toISOString().slice(0, 10);
  const puzzle = getLineupLinksPuzzle(day);
  assert.equal(puzzle.day, day);
  puzzleIds.add(puzzle.id);
  calendar.push(puzzle.groups.map(group => [group.id, group.fixtures.map(f => f.id), [...group.playerIds].sort()]));
  assert.deepEqual(puzzle.players.map(player => player.id).sort(), [...tiles].sort());
  assert(puzzle.players.every(({ id, name }) => displayNames.get(id) === name));
  const idsFrom = mask => tiles.filter((_, slot) => mask & (1 << slot));
  let progress = emptyLineupLinksProgress();
  for (const slot of [3, 0, 2, 1]) {
    const answer = idsFrom(solution[slot]);
    const group = puzzle.groups[slot];
    const { first, second, eligible } = boardGroups[slot];
    assert.deepEqual(group.playerIds, answer);
    assert.deepEqual([...group.eligiblePlayerIds].sort(), eligible);
    assert.deepEqual(group.fixtures.map(({ id, team, opponent, date, competition, href }) => [id, team, opponent, date, competition, href]),
      [first, second].map(fixture => deck.fixtures.find(([id]) => id === fixture.archiveId)));
    for (const id of answer) progress = toggleLineupLinksPlayer(puzzle, progress, id);
    const turn = submitLineupLinksGuess(puzzle, progress);
    assert.equal(turn.kind, 'correct');
    assert.equal(turn.groupId, group.id);
    assert.equal(turn.progress.selectedIds.length, 0);
    progress = turn.progress;
  }
  assert.equal(lineupLinksPhase(progress), 'won');
  assert.equal(progress.mistakes, 0);
  assert.deepEqual(restoreLineupLinksProgress(puzzle, serializeLineupLinksProgress(puzzle.id, progress)), progress);

  const matches = pools.flatMap(fourPlayerMasks);
  const eligible = new Set(matches);
  for (const set of allSets) {
    const slot = solution.indexOf(set);
    const verdict = judgeLineupLinksGuess(puzzle, idsFrom(set), []);
    if (slot >= 0) assert.deepEqual(verdict, { kind: 'correct', groupId: puzzle.groups[slot].id });
    else if (eligible.has(set)) { assert.equal(verdict.kind, 'overlap'); checkedOverlaps++; }
    else assert.equal(verdict.kind, 'miss');
    checkedSelections++;
  }
  const realOverlap = matches.find(mask => !solution.includes(mask));
  if (realOverlap && !overlapCase) {
    const misses = allSets.filter(mask => !eligible.has(mask)).slice(0, 4).map(idsFrom);
    overlapCase = { puzzle, overlap: idsFrom(realOverlap), misses };
  }
}
assert.equal(tileSets.size, deck.boards.length);
assert.equal(pairSets.size, deck.boards.length);
assert.equal(puzzleIds.size, deck.boards.length);
// V1 progress replays player IDs against that day's four particular match pairs.
function checkCalendar(days) {
  assert.equal(hash(JSON.stringify(days)), '296812c0e7863dac0745c2a9cec848da9fdd4414cc098c78fd68e2962571baa6', 'saved daily deal changed');
}
checkCalendar(calendar);
assert.notDeepEqual(calendar[0], calendar[1]);
assert.throws(() => checkCalendar([calendar[1], calendar[0], ...calendar.slice(2)]), /saved daily deal changed/);
assert(overlapCase, 'no real overlap available to replay');
assert.equal(checkedSelections, 1820 * deck.boards.length);
console.log('Checked ' + checkedSelections + ' four-player selections, including ' + checkedOverlaps + ' real overlaps');
console.log('Certified ' + fixtures.length + ' exact starting sides, ' + groups.length + ' fixture pairs and ' + tileSets.size + ' unique full partitions');
console.log('Solved and restored all four groups on every daily board. Crossover tiles range from ' + Math.min(...detectedOverlaps) + ' to ' + Math.max(...detectedOverlaps));
console.log('Controls reject a changed archive, changed fixture source and invented second partition');

const { puzzle, overlap, misses } = overlapCase;
const play = (guess, progress) => submitLineupLinksGuess(puzzle, { ...progress, selectedIds: guess });
let progress = emptyLineupLinksProgress();
const overlapTurn = play(overlap, progress);
assert.equal(overlapTurn.kind, 'overlap');
assert.equal(overlapTurn.progress.mistakes, 0);
assert.deepEqual(overlapTurn.progress.attempts, []);
assert.equal(play(overlap, overlapTurn.progress).kind, 'overlap');
assert.equal(play([overlap[0], ...overlap.slice(0, 3)], progress).kind, 'idle');
assert.equal(play([...overlap.slice(0, 3), 'unknown-player'], progress).kind, 'idle');

for (const guess of misses) {
  const miss = play(guess, progress);
  assert.equal(miss.kind, 'miss');
  assert.equal(miss.progress.mistakes, progress.mistakes + 1);
  progress = miss.progress;
  if (progress.mistakes < 4) {
    const repeated = play([...guess].reverse(), progress);
    assert.equal(repeated.kind, 'repeat');
    assert.equal(repeated.progress.mistakes, progress.mistakes);
    assert.deepEqual(restoreLineupLinksProgress(puzzle, serializeLineupLinksProgress(puzzle.id, progress)), progress);
  }
}
assert.equal(lineupLinksPhase(progress), 'lost');
assert.deepEqual(progress.solvedGroupIds, []);
assert.deepEqual(progress.selectedIds, []);
assert.equal(play(puzzle.groups[0].playerIds, progress).kind, 'idle');
assert.equal(toggleLineupLinksPlayer(puzzle, progress, overlap[0]), progress);
assert.deepEqual(restoreLineupLinksProgress(puzzle, serializeLineupLinksProgress(puzzle.id, progress)), progress);

const found = play(puzzle.groups[0].playerIds, emptyLineupLinksProgress()).progress;
const leftover = puzzle.players.find(({ id }) => !puzzle.groups[0].playerIds.includes(id)).id;
const partial = toggleLineupLinksPlayer(puzzle, found, leftover);
assert.deepEqual(restoreLineupLinksProgress(puzzle, serializeLineupLinksProgress(puzzle.id, partial)), partial);
assert.equal(toggleLineupLinksPlayer(puzzle, partial, puzzle.groups[0].playerIds[0]), partial);
assert.deepEqual(judgeLineupLinksGuess(puzzle, puzzle.groups[0].playerIds, found.solvedGroupIds), { kind: 'miss' });
const base = { version: 1, puzzleId: puzzle.id, attempts: [], selectedIds: [] };
for (const value of [
  '{"broken":', 'null', '[]', '1', 'x'.repeat(5001),
  JSON.stringify({ ...base, version: 2 }),
  JSON.stringify({ ...base, puzzleId: 'another-day' }),
  JSON.stringify({ ...base, selectedIds: [leftover, leftover] }),
  JSON.stringify({ ...base, selectedIds: ['unknown-player'] }),
  JSON.stringify({ ...base, attempts: [misses[0].slice(0, 3)] }),
  JSON.stringify({ ...base, attempts: [misses[0], [...misses[0]].reverse()] }),
  JSON.stringify({ ...base, attempts: [overlap] }),
  JSON.stringify({ ...base, attempts: [...misses, puzzle.groups[0].playerIds] }),
  JSON.stringify({ ...base, attempts: misses, selectedIds: [leftover] }),
  JSON.stringify({ ...base, attempts: [puzzle.groups[0].playerIds], selectedIds: puzzle.groups[0].playerIds }),
]) assert.equal(restoreLineupLinksProgress(puzzle, value), null, 'invalid save restored');
assert.deepEqual(restoreLineupLinksProgress(puzzle, JSON.stringify({ ...base, solvedGroupIds: ['fake'], mistakes: 4 })), emptyLineupLinksProgress());
console.log('Played real overlap and repeat refunds, four-miss loss, reload, selection limits and damaged save rejection');

const winter = getLineupLinksPuzzle(new Date('2026-12-03T04:59:59.999Z'));
const winterNext = getLineupLinksPuzzle(new Date('2026-12-03T05:00:00.000Z'));
assert.deepEqual(winter, getLineupLinksPuzzle('2026-12-02'));
assert.deepEqual(winterNext, getLineupLinksPuzzle('2026-12-03'));
assert.equal(getLineupLinksPuzzle(new Date('2027-07-02T03:59:59.999Z')).day, '2027-07-01');
assert.equal(getLineupLinksPuzzle(new Date('2027-07-02T04:00:00.000Z')).day, '2027-07-02');
const key = lineupLinksStorageKey(winter.id);
assert.match(key, /^soccer-connections-lineup-links-v1:/);
assert.notEqual(key, lineupLinksStorageKey(winterNext.id));
assert.equal(restoreLineupLinksProgress(winterNext, serializeLineupLinksProgress(winter.id, emptyLineupLinksProgress())), null);
for (const [date, firstCycle] of [['2027-05-11', '2026-12-02'], ['2026-12-01', '2027-05-10']]) {
  const repeat = getLineupLinksPuzzle(date);
  const previous = getLineupLinksPuzzle(firstCycle);
  assert.notEqual(repeat.id, previous.id);
  assert.deepEqual(repeat.groups, previous.groups);
}
console.log('Eastern rollover, full deck rotation and separate per-day storage verified');
