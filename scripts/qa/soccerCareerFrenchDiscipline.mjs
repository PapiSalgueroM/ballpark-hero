// node scripts/qa/soccerCareerFrenchDiscipline.mjs
// Compare the prior score stream with the card rule on the same 7,000 seasons.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { game } from './soccerCareerSerieA.mjs';

for (const year of [2009, 2010, 2011, 2012, 2013, 2014, 2015, 2016]) {
  const { clubs } = JSON.parse(readFileSync('src/data/frenchCareerCalendar' + year + '.json', 'utf8'))[year];
  const members = clubs.map(club => ({ club, strength: 61 }));
  const stats = { year, games: 0, goals: 0, draws: 0, groups: 0, separated: 0, boundaries: 0, pending: 0 };
  const totals = { home: [0, 0], away: [0, 0] };
  for (let seed = 1; seed <= 1000; seed++) {
    const club = clubs[Math.floor((seed - 1) / 50)];
    const input = { league: 'Ligue 1', year, seed, club, members, frenchCalendar: 'ligue-1-v1',
      ...(year === 2016 && { frenchPlayoff: 'ligue-1-2016-v1' }),
      player: { position: 'ST', goalShare: 0, assistShare: 0, appearances: Array(38).fill(null) } };
    const legacy = game.openPlayedLeague(input);
    let ledger = game.openPlayedLeague({ ...input, frenchDiscipline: 1 });
    assert.equal(ledger.edition, legacy.edition);
    for (let week = 0; week < 38; week++) ledger = game.advancePlayedLeague(ledger);
    const final = game.playedLeagueView(JSON.parse(JSON.stringify(ledger)));
    const old = game.playedLeagueView({ ...legacy, rounds: ledger.rounds });
    assert.equal(final.roundsPlayed, 38);
    assert.equal(final.table.length, 20);
    assert.deepEqual(final.table, game.playedLeagueStandings(ledger));
    const rows = new Map(clubs.map(name => [name, { yellow: 0, red: 0 }]));
    for (const round of final.rounds) {
      for (const [i, match] of round.matches.entries()) {
        const { cards, ...result } = match;
        assert.deepEqual(result, old.rounds[round.round - 1].matches[i]);
        stats.games++;
        stats.goals += match.homeGoals + match.awayGoals;
        stats.draws += Number(match.homeGoals === match.awayGoals);
        for (const side of ['home', 'away']) {
          const row = rows.get(match[side]);
          row.yellow += cards[side].yellow;
          row.red += cards[side].red;
          totals[side][0] += cards[side].yellow;
          totals[side][1] += cards[side].red;
        }
      }
    }
    const groups = new Map();
    for (const row of final.table) {
      const { yellow, red } = rows.get(row.club);
      const { discipline, place, ...rest } = row;
      const original = old.table.find(t => t.club === row.club);
      assert.equal(row.played, 38);
      assert.deepEqual({ ...rest, place: original.place }, original);
      assert.equal(discipline.yellow, yellow);
      assert.equal(discipline.red, red);
      assert.equal(discipline.points, yellow + 3 * red);
      const key = discipline.tiedGroup;
      if (key === undefined) assert.equal(place, original.place);
      else {
        if (!groups.has(key)) groups.set(key, []);
        groups.get(key).push(row);
      }
    }
    for (const group of groups.values()) {
      stats.groups++;
      assert.ok(group.length > 1);
      const base = group[0];
      for (const row of group.slice(1)) {
        assert.equal(row.points, base.points);
        assert.equal(row.goalDifference, base.goalDifference);
        assert.equal(row.goalsFor, base.goalsFor);
        assert.ok(row.discipline.points >= base.discipline.points);
        if (row.discipline.points !== base.discipline.points) {
          assert.ok(row.place > base.place);
          stats.separated++;
        }
      }
    }
    if (old.tiebreak) stats.boundaries++;
    if (final.tiebreak) {
      const tied = final.table.filter(row => final.tiebreak.clubs.includes(row.club));
      assert.equal(new Set(tied.map(row => row.discipline.points)).size, 1);
      assert.ok(old.tiebreak);
      stats.pending++;
    }
    if (year === 2010 && seed === 648) {
      // Article 307 is exhausted. Keep the game's own decider until the
      // user resolves it. A reload must not decide who goes down.
      assert.deepEqual(final.tiebreak.clubs, ['Monaco', 'Valenciennes']);
      assert.deepEqual([final.tiebreak.firstPlace, final.tiebreak.lastPlace], [17, 18]);
      assert.deepEqual(final.table.slice(16, 18).map(r => [r.club, r.place, r.points, r.discipline.points]),
        [['Monaco', 17, 43, 87], ['Valenciennes', 17, 43, 87]]);
      const json = JSON.stringify(ledger);
      assert.equal(game.playedLeagueFinalOrder(ledger), null);
      const resolved = game.settlePlayedLeagueTiebreak(JSON.parse(json), final.tiebreak.id);
      const ranked = game.playedLeagueFinalOrder(JSON.parse(JSON.stringify(resolved)));
      assert.deepEqual(ranked.slice(16, 18).sort(), ['Monaco', 'Valenciennes']);
      assert.deepEqual(game.playedLeagueFinalOrder(game.settlePlayedLeagueTiebreak(ledger, final.tiebreak.id)), ranked);
      assert.deepEqual(resolved.rounds, ledger.rounds);
      assert.equal(JSON.stringify(ledger), json);
    }
    if (year === 2015 && seed === 609) {
      assert.deepEqual(old.tiebreak.clubs, ['Angers', 'Saint-Étienne']);
      assert.equal(final.tiebreak, null);
      assert.deepEqual(final.table.slice(2, 4).map(r => [r.club, r.place, r.discipline.points]),
        [['Angers', 3, 88], ['Saint-Étienne', 4, 97]]);
    }
    if (year === 2016 && !old.tiebreak && !final.tiebreak) {
      assert.equal(final.frenchPlayoff.second, final.table[17].club);
      if (old.table[17].club === final.table[17].club) assert.deepEqual(final.frenchPlayoff, old.frenchPlayoff);
    }
  }
  assert.equal(stats.games, 380000);
  if (year === 2015) {
    assert.equal(stats.goals, 996635);
    assert.equal(stats.draws, 98623);
    assert.equal(stats.boundaries, 1);
  }
  // Compare both venues with the complete games in each sample. A rare
  // dismissal count has more relative sampling variation than a booking.
  const [games, home, away] = year === 2009 ? [380, [575, 42], [753, 45]] : year === 2010 ? [380, [548, 29], [707, 52]] : year === 2011 ? [380, [624, 37], [759, 71]] : year === 2012 ? [380, [552, 38], [688, 69]] : year === 2013 ? [380, [552, 39], [639, 51]] : year === 2014 ? [380, [592, 33], [683, 45]] : year === 2015 ? [380, [660, 60], [768, 57]] : [379, [581, 27], [670, 71]];
  for (const [side, target] of Object.entries({ home, away })) {
    for (const [i, count] of target.entries()) {
      const ratio = totals[side][i] / stats.games / (count / games);
      assert.ok(Math.abs(1 - ratio) < (i === 0 ? 0.01 : 0.04), side + ' ratio ' + ratio);
    }
  }
  console.log(JSON.stringify({ ...stats, totals }));
}
