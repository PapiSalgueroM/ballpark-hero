// Seeded academy offers, league games, the Coupe de France and both playoff legs.
import { pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';
import { game, seed, clubs } from './soccerCareerSerieA.mjs';
import { frenchStart } from './soccerCareerCoupe.mjs';

let reads = 0;
function reload(state) {
  reads++;
  const saved = game.parseSoccerCareerSave(game.serializeSoccerCareerSave(state, 1));
  assert.ok(game.isSoccerCareerSave(saved));
  return saved;
}
export function lastDay(club, n, flagged = true, position = 'ST', year = 2020, calibrated = false) {
  const start = { ...frenchStart(club, year, position),
    ...(calibrated && { frenchMatchModel: 1, ['historicalCoupe' + year]: 1 }),
    ...((year === 2018 && club === 'Dijon' || year === 2016 && [130, 163, 244].includes(n)) && { playerName: 'Jo ' + n }),
    ...(flagged && (year === 2016 ? { frenchSurvival2016: 1 } : year === 2018 ? { frenchSurvival2018: 1 } : year === 2025 ? { frenchSurvival2025: 1 } : year === 2024 ? { frenchSurvival2024: 1 } : year === 2023 ? { frenchSurvival2023: 1 } : year === 2021 ? { frenchSurvival2021: 1 } : { frenchSurvival2020: 1 })) };
  seed(n);
  let state = reload(game.advanceProSeason(start, clubs, true, false, false, true));
  for (let turn = 0; turn < 120; turn++) {
    const view = game.readPendingPlayedLeague(state);
    assert.ok(view, [club, n, turn].join(' '));
    const day = view.coppaMatch;
    if (!day?.due && view.state === 'finished') return state;
    assert.ok(!view.survivalOffer && !view.frenchPlayoff && !view.frenchPlayIns);
    const action = day?.due ? { kind: 'coppa', action: { fixture: day.day.fixture, kind: day.review ? 'continue' : 'sim' } }
      : view.pending ? { kind: 'goal', id: view.pending.id, choice: 'fast' }
        : view.defensePending ? { kind: 'defense', id: view.defensePending.id, choice: 'fast' }
          : view.tiebreak ? { kind: 'tiebreak', id: view.tiebreak.id } : { kind: 'next-decision' };
    state = reload(game.advanceCareerPlayedLeague(state, clubs, action));
  }
  throw new Error(club + ' stalled before the playoff');
}

export function play(start, mask = 0, aim = 'centre') {
  const offer = game.readPendingPlayedLeague(start).survivalOffer;
  const advance = (s, action, kind = 'french-playoff') => game.advanceCareerPlayedLeague(s, clubs, { kind, action });
  const open = { kind: 'cup-start', fixture: offer.fixture };
  assert.equal(advance(start, open, 'german-playoff'), start);
  let state = reload(advance(start, open));
  let decisions = 0;
  for (let turn = 0; turn < 12; turn++) {
    const view = game.survivalMatchView(state);
    assert.ok(view, 'No playoff at step ' + turn);
    const { match } = view;
    const { fixture, stop } = match;
    assert.equal(match.home, match.round === 2);
    assert.equal(match.opponent, offer.opponent);
    assert.equal(game.advanceCareerPlayedLeague(state, clubs, { kind: 'finish' }), state);
    const action = stop ? { kind: 'cup-call', id: stop.id, choice: mask & (1 << decisions++) ? 'support' : 'fast' }
      : view.extraNeeded ? { kind: 'cup-extra', fixture }
        : view.duel && !view.aim ? { kind: 'cup-kick', fixture, aim } : { kind: 'cup-confirm', fixture };
    assert.equal(advance(state, action, 'german-playoff'), state);
    assert.equal(game.advanceCareerPlayedLeague(state, clubs, action), state);
    assert.ok(!game.readPendingPlayedLeague(state).frenchPlayoff);
    assert.ok(!game.readPendingPlayedLeague(state).survivalOffer);
    if (stop) {
      assert.equal(advance(state, { kind: 'cup-confirm', fixture }), state);
      assert.equal(advance(state, { kind: 'cup-extra', fixture }), state);
      assert.equal(advance(state, { kind: 'cup-kick', fixture, aim }), state);
    }
    seed(44);
    const next = advance(state, action);
    assert.notEqual(next, state, 'Stuck at step ' + turn + ' ' + action.kind);
    state = reload(next);
    assert.equal(advance(state, action), state);
    if (state.phase !== 'played_league') return state;
  }
  throw new Error('Playoff loop');
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const direct = process.argv.includes('--2016');
  const dijon = process.argv.includes('--2018');
  const next = process.argv.includes('--2021');
  const reims = process.argv.includes('--2024');
  const nice = process.argv.includes('--2025');
  const smaller = nice || reims || process.argv.includes('--2023');
  const place = smaller ? 16 : 18;
  const year = direct ? 2016 : dijon ? 2018 : nice ? 2025 : reims ? 2024 : smaller ? 2023 : next ? 2021 : 2020;
  const seeds = next ? [17, 20, 29, 33, 46, 51, 55, 61, 83, 92, 102, 115, 119, 124, 141, 165, 171,
    174, 181, 195, 219, 251, 287, 299, 302, 315, 323, 331, 341, 355, 379, 398, 422, 444, 531, 539, 542,
    591, 619, 835, 876, 877, 910, 918, 923, 1695] : [6, 27, 115, 118, 120, 137, 149, 150, 169, 175, 197, 252, 257, 274, 289, 290, 299, 361];
  const starts = direct ? [
    ...[42, 51, 61, 79, 99, 103, 114, 125, 130, 131, 141, 149, 163, 165, 179, 213, 244, 263, 282, 287, 293, 301].map(n => [n, 'ST']),
    ...[432, 435, 504, 543, 546].map(n => [n, 'CM']), [371, 'CB'], [407, 'CB'], [515, 'CB'], [322, 'GK'], [517, 'GK'],
  ] : dijon ? [
    ...[30, 58, 67, 77, 95, 111, 125, 127, 133, 134, 137, 153, 157, 162, 203, 236, 245, 285, 289, 309, 597, 642, 688].map(n => [n, 'ST']),
    ...[417, 429, 534, 543, 951].map(n => [n, 'CM']), [413, 'CB'], [635, 'CB'], [959, 'CB'], [1100, 'CB'],
    [322, 'GK'], [517, 'GK'],
  ] : nice ? [
    ...[11, 27, 30, 35, 58, 76, 83, 92, 106, 114, 118, 121, 194, 242, 260, 268, 273, 276, 302].map(n => [n, 'ST']),
    ...[20, 42, 52, 68, 121].map(n => [n, 'CM']), ...[356, 419, 461, 470].map(n => [n, 'CB']),
    ...[322, 334, 340].map(n => [n, 'GK']),
  ] : reims ? [
    ...[11, 13, 19, 25, 27, 29, 42, 45, 49, 67, 74, 83, 89, 95, 106, 146, 147, 153, 223, 225, 249, 273, 283, 305].map(n => [n, 'ST']),
    ...[318, 435, 441, 450].map(n => [n, 'CM']), [362, 'CB'], [479, 'CB'], [9, 'GK'],
  ] : smaller ? [
    ...[29, 30, 63, 79, 80, 86, 87, 103, 159, 168, 184, 201, 207, 223, 229, 231, 248, 260, 285, 293, 301, 304, 309].map(n => [n, 'ST']),
    ...[323, 347, 365, 404, 428, 461, 470].map(n => [n, 'CB']),
    ...[339, 435, 453].map(n => [n, 'CM']), [512, 'GK'],
  ] : next ? [
    ...seeds.map(n => [n, 'ST']), [961, 'GK'], [965, 'CM'], [1028, 'CM'], [942, 'CB'], [1038, 'CB'],
  ] : [
    ...seeds.map(n => [n, 'ST']), [6, 'GK'],
    ...[118, 149, 150, 175].map(n => [n, 'CM']),
    ...[6, 115, 118, 149, 150].map(n => [n, 'CB']),
  ];
  const clubAt = n => direct ? [130, 163, 244].includes(n) ? 'Lorient'
    : ['Lorient', 'Caen', 'Guingamp', 'Dijon', 'Bastia', 'Toulouse', 'Angers', 'Metz'][n % 8]
    : dijon ? [597, 642, 688].includes(n) ? 'Dijon'
    : ['Dijon', 'Caen', 'Guingamp', 'Amiens', 'Nîmes', 'Toulouse', 'Angers', 'Reims'][n % 8]
    : nice ? ['Nice', 'Angers', 'Metz', 'Le Havre', 'Lorient', 'Nantes', 'Paris FC', 'Auxerre'][n % 8]
    : reims ? ['Reims', 'Angers', 'Saint-Étienne', 'Le Havre', 'Brest', 'Nantes', 'Montpellier', 'Strasbourg'][n % 8]
    : smaller ? ['Metz', 'Lorient', 'Clermont', 'Le Havre', 'Brest', 'Nantes', 'Montpellier', 'Strasbourg'][n % 8]
    : next ? n === 1695 ? 'Clermont'
    : ['Saint-Étienne', 'Bordeaux', 'Metz', 'Clermont', 'Lorient', 'Troyes', 'Brest', 'Angers'][n % 8]
    : ['Nîmes', 'Dijon', 'Nantes', 'Brest', 'Metz', 'Lorient'][n % 6];
  let awayGoals = 0, shootouts = 0, stayed = 0, damaged = 0;
  const challengers = new Set();
  for (const [n, position] of starts) {
    const club = clubAt(n);
    const start = lastDay(club, n, true, position, year);
    assert.equal(start.position, position);
    const view = game.readPendingPlayedLeague(start);
    const old = lastDay(club, n, false, position, year);
    const legacy = game.readPendingPlayedLeague(old);
    assert.equal(legacy.survivalOffer, undefined);
    assert.equal(legacy.frenchPlayoff, undefined);
    assert.equal(legacy.frenchPlayIns, undefined);
    assert.deepEqual(view.rounds, legacy.rounds);
    assert.equal(start.pendingPlayedLeague.ledger.edition, old.pendingPlayedLeague.ledger.edition);
    assert.equal(view.ownPlace, place);
    assert.equal(view.roundsPlayed, smaller ? 34 : 38);
    assert.equal(view.frenchPlayoff, undefined);
    if (direct) {
      assert.deepEqual(view.frenchPlayIns, []);
      assert.equal(view.survivalOffer.opponent, 'Troyes');
      assert.equal(start.pendingPlayedLeague.ledger.frenchPlayoff, 'ligue-1-2016-v1');
      assert.equal(game.readPendingPlayedLeague({ ...start, frenchSurvival2016: undefined }), null);
      damaged++;
    } else assert.equal(view.survivalOffer.opponent, view.frenchPlayIns[1].winner);
    if (dijon) {
      assert.equal(start.pendingPlayedLeague.ledger.frenchPlayoff, 'ligue-1-2018-v1');
      assert.equal(game.readPendingPlayedLeague({ ...start, frenchSurvival2018: undefined }), null);
      assert.deepEqual(view.frenchPlayIns.map(g => g.date), ['21 May', '24 May']);
      assert.deepEqual(view.frenchPlayIns.map(g => g.home), ['Paris FC', 'Troyes']);
      assert.equal(view.frenchPlayIns[0].away, 'Lens');
      assert.ok(view.frenchPlayIns.every(g => !g.pens || g.extra));
      assert.equal(view.table.filter(t => t.pointDeductionDate).length, 0);
      if (n === 597) assert.equal(view.survivalOffer.opponent, 'Lens');
      damaged++;
    }
    if (next) {
      assert.equal(start.pendingPlayedLeague.ledger.frenchPlayoff, 'ligue-1-2021-v1');
      assert.equal(game.readPendingPlayedLeague({ ...start, frenchSurvival2021: undefined }), null);
      assert.deepEqual(view.frenchPlayIns.map(g => g.date), ['17 May', '20 May']);
      assert.deepEqual(view.frenchPlayIns.map(g => g.home), ['Paris FC', 'Auxerre']);
      assert.equal(view.frenchPlayIns[0].away, 'Sochaux');
      assert.equal(view.table.filter(t => t.pointDeductionDate).length, 2);
      damaged++;
    }
    if (smaller) {
      assert.equal(start.pendingPlayedLeague.ledger.frenchPlayoff, 'ligue-1-' + year + '-v1');
      assert.equal(game.readPendingPlayedLeague({ ...start, ['frenchSurvival' + year]: undefined }), null);
      assert.deepEqual(view.frenchPlayIns.map(g => g.date), nice ? ['12 May', '15 May'] : reims ? ['14 May', '17 May'] : ['21 May', '24 May']);
      assert.deepEqual(view.frenchPlayIns.map(g => g.home), nice ? ['Red Star', 'Saint-Étienne'] : reims ? ['Dunkerque', 'Metz'] : ['Rodez', 'Saint-Étienne']);
      assert.equal(view.frenchPlayIns[0].away, nice ? 'Rodez' : reims ? 'Guingamp' : 'Paris FC');
      for (const game of view.frenchPlayIns) {
        assert.equal(game.extra, false);
        assert.equal(!!game.pens, game.score[0] === game.score[1]);
      }
      assert.deepEqual(view.table.filter(t => t.pointDeductionDate).map(t => t.club), nice || reims ? [] : ['Montpellier']);
      damaged++;
    }
    challengers.add(view.survivalOffer.opponent);
    const open = { kind: 'french-playoff', action: { kind: 'cup-start', fixture: view.survivalOffer.fixture } };
    assert.equal(game.advanceCareerPlayedLeague(old, clubs, open), old);
    const altered = reload(game.advanceCareerPlayedLeague(start, clubs, open));
    altered.pendingPlayedLeague.survivalLive.away.push('commit');
    assert.equal(game.readPendingPlayedLeague(altered), null);
    assert.equal(game.survivalMatchView(altered), null);
    damaged++;
    seed(44);
    const sim = reload(game.advanceCareerPlayedLeague(start, clubs, { kind: 'finish' })).seasons.at(-1);
    const control = game.playedLeagueView(game.readCareerPlayedLeague(sim));
    assert.equal(control.survival, undefined);
    assert.equal(control.frenchPlayoff.first, view.survivalOffer.opponent);
    assert.equal(control.frenchPlayoff.second, club);
    const row = play(start).seasons.at(-1);
    const saved = game.readCareerPlayedLeague(row);
    const review = game.playedLeagueView(saved);
    const { tie, marks, totals, shootout } = review.survival;
    assert.equal(row.leagueFinish, place);
    assert.equal(review.survival.keeper, position === 'GK');
    assert.equal(row.leagueApps, view.stats.apps);
    assert.deepEqual(review.table, view.table);
    assert.deepEqual(review.rounds, view.rounds);
    assert.deepEqual(review.stats, view.stats);
    assert.deepEqual(review.frenchPlayoff, tie);
    assert.deepEqual(review.frenchPlayIns, view.frenchPlayIns);
    assert.equal(tie.second, club);
    assert.equal(tie.first, view.survivalOffer.opponent);
    assert.deepEqual(game.readCupRun(row), sim.cupRun);
    assert.deepEqual(row.cupRun, sim.cupRun);
    assert.equal(marks[0].minutes, 90);
    assert.equal(marks[1].minutes, tie.extraTime ? 120 : 90);
    assert.equal(marks[0].conceded, tie.leg1[0]);
    assert.equal(marks[1].conceded, tie.leg2[1]);
    assert.equal(totals.apps, 2);
    for (const field of ['apps', 'goals', 'assists', 'cleanSheets']) assert.equal(row[field], sim[field] + totals[field], field);
    const against = tie.leg1[0] + tie.leg2[1];
    const own = tie.leg1[1] + tie.leg2[0];
    assert.deepEqual(tie.aggregate, [against, own]);
    let won = own > against;
    if (own === against) {
      if (!smaller && tie.leg1[1] !== tie.leg2[1]) {
        awayGoals++;
        assert.ok(tie.awayGoals && !shootout);
        won = tie.leg1[1] > tie.leg2[1];
      } else {
        assert.ok(tie.extraTime && !tie.awayGoals);
        assert.deepEqual(tie.shootout, shootout.score);
        won = shootout.score[0] > shootout.score[1];
        shootouts++;
      }
    }
    assert.equal(tie.winner, won ? club : tie.first);
    stayed += Number(won);
    for (const corrupted of [
      { ...saved, frenchSurvivalSeal: undefined }, { ...saved, frenchSurvival: undefined },
      { ...saved, frenchPlayoff: undefined }, { ...saved, frenchSurvival: { ...saved.frenchSurvival, home: [] } },
    ]) {
      assert.equal(game.readPlayedLeague(corrupted), null);
      damaged++;
    }
    assert.equal(game.readCareerPlayedLeague({ ...row, leagueApps: row.leagueApps + 2 }), null);
    damaged++;
    if (n === 120 || next && n === 115) {
      const changed = play(start, 2).seasons.at(-1);
      const changedView = game.playedLeagueView(game.readCareerPlayedLeague(changed));
      assert.notDeepEqual(changedView.frenchPlayoff.leg1, tie.leg1);
      assert.deepEqual(changedView.rounds, review.rounds);
      assert.deepEqual(changed.cupRun, row.cupRun);
    }
    console.log(n, position, club, tie.first, tie.leg1, tie.leg2, tie.winner, tie.awayGoals ? 'away goals' : tie.shootout ?? 'aggregate');
  }
  for (const n of direct ? [1, 2, 3, 4, 5, 6, 7, 8] : dijon ? [1, 2, 3, 4, 5, 6, 7, 8, 15] : nice ? [1, 2, 3, 4, 5, 6, 7, 8, 47] : smaller ? [1, 2, 3, 4, 5, 6, 7, 8] : next ? [1, 3, 5, 6, 7, 8] : [1, 4, 5, 348]) {
    const club = clubAt(n);
    const start = lastDay(club, n, true, 'ST', year);
    const view = game.readPendingPlayedLeague(start);
    assert.equal(view.survivalOffer, undefined);
    assert.equal(view.frenchPlayoff.second, view.table[place - 1].club);
    if (direct && n === 2 || dijon && n === 15 || n === 348 || (next || smaller) && n === (nice ? 47 : reims ? 2 : 5)) assert.equal(view.ownPlace, place);
    const action = { kind: 'cup-start', fixture: 'barrage-' + start.pendingPlayedLeague.ledger.edition };
    assert.equal(game.advanceCareerPlayedLeague(start, clubs, { kind: 'french-playoff', action }), start);
    const end = reload(game.advanceCareerPlayedLeague(start, clubs, { kind: 'finish' }));
    assert.deepEqual(game.playedLeagueView(game.readCareerPlayedLeague(end.seasons.at(-1))).frenchPlayoff, view.frenchPlayoff);
  }
  if (dijon) assert.deepEqual(challengers, new Set(['Troyes', 'Paris FC', 'Lens']));
  else if (nice) assert.deepEqual(challengers, new Set(['Saint-Étienne', 'Red Star', 'Rodez']));
  else if (reims) assert.deepEqual(challengers, new Set(['Dunkerque', 'Metz', 'Guingamp']));
  else if (smaller) assert.deepEqual(challengers, new Set(['Saint-Étienne', 'Rodez', 'Paris FC']));
  if (next) assert.deepEqual(challengers, new Set(['Paris FC', 'Sochaux', 'Auxerre']));
  if (direct) assert.deepEqual(challengers, new Set(['Troyes']));
  else assert.equal(challengers.size, 3);
  assert.ok((smaller ? !awayGoals : awayGoals) && shootouts && stayed && stayed < starts.length);
  console.log(JSON.stringify({ played: starts.length, stayed, awayGoals, shootouts, damaged, reads }));
}
