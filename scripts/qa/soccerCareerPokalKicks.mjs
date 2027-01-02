// Additional fixtures for soccerCareerPokal.mjs --playable --kicks.
// Every branch starts from the same serialized stop before the kick.
import assert from 'node:assert/strict';

export function checkKicks({ history, kickoff, reload, call, current, reach, settle, advance, previous, clubs, seed }) {
  const start = (year, offset, position, i) => reach(kickoff(year, offset, true, position, 0, true, 'Jo Fields', true), i);
  const prepare = (ready, pick) => {
    const played = call(ready, 'play');
    return pick ? call(played, pick) : played;
  };
  let branches = 0;
  function branch(stop, aim, won, score, sequence) {
    const v = current(stop);
    assert.equal(v.step, 'kick');
    assert.equal(v.minute, 120);
    assert.equal(v.score[0], v.score[1]);
    assert.equal(v.result, undefined);
    const { before, first, kicks, keeper } = v.kick;
    assert.deepEqual(history.shootoutScore(first, kicks), { score: before, finished: false });
    assert.equal(kicks.length, Number(first !== Number(keeper)));
    assert.ok(sequence.startsWith(kicks));
    for (const step of ['play', 'sim', 'confirm', 'shoot', 'rush', 'outside']) {
      assert.equal(advance(stop, { kind: 'pokal', fixture: v.fixture, step }), stop);
    }
    for (const kind of ['round', 'next-decision', 'finish']) assert.equal(advance(stop, { kind }), stop);
    assert.equal(advance(stop, { kind: 'pokal', fixture: v.fixture + '2', step: aim }), stop);
    const done = call(reload(stop), aim);
    const result = current(done);
    assert.equal(result.step, 'result');
    assert.deepEqual(result.score, v.score);
    assert.deepEqual(result.events, v.events);
    assert.equal(result.result.appearance.offAt, 121);
    assert.equal(result.result.won, won);
    assert.deepEqual(result.result.penalties, score);
    assert.equal(result.result.shootout.kicks, sequence);
    const { player } = result.result.shootout;
    assert.equal(player.aim, aim);
    assert.equal(player.keeper, keeper);
    assert.equal(player.mine, kicks.length);
    assert.equal(player.scored, sequence[player.mine] === '1');
    const i = done.pendingPlayedLeague.pokal.calls.length - 1;
    const { saved, row, winner, next } = settle(done);
    const cup = history.savedSeasonCompetitions(saved, row).find(q => q.id === 'domestic');
    assert.deepEqual(row.cupRun.pokal.calls[i].kick, player);
    assert.deepEqual(row.cupRun.moments.ties[i].shootout, { first, kicks: sequence });
    const steps = history.savedCupSteps(saved, row, cup, i).filter(s => s.shootout);
    assert.equal(steps.length, sequence.length);
    assert.deepEqual(steps.at(-1).score, score);
    assert.ok(steps[player.mine].detail.includes(aim));
    assert.equal(steps.filter(s => /You aimed|You dived|You stayed in the centre/.test(s.detail)).length, 1);
    for (const damage of [
      run => { run.pokal.calls[i].kick.scored = !player.scored; },
      run => { run.pokal.calls[i].kick.aim = 'outside'; },
      run => { run.pokal.calls[i].kick.mine++; },
      run => { run.moments.ties[i].shootout.kicks += '1'; },
    ]) {
      const corrupted = structuredClone(row);
      damage(corrupted.cupRun);
      assert.equal(history.readPokalBracket(corrupted), null);
      assert.equal(history.readCupRun(corrupted), null);
      assert.equal(history.readPokalPlayer(corrupted), null);
      assert.deepEqual(history.savedCupSteps(saved, corrupted, cup, i), []);
    }
    // Continue the same player through another full year, then reconstruct
    // the previous tie without touching the newer cup or the serialized save.
    seed(1388345438 + row.year + 1);
    const opening = reload(history.E.advanceProSeason(next, clubs, true, false, false, true));
    assert.equal(current(opening)?.round, 'First round', 'Next cup for ' + row.year + ' ' + opening.phase);
    const following = settle(opening).next;
    assert.equal(following.seasons.at(-1).year, row.year + 1);
    const raw = history.saves.serializeSoccerCareerSave(following, 1);
    const prior = following.seasons.at(-2);
    assert.deepEqual(prior.cupRun, row.cupRun);
    const replay = history.savedSeasonCompetitions(following, prior).find(q => q.id === 'domestic');
    assert.deepEqual(history.savedCupSteps(following, prior, replay, i).filter(s => s.shootout), steps);
    assert.equal(history.saves.serializeSoccerCareerSave(following, 1), raw);
    branches++;
    console.log('Kick', row.year, v.opponent, v.position, aim, score, sequence.length, 'goals and assists', row.goals, row.assists);
    return { row, result, winner, saved };
  }
  const dresden = prepare(start(2012, 0, 'ST', 1), 'shoot');
  assert.deepEqual(current(dresden).kick, { first: 1, keeper: false, kicks: '1', hint: 'right', before: [0, 1] });
  const through = branch(dresden, 'left', true, [5, 4], '1111111101');
  const out = branch(dresden, 'right', false, [5, 6], '1011111101001110');
  assert.equal(through.result.result.nextOpponent, 'Braunschweig');
  assert.equal(out.result.result.nextOpponent, undefined);
  assert.deepEqual(through.row.playedLeague, out.row.playedLeague);
  assert.deepEqual(through.row.pokalPlayer.ties.slice(0, 2), out.row.pokalPlayer.ties);
  assert.deepEqual(out.row.cupRun.moments, previous.cupRun.moments);
  assert.deepEqual(out.row.cupRun.pokalScores, previous.cupRun.pokalScores);
  assert.deepEqual([out.row.goals, out.row.assists], [10, 3]);

  const leverkusen = prepare(start(2019, 11, 'GK', 4), 'rush');
  const saved = branch(leverkusen, 'left', true, [4, 3], '011011011001');
  const conceded = branch(leverkusen, 'centre', false, [3, 4], '1110110110');
  assert.deepEqual(saved.row.pokalPlayer.ties.slice(0, 5), conceded.row.pokalPlayer.ties);
  assert.equal(saved.row.cupRun.stages.length, 6);
  assert.equal(conceded.row.cupRun.stages.length, 5);
  assert.equal(saved.result.result.shootout.player.scored, false);

  // No regulation attempt for this substitute. Play still reaches the shootout.
  const final = start(2005, 7, 'ST', 5);
  const simulated = current(call(final, 'sim'));
  assert.equal(simulated.step, 'result');
  assert.equal(simulated.result.shootout.player, undefined);
  const berlin = prepare(final);
  const cup = branch(berlin, 'left', true, [4, 3], '110110001101');
  const beaten = branch(berlin, 'right', false, [1, 3], '100110001');
  assert.equal(cup.winner, 'Bayern Munich');
  assert.equal(beaten.winner, 'Mainz');
  assert.deepEqual(cup.row.cupRun.pokalScores.slice(0, 62), beaten.row.cupRun.pokalScores.slice(0, 62));
  assert.deepEqual(cup.row.pokalPlayer, beaten.row.pokalPlayer);
  for (const k of ['goals', 'assists', 'apps', 'cleanSheets']) assert.equal(cup.row[k], beaten.row[k]);
  const early = prepare(start(2009, 7, 'ST', 2), 'shoot');
  branch(early, 'left', false, [1, 4], '1010111');
  branch(early, 'right', true, [6, 5], '11101111011101');
  // No kick for players who didn't finish the match.
  for (const [year, offset, position, round, choice, role, off] of [
    [2015, 7, 'CB', 0, 'press', 'starter', 77],
    [2018, 7, 'GK', 1, null, 'injured', 0], [2005, 0, 'CB', 3, null, 'rested', 0],
  ]) {
    const c = prepare(start(year, offset, position, round), choice);
    const v = current(c);
    assert.equal(v.step, 'result');
    assert.equal(v.role, role);
    assert.equal(v.result.appearance.offAt, off);
    assert.ok(v.result.shootout.kicks.length > 0);
    assert.equal(v.result.shootout.player, undefined);
    assert.equal(advance(c, { kind: 'pokal', fixture: v.fixture, step: 'left' }), c);
    settle(c);
  }
  console.log('Checked', branches, 'shootout branches and three ineligible appearances');
  return { dresden, leverkusen, berlin };
}
