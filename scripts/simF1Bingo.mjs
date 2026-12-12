import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const root = new URL('../', import.meta.url);
const control = process.env.F1_BINGO_CONTROL;
assert.ok(!control || control === 'deal-without-witnesses', 'Unknown F1 Bingo control');
let source = readFileSync(new URL('src/lib/f1Bingo.ts', root), 'utf8');
if (control) {
  const needle = 'shuffled([...reserved, ...fillers], rng)';
  assert.ok(source.includes(needle), 'The negative control did not find the witness assembly');
  const next = source.replace(needle, 'shuffled(drivers.filter(driver => !reserved.has(driver)).slice(0, DECK_SIZE), rng)');
  assert.notEqual(next, source);
  source = next;
}
const result = await build({
  stdin: { contents: source, loader: 'ts', resolveDir: fileURLToPath(root), sourcefile: 'f1Bingo.ts' },
  bundle: true, write: false, format: 'esm', platform: 'node', alias: { '@': fileURLToPath(new URL('src', root)) },
});
const bingo = await import(`data:text/javascript;base64,${Buffer.from(result.outputFiles[0].text).toString('base64')}`);

// Independently find eight distinct answers, starting with the thinnest clue.
function takeBoard(game) {
  const clues = game.clues.flatMap((clue, index) => clue
    ? [{ index, matching: game.deck.filter(clue.fits).map(driver => driver.name) }] : []);
  clues.sort((a, b) => a.matching.length - b.matching.length);
  const taken = new Map();
  const search = step => {
    if (step === clues.length) return true;
    const { index, matching } = clues[step];
    for (const name of matching) {
      if (taken.has(name)) continue;
      taken.set(name, index);
      if (search(step + 1)) return true;
      taken.delete(name);
    }
    return false;
  };
  return search(0) ? taken : null;
}

const fingerprints = new Set();
for (let count = 0; count < 400; count++) {
  const seed = `f1-bingo-audit-${count}`;
  let game = bingo.dealF1Bingo(seed);
  const labels = game.clues.filter(Boolean).map(clue => clue.label);
  assert.equal(new Set(labels).size, 8, seed);
  assert.equal(game.clues[bingo.F1_BINGO_FREE], null, seed);
  assert.equal(game.deck.length, 18, seed);
  assert.equal(new Set(game.deck.map(driver => driver.name)).size, 18, seed);
  const matched = takeBoard(game);
  assert.ok(matched, `${seed} has no eight-driver solution`);
  fingerprints.add(JSON.stringify([labels, game.deck.map(driver => driver.name)]));
  for (const driver of game.deck) {
    const square = matched.get(driver.name);
    game = bingo.playF1Bingo(game, square ?? null);
    if (bingo.f1BingoFinished(game)) break;
  }
  assert.equal(game.strikes, 0, seed);
  assert.ok(bingo.f1BingoLine(game), seed);
  assert.equal(bingo.f1BingoScore(game), 100, seed);
}
assert.equal(fingerprints.size, 400, 'Each measured seed should produce its own deal');
console.log(`Dealer produced ${fingerprints.size} distinct cards with a free centre and 18 distinct drivers.`);
console.log('Each card accepts eight distinct drivers across eight clues.');
console.log('The matched line finishes each replay with zero strikes.');
console.log('All measured finishes earn 100 points.');
