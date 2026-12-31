// Used by soccerCareerPokal.mjs --playable. Every input below starts with
// an accepted contract, then passes through the normal career save codec.
import assert from 'node:assert/strict';
import { checkKicks } from './soccerCareerPokalKicks.mjs';
import { checkExtraTime } from './soccerCareerPokalExtraTime.mjs';
import { checkCalendar } from './soccerCareerPokalCalendar.mjs';
import { checkPokalEras } from './soccerCareerPokalEras.mjs';

export function checkPlayable({ history, clubs, kickoff, reload, seed, review, play, auditRecordedPlayer }) {
  const { E, saves } = history;
  const current = E.pokalMatchView;
  const career = (year, offset, position = 'ST', name, ban = 0) => kickoff(year, offset, true, position, ban, true, name);
  const advance = (c, action) => E.advanceCareerPlayedLeague(c, clubs, action);
  const call = (c, step) => {
    const v = current(c);
    const action = { kind: 'pokal', fixture: v.fixture, step, ...(v.step === 'extra' && { extraMinute: v.minute }) };
    const before = JSON.stringify(c);
    const after = advance(c, action);
    assert.notEqual(after, c, v.round + ' ' + step);
    assert.equal(JSON.stringify(c), before);
    const resumed = reload(after);
    assert.deepEqual(current(resumed), current(after));
    assert.equal(advance(resumed, action), resumed, 'Duplicate input');
    return resumed;
  };
  const untilCup = c => {
    for (let i = 0; i < 80; i++) {
      if (current(c)) return c;
      const v = E.readPendingPlayedLeague(c);
      assert.ok(v);
      if (v.state === 'finished') return c;
      const action = v.pending ? { kind: 'goal', id: v.pending.id, choice: 'fast' }
        : v.defensePending ? { kind: 'defense', id: v.defensePending.id, choice: 'fast' }
          : v.tiebreak ? { kind: 'tiebreak', id: v.tiebreak.id } : { kind: 'next-decision' };
      const after = advance(c, action);
      assert.notEqual(after, c);
      c = reload(after);
    }
    assert.fail('Season did not reach the next tie or the league finish');
  };
  function reach(c, target) {
    for (let i = 0; i < target; i++) c = untilCup(call(call(c, 'sim'), 'confirm'));
    assert.equal(c.pendingPlayedLeague.ledger.rounds.length, [0, 9, 14, 21, 29, 34][target]);
    return c;
  }
  const totals = { seasons: 0, games: 0, decisions: 0, extra: 0, penalties: 0, winners: 0 };
  function settle(c, alternate = false, late = false, windows, settlementSeed = 17844) {
    const choices = [];
    while (current(c)) {
      let v = current(c);
      const pending = c.pendingPlayedLeague;
      const i = pending.pokal.calls.length - Number(v.step === 'result');
      if (windows) assert.equal(pending.ledger.rounds.length, windows[i]);
      else if (late && i === 0) assert.equal(pending.ledger.rounds.length, 1);
      else assert.equal(pending.ledger.rounds.length, [0, 9, 14, 21, 29, 34][i]);
      assert.equal(advance(c, { kind: 'finish' }), c);
      assert.equal(advance(c, { kind: 'next-decision' }), c);
      assert.equal(advance(c, { kind: 'round' }), c);
      if (v.step === 'ready') {
        assert.equal(v.result, undefined);
        assert.equal(v.chance, undefined);
        assert.deepEqual(v.events, []);
        assert.deepEqual(v.score, [0, 0]);
        c = call(c, alternate ? 'play' : 'sim');
        v = current(c);
      }
      if (v.step === 'chance') {
        assert.equal(v.result, undefined);
        assert.ok(v.events.every(e => e.minute < v.minute || (e.minute === v.minute && e.label === 'You come on')));
        assert.equal(advance(c, { kind: 'pokal', fixture: v.fixture, step: 'sim' }), c);
        c = call(c, v.chance.options[i % 2]);
        v = current(c);
      }
      if (pending.pokal.v === 3 && v.step === 'extra') {
        assert.equal(v.result, undefined);
        assert.equal(v.kick, undefined);
        assert.ok(v.minute > 90 && v.minute <= 120);
        assert.ok(v.events.every(e => e.minute < v.minute));
        c = call(c, v.chance.options[i % 2]);
        v = current(c);
      }
      if (pending.pokal.v === 3 && v.step === 'kick') {
        c = call(c, ['left', 'centre', 'right'][i % 3]);
        v = current(c);
      }
      assert.ok(v.result);
      choices.push(v);
      c = untilCup(call(c, 'confirm'));
    }
    const league = E.readPendingPlayedLeague(c);
    assert.equal(league.state, 'finished');
    assert.equal(league.rounds.flatMap(r => r.matches).length, 306);
    seed(settlementSeed);
    const saved = reload(advance(c, { kind: 'finish' }));
    const row = saved.seasons.at(-1);
    assert.equal(row.cupRun.pokal.v, 2);
    const cup = history.readCupRun(row);
    assert.ok(cup);
    assert.equal(cup.stages.length, cup.pokal.calls.length);
    const bracket = history.readPokalBracket(row);
    assert.equal(bracket.flat().length, 63);
    for (const [i, games] of bracket.entries()) {
      if (i) assert.deepEqual(games.flatMap(g => g.teams).sort(), bracket[i - 1].map(g => g.winner).sort());
    }
    const winner = bracket[5][0].winner;
    assert.equal(row.domesticCup, winner === row.club);
    assert.equal(saved.phone.world.cups.Bundesliga, winner);
    if (saved.pendingBallonDor?.vote) {
      assert.equal(saved.pendingBallonDor.vote.trophies.includes('Cup'), row.domesticCup);
      assert.equal(saved.pendingBallonDor.vote.goals, row.goals);
      assert.equal(saved.pendingBallonDor.vote.assists, row.assists);
    }
    const individual = auditRecordedPlayer(saved, row, league);
    const domestic = history.savedSeasonCompetitions(saved, row).find(q => q.id === 'domestic');
    const { matches } = domestic;
    for (const turn of choices) {
      const index = cup.pokal.calls.findIndex(p => p.fixture === turn.fixture);
      const tie = matches[index];
      assert.deepEqual([tie.goalsFor, tie.goalsAgainst], turn.score);
      assert.equal(cup.stages[index].won, turn.result.won);
      assert.equal(matches[index + 1]?.opponent, turn.result.nextOpponent);
      assert.deepEqual(individual.ties[index], turn.result.appearance);
      const shootout = cup.moments.ties[index].shootout;
      if (!shootout) {
        assert.equal(turn.result.penalties, undefined);
        continue;
      }
      assert.equal(turn.minute, 120);
      assert.equal(turn.score[0], turn.score[1]);
      const kicks = history.savedCupSteps(saved, row, domestic, index).filter(s => s.shootout);
      assert.equal(kicks.length, shootout.kicks.length);
      for (const [i, kick] of kicks.entries()) {
        const prefix = shootout.kicks.slice(0, i + 1);
        assert.deepEqual(history.shootoutScore(shootout.first, prefix), { score: kick.score, finished: i + 1 === kicks.length });
      }
      assert.deepEqual(kicks.at(-1).score, turn.result.penalties);
      assert.equal(turn.result.won, turn.result.penalties[0] > turn.result.penalties[1]);
    }
    totals.seasons++;
    totals.games += matches.length;
    totals.decisions += cup.pokal.calls.filter(q => q.pick !== 'sim').length;
    totals.extra += cup.moments.ties.filter(q => q.extra).length;
    totals.penalties += cup.moments.ties.filter(q => q.shootout).length;
    totals.winners += Number(row.domesticCup);
    let next = saved;
    for (let i = 0; i < 25 && next.phase !== 'playing'; i++) {
      seed(233 + i);
      next = reload(review(next));
    }
    assert.equal(next.phase, 'playing');
    const archived = next.seasons.at(-1);
    assert.deepEqual(history.readPokalPlayer(archived), individual);
    assert.deepEqual(history.readPokalBracket(archived), bracket);
    return { row, saved, winner, next };
  }

  const opener = career(2005, 7);
  const chance = call(opener, 'play');
  assert.equal(current(chance).minute, 76);
  assert.deepEqual(current(chance).score, [4, 0]);
  assert.ok(current(chance).events.some(e => e.minute === 59 && e.label === 'You come on'));
  const shoot = settle(call(chance, 'shoot')), pass = settle(call(chance, 'pass'));
  assert.deepEqual(shoot.row.playedLeague, pass.row.playedLeague);
  assert.deepEqual(shoot.row.clubCupRun, pass.row.clubCupRun);
  assert.equal(shoot.row.goals, pass.row.goals + 1);
  assert.equal(shoot.row.apps, pass.row.apps);
  assert.equal(shoot.row.assists, pass.row.assists);
  assert.deepEqual(shoot.row.cupRun.stages.slice(1), pass.row.cupRun.stages.slice(1));
  assert.equal(shoot.row.cupRun.stages[1].opp, 'Jahn Regensburg');
  assert.deepEqual([shoot.row.cupRun.stages[0].for, pass.row.cupRun.stages[0].for], [5, 4]);
  const close = reach(career(2012, 0), 1);
  const at87 = call(close, 'play');
  assert.equal(current(at87).minute, 87);
  const lost = call(at87, 'shoot'), through = call(at87, 'pass');
  assert.deepEqual(current(lost).result.penalties, [5, 6]);
  assert.equal(current(lost).result.won, false);
  assert.equal(current(through).result.nextOpponent, 'Braunschweig');
  assert.deepEqual(current(through).result.appearance.assists, [87]);
  const exit = settle(lost).row, advanced = settle(through).row;
  assert.equal(exit.cupRun.stages.length, 2);
  assert.deepEqual(exit.cupRun.moments.ties[1].shootout, { first: 1, kicks: '1011111101001110' });
  assert.deepEqual([exit.goals, exit.assists], [10, 3]);
  assert.equal(exit.pokalPlayer.ties[1].offAt, 121);
  assert.equal(advanced.cupRun.stages[2].opp, 'Braunschweig');
  assert.deepEqual([advanced.goals, advanced.assists], [10, 4]);

  const final = reach(career(2016, 7, 'ST', 'Jo Fields 5'), 5);
  const berlin = call(final, 'play');
  assert.equal(current(berlin).minute, 67);
  const win = call(berlin, 'shoot'), lose = call(berlin, 'pass');
  assert.deepEqual(current(win).score, [4, 3]);
  assert.equal(current(win).minute, 120);
  assert.deepEqual(current(lose).score, [2, 3]);
  assert.equal(current(lose).minute, 90);
  const won = settle(win), out = settle(lose);
  assert.equal(won.winner, 'Bayern Munich');
  assert.equal(out.winner, 'FC Ingolstadt 04');
  assert.deepEqual(won.row.playedLeague, out.row.playedLeague);
  assert.deepEqual(won.row.cupRun.pokalScores.slice(0, 62), out.row.cupRun.pokalScores.slice(0, 62));
  for (const s of [won, out]) assert.equal(s.saved.germanSupercupQualification.cupWinner, s.winner);

  for (const [pos, year, offset, index] of [['CB', 2016, 0, 0], ['GK', 2023, 7, 1]]) {
    const view = call(reach(career(year, offset, pos), index), 'play');
    const [first, second] = current(view).chance.options.map(pick => call(view, pick));
    assert.equal(current(first).result.won, false);
    assert.equal(current(second).result.won, true);
    settle(first);
    settle(second);
  }
  const suspended = career(2005, 0, 'ST', undefined, 1);
  assert.equal(current(suspended).role, 'suspended');
  assert.equal(current(call(suspended, 'play')).step, 'result');
  settle(suspended, true);
  console.log('Two paths from one save', totals);
  for (let year = 2005; year <= 2025; year++) for (const offset of [0, 7]) settle(career(year, offset), true);
  console.log('Playable career audit', totals);
  const penalties = process.argv.includes('--kicks') && checkKicks({
    history, kickoff, reload, call, current, reach, settle, advance, previous: exit, clubs, seed,
  });
  const extraTime = process.argv.includes('--extra-time') && checkExtraTime({
    history, kickoff, reload, call, current, reach, settle, advance, previous: exit, clubs, seed,
  });
  const calendar = process.argv.includes('--dates') && checkCalendar({
    history, clubs, seed, reload, kickoff, settle, current, advance, untilCup, call, play,
  });
  if (process.argv.includes('--extra-eras')) checkPokalEras({ history, clubs, seed, reload, kickoff, settle, play });
  return async () => {
    const { inspectPokal } = await import('./soccerCareerPokalBrowser.mjs');
    await inspectPokal({ opener, final, saves, current, penalties, extraTime });
    if (calendar) {
      const { inspectCalendar, inspectCalendarRecovery } = await import('./soccerCareerPokalCalendarBrowser.mjs');
      await inspectCalendar(calendar, history);
      await inspectCalendarRecovery(calendar, history);
    }
  };
}
