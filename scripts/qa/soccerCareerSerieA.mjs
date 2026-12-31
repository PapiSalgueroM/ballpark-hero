// Offline only. Reproduce all calendar checks, then play the seasons from a real academy offer.
import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { readFileSync } from 'node:fs';

const { outputFiles } = await build({ stdin: { resolveDir: process.cwd(), contents: `
  export * from './src/lib/soccerCareerEngine';
  export * from './src/lib/soccerCareerHistoricalSerieA';
  export * from './src/lib/soccerCareerPlayedLeague';
  export * from './src/lib/soccerCareerSave';
  export * from './src/lib/soccerCareerCupEntry';
  export * from './src/lib/soccerCareerCoppa';
  export { coppa2008, latestItalianCup, italianCupDraws } from './src/lib/soccerCareerCoppaCalendar';
  export { readClubWorldCup, clubWorldCupAnnualStats } from './src/lib/soccerClubWorldCup';
  export { cupCalendar } from './src/lib/soccerSeasonCalendar';
  export * from './src/lib/soccerCareerCup';
  export { savedSeasonCompetitions } from './src/lib/soccerSeasonCompetitions';
  export * from './src/lib/soccerCareerCoppaMatch';
  export { savedCupSteps, savedCupReplay, recordedCupTotals, runningAggregate } from './src/lib/soccerCareerCupPlayback';
  export { leagueSeasonLine } from './src/lib/soccerCareerLeague';
` }, platform: 'node', format: 'esm', bundle: true, write: false, logLevel: 'error' });
const game = await import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64'));
const clubs = game.FALLBACK_CLUBS;
const seed = n => {
  Math.random = () => ((n = (Math.imul(n, 1664525) + 1013904223) >>> 0) / 4294967296);
};

const archive = JSON.parse(readFileSync('./src/data/italianCareerCalendar.json', 'utf8'));
const years = Object.keys(archive).map(Number);
assert.equal(years.length, 21);
export function signed(year, club = 'Inter Milan') {
  seed(2311597295);
  const stats = { pace: 81, shooting: 84, passing: 82, dribbling: 84, defending: 64, physical: 79, reflexes: 61 };
  const start = year - 2;
  const youth = game.initCareer('Gio Ferri', 'Italy', 'ST', start < 2010 ? '2000s' : start < 2020 ? '2010s' : '2020s',
    stats, 81, start, clubs, null, 88, null, null, club);
  seed(12309);
  const offers = game.advanceYouthYear(youth, clubs);
  const home = offers.pendingOffers.find(o => o.club.name === club);
  assert.ok(home, year + ' academy offer for ' + club);
  seed(12310);
  return { ...game.acceptOffer(offers, home), historicalLeagueFields: 1, historicalSerieA: 1, historicalLigue1: 1, historicalLaLiga: 1,
    historicalPremier: 1, historicalBundesliga: 1, europeanAccess: 2 };
}

let reads = 0;
function reload(c) {
  const resumed = game.parseSoccerCareerSave(game.serializeSoccerCareerSave(c, 1));
  assert.ok(game.isSoccerCareerSave(resumed));
  reads++;
  return resumed;
}
export function opening(year, coppa) {
  const c = signed(year, coppa?.club);
  if (coppa) c.historicalCoppa = 1;
  assert.equal(game.careerPlayedDivision(c, clubs), 'Serie A');
  assert.equal(game.careerPlayedDivision(reload({ ...c, historicalSerieA: undefined }), clubs), null);
  seed(coppa?.n ?? 1388345438);
  const next = reload(game.advanceProSeason(c, clubs, true, false, false, true));
  assert.equal(game.readPendingPlayedLeague(next)?.year, year);
  return next;
}
function calendar(year) {
  const { clubs: members } = archive[year];
  const expected = new Set(members.flatMap(h => members.filter(a => a !== h).map(a => h + '|' + a)));
  for (const club of members) {
    assert.deepEqual(game.historicalSerieAMembers(year, club), members, year + ' ' + club);
    const days = game.italianCalendar(year, club);
    assert.equal(days.length, 38);
    const games = days.flat();
    const seen = new Set(games.map(({ pair: [h, a] }) => members[h] + '|' + members[a]));
    assert.equal(games.length, 380);
    assert.deepEqual(seen, expected);
    assert.deepEqual(games.map(g => g.date), games.map(g => g.date).sort());
    const myDays = days.map(list => list.filter(g => g.pair.includes(members.indexOf(club))));
    assert.ok(myDays.every(row => row.length === 1));
    assert.equal(new Set(myDays.flat().map(g => g.sourceRound)).size, 38);
  }
}
export function finishYear(year) {
  const start = reads;
  let state = opening(year);
  const view = () => game.readPendingPlayedLeague(state);
  const act = action => { state = reload(game.advanceCareerPlayedLeague(state, clubs, action)); };
  const first = view().nextOwn;
  const kickoff = { kind: 'kickoff', fixture: first.id };
  act(kickoff);
  assert.strictEqual(game.advanceCareerPlayedLeague(state, clubs, kickoff), state);
  assert.equal(view().live.fixture, first.id);
  for (let i = 0; i < 5 && view().live.stop; i++) act({ kind: 'match-call', id: view().live.stop.id, choice: 'fast' });
  act({ kind: 'whistle', fixture: first.id });
  assert.equal(view().roundsPlayed, 1);
  for (let i = 0; i < 76; i++) {
    const v = view();
    if (v.state === 'finished') break;
    act(v.pending ? { kind: 'goal', id: v.pending.id, choice: 'fast' }
      : v.defensePending ? { kind: 'defense', id: v.defensePending.id, choice: 'fast' }
        : v.tiebreak ? { kind: 'tiebreak', id: v.tiebreak.id } : { kind: 'next-decision' });
  }
  const final = view();
  assert.equal(final.state, 'finished');
  const games = final.rounds.flatMap(r => r.matches);
  assert.equal(games.length, 380);
  assert.ok(games.every(g => g.date && g.sourceRound && g.homeGoals !== null && g.awayGoals !== null));
  for (const row of final.table) {
    const played = games.filter(g => g.home === row.club || g.away === row.club);
    const scores = played.map(g => g.home === row.club ? g.homeGoals - g.awayGoals : g.awayGoals - g.homeGoals);
    assert.equal(played.length, 38);
    assert.equal(row.points, scores.reduce((p, gd) => p + (gd > 0 ? 3 : gd < 0 ? 0 : 1), 0));
    assert.equal(row.goalDifference, scores.reduce((a, b) => a + b, 0));
  }
  seed(44);
  act({ kind: 'finish' });
  const row = state.seasons.at(-1);
  assert.equal(row.leagueFinish, final.ownPlace);
  assert.equal(row.leagueApps, final.stats.apps);
  assert.equal(row.leagueTitle, final.ownPlace === 1);
  assert.deepEqual(game.playedLeagueView(game.readCareerPlayedLeague(row)), final);
  console.log(year, first.date, first.home, first.away, 'played 380, place', final.ownPlace, 'apps', row.leagueApps, 'reloads', reads - start);
  return state;
}
export { game, clubs, seed };
if (process.argv.includes('--audit')) {
  for (const year of years) calendar(year);
  console.log('420 calendars, 159600 fixture projections, 7980 distinct fixtures');
  for (const year of years) {
    const done = finishYear(year);
    const row = done.seasons.at(-1);
    const order = game.playedLeagueFinalOrder(game.readCareerPlayedLeague(row));
    const automatic = year < 2008 ? 2 : year < 2011 ? 3 : year < 2017 ? 2 : year === 2023 ? 5 : 4;
    const total = year >= 2011 && year <= 2016 ? 3 : year === 2023 ? 5 : 4;
    for (const [i, name] of order.entries()) {
      const transfer = { name, country: 'Italy', tier: 2, league: 'Serie A' };
      const entry = game.clubCupEntry(done, year + 1, transfer);
      if (entry.reason === 'holders') {
        assert.equal(entry.status, 'in');
        continue;
      }
      assert.equal(entry.reason, 'table', year + ' ' + name);
      assert.equal(entry.rank, i + 1);
      assert.equal(entry.places, total);
      assert.equal(entry.status, i < automatic ? 'in' : i < total ? 'draw' : 'out');
    }
  }
  console.log('420 destination checks against the saved table, with holders taking priority');
  console.log('21 full seasons, 420 final rows checked. Reads', reads);
}
