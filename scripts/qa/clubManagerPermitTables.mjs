// Run with the 2026/27 FA men's criteria PDF linked in SOCCER-ACCEPTANCE.md.
// Parse the published points independently of the calculator and test every cell.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { build } from 'esbuild';

const file = process.argv[2];
const digest = createHash('sha256').update(readFileSync(file)).digest('hex');
assert.equal(digest, 'd4f825c5b3b97ebf08480c2ca63a5296bbeb265cf8348d84080b12e5fc1eacab');
const lines = execFileSync('pdftotext', ['-layout', file, '-'], { encoding: 'utf8' })
  .split('\n').map(line => line.replace(/\s+/g, ' ').trim());
const table = n => {
  const start = lines.indexOf('Table ' + n);
  assert.ok(start >= 0);
  return lines.slice(start + 1, start + 21);
};
const { outputFiles } = await build({
  stdin: { resolveDir: process.cwd(), contents: "export { permitEstimate } from './src/lib/clubManagerPermit';" },
  platform: 'node', format: 'esm', bundle: true, write: false, logLevel: 'error',
});
const { permitEstimate } = await import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64'));
const counts = Array(6).fill(0);
function check(n, facts, field, value) {
  const result = permitEstimate(facts);
  const actual = result.automatic ? 'Auto' : String(result[field]);
  assert.equal(actual, value === 'N/A' ? '0' : value, JSON.stringify({ n, facts, field }));
  counts[n - 1]++;
}
const tail = (line, size) => line.replaceAll('Auto Pass', 'Auto').split(' ').slice(-size);
for (const [n, size] of [[1, 5], [2, 6], [3, 3]]) {
  const rows = table(n).filter(line => /^\d+-\d+% /.test(line));
  assert.equal(rows.length, 10);
  const seen = new Set();
  for (const line of rows) {
    const [low, high] = line.split('%')[0].split('-').map(Number);
    for (let p = low; p <= high; p++) {
      assert.ok(!seen.has(p));
      seen.add(p);
      tail(line, size).forEach((value, i) => {
        if (n === 1) check(n, { rank: i, international: p }, 'international', value);
        if (n === 2) check(n, { league: i + 1, minutes: p }, 'domestic', value);
        if (n === 3) check(n, { competition: i + 1, continent: p }, 'continental', value);
      });
    }
  }
  assert.equal(seen.size, 100);
}
const debut = table(2).find(line => line.startsWith('Debut '));
tail(debut, 6).forEach((value, i) => check(2, { league: i + 1, youthDebut: true }, 'domestic', value));
const finishes = table(4).filter(line => /^(Title winner|Qualified for |Mid-table|Relegation|Promotion)/.test(line));
assert.equal(finishes.length, 8);
for (const [i, finish] of [6, 5, 4, 3, 2, 1, 0, 7].entries()) {
  tail(finishes[i], 6).forEach((value, j) => check(4, { lastLeague: j + 1, finish }, 'position', value));
}
const stages = table(5).filter(line => /^(Final |Semi-Finals |Quarter-Finals |Round of |Group stage |Other )/.test(line));
assert.equal(stages.length, 7);
for (const [i, line] of stages.entries()) {
  tail(line, 3).forEach((value, j) => check(5, { lastCompetition: j + 1, progression: 6 - i }, 'progress', value));
}
for (const line of table(6).filter(line => /^Band \d \d+$/.test(line))) {
  const [, band, value] = line.split(' ');
  check(6, { league: Number(band), eligibleClub: true }, 'quality', value);
}
assert.deepEqual(counts, [500, 606, 300, 48, 21, 6]);
console.log('FA 2026/27', digest, 'table checks', counts, 'total', counts.reduce((a, b) => a + b));
