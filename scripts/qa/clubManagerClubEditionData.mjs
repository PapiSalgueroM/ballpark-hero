// Compare each appearance of a club to every other recorded season.
// Run separately from the browser review to allow offline data checks.
import assert from 'node:assert/strict';
import { build } from 'esbuild';
const { outputFiles } = await build({
  stdin: { resolveDir: process.cwd(), contents: `
    export { clubEditions, openingSnapshot } from './src/lib/clubManagerClubEditions';
    export { GERMAN_OPENING_ROSTERS } from './src/data/clubManagerGermanOpening';
    export { ERA_LEAGUES, historicalUclPlace } from './src/lib/clubManager';
    export { ensureEraRosters, eraRosters, eraRostersLoaded } from './src/lib/clubManagerEras';
  ` },
  platform: 'node', format: 'esm', bundle: true, write: false, logLevel: 'error',
});
const cm = await import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64'));
const seasons = Object.keys(cm.ERA_LEAGUES);
const initial = cm.clubEditions('Arsenal');
assert.equal(initial.length, 4);
for (const entry of initial) {
  assert.equal(cm.eraRostersLoaded(entry.id), false);
  assert.equal(cm.openingSnapshot(entry), null);
}
const random = Math.random;
try {
  for (const era of seasons) await cm.ensureEraRosters(era);
  Math.random = () => { throw Error('Comparing two squads consumed a gameplay draw'); };
  let pairs = 0, differentPlaces = 0, differentSubs = 0, limited = 0;
  const clubs = new Set();
  for (const year of seasons) for (const league of cm.ERA_LEAGUES[year]) for (const name of league.clubs) {
    const list = cm.clubEditions(name);
    const base = list.find(row => row.id === year);
    const current = cm.openingSnapshot(base);
    for (const next of list.filter(e => e.id !== year)) {
      const other = cm.openingSnapshot(next);
      assert.equal(current.league, other.league);
      assert.equal(current.name, name);
      assert.ok(cm.clubEditions(other.name).some(e => e.id === year && e.name === name));
      assert.notEqual(current.startYear, other.startYear);
      for (const data of [current, other]) {
        const records = cm.eraRosters(data.id)[data.name];
        assert.deepEqual(data.players.map(p => [p.name, p.age, p.position, p.rating]).sort(),
          records.map(p => [p.n, p.a, p.p, p.r]).sort());
        assert.equal(data.europeanPlace, cm.historicalUclPlace(data.id, data.name));
        assert.equal(data.rule.subs, data.startYear === 2020 && data.league !== 'Premier League' ? 5 : 3);
      }
      if (current.europeanPlace !== other.europeanPlace) differentPlaces++;
      if (current.rule.subs !== other.rule.subs) differentSubs++;
      if (current.partial || other.partial) limited++;
      assert.deepEqual(cm.openingSnapshot(base), current);
      clubs.add(list[0].name);
      pairs++;
    }
  }
  assert.equal(pairs, 802);
  assert.equal(clubs.size, 111);
  assert.ok(differentPlaces > 0 && differentSubs > 0 && limited > 0);
  console.log({ pairs, clubs: clubs.size, differentPlaces, differentSubs, limited });
  // Preserve the original top-flight comparison above. The real picker
  // also offers historical second-division appointments across the same
  // editions. Verify both directions, including a switch between divisions.
  let extraPairs = 0, across = 0, players = 0;
  const extraClubs = new Set();
  for (const era of seasons) {
    const year = Number(era.slice(3));
    const records = cm.GERMAN_OPENING_ROSTERS[year];
    assert.equal(records.length, 18);
    for (const team of records) {
      const list = cm.clubEditions(team.club, true);
      const base = list.find(e => e.id === era);
      assert.equal(new Set(list.map(e => e.id)).size, list.length);
      const current = cm.openingSnapshot(base);
      assert.equal(current.leagueId, 'zweite' + year);
      assert.equal(current.league, '2. Bundesliga');
      assert.equal(current.rule.subs, year < 2020 ? 3 : 5);
      assert.equal(current.rule.partial, false);
      assert.equal(current.partial, true);
      assert.equal(current.europeanPlace, false);
      assert.deepEqual(current.players.map(p => [p.name, p.age]).sort(),
        team.players.map(([name, born]) => [name, year - born - 1]).sort());
      players += current.players.length;
      for (const target of list.filter(e => e.id !== era)) {
        const other = cm.openingSnapshot(target);
        assert.equal(other.name, team.club);
        assert.notEqual(other.startYear, current.startYear);
        assert.deepEqual(cm.openingSnapshot(cm.clubEditions(other.name, true).find(e => e.id === era)), current);
        extraClubs.add(team.club);
        extraPairs++;
        if (other.leagueId === 'bundesliga' + other.startYear) {
          // The reverse pair starts in the original top division.
          assert.deepEqual(other.players.map(p => p.name).sort(), cm.eraRosters(other.id)[team.club].map(p => p.n).sort());
          extraPairs++;
          across += 2;
        } else assert.equal(other.leagueId, 'zweite' + other.startYear);
      }
    }
  }
  assert.equal(players, 1572);
  assert.ok(extraPairs > across && across > 0);
  assert.deepEqual([extraPairs, across, extraClubs.size, pairs + extraPairs], [164, 68, 28, 966]);
  console.log({ extraPairs, across, players, additionalClubsCompared: extraClubs.size, totalPairs: pairs + extraPairs });
} finally {
  Math.random = random;
}
