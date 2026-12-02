import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdir, mkdtemp, readFile, rm, rmdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const control = process.env.HOME_PRACTICE_CONTROL;
const controls = {
  direct: { file: 'components/game/HomePracticeResume.tsx', before: 'setOpen(true)', after: 'setOpen(false)', target: 'resumes ', count: 14 },
  rules: { file: 'components/game/HomePracticeResume.tsx', before: 'if (resumedFromHome.current) return;', after: 'if (false) return;', target: 'preserves unread', count: 2 },
  finished: { file: 'lib/higherLowerConfidence.ts', before: 'run.answers.length < CONFIDENCE_ROUNDS || run.reveal', after: 'run.answers.length <= CONFIDENCE_ROUNDS || run.reveal', target: 'omits untouched', count: 1 },
};
assert(!control || Object.hasOwn(controls, control), 'Unknown Home practice control');
await mkdir(path.join(root, '.sim-control'), { recursive: true });
const dir = await mkdtemp(path.join(root, '.sim-control/home-practice-'));
const report = path.join(dir, 'report.json');
const env = { ...process.env, FORCE_COLOR: '0' };
delete env.NO_DOUBLE_SWAP;
let changed;
try {
  const mutation = controls[control];
  if (mutation) {
    const original = await readFile(path.join(root, 'src', mutation.file), 'utf8');
    assert.equal(original.split(mutation.before).length - 1, 1, 'Control binds one executable expression');
    changed = path.join(dir, path.basename(mutation.file));
    await writeFile(changed, original.replace(mutation.before, mutation.after));
    env.NO_DOUBLE_SWAP = JSON.stringify({ ['@/' + mutation.file.replace(/\.tsx?$/, '')]: changed });
  }
  const run = spawnSync(process.execPath, [
    'node_modules/vitest/vitest.mjs', 'run', 'src/test/homePracticeResumes.test.tsx',
    '--maxWorkers=1', '--reporter=json', '--outputFile.json=' + report,
  ], { cwd: root, env, encoding: 'utf8', timeout: 120000 });
  assert(!run.error && !run.signal, run.error?.message);
  const results = JSON.parse(await readFile(report, 'utf8'));
  const cases = results.testResults.flatMap(suite => suite.assertionResults);
  assert.equal(cases.length, 19, 'Fourteen sport resumes and five cross-mode checks');
  assert(cases.every(test => ['passed', 'failed'].includes(test.status)), 'Every case ran');
  const failed = cases.filter(test => test.status === 'failed');
  if (mutation) {
    assert.equal(run.status, 1);
    assert.equal(failed.length, mutation.count);
    assert(failed.every(test => test.title.startsWith(mutation.target)), 'Only the intended outcomes broke');
    console.log(`Home practice ${control}: one executable change broke the intended ${failed.length} of ${cases.length} outcomes.`);
  } else {
    assert.equal(run.status, 0, failed.map(test => test.title).join(', '));
    assert.equal(failed.length, 0);
    for (const result of cases) console.log(`  PASS ${result.title}`);
    console.log('Home practice resumes: all 19 outcomes passed.');
  }
} finally {
  if (changed) await rm(changed, { force: true });
  await rm(report, { force: true });
  await rmdir(dir);
}
