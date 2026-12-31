// TZ=UTC node scripts/qa/soccerCareerFullLiveLeagues.mjs
// Add --all-roles for 32 league seasons or --italian-playoffs for three tied finishes.
// Keep the existing fast season comparisons. Here every fixture uses kickoff,
// match calls, whistle and the career save parser, including away games.
import assert from 'node:assert/strict';
import { build } from 'esbuild';

const { outputFiles } = await build({
  stdin: { resolveDir: process.cwd(), contents: `
    export * as career from './src/lib/soccerCareerEngine';
    export * as saves from './src/lib/soccerCareerSave';
    export { playedLeagueView } from './src/lib/soccerCareerPlayedLeague';
    export { matchMark } from './src/lib/soccerCareerLiveMatch';
  ` },
  bundle: true, platform: 'node', format: 'esm', write: false, logLevel: 'error',
});
const { career, saves, playedLeagueView, matchMark } = await import('data:text/javascript;base64,' +
  Buffer.from(outputFiles[0].contents).toString('base64'));
const clubs = career.FALLBACK_CLUBS;
const view = career.readPendingPlayedLeague;
const divisions = [
  ['Bundesliga', 'Bayern Munich', 'Germany', 34],
  ['2. Bundesliga', 'Wolfsburg', 'Germany', 34],
  ['Ligue 1', 'PSG', 'France', 34],
  ['Ligue 2', 'Metz', 'France', 34],
  ['Serie A', 'Inter Milan', 'Italy', 38],
  ['Serie B', 'Cremonese', 'Italy', 38],
  ['La Liga', 'Real Madrid', 'Spain', 38],
  ['Segunda Division', 'Real Oviedo', 'Spain', 38],
];
function seed(x) {
  Math.random = () => ((x = (Math.imul(x, 1664525) + 1013904223) >>> 0) / 4294967296);
}

function audit([league, club, country, days], position, playoff) {
  const checks = { live: 0, calls: 0, saves: 0, scores: 0, minutes: 0 };
  function reload(s) {
    const result = saves.parseSoccerCareerSave(saves.serializeSoccerCareerSave(s, 1));
    assert.ok(saves.isSoccerCareerSave(result));
    checks.saves++;
    return result;
  }
  const skills = { pace: 76, shooting: 76, passing: 76, dribbling: 76, defending: 76, physical: 76, reflexes: 76 };
  seed(2311597295);
  const academy = career.initCareer('Alex', country, position, '2020s', skills, 76, 2026, clubs, null, 88, null, null, club);
  seed(12309);
  const offers = career.advanceYouthYear(academy, clubs);
  const offer = offers.pendingOffers.find(o => o.club.name === club);
  assert.ok(offer, club);
  seed(12310);
  const signed = career.acceptOffer(offers, offer);
  assert.equal(career.careerPlayedDivision(signed, clubs), league);
  seed(1388345438 + (playoff?.offset ?? 0));
  let current = reload(career.advanceProSeason(signed, clubs, true, false, false, true));
  function act(input) {
    const next = career.advanceCareerPlayedLeague(current, clubs, input);
    assert.notEqual(next, current, league + ' rejected ' + JSON.stringify(input));
    current = reload(next);
    assert.equal(career.advanceCareerPlayedLeague(current, clubs, input), current, 'Duplicate ' + input.kind);
    assert.deepEqual(view(current)?.live, view(next)?.live);
  }
  const start = view(current);
  assert.equal(start.totalRounds, days);
  const table = new Map(start.table.map(row => [row.club, {
    played: 0, wins: 0, losses: 0, draws: 0, goalsFor: 0, goalsAgainst: 0, goalDifference: 0, points: 0,
  }]));
  const pairs = new Set();
  function record(team, goals, against) {
    const row = table.get(team);
    row.played++;
    row.goalsFor += goals;
    row.goalsAgainst += against;
    row.goalDifference += goals - against;
    if (goals > against) { row.wins++; row.points += 3; }
    else if (goals === against) { row.draws++; row.points++; }
    else row.losses++;
  }
  const stats = { apps: 0, starts: 0, goals: 0, assists: 0, cleanSheets: 0 };
  for (let week = 0; week < days; week++) {
    const fixture = view(current).nextOwn.id;
    act({ kind: 'kickoff', fixture });
    let live = view(current).live;
    assert.equal(live.fixture, fixture);
    for (let i = 0; live.stop && i < 4; i++) {
      const { id, kind } = live.stop;
      const choice = kind === 'duel' ? (week % 2 ? 'commit' : 'support') : 'fast';
      act({ kind: 'match-call', id, choice });
      checks.calls++;
      live = view(current).live;
    }
    assert.equal(live.stop, null);
    const app = live.appearance;
    const mark = matchMark(live, 90);
    const credits = live.goals.filter(g => g.credit);
    for (const g of credits) {
      assert.equal(g.side, live.home ? 'home' : 'away');
      assert.ok(app && g.minute >= app.onAt && g.minute < app.offAt);
    }
    if (app) {
      stats.apps++;
      if (app.onAt === 1) stats.starts++;
      const goals = credits.filter(g => g.credit === 'player').length;
      const assists = credits.filter(g => g.credit === 'assist').length;
      const conceded = live.goals.filter(g => (g.side === 'home') !== live.home
        && g.minute >= app.onAt && g.minute < app.offAt).length;
      assert.deepEqual([mark.scored, mark.assists, mark.conceded], [goals, assists, conceded]);
      assert.equal(mark.minutes, app.offAt - app.onAt);
      assert.ok(mark.value >= 1 && mark.value <= 10);
      checks.minutes += mark.minutes;
      stats.goals += goals;
      stats.assists += assists;
      const clean = ['CB', 'GK'].includes(position) && mark.minutes >= 60 && !conceded;
      assert.equal(mark.clean, clean);
      if (clean) stats.cleanSheets++;
    } else assert.equal(mark, null);
    act({ kind: 'whistle', fixture });
    const next = view(current);
    assert.equal(next.roundsPlayed, week + 1);
    assert.deepEqual(next.stats, stats);
    const matches = next.rounds[week].matches;
    const mine = matches.find(m => m.id === fixture);
    assert.deepEqual(mine.goals, live.goals);
    assert.deepEqual(mine.appearance, live.appearance);
    assert.deepEqual(mine.plays ?? [], live.plays);
    assert.deepEqual(matchMark({ ...live, goals: mine.goals, plays: mine.plays ?? [], appearance: mine.appearance }, 90), mark);
    assert.equal(mine.homeGoals, live.goals.filter(g => g.side === 'home').length);
    assert.equal(mine.awayGoals, live.goals.filter(g => g.side === 'away').length);
    checks.live++;
    assert.equal(new Set(matches.flatMap(m => [m.home, m.away])).size, table.size);
    for (const m of matches) {
      assert.ok(Number.isInteger(m.homeGoals) && Number.isInteger(m.awayGoals));
      assert.notEqual(m.home, m.away);
      const pair = JSON.stringify([m.home, m.away]);
      assert.ok(!pairs.has(pair));
      pairs.add(pair);
      record(m.home, m.homeGoals, m.awayGoals);
      record(m.away, m.awayGoals, m.homeGoals);
      checks.scores++;
    }
    for (const row of next.table) {
      for (const [key, value] of Object.entries(table.get(row.club))) assert.equal(row[key], value, row.club + ' ' + key);
    }
  }
  assert.equal(pairs.size, table.size * (table.size - 1));
  const regular = view(current);
  const tie = regular.tiebreak;
  if (playoff) {
    assert.equal(regular.state, 'tiebreak');
    assert.deepEqual(new Set(tie.clubs), new Set(playoff.clubs));
    assert.equal(tie.firstPlace, playoff.place);
    assert.equal(tie.lastPlace, playoff.place + 1);
    const tied = regular.table.filter(row => tie.clubs.includes(row.club));
    assert.equal(tied.length, 2);
    assert.equal(tied[0].points, tied[1].points);
    assert.equal(career.advanceCareerPlayedLeague(current, clubs, { kind: 'finish' }), current);
  }
  for (let i = 0; i < 4 && view(current).tiebreak; i++) act({ kind: 'tiebreak', id: view(current).tiebreak.id });
  const final = view(current);
  assert.equal(final.state, 'finished');
  assert.deepEqual(final.rounds, regular.rounds);
  assert.deepEqual(final.stats, stats);
  for (const row of final.table) {
    for (const [key, value] of Object.entries(table.get(row.club))) assert.equal(row[key], value);
  }
  if (playoff) {
    assert.equal(final.tiebreakResults.length, 1);
    const [game] = final.tiebreakResults;
    assert.deepEqual(new Set(game.clubs), new Set(tie.clubs));
    assert.equal(Boolean(game.penalties), playoff.penalties);
    assert.equal(game.score[0] === game.score[1], playoff.penalties);
    const decider = game.penalties ?? game.score;
    assert.notEqual(decider[0], decider[1]);
    const winner = decider[0] > decider[1] ? 0 : 1;
    assert.equal(game.winner, game.clubs[winner]);
    assert.equal(final.table[tie.firstPlace - 1].club, game.winner);
    assert.equal(final.table[tie.lastPlace - 1].club, game.clubs[1 - winner]);
  }
  seed(44);
  act({ kind: 'finish' });
  const season = current.seasons.at(-1);
  assert.deepEqual(playedLeagueView(career.readCareerPlayedLeague(season)), final);
  assert.equal(season.leagueApps, stats.apps);
  assert.equal(season.leagueWorld.champion, final.table[0].club);
  if (playoff) {
    const relegated = final.table.slice(-3).map(row => row.club);
    assert.deepEqual(season.leagueWorld.movements, relegated.map(club => ({
      club, from: 'Serie A', to: 'Serie B', kind: 'relegated',
    })));
    const divisions = current.leagueWorld.leagues;
    for (const { club } of final.table) {
      assert.equal(divisions['Serie A'].includes(club), !relegated.includes(club), club);
      assert.equal(divisions['Serie B'].includes(club), relegated.includes(club), club);
    }
    console.log('Playoff', playoff.offset, JSON.stringify(final.tiebreakResults[0]));
  }
  console.log(league, position, JSON.stringify({ ...checks, ...stats }));
}

const original = { now: Date.now, random: Math.random };
try {
  Date.now = () => Date.UTC(2026, 9, 31, 12);
  if (process.argv.includes('--italian-playoffs')) {
    // Vary only the preseason RNG seed. No inserted results, players or table edits.
    const italy = divisions.find(([league]) => league === 'Serie A');
    audit(italy, 'CM', { offset: 8, place: 17, clubs: ['Genoa', 'Frosinone'], penalties: false });
    audit(italy, 'ST', { offset: 21, place: 17, clubs: ['Lecce', 'Lazio'], penalties: true });
    audit(italy, 'ST', { offset: 49, place: 1, clubs: ['Juventus', 'AC Milan'], penalties: false });
  } else for (const [i, division] of divisions.entries()) {
    const positions = ['CM', 'CB', 'ST', 'GK'];
    for (const position of process.argv.includes('--all-roles') ? positions : [positions[i % 4]]) audit(division, position);
  }
} catch (error) {
  console.error(error.stack?.replace(/data:text\/javascript;base64,[^: )]+/g, 'bundled-engine').slice(0, 1600) || error);
  process.exitCode = 1;
} finally {
  Date.now = original.now;
  Math.random = original.random;
}
