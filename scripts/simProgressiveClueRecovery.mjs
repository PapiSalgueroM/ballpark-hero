import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const controls = {
  count: { file: 'lib/progressiveClueHints.ts', from: 'return hints >= 0 && hints < maxClues ? hints : null;', to: 'return 0;', failures: 8 },
  consent: { file: 'components/game/RulesGate.tsx', from: 'data-dukb-help-cookie-choices=""', to: 'data-unused-cookie-host=""', failures: 4 },
};
const which = process.env.PROGRESSIVE_CLUE_CONTROL;
assert(!which || Object.hasOwn(controls, which), 'Unknown progressive clue control');
const parent = path.join(root, '.sim-control');
await mkdir(parent, { recursive: true });
const folder = await mkdtemp(path.join(parent, 'progressive-clue-'));
try {
  const env = { ...process.env };
  if (which) {
    const { file, from, to } = controls[which];
    const source = await readFile(path.join(root, 'src', file), 'utf8');
    assert.equal(source.split(from).length, 2, 'One executable control anchor');
    env.US_BOARD_CONTROL_ALIAS = '@/' + file.replace(/\.tsx?$/, '');
    env.US_BOARD_CONTROL_FILE = path.join(folder, path.basename(file));
    await writeFile(env.US_BOARD_CONTROL_FILE, source.replace(from, to));
  }
  const report = path.join(folder, 'results.json');
  const suites = ['src/test/progressiveClueHints.test.ts', 'src/test/progressiveClueRecovery.test.tsx', 'src/test/progressiveClueRules.test.tsx'];
  const result = spawnSync(process.execPath, [path.join(root, 'node_modules/vitest/vitest.mjs'), 'run',
    ...suites, '--maxWorkers=1', '--no-file-parallelism', '--reporter=json', '--outputFile.json=' + report], { cwd: root, env, encoding: 'utf8' });
  const data = JSON.parse(await readFile(report, 'utf8'));
  assert.equal(data.numTotalTests, 12);
  assert.equal(data.numPendingTests, 0);
  assert.equal(data.numFailedTests, which ? controls[which].failures : 0, result.stderr);
  assert.equal(result.status, which ? 1 : 0);
  for (const test of data.testResults.flatMap(suite => suite.assertionResults)) {
    const consent = /reachable in the first rules/.test(test.title);
    const fails = which === 'count' && !consent || which === 'consent' && consent;
    assert.equal(test.status, fails ? 'failed' : 'passed', test.fullName);
  }
  console.log('simProgressiveClueRecovery', which ?? 'real game', data.numPassedTests + ' passed, ' + data.numFailedTests + ' expected failures');
  for (const suite of data.testResults) {
    const actualPasses = suite.assertionResults.filter(test => test.status === 'passed').length;
    console.log(`${path.basename(suite.name)}: ${actualPasses} passed out of ${suite.assertionResults.length}.`);
  }
} finally {
  await rm(folder, { recursive: true, force: true });
}
