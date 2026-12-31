// Pass a clean copy of the 494-player Serie B simulator from batch 333.
// Every unchanged team must make the same selections. A different score
// must have a changed team sheet or a changed substitution to explain it.
import { build } from 'esbuild';
import assert from 'node:assert/strict';
import path from 'node:path';

const previous = process.argv[2];
assert.ok(previous, 'Pass the path of the previous checkout.');
async function compile(root) {
  const { outputFiles } = await build({
    stdin: { resolveDir: path.resolve(root), contents: "export * from './src/lib/clubManagerItalianDivision'" },
    platform: 'node', format: 'esm', bundle: true, write: false,
  });
  return import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64'));
}
const prior = await compile(previous);
const current = await compile(process.cwd());
// Earliest round affected by the registration evidence, independent of the simulator.
const earliest = {
  Vicenza: 1, Torino: 21, Piacenza: 21, Grosseto: 23, Modena: 23, Portogruaro: 23, Varese: 23,
  Siena: 24, Ascoli: 24, Sassuolo: 24, Frosinone: 24, Crotone: 24, Pescara: 25, Reggina: 25, Triestina: 25,
};
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const stages = ties => Object.fromEntries(Object.entries(ties).map(([k, v]) => [k, v.map(g => [g.home, g.away])]));
let changed = 0, unaffected = 0, total = 0, scores = 0, bracket = 0, oldLegs = 0, newLegs = 0;
for (let seed = 0; seed < 128; seed++) {
  const before = prior.italianDivision2010(seed, 42);
  const after = current.italianDivision2010(seed, 42);
  for (const [i, round] of before.reports.entries()) {
    for (const [j, g] of round.entries()) {
      const right = after.reports[i][j];
      assert.equal(g.home, right.home);
      assert.equal(g.away, right.away);
      total++;
      if (![g.home, g.away].some(name => earliest[name] <= i + 1)) {
        assert.deepEqual(g, right);
        unaffected++;
      }
      for (const side of ['home', 'away']) {
        if (earliest[g[side]] <= i + 1) continue;
        assert.deepEqual(g[side + 'XI'], right[side + 'XI']);
        assert.deepEqual(g[side + 'Changes'], right[side + 'Changes']);
      }
      if (['homeXI', 'awayXI', 'homeChanges', 'awayChanges'].every(k => same(g[k], right[k]))) {
        assert.deepEqual(g, right);
      }
      if (!same(g, right)) changed++;
      if (g.hg !== right.hg || g.ag !== right.ag) scores++;
    }
  }
  const old = prior.italianSecondFinish2010(seed);
  const fresh = current.italianSecondFinish2010(seed);
  if (!same(stages(old.ties), stages(fresh.ties))) bracket++;
  oldLegs += Object.values(old.ties).flat().length;
  newLegs += Object.values(fresh.ties).flat().length;
  for (const [key, pair] of Object.entries(old.ties)) {
    for (const [i, g] of pair.entries()) {
      const next = fresh.ties[key]?.[i];
      if (!next || next.home !== g.home || next.away !== g.away || earliest[g.home] || earliest[g.away]) continue;
      assert.deepEqual(g, next);
    }
  }
}
assert.equal(total, 59136);
assert.equal(unaffected, 30902);
assert.equal(oldLegs, 964);
assert.ok(changed && scores);
console.log(JSON.stringify({ total, unaffected, changed, scores, bracket, oldLegs, newLegs }));
