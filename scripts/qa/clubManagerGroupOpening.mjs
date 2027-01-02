// TZ=UTC node scripts/qa/clubManagerGroupOpening.mjs [--capture]
// Regenerate only an unplayed opening. The current engine plays all 21 entries.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { build } from 'esbuild';

const revision = '7260aa3c01da6b7f44a728542ef813e783618ff7';
const path = 'src/test/fixtures/clubManagerArsenalGroup.json';
const seed = 'worldCompsReload|participant-s1';
assert.equal(execFileSync('git', ['rev-parse', revision + '^{tree}'], { encoding: 'utf8' }).trim(),
  'ee5b61169e5227f2918a4729d2bf091c565ac743');
const work = mkdtempSync(join(tmpdir(), 'arsenal-opening-'));
const now = Date.now, random = Math.random;
try {
  const tar = execFileSync('git', ['archive', '--format=tar', revision, 'src', 'scripts/lib',
    'package.json', 'tsconfig.app.json', 'tsconfig.json'], { maxBuffer: 128 * 1024 * 1024 });
  execFileSync('tar', ['-xf', '-', '-C', work], { input: tar });
  const { outputFiles } = await build({
    stdin: { resolveDir: work, contents: `
      export { startCareer } from './src/lib/clubManager';
      export { keyedRng } from './src/lib/keyedRng';
    ` },
    absWorkingDir: work, platform: 'node', format: 'esm', bundle: true, write: false,
    logLevel: 'error', alias: { '@': join(work, 'src') }, nodePaths: [join(process.cwd(), 'node_modules')],
  });
  const engine = await import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64'));
  const rng = engine.keyedRng(seed);
  let draws = 0;
  Date.now = () => 1791633600000;
  Math.random = () => { draws++; return rng(); };
  const value = engine.startCareer('Arsenal');
  assert.equal(value.week, 0);
  assert.equal(value.season, 1);
  assert.equal(value.history.length, 0);
  assert.equal(value.resultLog?.length ?? 0, 0);
  assert.equal(value.uclGroup.opponents.length, 3);
  assert.equal(value.worldComps.ucl, undefined);
  assert.ok(value.worldComps.uel && value.worldComps.dsc);
  const data = JSON.stringify({ revision, seed, draws, value }) + '\n';
  if (process.argv.includes('--capture')) writeFileSync(path, data, { flag: 'wx' });
  const hash = s => createHash('sha256').update(s).digest('hex');
  assert.equal(hash(data), hash(readFileSync(path)));
  console.log('Original Arsenal group opening', revision, draws, data.length, hash(data));
} finally {
  Date.now = now;
  Math.random = random;
  rmSync(work, { recursive: true, force: true });
}
