// Run from the project root with paths to I1.csv, I2.csv and ital2011.html[.gz].
// https://www.football-data.co.uk/mmz4281/1011/{I1,I2}.csv
// Also pass https://www.rsssf.org/tablesi/ital2012.html[.gz] after the 2011 file.
// https://www.rsssf.org/tablesi/ital2011.html
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { build } from 'esbuild';

const [firstFile, secondFile, archiveFile, followingFile] = process.argv.slice(2);
const raw = readFileSync(archiveFile);
const html = (archiveFile.endsWith('.gz') ? gunzipSync(raw) : raw).toString('latin1');
const [first, remainder] = html.split('name="serieb"');
const [second, playoffs] = remainder.split('name="2prom"');
const { outputFiles } = await build({
  stdin: { resolveDir: process.cwd(), contents: "export * from './src/lib/clubManagerItalianMovement';" },
  platform: 'node', format: 'esm', bundle: true, write: false, logLevel: 'error',
});
const { italianFields2011, italianMovement2010, italianWinner2010, italianPlayoffs2010 } =
  await import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64'));

const alias = new Map([['Inter', 'Inter Milan'], ['Milan', 'AC Milan'], ['Chievo', 'Chievo Verona'],
  ['Albinoleffe', 'AlbinoLeffe']]);
const name = n => alias.get(n) ?? n;
function recordedClub(clubs, printed) {
  const matches = [...clubs].filter(c => printed.includes(c === 'AC Milan' ? 'Milan AC'
    : c === 'Inter Milan' ? 'Internazionale' : c === 'Chievo Verona' ? 'Chievo' : c));
  assert.equal(matches.length, 1, printed);
  return matches[0];
}
function field(file, section, size) {
  const scores = readFileSync(file, 'latin1').trim().split(/\r?\n/);
  assert.equal(scores.shift().split(',').slice(0, 7).join(','), 'Div,Date,HomeTeam,AwayTeam,FTHG,FTAG,FTR');
  const results = {}, clubs = new Set();
  for (const line of scores) {
    const [division, date, home, away, x, y, result] = line.split(',');
    assert.equal(division, size === 20 ? 'I1' : 'I2');
    assert.match(date, /^\d\d\/\d\d\/(10|11)$/);
    assert.match(x, /^\d+$/);
    assert.match(y, /^\d+$/);
    assert.equal(result, +x === +y ? 'D' : +x > +y ? 'H' : 'A');
    const h = name(home), a = name(away), key = h + '|' + a;
    assert.ok(h && a && h !== a && !results[key]);
    clubs.add(h).add(a);
    results[key] = [+x, +y];
  }
  assert.equal(clubs.size, size);
  assert.equal(scores.length, size * (size - 1));
  const table = [];
  for (const m of section.matchAll(/^\s*(\d+)\.(.+?)\s+(38|42)\s+(\d+)\s+(\d+)\s+(\d+)\s+(\d+)-(\d+)\s+(\d+)/gm)) {
    const [, rank, printed, played, w, d, l, gf, ga, pts] = m;
    if (+played !== 2 * (size - 1)) continue;
    const row = { club: recordedClub(clubs, printed), w: +w, d: +d, l: +l, gf: +gf, ga: +ga, pts: +pts };
    if (table.length === size) assert.deepEqual(row, table[+rank - 1]);
    else {
      assert.equal(+rank, table.length + 1);
      table.push(row);
    }
  }
  assert.equal(table.length, size);
  return { clubs: [...clubs], table, results };
}
const a = field(firstFile, first, 20), b = field(secondFile, second, 22);
const legs = [...playoffs.split('name="prima"')[0].matchAll(/^(\w+)\s+(\d+)-(\d+)\s+(\w+)\s*$/gm)]
  .map(([, home, x, y, away]) => ({ home, away, hg: +x, ag: +y }));
assert.equal(legs.length, 8);
const ties = { thirdSixth: [legs[0], legs[2]], fourthFifth: [legs[1], legs[3]],
  final: legs.slice(4, 6), survival: legs.slice(6) };
const snapshot = JSON.stringify([a, b, ties]);
const changes = italianMovement2010(a, b, ties, 'archive');
assert.deepEqual(changes?.up, ['Atalanta', 'Siena', 'Novara']);
assert.deepEqual(changes.down, ['Sampdoria', 'Brescia', 'Bari']);
assert.deepEqual(changes.out, ['Piacenza', 'Triestina', 'Portogruaro', 'Frosinone']);
assert.equal(changes.top.length, 20);
assert.equal(changes.retainedSecond.length, 18);
assert.equal(new Set([...changes.top, ...changes.retainedSecond, ...changes.out]).size, 42);
assert.equal(italianMovement2010(a, b, ties), null, 'A save cannot borrow the archive penalties');
assert.deepEqual(italianPlayoffs2010(9, 3), { promotion: true, survival: true });
assert.deepEqual(italianPlayoffs2010(10, 4), { promotion: false, survival: false });
assert.equal(italianWinner2010('Novara', 'Reggina', ties.thirdSixth), 'Novara');
assert.equal(italianWinner2010('AlbinoLeffe', 'Piacenza', ties.survival), 'AlbinoLeffe');
for (const key of Object.keys(ties)) {
  const wrong = structuredClone(ties);
  wrong[key].reverse();
  assert.equal(italianMovement2010(a, b, wrong, 'archive'), null);
  assert.equal(italianMovement2010(a, b, { ...ties, [key]: [ties[key][0]] }, 'archive'), null);
}
const missing = structuredClone(a);
delete missing.results['Brescia|Bari'];
assert.equal(italianMovement2010(missing, b, ties, 'archive'), null);
const corrupt = structuredClone(b);
corrupt.table.find(r => r.club === 'Ascoli').pts += 6;
assert.equal(italianMovement2010(a, corrupt, ties, 'archive'), null);
const following = readFileSync(followingFile);
const [nextA, nextB] = (followingFile.endsWith('.gz') ? gunzipSync(following) : following)
  .toString('latin1').split('name="serieb"');
const entrants = ['Hellas Verona', 'Juve Stabia', 'Nocerina', 'Gubbio'];
const next = italianFields2011(changes, entrants);
for (const [section, clubs] of [[nextA, next.top], [nextB, next.second]]) {
  const ledger = section.split('Cross-Table:')[0];
  const listed = [...ledger.matchAll(/^\s*\d+\.(.+?)\s+(38|42)\s+\d+/gm)].map(m => recordedClub(clubs, m[1]));
  assert.deepEqual(listed.sort(), [...clubs].sort());
}
for (const bad of ['Brescia', 'brescia', 'Torino', 'Piacenza', 'Juve Stabia', '', 'Gubbio ']) {
  assert.equal(italianFields2011(changes, [bad, ...entrants.slice(1)]), null);
}
console.log('42 next-season places match the two 2011-12 tables');
assert.equal(JSON.stringify([a, b, ties]), snapshot);
console.log('Italy 2010: 380 + 462 results, 42 complete records and 8 playoff legs. Up', changes.up, 'down', changes.down, 'out', changes.out);
