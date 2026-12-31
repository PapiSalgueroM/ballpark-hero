// Run from the repo root with TZ=UTC. No accounts, production saves or network calls.
import assert from 'node:assert/strict';
import { reviewGermanHistory as offseason } from './soccerCareerGermanSeason.mjs';
import { game, saves, clubs, act, seed, signed, playSpanishFinal, completeLeague, datedMadrid, nextCopa, view } from './soccerCareerSpanishFixture.mjs';

let loads = 0;
function reload(state) {
  const saved = saves.parseSoccerCareerSave(saves.serializeSoccerCareerSave(state, 1));
  assert.ok(saves.isSoccerCareerSave(saved));
  loads++;
  return saved;
}

function career(start, end, draws, field = false) {
  loads = 0;
  let state = signed(start);
  if (field) state.historicalCopaDraw = 2;
  let live = 0, finals = 0, rehabs = 0, suggestions = 0;
  const rows = [];
  for (let year = start; year <= end; year++) {
    assert.equal(state.phase, 'playing');
    assert.equal(state.currentClub, 'Real Madrid');
    assert.equal(game.careerPlayedDivision(state, clubs), 'La Liga');
    seed(draws?.[year] ?? 9400 + year);
    const age = state.age;
    let current = reload(game.advanceProSeason(state, clubs, true, false, false, true));
    if (current.phase === 'retirement_suggestion') {
      assert.ok(current.playedLeagueAfterRetirement);
      current = reload(game.declineRetirementSuggestion(current, clubs));
      suggestions++;
    }
    assert.equal(current.age, age + 1);
    if (current.phase === 'rehab_choice') {
      assert.equal(current.pendingRehab.year, year);
      current = reload(game.applyRehabChoice(current, 1, clubs));
      assert.equal(current.seasons.at(-1).injurySevere, true);
      assert.equal(game.readCareerPlayedLeague(current.seasons.at(-1)), null);
      rehabs++;
    } else {
      assert.equal(current.phase, 'played_league');
      const day = reload(completeLeague(current));
      assert.equal(day.pendingPlayedLeague.ledger.year, year);
      const offer = game.domesticFinalView(day, clubs);
      if (offer) {
        assert.equal(offer.copa.year, year);
        if (draws) assert.equal(offer.copa.date, year === 2019 ? '3 Apr 2021' : '17 Apr 2021');
        current = playSpanishFinal(day, reload);
        const row = current.seasons.at(-1);
        assert.ok(game.readDomesticFinal(row));
        assert.equal(current.phone.world.cups['La Liga'], row.domesticCup ? row.club : offer.copa.opponent);
        finals++;
      } else current = reload(act(day, clubs, { kind: 'finish' }));
      const row = current.seasons.at(-1);
      assert.equal(game.readCareerPlayedLeague(row).rounds.length, 38);
      assert.equal(game.readCupRun(row).copa.year, year);
      if (field) assert.equal(game.readCupRun(row).copa.v, 2);
      live++;
    }
    assert.equal(current.seasons.at(-1).year, year);
    for (let step = 0; current.phase !== 'playing' && step < 45; step++) current = reload(offseason(game, current));
    state = current;
    const latest = state.seasons.filter(r => r.year >= start);
    assert.equal(latest.length, year - start + 1);
    assert.deepEqual(latest.slice(0, -1), rows);
    rows.push(structuredClone(latest.at(-1)));
    console.log(year, live, finals, rehabs, suggestions);
  }
  for (const r of rows) {
    if (r.playedLeague) assert.equal(game.readCareerPlayedLeague(r).year, r.year);
    if (r.playedDomesticFinal) {
      assert.ok(game.readDomesticFinal(r));
      const report = game.savedSeasonCompetitions(state, r).find(c => c.id === 'domestic');
      assert.ok(game.savedCupSteps(state, r, report, 3).length > 1);
    }
  }
  console.log({ start, end, live, finals, rehabs, suggestions, loads, size: saves.serializeSoccerCareerSave(state, 1).length });
  if (!draws) {
    assert.equal(live, 20);
    assert.equal(rehabs, 1);
    assert.equal(suggestions, 1);
    assert.equal(finals, 12);
    assert.equal(state.seasons.at(-1).year, 2025);
  } else if (field) {
    assert.equal(finals, 2);
    assert.deepEqual(rows.map(r => [r.cupRun.copa.year, r.playedDomesticFinal.opponent, r.domesticCup]),
      [[2019, 'Barcelona', true], [2020, 'Real Sociedad', false]]);
  } else {
    assert.equal(finals, 2);
    assert.deepEqual(rows.map(r => [r.cupRun.copa.year, r.playedDomesticFinal.opponent]), [[2019, 'Barcelona'], [2020, 'Sevilla']]);
  }
}

function datedSeason(opening, live) {
  let day = reload(opening);
  let completed = [];
  let confirmed;
  for (let i = 0; i <= 5; i++) {
    day = reload(nextCopa(day));
    const { copa, roundsPlayed } = view(day);
    assert.deepEqual(copa.done, completed);
    if (!copa.due) break;
    const { next } = copa;
    assert.equal(copa.review, undefined);
    assert.equal(roundsPlayed, next.afterLeague);
    assert.ok(!('score' in next) && !('outcome' in next));
    const tampered = structuredClone(day);
    tampered.pendingPlayedLeague.copa.done++;
    assert.equal(view(tampered), null);
    for (const move of [{ kind: 'finish' }, { kind: 'round' }, { kind: 'next-decision' },
      { kind: 'copa-sim', fixture: 'wrong' }, { kind: 'copa-continue', fixture: next.fixture }]) {
      assert.equal(act(day, clubs, move), day);
    }
    if (i === 3) assert.equal(next.firstLeg, completed[2].score);
    const sim = { kind: 'copa-sim', fixture: next.fixture };
    if (i === 4 && live) {
      const offer = game.domesticFinalView(day, clubs);
      assert.equal(offer.copa.opponent, next.opponent);
      assert.equal(offer.copa.date, game.copaDayText(next.date));
      if (offer.copa.year === 2019) {
        assert.notEqual(next.date, '2021-04-03');
        assert.equal(roundsPlayed, 38);
      } else assert.ok(roundsPlayed < 38);
      day = playSpanishFinal(day, reload);
      assert.equal(day.phase, 'played_league');
      confirmed = day.pendingPlayedLeague.copa.final;
      assert.equal(act(day, clubs, { kind: 'cup-confirm', fixture: offer.fixture }), day);
    } else day = reload(act(day, clubs, sim));
    assert.equal(act(day, clubs, sim), day);
    const review = view(day);
    assert.equal(review.copa.review, true);
    assert.equal(review.roundsPlayed, roundsPlayed);
    completed = review.copa.done;
    assert.equal(completed.length, i + 1);
    assert.equal(completed[i].fixture, next.fixture);
    const proceed = { kind: 'copa-continue', fixture: next.fixture };
    day = reload(act(day, clubs, proceed));
    assert.equal(act(day, clubs, proceed), day);
  }
  assert.equal(view(day).state, 'finished');
  assert.ok(!game.domesticFinalView(day, clubs));
  const { ledger, baseline } = day.pendingPlayedLeague;
  const stats = game.playedLeagueStats(ledger);
  const closed = reload(act(day, clubs, { kind: 'finish' }));
  assert.ok(!closed.pendingPlayedLeague);
  const row = closed.seasons.at(-1);
  assert.equal(row.year, ledger.year);
  const summer = row.clubWorldCup?.matches.flatMap(match => match.player ? [match.player] : []) ?? [];
  if (ledger.year === 2024) assert.equal(summer.length, 3);
  else assert.equal(summer.length, 0);
  const annual = game.clubWorldCupAnnualStats(row);
  assert.ok(annual);
  assert.equal(row.apps, stats.apps + baseline.otherApps + summer.length);
  assert.equal(annual.apps, stats.apps + baseline.otherApps);
  assert.deepEqual(row.playedDomesticFinal, confirmed);
  const path = game.readCupRun(row);
  assert.equal(path.copa.calendar, 1);
  assert.equal(closed.phone.world.cups['La Liga'], game.copaChampion(path, row.club));
  const report = game.savedSeasonCompetitions(closed, row).find(c => c.id === 'domestic');
  const final = game.readDomesticFinal(row);
  if (live) {
    assert.ok(final && confirmed);
    const n = baseline.otherApps;
    assert.equal(annual.goals, stats.goals + Math.round(baseline.otherGoals * (n - 1) / n) + final.mark.scored);
    assert.equal(annual.assists, stats.assists + Math.round(baseline.otherAssists * (n - 1) / n) + final.mark.assists);
    assert.equal(annual.cleanSheets, stats.cleanSheets + Math.round(baseline.otherSheets * (n - 1) / n) + Number(final.mark.clean));
  }
  for (const [i, day] of completed.entries()) {
    const tie = report.matches[i < 3 ? i : i - 1];
    assert.equal(tie.opponent, day.opponent);
    assert.ok(tie.note.includes(game.copaDayText(day.date)));
    if (i !== 2) assert.equal([tie.goalsFor, tie.goalsAgainst].join('-'), day.aggregate ?? day.score);
    if (i === 2) assert.equal(day.score, path.copa.legs[0].first.join('-'));
    if (i === 4) assert.equal(day.outcome === 'Cup winners', row.domesticCup);
  }
  return { closed, row, completed };
}

function consecutiveDates() {
  loads = 0;
  const first = datedSeason(datedMadrid(2019, 11424), true);
  const original = structuredClone(first.row);
  let state = first.closed;
  for (let k = 0; state.phase !== 'playing' && k < 45; k++) state = reload(offseason(game, state));
  assert.equal(state.phase, 'playing');
  assert.equal(state.currentClub, 'Real Madrid');
  seed(11420);
  const second = datedSeason(game.advanceProSeason(state, clubs, true, false, false, true), true);
  const finals = [first, second].map(s => {
    const f = s.completed.at(-1);
    return [s.row.cupRun.copa.year, f.date, f.opponent, f.score];
  });
  assert.deepEqual(finals, [[2019, '2021-04-05', 'Real Sociedad', '3-1'], [2020, '2021-04-16', 'Barcelona', '4-0']]);
  assert.deepEqual(second.closed.seasons.at(-2), original);
  assert.equal(second.row.playedLeague.rounds.length, 38);
  assert.ok(game.readDomesticFinal(second.closed.seasons.at(-2)));
  console.log('Two delayed edition records', JSON.stringify(finals), loads);
}

function verifyDated() {
  loads = 0;
  for (const [i, seed] of [11424, 11420, 11423, 11424, 11427, 11424, 11427].entries()) {
    const year = 2019 + i;
    const opening = datedMadrid(year, seed);
    const sim = datedSeason(opening, false);
    const played = datedSeason(opening, true);
    assert.equal(played.completed.length, 5);
    assert.deepEqual(played.completed.slice(0, 4), sim.completed.slice(0, 4));
    assert.deepEqual(played.row.cupRun.copa, sim.row.cupRun.copa);
    assert.deepEqual(played.row.playedLeague, sim.row.playedLeague);
    const last = played.completed.at(-1);
    console.log('Scheduled', year, last.afterLeague, last.date, last.opponent, last.score, last.decision, last.outcome, loads);
  }
}

const clock = Date.now, random = Math.random;
try {
  Date.now = () => 1800000000000;
  verifyDated();
  consecutiveDates();
  career(2019, 2020, { 2019: 1388345438, 2020: 1388345447 });
  career(2019, 2020, { 2019: 11432, 2020: 11422 }, true);
  career(2005, 2025);
} finally {
  Date.now = clock;
  Math.random = random;
}
