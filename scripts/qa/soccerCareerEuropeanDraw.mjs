import assert from 'node:assert/strict';

// Independently trace all 24 positions in the knockout draw. Times are
// public match windows, not the number of games the user's club has played.
export function verifyDraw(rounds, table, through, club, ownGames = []) {
  assert.ok(rounds);
  assert.equal(rounds.length, Math.floor(through / 2) + 1);
  const ranks = new Map(table.map((r, i) => [r.club, i + 1]));
  const field = table.slice(0, 24).map(r => r.club);
  const remaining = new Set(field);
  const played = [];
  let previous;
  for (const [index, stage] of rounds.entries()) {
    const final = index === 4;
    const legs = final ? 1 : 2;
    const done = Math.min(through - index * 2, legs);
    assert.equal(stage.round, ['PO', 'R16', 'QF', 'SF', 'Final'][index]);
    assert.equal(stage.ties.length, [8, 8, 4, 2, 1][index]);
    assert.equal(stage.dates.length, legs);
    if (final) {
      const hosts = { '31 May 2025': 'Allianz Arena, Munich', '30 May 2026': 'Puskás Aréna, Budapest' };
      assert.ok(Object.hasOwn(hosts, stage.dates[0]), stage.dates[0]);
      assert.equal(stage.venue, hosts[stage.dates[0]]);
    } else assert.equal(stage.venue, undefined);
    const clubs = stage.ties.flatMap(tie => [tie.home, tie.away]);
    assert.equal(clubs.length, new Set(clubs).size);
    assert.deepEqual(new Set(clubs), index ? remaining : new Set(field.slice(8)));
    if (!index) assert.deepEqual(new Set(stage.ties.map(t => t.nextSeed)), new Set(field.slice(0, 8)));
    for (const [slot, t] of stage.ties.entries()) {
      const { home, away, nextSeed, scores, winner } = t;
      if (!index) {
        const low = ranks.get(home), high = ranks.get(away);
        assert.ok(low >= 17 && low <= 24 && high >= 9 && high <= 16);
        assert.equal(Math.ceil(low / 2) + Math.ceil(high / 2), 17);
        assert.equal(Math.ceil(ranks.get(nextSeed) / 2), Math.ceil((low - 16) / 2));
      } else if (index === 1) {
        assert.equal(home, previous[slot].winner);
        assert.equal(away, previous[slot].nextSeed);
      } else {
        const winners = previous.slice(slot * 2, slot * 2 + 2).map(m => m.winner);
        assert.deepEqual([home, away], final ? winners : winners.reverse());
      }
      assert.equal(scores.length, done);
      for (const score of scores) {
        assert.equal(score.length, 2);
        assert.ok(score.every(n => Number.isSafeInteger(n) && n >= 0));
      }
      if (done < legs) {
        for (const field of ['winner', 'penalties', 'extraTime']) assert.equal(Object.hasOwn(t, field), false);
      } else {
        assert.ok([home, away].includes(winner));
        assert.ok(remaining.delete(winner === home ? away : home));
        const margin = scores.reduce((sum, [a, b]) => sum + a - b, 0);
        if (margin) assert.equal(winner, margin > 0 ? home : away);
        if (t.penalties) {
          assert.equal(margin, 0);
          assert.ok(t.extraTime);
          const [a, b] = t.penalties;
          assert.notEqual(a, b);
          assert.equal(winner, a > b ? home : away);
        }
      }
      if (club !== home && club !== away) continue;
      for (const [i, score] of scores.entries()) {
        played.push([stage.round, club === home ? away : home, i + 1, ...(club === home ? score : [...score].reverse())]);
      }
    }
    previous = stage.ties;
  }
  if (through !== 9) return;
  assert.equal(remaining.size, 1);
  assert.equal(previous[0].winner, [...remaining][0]);
  assert.deepEqual(played, ownGames.map(g => [g.round, g.opponent, g.leg, g.goalsFor, g.goalsAgainst]));
}

// Results can be revealed, never rewritten. This includes the first leg
// of a tie which changes the contingent route after the player goes out.
export function compareDraws(previous, next) {
  assert.ok(next.length >= previous.length);
  for (const [i, stage] of previous.entries()) {
    const current = next[i];
    assert.equal(current.round, stage.round);
    assert.deepEqual(current.dates, stage.dates);
    for (const [j, tie] of stage.ties.entries()) {
      const t = current.ties[j];
      assert.equal(t.home, tie.home);
      assert.equal(t.away, tie.away);
      assert.equal(t.nextSeed, tie.nextSeed);
      assert.deepEqual(t.scores.slice(0, tie.scores.length), tie.scores);
      if (tie.winner) assert.deepEqual(tie, t);
    }
  }
}
