// Rebuild every completed group in the covered editions. No web requests.
// Scores are stored in home-team order. The original tables and Article 7.06
// links are documented in docs/SOCCER-ACCEPTANCE.md.
import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { additionalGroups } from './soccerEuropeanGroupScores.mjs';

const { outputFiles } = await build({
  stdin: { resolveDir: process.cwd(), contents: `
    export { groupResults } from './src/test/fixtures/soccerEuropeanGroups2010to2014';
    export { sortedUclGroup, uclGroupRule } from './src/lib/clubManager';
    export { sortedUclGroupTable, noteUclGroupResult, UCL_GROUP_LEDGER } from './src/lib/clubManagerUclGroups';
    export { firstStageShape } from './src/lib/soccerCareerContinental';
  ` },
  platform: 'node', format: 'esm', bundle: true, write: false, logLevel: 'error',
});
const lib = await import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64'));

const groups = [...lib.groupResults, ...additionalGroups];
const seen = new Set();
let draws = 0;
let goals = 0;
let fixtures = 0;
let level = 0;
let changed = 0;

for (const [year, letter, entries] of groups) {
  const key = year + letter;
  assert.ok(Number.isInteger(year) && year >= 2005 && year <= 2023 && /^[A-H]$/.test(letter));
  assert.equal(seen.has(key), false, key);
  seen.add(key);
  const names = entries.map(([name]) => name);
  assert.equal(names.length, 4, key);
  assert.equal(new Set(names).size, 4, key);
  const rows = names.map(club => ({club, w:0, d:0, l:0, gf:0, ga:0, pts:0}));
  const pairResults = {};
  for (const [i, [home, , scores]] of entries.entries()) {
    assert.equal(scores.length, 3, key);
    for (const [k, [h, a]] of scores.entries()) {
      assert.ok([h,a].every(n => Number.isInteger(n) && n >= 0));
      const j = k < i ? k : k + 1;
      lib.noteUclGroupResult(pairResults, home, names[j], h, a);
      for (const [side, gf, ga] of [[i,h,a],[j,a,h]]) {
        const r = rows[side];
        r.gf += gf;
        r.ga += ga;
        if (gf === ga) { r.d++; r.pts++; }
        else if (gf > ga) { r.w++; r.pts += 3; }
        else r.l++;
      }
      draws += Number(h === a);
      goals += h + a;
      fixtures++;
    }
  }
  assert.equal(Object.keys(pairResults[lib.UCL_GROUP_LEDGER]).length, 12, key);
  for (const [i, r] of rows.entries()) {
    assert.equal(r.w + r.d + r.l, 6, key);
    assert.deepEqual([r.w, r.d, r.l, r.gf, r.ga, r.pts], entries[i][1], key + ' ' + r.club);
  }
  if (new Set(rows.map(r => r.pts)).size < 4) level++;
  // Deliberately reverse the published order. Neither simulation should
  // receive the correct ranking as an implicit tie breaker.
  const input = [...rows].reverse();
  const baseline = lib.sortedUclGroupTable(input, 'leaguePhase').map(r => r.club);
  if (baseline.some((club, i) => club !== names[i])) changed++;
  const player = lib.firstStageShape(year, true);
  assert.equal(player.kind, 'groups');
  assert.deepEqual(lib.sortedUclGroupTable(input, player.tiebreak, pairResults[lib.UCL_GROUP_LEDGER]), rows, key + ' player');
  // In a complete tie, discipline and coefficients would precede the fallback.
  // Reverse the fallback to ensure it never decides a published finish.
  const reversed = (a, b) => b < a ? -1 : b > a ? 1 : 0;
  assert.deepEqual(lib.sortedUclGroupTable(input, player.tiebreak, pairResults[lib.UCL_GROUP_LEDGER], reversed),
    rows, key + ' unresolved by the recorded scores');
  for (const startYear of [2005,2010,2015,2020].filter(start => start <= year)) {
    const state = { eraId: 'era'+startYear, startYear, season: year-startYear+1, europeanSeasonRules: true, pairResults };
    assert.equal(lib.uclGroupRule(state), player.tiebreak, key);
    assert.deepEqual(lib.sortedUclGroup(state, input), rows, key + ' manager from ' + startYear);
  }
}
assert.equal(seen.size, 19 * 8);
assert.equal(fixtures, seen.size * 12);
assert.ok(changed > 0, 'The archive must distinguish head-to-head from goal difference');
assert.deepEqual({ goals, draws, level, changed }, { goals: 5224, draws: 415, level: 43, changed: 16 });
console.log(JSON.stringify({ groups: seen.size, fixtures, goals, draws, tiedGroups:level, changedByHeadToHead:changed }));
