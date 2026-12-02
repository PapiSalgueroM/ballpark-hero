import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const deckPath = path.join(root, 'src/data/soccerConnectionsLineupLinksV1.json');
export const calendarStart = '2026-12-02';
const boardCount = 160;
const digest = bytes => createHash('sha256').update(bytes).digest('hex');
const captureHash = '8768ef626000ed3da35f4f096558095ae88f6e12736a78055bc5360f79344796';
const unique = items => new Set(items).size;
const displayKey = name => name.toLowerCase().normalize('NFKD').replace(/[^\p{L}\p{N}]/gu, '');
const archiveYears = fixtures => unique(fixtures.map(fixture => fixture.date.slice(0, 4)));
// Archived source lines can include a parenthetical note after the URL.
const sourceUrl = line => new URL(line.split(/\s/, 1)[0]);

export function readLineupArchive() {
  const proof = readFileSync(path.join(root, 'scripts/data/soccerGridStartingXisV1.json'));
  const key = JSON.parse(readFileSync(path.join(root, 'src/data/soccerGridStartingXisV1.json'), 'utf8'));
  const shards = Array.from({ length: 6 }, (_, i) => readFileSync(path.join(root, `scripts/data/missingXiVerified2026-10/shard-${i + 1}.json`)));
  assert.equal(digest(proof), captureHash, 'Starting XIs identity capture changed');
  const capture = JSON.parse(proof);
  assert.equal(capture.inputHash, digest(Buffer.concat(shards)), 'Starting XIs match proof changed');
  const matches = new Map(shards.flatMap(shard => JSON.parse(shard).lineups).map(lineup => [lineup.id, lineup]));
  const players = new Map(key.players.map(([id, name]) => [id, name]));
  const capturedNames = new Map(capture.fixtures.flatMap(fixture => fixture.starters.map(([id, name]) => [id, name])));
  assert.equal(players.size, key.players.length);
  assert.equal(players.size, 629);
  for (const [id, name] of players) assert.equal(name, capturedNames.get(id), `player name differs from verification capture ${id}`);
  assert.equal(unique([...players.values()].map(displayKey)), players.size, 'ambiguous player display');

  const fixtures = capture.fixtures.filter(({ starters }) => starters.every(([id]) => players.has(id))).map(fixture => {
    const lineup = matches.get(fixture.archiveId);
    assert(lineup && lineup.verdict !== 'held', `unverified match side ${fixture.archiveId}`);
    assert.deepEqual([fixture.team, fixture.opponent, fixture.date, fixture.competition],
      [lineup.fields.team, lineup.fields.opponent, lineup.fields.matchDate, lineup.fields.competition]);
    const source = sourceUrl(fixture.espn);
    assert(['http:', 'https:'].includes(source.protocol));
    const event = source.pathname.match(/\/gameId\/(\d+)/i)?.[1] ?? source.searchParams.get('gameId') ?? source.searchParams.get('event');
    assert(/(^|\.)espn\.com$/.test(source.host) && event === fixture.event);
    assert(lineup.sources.some(row => row.xi && row.url === fixture.espn));
    const independent = fixture.corroboration.filter(line => lineup.sources.some(row => row.xi && row.url === line))
      .map(sourceUrl).find(url => url.protocol === 'https:' && !/(^|\.)espn\./.test(url.host));
    assert(independent, `no independent lineup for ${fixture.archiveId}`);
    const ids = fixture.starters.map(([id]) => id);
    assert.equal(ids.length, 11);
    assert.equal(unique(ids), 11);
    assert.deepEqual(fixture.starters.map(row => row[2]), lineup.eleven);
    const href = source.protocol === 'https:' && source.host !== 'site.api.espn.com' ? source.href : independent.href;
    assert(!/(\s|%20)/i.test(href), 'source note leaked into link');
    return { ...fixture, ids, href };
  });
  assert.equal(fixtures.length, 130);
  assert.equal(unique(fixtures.map(side => `${side.event}|${side.team}`)), fixtures.length);
  return { players, fixtures };
}

export function countLineupPartitions(tileIds, groups) {
  const choices = tileIds.map(id => groups.flatMap((group, i) => group.includes(id) ? [i] : []))
    .sort((a, b) => a.length - b.length);
  const sizes = [0, 0, 0, 0];
  let ways = 0;
  function assign(tile) {
    if (tile === choices.length) { ways++; return; }
    for (const group of choices[tile]) {
      if (ways >= 2) return;
      if (sizes[group] === 4) continue;
      sizes[group]++;
      assign(tile + 1);
      sizes[group]--;
    }
  }
  assert.equal(tileIds.length, 16);
  assert.equal(groups.length, 4);
  assign(0);
  return ways;
}

const sharedPlayers = (first, second) => first.ids.filter(id => second.ids.includes(id)).sort();
const overlapCount = (tiles, groups) => tiles.filter(id => groups.filter(group => group.includes(id)).length > 1).length;
export function buildLineupLinksDeck(archive = readLineupArchive()) {
  const groups = [];
  for (const [a, first] of archive.fixtures.entries()) for (let b = a + 1; b < archive.fixtures.length; b++) {
    const second = archive.fixtures[b];
    const ids = sharedPlayers(first, second);
    if (first.event !== second.event && first.date !== second.date && ids.length >= 4) groups.push({ a, b, ids });
  }
  assert.equal(groups.length, 260);
  const pairs = groups.flatMap((first, a) => groups.slice(a + 1).flatMap((second, b) =>
    first.ids.filter(id => second.ids.includes(id)).length >= 2 ? [[a, a + 1 + b]] : []));
  const candidates = new Map();
  let seed = 0x33f105c9;
  const next = max => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return Math.floor(seed / 4294967296 * max);
  };
  let ambiguous = null;
  let rejectedPartitions = 0;

  for (let attempt = 0; attempt < 150000; attempt++) {
    const other = attempt % 2 === 0 ? pairs[next(pairs.length)] : [next(groups.length), next(groups.length)];
    const groupIds = [...pairs[next(pairs.length)], ...other];
    if (unique(groupIds) < 4) continue;
    const activeGroups = groupIds.map(id => groups[id]);
    const sides = activeGroups.flatMap(group => [group.a, group.b]);
    const boardFixtures = sides.map(i => archive.fixtures[i]);
    const teams = [...new Set(boardFixtures.map(fixture => fixture.team))];
    if (teams.length < 3 || unique(boardFixtures.map(fixture => fixture.competition)) < 2 || archiveYears(boardFixtures) < 4) continue;
    const selected = new Set();
    for (const group of activeGroups) {
      const remaining = group.ids.filter(id => !selected.has(id));
      if (remaining.length < 4) break;
      for (let pick = 0; pick < 4; pick++) selected.add(remaining.splice(next(remaining.length), 1)[0]);
    }
    if (selected.size !== 16) continue;
    const tiles = [...selected];
    const memberships = activeGroups.map(group => group.ids);
    const overlaps = overlapCount(tiles, memberships);
    if (overlaps < 4) continue;
    if (countLineupPartitions(tiles, memberships) !== 1) {
      ambiguous ??= { tiles, memberships };
      rejectedPartitions++;
      continue;
    }
    const signature = groupIds.slice().sort((a, b) => a - b).join(',');
    if (!candidates.has(signature)) candidates.set(signature, { groupIds, sides, teams, tiles, overlaps, tileSignature: tiles.slice().sort().join(',') });
  }

  const chosen = [];
  const signatures = new Set();
  const groupUses = new Map();
  const teamUses = new Map();
  for (let i = 0; i < boardCount; i++) {
    let best;
    let bestScore = Infinity;
    let bestSignature;
    const neighbors = [chosen.at(-1), i === boardCount - 1 ? chosen[0] : undefined].filter(Boolean);
    for (const [signature, board] of candidates) {
      if (signatures.has(board.tileSignature)) continue;
      const repeats = board.groupIds.reduce((sum, id) => sum + (groupUses.get(id) ?? 0), 0);
      const concentration = board.teams.reduce((sum, team) => sum + (teamUses.get(team) ?? 0), 0) / board.teams.length;
      const returningPlayers = neighbors.reduce((sum, neighbor) => sum + board.tiles.filter(id => neighbor.tiles.includes(id)).length, 0);
      const score = repeats * 4 + concentration * 0.15 + returningPlayers * 2 - board.overlaps * 0.3 - unique(board.sides) * 0.35;
      if (score < bestScore) { best = board; bestScore = score; bestSignature = signature; }
    }
    assert(best, 'too few distinct hard boards');
    candidates.delete(bestSignature);
    signatures.add(best.tileSignature);
    chosen.push(best);
    for (const id of best.groupIds) groupUses.set(id, (groupUses.get(id) ?? 0) + 1);
    for (const team of best.teams) teamUses.set(team, (teamUses.get(team) ?? 0) + 1);
  }

  const groupSlots = [...groupUses.keys()].sort((a, b) => a - b);
  const groupIndex = new Map(groupSlots.map((id, i) => [id, i]));
  const fixtureSlots = [...new Set(groupSlots.flatMap(id => [groups[id].a, groups[id].b]))].sort((a, b) => a - b);
  const fixtureIndex = new Map(fixtureSlots.map((id, i) => [id, i]));
  const playerSlots = [...new Set(groupSlots.flatMap(id => groups[id].ids))].sort();
  const playerIndex = new Map(playerSlots.map((id, i) => [id, i]));
  const deck = {
    version: 1, calendarStart,
    fixtures: fixtureSlots.map(id => {
      const f = archive.fixtures[id];
      return [f.archiveId, f.team, f.opponent, f.date, f.competition, f.href];
    }),
    players: playerSlots.map(id => [id, archive.players.get(id)]),
    groups: groupSlots.map(id => {
      const { a, b, ids } = groups[id];
      return [fixtureIndex.get(a), fixtureIndex.get(b), ids.map(player => playerIndex.get(player))];
    }),
    boards: chosen.map(board => [...board.groupIds.map(id => groupIndex.get(id)), ...board.tiles.map(id => playerIndex.get(id))]),
  };
  const dates = fixtureSlots.map(i => archive.fixtures[i].date).sort();
  return { deck, ambiguous, metrics: { availableGroups: groups.length, candidateBoards: candidates.size + chosen.length,
    rejectedPartitions, boardCount: chosen.length, teamUses: Object.fromEntries(teamUses), usedCompetitions: unique(fixtureSlots.map(i => archive.fixtures[i].competition)),
    fixtures: deck.fixtures.length, players: deck.players.length, groups: deck.groups.length, firstMatch: dates[0], lastMatch: dates.at(-1),
    yearRange: chosen.reduce(([min, max], board) => {
      const years = archiveYears(board.sides.map(i => archive.fixtures[i]));
      return [Math.min(min, years), Math.max(max, years)];
    }, [Infinity, 0]),
    overlapRange: [Math.min(...chosen.map(b => b.overlaps)), Math.max(...chosen.map(b => b.overlaps))] } };
}

export function validateLineupLinksDeck(deck, archive) {
  assert.equal(deck.version, 1);
  assert.equal(deck.calendarStart, calendarStart, 'calendar anchor changed');
  assert.equal(deck.boards.length, boardCount);
  const expected = new Map(archive.fixtures.map(side => [side.archiveId, side]));
  const fixtures = deck.fixtures.map(([id, team, opponent, date, competition, href]) => {
    const source = expected.get(id);
    assert(source, 'fixture outside the fully anchored archive');
    assert.deepEqual([team, opponent, date, competition, href],
      [source.team, source.opponent, source.date, source.competition, source.href], 'incorrect fixture details or source');
    return source;
  });
  assert.equal(unique(fixtures.map(fixture => fixture.archiveId)), fixtures.length);
  assert.equal(unique(deck.players.map(([id]) => id)), deck.players.length);
  assert.equal(unique(deck.players.map(([, name]) => displayKey(name))), deck.players.length);
  const players = deck.players.map(([id, name]) => {
    assert.equal(name, archive.players.get(id), 'unknown or ambiguous player name');
    return id;
  });
  const groups = deck.groups.map(([left, right, members]) => {
    const first = fixtures[left], second = fixtures[right];
    assert(first && second && left < right && first.event !== second.event && first.date !== second.date, 'invalid fixture pair');
    const actual = members.map(player => players[player]);
    assert(actual.length >= 4);
    assert.deepEqual(actual, sharedPlayers(first, second), 'wrong full fixture-pair membership');
    return { first, second, actual };
  });
  assert.equal(unique(groups.map(({ first, second }) => `${first.archiveId}+${second.archiveId}`)), groups.length);
  const distinctGroups = new Set();
  const distinctTiles = new Set();
  for (const recipe of deck.boards) {
    assert.equal(recipe.length, 20);
    const sideGroups = recipe.slice(0, 4).map(i => groups[i]);
    const tiles = recipe.slice(4).map(i => players[i]);
    assert(sideGroups.every(Boolean) && unique(sideGroups) === 4);
    assert(tiles.every(Boolean) && unique(tiles) === 16);
    const boardFixtures = sideGroups.flatMap(({ first, second }) => [first, second]);
    assert(unique(boardFixtures.map(f => f.team)) >= 3 && unique(boardFixtures.map(f => f.competition)) >= 2);
    assert(archiveYears(boardFixtures) >= 4, 'too few match years');
    const membership = sideGroups.map(group => group.actual);
    for (const [i, ids] of membership.entries()) assert(tiles.slice(i * 4, i * 4 + 4).every(id => ids.includes(id)), 'assigned answer outside its pair');
    assert(overlapCount(tiles, membership) >= 4, 'too few crossover tiles');
    assert.equal(countLineupPartitions(tiles, membership), 1, 'board does not have exactly one partition');
    distinctGroups.add(recipe.slice(0, 4).sort((a, b) => a - b).join(','));
    distinctTiles.add(tiles.slice().sort().join(','));
  }
  assert.equal(distinctGroups.size, deck.boards.length);
  assert.equal(distinctTiles.size, deck.boards.length);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  assert(args.length === 0 || (args.length === 1 && args[0] === '--write'), 'Use --write to regenerate the committed fixture deck');
  const archive = readLineupArchive();
  const { deck, metrics } = buildLineupLinksDeck(archive);
  validateLineupLinksDeck(deck, archive);
  const serialized = JSON.stringify(deck) + '\n';
  if (args[0] === '--write') writeFileSync(deckPath, serialized, 'utf8');
  else assert.equal(digest(readFileSync(deckPath)), digest(serialized), 'run with --write to update the generated deck');
  console.log(JSON.stringify(metrics));
}
