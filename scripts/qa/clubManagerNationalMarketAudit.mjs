// From the repository root. PRIOR_SOURCE may point to a separate, read-only
// checkout of the previous engine for an independent save comparison.
import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { build } from 'esbuild';

async function engine(directory) {
  const { outputFiles } = await build({
    stdin: { resolveDir: directory, contents: `
      export * from './src/lib/clubManager';
      export * from './src/lib/clubManagerNationalXI';
      export { rosterFederation } from './src/lib/clubManagerInternationals';
      export { NATION_CONFED } from './src/lib/soccerInternational';
      export { keyedRng } from './src/lib/keyedRng';
    ` },
    platform: 'node', format: 'esm', write: false, bundle: true, tsconfig: resolve(directory, 'tsconfig.app.json'),
  });
  return import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64'));
}

const game = await engine(process.cwd());
const previous = process.env.PRIOR_SOURCE ? await engine(resolve(process.env.PRIOR_SOURCE)) : game;
const opening = Math.random;
let start;
try {
  Math.random = previous.keyedRng('national slot audit');
  start = previous.startCareer('Everton');
} finally { Math.random = opening; }
const restore = c => game.loadCareer(JSON.stringify(previous.trimCareer(c)));
const appointment = (career, nation) => game.takeNationJob({
  ...career,
  manager: { name: 'Morgan Hall', nationality: nation, background: 'exPlayer', style: 'balanced' },
  careerStats: { ...career.careerStats, played: 200, wins: 130, draws: 40, losses: 30 },
  trophies: [1, 2, 3].map(season => ({ season, name: 'League', emoji: '🏆' })),
});
const countries = Object.keys(game.NATION_CONFED);
const identity = p => [p.key, p.name, p.age, p.position, p.rating, p.club];
const keysOf = players => players.map(p => p.key);
const fresh = new Map();
const summaries = [];
for (const year of [2028, 2030, 2032]) {
  const career = { ...start, startYear: year - 1 };
  const current = restore(career);
  assert.deepEqual(game.buildMarket(current), previous.buildMarket(career));
  const result = { year, countries: 0, retained: 0, extra: 0, oldXI: 0, newXI: 0, old26: 0, new26: 0, regainedGK: [] };
  const assigned = new Map();
  for (const nation of countries) {
    const legacy = { ...career, nationJob: { nation, since: 1, played: 0, won: 0, lastResult: null, lastYear: null } };
    if (!previous.nationalSummerOf(legacy)) continue;
    result.countries++;
    const pool = previous.nationalPool(legacy);
    const loaded = restore(legacy);
    assert.deepEqual(game.nationalPool(loaded).map(identity), pool.map(identity), nation + ' changed before settlement');
    const job = appointment(current, nation);
    assert.equal(job.nationJob.nation, nation);
    const available = game.nationalPool(job);
    const now = new Map(available.map(p => [p.key, p]));
    assert.equal(now.size, available.length);
    const old = new Set(keysOf(pool));
    for (const player of pool) assert.deepEqual(identity(now.get(player.key)), identity(player));
    for (const player of available) {
      if (old.has(player.key)) continue;
      assert.equal(player.generated, true);
      assert.equal(player.origin, undefined);
      assert.ok(!assigned.has(player.key), player.name + ' listed for two teams');
      assigned.set(player.key, nation);
    }
    result.retained += old.size;
    result.extra += now.size - old.size;
    if (!pool.some(p => p.position === 'GK') && available.some(p => p.position === 'GK')) result.regainedGK.push(nation);
    if (year === 2028) fresh.set(nation, available);
    const keys = previous.defaultNationalXI(0, pool);
    const plan = { year, keys, formation: 0 };
    const squad = { year, keys: previous.defaultNationalSquad(pool, keys) };
    const next = game.defaultNationalXI(0, available);
    if (game.resolveNationalXI({ year, formation: 0, keys: next }, available)) result.newXI++;
    if (game.resolveNationalSquad({ year, keys: game.defaultNationalSquad(available, next) }, available)) result.new26++;
    if (!previous.resolveNationalXI(plan, pool)) continue;
    result.oldXI++;
    const full = previous.resolveNationalSquad(squad, pool);
    const picked = previous.setNationalXI(full ? previous.setNationalSquad(legacy, squad) : legacy, plan);
    const saved = restore(picked);
    assert.deepEqual(saved.nationJob, picked.nationJob);
    for (const choice of [saved, { ...saved, nationJob: { ...saved.nationJob, marketCountries: 1 } }]) {
      const read = game.selectedNationalXI(choice, year);
      assert.deepEqual(keysOf(read.xi), keys);
      if (full) assert.deepEqual(keysOf(read.squad), squad.keys);
    }
    if (full) result.old26++;
  }
  console.log('POOLS', JSON.stringify(result));
  assert.equal(result.countries, 146);
  assert.ok(result.newXI >= result.oldXI && result.new26 >= result.old26);
  summaries.push(result);
}
assert.deepEqual(summaries.map(t => [t.oldXI, t.newXI, t.old26, t.new26]), [[48, 53, 29, 33], [38, 55, 19, 34], [32, 53, 14, 34]]);
assert.equal(summaries[0].retained, 4294);
assert.equal(summaries[0].extra, 778);
const summer = { ...start, startYear: 2027 };
let purchases = 0;
const teams = new Set();
for (const card of game.buildMarket(summer)) {
  if (!card.generated || card.position !== 'GK' || !card.nation) continue;
  const nation = game.rosterFederation(card.nation);
  if (!fresh.has(nation)) continue;
  const keeper = fresh.get(nation).find(p => p.name === card.name && p.club === card.club && p.age === card.age);
  assert.ok(keeper?.generated, card.name);
  const bought = game.buyPlayer(appointment(summer, nation), card);
  assert.ok(bought, card.name);
  const loaded = game.loadCareer(JSON.stringify(game.trimCareer(bought)));
  const matches = game.nationalPool(loaded).filter(p => p.name === keeper.name);
  assert.equal(matches.length, 1);
  assert.equal(matches[0].key, keeper.key);
  assert.equal(matches[0].club, 'Everton');
  assert.equal(loaded.squad.find(p => p.name === keeper.name).nation, card.nation);
  purchases++;
  teams.add(nation);
}
assert.equal(purchases, 95);
assert.equal(teams.size, 37);
console.log(purchases, 'independent goalkeeper transfers preserved identity and nation after reload for', teams.size, 'countries');
