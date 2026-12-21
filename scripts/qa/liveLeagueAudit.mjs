// Compare three ways through the same fixtures, with the same player and role.
// A direct or supporting action can change our score. Nobody else gets a reroll.
import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { createRequire } from 'node:module';

const dir = await mkdtemp(join(tmpdir(), 'career-match-clock-'));
const previous = Math.random;
try {
  const outfile = join(dir, 'league.cjs');
  await build({ stdin: { resolveDir: process.cwd(), contents: `
    export * from './src/lib/soccerCareerPlayedLeague';
    export { matchMark } from './src/lib/soccerCareerLiveMatch';
  ` }, platform: 'node', bundle: true, outfile, alias: { '@': resolve('src') }, logLevel: 'error' });
  const cm = createRequire(import.meta.url)(outfile);
  const count = 8;
  const roles = { GK: [0, 0.002], CB: [0.04, 0.05], CM: [0.13, 0.19], ST: [0.35, 0.12] };
  const supported = ['A teammate covers', 'The forward gets there first', 'The taker feints', 'A winger sprints',
    'The winger gets to the byline', 'The target forward', 'A teammate breaks', 'Two defenders rush',
    'Your marker is tight', 'The keeper charges', 'The keeper has your angle', 'The keeper stays tall'];
  function choice(stop, policy) {
    // Keep the established defensive chances and late shots identical on all paths.
    if (policy === 'skip' || stop.kind !== 'duel') return 'fast';
    const supporting = supported.some(cue => stop.read.includes(cue));
    return supporting === (policy === 'read') ? 'support' : 'commit';
  }
  const reload = data => {
    const restored = cm.readPlayedLeague(JSON.parse(JSON.stringify(data)));
    assert.ok(restored, 'Unreadable match or decision');
    return restored;
  };
  function play(opening, policy) {
    let game = opening, rated = 0, total = 0;
    const others = [], results = [], seen = new Set();
    let view = cm.playedLeagueView(game);
    for (let week = 0; week < 38; week++) {
      const next = view.nextOwn;
      game = cm.playLeagueMinutes(game, { kind: 'kickoff', fixture: next.id });
      let live = cm.playedLeagueView(game).live;
      for (let turn = 0; turn < 2 && live.stop; turn++) {
        const { stop } = live;
        if (stop.kind === 'duel') seen.add(stop.read);
        const input = { kind: 'match-call', id: stop.id, choice: choice(stop, policy) };
        game = reload(cm.playLeagueMinutes(game, input));
        live = cm.playedLeagueView(game).live;
      }
      assert.equal(live.stop, null);
      if (live.appearance) {
        const mark = cm.matchMark(live, 90);
        assert.equal(mark.minutes, live.appearance.offAt - live.appearance.onAt);
        assert.ok(mark.value >= 1 && mark.value <= 10);
        total += mark.value;
        rated++;
      } else assert.equal(cm.matchMark(live, 90), null);
      game = reload(cm.playLeagueMinutes(game, { kind: 'whistle', fixture: next.id }));
      view = cm.playedLeagueView(game);
      const matches = view.rounds[week].matches;
      for (const match of matches) {
        const score = match.homeGoals + '-' + match.awayGoals;
        if (match.id === next.id) results.push(score);
        else others.push(score);
      }
    }
    assert.equal(seen.size, 6);
    const end = view;
    assert.equal(rated, end.stats.apps);
    const mine = end.table.find(row => row.club === end.club);
    return { others, results, points: mine.points, rating: total / rated, goals: end.stats.goals,
      assists: end.stats.assists, cleanSheets: end.stats.cleanSheets, conceded: mine.goalsAgainst };
  }
  Math.random = () => { throw Error('The live engine drew global randomness'); };
  for (const [position, [goalShare, assistShare]] of Object.entries(roles)) {
    const records = { skip: [], read: [], opposite: [] };
    let changed = 0;
    for (let seed = 1; seed <= count; seed++) {
      const game = cm.openPlayedLeague({
        league: 'Premier League', club: 'Club 1', year: 2028, seed, scoring: cm.PLAYED_PREMIER_SCORING_2026_V2,
        members: Array.from({ length: 20 }, (_, i) => ({ club: 'Club ' + (i + 1), strength: 80 + (i % 7) - 3 })),
        player: { position, goalShare, assistShare, appearances: Array.from({ length: 38 }, (_, i) =>
          i % 11 === 0 ? null : { onAt: i % 5 === 0 ? 65 : 1, offAt: i % 7 === 0 ? 78 : 91 }) },
      }, true);
      const original = JSON.stringify(game);
      for (const policy of Object.keys(records)) records[policy].push(play(game, policy));
      assert.equal(JSON.stringify(game), original);
      const normal = records.skip.at(-1), read = records.read.at(-1), opposite = records.opposite.at(-1);
      assert.deepEqual(read.others, normal.others);
      assert.deepEqual(opposite.others, normal.others);
      changed += read.results.filter((score, i) => score !== opposite.results[i]).length;
    }
    const mean = (policy, key) => records[policy].reduce((n, row) => n + row[key], 0) / count;
    const metrics = ['points', 'rating', 'goals', 'assists', 'cleanSheets', 'conceded'];
    console.log(position, changed, 'scores changed across', count * 38, 'fixtures');
    for (const policy of Object.keys(records)) {
      console.log(policy, metrics.map(key => key + ' ' + mean(policy, key).toFixed(2)).join(', '));
    }
    assert.ok(changed > 0);
    assert.ok(mean('read', 'rating') > mean('opposite', 'rating'));
  }
} finally {
  Math.random = previous;
  await rm(dir, { recursive: true, force: true });
}
