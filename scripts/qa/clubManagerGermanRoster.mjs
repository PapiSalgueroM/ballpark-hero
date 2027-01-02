import assert from 'node:assert/strict';
import { build } from 'esbuild';

const { outputFiles } = await build({
  stdin: { resolveDir: process.cwd(), contents: `
    export { germanDivisionSquad } from './src/lib/clubManagerGermanRoster';
    export { germanDivisionAt } from './src/lib/clubManagerGermanDivision';
    export { GERMAN_OPENING_ROSTERS } from './src/data/clubManagerGermanOpening';
    export { worldRosterClub, worldRosterKey, recordWorldRosterTransfer, worldRosterView } from './src/lib/clubManagerWorldRoster';
    export { bakedToCMPlayer, groupOf, ensureEraRosters } from './src/lib/clubManager';
    export { projectedWorldFor } from './src/lib/clubManagerEras';
  ` },
  platform: 'node', format: 'esm', bundle: true, write: false, logLevel: 'error',
});
const cm = await import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64'));
const restore = obj => JSON.parse(JSON.stringify(obj));
const seed = 3749201412;
const total = { squads: 0, players: 0, moves: 0, generated: 0, positions: 0 };
for (const year of [2005, 2010, 2015, 2020]) {
  const era = 'era' + year;
  await cm.ensureEraRosters(era);
  const random = Math.random;
  try {
    Math.random = () => { throw Error('global randomness'); };
    const field = cm.GERMAN_OPENING_ROSTERS[year];
    const opening = cm.germanDivisionAt(year, seed, 0);
    const teams = field.map(t => t.club);
    const seen = new Map();
    let previous = new Map();
    for (let years = 0; years <= 30; years++) {
      const ctx = { eraId: era, startYear: year, season: years + 1, worldSeed: seed, clubName: 'Bayern Munich', squad: [] };
      const world = cm.projectedWorldFor(era, years, seed);
      const names = new Set(Object.values(world).flat().map(p => p.n));
      const current = new Map();
      for (const [i, team] of field.entries()) {
        const squad = cm.germanDivisionSquad(year, seed, team.club, years);
        assert.equal(squad.length, team.players.length);
        const counts = list => list.slice().sort();
        assert.deepEqual(counts(squad.map(p => cm.groupOf(p.p))), counts(team.players.map(p => p[2])));
        total.squads++;
        const managed = squad.map(cm.bakedToCMPlayer);
        assert.equal(new Set(managed.map(p => p.id)).size, squad.length);
        const source = opening.table.find(t => t.club === team.club);
        for (const [j, row] of squad.entries()) {
          assert.ok(!names.has(row.n), [year, team.club, row.n].join('/'));
          names.add(row.n);
          assert.ok(Number.isFinite(row.v) && row.v > 0 && row.a >= 16 && row.r >= 40 && row.r <= 99);
          const key = cm.worldRosterKey(ctx, team.club, managed[j], row.since);
          assert.ok(key && key === row.worldRosterKey);
          assert.equal(current.has(key), false);
          current.set(key, row);
          if (!years) {
            assert.deepEqual([row.n, row.r, row.a], [source.players[j].name, source.players[j].rating, source.players[j].age]);
            const [, , , usd, position] = team.players[j];
            if (position) {
              total.positions++;
              assert.equal(position, row.p);
              assert.equal(row.v, Math.max(0.2, Math.round(usd * 0.75 / 100000) / 10));
            }
          } else if (previous.has(key)) {
            const p = previous.get(key);
            assert.equal(row.a, p.a + 1);
            assert.equal(row.p, p.p);
            assert.equal(row.n, p.n);
          } else {
            assert.ok(row.g && row.since === years && !seen.has(row.n));
            total.generated++;
          }
          seen.set(row.n, key);
          total.players++;
        }
        if ([0, 1, 2, 10, 30].includes(years)) {
          const target = teams[(i + 1) % teams.length];
          const player = managed.find(p => p.generated) ?? managed[0];
          const move = (state, from, to) => restore(cm.recordWorldRosterTransfer(state,
            { from, to, player, kind: 'permanent', since: player.worldRosterSince }));
          const moved = move(ctx, team.club, target);
          const owner = state => cm.worldRosterView(state)?.records.find(t => t.key === player.worldRosterKey)?.owner;
          assert.equal(owner(moved), target);
          assert.equal(cm.worldRosterClub(moved, team.club, managed).length, squad.length - 1);
          assert.equal(cm.worldRosterClub(moved, target, []).length, 1);
          assert.equal(owner(move(moved, team.club, 'Bayern Munich')), target);
          const back = move(moved, target, team.club);
          assert.equal(owner(back), team.club);
          assert.equal(cm.worldRosterClub(back, target, []).length, 0);
          assert.equal(cm.worldRosterClub(back, team.club, managed).length, squad.length);
          assert.equal(cm.worldRosterView(back).records.length, 1);
          total.moves += 2;
        }
      }
      previous = current;
    }
    console.log({ year, unique: seen.size, lastSeason: year + 30 });
  } finally { Math.random = random; }
}
assert.equal(total.squads, 72 * 31);
assert.equal(total.players, 1572 * 31);
assert.equal(total.moves, 72 * 5 * 2);
assert.equal(total.positions, 217);
console.log(total);
