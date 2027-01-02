// Reproduce three complete historical pairs. Never replace the current
// season checks or their output with this diagnostic.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { cpSync, mkdtempSync, readFileSync, realpathSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../../', import.meta.url));
const git = (...args) => execFileSync('git', args, { cwd: root, maxBuffer: 64 * 1024 * 1024 });
const ref = (...args) => git('rev-parse', ...args).toString().trim();
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const season = '6d109b351feb41032e56807e681ceb81af5e70ce';
const reference = 'c176be815dc4af57dfd7185a485e28357aa0d41e';
assert.equal(ref(season + '^{tree}'), 'e9974cb853e4a836ecb026e994c7ac122ee09053');
assert.equal(ref(reference + '^{tree}'), 'ed8df22d172568a61506fc9448414a5c86f58e80');
const cases = [
  ['InternationalReturn', 'international-return', 90, 8, 6],
  ['AgentReview', 'agent-review', 120, 8, 7],
  ['Farewell', 'farewell', 168, 9, 6],
];
const retain = process.argv.includes('--retain');
const names = process.argv.slice(2).filter(arg => arg !== '--retain');
const selected = cases.filter(([name]) => !names.length || names.includes(name));
assert(selected.length && (!names.length || selected.length === names.length),
  'Use InternationalReturn, AgentReview, Farewell or no arguments for all three');
const dir = mkdtempSync(join(tmpdir(), 'soccer-history-'));
console.log('Historical comparison only. Evidence directory:', dir);
const archive = join(dir, 'source.tar');
execFileSync('git', ['archive', '--output=' + archive, season, 'src'], { cwd: root });
execFileSync('tar', ['-xf', archive, '-C', dir]);
symlinkSync(realpathSync(join(root, 'node_modules')), join(dir, 'node_modules'), 'dir');
symlinkSync(join(root, 'scripts'), join(dir, 'scripts'), 'dir');
for (const file of ['package.json', 'tsconfig.json', 'tsconfig.app.json', 'tsconfig.node.json']) {
  writeFileSync(join(dir, file), readFileSync(join(root, file)));
}
// The earlier game had manager-only divisions. Load the three matching
// competition inputs, leaving the season engine and all fixtures intact.
// esbuild also needs the three later imports on disk to resolve the
// reference graph before its Git source loader runs.
const fromReference = [
  'src/data/soccerCareerClubPool.ts', 'src/lib/soccerCareerLeague.ts', 'src/lib/soccerCareerDerby.ts',
  'src/lib/clubManagerCareerLines.ts', 'src/data/clubManagerDugouts.ts', 'src/lib/realDugouts.ts',
];
for (const file of fromReference) writeFileSync(join(dir, file), git('show', reference + ':' + file));
const source = 'src/lib/soccerCareerEngine.ts';
const engine = sha(git('show', season + ':' + source));
assert.equal(sha(readFileSync(join(dir, source))), engine);
const summary = { season, reference, fromReference, engine, driver: ref('HEAD'), reports: [] };
for (const [name, slug, pairs, groups, controls] of selected) {
  const script = 'scripts/simSoccer' + name + '.mjs';
  execFileSync(process.execPath, [script], {
    cwd: dir, stdio: 'inherit',
    env: { ...process.env, GIT_DIR: ref('--absolute-git-dir'), GIT_WORK_TREE: dir,
      SIM_NETWORK: 'offline', SOCCER_SEASON_PROOF: '' },
  });
  const result = readFileSync(join(dir, 'soccer-' + slug + '-artifacts', 'outcomes.json'));
  const report = JSON.parse(result);
  assert.equal(report.base, reference);
  assert.equal(report.loaded.current.find(row => row.file === source)?.rawSha256, engine);
  assert.equal(report.loaded.original.find(row => row.file === source)?.rawSha256, sha(git('show', reference + ':' + source)));
  assert.equal(report.neutral.length, pairs);
  assert.equal(report.groups.length, groups);
  assert(report.groups.every(group => group.ok));
  assert.equal(report.controls.length, controls);
  assert.deepEqual(report.sourceBefore, report.sourceAfter);
  summary.reports.push({ name, pairs, groups, controls, script: sha(readFileSync(join(root, script))), result: sha(result) });
  writeFileSync(join(dir, 'historical-only.json'), JSON.stringify(summary, null, 2));
  if (retain) {
    const folder = 'soccer-' + slug + '-artifacts';
    const destination = join(root, folder, 'history');
    cpSync(join(dir, folder), destination, { recursive: true, errorOnExist: true, force: false });
    writeFileSync(join(destination, 'revisions.json'), JSON.stringify(summary, null, 2), { flag: 'wx' });
  }
}
console.log('Historical diagnostics complete. The current game requires its own independent run.');
