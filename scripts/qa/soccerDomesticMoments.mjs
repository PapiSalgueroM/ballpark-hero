// Compare the new match logs with the actual pre-log simulation, in
// memory. Never rewrite the historic draw pin or a player's save.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { resolve } from 'node:path';
import { build } from 'esbuild';

const old = execFileSync('git', ['cat-file', 'blob', '7f9bc48db2b04e4ac90ed2da3f59096e5d2997e0']);
assert.equal(createHash('sha256').update(old).digest('hex'), '9fafa775175dfffc8e193a73a99753ab10b9882c9bc6e665b067634374be6edd');
const { outputFiles } = await build({
  stdin: { contents: `
    export * as original from 'original-cup';
    export * as current from './src/lib/soccerCareerCup';
    export { savedCupMoments } from './src/lib/soccerCareerCupMoments';
    export { FALLBACK_CLUBS } from './src/lib/soccerCareerEngine';
  `, resolveDir: process.cwd() },
  plugins: [{ name: 'pre-log', setup(b) {
    b.onResolve({ filter: /^original-cup$/ }, () => ({ path: 'original-cup', namespace: 'before' }));
    b.onLoad({ filter: /.*/, namespace: 'before' }, () => ({ contents: old, loader: 'ts', resolveDir: resolve('src/lib') }));
  } }],
  platform: 'node', bundle: true, format: 'esm', write: false, logLevel: 'error',
});
const { original, current, savedCupMoments, FALLBACK_CLUBS } = await import('data:text/javascript;base64,' +
  Buffer.from(outputFiles[0].contents).toString('base64'));
const baseline = Math.random;
const stats = { runs: 0, untouched: 0, recordings: 0, matches: 0, shootouts: 0, extraTime: 0, maxChars: 0 };
try {
  Math.random = () => { throw Error('Cup changed the main random stream'); };
  for (const [country, club] of [['England', 'Arsenal'], ['Spain', 'Real Madrid'], ['Germany', 'Bayern Munich'],
    ['Italy', 'Inter Milan'], ['France', 'PSG']]) {
    let recordings = 0;
    for (const year of [2010, 2025, 2026, 2032]) for (let i = 0; i < 100; i++) {
      const opening = { status: current.cupFor(country, year), club, year, won: i % 2 === 0, chance: .3,
        goals: i % 25, apps: 42, clubs: FALLBACK_CLUBS, seedKey: [club, year, i].join('|'), includeOpening: true };
      const before = original.drawCupRun(opening);
      assert.deepEqual(current.drawCupRun(opening), before);
      const input = { ...opening, recordMoments: true };
      const after = current.drawCupRun(input);
      assert.ok(before && after);
      const { moments, ...base } = after;
      assert.deepEqual(base, before);
      stats.runs++;
      if (year < 2026) {
        assert.equal(moments, undefined);
        stats.untouched++;
        continue;
      }
      assert.ok(moments);
      assert.deepEqual(current.drawCupRun(input), after);
      const row = JSON.parse(JSON.stringify({ club, year, domesticCup: input.won, cupRun: after }));
      const run = current.readCupRun(row);
      assert.deepEqual(run, original.readCupRun({ ...row, cupRun: before }));
      stats.recordings++;
      recordings++;
      stats.maxChars = Math.max(stats.maxChars, JSON.stringify(moments).length);
      for (let j = 0; j < run.stages.length; j++) {
        const match = savedCupMoments(row.cupRun.moments, run, year, club, j);
        assert.ok(match, [country, year, i, j].join('|'));
        stats.matches++;
        if (match.game.extra) stats.extraTime++;
        if (match.game.shootout) stats.shootouts++;
        for (const side of [0, 1]) assert.ok(match.shots[side] >= match.onTarget[side] && match.onTarget[side] >= match.goals[side]);
      }
    }
    assert.equal(recordings, 200);
  }
  assert.ok(stats.extraTime > stats.shootouts && stats.shootouts > 0);
  console.log(stats);
} finally {
  Math.random = baseline;
}
