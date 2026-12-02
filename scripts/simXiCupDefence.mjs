import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import { build } from 'esbuild';

const control = process.env.XI_CUP_DEFENCE_CONTROL;
const faults = {
  free: ['shots[exposed]++;', 'shots[covered]++;'],
  roles: ['natural(partner) && natural(back) ? 2 : 1', '2'],
  rolls: ["rolls('against')", "rolls('rerolled')"],
};
assert(!control || Object.hasOwn(faults, control), 'Unknown control');
let changed = false;
const bundle = await build({
  stdin: { resolveDir: process.cwd(), contents: "export * from './src/lib/xiTacticalCup'; export { FORMATIONS } from './src/types/lineupBuilder';" },
  bundle: true, platform: 'node', format: 'esm', write: false,
  plugins: control ? [{ name: 'fault', setup(builder) {
    builder.onLoad({ filter: /[\\/]xiTacticalCup\.ts$/ }, async ({ path }) => {
      const src = await readFile(path, 'utf8');
      const [old, replacement] = faults[control];
      assert.equal(src.split(old).length, 2, 'Control must change one expression');
      changed = true;
      return { contents: src.replace(old, replacement), loader: 'ts', resolveDir: dirname(path) };
    });
  } }] : [],
});
assert.equal(changed, !!control);
const game = await import('data:text/javascript;base64,' + Buffer.from(bundle.outputFiles[0].contents).toString('base64'));
const digest = createHash('sha256');
let oldGames = 0, paired = 0, helped = 0, hurt = 0;
for (const shape of Object.values(game.FORMATIONS)) {
  const slots = shape.map((s, i) => ({ ...s, playerName: 'Starter ' + i, pick: { position: s.role } }));
  const sparse = slots.map(s => ({ ...s, pick: undefined }));
  for (const seed of Array.from({ length: 16 }, (_, i) => i)) {
    for (const route of Object.keys(game.routes)) {
      for (const adjustment of Object.keys(game.adjustments)) {
        for (const tuckIn of [undefined, true]) {
          const ordinary = { route, adjustment, tuckIn };
          const cup = { ...game.startCup('same XI', seed), matches: Array(3).fill(ordinary) };
          for (let index = 0; index < 3; index++) {
            const original = game.cupMatchReport(cup, index, slots);
            const score = h => [h.own, h.against, h.gf, h.ga];
            digest.update(JSON.stringify([original.opponent.name, score(original.first), score(original.second), original.points]) + '\n');
            oldGames++;
            for (const preparation of ['flank', 'screen']) {
              const prepared = { ...cup, matches: Array(3).fill({ ...ordinary, preparation }) };
              const replay = game.cupMatchReport(prepared, index, slots);
              if (!replay.pair) {
                assert.deepEqual(replay.first, original.first);
                assert.deepEqual(replay.second, original.second);
                continue;
              }
              const covered = preparation === 'flank' ? 'cutback' : 'through';
              const free = preparation === 'flank' ? 'through' : 'cutback';
              const before = original.first, after = replay.first;
              const pairOnSparseRecords = game.cupMatchReport(prepared, index, sparse).pair;
              assert.equal(pairOnSparseRecords.limit, 1, 'Shape alone closes at most one pass');
              assert.equal(after.stopped, Math.min(before.shots[covered], replay.pair.limit));
              assert.equal(after.shots[covered], before.shots[covered] - after.stopped);
              assert.equal(after.shots[free], before.shots[free] + 1, 'Unmarked player receives the ball in the other lane');
              assert.equal(after.own, before.own);
              assert.equal(after.gf, before.gf);
              for (const half of [after, replay.second]) {
                assert.equal(half.against, half.shots.cutback + half.shots.through);
                assert(half.ga >= Number(half.exposedGoal) && half.ga <= half.against);
              }
              if (replay.points > original.points) helped++;
              if (replay.points < original.points) hurt++;
              paired++;
            }
          }
        }
      }
    }
  }
}
const actual = digest.digest('hex');
// The unassigned cup score and both halves from release 41d9ad09d.
assert.equal(actual, '1c62827384ba31a901d346c51470f67c3ee14990393f676c6de437be8680633c', 'Unassigned saves must preserve the original fixture');
assert(helped > 0 && hurt > 0, 'Preparation can win and cost points on the same draw');
console.log(JSON.stringify({ oldGames, unchangedDigest: actual, paired, helped, hurt }));
console.log(`Unassigned matches matched ${oldGames} saved replays.`);
console.log(`Checked shot coverage and exposed lanes for ${paired} paired defensive choices.`);
console.log(`On identical match rolls, ${helped} choices gained points and ${hurt} lost points.`);
