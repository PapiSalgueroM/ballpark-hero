// Follow the same players through all six ages. This complements simEras,
// where retirements, replacement players and match results change the sample.
import assert from 'node:assert/strict';
import { build } from 'esbuild';

const { outputFiles } = await build({
  stdin: {
    contents: `
      export { advanceClubManagerTrajectory } from './src/lib/clubManagerTrajectory';
      export { ageDriftBand, declineScale } from './src/lib/clubManagerEras';
    `,
    resolveDir: process.cwd(),
  },
  bundle: true, platform: 'node', format: 'esm', write: false,
});
const { advanceClubManagerTrajectory, ageDriftBand, declineScale } =
  await import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64'));

const positions = ['CB', 'CDM', 'CM', 'CAM', 'LW', 'RW', 'RB', 'LB', 'ST', 'CF'];
const ages = [32, 33, 34, 35, 36, 37];

function measure(label, band) {
  const totals = ages.map(() => 0);
  let players = 0;
  for (let seed = 0; seed < 128; seed++) {
    for (const position of positions) {
      for (let rating = 70; rating <= 90; rating++) {
        let player = { a: 31, r: rating, anchor: rating, potential: rating };
        for (const [i, age] of ages.entries()) {
          const next = advanceClubManagerTrajectory(player, {
            seed, identity: position + '-' + rating, year: i + 1,
            ageBand: band(age), declineScale: declineScale(position, player.r),
          });
          assert.equal(next.a, age);
          totals[i] += next.r - player.r;
          player = next;
        }
        players++;
      }
    }
  }
  assert.equal(players, 26880);
  const gaps = totals.slice(1).map((total, i) => (totals[i] - total) / players);
  console.log(label, players, 'players, annual gaps from age 32 to 37', gaps.map(g => g.toFixed(4)).join(' '));
  return gaps;
}

const current = measure('Production', ageDriftBand);
const flat = measure('Flat decline control', () => [-2, -2]);
assert.equal(current.length, 5);
for (const [i, gap] of current.entries()) {
  assert(gap > 0.15, 'Decline must steepen from ' + ages[i] + ' to ' + ages[i + 1]);
  assert(flat[i] <= 0.15, 'The flat control escaped at age ' + ages[i + 1]);
}
