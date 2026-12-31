// Run with TZ=UTC. Optional argument is the previous checkout. Each branch
// uses a separate process because legacy reserve IDs have a module counter.
import { strict as assert } from 'node:assert';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
import { build } from 'esbuild';

if (!process.argv.includes('--child')) {
  const run = (dir, extra) => JSON.parse(execFileSync(process.execPath,
    [fileURLToPath(import.meta.url), '--child', resolve(dir), extra], { encoding: 'utf8' }));
  const standard = run('.', 'standard');
  if (process.argv[2]) assert.deepEqual(run(process.argv[2], 'standard'), standard);
  const background = run('.', 'background');
  assert.deepEqual(background, standard);
  for (const row of standard) console.log(row.era, row.entries, 'identical season steps, summer and reload', row.digest);
  process.exit(0);
}

const { outputFiles } = await build({
  stdin: { resolveDir: process.argv[3], contents: `
    export * as cm from './src/lib/clubManager';
    export { ensureAllEraRosters } from './src/lib/clubManagerEras';
    export { turnOnNoSack } from './src/lib/clubManagerStart';
    export { keyedRng } from './src/lib/keyedRng';
  ` },
  bundle: true, write: false, platform: 'node', format: 'esm', logLevel: 'error',
});
const { cm, ensureAllEraRosters, turnOnNoSack, keyedRng } = await import('data:text/javascript;base64,'
  + Buffer.from(outputFiles[0].contents).toString('base64'));
await ensureAllEraRosters();
const background = process.argv[4] === 'background';
const rows = [];
for (const era of ['legacy', 'now', 'era2005', 'era2010', 'era2015', 'era2020']) {
  Math.random = keyedRng('Summer check|' + era);
  let clock = Date.UTC(2026, 7, 1);
  Date.now = () => clock++;
  const opts = era === 'legacy' ? {} : { academyNameRules: 1, historicalAcademyIds: 1, latestRosters: true,
    historicalMatchdayCover: 1, inSeasonRatings: true, worldRatingTiming: true };
  const start = club => turnOnNoSack(cm.startCareer(club, era === 'legacy' ? 'now' : era,
    undefined, undefined, undefined, undefined, opts));
  const first = start('Arsenal');
  cm.ensureAcademy(first);
  const sample = { id: 'summer-a', name: 'Trial Prospect', age: 18, position: 'RB', source: 'Academy',
    rating: 60, potential: 79, lowGuess: 74, highGuess: 82, flag: '', fee: 0, season: 1, heldThrough: 2 };
  first.academy.prospects.push(sample);
  let state = start('Chelsea');
  state.careerStats.clubsManaged = ['Arsenal', 'Chelsea'];
  if (background) state.academyVisits = [{ club: 'Arsenal', startYear: state.startYear, era: state.eraId,
    season: 1, academy: first.academy, graduates: 0, youthSpend: 0 }];
  const hash = createHash('sha256');
  const take = ({ academyVisits, ...active }) => {
    if (background) assert.equal(academyVisits.length, 1);
    else assert.equal(academyVisits, undefined);
    hash.update(JSON.stringify(active));
  };
  take(state);
  let entries = 0;
  while (state.week < state.calendar.length) {
    const snapshot = JSON.stringify(state);
    const result = cm.playNextEntry(state, { skipHalftime: true });
    assert.equal(JSON.stringify(state), snapshot);
    assert.ok(!result.blocked && result.state.week > state.week);
    state = result.state;
    take(state);
    entries++;
  }
  assert.ok(entries > 20);
  const end = JSON.stringify(state);
  const summer = cm.startNextSeason(state);
  assert.equal(JSON.stringify(state), end);
  assert.equal(summer.season, 2);
  take(summer);
  const reopened = cm.loadCareer(JSON.stringify(summer));
  take(reopened);
  if (background) {
    const away = reopened.academyVisits[0];
    assert.equal(away.season, 2);
    assert.equal(away.youthSpend, 0);
    const prospect = away.academy.prospects.find(p => p.id === sample.id);
    assert.equal(prospect.age, 19);
    assert.equal(prospect.heldThrough, undefined);
    assert.ok(away.academy.prospects.some(p => p.season === 2));
  }
  hash.update(String(Math.random()));
  rows.push({ era, entries, digest: hash.digest('hex') });
}
console.log(JSON.stringify(rows));
