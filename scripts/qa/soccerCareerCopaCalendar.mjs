// Run from the repository root. No account, network or production storage.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { game, clubs } from './soccerCareerSpanishFixture.mjs';
const archive = JSON.parse(readFileSync('src/data/spanishCareerCalendar.json', 'utf8'));
const number = day => Date.parse(day + 'T00:00:00Z') / 86400000;
const league = new Map();
for (const [year, { clubs, rounds }] of Object.entries(archive)) {
  if (+year < 2005) continue;
  for (const token of rounds.join(' ').split(' ')) {
    const month = token.slice(0, 2);
    const stamp = number([+year + (+month < 8 ? 1 : 0), month, token.slice(2, 4)].join('-'));
    for (const code of token.slice(4)) {
      const name = clubs[code.charCodeAt(0) - 97];
      if (!league.has(name)) league.set(name, new Set());
      league.get(name).add(stamp);
    }
  }
}
const count = { draws: 0, fixtures: 0, moved: 0, finals: 0, legs: 0 };
for (let year = 2019; year <= 2025; year++) {
  const strength = game.historicalLaLigaStrength(year);
  const members = game.historicalLaLigaMembers(year, 'Real Madrid').map(club => ({
    club, strength: Math.round(46 + 5 * strength(club)),
  }));
  const moved = new Map();
  for (const { club } of members) for (let seed = 0; seed < 200; seed++) {
    const input = { club, year, seedKey: [year, club, seed, 'copa'].join('|'), apps: 40, goals: 11,
      status: game.cupFor('Spain', year), clubs, includeOpening: true, recordMoments: true, won: false, chance: 0.1 };
    const run = game.drawCopaField(input, members, 2);
    if (seed === 0) {
      assert.deepEqual(game.drawCopaField(input, members, 5), run);
      assert.deepEqual(game.drawCopaField(input, members, 6), run);
      assert.deepEqual(game.drawCopaField(input, members, 7), run);
      assert.deepEqual(game.drawCopaField(input, members, 8), run);
      assert.deepEqual(game.drawCopaField(input, members, 9), run);
      assert.deepEqual(game.drawCopaField(input, members, 10), run);
    }
    const dates = game.copaCalendar(run.copa, club, run.stages[3]?.opp);
    assert.equal(dates.length, 17);
    const last = new Map();
    let through = 0;
    for (const [i, fixture] of dates.entries()) {
      const { a, b, date, movedFrom } = fixture;
      const stamp = number(date);
      if ([8, 12, 14, 16].includes(i)) through = Math.max(...last.values());
      assert.ok(stamp > through, 'A draw leaked a later round ' + JSON.stringify(fixture));
      for (const team of [a, b]) {
        assert.ok(team && a !== b);
        assert.ok(!last.has(team) || stamp - last.get(team) >= 2);
        const days = league.get(team);
        for (const day of [stamp - 1, stamp, stamp + 1]) {
          assert.ok(!days?.has(day), team + ' league collision on ' + date);
        }
        last.set(team, stamp);
      }
      if (movedFrom) {
        moved.set(movedFrom, 1 + (moved.get(movedFrom) ?? 0));
        count.moved++;
        if (i === 16) count.finals++;
      }
      if (i === 14 || i === 15) {
        const first = dates[i - 2];
        assert.deepEqual([a, b, fixture.index, fixture.returnLeg], [first.b, first.a, first.index, true]);
        count.legs++;
      }
      count.fixtures++;
    }
    count.draws++;
  }
  console.log(year, 'moves', JSON.stringify([...moved]));
}
console.log(count);
assert.equal(count.draws, 28000);
assert.equal(count.fixtures, 476000);
assert.equal(count.legs, 56000);
assert.ok(count.finals > 0);

// Compare every two-leg edition with its immediate predecessor's save settings.
function checkTwoLegSeason(year, version) {
  const strength = game.historicalLaLigaStrength(year);
  const members = game.historicalLaLigaMembers(year, 'Real Madrid').map(club => ({
    club, strength: Math.round(46 + 5 * strength(club)),
  }));
  let higherHosts = 0;
  const older = { draws: 0, fixtures: 0, shifted: 0, returns: 0, awayGoals: 0, extra: 0, kicks: 0, lower: 0 };
  for (const { club } of members) for (let seed = 0; seed < 200; seed++) {
    const input = { club, year, seedKey: [year, club, seed, 'copa'].join('|'), apps: 40, goals: 11,
      status: game.cupFor('Spain', year), clubs, includeOpening: true, recordMoments: true, won: false, chance: 0.1 };
    assert.equal(game.drawCopaField(input, members, version - 1), null);
    const run = game.drawCopaField(input, members, version);
    if (version < 5 && seed === 0) assert.deepEqual(game.drawCopaField(input, members, 5), run);
    if (version < 6 && seed === 0) assert.deepEqual(game.drawCopaField(input, members, 6), run);
    if (version < 7 && seed === 0) assert.deepEqual(game.drawCopaField(input, members, 7), run);
    if (version < 8 && seed === 0) assert.deepEqual(game.drawCopaField(input, members, 8), run);
    if (version < 9 && seed === 0) assert.deepEqual(game.drawCopaField(input, members, 9), run);
    if (version < 10 && seed === 0) assert.deepEqual(game.drawCopaField(input, members, 10), run);
    run.copa.calendar = 1;
    const dates = game.copaCalendar(run.copa, club, run.stages[3]?.opp);
    assert.equal(dates.length, 29);
    if (year === 2005) {
      const late = game.copaResult(year, run.copa.games[7]).winner;
      const lateDates = dates.filter(m => m.a === late || m.b === late).slice(0, 4).map(m => m.date);
      assert.deepEqual(lateDates, ['2006-01-11', '2006-01-18', '2006-01-26', '2006-02-01']);
      assert.deepEqual(dates.slice(16, 20).map(m => m.date).sort(),
        ['2006-01-18', '2006-01-18', '2006-01-19', '2006-01-26']);
    }
    if (year === 2010) {
      assert.ok(dates.slice(0, 8).every(m => m.date.startsWith('2010-12-')));
      assert.ok(dates.slice(8, 16).every(m => m.returnLeg && m.date.startsWith('2011-01-')));
    }
    if (year === 2012) {
      assert.ok(dates.slice(0, 8).every(m => m.date.startsWith('2012-12-')));
      assert.ok(dates.slice(8, 16).every(m => m.returnLeg && m.date.startsWith('2013-01-')));
    }
    const last = new Map();
    let through = 0;
    for (const [i, match] of dates.entries()) {
      const { a, b, index, date, returnLeg, movedFrom } = match;
      const stamp = number(date);
      if ([8, 16, 20, 24, 26, 28].includes(i)) through = Math.max(...last.values());
      // In 2005-06 the late tie overlaps other pairs on three dates.
      if (year === 2005 && ['2006-01-11', '2006-01-18', '2006-01-25'].includes(date) && stamp <= through) {
        assert.equal(through - stamp, date === '2006-01-25' ? 1 : 0);
        assert.ok(last.get(a) < stamp && last.get(b) < stamp);
      } else assert.ok(stamp > through, JSON.stringify(match));
      for (const team of [a, b]) {
        assert.ok(team && a !== b && (!last.has(team) || stamp - last.get(team) >= 2));
        for (const day of [stamp - 1, stamp, stamp + 1]) assert.ok(!league.get(team)?.has(day), team + ' ' + date);
        last.set(team, stamp);
      }
      const derby = year === 2006 && index >= 8 && index < 12 && !!returnLeg && a === 'Real Betis' && b === 'Sevilla';
      const valencia = year === 2005 && index >= 8 && index < 12 && !!returnLeg && a === 'Valencia' && b === 'Deportivo';
      assert.equal(!!match.interruption, derby || valencia);
      if (derby || valencia) {
        if (derby) {
          assert.deepEqual(match.interruption, { minute: 56, resumes: '2007-03-20', venue: 'Getafe' });
          assert.equal(date, '2007-02-28');
        } else {
          assert.deepEqual(match.interruption, { minute: 44, resumes: '2006-02-01', venue: 'Valencia', closedDoors: true });
          assert.equal(date, '2006-01-25');
        }
        for (const team of [a, b]) {
          const restart = number(match.interruption.resumes);
          for (const day of [restart - 1, restart, restart + 1]) assert.ok(!league.get(team).has(day));
          last.set(team, restart);
        }
      }
      if (movedFrom) older.shifted++;
      if (returnLeg) {
        const first = dates[i - (index < 8 ? 8 : index < 12 ? 4 : 2)];
        assert.deepEqual([first.a, first.b, first.index, first.returnLeg], [b, a, index, undefined]);
        const tie = run.copa.games[index];
        assert.ok(tie.second);
        assert.deepEqual([tie.a, tie.b], [b, a]);
        const result = game.copaResult(year, tie);
        if (result.awayGoals) older.awayGoals++;
        if (tie.extra) older.extra++;
        if (tie.kicks) older.kicks++;
        if (index >= 8 && index < 12 && game.copaDivision(year, a) !== game.copaDivision(year, b)) {
          if (year <= 2015 && game.copaDivision(year, b) < game.copaDivision(year, a)) {
            // The first host in a return fixture is b. In 2015 the higher
            // division can host first, as Sevilla did against Mirandés.
            higherHosts++;
          } else assert.ok(game.copaDivision(year, b) > game.copaDivision(year, a));
          if (year === 2018) assert.equal(b, 'Sporting Gijón');
          older.lower++;
        }
        older.returns++;
      }
      older.fixtures++;
    }
    const domesticCup = game.copaChampion(run, club) === club;
    const saved = game.readCupRun(JSON.parse(JSON.stringify({ year, club, domesticCup, cupRun: run })));
    assert.deepEqual(saved.copa, run.copa);
    assert.equal(dates.filter(d => d.a === club || d.b === club).length, run.copa.legs.length * 2 + Number(!!run.final));
    older.draws++;
  }
  if (year <= 2015 && year !== 2014 && year !== 2007) {
    assert.ok(higherHosts > 0 && higherHosts < older.lower);
    console.log('Higher division hosted the first leg', higherHosts);
  }
  assert.equal(older.draws, 4000);
  assert.equal(older.fixtures, 116000);
  assert.equal(older.returns, 56000);
  if (year === 2014 || year === 2007) {
    // Every club in these two last-sixteen draws was a La Liga member.
    assert.equal(older.lower, 0);
    assert.ok(older.awayGoals && older.extra > older.kicks && older.kicks);
  } else assert.ok(older.lower && older.awayGoals && older.extra > older.kicks && older.kicks);
  console.log(year, JSON.stringify(older));
}
checkTwoLegSeason(2018, 3);
checkTwoLegSeason(2017, 4);
checkTwoLegSeason(2016, 5);
checkTwoLegSeason(2015, 6);
checkTwoLegSeason(2014, 6);
checkTwoLegSeason(2013, 6);
checkTwoLegSeason(2012, 6);
checkTwoLegSeason(2011, 7);
checkTwoLegSeason(2010, 7);
checkTwoLegSeason(2009, 8);
checkTwoLegSeason(2008, 8);
checkTwoLegSeason(2007, 8);
checkTwoLegSeason(2006, 9);
checkTwoLegSeason(2005, 10);
