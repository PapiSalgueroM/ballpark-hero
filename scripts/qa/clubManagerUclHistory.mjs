// Run the original Chelsea scenario unchanged on the exact tree that
// recorded it. Keep this separate from the current simulation. Requires
// git history for 4b66afb8d and the repository's installed dependencies.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const originalGroups = process.argv.includes('--groups');
const revision = originalGroups ? '7260aa3c01da6b7f44a728542ef813e783618ff7' : '4b66afb8d241c047bbd1464cf840ac31223ca180';
const tree = originalGroups ? 'ee5b61169e5227f2918a4729d2bf091c565ac743' : '7924ff1a147829ef59313c8ea9eecc2de9092af1';
const cases = originalGroups ? [
  ['src/lib/clubManagerChampionsScorersIntegration.test.ts', '5cf7752c496769ff70356caa72960088f43dc6fb6d6e78109cbe0c13071e557f'],
] : [
  ['src/test/clubManagerModernChampionsLeague.test.ts', '2b1d717dd8a7562cd55c2e2f1b37610e4f2f44076267ce65c385f82307d8096c'],
];
assert.equal(execFileSync('git', ['rev-parse', revision + '^{tree}'], {encoding:'utf8'}).trim(), tree);
const work = mkdtempSync(join(tmpdir(), 'ucl-original-'));
try {
  const archive = execFileSync('git', ['archive', '--format=tar', revision, 'src',
    'scripts/lib', 'package.json', 'vitest.config.ts', 'tsconfig.app.json', 'tsconfig.json'], { maxBuffer: 128 * 1024 * 1024 });
  execFileSync('tar', ['-xf', '-', '-C', work], { input: archive });
  for (const [test, hash] of cases) {
    const path = join(work, test);
    const source = readFileSync(path, 'utf8');
    assert.equal(createHash('sha256').update(source).digest('hex'), hash);
    if (originalGroups && !process.argv.includes('--raw')) {
      // Only the archived test's deterministic 53-week setup is shared.
      // Never cache kickoff, the live final or any award / save decision.
      const start = 'function madridBeforeFinal() {';
      const end = '  return playTo(finalists, MADRID, 53).state;';
      assert.equal(source.split(start).length, 2);
      assert.equal(source.split(end).length, 2);
      const prepared = source
        .replace(start, 'let firstFinal: CareerState | undefined;\n' + start + '\n  if (firstFinal) return structuredClone(firstFinal);')
        .replace(end, '  firstFinal = playTo(finalists, MADRID, 53).state;\n  return structuredClone(firstFinal);');
      const checks = text => text.split('\n').filter(line => /\b(expect|it|throw|describe)\b/.test(line));
      assert.deepEqual(checks(prepared), checks(source));
      console.log('Preserved all group-stage checks with one shared calendar, independent match states');
      writeFileSync(path, prepared);
    }
  }
  symlinkSync(resolve('node_modules'), join(work, 'node_modules'), 'dir');
  execFileSync(process.execPath, [resolve('node_modules/vitest/vitest.mjs'), 'run', ...cases.map(([test]) => test),
    '--maxWorkers=1', '--minWorkers=1'], {cwd:work, stdio:'inherit', env:{
      ...process.env, TZ:'UTC', SIM_NETWORK:'offline',
      NODE_OPTIONS:'--require=' + JSON.stringify(resolve('scripts/lib/offlineTransport.cjs')),
    }});
  console.log('Original', originalGroups ? 'group-stage scorer' : 'Chelsea qualification, playoff and legacy', 'tests passed at', revision);
} finally {
  // This directory was created just for this run. No source is linked.
  rmSync(work, {recursive:true, force:true});
}
