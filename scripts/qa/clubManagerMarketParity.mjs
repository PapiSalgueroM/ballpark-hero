// TZ=UTC node scripts/qa/clubManagerMarketParity.mjs /path/to/previous/checkout
// Compare actual market reads, transfer decisions and purchases across builds.
// Use a separate module for each tree and never write either career to disk.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { realpathSync } from 'node:fs';
import { build } from 'esbuild';

const prior = realpathSync(process.argv[2]);
const current = realpathSync(process.cwd());
assert.notEqual(prior, current);
const hash = value => createHash('sha256').update(JSON.stringify(value)).digest('hex');
async function load(resolveDir) {
  const { outputFiles } = await build({
    stdin: { resolveDir, contents: `
      export * as cm from './src/lib/clubManager';
      export { ensureAllEraRosters, projectedWorldFor } from './src/lib/clubManagerEras';
      export { keyedRng } from './src/lib/keyedRng';
    ` },
    platform: 'node', format: 'esm', bundle: true, write: false, logLevel: 'error',
  });
  const game = await import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64'));
  await game.ensureAllEraRosters();
  return game;
}

const eras = ['now', 'era2005', 'era2010', 'era2015', 'era2020'];
function look(game, era, side) {
  const { cm } = game;
  let tick = Date.UTC(2026, 7, 1);
  Date.now = () => tick++;
  Math.random = game.keyedRng('check market|' + era + '|' + side);
  const start = cm.startCareer(side, era, undefined, undefined, undefined, undefined, { latestRosters: true });
  const before = hash(start);
  const list = cm.buildMarket(start);
  const listing = hash(list);
  assert.ok(list.length > 100);
  assert.ok(list.every(p => p.club !== side));
  const offers = list.map(p => cm.transferApproach(start, p));
  const i = list.findIndex((p, i) => !offers[i].refusal && p.position !== 'GK' && offers[i].askingFee <= start.budget / 2);
  assert.ok(i >= 0, era + ' ' + side);
  const player = list[i];
  const signed = cm.buyPlayer(start, player);
  assert.ok(signed && signed.budget < start.budget);
  const loaded = cm.loadCareer(JSON.stringify(cm.trimCareer(signed)));
  assert.ok(loaded.squad.some(p => p.name === player.name));
  const after = cm.buildMarket(loaded);
  assert.ok(!after.some(p => p.name === player.name && p.club === player.club));
  assert.equal(hash(start), before, 'The purchase changed its input');
  assert.equal(hash(list), listing, 'Purchase mutated the open listing');
  assert.equal(hash(cm.buildMarket(start)), listing, 'The original save lost a player');
  return { before, count: list.length, list: listing, asks: hash(offers), bought: player.name,
    spent: start.budget - signed.budget, loaded: hash(loaded), remaining: hash(after), nextRandom: Math.random() };
}

const now = Date.now, random = Math.random;
try {
  const previous = await load(prior), next = await load(current);
  let prices = 0, worlds = 0, purchases = 0;
  for (const era of eras) {
    for (const club of ['Everton', 'Arsenal']) {
      const expected = look(previous, era, club);
      assert.deepEqual(look(next, era, club), expected, era + ' ' + club);
      prices += expected.count;
      purchases++;
      console.log(era, club, expected.count, expected.bought, expected.spent, expected.asks);
    }
  }
  // More projections than the live cache retains. Return to the oldest
  // worlds and compare the values again, including unseeded old saves.
  for (const era of eras) {
    for (const y of [0, 1, 5, 15]) {
      for (const seed of [undefined, 0, 4294967295]) {
        const before = hash(previous.projectedWorldFor(era, y, seed));
        assert.equal(hash(next.projectedWorldFor(era, y, seed)), before, [era, y, seed].join(' '));
        worlds++;
      }
    }
  }
  for (const era of eras) for (const side of ['Everton', 'Arsenal']) {
    assert.deepEqual(look(next, era, side), look(previous, era, side), 'Revisit ' + era + ' ' + side);
  }
  console.log('Market replay', JSON.stringify({ prices, worlds, purchases, revisits: purchases }));
} finally { Date.now = now; Math.random = random; }
