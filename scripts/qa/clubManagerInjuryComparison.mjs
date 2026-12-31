// TZ=UTC node scripts/qa/clubManagerInjuryComparison.mjs [--prior /path/to/08fa006c3]
// For the treatment room alone, add --browser [--webkit] to --prior and set PORT.
// Use the same 120 starts in each run. Include the cup matches between league games.
// Neither the simulated clubs nor the dates identify the reporter's actual save.
import assert from 'node:assert/strict';
import { realpathSync } from 'node:fs';
import { build } from 'esbuild';
import { injuryHistory, modernOpening } from './clubManagerOpeningInjuries.mjs';
import { previousEngine, previousOpening } from './clubManagerPriorEngine.mjs';

const index = process.argv.indexOf('--prior');
const reference = index !== -1;
const opening = reference ? previousOpening : modernOpening;
const { outputFiles } = await build({
  stdin: { resolveDir: process.cwd(), contents: `
    export * as cm from './src/lib/clubManager';
    export { turnOnNoSack } from './src/lib/clubManagerStart';
    export { ensureAllEraRosters } from './src/lib/clubManagerEras';
    export { keyedRng } from './src/lib/keyedRng';
    export { openTrainingYear } from './src/lib/clubManagerTrainingHistory';
  ` },
  platform: 'node', format: 'esm', bundle: true, write: false, logLevel: 'error',
});
const current = await import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64'));
await current.ensureAllEraRosters();
const source = reference && realpathSync(process.argv[index + 1]);
if (reference) assert.notEqual(source, realpathSync(process.cwd()));
const game = reference ? await previousEngine(source) : current;
const { cm } = current;
const six = bins => bins.slice(6).reduce((sum, count) => sum + count, 0);
const records = s => s.squad.map(p => [p.id, p.injuryWeeks, p.matchInjury, p.majorInjury, p.suspendedMatches]);
let first;
function onMatch(s, seed, league, today, upcoming) {
  // Recover a naturally crowded treatment room, without fabricating injuries.
  // Loading the earlier save must preserve each player's original diagnosis.
  if (!reference || first || today.length !== 6 || upcoming.length >= today.length) return;
  const save = JSON.stringify(s);
  first = { seed, week: s.week, leagueBeforeMatch: league, save };
  console.log('Six recovering, fewer at kickoff', seed, s.clubName, s.week, upcoming.length);
}

if (process.argv.includes('--browser')) {
  assert.ok(reference, 'Supply --prior for the unmodified Crystal Palace save');
  // Preserve the eight-club sequence. Isolating Palace changes the opening world.
  injuryHistory(game, 0, 8, { opening, extended: true, onMatch });
  assert.equal(first?.seed, 7);
  assert.equal(first.week, 30);
  const { checkTreatmentRoom } = await import('./clubManagerTreatmentRoom.mjs');
  await checkTreatmentRoom(cm, first.save);
} else {
  compare();
}

function compare() {
  const { periods, reloads } = injuryHistory(game, 0, 120, { opening, extended: true, onMatch });
  assert.equal(reloads, 600);
  const summary = periods.map(p => [p.league, six(p.hurt), six(p.out), six(p.next), six(p.today), six(p.kickoff), p.long]);
  console.log('Through round, six different, six together, six at kickoff, six now, six next, 125+ days', summary);
  if (reference) {
    assert.deepEqual(summary.slice(-2), [[12, 67, 3, 0, 0, 0, 16], [24, 113, 18, 12, 4, 2, 27]]);
    assert.ok(first);
    const state = cm.loadCareer(first.save);
    assert.ok(state);
    assert.deepEqual(records(state), records(JSON.parse(first.save)));
    assert.deepEqual(records(cm.loadCareer(JSON.stringify(state))), records(state));
    console.log('Preserved all injuries and suspensions on upgrade and reload');
  } else {
    assert.deepEqual(periods[2].next, [7, 44, 48, 19, 2]);
    for (const p of periods.slice(-2)) {
      assert.equal(six(p.out), 0);
      assert.equal(six(p.next), 0);
      assert.ok(six(p.hurt) > 0 && p.long > 0);
      assert.ok(six(p.hurt) < (p.league === 12 ? 67 : 113));
      assert.ok(p.long < (p.league === 12 ? 16 : 27));
    }
  }
}
