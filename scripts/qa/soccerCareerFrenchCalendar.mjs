// Read the score-free dates from french2020.py or the edition script followed by its year switch.
// Use french2018.py with --2003, --2004, --2005, --2006, --2007, --2008, --2009, --2010, --2011, --2012, --2013, --2014, --2015, --2016, --2017 or without a switch for 2018/19.
// All scores below come from the player's simulation, even for the replay.
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { game, clubs, seed } from './soccerCareerSerieA.mjs';

const reference = JSON.parse(readFileSync(process.argv[2], 'utf8'));
const leMans = process.argv.includes('--2003');
const istres = process.argv.includes('--2004');
const frozen = process.argv.includes('--2005');
const toulouse = process.argv.includes('--2006');
const lens = process.argv.includes('--2007');
const girondins = process.argv.includes('--2008');
const om = process.argv.includes('--2009');
const lille = process.argv.includes('--2010');
const montpellier = process.argv.includes('--2011');
const ajaccio = process.argv.includes('--2012');
const bastia = process.argv.includes('--2013');
const evian = process.argv.includes('--2014');
const nantes = process.argv.includes('--2015');
const monaco = process.argv.includes('--2016');
const cards = process.argv.includes('--cards');
if (cards) assert.ok(frozen || toulouse || lens || girondins || om || lille || montpellier || ajaccio || bastia || evian || nantes || monaco);
const direct = monaco && process.argv.includes('--playoff');
const early = process.argv.includes('--2017');
const dijon = process.argv.includes('--2018');
const reims = process.argv.includes('--2024');
const nice = process.argv.includes('--2025');
const smaller = nice || reims || process.argv.includes('--2023');
const rounds = smaller ? 34 : 38;
const winterBreak = process.argv.includes('--2022');
const following = process.argv.includes('--2021');
const teams = [...new Set(reference.map(m => m[2]))].sort();
assert.equal(teams.length, smaller ? 18 : 20);
assert.equal(new Set(reference.map(([, , h, a]) => h + '|' + a)).size, smaller ? 306 : 380);
const delayed = leMans ? reference.filter(([day,r]) => day === '2004-04-18' || reference.some(([d,n]) => d < day && n > r)) : istres ? reference.filter(([day, r]) => reference.some(([d, n]) => d < day && n > r)) : frozen ? reference.filter(([day, r]) => day === '2006-05-03' || reference.some(([d, n]) => d < day && n > r)) : girondins ? reference.filter(([day]) => ['2008-12-10', '2009-02-17', '2009-04-29'].includes(day)) : om ? reference.filter(([day, r]) => day === '2010-04-27' || reference.some(([d, n]) => d < day && n > r)) : early ? reference.filter(([date]) => ['2017-11-20', '2018-02-20', '2018-03-14', '2018-04-04', '2018-04-25'].includes(date)) : nice ? reference.filter(([day]) => ['2026-04-22', '2026-05-13'].includes(day)) : reims ? reference.filter(([day]) => ['2024-12-18', '2025-04-22'].includes(day)) : monaco || smaller || dijon ? reference.filter(([day, r]) => reference.some(([d, n]) => d < day && n > r)) : reference.filter(([day, r]) =>
  Date.parse(day) - Date.parse(reference.find(g => g[1] === r)[0]) > 2 * 86400000);
const moved = reference.filter(([day, r, h, a]) =>
  reference.some(([played, round, home, away]) => played < day && round > r && [home, away].some(c => c === h || c === a)));
if (leMans) {
  assert.deepEqual(reference[0], ['2003-08-01', 1, 'Lille', 'Lyon']);
  assert.deepEqual(delayed, [
    ['2004-01-21',16,'Monaco','Nice'], ['2004-01-21',16,'Montpellier','Sochaux'],
    ['2004-01-27',16,'Metz','Marseille'], ['2004-01-28',16,'Lyon','Bordeaux'],
    ['2004-02-04',18,'Montpellier','Marseille'], ['2004-04-16',26,'Guingamp','Metz'],
    ['2004-04-18',32,'Marseille','Lille'], ['2004-04-18',32,'Rennes','Bordeaux'],
  ]);
  assert.deepEqual(moved, delayed.slice(0,6));
} else if (istres) {
  assert.deepEqual(reference[0], ['2004-08-06', 1, 'Nice', 'Lyon']);
  assert.ok(reference.some(([d, n, h, a]) => d === '2005-02-01' && n === 24 && h === 'Bastia' && a === 'Lyon'));
  assert.deepEqual(delayed, [
    ['2005-03-16', 23, 'Strasbourg', 'Monaco'], ['2005-03-16', 24, 'Saint-Étienne', 'AC Ajaccio'],
    ['2005-03-16', 27, 'Sochaux', 'Metz'], ['2005-04-29', 27, 'Auxerre', 'Toulouse'],
    ['2005-05-01', 32, 'Monaco', 'Lille'],
  ]);
  assert.deepEqual(moved, delayed);
} else if (frozen) {
  assert.deepEqual(reference[0], ['2005-07-29', 1, 'PSG', 'Metz']);
  assert.deepEqual(delayed, [
    ['2005-11-11', 10, 'AC Ajaccio', 'Lens'],
    ['2006-02-01', 22, 'Saint-Étienne', 'Toulouse'],
    ['2006-02-08', 24, 'Strasbourg', 'PSG'],
    ['2006-02-14', 24, 'Nantes', 'Troyes'], ['2006-02-14', 24, 'Saint-Étienne', 'Nice'],
    ['2006-03-07', 25, 'Metz', 'Nancy'],
    ['2006-04-23', 24, 'Monaco', 'Lyon'], ['2006-04-23', 29, 'Sochaux', 'Bordeaux'],
    ['2006-05-03', 36, 'Auxerre', 'Marseille'], ['2006-05-03', 36, 'Rennes', 'PSG'],
  ]);
  assert.deepEqual(moved, delayed.slice(0, 8));
} else if (toulouse) {
  assert.deepEqual(delayed, [
    ['2007-01-17', 16, 'PSG', 'Toulouse'],
    ['2007-04-18', 30, 'Bordeaux', 'Nancy'], ['2007-04-18', 30, 'Lyon', 'Rennes'],
  ]);
  assert.deepEqual(moved, delayed);
} else if (lens) {
  assert.deepEqual(delayed, [
    ['2007-09-29', 3, 'Lyon', 'Lens'], ['2007-09-30', 3, 'Caen', 'Toulouse'],
    ['2007-11-28', 6, 'Lens', 'Caen'], ['2007-12-05', 6, 'Toulouse', 'Nancy'],
    ['2008-03-11', 19, 'Lens', 'Lille'], ['2008-04-02', 31, 'PSG', 'Strasbourg'],
    ['2008-04-09', 31, 'Saint-Étienne', 'Lens'],
  ]);
  assert.deepEqual(moved, delayed.filter(g => g[0] !== '2008-04-02'));
} else if (girondins) {
  assert.deepEqual(delayed, [
    ['2008-12-10', 16, 'Nice', 'Grenoble'], ['2009-02-17', 20, 'Le Mans', 'Lille'],
    ['2009-02-17', 20, 'Nancy', 'Nice'], ['2009-02-17', 20, 'Valenciennes', 'Caen'],
    ['2009-04-29', 33, 'Rennes', 'Bordeaux'],
  ]);
  assert.deepEqual(moved, delayed.slice(0, 4));
} else if (om) {
  assert.deepEqual(delayed, [
    ['2009-11-20', 10, 'Marseille', 'PSG'], ['2009-12-02', 14, 'Boulogne', 'PSG'],
    ['2009-12-10', 11, 'Lille', 'Saint-Étienne'], ['2009-12-10', 11, 'Toulouse', 'Sochaux'],
    ['2009-12-15', 11, 'Valenciennes', 'Auxerre'], ['2009-12-16', 11, 'Le Mans', 'Grenoble'],
    ['2009-12-16', 11, 'Lorient', 'Marseille'], ['2009-12-16', 11, 'Lyon', 'Boulogne'],
    ['2009-12-16', 11, 'Monaco', 'Rennes'], ['2009-12-16', 11, 'Montpellier', 'Bordeaux'],
    ['2009-12-16', 11, 'Nancy', 'Nice'], ['2009-12-16', 11, 'PSG', 'Lens'],
    ['2010-01-13', 15, 'Monaco', 'Montpellier'], ['2010-01-13', 18, 'Boulogne', 'Sochaux'],
    ['2010-03-10', 25, 'Bordeaux', 'Auxerre'], ['2010-04-07', 14, 'Marseille', 'Sochaux'],
    ['2010-04-14', 26, 'Le Mans', 'Bordeaux'], ['2010-04-14', 30, 'Sochaux', 'Marseille'],
    ['2010-04-27', 35, 'Grenoble', 'PSG'], ['2010-04-27', 35, 'Monaco', 'Le Mans'],
    ['2010-04-28', 30, 'Valenciennes', 'Bordeaux'], ['2010-05-12', 34, 'Lyon', 'Monaco'],
  ]);
  assert.deepEqual(moved, delayed.filter(g => g[0] !== '2010-04-27'));
} else if (lille) {
  assert.deepEqual(delayed, [
    ['2010-08-17', 2, 'Monaco', 'Montpellier'], ['2010-11-02', 11, 'Monaco', 'Bordeaux'],
    ['2010-11-30', 15, 'Brest', 'Lens'], ['2010-12-01', 11, 'Marseille', 'Rennes'],
    ['2010-12-01', 13, 'Valenciennes', 'Saint-Étienne'], ['2011-01-19', 18, 'Lille', 'Nancy'],
    ['2011-01-22', 18, 'Lens', 'Caen'], ['2011-04-27', 32, 'Lyon', 'Montpellier'],
    ['2011-04-27', 32, 'Marseille', 'Nice'], ['2011-05-18', 36, 'Bordeaux', 'PSG'],
    ['2011-05-18', 36, 'Lille', 'Sochaux'],
  ]);
  assert.deepEqual(moved, delayed.slice(3, 7));
} else if (montpellier) {
  assert.deepEqual(delayed, [
    ['2012-02-22', 22, 'Caen', 'Auxerre'], ['2012-02-22', 22, 'Saint-Étienne', 'Lorient'],
    ['2012-02-22', 22, 'Sochaux', 'Lille'], ['2012-03-06', 23, 'Evian', 'Marseille'],
    ['2012-04-11', 30, 'Marseille', 'Montpellier'], ['2012-04-18', 32, 'Marseille', 'Caen'],
    ['2012-04-18', 32, 'Toulouse', 'Lyon'], ['2012-05-10', 34, 'Evian', 'Lyon'],
  ]);
  assert.deepEqual(moved, delayed.filter(g => g[1] !== 32));
} else if (ajaccio) {
  assert.deepEqual(delayed, [
    ['2012-11-07', 10, 'Sochaux', 'Evian'], ['2012-11-28', 10, 'Marseille', 'Lyon'],
    ['2013-04-24', 33, 'Rennes', 'Troyes'], ['2013-04-24', 33, 'Saint-Étienne', 'AC Ajaccio'],
  ]);
  assert.deepEqual(moved, delayed.slice(0, 2));
} else if (bastia) {
  assert.deepEqual(delayed, [
    ['2014-01-08', 17, 'Saint-Étienne', 'Evian'],
    ['2014-01-29', 21, 'Marseille', 'Valenciennes'],
    ['2014-02-11', 22, 'Toulouse', 'Bastia'],
    ['2014-02-25', 24, 'Bordeaux', 'Lorient'],
    ['2014-04-23', 34, 'PSG', 'Evian'],
    ['2014-04-23', 34, 'Toulouse', 'Lyon'],
    ['2014-05-07', 36, 'Monaco', 'Guingamp'],
    ['2014-05-07', 36, 'PSG', 'Rennes'],
  ]);
  assert.deepEqual(moved, delayed.slice(0, 4));
} else if (evian) {
  assert.deepEqual(moved.map(g => g[1]), [14, 26, 25, 32]);
  assert.deepEqual(delayed, [...moved.slice(0, 3), ['2015-04-15', 32, 'Lyon', 'Bastia'], moved[3]]);
  assert.equal(delayed.filter(g => g.includes('Evian')).length, 2);
} else if (nantes) {
  assert.deepEqual(moved.map(g => g[1]), [7, 9, 27, 28, 35]);
  assert.deepEqual(delayed, [...moved.slice(0, 4), ['2016-04-27', 35, 'Lille', 'Angers'], moved[4]]);
  assert.equal(delayed.filter(g => g.includes('Nantes')).length, 3);
} else if (monaco) {
  assert.deepEqual(delayed, moved);
  assert.deepEqual(delayed.map(g => g[1]), [17, 21, 24, 16, 31, 31]);
} else if (early) {
  assert.deepEqual(delayed.map(g => g[1]), [8, 24, 31, 31, 33]);
  assert.deepEqual(moved.map(g => g[1]), [8, 24, 30, 30, 33]);
} else if (dijon) {
  assert.equal(moved.length, 17);
  assert.deepEqual(delayed, moved);
  assert.deepEqual(moved.filter(g => g[0] === '2019-01-16').map(g => g[1]), [17, 17, 17, 17, 18]);
  assert.deepEqual(moved.filter(g => g.includes('PSG')).map(g => g[0]), ['2019-02-20', '2019-03-12', '2019-04-17']);
} else if (nice) {
  assert.deepEqual(delayed, [
    ['2026-04-22', 26, 'PSG', 'Nantes'], ['2026-05-13', 29, 'Brest', 'Strasbourg'], ['2026-05-13', 29, 'Lens', 'PSG'],
  ]);
  assert.deepEqual(moved, delayed);
} else if (reims) {
  assert.deepEqual(moved, [['2025-04-22', 29, 'Nantes', 'PSG']]);
  assert.deepEqual(delayed, [['2024-12-18', 16, 'Monaco', 'PSG'], ...moved]);
} else if (smaller) {
  assert.equal(moved.length, 8);
  assert.deepEqual(delayed, moved);
  assert.deepEqual(moved.map(row => row[1]), [8, 10, 12, 29, 29, 29, 32, 32]);
} else if (winterBreak) {
  assert.deepEqual(moved, [['2022-09-07', 2, 'Lorient', 'Lyon']]);
  assert.deepEqual(delayed, [...moved, ['2023-05-02', 33, 'Toulouse', 'Lens'], ['2023-05-03', 33, 'Brest', 'Nantes']]);
} else if (following) {
  assert.equal(moved.length, 6);
  assert.equal(delayed.length, 8);
  assert.deepEqual(delayed.filter(g => !moved.includes(g)), [
    ['2022-05-11', 36, 'Nantes', 'Rennes'], ['2022-05-11', 36, 'Nice', 'Saint-Étienne'],
  ]);
} else {
  assert.equal(moved.length, 9);
  assert.equal(delayed.length, 10);
  assert.deepEqual(delayed.filter(g => !moved.includes(g)), [['2020-09-10', 2, 'Lens', 'PSG']]);
}

function adjustment(team, date) {
  if (ajaccio && team === 'AC Ajaccio') return 2;
  if (!nice && !reims && smaller && team === 'Montpellier' && date >= '2023-10-25') return 1;
  if (!following) return 0;
  if (team === 'Nice' && date >= '2021-09-08') return 1;
  if (team === 'Lyon' && date >= '2021-12-08') return 1;
  return 0;
}

// Feed the observed scores only into the read-only table projection.
// They must never supply a career with goals or points.
if (monaco || nantes || evian || bastia || ajaccio || montpellier || lille || om || girondins || lens || toulouse || frozen || istres || leMans) {
  const archive = JSON.parse(readFileSync(process.argv[process.argv.indexOf(leMans ? '--2003' : istres ? '--2004' : frozen ? '--2005' : toulouse ? '--2006' : lens ? '--2007' : girondins ? '--2008' : om ? '--2009' : lille ? '--2010' : montpellier ? '--2011' : ajaccio ? '--2012' : bastia ? '--2013' : evian ? '--2014' : nantes ? '--2015' : '--2016') + 1], 'utf8'));
  const index = new Map(archive.map(([name], i) => [name, i]));
  assert.deepEqual([...index.keys()].sort(), teams);
  for (const club of teams) {
    const ledger = game.openPlayedLeague({ league: 'Ligue 1', year: leMans ? 2003 : istres ? 2004 : frozen ? 2005 : toulouse ? 2006 : lens ? 2007 : girondins ? 2008 : om ? 2009 : lille ? 2010 : montpellier ? 2011 : ajaccio ? 2012 : bastia ? 2013 : evian ? 2014 : nantes ? 2015 : 2016, club, seed: 35, frenchCalendar: 'ligue-1-v1',
      ...(cards && { frenchDiscipline: 1 }),
      members: teams.map(name => ({ club: name, strength: 61 })),
      player: { position: 'ST', goalShare: 0, assistShare: 0, appearances: Array(38).fill(null) } });
    const draw = game.playedLeagueView(ledger);
    const results = draw.rounds.map(round => round.matches.map(({ home, away }) =>
      archive[index.get(home)][2][index.get(away)]));
    const table = game.replayFrenchTable(ledger, results, toulouse ? 'Nantes-Toulouse' : bastia ? 'Nantes-Bastia' : monaco ? 'Bastia-Lyon' : undefined);
    assert.ok(table.every(t => !t.discipline));
    assert.deepEqual(table.map(t => [t.club, [t.played, t.wins, t.draws, t.losses, t.goalsFor, t.goalsAgainst, t.points, t.openingDeduction ? -t.openingDeduction : 0]]),
      archive.map(([name, row]) => [name, row]));
    if (toulouse) {
      const normal = game.replayFrenchTable(ledger, results);
      assert.equal(normal.find(t => t.club === 'Toulouse').points, 56);
      assert.equal(normal.find(t => t.club === 'Nantes').points, 35);
      assert.deepEqual(table.slice(2, 7).map(t => t.club), ['Toulouse', 'Rennes', 'Lens', 'Bordeaux', 'Sochaux']);
      for (const score of [[0, 3], [1, 1]]) {
        const invalid = draw.rounds.map((r, i) => r.matches.map((g, j) =>
          g.home === 'Nantes' && g.away === 'Toulouse' ? score : results[i][j]));
        assert.equal(game.replayFrenchTable(ledger, invalid, 'Nantes-Toulouse'), null);
      }
    } else assert.equal(game.replayFrenchTable(ledger, results, 'Nantes-Toulouse'), null);
    if (bastia) {
      const normal = game.replayFrenchTable(ledger, results);
      assert.equal(normal.find(t => t.club === 'Nantes').points, 47);
      assert.equal(normal.find(t => t.club === 'Bastia').points, 47);
      assert.equal(table.find(t => t.club === 'Nantes').points, 46);
      assert.equal(table.find(t => t.club === 'Bastia').points, 49);
      for (const score of [[2, 0], [0, 3]]) {
        const invalid = draw.rounds.map((r, i) => r.matches.map((g, j) =>
          g.home === 'Nantes' && g.away === 'Bastia' ? score : results[i][j]));
        assert.equal(game.replayFrenchTable(ledger, invalid, 'Nantes-Bastia'), null);
      }
    } else assert.equal(game.replayFrenchTable(ledger, results, 'Nantes-Bastia'), null);
    if (leMans || istres || frozen || toulouse || lens || girondins || om || lille || montpellier || ajaccio || bastia || evian || nantes) {
      assert.equal(game.replayFrenchTable(ledger, results, 'Bastia-Lyon'), null);
      assert.deepEqual(game.playedLeagueView(ledger), draw);
      assert.deepEqual(ledger.rounds, []);
      continue;
    }
    const normal = game.replayFrenchTable(ledger, results);
    assert.equal(normal.find(t => t.club === 'Lyon').points, 65);
    assert.equal(normal.find(t => t.club === 'Bastia').points, 35);
    const inflated = draw.rounds.map((r, i) => r.matches.map((g, j) =>
      g.home === 'Bastia' && g.away === 'Lyon' ? [0, 3] : results[i][j]));
    assert.equal(game.replayFrenchTable(ledger, inflated, 'Bastia-Lyon'), null);
    assert.deepEqual(game.playedLeagueView(ledger), draw);
    assert.deepEqual(ledger.rounds, []);
  }
  console.log('All 20 projections matched 20 final records each.', toulouse ? 'Checked 20 regular draws and rejected 40 false Nantes awards.' : bastia ? 'Rejected 40 invalid Nantes scores and 20 wrong rulings.' : leMans || istres || frozen || toulouse || lens || girondins || om || lille || montpellier || ajaccio || evian || nantes ? 'Rejected 20 out-of-season rulings.' : 'Rejected 20 inflated Lyon scores.');
}

const stats = { pace: 81, shooting: 84, passing: 82, dribbling: 84, defending: 64, physical: 79, reflexes: 61 };
const record = g => [g.date, g.sourceRound, g.home, g.away];
let reads = 0, live = 0, calls = 0, decisions = 0, scheduled = 0;
const reload = state => {
  const next = game.parseSoccerCareerSave(game.serializeSoccerCareerSave(state, 1));
  assert.ok(game.isSoccerCareerSave(next));
  reads++;
  return next;
};
for (const team of teams) {
  seed(2311597295);
  let state = game.initCareer('Jo Fields', 'France', 'ST', leMans || istres || frozen || toulouse || lens || girondins || om || lille || montpellier ? '2000s' : smaller || winterBreak ? '2020s' : '2010s', stats, 81, leMans ? 2001 : istres ? 2002 : frozen ? 2003 : toulouse ? 2004 : lens ? 2005 : girondins ? 2006 : om ? 2007 : lille ? 2008 : montpellier ? 2009 : ajaccio ? 2010 : bastia ? 2011 : evian ? 2012 : nantes ? 2013 : monaco ? 2014 : early ? 2015 : dijon ? 2016 : nice ? 2023 : reims ? 2022 : smaller ? 2021 : winterBreak ? 2020 : following ? 2019 : 2018, clubs,
    null, 88, null, null, team, undefined, leMans ? 'from2003' : istres ? 'from2004' : true);
  state = reload({ ...state, historicalLeagueFields: 1, historicalLigue1: 1, ...(cards && { frenchDiscipline: 1 }), ...(direct && { frenchSurvival2016: 1 }), ...(leMans ? { frenchCalendar2003: 1 } : istres ? { frenchCalendar2004: 1 } : frozen ? { frenchCalendar2005: 1 } : toulouse ? { frenchCalendar2006: 1 } : lens ? { frenchCalendar2007: 1 } : girondins ? { frenchCalendar2008: 1 } : om ? { frenchCalendar2009: 1 } : lille ? { frenchCalendar2010: 1 } : montpellier ? { frenchCalendar2011: 1 } : ajaccio ? { frenchCalendar2012: 1 } : bastia ? { frenchCalendar2013: 1 } : evian ? { frenchCalendar2014: 1 } : nantes ? { frenchCalendar2015: 1 } : monaco ? { frenchCalendar2016: 1 } : early ? { frenchCalendar2017: 1 } : dijon ? { frenchCalendar2018: 1, frenchSurvival2018: 1 } : nice ? { frenchCalendar2025: 1, frenchSurvival2025: 1 } : reims ? { frenchCalendar2024: 1, frenchSurvival2024: 1 } : smaller ? { frenchCalendar2023: 1, frenchSurvival2023: 1 } : winterBreak ? { frenchCalendar2022: 1 } : following ? { frenchCalendar2021: 1 } : { frenchCalendar2020: 1 }),
    frenchOpeningEntry: 1, europeanAccess: 2 });
  seed(12309);
  state = reload(game.advanceYouthYear(state, clubs, true));
  seed(12310);
  state = reload(game.acceptOffer(state, state.pendingOffers.find(o => o.isHomegrown)));
  seed(11422);
  state = reload(game.advanceProSeason(state, clubs, true, false, false, true));
  const view = () => game.readPendingPlayedLeague(state);
  const act = action => {
    const next = game.advanceCareerPlayedLeague(state, clubs, action);
    assert.notEqual(next, state, team + ' ' + action.kind);
    state = reload(next);
  };
  const first = view();
  assert.equal(first?.club, team, team + ' ' + state.phase);
  assert.equal(first.totalRounds, rounds);
  if (ajaccio) {
    assert.equal(first.table.at(-1).club, 'AC Ajaccio');
    assert.deepEqual(first.table.filter(t => t.points || t.pointDeductionDate).map(t => [t.points, t.pointDeductionDate]), [[-2, '2012-06-21']]);
  }
  if (leMans || istres || frozen || toulouse || lens || girondins || om || lille || montpellier) assert.ok(first.table.every(t => !t.points && !t.pointDeductionDate));
  if (leMans || istres || frozen || toulouse || lens || girondins || om || lille || montpellier || ajaccio || bastia || evian || nantes) {
    assert.equal(first.year, leMans ? 2003 : istres ? 2004 : frozen ? 2005 : toulouse ? 2006 : lens ? 2007 : girondins ? 2008 : om ? 2009 : lille ? 2010 : montpellier ? 2011 : ajaccio ? 2012 : bastia ? 2013 : evian ? 2014 : 2015);
    assert.equal(first.relegationPlaces, 3);
    assert.ok(!first.hasFrenchPlayoff && !first.coppa);
  }
  if (monaco) {
    assert.equal(!!first.hasFrenchPlayoff, direct);
    assert.ok(!first.frenchPlayIns && !first.frenchPlayoff && !first.survivalOffer);
  }
  if (dijon) {
    assert.equal(first.year, 2018);
    assert.equal(first.relegationPlaces, 2);
    assert.ok(first.hasFrenchPlayoff && !first.frenchPlayIns && !first.frenchPlayoff && !first.coppa);
  }
  if (smaller) {
    assert.equal(first.year, nice ? 2025 : reims ? 2024 : 2023);
    assert.equal(first.relegationPlaces, 2);
    assert.ok(first.hasFrenchPlayoff && !first.frenchPlayIns && !first.frenchPlayoff && !first.coppa);
  }
  if (winterBreak) {
    assert.equal(first.year, 2022);
    assert.equal(first.relegationPlaces, 4);
    assert.ok(!first.hasFrenchPlayoff && !first.coppa);
  }
  const all = first.rounds.flatMap(r => r.matches);
  assert.deepEqual(all.map(record), reference);
  assert.ok(all.every(g => !g.cards));
  assert.ok(first.table.every(t => cards ? t.discipline?.points === 0 : !t.discipline));
  assert.deepEqual(all.filter(g => g.rescheduled).map(record), delayed);
  assert.ok(all.every(g => g.homeGoals === null && g.awayGoals === null));
  const own = reference.filter(([, , h, a]) => h === team || a === team);
  assert.equal(new Set(own.map(g => g[1])).size, rounds);
  for (let index = 0; index < own.length; index++) {
    const [date] = own[index];
    // Monaco played in Bordeaux two days before the other nine finales.
    // The final whistle settles the remainder of the weekend for these two clubs.
    const splitFinal = leMans && index === 37 && ['Bordeaux','Monaco'].includes(team);
    if (splitFinal) {
      assert.equal(date, '2004-05-21');
      assert.deepEqual(first.rounds[index].matches.map(m => m.date), [date, ...Array(9).fill('2004-05-23')]);
    }
    const group = reference.filter(([d]) => (!index || d > own[index - 1][0]) && d <= (splitFinal ? '2004-05-23' : date));
    assert.deepEqual(first.rounds[index].matches.map(record), group);
    scheduled += group.length;
  }
  for (let turn = 0; turn < 90; turn++) {
    const v = view();
    if (v.state === 'finished') break;
    if (v.pending || v.defensePending) {
      act({ kind: v.pending ? 'goal' : 'defense', id: (v.pending ?? v.defensePending).id, choice: 'fast' });
      decisions++;
      continue;
    }
    if (v.tiebreak) {
      act({ kind: 'tiebreak', id: v.tiebreak.id });
      continue;
    }
    assert.deepEqual(record(v.nextOwn), own[v.roundsPlayed]);
    if (winterBreak && v.roundsPlayed === 15) {
      assert.equal(v.nextOwn.sourceRound, 16);
      assert.ok(['2022-12-28', '2022-12-29'].includes(v.nextOwn.date));
      // An early kickoff still hides later results on that weekend.
      const through = own[14][0];
      for (const row of v.table) {
        const count = reference.filter(([date, , h, a]) => date <= through && [h, a].includes(row.club)).length;
        assert.equal(row.played, count);
      }
      if (through === '2022-11-13') assert.ok(v.table.every(r => r.played === 15));
    }
    if (v.roundsPlayed === 0 || v.nextOwn.rescheduled || smaller && (nice ? [24, 27, 31, 33] : reims ? [14, 28, 33] : [7, 8, 33]).includes(v.roundsPlayed) || winterBreak && [14, 15, 37].includes(v.roundsPlayed)) {
      const fixture = v.nextOwn.id;
      const kickoff = { kind: 'kickoff', fixture };
      act(kickoff);
      assert.strictEqual(game.advanceCareerPlayedLeague(state, clubs, kickoff), state);
      assert.equal(view().live.fixture, fixture);
      for (let i = 0; i < 5 && view().live.stop; i++) {
        act({ kind: 'match-call', id: view().live.stop.id, choice: 'fast' });
        calls++;
      }
      const close = { kind: 'whistle', fixture };
      act(close);
      live++;
      assert.strictEqual(game.advanceCareerPlayedLeague(state, clubs, close), state);
      assert.equal(view().roundsPlayed, v.roundsPlayed + 1);
    } else act({ kind: 'round' });
    const now = view();
    const lastWeekend = leMans && now.roundsPlayed === 38 && ['Monaco','Bordeaux'].includes(team);
    const limit = lastWeekend ? '2004-05-23' : own[now.roundsPlayed - 1]?.[0];
    if (lastWeekend) {
      assert.equal(own[37][0], '2004-05-21');
      assert.equal(now.rounds[37].matches.filter(g => g.date === limit && g.homeGoals !== null).length, 9);
    }
    for (const row of now.table) {
      const loss = adjustment(row.club, limit);
      assert.equal(row.points, 3 * row.wins + row.draws - loss, team + ' through ' + limit + ' for ' + row.club);
      assert.equal(!!row.pointDeductionDate, loss > 0);
    }
    const scores = now.rounds.flatMap(r => r.matches);
    assert.ok(scores.every(m => !!m.cards === (cards && m.homeGoals !== null)));
    if (cards) {
      const discipline = new Map(teams.map(name => [name, { yellow: 0, red: 0 }]));
      for (const m of scores) {
        if (!m.cards) continue;
        for (const side of ['home', 'away']) {
          const t = discipline.get(m[side]);
          t.yellow += m.cards[side].yellow;
          t.red += m.cards[side].red;
        }
      }
      for (const t of now.table) {
        const { yellow, red } = discipline.get(t.club);
        assert.deepEqual([t.discipline.yellow, t.discipline.red, t.discipline.points], [yellow, red, yellow + 3 * red]);
      }
    }
    assert.ok(scores.every(g => (g.date <= limit) === (g.homeGoals !== null) && (g.date <= limit) === (g.awayGoals !== null)));
    assert.equal(now.table.reduce((n, row) => n + row.played, 0), 2 * reference.filter(g => g[0] <= limit).length);
  }
  const final = view();
  assert.equal(final.state, 'finished');
  if (winterBreak) {
    assert.ok(!final.frenchPlayoff && !final.survivalOffer && !final.frenchPlayIns);
    assert.equal(final.table.length - final.relegationPlaces, 16);
    assert.ok(final.table.every(r => !r.pointDeductionDate));
    assert.equal(own.at(-1)[0], '2023-06-03');
  }
  if (smaller) {
    assert.equal(final.table.length, 18);
    assert.equal(own.at(-1)[0], nice ? '2026-05-17' : reims ? '2025-05-17' : '2024-05-19');
    assert.deepEqual(final.table.filter(r => r.pointDeductionDate).map(r => r.club), nice || reims ? [] : ['Montpellier']);
    assert.equal(final.frenchPlayIns[1].winner, final.survivalOffer?.opponent ?? final.frenchPlayoff.first);
  }
  const games = final.rounds.flatMap(r => r.matches);
  for (const teamRow of final.table) {
    const results = games.filter(g => [g.home, g.away].includes(teamRow.club))
      .map(g => g.home === teamRow.club ? g.homeGoals - g.awayGoals : g.awayGoals - g.homeGoals);
    assert.equal(results.length, rounds);
    assert.equal(teamRow.played, rounds);
    assert.equal(teamRow.goalDifference, results.reduce((a, b) => a + b, 0));
    if (ajaccio || following || smaller) {
      assert.equal(teamRow.points + adjustment(teamRow.club, own.at(-1)[0]),
        results.reduce((p, gd) => p + (gd > 0 ? 3 : gd === 0 ? 1 : 0), 0));
    } else {
      assert.equal(teamRow.points, results.reduce((p, gd) => p + (gd > 0 ? 3 : gd === 0 ? 1 : 0), 0));
    }
  }
  seed(44);
  act({ kind: 'finish' });
  const row = state.seasons.at(-1);
  assert.equal(row.leagueApps, final.stats.apps);
  assert.equal(row.leagueFinish, final.ownPlace);
  const archive = game.playedLeagueView(game.readCareerPlayedLeague(row));
  if ((smaller || dijon || direct) && final.survivalOffer) {
    assert.equal(final.ownPlace, dijon || direct ? 18 : 16);
    assert.equal(archive.frenchPlayoff.first, final.survivalOffer.opponent);
    const { survivalOffer, ...season } = final;
    assert.deepEqual(archive, { ...season, frenchPlayoff: archive.frenchPlayoff });
  } else assert.deepEqual(archive, final);
  if (monaco) {
    assert.equal(!!archive.frenchPlayoff, direct);
    if (direct) {
      assert.deepEqual(archive.frenchPlayIns, []);
      assert.equal(archive.frenchPlayoff.first, 'Troyes');
      assert.equal(archive.frenchPlayoff.second, final.table[17].club);
    }
  }
  if (dijon) assert.equal(archive.frenchPlayoff.second, final.table[17].club);
  if (smaller) assert.equal(archive.frenchPlayoff.second, final.table[15].club);
  console.log(team, own[0].join(' '), 'to', own.at(-1)[0], 'place', row.leagueFinish);
}
assert.equal(scheduled, smaller ? 5508 : 7600);
if (smaller) assert.equal(live, nice ? 96 : reims ? 76 : 88);
else if (winterBreak) assert.equal(live, 86);
else if (following) assert.equal(live, 36);
else if (leMans) assert.equal(live, 36);
else if (istres) assert.equal(live, 30);
else if (frozen) assert.equal(live, 40);
else if (toulouse) assert.equal(live, 26);
else if (lens) assert.equal(live, 34);
else if (girondins) assert.equal(live, 30);
else if (om) assert.equal(live, 64);
else if (lille) assert.equal(live, 42);
else if (montpellier) assert.equal(live, 36);
else if (ajaccio) assert.equal(live, 28);
else if (bastia) assert.equal(live, 36);
else if (evian) assert.equal(live, 30);
else if (nantes) assert.equal(live, 32);
else if (monaco) assert.equal(live, 32);
else if (early) assert.equal(live, 30);
else if (dijon) assert.equal(live, 54);
else assert.equal(live, 39);
console.log(JSON.stringify({ teams: teams.length, scheduled, delayed: delayed.length, moved: moved.length, live, calls, decisions, reads }));
