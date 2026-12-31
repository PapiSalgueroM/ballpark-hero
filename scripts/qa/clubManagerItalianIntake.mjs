// Check the four teams entering Serie B against all available dated sheets.
// The 2010 roster and the original loan review remain separate controls.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { build } from 'esbuild';

const { outputFiles } = await build({
  stdin: { resolveDir: process.cwd(), contents: `
    export { ITALIAN_ENTRANTS_2011 } from './src/data/clubManagerItalianEntrants2011';
    export { ERA2010_ROSTERS } from './src/data/clubManagerEra2010';
    export { GERMAN_OPENING_ROSTERS } from './src/data/clubManagerGermanOpening';
    export { revisedSquads, latestSquads } from './src/data/clubManagerHistoricalSquads';
  ` }, platform: 'node', format: 'esm', bundle: true, write: false,
});
const cm = await import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64'));
const facts = name => readFileSync(new URL('./fixtures/italy2010/' + name + '.tsv', import.meta.url), 'utf8')
  .trimEnd().split('\n').slice(1).map(r => r.split('\t'));
const clubs = cm.ITALIAN_ENTRANTS_2011;
const matches = facts('entrant-matches');
const sheets = facts('entrants');
const previous = facts('sheets');
const roles = { P: 'GK', D: 'DEF', C: 'MID', A: 'ATT' };
const fold = s => s.toLowerCase().normalize('NFD').replace(/[^a-z]/g, '');
const world = Object.entries(cm.revisedSquads(cm.ERA2010_ROSTERS, cm.latestSquads('era2010')))
  .flatMap(([club, team]) => team.map(p => [club, p.n, 2009 - p.a]));
for (const team of cm.GERMAN_OPENING_ROSTERS[2010]) for (const [n, born] of team.players) world.push([team.club, n, born]);
const teams = new Map([['Gubbio', '4005'], ['Hellas Verona', '119'], ['Nocerina', '3999'], ['Juve Stabia', '3975']]);
assert.deepEqual(new Set(clubs.map(c => c.club)), new Set(teams.keys()));
assert.equal(matches.length, 28);
assert.equal(new Set(matches.map(r => r[6])).size, 26);
assert.equal(sheets.length, 91);
assert.equal(new Set(sheets.map(r => r[2])).size, 91);
const totals = {};
let dates = 0, appearances = 0, serieB = 0, other = 0;
for (const { club, players } of clubs) {
  const fixtures = matches.filter(r => r[0] === club);
  const roster = sheets.filter(r => r[0] === club);
  assert.equal(players.length, roster.length);
  assert.equal(new Set(players.map(p => p[0])).size, players.length);
  assert.deepEqual(fixtures.map(r => +r[4]), [1, 2, 3, 4, 5, 6, 7]);
  for (const [, tid, old, url, round, day, id, raw, unique, retained] of fixtures) {
    assert.equal(tid, teams.get(club));
    assert.match(old, /_2010-2011$/);
    assert.match(url, /_2011-2012$/);
    assert.match(id, /^\d+$/);
    const rows = roster.filter(r => r[7].split(',').includes(id));
    assert.equal(rows.length, +retained);
    if (+round <= 2) {
      assert.ok(day <= '2011-08-31');
      continue;
    }
    assert.ok(day >= '2011-09-04' && day <= '2011-10-01');
    assert.deepEqual([+raw, +unique, +retained], [18, 18, 18]);
    assert.equal(rows.filter(p => p[5] === 'P').length, 2);
    dates++;
    appearances += rows.length;
  }
  for (const [, tid, id, alias, name, role, born, games, origin, parent, status] of roster) {
    assert.equal(tid, teams.get(club));
    assert.ok(alias && name && roles[role] && +born >= 1970 && +born <= 1993);
    const entries = games.split(',');
    const confirmed = fixtures.filter(r => entries.includes(r[6]));
    assert.equal(confirmed.length, entries.length);
    const first = confirmed.find(r => r[5] > '2011-08-31');
    assert.ok(first);
    const line = players.find(p => p[0] === +id);
    assert.deepEqual(line, [+id, name, +born, roles[role], first[5], origin || null, status, ...(parent ? [parent] : [])]);
    if (status !== 'listed') assert.ok(parent);
    totals[status] = (totals[status] ?? 0) + 1;
    const prior = previous.find(r => r[2] === id);
    if (prior) {
      assert.equal(prior[0], origin);
      assert.equal(prior[4], name);
      assert.equal(prior[6], born);
      serieB++;
    }
    const collisions = world.filter(([, n, year]) => year === +born && fold(n) === fold(name));
    if (id === '14135') {
      assert.deepEqual(collisions, [['Cesena', 'Luca Ceccarelli', 1983]]);
      assert.equal(origin, '');
    } else if (collisions.length) {
      assert.equal(collisions.length, 1);
      assert.equal(prior, undefined);
      assert.equal(collisions[0][0], origin);
      other++;
    } else if (!prior) assert.equal(origin, '');
  }
}
assert.deepEqual(totals, { listed: 55, loan: 27, review: 7, return: 1, shared: 1 });
assert.deepEqual([dates, appearances, serieB, other], [20, 360, 9, 6]);
console.log('Four incoming clubs, 91 players, 20 complete team sheets, 360 listings, 15 existing identities');
console.log(totals);
