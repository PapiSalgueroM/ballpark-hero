import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { build, transform } from 'esbuild';

const root = new URL('../', import.meta.url);
const roster = new URL('src/data/clubManagerChampionshipSquads2026.ts', root);
const receipt = JSON.parse(readFileSync(new URL('scripts/data/championshipSeniorSquads2026.receipt.json', root), 'utf8'));
let source = readFileSync(roster, 'utf8');
const control = process.env.CHAMPIONSHIP_ROSTER_CONTROL;
assert.ok(!control || control === 'wrong-role', 'Unknown Championship roster control');
if (control) {
  const original = 'name: "Ryan Allsop", role: "GK"';
  assert.ok(source.includes(original), 'The negative control did not find the verified goalkeeper');
  const modified = source.replace(original, 'name: "Ryan Allsop", role: "FWD"');
  assert.notEqual(modified, source);
  source = modified;
}
const importCode = code => import(`data:text/javascript;base64,${Buffer.from(code).toString('base64')}`);
const generated = await transform(source, { loader: 'ts', format: 'esm' });
const compiled = await build({
  entryPoints: [fileURLToPath(new URL('src/data/clubManagerChampionshipFixtures2026.ts', root))],
  bundle: true, write: false, format: 'esm', platform: 'node',
});
const { CHAMPIONSHIP_SENIOR_SQUADS_2026: squads, CHAMPIONSHIP_SENIOR_SQUAD_DATE: date } = await importCode(generated.code);
const { CHAMPIONSHIP_FIXTURES_2026: season } = await importCode(compiled.outputFiles[0].text);
assert.equal(date, '2026-09-08');
assert.equal(date, receipt.date);
assert.equal(season.clubs.length, 24);
assert.deepEqual(Object.keys(squads).sort(), [...season.clubs].sort());
assert.deepEqual(Object.keys(receipt.clubs).sort(), [...season.clubs].sort());
console.log('All 24 clubs in the verified 2026/27 fixture field have dated senior-squad records.');

const seen = new Set();
let reg = 0;
let missing = 0;
const validRoles = new Set(['GK', 'DEF', 'MID', 'FWD']);
const sha = /^[0-9a-f]{64}$/;
assert.match(receipt.register.sha256, sha);
assert.match(receipt.espnIndex.sha256, sha);
for (const [club, rows] of Object.entries(squads)) {
  const metadata = receipt.clubs[club];
  assert.equal(rows.length, metadata.verified, club);
  assert.ok(rows.some(row => row.role === 'GK'), `${club} has no verified goalkeeper`);
  assert.match(metadata.espn.sha256, sha, club);
  assert.match(metadata.wiki.sha256, sha, club);
  assert.ok(Number.isInteger(metadata.wiki.revision), club);
  assert.equal(new Set(metadata.withheld.map(row => row.registerRow)).size, metadata.withheld.length, club);
  for (const matched of metadata.supplemental) {
    assert.equal(new Set(matched.sources).size, 2, club);
    assert.ok(matched.sources.every(url => url.startsWith('https://')), club);
    assert.ok(rows.some(row => row.id.startsWith('efl-') && row.name === matched.name && row.role === matched.role), club);
  }
  for (const row of rows) {
    assert.match(row.id, /^(?:espn-[0-9]+|efl-[0-9]+-[0-9]+)$/, club);
    assert.ok(row.name.trim() && validRoles.has(row.role) && !seen.has(row.id), club);
    seen.add(row.id);
  }
  reg += metadata.registered;
  missing += metadata.withheld.length;
}
assert.deepEqual({ registered: reg, verified: seen.size }, receipt.totals);
assert.equal(seen.size + missing, reg);
console.log(`Verified ${seen.size} unique senior players of ${reg} registrations. ${missing} unresolved entries remain documented.`);
console.log('The receipt pins the primary registration and both comparative source records per club.');
const payload = JSON.stringify(squads);
assert.equal(createHash('sha256').update(payload).digest('hex'), receipt.verifiedDataSha256, 'The verified roster payload changed');
console.log('Generated roster identities and broad roles match the verified evidence digest.');
