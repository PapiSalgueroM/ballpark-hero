/* CM_RUN_IN_CONTROL=points treats a point tie as settled. The final-day oracle must fail. */
import assert from 'node:assert/strict';
import { bundle } from './lib/gmGameDayFleet.mjs';

const control = process.env.CM_RUN_IN_CONTROL;
assert(!control || control === 'points', 'Unknown run-in control');
const patch = {
  file: 'src/lib/clubManagerRunIn.ts', from: 'Number(opponentPoints >= target)', to: 'Number(opponentPoints > target)',
};
const { M, fired } = await bundle([
  "export { premierRunIn } from './src/lib/clubManagerRunIn';",
  "export { sortedWorldTable, openingEnglishField, careerRoundPairs } from './src/lib/clubManager';",
  "export { PREMIER_FIXTURES_2026 as ledger } from './src/data/clubManagerPremierFixtures2026';",
], control ? [patch] : [], 'premier-run-in');
assert.equal(fired.size, control ? 1 : 0);

const mine = 'Hull City', opponent = 'Newcastle';
const fixtures = M.ledger.rounds.at(-1);
assert(fixtures.some(([home, away]) => home === mine && away === opponent));
assert(fixtures.some(([home, away]) => home === 'Arsenal' && away === 'Brighton'));
function career(points) {
  const table = M.ledger.clubs.map(club => {
    const pts = points[club] ?? 70;
    const w = Math.floor(pts / 3), d = pts % 3;
    return { club, pts, w, d, l: 37 - w - d, gf: 40, ga: 40 };
  });
  return { clubName: mine, leagueClubs: [...M.ledger.clubs], realLeagueFixtures: M.ledger.key,
    startYear: 2026, season: 1, eraId: 'now', calendar: [{ type: 'league', round: 37 }], week: 0, table };
}
function read(state, league = 'premier') {
  const rows = M.sortedWorldTable(state, league, state.table);
  const before = JSON.stringify([state, rows]);
  const race = M.premierRunIn(state, rows, league);
  assert.equal(JSON.stringify([state, rows]), before, 'Reading the forecast changed the career or its standings');
  return race;
}

// Play every combination of ten actual fixtures. A tied rival counts ahead only for the worst rank.
const modern = { fixtures, mine, opponent, league: 'premier' };
function checkDay(state, label, { fixtures, mine, opponent, league } = modern) {
  const race = read(state, league);
  assert.equal(race.opponent, opponent);
  const scores = Object.fromEntries(state.table.map(r => [r.club, r.pts]));
  const rivals = state.leagueClubs.filter(club => club !== mine);
  const bounds = [0, 1, 2].map(() => ({ best: 20, worst: 1, count: 0 }));
  function play(i, ownResult) {
    if (i === fixtures.length) {
      const bound = bounds[ownResult];
      bound.best = Math.min(bound.best, 1 + rivals.filter(c => scores[c] > scores[mine]).length);
      bound.worst = Math.max(bound.worst, 1 + rivals.filter(c => scores[c] >= scores[mine]).length);
      bound.count++;
      return;
    }
    const [home, away] = fixtures[i];
    for (const [result, [hp, ap]] of [[3, 0], [1, 1], [0, 3]].entries()) {
      scores[home] += hp;
      scores[away] += ap;
      play(i + 1, home === mine ? result : away === mine ? 2 - result : ownResult);
      scores[home] -= hp;
      scores[away] -= ap;
    }
  }
  play(0, null);
  assert.deepEqual(race.scenarios.map(s => s.result), ['Win', 'Draw', 'Loss']);
  assert.deepEqual(race.scenarios.map(s => s.points), [race.points + 3, race.points + 1, race.points]);
  assert(bounds.every(b => b.count === 3 ** 9));
  const expected = bounds.map(b => b.worst <= 17 ? 'above' : b.best > 17 ? 'below' : 'open');
  assert.deepEqual(race.scenarios.map(s => s.verdict), expected, 'Final-day forecast disagrees with attainable ranks');
  console.log(`${label}: win/draw/loss = ${expected.join('/')}, ${bounds[0].count} finishes per result.`);
  return expected;
}
const direct = career({ [mine]: 38, [opponent]: 38, Arsenal: 20, Brighton: 18 });
assert.deepEqual(checkDay(direct, 'Direct rivals'), ['above', 'open', 'below']);
assert.equal(read(direct).tiebreak, '');
assert.equal(checkDay(career({ [mine]: 36, Arsenal: 36, Brighton: 36, Chelsea: 20, Everton: 18 }), 'Rivals cannot both win')[0], 'above');
assert.equal(checkDay(career({ [mine]: 37, Arsenal: 37, Brighton: 37, Chelsea: 18 }), 'Rivals cannot both lose')[2], 'below');

const staggered = career({ [mine]: 40, [opponent]: 36, Arsenal: 35, Brighton: 18 });
const row = (state, club) => state.table.find(r => r.club === club);
row(staggered, 'Arsenal').l -= 3;
let race = read(staggered);
assert.equal(race.status, 'above');
assert.equal(race.watched.club, 'Arsenal', 'The 19th club has more games in hand than the 18th');
assert.equal(race.opponent, null);
assert.deepEqual(race.scenarios, []);
row(staggered, mine).l++;
assert.equal(read(staggered).status, 'above', 'Other clubs still have games to play');
row(staggered, 'Arsenal').l += 3;
assert.equal(read(staggered).status, 'secured');
assert.equal(read({ ...direct, eraId: 'era2010' }), null);
assert.equal(read(direct, 'championship'), null);

const finished = structuredClone(direct);
finished.week++;
for (const r of finished.table) r.l++;
for (const [higher, lower] of [[mine, opponent], [opponent, mine]]) {
  const high = row(finished, higher), low = row(finished, lower);
  for (const [highGF, highGA, lowGF, lowGA, why] of [
    [43, 40, 39, 41, `Goal difference put ${higher} above ${lower} (3 to -2).`],
    [43, 40, 39, 36, `${higher} finished ahead of ${lower} on goals scored (43 to 39).`],
  ]) {
    Object.assign(high, { gf: highGF, ga: highGA });
    Object.assign(low, { gf: lowGF, ga: lowGA });
    race = read(finished);
    assert.equal(race.status, higher === mine ? 'finishedAbove' : 'finishedBelow');
    assert.equal(race.tiebreak, why);
    assert.equal(race.opponent, null);
    assert.deepEqual(race.scenarios, []);
  }
}
Object.assign(row(finished, mine), { gf: 40, ga: 40 });
Object.assign(row(finished, opponent), { gf: 40, ga: 40 });
assert.equal(read(finished).tiebreak, '', 'Do not attribute an exact tie to goal difference or goals scored');
console.log('Verified 177,147 matchday outcomes, games in hand, historic exclusion and both sides of the finished tiebreak.');

// A final day in each historical draw. Keep the current draw and its
// negative control above intact. Test both home and away, with a created
// club on alternating editions and with no lower league in the old save.
for (const [index, year] of [2005, 2010, 2015, 2020].entries()) {
  const eraId = 'era' + year, league = 'premier' + year;
  const field = M.openingEnglishField(eraId);
  const members = field[league];
  if (index % 2 === 1) members[1] = 'Rowan Borough';
  const state = {
    eraId, startYear: year, historicalEnglishPyramid: 1, season: 1, week: 0,
    leagueOverrides: field, leagueClubs: [...members], calendar: [{ type: 'league', round: 37 }],
  };
  const games = M.careerRoundPairs(state, 37, members, league);
  const picked = index % 2 ? 'Rowan Borough' : games[3][index === 2 ? 1 : 0];
  const rival = games.find(pair => pair.includes(picked)).find(c => c !== picked);
  const bottom = games.find(pair => !pair.includes(picked));
  state.clubName = picked;
  state.table = members.map(club => {
    const pts = bottom.includes(club) ? 22 : [picked, rival].includes(club) ? 38 : 60;
    const w = Math.floor(pts / 3), d = pts % 3;
    return { club, pts, w, d, l: 37 - w - d, gf: 40, ga: 40 };
  });
  const race = read(state, league);
  assert.equal(race.gap.club, rival);
  assert.equal(race.gap.points, 0);
  assert.equal(race.gap.position, race.position === 17 ? 18 : 17);
  assert.deepEqual(checkDay(state, 'English season ' + year, { fixtures: games, mine: picked, opponent: rival, league }),
    ['above', 'open', 'below']);
  assert.equal(read({ ...state, historicalEnglishPyramid: undefined }, league), null);
  assert.equal(read({ ...state, leagueOverrides: { [league]: members } }, league), null);
  assert.equal(read({ ...state, leagueClubs: [...members.slice(1), members[2]] }, league), null);
  assert.equal(read({ ...state, startYear: year + 1 }, league), null);
  assert.equal(read(state, 'championship' + year), null);
}
console.log('Checked 236,196 additional historical outcomes across four final rounds.');
