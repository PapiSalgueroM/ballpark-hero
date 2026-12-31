// TZ=UTC node scripts/qa/clubManagerBundesliga2010.mjs
// Check jobs at both ends of every domestic loan, including the second summer.
import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { acceptJob, latest } from './clubManagerEraContinuity.mjs';

const { outputFiles } = await build({
  stdin: { resolveDir: process.cwd(), contents: `
    export * as cm from './src/lib/clubManager';
    export { ensureAllEraRosters } from './src/lib/clubManagerEras';
    export { worldRosterView } from './src/lib/clubManagerWorldRoster';
    export { keyedRng } from './src/lib/keyedRng';
    export { turnOnNoSack } from './src/lib/clubManagerStart';
    export { germanLoans10 } from './src/data/clubManagerBundesliga2010';
    export { isoDate } from './src/lib/calDate';
    export { entryDatesOf, joinClubNow } from './src/lib/clubManagerCalendar';`
  },
  platform: 'node', format: 'esm', bundle: true, write: false, logLevel: 'error',
});
const game = await import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64'));
await game.ensureAllEraRosters();
const { cm, germanLoans10, keyedRng, turnOnNoSack } = game;
const clubs = ['Hannover 96', 'Mainz', 'Nürnberg', 'Köln', 'St. Pauli', 'Bayer Leverkusen',
  'Stuttgart', 'Bayern Munich', 'Schalke 04'];
const counts = { matches: 0, jobs: 0, reloads: 0, summers: 0 };
assert.equal(germanLoans10.length, 14);
function check(state, full = false) {
  const s = cm.loadCareer(JSON.stringify(cm.trimCareer(state)));
  const where = [state.clubName, state.season, state.week].join(' ');
  assert.ok(s, 'Reload refused ' + where);
  assert.equal(s.historicalRoster, 20100912);
  assert.equal(s.budget, state.budget);
  counts.reloads++;
  const records = game.worldRosterView(s).records;
  const market = full && cm.buildMarket(s);
  const pool = full && cm.freeAgentsAtCurrentRatings(s);
  const sides = full && clubs.map(c => [c, cm.worldRosterFor(s, c)]);
  for (const { club, parent, name, endDate } of germanLoans10) {
    const tag = where + ' ' + name;
    const onLoan = s.season <= Number(endDate.slice(0, 4)) - 2010;
    const ledger = records.filter(r => r.origin.name === name);
    assert.equal(ledger.length, 1, tag);
    const record = ledger[0];
    const home = s.squad.filter(p => p.name === name);
    const away = s.loanedOut.filter(l => l.player.name === name);
    const registered = onLoan ? club : record.owner;
    if (onLoan) assert.equal(record.owner, parent, tag);
    if (s.season === Number(endDate.slice(0, 4)) - 2009 && s.week === 1) {
      assert.equal(record.owner, parent, tag);
    }
    assert.equal(home.length, Number(registered === s.clubName), tag);
    assert.equal(away.length, Number(onLoan && parent === s.clubName), tag);
    const p = home[0] ?? away[0]?.player;
    if (p) {
      assert.equal(p.worldRosterKey, record.key, tag);
      assert.equal(p.openingLoan?.endDate, onLoan ? endDate : undefined, tag);
    }
    if (!full || !onLoan) continue;
    assert.deepEqual(sides.flatMap(([c, roster]) => roster.filter(r => r.n === name).map(() => c)), [club], tag);
    assert.ok(market.every(p => p.name !== name), tag);
    assert.ok(pool.every(p => p.name !== name), tag);
  }
  return s;
}

let tick = Date.UTC(2010, 7, 1);
Date.now = () => tick++;
for (const club of clubs) {
  Math.random = keyedRng('Bundesliga registration ' + club);
  let s = check(turnOnNoSack(cm.startCareer(club, 'era2010', undefined, undefined, undefined, undefined, { ...latest, latestRosters: false, historicalRoster: 20100912 })), true);
  const years = ['St. Pauli', 'Nürnberg', 'Bayer Leverkusen', 'Schalke 04'].includes(club) ? 2 : 1;
  for (let year = 1; year <= years; year++) {
    let checked = false;
    for (let turn = 0; turn < 120; turn++) {
      if (s.week > 1 && !checked) {
        for (const to of clubs.filter(c => c !== club)) {
          const job = check(acceptJob(game, structuredClone(s), to), true);
          assert.equal(job.clubName, to);
          counts.jobs++;
        }
        checked = true;
      }
      const result = cm.playNextEntry(s, { skipHalftime: true });
      assert.ok(!result.blocked);
      if (result.kind === 'match') counts.matches++;
      s = check(result.state);
      if (result.kind === 'seasonOver') {
        s = check(cm.startNextSeason(s), true);
        counts.summers++;
        break;
      }
    }
    assert.ok(checked);
    assert.equal(s.season, year + 1);
  }
  console.log('Checked', club, years, 'summers');
}
assert.equal(counts.summers, 13);
assert.equal(counts.jobs, 104);
console.log('Bundesliga registrations', counts);
