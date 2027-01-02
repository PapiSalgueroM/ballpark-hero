import assert from 'node:assert/strict';
import { game, opening, seed, clubs } from './soccerCareerSerieA.mjs';

export function season(year, n = 1388345438, club = 'Inter Milan') {
  let state = opening(year, { n, club });
  const view = () => game.readPendingPlayedLeague(state);
  const reload = c => game.parseSoccerCareerSave(game.serializeSoccerCareerSave(c, 1));
  let reads = 0;
  const act = action => {
    const next = game.advanceCareerPlayedLeague(state, clubs, action);
    assert.notStrictEqual(next, state);
    state = reload(next);
    assert.ok(game.isSoccerCareerSave(state));
    reads++;
  };
  const start = view();
  assert.equal(start.coppa?.flat().length, 8);
  assert.ok(start.coppa.flat().every(t => !t.result && !t.games.some(g => g.score)));
  let mid;
  while (reads < 90) {
    const v = view();
    if (v.state === 'finished') break;
    if (!mid && v.coppa.flat().length > 8) mid = state;
    act(v.pending ? { kind: 'goal', id: v.pending.id, choice: 'fast' }
      : v.defensePending ? { kind: 'defense', id: v.defensePending.id, choice: 'fast' }
        : v.tiebreak ? { kind: 'tiebreak', id: v.tiebreak.id } : { kind: 'next-decision' });
  }
  const last = view();
  assert.equal(last.state, 'finished');
  assert.equal(last.coppa.flat().length, 15);
  assert.equal(!!last.coppa[3][0].result, year < 2007);
  const finished = state;
  seed(44);
  act({ kind: 'finish' });
  const row = state.seasons.at(-1);
  const run = game.readCupRun(row);
  assert.ok(run?.coppa, year + ' ' + club + ' ' + state.phase + ' ' + JSON.stringify(row.cupRun)?.slice(0, 300));
  assert.equal(run.coppa.champion === row.club, row.domesticCup);
  assert.equal(state.phone.world.cups['Serie A'], run.coppa.champion);
  assert.equal(state.events.some(message => message.includes('Won the Coppa Italia')), row.domesticCup);
  assert.equal(row.leagueFinish, last.ownPlace);
  assert.equal(row.leagueApps, last.stats.apps);
  const competition = game.savedSeasonCompetitions(state, row).find(c => c.id === 'domestic');
  assert.equal(competition.matches.length, game.coppaTies(run.coppa).length);
  const steps = competition.matches.map((m, i) => {
    const result = game.savedCupSteps(state, row, competition, i);
    assert.ok(result.length > 0);
    const final = result.filter(step => !step.shootout).at(-1);
    assert.deepEqual(final.score, [m.goalsFor, m.goalsAgainst]);
    const tie = game.coppaTies(run.coppa)[i];
    const kicks = result.filter(step => step.shootout);
    if (tie.pens) {
      assert.equal(kicks.length, tie.pens.kicks.length + 1);
      assert.deepEqual(kicks.at(-1).score, [run.stages[i].pensFor, run.stages[i].pensAgainst]);
    } else assert.equal(kicks.length, 0);
    return result;
  });
  return { state, run, row, steps, reads, last, finished, mid };
}

if (process.argv.includes('--audit')) {
  const counts = { seasons: 0, reloads: 0, replays: 0, legs: 0, awayGoals: 0, shootouts: 0, trophies: 0, exits: 0 };
  for (const year of [2005, 2006, 2007]) {
    for (const club of game.historicalSerieAMembers(year, 'Inter Milan')) {
      const { row, run, reads, steps, last, finished, state } = season(year, 1388345438, club);
      // Repeat the last action without the new opt-in. The table and
      // personal line must be identical even if the cup winner changes.
      const legacy = structuredClone(finished);
      delete legacy.historicalCoppa;
      seed(44);
      const previous = game.advanceCareerPlayedLeague(legacy, clubs, { kind: 'finish' }).seasons.at(-1);
      assert.equal(previous.cupRun?.coppa, undefined);
      for (const stat of ['playedLeague', 'leagueApps', 'apps', 'goals', 'assists', 'cleanSheets', 'yellowCards', 'redCards', 'rating']) {
        assert.deepEqual(row[stat], previous[stat], year + ' ' + club + ' ' + stat);
      }
      const damaged = structuredClone(state);
      damaged.seasons.at(-1).cupRun.coppa.field[0][0].legs.pop();
      const repaired = game.repairCareer(damaged).seasons.at(-1);
      assert.equal(repaired.cupRun, undefined);
      assert.deepEqual(repaired.playedLeague, row.playedLeague);
      const league = { ...last };
      delete league.coppa;
      assert.deepEqual(game.playedLeagueView(game.readCareerPlayedLeague(row)), league);
      const ties = game.coppaTies(run.coppa);
      if (!ties.length) counts.exits++;
      const actual = run.coppa.field.flatMap(round => round.flatMap(t => t.legs));
      assert.equal(actual.length, year === 2007 ? 29 : 30);
      assert.equal(run.coppa.field[3][0].legs.length, year === 2007 ? 1 : 2);
      counts.seasons++;
      counts.reloads += reads;
      counts.replays += steps.length;
      counts.legs += ties.reduce((sum, t) => sum + t.legs.length, 0);
      counts.awayGoals += ties.filter(t => t.awayGoals).length;
      counts.shootouts += ties.filter(t => t.pens).length;
      counts.trophies += Number(row.domesticCup);
      assert.equal(Boolean(game.cupExitLine(run)), !row.domesticCup);
      assert.equal(game.cupWinLines(run).length, row.domesticCup ? 4 : 0);
      console.log(year, club, 'ties', steps.length, 'winner', run.coppa.champion, 'season totals', row.apps, row.goals, row.assists);
    }
  }
  console.log(JSON.stringify(counts));
}
