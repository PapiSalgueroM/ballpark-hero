// Verify the unplayed group draws on the tree containing the original tests.
// --opening-loan selects the earlier LASK draw and replays the actual match.
// This reads the Git objects without requiring a checkout or writable app data.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { build } from 'esbuild';
import { gunzipSync, gzipSync } from 'node:zlib';

const loan = process.argv.includes('--opening-loan');
const revision = loan ? '190a448a343354118484e00b8de3441d3e604fee' : 'e24ad40a57715b5b6dd5d30c61a44db3d79d2ad7';
const tree = loan ? '6e99280087e42b2ce196ffb5641db8a71879c4c8' : '51d6c03a8b5e08a4ad5f63d26e10c747c4da6664';
const file = loan ? 'src/test/fixtures/clubManagerLaskDraw.json' : 'src/test/fixtures/clubManagerOpeningScorers.json';
const git = (...args) => execFileSync('git', args, { maxBuffer: 8 * 1024 * 1024 });
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
assert.equal(git('rev-parse', revision + '^{tree}').toString().trim(), tree);
if (loan) {
  const path = 'src/lib/clubManagerOpeningLoan.test.ts';
  const original = git('show', revision + ':' + path);
  assert.equal(hash(original), '88c9bf1079b15f35bb4594b86f60208e5ab2ea45a650ad9134af70118d39d978');
  // Only the opening and scoped replay rules may differ in the original case.
  const body = bytes => bytes.toString().split('  const seed = 116394;')[1].split('\n})')[0]
    .split('\n').filter(line => !line.startsWith('  let career = ')).join('\n');
  assert.equal(body(readFileSync(path)), body(original));
} else for (const [name, digest] of [
  ['Thun', '4bbedbe86b5d0965c1637c6dc56053c25e8ead7a05609f70e78ebd8bb0415a58'],
  ['Agf', '5e2b438b6630c4ffdce5cb64d75b518a478fe3fd7cc9667d1b89c2bcd1efe69d'],
]) {
  const path = 'src/lib/clubManager' + name + 'CupScorers.test.ts';
  const original = git('show', revision + ':' + path);
  assert.equal(hash(original), digest);
  const checks = s => s.toString().split('\n').filter(l => /\b(expect|it|throw|describe)\b/.test(l));
  assert.deepEqual(checks(readFileSync(path)), checks(original));
}

const files = new Set(git('ls-tree', '-r', '--name-only', revision, 'src', 'scripts').toString().split('\n'));
const { outputFiles, metafile } = await build({
  stdin: { resolveDir: process.cwd(), contents: `
    export { startCareer, playNextEntry } from '@/lib/clubManager';
    export { withSeed } from '@/lib/managerHotSeat';
  ` },
  platform: 'node', format: 'esm', bundle: true, write: false, logLevel: 'error',
  metafile: true,
  plugins: [{ name: 'historical-inputs', setup(b) {
    b.onResolve({ filter: /^(@\/|\.)/ }, args => {
      if (args.namespace !== 'archive' && args.importer !== '<stdin>') return;
      const raw = args.path.startsWith('@/') ? join('src', args.path.slice(2))
        : relative(process.cwd(), resolve(args.resolveDir, args.path));
      const path = ['', '.ts', '.tsx', '.js', '.mjs', '.json', '/index.ts'].map(ext => raw + ext).find(p => files.has(p));
      assert.ok(path, raw);
      return { namespace: 'archive', path };
    });
    b.onLoad({ filter: /.*/, namespace: 'archive' }, args => ({
      contents: git('show', revision + ':' + args.path),
      resolveDir: resolve(dirname(args.path)),
      loader: args.path.split('.').pop() === 'mjs' ? 'js' : args.path.split('.').pop(),
    }));
  } }],
});
assert.ok(metafile.inputs['archive:src/lib/clubManager.ts']);
assert.ok(Object.keys(metafile.inputs).every(path => path === '<stdin>' || path.startsWith('archive:') || path.includes('node_modules/')));
const cm = await import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64'));
const nativeRules = {
  championshipPlayoffs: true, bundesligaPlayoff: true, frenchPlayoffs: true,
  inSeasonRatings: true, worldRatingTiming: true, opening2026Loans: true, opening2026Transfers: true,
};
const rows = [];
const now = Date.now;
try {
  Date.now = () => 1791633600000;
  for (const seed of loan ? [116394] : [115366, 115368, 115373, 115381, 115390, 116137]) {
    const club = loan ? 'LASK' : seed === 116137 ? 'Real Madrid' : 'Club Brugge';
    const state = cm.withSeed(seed, () => cm.startCareer(club, 'now', undefined, undefined, undefined,
      loan ? undefined : null, loan ? { inSeasonRatings: true, worldRatingTiming: true, opening2026Loans: true } : nativeRules));
    assert.equal(state.week, 0);
    assert.equal(state.clubName, club);
    assert.equal(state.uclGroup.opponents.length, 3);
    assert.equal(state.uclGroup.matchday, 0);
    assert.equal(state.history.length, 0);
    assert.equal(Object.keys(state.pairResults ?? {}).length, 0);
    rows.push({ revision, seed, club, state });
    if (loan) {
      let copy = JSON.parse(JSON.stringify(state));
      let result;
      while (copy.week < 6) {
        const untilWeek = copy.week + 1;
        const advance = s => cm.playNextEntry(s, { skipHalftime: true, untilWeek });
        result = cm.withSeed(seed + untilWeek, () => advance(copy));
        if (result.kind === 'window' && result.state.week === copy.week) {
          result = cm.withSeed(seed + untilWeek + 0x1000000, () => advance(result.state));
        }
        copy = result.state;
        assert.equal(copy.week, untilWeek);
      }
      const { home, away, homeGoals, awayGoals, myScorers } = result.report;
      assert.deepEqual([home, away, homeGoals, awayGoals], ['Villarreal', 'LASK', 0, 3]);
      assert.ok(myScorers.some(p => p.name === 'Robert Ljubicic' && p.minute === 90 && p.plus === 5));
      console.log(home, away, homeGoals, awayGoals, myScorers.map(p => [p.name, p.minute, p.plus]));
    }
  }
} finally { Date.now = now; }
const bytes = JSON.stringify(rows) + '\n';
if (process.argv.includes('--capture')) {
  const stored = loan ? bytes : JSON.stringify({ gzipBase64: gzipSync(bytes, { level: 9 }).toString('base64') }) + '\n';
  writeFileSync(file, stored, { flag: 'wx' });
}
// Compare the original UTF-8 bytes, independent of the installed zlib version.
const raw = readFileSync(file);
const archived = loan ? raw : gunzipSync(Buffer.from(JSON.parse(raw).gzipBase64, 'base64'));
assert.equal(hash(archived), hash(bytes));
assert.deepEqual(archived, Buffer.from(bytes));
if (!loan) assert.equal(hash(bytes), '4cd320986feebe6a6bcc72dee53a5eb534694a62c2dc2e130216b0b6e2112bc5');
if (loan) assert.equal(hash(bytes), '1efece3e23eb6bae1de5fa659bd323bd29a4574741abac585142a0331ffe14c5');
console.log(rows.length, 'unplayed group draws', revision, hash(bytes));
