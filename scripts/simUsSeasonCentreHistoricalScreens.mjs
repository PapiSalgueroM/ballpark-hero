/**
 * Replay the untouched Round 1212 screen fixture with the source and test that
 * produced it. The ordinary Vitest suite holds the current projected screens.
 *
 * US_CENTRE_HISTORY_CONTROL=wrong-source substitutes a different real commit
 * and must fail the exact source pin.
 */
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const base = '60188732845f1ba27a9a2801d9b8c05133eaad22';
const baseTree = '6713afa5e3f9c7e01bb57aaaa2024a093798cee1';
const testRef = 'e554b36a8db5f4d784c13fc90e08762d43c2167d';
const fixtureRef = 'b4307720f73acbc484c7b88ec9ecdf9dce8fa808';
const fixtureSha256 = '7936f6aa8a2a623604fb97398f018309f1bd00e1cff92fbe58525861fe84447a';
const testPath = 'src/test/usSeasonCentreScreens.test.tsx';
const fixturePath = 'src/test/fixtures/usSeasonCentreScreens.recorded.json';
const control = process.env.US_CENTRE_HISTORY_CONTROL;
assert(!control || control === 'wrong-source', 'Unknown US_CENTRE_HISTORY_CONTROL.');
const git = args => execFileSync('git', args, { cwd: root });
const requested = control ? '67346e9710434ddd92e5482f25cb0f37f1de2d67' : base;
const resolved = git(['rev-parse', '--verify', `${requested}^{commit}`]).toString().trim();
const tree = git(['rev-parse', '--verify', `${requested}^{tree}`]).toString().trim();
assert.deepEqual({ commit: resolved, tree }, { commit: base, tree: baseTree }, 'Round 1212 historical source must use its certified commit and tree.');
console.log(`Round 1212 original source ${resolved}, tree ${tree}`);

const originalTest = git(['show', `${testRef}:${testPath}`]);
const originalFixture = git(['show', `${fixtureRef}:${fixturePath}`]);
assert.equal(createHash('sha256').update(originalFixture).digest('hex'), fixtureSha256, 'The archived Round 1212 fixture must keep its original bytes.');
const workingFixture = fs.readFileSync(path.join(root, fixturePath), 'utf8').replaceAll('\r\n', '\n');
assert.equal(workingFixture, originalFixture.toString(), 'The checked-in Round 1212 fixture must match the original recording.');
assert.equal(Object.keys(JSON.parse(originalFixture.toString())).length, 22);

const temp = fs.realpathSync(os.tmpdir());
const work = fs.mkdtempSync(path.join(temp, 'dukb-season-centre-history-'));
assert.equal(path.dirname(fs.realpathSync(work)), temp, 'Historical export must stay within its temporary parent.');
const dependencies = path.join(work, 'node_modules');
let linked = false;
try {
  const archive = path.join(work, 'source.tar');
  git(['archive', '--format=tar', `--output=${archive}`, resolved, 'src', 'package.json', 'vitest.config.ts', 'tsconfig.json', 'tsconfig.app.json']);
  execFileSync('tar', ['-xf', archive, '-C', work]);
  fs.unlinkSync(archive);
  fs.writeFileSync(path.join(work, testPath), originalTest);
  fs.writeFileSync(path.join(work, fixturePath), originalFixture);
  fs.symlinkSync(fs.realpathSync(path.join(root, 'node_modules')), dependencies, process.platform === 'win32' ? 'junction' : 'dir');
  linked = true;
  const reportPath = path.join(work, 'report.json');
  const offline = path.join(root, 'scripts/lib/offlineTransport.cjs').replaceAll('\\', '/');
  const run = execFileSync(process.execPath, [
    path.join(root, 'node_modules/vitest/vitest.mjs'), 'run', testPath,
    '--pool=forks', '--maxWorkers=1', '--no-file-parallelism', '--no-cache',
    '--reporter=verbose', '--reporter=json', `--outputFile.json=${reportPath}`,
  ], {
    cwd: work, encoding: 'utf8', timeout: 120000,
    env: { ...process.env, NODE_OPTIONS: `${process.env.NODE_OPTIONS ?? ''} --max-old-space-size=512 --require="${offline}"`.trim(),
      RECORD_US_CENTRE_SCREENS: '' },
  });
  console.log(run.trim());
  const report = JSON.parse(fs.readFileSync(reportPath, 'utf8'));
  assert.equal(report.numTotalTests, 6);
  assert.equal(report.numPassedTests, 6);
  assert(report.testResults.some(file => file.assertionResults.some(result =>
    result.title === 'draws every screen exactly as the base did' && result.status === 'passed')), 'The original exact markup test must run.');
  console.log(`PASS 22 original NBA/NFL screen digests and all five original controls. Fixture SHA-256 ${fixtureSha256}.`);
} finally {
  if (linked) fs.unlinkSync(dependencies);
  fs.rmSync(work, { recursive: true, force: true });
}
