// Results enter this offline check only. No synthetic result enters an academy career.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { game } from './soccerCareerSerieA.mjs';

const actual = JSON.parse(readFileSync('src/test/fixtures/french2020.json', 'utf8'));
const { clubs } = JSON.parse(readFileSync('src/data/frenchCareerCalendar.json', 'utf8'))[2020];
const members = clubs.map(club => ({ club, strength: 61 }));
const input = { league: 'Ligue 1', year: 2020, seed: 35, frenchCalendar: 'ligue-1-v1', members,
  player: { position: 'ST', goalShare: 0, assistShare: 0, appearances: Array(38).fill(null) } };

function fill(club, result, survival = true) {
  const ledger = game.openPlayedLeague({ ...input, club, ...(survival && { frenchPlayoff: 'ligue-1-2020-v1' }) });
  const draw = game.playedLeagueView(ledger);
  let index = 0;
  for (const { matches } of draw.rounds) {
    const scores = matches.map(m => {
      const row = actual[index++];
      assert.deepEqual([m.date, m.sourceRound, m.home, m.away], row.slice(0, 4));
      return result ? result(m.home, m.away) : row.slice(4);
    });
    const [h, a] = scores[matches.findIndex(m => m.home === club || m.away === club)];
    const goals = Array.from({ length: h + a }, (_, i) => ({ minute: i + 10, side: i < h ? 'home' : 'away' }));
    ledger.rounds.push({ scores, goals, appearance: null });
  }
  assert.equal(index, 380);
  return ledger;
}

for (const club of clubs) {
  const table = game.playedLeagueView(fill(club));
  assert.equal(table.table[17].club, 'Nantes');
  assert.equal(table.table[17].points, 40);
  assert.equal(table.frenchPlayoff.second, 'Nantes');
  assert.equal(table.frenchPlayoff.first, table.frenchPlayIns[1].winner);
  assert.equal(table.table[0].club, 'Lille');
  assert.equal(table.table[0].points, 83);
}

// A synthetic draw ties 17th and 18th on every statistic. It must never
// send either club to the barrage while the final place is unsettled.
const rank = name => clubs.indexOf(name) === 17 ? 16 : clubs.indexOf(name);
const score = (home, away) => [Number(rank(home) < rank(away)), Number(rank(away) < rank(home))];
const old = game.playedLeagueView(fill(clubs[16], score, false));
assert.equal(old.state, 'finished');
assert.equal(old.frenchPlayoff, undefined);
assert.deepEqual(old.table.slice(16, 18).map(row => row.place), [17, 17]);
for (const club of clubs.slice(16, 18)) {
  const ledger = fill(club, score);
  const pending = game.playedLeagueView(ledger);
  assert.equal(pending.state, 'tiebreak');
  assert.equal(pending.frenchPlayoff, undefined);
  assert.deepEqual(pending.table.slice(16, 18).map(row => row.place), [17, 17]);
  assert.equal(game.playedLeagueFinalOrder(ledger), null);
  const settled = game.settlePlayedLeagueTiebreak(ledger, pending.tiebreak.id);
  const saved = game.playedLeagueView(JSON.parse(JSON.stringify(settled)));
  assert.equal(saved.state, 'finished');
  assert.deepEqual(saved.table.slice(16, 18).map(row => row.place), [17, 18]);
  assert.equal(saved.frenchPlayoff.second, saved.table[17].club);
}
console.log('Nantes 18th on 40 points in all 20 replays. Both boundary tests waited for a tiebreak. The earlier edition retained its shared position.');
