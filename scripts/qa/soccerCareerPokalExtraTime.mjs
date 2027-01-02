// Run from soccerCareerPokal.mjs --playable --kicks --extra-time.
// Simulated results. Every test starts with the real historical opening draw.
import assert from 'node:assert/strict';

export function checkExtraTime({ history, kickoff, reload, call, current, reach, settle, advance, previous, clubs, seed }) {
  const start = (year, offset, position, i) => reach(kickoff(year, offset, true, position, 0, true, 'Jo Fields', true, true), i);
  const prepare = (ready, pick) => {
    const first = call(ready, 'play');
    return pick ? call(first, pick) : first;
  };
  const labels = { shoot: 'Take the shot', pass: 'Square it', rush: 'Close the angle', hold: 'Stay on your line' };
  let branches = 0, rejected = 0;
  function branch(stop, minute, pick, aim, score, sequence) {
    const v = current(stop);
    assert.equal(v.step, 'extra');
    assert.equal(v.minute, minute);
    assert.equal(v.kick, undefined);
    assert.equal(v.result, undefined);
    assert.ok(v.events.every(e => e.minute < minute));
    const index = stop.pendingPlayedLeague.pokal.calls.length - 1;
    const action = { kind: 'pokal', fixture: v.fixture, step: pick, extraMinute: minute };
    for (const change of [{ fixture: v.fixture + 'x' }, { extraMinute: undefined }, { extraMinute: minute - 1 },
      { step: 'sim' }, { step: 'confirm' }, { step: 'right' }, { step: 'play' }, { step: v.position === 'GK' ? 'shoot' : 'rush' }]) {
      assert.equal(advance(stop, { ...action, ...change }), stop);
    }
    for (const kind of ['round', 'next-decision', 'finish']) assert.equal(advance(stop, { kind }), stop);
    const played = call(reload(stop), pick);
    const after = current(played);
    assert.equal(after.step, aim ? 'kick' : 'result');
    assert.equal(after.minute, 120);
    assert.deepEqual(after.score, score);
    if (aim) {
      assert.equal(after.result, undefined);
      assert.ok(after.previousChoice.includes(labels[pick]));
      assert.ok(sequence.startsWith(after.kick.kicks));
    }
    const done = aim ? call(reload(played), aim) : played;
    const result = current(done);
    assert.equal(result.step, 'result');
    assert.deepEqual(result.score, score);
    assert.equal(result.result.shootout?.kicks, sequence);
    assert.equal(!!result.result.penalties, !!sequence);
    assert.ok(result.result.extraChoice.startsWith(minute + '′ · ' + labels[pick]));
    assert.deepEqual(result.events.filter(e => e.minute < minute), v.events);
    const { saved, row, next } = settle(done);
    const cup = history.savedSeasonCompetitions(saved, row).find(q => q.id === 'domestic');
    const match = row.cupRun.moments.ties[index];
    const receipt = row.cupRun.pokal.calls[index];
    assert.equal(receipt.extra.minute, minute);
    assert.equal(receipt.extra.pick, pick);
    assert.equal(receipt.kick?.aim, aim ?? undefined);
    assert.equal(match.shootout?.kicks, sequence);
    const steps = history.savedCupSteps(saved, row, cup, index);
    const choice = steps.filter(s => s.label.startsWith(minute + '′ · '));
    assert.equal(choice.length, 1);
    assert.ok(choice[0].detail.includes(labels[pick]));
    assert.deepEqual(steps.find(s => s.label === '90 minutes').score, row.cupRun.stages[index].regulation);
    assert.deepEqual(steps.find(s => s.label === 'After extra time').score, score);
    if (receipt.minute) {
      const earlier = steps.find(s => s.label.startsWith(receipt.minute + '′ · '));
      assert.ok(earlier.detail.includes(labels[receipt.pick]));
    }
    for (const change of [
      run => { delete run.pokal.calls[index].extra; },
      run => { delete run.pokal.calls[index].playThrough; },
      run => { run.pokal.calls[index].extra.minute++; },
      run => { run.pokal.calls[index].extra.pick = 'invalid'; },
      run => { run.pokal.calls[index].extra.wasGoal = !receipt.extra.wasGoal; },
      run => { run.moments.ties[index].shots.find(s => s[0] === minute)[2] = 'wide'; },
    ]) {
      const damaged = structuredClone(row);
      change(damaged.cupRun);
      assert.equal(history.readPokalBracket(damaged), null);
      assert.equal(history.readCupRun(damaged), null);
      assert.equal(history.readPokalPlayer(damaged), null);
      assert.deepEqual(history.savedCupSteps(saved, damaged, cup, index), []);
      rejected++;
    }
    seed(1388345438 + row.year + 1);
    const opening = reload(history.E.advanceProSeason(next, clubs, true, false, false, true));
    assert.equal(current(opening)?.round, 'First round');
    const following = settle(opening).next;
    const prior = following.seasons.at(-2);
    const raw = history.saves.serializeSoccerCareerSave(following, 1);
    assert.equal(following.seasons.at(-1).year, row.year + 1);
    assert.deepEqual(prior.cupRun, row.cupRun);
    assert.deepEqual(prior.pokalPlayer, row.pokalPlayer);
    const replay = history.savedSeasonCompetitions(following, prior).find(q => q.id === 'domestic');
    assert.deepEqual(history.savedCupSteps(following, prior, replay, index), steps);
    assert.equal(history.saves.serializeSoccerCareerSave(following, 1), raw);
    console.log('Extra time', row.year, v.opponent, minute, pick, score.join('-'), sequence?.length ?? 0,
      'kicks, annual goals and assists', row.goals, row.assists, 'won', result.result.won);
    branches++;
    return { row, steps, match, result, player: result.result.appearance };
  }
  function compare(a, b, minute) {
    assert.deepEqual(a.row.playedLeague, b.row.playedLeague);
    assert.deepEqual(a.match.shots.filter(s => s[0] !== minute), b.match.shots.filter(s => s[0] !== minute));
    assert.deepEqual(a.player.onAt, b.player.onAt);
    assert.deepEqual(a.player.offAt, b.player.offAt);
  }
  const quarter = prepare(start(2005, 0, 'ST', 3), 'shoot');
  const goal = branch(quarter, 106, 'pass', null, [1, 0]);
  const miss = branch(quarter, 106, 'shoot', 'left', [0, 0], '111111001101');
  compare(goal, miss, 106);
  assert.deepEqual(goal.player.assists, [106]);
  assert.equal(goal.row.assists, miss.row.assists + 1);
  assert.equal(goal.row.goals, miss.row.goals);
  assert.ok(goal.steps.some(s => s.detail?.includes('Your assist · Square it')));

  const dresden = prepare(start(2012, 0, 'ST', 1), 'shoot');
  for (const pick of ['shoot', 'pass']) {
    const out = branch(dresden, 106, pick, 'right', [1, 1], '1011111101001110');
    assert.deepEqual(out.row.cupRun.pokalScores, previous.cupRun.pokalScores);
    assert.deepEqual(out.row.pokalPlayer, previous.pokalPlayer);
    assert.deepEqual([out.row.goals, out.row.assists], [10, 3]);
    assert.equal(out.result.result.won, false);
  }

  const augsburg = prepare(start(2017, 0, 'GK', 1), 'rush');
  assert.deepEqual(current(augsburg).score, [3, 2]);
  const saved = branch(augsburg, 108, 'rush', null, [3, 2]);
  const equaliser = branch(augsburg, 108, 'hold', 'left', [3, 3], '1110011101');
  compare(saved, equaliser, 108);
  assert.deepEqual(saved.player, equaliser.player);
  assert.equal(equaliser.result.result.shootout.player.keeper, true);

  const final = prepare(start(2017, 0, 'ST', 5), 'shoot');
  const lifted = branch(final, 93, 'pass', null, [3, 2]);
  const held = branch(final, 93, 'shoot', 'left', [2, 2], '101111111');
  compare(lifted, held, 93);
  assert.deepEqual(lifted.player.goals, [85]);
  assert.deepEqual(lifted.player.assists, [93]);
  assert.equal(lifted.row.domesticCup, true);
  assert.equal(held.row.domesticCup, true);

  // The 113th-minute finish still happens after either decision at 105.
  const derby = prepare(start(2007, 7, 'ST', 2), 'shoot');
  assert.deepEqual(current(derby).score, [1, 2]);
  const level = branch(derby, 105, 'shoot', null, [3, 2]);
  const behind = branch(derby, 105, 'pass', 'left', [2, 2], '110111110');
  compare(level, behind, 105);
  assert.ok(level.player.goals.includes(113) && behind.player.goals.includes(113));
  assert.equal(level.row.goals, behind.row.goals + 1);

  // This substitute has no chance in regulation but is eligible later.
  const bench = start(2005, 7, 'ST', 5);
  const sim = current(call(bench, 'sim'));
  assert.equal(sim.step, 'result');
  assert.equal(sim.result.extraChoice, undefined);
  assert.equal(sim.result.shootout.player, undefined);
  const sub = prepare(bench);
  const trophy = branch(sub, 111, 'shoot', 'left', [1, 1], '110110001101');
  const exit = branch(sub, 111, 'pass', 'right', [1, 1], '100110001');
  assert.equal(trophy.player.onAt, 79);
  assert.equal(trophy.row.domesticCup, true);
  assert.equal(exit.row.domesticCup, false);
  compare(trophy, exit, 111);

  for (const [year, offset, position, round, choice, role, off] of [
    [2015, 7, 'CB', 0, 'press', 'starter', 77],
    [2018, 7, 'GK', 1, null, 'injured', 0], [2005, 0, 'CB', 3, null, 'rested', 0],
  ]) {
    const c = prepare(start(year, offset, position, round), choice);
    const v = current(c);
    assert.equal(v.step, 'result');
    assert.equal(v.role, role);
    assert.equal(v.result.appearance.offAt, off);
    assert.equal(v.result.extraChoice, undefined);
    assert.equal(v.result.shootout.player, undefined);
    settle(c);
  }
  console.log('Checked', branches, 'extra-time branches,', rejected, 'damaged archives and three ineligible appearances');
  const totals = { seasons: 0, games: 0, extra: 0, decisions: 0, shootouts: 0, kicks: 0, cups: 0 };
  for (let year = 2005; year <= 2025; year++) for (const offset of [0, 7]) {
    const { row } = settle(start(year, offset, 'ST', 0), true);
    const { moments, pokal } = row.cupRun;
    totals.seasons++;
    totals.games += moments.ties.length;
    totals.extra += moments.ties.filter(t => t.extra).length;
    totals.decisions += pokal.calls.filter(c => c.extra).length;
    totals.shootouts += moments.ties.filter(t => t.shootout).length;
    totals.kicks += pokal.calls.filter(c => c.kick).length;
    totals.cups += Number(row.domesticCup);
  }
  console.log('Extra-time career sweep', JSON.stringify(totals));
  return { quarter, dresden, augsburg, final, sub, derby };
}
