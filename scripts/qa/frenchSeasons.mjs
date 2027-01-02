// Check the source fields that a historical Ligue 1 simulation must use.
// --career runs disposable manager careers in memory. See docs/FRENCH-SEASONS.md.
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { build } from 'esbuild';

const { outputFiles } = await build({
  stdin: { resolveDir: process.cwd(), contents: `
    export { evalWorldUcl } from './src/lib/clubManager';
    export { joinClubNow } from './src/lib/clubManagerCalendar';
    export { germanOfferRecord } from './src/lib/clubManagerGermanAppointment';
    export { bookFits, bookRows } from './src/lib/clubManagerLeagueBook';
    export { recordedLeaguePlayers } from './src/lib/clubManagerLeagueBoards';
    export { applyForJob, leagueBoardsOf, goldenBootTable } from './src/lib/clubManager';
    export { openTrainingYear } from './src/lib/clubManagerTrainingHistory';
    export { turnOnNoSack } from './src/lib/clubManagerStart';
    export { keyedRng } from './src/lib/keyedRng';
    export { frenchOpening } from './src/lib/clubManagerFrenchMovement';
    export { leagueRounds, promotionEntryLabel, oppRosterFor, enterWilderness, acceptWildernessJob, careerLeagueOf, worldRosterFor, seasonFate, applyTargets, summerForecastAssessment,
      buildMarket, buyPlayer, renewContractWithRelegationTerms, activeRelegationExit, relegationRenewalLocked } from './src/lib/clubManager';
    export { uclRegistrationDesk, submitUclList } from './src/lib/clubManagerUclRegistration';
    export { SAVE_KEY, ensureEraRosters, eraLeaguesFor, startCareer, startNextSeason, playNextEntry, finishSeason, renewContract,
      beginLeagueCoachSeason, worldYear, loadCareer, trimCareer, clubSeasonStanding, buildBoardObjectives, fixtureFor, careerRoundPairs, careerFixtureCoverage, sortedWorldTable } from './src/lib/clubManager';
    export { leagueSizeFor, ledgerLeague } from './src/lib/soccerCareerLeague';
    export { frenchOrder } from './src/data/ligue1Seasons';
    export { historicalLigue1Members } from './src/lib/soccerCareerHistoricalLigue1';
    export { shortSeasonFor } from './src/lib/ligue1ShortSeason';
    export { clubKeyOf } from './src/data/clubRivalries';
  ` },
  platform: 'node', bundle: true, write: false, format: 'esm', logLevel: 'error',
});
const cm = await import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64'));
const read = path => JSON.parse(readFileSync(path, 'utf8'));
const records = read('scripts/data/leagueSeasons/ligue-1.json').seasons.filter(r => r.startYear >= 2005);
const games = read('src/test/fixtures/french2019.json');
const alternates = new Map(Object.entries({
  'saint-etienne': 'Saint-Étienne', 'ajaccio-ac': 'AC Ajaccio', 'arles-avignon': 'Arles-Avignon',
  'gazelec-ajaccio': 'GFC Ajaccio', reims: 'Reims', nimes: 'Nîmes',
}));
const label = row => row.canon || alternates.get(row.key) || row.key[0].toUpperCase() + row.key.slice(1);
const fields = new Map();
let entrants = 0, starts = 0, fixtures = 0;
for (const [i, row] of records.entries()) {
  const year = 2005 + i;
  assert.equal(row.startYear, year);
  assert.equal(row.verified, true);
  assert.equal(row.agreement.rsssfVsLfp, true);
  assert.equal(row.size, year < 2023 ? 20 : 18);
  assert.equal(cm.leagueSizeFor('Ligue 1', year), row.size);
  const ledger = cm.ledgerLeague('Ligue 1', year);
  assert.equal(ledger.size, row.size);
  const members = row.clubs.map(label);
  assert.equal(members.length, row.size);
  assert.deepEqual(cm.frenchOrder[year], members);
  for (const club of members) {
    assert.deepEqual(cm.historicalLigue1Members(year, club), [...members].sort());
  }
  assert.equal(new Set(members.map(cm.clubKeyOf)).size, row.size);
  assert.deepEqual(row.clubs.map(c => c.pos), members.map((_, j) => j + 1));
  assert.deepEqual(row.clubs.map(r => r.canon).filter(Boolean), ledger.clubs);
  assert.equal(ledger.others.length + ledger.clubs.length, row.size);
  const lost = row.clubs.filter(c => !c.canon).map(c => c.key);
  const short = { 'ajaccio-ac': 'ajaccio', 'gazelec-ajaccio': 'gazelec ajaccio' };
  for (const id of lost) {
    const key = short[id] || id.replaceAll('-', ' ');
    assert.equal(ledger.others.filter(options => options.split('|').some(o =>
      (' ' + o + ' ').includes(' ' + key + ' '))).length, 1, year + ': ' + key);
  }
  fields.set(year, members);
  if ([2005, 2010, 2015, 2020].includes(year)) {
    const id = 'era' + year;
    await cm.ensureEraRosters(id);
    const actual = cm.eraLeaguesFor(id).find(l => l.id === 'ligue1' + year);
    assert.deepEqual(actual.clubs.map(cm.clubKeyOf).sort(), [...members].map(cm.clubKeyOf).sort(), id);
    starts += actual.clubs.length;
  }
  fixtures += year === 2019 ? games.length : row.size * (row.size - 1);
  entrants += members.length;
}
assert.equal(fields.size, 21);
assert.equal(entrants, 414);
assert.equal(starts, 80);
assert.equal(fixtures, 7657);
const leaving = (a, b) => fields.get(a).filter(club => !fields.get(b).includes(club)).sort();
assert.deepEqual(leaving(2022, 2023), ['AC Ajaccio', 'Angers', 'Auxerre', 'Troyes']);
assert.deepEqual(leaving(2023, 2022), ['Le Havre', 'Metz']);
assert.deepEqual(leaving(2019, 2020), ['Amiens', 'Toulouse']);
assert.deepEqual(leaving(2020, 2019), ['Lens', 'Lorient']);
const teams = fields.get(2019);
const ordered = [...teams].sort();
for (const club of teams) {
  const blocks = cm.shortSeasonFor(club);
  assert.equal(blocks.length, ['PSG', 'Strasbourg'].includes(club) ? 27 : 28);
  for (const week of blocks) assert.equal(week.filter(f => f.pair.includes(ordered.indexOf(club))).length, 1);
  assert.deepEqual(blocks.flat().map(({date, sourceRound, pair}) =>
    [date, sourceRound, ...pair.map(index => ordered[index])]), games.map(row => row.slice(0, 4)));
}
const standings = new Map(teams.map(club => [club, { club, played: 0, points: 0, gf: 0, ga: 0 }]));
const days = new Set(), rounds = new Set(), pairs = new Set();
assert.equal(games.length, 279);
for (const [i, [date, round, home, away, hg, ag]] of games.entries()) {
  assert.equal(new Date(date).toISOString().slice(0, 10), date);
  assert.ok(!i || date >= games[i - 1][0]);
  assert.ok(Number.isInteger(round) && round >= 1 && round <= 28);
  assert.notEqual(home, away);
  assert.ok(!pairs.has(home + '|' + away));
  pairs.add(home + '|' + away);
  for (const [club, gf, ga] of [[home, hg, ag], [away, ag, hg]]) {
    assert.ok(!days.has(date + '|' + club) && !rounds.has(round + '|' + club));
    days.add(date + '|' + club);
    rounds.add(round + '|' + club);
    assert.ok(Number.isInteger(gf) && gf >= 0);
    const r = standings.get(club);
    r.played++;
    r.points += gf > ga ? 3 : gf === ga ? 1 : 0;
    r.gf += gf;
    r.ga += ga;
  }
}
assert.deepEqual(games.filter(([day]) => day === '2020-01-15').map(([, round]) => round), [12, 15, 16]);
assert.ok(!pairs.has('Strasbourg|PSG') && pairs.has('PSG|Strasbourg'));
assert.equal(games.at(-1)[0], '2020-03-08');
for (const [i, club] of teams.entries()) {
  const row = standings.get(club);
  assert.equal(row.played, ['PSG', 'Strasbourg'].includes(club) ? 27 : 28);
  if (i) {
    const previous = standings.get(teams[i - 1]);
    assert.ok(previous.points * row.played >= row.points * previous.played);
  }
}
assert.deepEqual(standings.get('PSG'), { club: 'PSG', played: 27, points: 68, gf: 75, ga: 24 });
assert.deepEqual(standings.get('Strasbourg'), { club: 'Strasbourg', played: 27, points: 38, gf: 32, ga: 32 });
assert.deepEqual(teams.slice(4, 6), ['Nice', 'Reims']);
assert.equal(standings.get('Nice').points, 41);
assert.equal(standings.get('Reims').points, 41);
assert.deepEqual(games.filter(([, , h, a]) => [h, a].every(team => ['Nice', 'Reims'].includes(team)))
  .map(row => row.slice(2)), [['Nice', 'Reims', 2, 0], ['Reims', 'Nice', 1, 1]]);
assert.equal(teams[9], 'Strasbourg');
assert.equal(teams[10], 'Angers');
assert.equal(standings.get('Angers').points, 39);
assert.deepEqual(fields.get(2025).slice(8, 10), ['Toulouse', 'Lorient']);
console.log({ seasons: fields.size, entrants, starts, fixtures, reconstructed: games.length });

const resultPairs = Object.fromEntries(games.map(([, , h, a, hg, ag]) => [h + '|' + a, [hg, ag]]));
const rows = ordered.map(club => ({ club, w: 0, d: 0, l: 0, pts: 0, gf: 0, ga: 0 }));
for (const [, , h, a, hg, ag] of games) {
  for (const [club, gf, ga] of [[h, hg, ag], [a, ag, hg]]) {
    const row = rows.find(r => r.club === club);
    row[gf > ga ? 'w' : gf < ga ? 'l' : 'd']++;
    row.pts += gf > ga ? 3 : gf === ga ? 1 : 0;
    row.gf += gf;
    row.ga += ga;
  }
}
const world = { startYear: 2015, season: 5, historicalFrenchCalendar: 1, pairResults: { ligue12015: resultPairs } };
assert.deepEqual(cm.sortedWorldTable(world, 'ligue12015', rows).map(r => r.club), teams);
const originalPairs = Array.from({ length: 29 }, (_, i) => cm.careerRoundPairs(world, i, ordered, 'ligue12015'));
assert.deepEqual(originalPairs.flat(), games.map(g => g.slice(2, 4)));
assert.equal(originalPairs[20].length, 3);
assert.equal(cm.careerRoundPairs(world, 29, ordered, 'ligue12015').length, 0);
const visitors = { ...world, clubName: 'Real Madrid', eraId: 'era2015', table: [], historicalGermanPyramid: 1,
  leagueOverrides: { ligue12015: ordered }, world: { ligue12015: { round: 29, table: rows } } };
for (const [i, club] of teams.entries()) assert.equal(cm.clubSeasonStanding(visitors, club)?.pos, i + 1, club);
const old = { ...world, historicalFrenchCalendar: undefined };
assert.equal(cm.careerRoundPairs(old, 37, ordered, 'ligue12015').length, 10);
assert.equal(cm.sortedWorldTable(old, 'ligue12015', rows)[9].club, 'Angers');

const transition = read('src/test/fixtures/frenchTransition.json');
const drawOrder = {};
for (const [source, division] of Object.entries(transition)) {
  const [year, tier] = source.split('-').map(Number);
  const names = division.map(([club]) => club);
  const size = year === 2023 && tier === 1 ? 18 : 20;
  assert.equal(new Set(names).size, size);
  assert.equal(names.length, size);
  const pairs = {};
  const table = division.map(([club, line, games], i) => {
    const [played, w, d, l, gf, ga, pts, adjustment] = line;
    assert.equal(played, (size - 1) * 2);
    assert.equal(games.length, size);
    assert.equal(games[i], null);
    const scores = [];
    for (let j = 0; j < size; j++) {
      if (i === j) continue;
      pairs[club + '|' + names[j]] = games[j];
      scores.push(games[j], [...division[j][2][i]].reverse());
    }
    assert.equal(w, scores.filter(([h, a]) => h > a).length);
    assert.equal(d, scores.filter(([h, a]) => h === a).length);
    assert.equal(l, scores.filter(([h, a]) => h < a).length);
    assert.equal(gf, scores.reduce((sum, [h]) => sum + h, 0));
    assert.equal(ga, scores.reduce((sum, [, a]) => sum + a, 0));
    assert.equal(pts, 3 * w + d + adjustment);
    return { club, w, d, l, gf, ga, pts };
  });
  assert.equal(Object.keys(pairs).length, size * (size - 1));
  drawOrder[source] = names;
  if (tier === 1) {
    assert.deepEqual(names, fields.get(year));
    const edition = { ...world, season: year - 2014, pairResults: { ligue12015: pairs } };
    const input = [...table].reverse();
    assert.deepEqual(cm.sortedWorldTable(edition, 'ligue12015', input).map(r => r.club), names);
    if (year === 2023) {
      assert.deepEqual(names.slice(15, 17), ['Metz', 'Lorient']);
      assert.equal(table[15].pts, 29);
      assert.equal(table[16].pts, 29);
      assert.equal(table[15].gf - table[15].ga, -23);
      assert.equal(table[16].gf - table[16].ga, -23);
      assert.deepEqual(pairs['Metz|Lorient'], [1, 2]);
      assert.deepEqual(pairs['Lorient|Metz'], [2, 3]);
      assert.equal(cm.sortedWorldTable({ ...edition, historicalFrenchCalendar: undefined }, 'ligue12015', input)[15].club, 'Lorient');
    }
  }
}
const down = drawOrder['2022-1'].slice(16);
const up = drawOrder['2022-2'].slice(0, 2);
assert.deepEqual([...drawOrder['2022-1'].slice(0, 16), ...up].sort(), [...drawOrder['2023-1']].sort());
assert.ok(down.every(club => drawOrder['2023-2'].includes(club)));
assert.ok(drawOrder['2023-2'].every(club => !drawOrder['2023-1'].includes(club)));
assert.deepEqual(up, ['Le Havre', 'Metz']);
assert.deepEqual(down, ['Auxerre', 'AC Ajaccio', 'Troyes', 'Angers']);
const overlap = {
  2005: ['Bordeaux', 'Metz', 'Saint-Étienne', 'Sochaux'],
  2010: ['Bordeaux', 'Caen', 'Saint-Étienne', 'Sochaux', 'Valenciennes'],
  2015: ['Bastia', 'Bordeaux', 'Caen', 'Guingamp', 'Saint-Étienne'],
  2020: ['Bordeaux', 'Dijon', 'Metz', 'Nîmes', 'Saint-Étienne'],
};
for (const [year, expected] of Object.entries(overlap)) {
  const top = cm.eraLeaguesFor('era' + year).find(l => l.id === 'ligue1' + year).clubs.map(cm.clubKeyOf);
  const sameClub = name => top.includes(cm.clubKeyOf(name));
  assert.deepEqual(drawOrder['2022-2'].filter(sameClub).sort(), expected);
  const original = cm.eraLeaguesFor('era' + year).find(l => l.id === 'ligue1' + year).clubs;
  const linked = cm.frenchOpening(original);
  assert.deepEqual(linked.top, original);
  assert.equal(new Set([...linked.top, ...linked.second].map(cm.clubKeyOf)).size, 40);
  assert.deepEqual(linked.second.filter(c => !drawOrder['2022-1'].includes(c)), drawOrder['2022-2'].filter(c => !sameClub(c)).sort());
  assert.deepEqual(linked.second.filter(c => drawOrder['2022-1'].includes(c)),
    drawOrder['2022-1'].filter(c => !sameClub(c)).sort().slice(0, expected.length));
  assert.deepEqual(up.filter(sameClub), ['2005', '2020'].includes(year) ? ['Metz'] : []);
  assert.ok(drawOrder['2022-1'].filter(club => !sameClub(club)).length >= expected.length);
}
console.log('2022/23 and 2023/24, both divisions', { down, up, fixtures: 1446, overlaps: Object.values(overlap).map(v => v.length) });

function reload(state) {
  const raw = JSON.stringify(cm.trimCareer(state));
  const next = cm.loadCareer(raw);
  assert.ok(next, 'Could not load ' + state.clubName + ' week ' + state.week);
  const saved = JSON.parse(raw);
  for (const key of ['table', 'pairResults', 'calendar', 'leagueClubs', 'week', 'historicalFrenchCalendar', 'historicalFrenchPyramid', 'historicalFrenchPlayoffs', 'frenchPlayoffs', 'leagueOverrides']) {
    assert.deepEqual(next[key], saved[key], key);
  }
  return next;
}

async function manager(club) {
  const id = 'ligue12015';
  const random = Math.random;
  try {
    Math.random = cm.keyedRng('2019 fixtures|' + club);
    let s = cm.turnOnNoSack(cm.startCareer(club, 'era2015', undefined, undefined, undefined, undefined, {
      historicalFrenchCalendar: 1, historicalSpanishTable: 1, historicalGermanTier: 1,
      historicalGermanPyramid: 1, historicalGermanSeasons: 1, historicalMatchdayCover: 1,
      historicalAcademyIds: 1, historicalWorldScoring: 1, historicalEuropeanLists: 1,
      historicUclField: true, europeanSeasonRules: true, europeanAccess: 2, europeanKnockoutRules: 1,
      europeanVisitorScorers: 1, marketFit: true, inSeasonRatings: true, worldRatingTiming: true,
    }));
    const domestic = [];
    for (let year = 2015; year <= 2020; year++) {
      s = reload(cm.openTrainingYear(cm.beginLeagueCoachSeason({ ...s, worldRatingSeason: s.season })));
      assert.equal(s.historicalFrenchCalendar, 1);
      assert.equal(cm.worldYear(s), year);
      const mine = !s.world[id];
      const entries = s.calendar.filter(e => e.type === 'league');
      const short = year === 2019;
      if (mine) {
        assert.equal(entries.length, short ? 29 : 38);
        if (short) {
          assert.match(cm.careerFixtureCoverage(s).label, /Clubs in your save/);
          const target = s.boardObjectives.find(item => ['goals', 'defence', 'points'].includes(item.id));
          const ordinary = cm.buildBoardObjectives(club, s.uclGroup !== null, 20, s.eraId).find(item => item.id === target.id);
          const quota = target.id === 'points' ? s.boardObjectives.find(item => item.id === 'league').target : null;
          const base = quota ? (quota === 1 ? 80 : quota <= 4 ? 68 : quota <= 6 ? 60 : quota <= 10 ? 50 : 40) : ordinary.target;
          assert.equal(target.target, Math.round(base * (club === 'PSG' ? 27 : 28) / 38));
          assert.equal(entries.filter(e => cm.fixtureFor(s, e)).length, club === 'PSG' ? 27 : 28);
          assert.equal(s.calendar.slice(0, s.calendar.findIndex(e => e.type === 'window')).filter(e => e.type === 'league').length, 19);
          assert.equal(cm.loadCareer(JSON.stringify({ ...s, calendar: s.calendar.filter(e => e !== entries[20]) })), null);
        }
      }
      for (const p of s.squad.filter(p => p.contractYears === 1 && !p.onLoan)) s = cm.renewContract(s, p.id) ?? s;
      let reopened = false;
      while (s.week < s.calendar.length) {
        const prior = s.week;
        const before = s;
        const result = cm.playNextEntry(s, { skipHalftime: true, noCoach: true });
        s = result.state;
        assert.ok(s.week > prior, 'Stalled in ' + year + ' week ' + prior + ' ' + result.blocked);
        if (short && mine && before.calendar.slice(prior, s.week).some(e => e.type === 'league' && e.round === 20)) {
          s = reload(s);
          const through = s.calendar.slice(0, s.week).filter(e => e.type === 'league').length;
          const expected = originalPairs.slice(0, through).flat().length;
          assert.ok(expected >= 200);
          assert.equal(Object.keys(s.pairResults[id]).length, expected);
          for (const [home, away] of cm.careerRoundPairs(s, 20)) assert.ok(s.pairResults[id][home + '|' + away]);
          reopened = true;
          if (process.argv.includes('--browser') && club === 'PSG') {
            Math.random = random;
            const { frenchSeasonBrowser } = await import('./frenchSeasonBrowser.mjs');
            await frenchSeasonBrowser(cm.SAVE_KEY, JSON.stringify(cm.trimCareer(s)));
            return;
          }
        }
      }
      s = reload(s);
      const table = mine ? s.table : s.world[id].table;
      const total = key => table.reduce((sum, r) => sum + r[key], 0);
      assert.equal(total('w'), total('l'));
      assert.equal(total('gf'), total('ga'));
      assert.equal(total('w') + total('d') / 2, short ? 279 : 380);
      if (!mine) assert.equal(s.world[id].round, short ? 29 : 38);
      const played = table.map(r => r.w + r.d + r.l);
      assert.deepEqual(played.sort(), short ? [27, 27, ...Array(18).fill(28)] : Array(20).fill(38));
      const paris = table.find(r => r.club === 'PSG');
      domestic.push(paris.w + paris.d + paris.l);
      const sorted = cm.sortedWorldTable(s, id, table);
      if (short) {
        if (mine) assert.ok(reopened);
        assert.equal(s.frenchPlayoffs, undefined);
        const mapped = Array.from({ length: 29 }, (_, i) => cm.careerRoundPairs(s, i, table.map(r => r.club), id)).flat();
        assert.equal(Object.keys(s.pairResults[id]).length, 279);
        assert.equal(new Set(mapped.map(pair => pair.join('|'))).size, 279);
        for (const pair of mapped) assert.ok(s.pairResults[id][pair.join('|')]);
        for (const [i, r] of sorted.entries()) {
          assert.equal(cm.clubSeasonStanding(s, r.club)?.pos, i + 1, r.club + ' job profile');
          assert.equal(r.pts, r.w * 3 + r.d);
          const prev = sorted[i - 1];
          if (prev) assert.ok(prev.pts * (r.w + r.d + r.l) >= r.pts * (prev.w + prev.d + prev.l));
        }
      }
      const result = cm.finishSeason(s);
      if (mine) assert.equal(result.summary.position, sorted.findIndex(r => r.club === club) + 1);
      if (year !== 2020) s = cm.startNextSeason(reload(result.state));
    }
    assert.deepEqual(domestic, [38, 38, 38, 38, 27, 38]);
    console.log(club, 'six seasons, PSG league appearances', domestic);
  } finally { Math.random = random; }
}

if (process.argv.includes('--compare')) {
  const { compare } = await import('./frenchMovement.mjs');
  try { await compare(cm, reload); }
  catch (e) {
    console.error(e.message.slice(0, 400), e.stack.split('\n').filter(l => l.includes('file:///')).slice(-4));
    process.exitCode = 1;
  }
}

if (process.argv.includes('--international-move')) {
  const { internationalMove } = await import('./internationalMove.mjs');
  try { await internationalMove(cm, reload); }
  catch (e) {
    console.error(e.message.slice(0, 500), e.stack.split('\n').filter(l => l.includes('file:///')).slice(-6));
    process.exitCode = 1;
  }
}

if (process.argv.includes('--barrage')) {
  const { barrage } = await import('./frenchPlayoffCareer.mjs');
  try { await barrage(cm, reload); }
  catch (e) {
    console.error(e.message.slice(0, 400), e.stack.split('\n').filter(l => l.includes('file:///')).slice(-5));
    process.exitCode = 1;
  }
}

if (process.argv.includes('--movement')) {
  const { movement } = await import('./frenchMovement.mjs');
  try { await movement(cm, reload); }
  catch (e) {
    console.error(e.message.slice(0, 400), e.stack.split('\n').filter(l => l.includes('file:///')).slice(-4));
    process.exitCode = 1;
  }
}

if (process.argv.includes('--career') || process.argv.includes('--browser')) {
  for (const club of process.argv.includes('--browser') ? ['PSG'] : ['PSG', 'Angers', 'Real Madrid']) {
    try { await manager(club); }
    catch (error) {
      console.error(club, error.message.slice(0, 450), error.stack.split('\n').filter(l => l.includes('file:///')).slice(-4));
      process.exitCode = 1;
      break;
    }
  }
}
