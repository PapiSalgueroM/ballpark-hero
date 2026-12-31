// Keep the original quick-season comparison in its original order. These
// additional cases use the stable academy IDs enabled for new careers.
import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { createHash } from 'node:crypto';

const { outputFiles } = await build({
  stdin: { resolveDir: process.cwd(), contents: `
    export * as cm from './src/lib/clubManager';
    export { turnOnNoSack } from './src/lib/clubManagerStart';
    export { ensureAllEraRosters } from './src/lib/clubManagerEras';
    export { keyedRng } from './src/lib/keyedRng';
    export { openTrainingYear } from './src/lib/clubManagerTrainingHistory';` },
  platform: 'node', format: 'esm', bundle: true, write: false, logLevel: 'error',
});
const game = await import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64'));
await game.ensureAllEraRosters();
const { cm } = game;
const hash = x => createHash('sha256').update(JSON.stringify(x)).digest('hex');
const cases = [
  ['Saint-Étienne', 'era2010', 20100915], ['Montpellier', 'era2010', 20100915],
  ['Lyon', 'era2010', 20100915], ['GFC Ajaccio', 'era2015', 20150902],
  ['Darmstadt', 'era2015', 20150904], ['West Brom', 'era2015', 20150904],
];

function start([team, era, historicalRoster], stable) {
  let tick = Date.UTC(2026, 7, 1);
  Date.now = () => tick++;
  Math.random = game.keyedRng('compare season|' + team + '|' + era);
  const state = cm.startCareer(team, era, undefined, undefined, undefined, undefined, {
    inSeasonRatings: true, marketFit: true, historicalMatchdayCover: 1, historicalRoster,
    historicalTransferCover: 1, ...(stable && { historicalAcademyIds: 1 }),
  });
  assert.equal(state.historicalRoster, historicalRoster);
  assert.equal(state.historicalAcademyIds, stable ? 1 : undefined);
  return state;
}

function season(entry) {
  let s = start(entry, true);
  s = game.turnOnNoSack(game.openTrainingYear(cm.beginLeagueCoachSeason({ ...s, worldRatingSeason: s.season })));
  const snapshots = [hash(s)];
  for (let i = 0; i < 100; i++) {
    const step = cm.playNextEntry(s, { skipHalftime: true });
    assert.ok(!step.blocked);
    snapshots.push(hash(step));
    if (step.kind === 'seasonOver') {
      assert.ok(i > 20);
      return snapshots;
    }
    s = step.state;
  }
  assert.fail(entry[0] + ' season did not finish');
}

const random = Math.random;
const now = Date.now;
try {
  const first = cases.map(season);
  for (let i = cases.length - 1; i >= 0; i--) {
    // Another career can have allocated youth IDs before this one started.
    const legacy = start(cases[3], false);
    assert.ok(legacy.squad.some(p => p.id.startsWith('youth-')));
    const replay = season(cases[i]);
    assert.deepEqual(replay, first[i], cases[i][0] + ' changed after an older save');
    console.log(cases[i][0], replay.length, 'states matched in reverse order');
  }
} finally {
  Math.random = random;
  Date.now = now;
}
