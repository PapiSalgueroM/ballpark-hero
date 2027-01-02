// Check the actual modern job list and saved players under the same two
// clocks as clubManagerUclClock.mjs. Use the application's opening rules.
import { build } from 'esbuild';
import assert from 'node:assert/strict';

const { outputFiles } = await build({
  stdin: { resolveDir: process.cwd(), contents: `
    export * as cm from './src/lib/clubManager';
    export { keyedRng } from './src/lib/keyedRng';
    export { CAREER_RULES } from './src/hooks/useClubManager';
  ` },
  bundle: true, platform: 'node', format: 'esm', write: false, logLevel: 'error',
});
const { cm, keyedRng, CAREER_RULES } = await import('data:text/javascript;base64,'
  + Buffer.from(outputFiles[0].contents).toString('base64'));

assert.equal(CAREER_RULES.academyNameRules, 1);
const held = [];
let jobs = 0, padded = 0, keepers = 0, players = 0;
for (const league of cm.CLUB_MANAGER_START_LEAGUES) {
  let cover = 0;
  const before = jobs;
  for (const club of league.clubs) {
    const open = stamp => {
      Math.random = keyedRng('opening squad|' + club);
      Date.now = () => stamp;
      const s = cm.startCareer(club, 'now', undefined, undefined, undefined, undefined, CAREER_RULES);
      assert.equal(s.clubName, club);
      const roster = s.squad.map(p => p.id);
      assert.equal(new Set(roster).size, roster.length, club);
      const saved = cm.loadCareer(JSON.stringify(s));
      assert.ok(saved, club);
      assert.deepEqual(saved.squad.map(p => p.id), roster, club);
      return s.squad;
    };
    if (club === 'Gimcheon Sangmu') {
      assert.equal(cm.ordinaryClubAllowed(club), false);
      assert.throws(() => open(Date.UTC(2026, 11, 21)), /CM_CLUB_ACCESS_HELD/);
      held.push(club);
      continue;
    }
    assert.ok(cm.ordinaryClubAllowed(club), club);
    const first = open(Date.UTC(2026, 11, 21, 23, 30, 30));
    const repeat = open(Date.UTC(2026, 11, 29, 2, 26, 29, 389));
    assert.deepEqual(first, repeat, club);
    const added = first.filter(p=>p.isYouth);
    if (added.length) {
      padded++;
      cover++;
      players += added.length;
      keepers += added.filter(p=>p.position==='GK').length;
    }
    jobs++;
  }
  console.log(league.id, jobs - before, 'jobs,', cover, 'needing cover');
}
assert.deepEqual(held, ['Gimcheon Sangmu']);
assert.equal(jobs + held.length, cm.CLUB_MANAGER_START_LEAGUES.flatMap(l => l.clubs).length);
console.log('Access still held for', held[0]);
assert.ok(keepers > 0 && players >= keepers);
console.log({ leagues: cm.CLUB_MANAGER_START_LEAGUES.length, jobs, padded, players, keepers, reads: jobs * 2 });
