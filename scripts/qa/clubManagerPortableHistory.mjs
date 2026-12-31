// Exercise the previous portable save reader from its original tree.
// Use only disposable memory for the import. No browser slots are used.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { build } from 'esbuild';

const previous = '08fa006c341ddff9e7ad251b17ebb62e97636781';
const tree = '729d5d7c40127cee66ff2513d99e2dc148098c23';
const dir = mkdtempSync(join(tmpdir(), 'cm-previous-reader-'));
const open = async root => {
  const { outputFiles } = await build({
    stdin: { resolveDir: root, contents: `
      export * from './src/lib/clubManagerPortable';
      export { packCareerPairs } from './src/lib/clubManagerParkedSave';
      export { loadCareer } from './src/lib/clubManager';
      export { parkedKey } from './src/lib/clubManagerSaveKeys';
    ` },
    platform: 'node', format: 'esm', bundle: true, write: false, logLevel: 'error',
    absWorkingDir: root, nodePaths: [join(process.cwd(), 'node_modules')], alias: { '@': join(root, 'src') },
  });
  return import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64'));
};

// FileReader's single readAsArrayBuffer operation in Node.
globalThis.FileReader = class {
  async readAsArrayBuffer(file) {
    try { this.result = await file.arrayBuffer(); } catch { this.onerror(); return; }
    this.onload();
  }
};
try {
  assert.equal(execFileSync('git', ['rev-parse', previous + '^{tree}'], { encoding: 'utf8' }).trim(), tree);
  const archive = execFileSync('git', ['archive', '--format=tar', previous, 'src', 'scripts/lib',
    'package.json', 'tsconfig.app.json', 'tsconfig.json'], { maxBuffer: 128 * 1024 * 1024 });
  execFileSync('tar', ['-xf', '-', '-C', dir], { input: archive });
  const old = await open(dir);
  const current = await open(process.cwd());
  const [opening] = JSON.parse(readFileSync('src/test/fixtures/clubManagerScorerDraws.json', 'utf8'));
  for (const count of [15, 16, 25, 40]) {
    // Synthetic histories let us compare every field including future extensions.
    const history = Array.from({ length: count }, (_, i) => ({
      season: i + 1, club: opening.club, position: i % 4 + 1, points: i + 40,
      trophies: i % 2 ? ['Cup'] : [], futureDetail: ['Ángel', '東京', i],
    }));
    const career = { ...opening.value, season: count + 1, history, pairResults: { league: { 'club|rival': [3, 1] } } };
    const raw = current.packCareerPairs(career);
    const prior = old.packCareerPairs(career);
    assert.equal(JSON.parse(raw).saveVersion, count > 15 ? 'parked-pairs-2' : 'parked-pairs-1');
    const exact = current.clubManagerDownload(raw);
    const portable = current.clubManagerDownload(raw, 'portable');
    const file = blob => new File([blob], 'career.json');
    assert.equal((await old.readClubManagerFile(file(exact))).kind, count > 15 ? 'unsupported' : 'ready');
    const read = await old.readClubManagerFile(file(portable));
    assert.equal(read.kind, 'ready');
    assert.deepEqual(JSON.parse(read.raw), JSON.parse(prior));
    const map = new Map();
    const memory = {
      getItem: key => map.get(key) ?? null, setItem: (key, value) => map.set(key, value), removeItem: key => map.delete(key),
    };
    const target = old.captureClubManagerImportTarget(memory, 2);
    assert.equal(target.kind, 'ready');
    assert.equal(await old.importClubManagerSave(memory, target.target, read), 'imported');
    const imported = memory.getItem(old.parkedKey(2));
    assert.equal(map.size, 1);
    for (const reader of [old, current]) {
      const restored = reader.loadCareer(imported);
      assert.equal(restored.importedFromFile, true);
      assert.equal(restored.season, count + 1);
      assert.deepEqual(restored.history, history);
      assert.deepEqual(restored.pairResults, career.pairResults);
    }
    console.log(count, 'seasons. Both engines reopened the original reader’s import.', portable.size, 'bytes');
  }
} finally {
  rmSync(dir, { recursive: true, force: true });
}
