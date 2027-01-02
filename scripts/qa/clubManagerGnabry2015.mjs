import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { acceptJob, latest } from './clubManagerEraContinuity.mjs';
const { outputFiles } = await build({
  stdin: { resolveDir: process.cwd(), contents: `
    export * from './src/lib/clubManager';
    export { entryDatesOf, joinClubNow } from './src/lib/clubManagerCalendar';
    export { worldRosterView, worldRosterOwner } from './src/lib/clubManagerWorldRoster';
    export { isoDate } from './src/lib/calDate';
    export { keyedRng } from './src/lib/keyedRng';
    export { turnOnNoSack } from './src/lib/clubManagerStart';` },
  platform: 'node', format: 'esm', bundle: true, write: false, logLevel: 'error',
});
const cm = await import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64'));
await cm.ensureAllEraRosters();

// Play real schedules through Gnabry's February return. Also join from a
// third club just before and just after the registration changes.
const clubs = ['Arsenal', 'West Brom', 'Villarreal', 'Manchester United', 'Liverpool', 'Norwich City', 'Aston Villa'];
const previous = process.argv.includes('--england-2015');
const edition = previous ? 20150904 : process.argv.includes('--darmstadt-2015') ? 20150905 : 20150906;
const name = 'Serge Gnabry';
const due = '2016-02-01';
let now = Date.UTC(2015, 7, 1);
Date.now = () => now++;
function open(club) {
  Math.random = cm.keyedRng('September 2015 registration: ' + club);
  return cm.beginLeagueCoachSeason(cm.turnOnNoSack(cm.startCareer(club, 'era2015',
    undefined, undefined, undefined, undefined, edition !== 20150906
      ? { ...latest, latestRosters: false, historicalRoster: edition, historicalTransferCover: 1 } : latest)));
}
function day(s) {
  const next = cm.entryDatesOf(s)[s.week];
  return next ? cm.isoDate(next) : '2016-06-30';
}
let reloads = 0;
function inspect(s) {
  // In 20150904 the only handover was Gnabry's return. The next
  // edition can also carry a September registration across a job change.
  const returned = previous ? !!s.loanHandover15 : s.loanHandover15 === due;
  const active = s.season === 1 && day(s) < due && !returned;
  const label = [s.clubName, s.season, s.week, day(s)].join(' ');
  const [r, ...extra] = cm.worldRosterView(s).records.filter(r => r.origin.name === name);
  assert.ok(r && !extra.length, label);
  assert.equal(r.origin.club, 'West Brom');
  assert.equal(cm.worldRosterOwner(s, r.key), 'Arsenal', label);
  const playing = s.squad.filter(p => p.name === name || p.worldRosterKey === r.key);
  const away = (s.loanedOut ?? []).filter(l => l.player.name === name || l.player.worldRosterKey === r.key);
  assert.equal(playing.length, Number(s.clubName === (active ? 'West Brom' : 'Arsenal')), label);
  assert.equal(away.length, Number(active && s.clubName === 'Arsenal'), label);
  assert.equal(s.februaryReturns15, s.season === 1 ? Number(!active) : undefined, label);
  if (playing.length) {
    const p = playing[0];
    assert.equal(p.worldRosterKey, r.key);
    assert.equal(!!p.onLoan, active);
    assert.equal(p.openingLoan?.endDate, active ? due : undefined);
    if (active) assert.equal(cm.releasePlayer(s, p.id), null);
  }
  if (away.length) {
    assert.equal(away[0].club, 'West Brom');
    assert.equal(away[0].player.openingLoan.endDate, due);
  }
  return s;
}
function resume(s) {
  inspect(s);
  const held = cm.loadCareer(JSON.stringify(cm.trimCareer(s)));
  assert.ok(held, [s.clubName, s.week, day(s), s.februaryReturns15].join(' '));
  assert.equal(held.historicalRoster, edition);
  assert.equal(held.budget, s.budget);
  assert.deepEqual(held.xiIds, s.xiIds);
  reloads++;
  return inspect(held);
}
for (const club of clubs) {
  let state = resume(open(club));
  let matches = 0;
  const before = reloads;
  let returned = false;
  for (let i = 0; i < 110; i++) {
    const active = !state.februaryReturns15;
    const step = cm.playNextEntry(state, { skipHalftime: true });
    assert.ok(!step.blocked);
    if (step.kind === 'match') matches++;
    state = resume(step.state);
    if (active && state.februaryReturns15) {
      assert.ok(!returned);
      returned = true;
      assert.ok(day(state) >= due);
      if (club === 'West Brom') {
        assert.ok(state.xiIds.every(id => !id || state.squad.some(p => p.id === id)));
      }
    }
    if (step.kind === 'seasonOver') break;
  }
  assert.ok(returned && matches >= 38);
  const next = resume(cm.startNextSeason(state));
  assert.equal(next.season, 2);
  const step = cm.playNextEntry(next, { skipHalftime: true });
  assert.ok(!step.blocked);
  resume(step.state);
  console.log(club, matches, 'games,', reloads - before + 1, 'reloads through next kickoff');
}
let host = open('Everton');
for (const date of ['2016-01-15', '2016-02-01']) {
  while (day(host) < date) host = resume(cm.playNextEntry(host, { skipHalftime: true }).state);
  for (const club of ['West Brom', 'Arsenal']) {
    const s = resume(acceptJob({ cm, joinClubNow: cm.joinClubNow }, structuredClone(host), club));
    assert.equal(s.clubName, club);
    if (!previous) assert.equal(s.loanHandover15, date === due ? due : '2015-09-29');
    assert.equal(s.februaryReturns15, Number(date === due));
    console.log('Joined', club, 'from', day(host), 'to', day(s), s.februaryReturns15);
    let state = s;
    do {
      const step = cm.playNextEntry(state, { skipHalftime: true });
      assert.ok(!step.blocked);
      state = resume(step.state);
    } while (day(state) < '2016-02-12');
  }
}
console.log('Reloads including job changes', reloads);
