/* NFL/NHL restore rejects unusable nested data before committing React state.
   Older saves, postseason recaps and drafts stay playable. MLB/NBA also check
   the recorded postseason winner. A refusal preserves stored progress until
   the player deletes it or chooses a new club.

   Negative controls alter a temporary copy of the actual reader, not src:
     pool: accept a missing freeAgents pool again, four recovery cases fail.
     period: accept week/round zero again, both period recovery cases fail.
   Each control requires exactly its targeted tests to fail on assertions.
   Run FRONT_OFFICE_SAVE_CONTROL=all to prove both controls after the green run.

*/
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const test = 'src/test/frontOfficeSaveRecovery.test.tsx';
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'dukb-gm-save854-'));
const report = path.join(dir, 'result.json'), copy = path.join(dir, 'frontOfficeSave.ts');
const sourcePath = path.join(root, 'src/lib/frontOfficeSave.ts');
const originalSource = fs.readFileSync(sourcePath);
const source = originalSource.toString('utf8');
const anchor = "  if (!record(value) || !record(value.league)) return false;";
const worldIdImport = "from './simulationWorldId'";
const controls = process.env.FRONT_OFFICE_SAVE_CONTROL || '';
const suites = {
  'NFL actual save recovery': 27,
  'NHL actual save recovery': 21,
  'MLB completed postseason authority': 4,
  'NBA completed postseason authority': 4,
};
const total = Object.values(suites).reduce((count, size) => count + size, 0);
const title = (sport, name) => `${sport} actual save recovery ${name}`;
const rejected = name => `rejects ${name} before render and deletes only this save on request`;
const fresh = 'allows a fresh club to replace the unusable save without clearing another game';
const targets = {
  pool: ['NFL', 'NHL'].flatMap(sport => [title(sport, rejected('missing free agent pool')), title(sport, fresh)]),
  period: ['NFL', 'NHL'].map(sport => title(sport, rejected('zero period'))),
};
function run(control = '') {
  const env = { ...process.env };
  delete env.NO_DOUBLE_SWAP;
  if (control) {
    assert.equal(source.split(anchor).length - 1, 1, 'The code anchor must change exactly once.');
    assert.equal(source.split(worldIdImport).length - 1, 1, 'The copied reader keeps the real world ID validator.');
    const bypass = control === 'pool'
      ? 'record(value) && record(value.league) && value.league.freeAgents == null'
      : 'record(value) && record(value.league) && (value.league.week === 0 || value.league.round === 0)';
    const changed = source.replace(anchor, `  if (${bypass}) return true;\n${anchor}`);
    assert.notEqual(changed, source, 'The negative control must alter the reader.');
    fs.writeFileSync(copy, changed.replace(worldIdImport, "from '@/lib/simulationWorldId'"));
    env.NO_DOUBLE_SWAP = JSON.stringify({ '@/lib/frontOfficeSave': copy });
  }
  const result = spawnSync(process.execPath, ['--require', path.join(root, 'scripts/lib/offlineTransport.cjs'), 'node_modules/vitest/vitest.mjs', 'run', test, '--maxWorkers=1', '--no-file-parallelism', '--reporter=json', '--outputFile', report], { cwd: root, env, encoding: 'utf8', timeout: 120000 });
  if (result.error) throw result.error;
  assert.equal(result.signal, null, 'The mounted suite must finish.');
  assert.ok(fs.existsSync(report), 'Vitest must produce an actual test report.');
  const json = JSON.parse(fs.readFileSync(report, 'utf8'));
  const rows = json.testResults.flatMap(file => file.assertionResults);
  assert.equal(json.numTotalTests, total, 'The complete focused suite must run.');
  assert.equal(rows.length, total, 'Every case produced an actual outcome.');
  assert.ok(rows.every(row => row.status === 'passed' || row.status === 'failed'), 'No recovery checks were skipped.');
  const actualSuites = Object.fromEntries(Object.keys(suites).map(suite => [suite, rows.filter(row => row.ancestorTitles[0] === suite).length]));
  assert.deepEqual(actualSuites, suites, 'Every sport ran its full set of recovery checks.');
  const failed = rows.filter(row => row.status === 'failed');
  if (!control) {
    assert.equal(result.status, 0, failed.map(row => row.fullName + ': ' + row.failureMessages[0]).join('\n'));
    assert.equal(failed.length, 0); assert.equal(json.numPassedTests, total);
    console.log(`Front Office save recovery: ${total}/${total} actual component checks passed (27 NFL, 21 NHL, four MLB, four NBA).`);
  } else {
    assert.equal(result.status, 1, 'The control must cause an assertion failure.');
    assert.deepEqual(failed.map(row => row.fullName).sort(), [...targets[control]].sort(), 'Only the control targets may fail.');
    assert.equal(json.numPassedTests, total - targets[control].length);
    assert.ok(failed.every(row => row.failureMessages.some(message => /AssertionError|TestingLibraryElementError/.test(message))), 'Controls must fail on the recovery assertions.');
    console.log(`Front Office save recovery control ${control}: ${failed.length} targeted assertions failed, all other checks passed.`);
    for (const row of failed) console.log(`Front Office save recovery control ${control}: rejected ${row.fullName}.`);
    console.log(`Front Office save recovery control ${control}: ${json.numPassedTests} unaffected component checks passed out of ${json.numTotalTests} total checks.`);
  }
  fs.unlinkSync(report);
}
try {
  if (!controls || controls === 'all') run();
  if (controls === 'all') { run('pool'); run('period'); }
  else if (controls) { assert.ok(Object.hasOwn(targets, controls), 'Unknown save control.'); run(controls); }
} finally {
  for (const file of [copy, report]) if (fs.existsSync(file)) fs.unlinkSync(file);
  fs.rmdirSync(dir);
  assert.deepEqual(fs.readFileSync(sourcePath), originalSource, 'The production reader retains its exact bytes.');
}
console.log('Front Office save recovery cleanup: disposable reader copies and result directory removed; the production reader was read only.');
