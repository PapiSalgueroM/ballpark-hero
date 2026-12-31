// TZ=UTC node scripts/qa/clubManagerLeverkusen2005.mjs
// Follow the dated registration from the borrower and two other leagues.
// Check each job on both sides of the January return, then the summer break.
import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { acceptJob, bayerEdition05, messinaEdition05, sienaEdition05, italyEdition05 } from './clubManagerEraContinuity.mjs';

const { outputFiles } = await build({
  stdin: { resolveDir: process.cwd(), contents: `
    export * as cm from './src/lib/clubManager';
    export { ensureAllEraRosters } from './src/lib/clubManagerEras';
    export { worldRosterView } from './src/lib/clubManagerWorldRoster';
    export { keyedRng } from './src/lib/keyedRng';
    export { turnOnNoSack } from './src/lib/clubManagerStart';
    export { isoDate } from './src/lib/calDate';
    export { entryDatesOf, joinClubNow } from './src/lib/clubManagerCalendar';`
  },
  platform: 'node', format: 'esm', bundle: true, write: false, logLevel: 'error',
});
const game = await import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64'));
await game.ensureAllEraRosters();
const { cm, isoDate, entryDatesOf, keyedRng, turnOnNoSack } = game;

const italy = process.argv.includes('--italy-edition');
const siena = process.argv.includes('--siena-edition');
const messina = process.argv.includes('--messina-edition');
const settings = italy ? italyEdition05 : siena ? sienaEdition05 : messina ? messinaEdition05 : bayerEdition05;
const name = 'Danko Lazović';
const clubs = ['Bayer Leverkusen', 'Ascoli', 'West Ham'];
const counts = { matches: 0, jobs: 0, reloads: 0, summers: 0, peaks: 0 };
function date(s) {
  const next = entryDatesOf(s)[s.week];
  const day = next ? isoDate(next) : '2006-06-30';
  return s.loanHandover05 && s.loanHandover05 > day ? s.loanHandover05 : day;
}
function check(state, phase) {
  const original = JSON.stringify(cm.trimCareer(state));
  const s = cm.loadCareer(original);
  const where = [state.clubName, state.season, state.week, date(state), phase].join(' ');
  assert.ok(s, 'Reload refused ' + where);
  counts.reloads++;
  counts.peaks = Math.max(counts.peaks, original.length);
  assert.equal(s.historicalRoster, italy ? 20050917 : siena ? 20050916 : messina ? 20050915 : 20050914, where);
  assert.equal(state.budget, s.budget, where);
  const snapshot = x => x.squad.map(p => [p.id, p.name, p.loanFrom, p.openingLoan, p.worldRosterKey]);
  assert.deepEqual(snapshot(s), snapshot(state), where);
  assert.equal(new Set(s.squad.map(p => p.id)).size, s.squad.length, where);
  const day = date(s);
  const dates = ['2005-10-20', '2006-01-04', '2006-01-09', '2006-01-26', '2006-01-31'];
  if (italy) dates.push('2005-12-31');
  if (siena || italy) dates.push('2006-01-30');
  assert.equal(s.westHamReturns05, s.season === 1 ? dates.filter(d => d <= day).length : undefined, where);
  const borrowed = s.season === 1 && day < '2006-01-26';
  const rows = game.worldRosterView(s).records.filter(r => r.origin.name === name);
  assert.equal(rows.length, 1, where);
  assert.equal(rows[0].owner, 'Feyenoord', where);
  const playing = clubs.flatMap(c => cm.worldRosterFor(s, c).filter(p => p.n === name).map(() => c));
  assert.deepEqual(playing, borrowed ? ['Bayer Leverkusen'] : [], where);
  assert.ok(s.loanedOut.every(l => l.player.name !== name), where);
  // Feyenoord is outside the five playable leagues. The market also
  // lists clubs with recorded ownership, including the returning lender.
  const cards = cm.buildMarket(s).filter(p => p.name === name);
  assert.deepEqual(cards.map(p => [p.club, p.worldRosterKey]),
    borrowed ? [] : [['Feyenoord', rows[0].key]], where);
  assert.ok(cm.freeAgentsAtCurrentRatings(s).every(p => p.name !== name), where);
  const own = s.squad.filter(p => p.name === name);
  assert.equal(own.length, Number(borrowed && s.clubName === 'Bayer Leverkusen'), where);
  if (own.length) {
    assert.equal(own[0].worldRosterKey, rows[0].key, where);
    assert.equal(own[0].openingLoan?.endDate, '2006-01-26', where);
    assert.equal(own[0].loanFrom, 'Feyenoord');
    assert.equal(cm.renewContract(s, own[0].id), null);
    assert.equal(cm.releasePlayer(s, own[0].id), null);
    assert.equal(cm.loanOutPlayer(s, own[0].id), null);
  }
  assert.equal(JSON.stringify(cm.trimCareer(state)), original, where);
  return s;
}

for (const club of clubs) {
  Math.random = keyedRng('Lazović return ' + club);
  let tick = Date.UTC(2005, 7, 1);
  Date.now = () => tick++;
  let s = check(turnOnNoSack(cm.startCareer(club, 'era2005', undefined, undefined, undefined, undefined, settings)), 'start');
  const visited = new Set();
  for (let turn = 0; turn < 100; turn++) {
    const day = date(s);
    const phase = day < '2006-01-01' ? 'autumn' : day < '2006-01-26' ? 'winter' : 'back';
    if (s.week > 1 && !visited.has(phase)) {
      visited.add(phase);
      if (phase === 'back') {
        const card = cm.buildMarket(s).find(p => p.name === name);
        if (s.transferWindow === null) {
          assert.equal(cm.doorRefusal(s, card, 'buy'), 'The transfer window is shut.');
          assert.equal(cm.buyPlayer(s, card), null);
        }
      }
      for (const to of clubs.filter(c => c !== club)) {
        const switched = check(acceptJob(game, structuredClone(s), to), 'from ' + club + ' ' + phase);
        assert.equal(switched.clubName, to);
        counts.jobs++;
      }
    }
    const before = JSON.stringify(s);
    const result = cm.playNextEntry(s, { skipHalftime: true });
    assert.ok(!result.blocked);
    assert.ok(before === JSON.stringify(s));
    if (result.kind === 'match') counts.matches++;
    s = check(result.state, result.kind);
    if (result.kind === 'seasonOver') {
      const next = check(cm.startNextSeason(s), 'summer');
      assert.equal(next.season, 2);
      if (club === 'Bayer Leverkusen') {
        const card = cm.buildMarket(next).find(p => p.name === name);
        assert.equal(card.club, 'Feyenoord');
        const funded = { ...next, budget: 100 };
        assert.equal(cm.doorRefusal(funded, card, 'buy'), null);
        assert.ok(cm.buyPlayer(funded, { ...card, price: 0 }) === null, 'Ignore an obsolete price');
        assert.equal(cm.buyPlayer(funded, { ...card, club: 'Ascoli' }), null);
        const signing = cm.buyPlayer(funded, card);
        assert.ok(signing);
        const resumed = cm.loadCareer(JSON.stringify(cm.trimCareer(signing)));
        assert.ok(resumed);
        const bought = resumed.squad.filter(p => p.worldRosterKey === card.worldRosterKey);
        assert.equal(bought.length, 1);
        assert.ok(!bought[0].onLoan && !bought[0].openingLoan);
        const stale = { ...resumed, squad: resumed.squad.map(p => p !== bought[0] ? p : {
          ...p, onLoan: true, loanFrom: 'Feyenoord', openingLoan: { endDate: '2006-01-26' },
        }) };
        assert.ok(cm.loadCareer(JSON.stringify(cm.trimCareer(stale))) === null, 'Reject a stale loan after a purchase');
        assert.equal(cm.buyPlayer(resumed, card), null);
        assert.ok(cm.buildMarket(resumed).every(p => p.name !== name));
      }
      counts.summers++;
      break;
    }
  }
  assert.deepEqual([...visited], ['autumn', 'winter', 'back']);
  console.log(club, 'checked through June');
}
assert.equal(counts.jobs, 18);
assert.equal(counts.summers, 3);
console.log('Leverkusen registration', counts);
