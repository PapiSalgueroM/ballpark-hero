// Run from the repo root with TZ=UTC. Local simulated careers only.
import assert from 'node:assert/strict';
import { game, clubs, signed, closeLeague, saves, act } from './soccerCareerSpanishFixture.mjs';

const { copaField, copaDivision, copaResult, copaChampion, drawCopaField, readCupRun } = game;
let reloads = 0;
const legs = { semis: 0, extra: 0, kicks: 0, decisions: 0, changes: 0, through: 0, out: 0 };
function compareLegs(input, members, tie, seed) {
  const { year, club, seedKey } = input;
  const strength = team => game.copaStrength(year, team, members);
  const gap = Math.max(-1, Math.min(1, (strength(tie.a) - strength(tie.b)) / 26));
  const position = ['ST', 'CM', 'CB', 'GK'][seed % 4];
  const league = { year, club, player: { position, goalShare: position === 'GK' ? 0 : .2, assistShare: .1 } };
  const baseline = copaResult(year, tie);
  legs.semis++;
  if (tie.extra) legs.extra++;
  if (tie.kicks) legs.kicks++;
  for (const play of [false, true]) {
    const current = structuredClone(tie);
    const sheets = [];
    for (const back of [false, true]) {
      const fixture = seedKey + (back ? '-return' : '-first');
      const turn = command => game.playCopaLeg(league, current, fixture, back, gap, command);
      const sim = turn('sim');
      const fast = turn({ fixture, calls: ['fast', 'fast'] });
      assert.equal(fast.view.extraNeeded, back && !!current.extra);
      if (!play) {
        assert.deepEqual(fast.view.shots, sim.view.shots.filter(([m]) => m <= 90));
        sheets.push(sim.sheet);
      } else {
        let command = { fixture, calls: [] };
        let active = turn(command);
        for (let n = 0; !active.sheet && n < 5; n++) {
          const { match, extraNeeded, duel } = active.view;
          assert.ok(match.stop || extraNeeded || duel);
          const choice = (seed + n + Number(back)) % 2 ? 'commit' : 'support';
          const action = match.stop ? { kind: 'cup-call', id: match.stop.id, choice }
            : extraNeeded ? { kind: 'cup-extra', fixture } : { kind: 'cup-kick', fixture, aim: 'centre' };
          command = game.changeCopaLeg(command, active.view, action);
          const next = turn(command);
          if (extraNeeded) assert.deepEqual(next.view.shots.filter(([m]) => m <= 90), active.view.shots);
          active = next;
          legs.decisions++;
        }
        assert.ok(active.sheet);
        sheets.push(active.sheet);
      }
      game.applyCopaSheets(year, current, sheets, seedKey, gap);
      assert.ok(game.validCopaSheet(sheets.at(-1), current, club, back));
    }
    const outcome = copaResult(year, current);
    if (!play) assert.deepEqual(outcome, baseline);
    else if (outcome.winner !== baseline.winner) {
      legs.changes++;
      if (outcome.winner === club) legs.through++;
      else legs.out++;
    }
    const altered = game.drawCopaField(input, members, 2, sheets);
    altered.copa.calendar = 1;
    const won = game.copaChampion(altered, club) === club;
    const saved = readCupRun({ year, club, domesticCup: won, cupRun: altered });
    assert.deepEqual(saved.copa.games.find(g => g.sheets), current);
    assert.equal(saved.stages[2].won, outcome.winner === club);
  }
}

const singles = { matches: 0, extra: 0, pens: 0, changed: 0, through: 0, out: 0 };
function compareSingles(input, members, run, seed) {
  const { year, club, seedKey } = input;
  const strength = team => game.copaStrength(year, team, members);
  const position = ['ST', 'CM', 'CB', 'GK'][seed % 4];
  const league = { year, club, player: { position, goalShare: position === 'GK' ? 0 : .2, assistShare: .1 } };
  const opening = [];
  for (const [index, tie] of run.copa.games.slice(0, 12).entries()) {
    if (tie.a !== club && tie.b !== club) continue;
    const gap = Math.max(-1, Math.min(1, (strength(tie.a) - strength(tie.b)) / 26));
    const fixture = seedKey + '-' + index;
    const stage = index < 8 ? 'Round of 16' : 'Quarter-final';
    const play = input => game.playCopaLeg(league, tie, fixture, stage, gap, input);
    const sim = play('sim');
    const normal = play({ fixture, calls: ['fast', 'fast'] });
    assert.equal(normal.view.extraNeeded, !!tie.extra);
    assert.deepEqual(normal.view.shots, sim.view.shots.filter(([m]) => m <= 90));
    assert.ok(game.validCopaSheet(sim.sheet, tie, club, false));
    if (tie.extra) singles.extra++;
    if (tie.kicks) singles.pens++;
    singles.matches++;
    const choice = seed % 3 === 2 ? 'support' : 'commit';
    const inputCalls = { fixture, calls: [choice, choice] };
    let result = play(inputCalls);
    if (result.view.extraNeeded) {
      inputCalls.extra = true;
      inputCalls.calls.push(choice);
      result = play(inputCalls);
    }
    if (result.view.duel) result = play({ ...inputCalls, aim: 'right' });
    const next = drawCopaField(input, members, 2, [], [...opening, result.sheet]);
    next.copa.calendar = 1;
    const path = readCupRun({ year, club, domesticCup: copaChampion(next, club) === club, cupRun: next });
    assert.ok(path);
    const saved = path.copa.games[index];
    assert.deepEqual([saved.a, saved.b], [tie.a, tie.b]);
    assert.deepEqual(saved.single, result.sheet);
    const won = copaResult(year, saved).winner === club;
    assert.equal(won, path.stages[opening.length].won);
    assert.equal(won, result.view.playoff.verdict.includes('You’re in'));
    if (won !== (copaResult(year, tie).winner === club)) {
      singles.changed++;
      if (won) singles.through++;
      else singles.out++;
    }
    opening.push(sim.sheet);
  }
  // No intervention must leave every pairing, kick, score and winner alone.
  const repeated = drawCopaField(input, members, 2, [], opening);
  assert.deepEqual(repeated.stages, run.stages);
  assert.deepEqual(repeated.final, run.final);
  assert.deepEqual(repeated.copa.games.map(g => { const copy = { ...g }; delete copy.single; return copy; }), run.copa.games);
}

function roundTrip(s) {
  const copy = saves.parseSoccerCareerSave(saves.serializeSoccerCareerSave(s, 1));
  assert.ok(saves.isSoccerCareerSave(copy));
  reloads++;
  return copy;
}
const opponents = ['Real Zaragoza', 'Athletic Bilbao', 'Elche', 'Villarreal', 'Atletico Madrid', 'Celta Vigo', 'Albacete'];
for (const year of [2019, 2020, 2021, 2022, 2023, 2024, 2025]) {
  const strength = game.historicalLaLigaStrength(year);
  const members = game.historicalLaLigaMembers(year, 'Real Madrid').map(club => ({
    club, strength: Math.round(46 + 5 * strength(club)),
  }));
  const quarter = { home: 0, away: 0, fourth: 0, allLower: 0 };
  const counts = { draws: 0, alternates: 0, legs: 0, extra: 0, kicks: 0, away: 0, lowerWins: 0, titles: 0 };
  for (const { club } of members) {
    const field = copaField(year, club, 2);
    if (field.replaced) counts.alternates++;
    for (let seed = 0; seed < 200; seed++) {
      const input = { club, year, seedKey: [year, club, seed, 'copa'].join('|'), apps: 40, goals: 11,
        status: game.cupFor('Spain', year), clubs, includeOpening: true, recordMoments: true, won: false, chance: 0.1 };
      const run = drawCopaField(input, members, 2);
      compareSingles(input, members, run, seed);
      const teams = run.copa.games.slice(8, 12).flatMap(g => [g.a, g.b]);
      for (const game of run.copa.games.slice(8, 12)) {
        const home = copaDivision(year, game.a), away = copaDivision(year, game.b);
        if (home > away) quarter.home++;
        if (away > home) quarter.away++;
        if (home === 4) quarter.fourth++;
        if (home > 1 && away > 1) quarter.allLower++;
        if (year >= 2023) {
          const remaining = teams.map(t => copaDivision(year, t));
          assert.equal(home, Math.max(...remaining));
          assert.equal(away, Math.min(...remaining));
        }
        teams.splice(0, 2);
      }
      if (year === 2020 || year === 2021) assert.deepEqual(drawCopaField(input, members, 1), run);
      const winner = copaChampion(run, club);
      assert.ok(winner);
      const row = JSON.parse(JSON.stringify({ year, club, domesticCup: club === winner, cupRun: run }));
      const saved = readCupRun(row);
      assert.deepEqual(saved.copa, run.copa);
      assert.equal(copaChampion(saved, club), winner);
      counts.draws++;
      if (row.domesticCup) counts.titles++;
      if (copaDivision(year, winner) > 1) counts.lowerWins++;
      for (const tie of run.copa.games.slice(12, 14)) {
        if (tie.a === club || tie.b === club) compareLegs(input, members, tie, seed);
        counts.legs += 2;
        if (tie.extra) counts.extra++;
        if (tie.kicks) counts.kicks++;
        if (copaResult(year, tie).awayGoals) counts.away++;
      }
      if (seed === 0) assert.deepEqual(drawCopaField({ ...input, won: true, chance: 1 }, members, 2), run);
    }
  }
  console.log(year, 'cumulative singles', JSON.stringify(singles));
  assert.ok(singles.through && singles.out && singles.extra > singles.pens && singles.pens);
  assert.equal(counts.draws, 4000);
  assert.equal(counts.legs, 16000);
  assert.equal(counts.alternates, [10, 9, 7, 8, 6, 8, 9][year - 2019]);
  assert.equal(counts.away > 0, year <= 2020);
  assert.ok(quarter.home > 0);
  assert.equal(quarter.away > 0, year >= 2020 && year <= 2022);
  assert.equal(quarter.fourth > 0, year === 2024);
  console.log(year, 'quarters', JSON.stringify(quarter));
  assert.ok(counts.extra > counts.kicks && counts.kicks > 0 && counts.lowerWins > 0);
  console.log(year, 'simulation', JSON.stringify(counts));

  const start = { ...signed(year), historicalCopaDraw: 2 };
  let early = 0, finishes = 0, offered = 0, replays = 0;
  for (let i = 0; i < 24; i++) {
    const initial = closeLeague(start, 9400 + year + i);
    if (!initial) continue;
    const day = roundTrip(initial);
    const offer = game.domesticFinalView(day, clubs);
    const state = roundTrip(act(day, clubs, { kind: 'finish' }));
    const row = state.seasons.at(-1);
    const path = readCupRun(row);
    assert.equal(path.copa.v, 2);
    assert.equal(path.opening.opp, opponents[year - 2019]);
    assert.equal(game.readCareerPlayedLeague(row).rounds.length, 38);
    assert.equal(copaChampion(path, row.club), state.phone.world.cups['La Liga']);
    const report = game.savedSeasonCompetitions(state, row).find(c => c.id === 'domestic');
    for (const [index, tie] of path.stages.entries()) {
      const steps = game.savedCupSteps(state, row, report, index);
      const score = index === 0 ? path.opening : index === 3 ? path.final : tie;
      const pens = index === 3 ? path.final : tie;
      assert.deepEqual(steps.at(-1).score, pens.pensFor === undefined
        ? [score.for, score.against] : [pens.pensFor, pens.pensAgainst]);
      replays++;
    }
    if (!path.final) early++;
    if (offer) {
      const held = roundTrip(act(day, clubs, { kind: 'cup-start', fixture: offer.fixture }));
      const { previous, game: live } = held.pendingPlayedLeague.cupLive;
      assert.equal(live.opponent, path.stages.at(-1).opp);
      assert.equal(live.copa, 2);
      assert.equal(previous.final, undefined);
      assert.equal(previous.copa.games.length, 14);
      assert.deepEqual(previous.copa, path.copa);
      assert.equal(previous.moments.ties.some(t => t.stage === 'F'), false);
      offered++;
    }
    finishes++;
  }
  assert.ok(early && offered);
  console.log(year, 'saved seasons', { finishes, early, offered, replays });
}
console.log({ reloads });
console.log('Played semifinals', JSON.stringify(legs));
assert.ok(legs.through && legs.out && legs.extra > legs.kicks && legs.kicks);
