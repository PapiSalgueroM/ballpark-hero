import assert from 'node:assert/strict';

export const additions = ['Fano', 'Fondi', 'Olbia', 'Sambenedettese', 'Vibonese', 'Virtus Francavilla', 'Viterbese Castrense'];
const sameClubs = (a, b) => assert.deepEqual([...a].sort(), [...b].sort());
const entrants = ties => ties.flatMap(t => [t.games[0].home, t.games[0].away]);

// Check each cup decision against its scoreline. The two-leg away-goals
// rule applies even after extra time, unlike any of the promotion ties.
function checkCup(cup, members) {
  const { groups, direct, rounds, winner, runnerUp, byes } = cup;
  assert.equal(groups.length, 11);
  assert.equal(direct.length, 27);
  sameClubs([...groups.flatMap(g => g.table.map(r => r.club)), ...direct], members);
  for (const { table, results } of groups) {
    assert.equal(table.length, 3);
    assert.equal(Object.keys(results).length, 3);
    for (const r of table) {
      const games = Object.entries(results).filter(([k]) => k.split('|').includes(r.club))
        .map(([k, v]) => k.startsWith(r.club + '|') ? v : [v[1], v[0]]);
      assert.equal(games.length, 2);
      assert.equal(r.pts, games.reduce((n, [a, b]) => n + (a > b ? 3 : a === b ? 1 : 0), 0));
      assert.equal(r.gf, games[0][0] + games[1][0]);
      assert.equal(r.ga, games[0][1] + games[1][1]);
    }
    assert.equal(table[0].pts, Math.max(...table.map(r => r.pts)));
  }
  assert.deepEqual(rounds.map(r => r.ties.length), [6, 16, 8, 4, 2, 1]);
  assert.equal(byes.length, 26);
  let field = [...direct, ...groups.map(g => g.table[0].club)];
  for (const [i, { ties }] of rounds.entries()) {
    sameClubs([...entrants(ties), ...(i === 0 ? byes : [])], field);
    if (i === 5) sameClubs(field, [winner, runnerUp]);
    for (const t of ties) {
      assert.equal(t.games.length, i >= 4 ? 2 : 1);
      const [first] = t.games;
      const { home, away, goals, extra, penalties } = t.games.at(-1);
      let diff = goals[0] - goals[1], awayGoals = false;
      if (i >= 4) {
        assert.deepEqual([first.home, first.away, first.extra, first.penalties], [away, home, undefined, undefined]);
        diff += first.goals[1] - first.goals[0];
        if (!diff) {
          diff = first.goals[1] - goals[1];
          awayGoals = !!diff;
        }
      }
      assert.equal(!!extra, !diff);
      if (extra) {
        diff = extra[0] - extra[1];
        if (!diff && i >= 4 && extra[1]) {
          diff = -1;
          awayGoals = true;
        }
      }
      assert.equal(!!t.awayGoals, awayGoals);
      assert.equal(!!penalties, !diff);
      if (penalties) diff = penalties[0] - penalties[1];
      assert.notEqual(diff, 0);
      assert.equal(t.winner, diff > 0 ? home : away);
    }
    field = ties.map(t => t.winner);
    if (!i) field.push(...byes);
  }
  assert.deepEqual(field, [winner]);
  return 33 + rounds.flatMap(r => r.ties.flatMap(t => t.games)).length;
}

export function checkExpansion(lega, state, log, checkTie) {
  const { groups, promotion: p, cup, ages } = lega;
  sameClubs(Object.keys(ages), state.italianThirdTier);
  assert.ok(Object.values(ages).every(a => a >= 15 && a < 50));
  log.legaCup = checkCup(cup, state.italianThirdTier);
  const ranks = new Map(groups.flatMap(g => g.table.map((r, i) => [r.club, i + 1])));
  const eligible = [cup.winner, cup.runnerUp].find(c => ranks.get(c) >= 3 && ranks.get(c) <= 15);
  if (eligible) assert.equal(p.cupBerth, eligible);
  else assert.equal(ranks.get(p.cupBerth), 3);
  sameClubs(p.byes, [...groups.map(g => g.table[1].club), p.cupBerth]);
  assert.equal(new Set(p.seeds).size, 28);
  assert.equal(p.ties.length, 27);
  let field = p.seeds.filter(c => !p.byes.includes(c));
  let offset = 0;
  for (const [count, legs, rank, neutral] of [[12, 1, true, false], [8, 2, true, false],
    [4, 2, false, false], [2, 1, false, true], [1, 1, false, true]]) {
    const ties = p.ties.slice(offset, offset + count);
    sameClubs(entrants(ties), field);
    for (const tie of ties) {
      assert.equal(!!tie.neutral, neutral);
      if (rank) assert.ok(ranks.get(tie.games.at(-1).home) <= ranks.get(tie.games.at(-1).away));
      checkTie(tie, legs, rank);
      log.playoffs += legs;
    }
    field = ties.map(t => t.winner);
    if (!offset) field.push(...p.byes);
    offset += count;
  }
  assert.deepEqual(field, [p.winner]);
}

export function checkPlayout(group, checkTie) {
  const { table, survival: { direct, out, ties, gaps } } = group;
  const down = [table[19].club];
  const eliminated = [];
  for (const [i, j] of [[15, 18], [16, 17]]) {
    const gap = table[i].pts - table[j].pts;
    assert.equal(gaps[i - 15], gap);
    if (gap > 8) down.push(table[j].club);
    else {
      const tie = ties[eliminated.length];
      assert.deepEqual(entrants([tie]), [table[j].club, table[i].club]);
      eliminated.push(checkTie(tie, 2, true));
    }
  }
  assert.equal(ties.length, eliminated.length);
  sameClubs(direct, down);
  sameClubs(out, [...down, ...eliminated]);
}
