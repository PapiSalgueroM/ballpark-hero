// Check the original City recovery fixture against its exact tree. The optional
// output argument may only create a new file. Never update the reference in place.
import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const revision = '4b66afb8d241c047bbd1464cf840ac31223ca180';
const tree = '7924ff1a147829ef59313c8ea9eecc2de9092af1';
const test = 'src/test/clubManagerStarterFitness.test.ts';
const fixture = 'src/test/fixtures/clubManagerCity4b66afb8d.json';
const sha = text => createHash('sha256').update(text).digest('hex');
const run = process.argv.includes('--original');
const capture = process.argv.find(a => a.startsWith('--capture='))?.slice('--capture='.length);
const originalClock = Date.now;
const random = Math.random;

async function inspect(root, priorRoster) {
  const { outputFiles } = await build({
    stdin: { resolveDir: root, contents: `
      export * from './src/lib/clubManager';
    ` }, platform: 'node', format: 'esm', bundle: true, write: false, logLevel: 'error',
    absWorkingDir: root, alias: { '@': join(root, 'src') },
    plugins: priorRoster ? [{
      name: 'prior-roster',
      setup(b) { b.onLoad({ filter: /\/clubManagerRosters\.ts$/ }, () => ({ contents: priorRoster, loader: 'ts' })); },
    }] : [],
  });
  const game = await import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64'));
  const play = (seed, action) => {
    let draws = 0;
    Math.random = () => { draws++; seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
    try { return { outcome: action(), draws }; } finally { Math.random = random; }
  };
  Date.now = () => 1793743200000;
  try {
    const { outcome: start, draws } = play(12207, () => game.startCareer('Manchester City'));
    const opening = JSON.stringify(start);
    const steps = [];
    let state = start;
    while (state.week < 6) {
      const week = state.week;
      const { outcome, draws } = play(20371 + week, () => game.playNextEntry(state, {
        skipHalftime: true, noCoach: true, untilWeek: week + 1,
      }));
      state = outcome.state;
      assert.equal(state.week, week + 1);
      const m = outcome.report;
      steps.push([week, draws, m && [m.home, m.away, m.homeGoals, m.awayGoals], state.squad.find(p => p.id === 'p-gianluigi-donnarumma').fitness]);
    }
    const squad = start.squad.map(p => [p.name, p.position, p.age, p.rating, p.potential]);
    const info = { worldSeed: start.worldSeed, draw: start.worldComps.ucl.seed, draws, steps };
    return { opening, info, squad };
  } finally { Date.now = originalClock; }
}
assert.equal(execFileSync('git', ['rev-parse', revision + '^{tree}'], { encoding: 'utf8' }).trim(), tree);
const work = mkdtempSync(join(tmpdir(), 'city-recovery-'));
try {
  // Only this newly created temporary directory is extracted or cleaned up.
  const tar = execFileSync('git', ['archive', '--format=tar', revision, 'src', 'scripts/lib', 'package.json',
    'vitest.config.ts', 'tsconfig.app.json', 'tsconfig.json'], { maxBuffer: 128 * 1024 * 1024 });
  execFileSync('tar', ['-xf', '-', '-C', work], { input: tar });
  assert.equal(sha(readFileSync(join(work, test))), 'f9296f65bcbe4c56cea1c8bf317853748b91372b2d8e8fe57f4bebb764491f5d');
  symlinkSync(resolve('node_modules'), join(work, 'node_modules'), 'dir');
  const old = await inspect(work);
  console.log('Original', sha(old.opening), JSON.stringify(old.info));
  const now = await inspect(process.cwd());
  console.log('Current', JSON.stringify(now.info));
  console.log('Changed seed inputs', JSON.stringify(old.squad.flatMap((p, i) => JSON.stringify(now.squad[i]) === JSON.stringify(p) ? [] : [[p, now.squad[i]]])));
  const control = await inspect(process.cwd(), readFileSync(join(work, 'src/data/clubManagerRosters.ts'), 'utf8'));
  console.log('Current with original roster', JSON.stringify(control.info));
  assert.equal(old.info.steps[3][2][0], 'Borussia Dortmund');
  assert.deepEqual(control.info, old.info);
  if (capture) writeFileSync(capture, old.opening + '\n', { flag: 'wx' });
  else assert.equal(readFileSync(fixture, 'utf8'), old.opening + '\n');
  if (run) execFileSync(process.execPath, [resolve('node_modules/vitest/vitest.mjs'), 'run', test,
    '--maxWorkers=1', '--minWorkers=1'], { cwd: work, stdio: 'inherit', env: {
      ...process.env, TZ: 'UTC', SIM_NETWORK: 'offline',
      NODE_OPTIONS: '--require=' + JSON.stringify(resolve('scripts/lib/offlineTransport.cjs')),
    } });
} finally { rmSync(work, { recursive: true, force: true }); }
