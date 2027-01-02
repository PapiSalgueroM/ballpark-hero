// Check season-one access independently of the club strength used in legacy replays.
// Run with SIM_NETWORK=offline. No disk or account saves.
import assert from 'node:assert/strict';
import { build } from 'esbuild';

const { outputFiles } = await build({
  stdin: { resolveDir: process.cwd(), contents: `
    export * as cm from './src/lib/clubManager';
    export { ensureEraRosters } from './src/lib/clubManagerEras';
    export { worldUclView } from './src/lib/clubManagerWorldView';
    export { keyedRng } from './src/lib/keyedRng';
  ` }, platform: 'node', format: 'esm', bundle: true, write: false, logLevel: 'error',
});
const { cm, ensureEraRosters, worldUclView, keyedRng } = await import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64'));
const random = Math.random;
const rules = { historicUclField: true };
const byYear = { era2005: 17, era2010: 16, era2015: 17, era2020: 19 };
const order = view => view.groups.map(group => group.rows.map(r => r.club));
try {
  for (const [era, count] of Object.entries(byYear)) {
    await ensureEraRosters(era);
    const field = cm.ERA_UCL_FIELDS[era].map(e => e.name).sort();
    assert.equal(new Set(field).size, 32);
    const clubs = cm.ERA_LEAGUES[era].flatMap(l => l.clubs);
    assert.equal(new Set(clubs).size, 98);
    const added = [], removed = [];
    let entrants = 0;
    for (const club of clubs) {
      const label = era + ' | ' + club;
      const inGroup = field.includes(club);
      assert.equal(cm.historicalUclPlace(era, club), inGroup, label);
      Math.random = keyedRng(label);
      const legacy = cm.startCareer(club, era);
      const oldView = worldUclView(legacy);
      assert.ok(oldView, label);
      if (!!legacy.uclGroup !== inGroup) (inGroup ? added : removed).push(club);
      const oldSave = JSON.stringify(legacy);
      Math.random = keyedRng(label);
      const career = cm.startCareer(club, era, undefined, undefined, undefined, undefined, rules);
      const draw = worldUclView(career);
      assert.equal(career.clubName, club);
      assert.equal(draw.mode, inGroup ? 'in' : 'watching', label);
      assert.equal(draw.standIn, undefined, label);
      assert.equal(draw.groups.length, 8, label);
      assert.deepEqual(order(draw).flat().sort(), field, label);
      assert.deepEqual([...draw.clubs].sort(), field, label);
      assert.equal(!!career.uclGroup, inGroup, label);
      if (inGroup) entrants++;
      for (const [original, text] of [[oldView, oldSave], [draw, JSON.stringify(career)]]) {
        const reloaded = worldUclView(cm.loadCareer(text));
        assert.equal(reloaded.mode, original.mode, label);
        assert.deepEqual(order(reloaded), order(original), label);
        assert.deepEqual(reloaded.standIn, original.standIn, label);
      }
    }
    assert.equal(entrants, count, era);
    console.log(JSON.stringify({ era, starts: clubs.length, entrants, added, removed }));
  }
  assert.equal(cm.historicalUclPlace('now', 'Everton'), null);
  assert.equal(cm.historicalUclPlace('era2015', 'Paris Saint-Germain'), true);
  console.log('392 starts, 784 reloads. Old and new draws survived.');
} finally {
  Math.random = random;
}
