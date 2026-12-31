// Run the original Chelsea scenario unchanged on the exact tree that
// recorded it. Keep this separate from the current simulation. Requires
// git history for 4b66afb8d and the repository's installed dependencies.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, symlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const revision = '4b66afb8d241c047bbd1464cf840ac31223ca180';
const tree = '7924ff1a147829ef59313c8ea9eecc2de9092af1';
const test = 'src/test/clubManagerModernChampionsLeague.test.ts';
assert.equal(execFileSync('git', ['rev-parse', revision + '^{tree}'], {encoding:'utf8'}).trim(), tree);
const work = mkdtempSync(join(tmpdir(), 'ucl-original-'));
try {
  const archive = join(work, 'source.tar');
  execFileSync('git', ['archive', '--format=tar', '--output=' + archive, revision, 'src',
    'scripts/lib', 'package.json', 'vitest.config.ts', 'tsconfig.app.json', 'tsconfig.json']);
  execFileSync('tar', ['-xf', archive, '-C', work]);
  assert.equal(createHash('sha256').update(readFileSync(join(work, test))).digest('hex'),
    '2b1d717dd8a7562cd55c2e2f1b37610e4f2f44076267ce65c385f82307d8096c');
  symlinkSync(resolve('node_modules'), join(work, 'node_modules'), 'dir');
  execFileSync(process.execPath, [resolve('node_modules/vitest/vitest.mjs'), 'run', test,
    '--maxWorkers=1', '--minWorkers=1'], {cwd:work, stdio:'inherit', env:{
      ...process.env, TZ:'UTC', SIM_NETWORK:'offline',
      NODE_OPTIONS:'--require=' + JSON.stringify(resolve('scripts/lib/offlineTransport.cjs')),
    }});
  console.log('Original Chelsea qualification, playoff and legacy tests passed at', revision);
} finally {
  // This directory was created just for this run. No source is linked.
  rmSync(work, {recursive:true, force:true});
}
