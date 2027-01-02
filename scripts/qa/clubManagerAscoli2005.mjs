// TZ=UTC node scripts/qa/clubManagerAscoli2005.mjs
// Follow the dated registration from the borrower, the parent and a third club.
// Check each job on both sides of clearance, January and the summer break.
import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { acceptJob, empoliEdition05, ascoliEdition05, racingEdition05 } from './clubManagerEraContinuity.mjs';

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

const empoli = process.argv.includes('--empoli-edition');
const settings = empoli ? empoliEdition05 : ascoliEdition05;
const name = 'Abel Aguilar';
const clubs = ['Ascoli', 'Udinese', 'West Ham'];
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
  assert.equal(s.historicalRoster, empoli ? 20050913 : 20050912, where);
  assert.equal(state.budget, s.budget, where);
  const snapshot = x => x.squad.map(p => [p.id, p.name, p.loanFrom, p.openingLoan, p.worldRosterKey]);
  assert.deepEqual(snapshot(s), snapshot(state), where);
  assert.equal(new Set(s.squad.map(p => p.id)).size, s.squad.length, where);
  const day = date(s);
  const dates = ['2005-10-20', '2006-01-04', '2006-01-09', '2006-01-31'];
  assert.equal(s.westHamReturns05, s.season === 1 ? dates.filter(d => d <= day).length : undefined, where);
  const borrowed = s.season === 1 && day < '2006-01-04';
  const available = !borrowed || day >= '2005-10-15';
  const team = borrowed ? 'Ascoli' : 'Udinese';
  const rows = game.worldRosterView(s).records.filter(r => r.origin.name === name);
  assert.equal(rows.length, 1, where);
  assert.equal(rows[0].owner, 'Udinese', where);
  const playing = clubs.flatMap(c => cm.worldRosterFor(s, c).filter(p => p.n === name).map(() => c));
  assert.deepEqual(playing, available ? [team] : [], where);
  const own = s.squad.filter(p => p.name === name);
  const away = s.loanedOut.filter(l => l.player.name === name);
  assert.equal(own.length, Number(s.clubName === team && available), where);
  assert.deepEqual(away.map(l => l.club), borrowed && s.clubName === 'Udinese' ? ['Ascoli'] : [], where);
  for (const p of [...own, ...away.map(l => l.player)]) {
    assert.equal(p.worldRosterKey, rows[0].key, where);
    assert.equal(p.openingLoan?.endDate, borrowed ? '2006-01-04' : undefined, where);
  }
  const seller = cm.buildMarket(s).filter(p => p.name === name);
  assert.deepEqual(seller.map(p => p.club), !borrowed && s.clubName !== 'Udinese' ? ['Udinese'] : [], where);
  if (s.clubName === 'Ascoli' && borrowed && available) {
    assert.equal(own[0].loanFrom, 'Udinese');
    assert.equal(cm.renewContract(s, own[0].id), null);
    assert.equal(cm.releasePlayer(s, own[0].id), null);
    assert.equal(cm.loanOutPlayer(s, own[0].id), null);
  }
  assert.equal(JSON.stringify(cm.trimCareer(state)), original, where);
  return s;
}

for (const club of clubs) {
  Math.random = keyedRng('Ascoli and Udinese ' + club);
  let tick = Date.UTC(2005, 7, 1);
  Date.now = () => tick++;
  let s = check(turnOnNoSack(cm.startCareer(club, 'era2005', undefined, undefined, undefined, undefined, settings)), 'start');
  const visited = new Set();
  for (let turn = 0; turn < 100; turn++) {
    const day = date(s);
    const phase = day < '2005-10-15' ? 'waiting' : day < '2006-01-04' ? 'cleared' : 'back';
    if (s.week > 1 && !visited.has(phase)) {
      visited.add(phase);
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
      counts.summers++;
      break;
    }
  }
  assert.deepEqual([...visited], ['waiting', 'cleared', 'back']);
  console.log(club, 'checked through June');
}
assert.equal(counts.jobs, 18);
assert.equal(counts.summers, 3);
console.log('Ascoli registration', JSON.stringify(counts));

function marketAtOpening() {
  Math.random = keyedRng('Ascoli opening market');
  const open = settings => cm.startCareer('Liverpool', 'era2005', undefined, undefined, undefined, undefined, settings);
  const old = open(racingEdition05);
  const fresh = open(settings);
  const snapshot = JSON.stringify([old, fresh]);
  const before = cm.buildMarket(old).filter(p => p.club === 'Ascoli');
  const after = cm.buildMarket(fresh).filter(p => p.club === 'Ascoli');
  const beforeCard = who => before.find(p => p.name === who);
  const afterCard = who => after.find(p => p.name === who);
  // One departure and four registrations now attached to other lenders.
  for (const who of ['Marco Capparella', 'Fabio Quagliarella', 'Gianluca Comotto', 'Nicolás Córdova', 'Pasquale Foggia']) {
    assert.ok(beforeCard(who), who);
    assert.ok(!afterCard(who), who);
    assert.equal(cm.buyPlayer(fresh, beforeCard(who)), null, who);
  }
  const previous = beforeCard('Roberto Guana');
  const replacement = afterCard('Roberto Guana');
  assert.notEqual(previous.value, replacement.value);
  assert.equal(cm.buyPlayer(old, replacement), null);
  assert.equal(cm.buyPlayer(fresh, previous), null);
  assert.equal(cm.buyPlayer(old, afterCard('Mattia Biso')), null);
  for (const [state, cards] of [[old, before], [fresh, after]]) {
    for (const card of cards) {
      const bought = cm.buyPlayer(state, card);
      assert.ok(bought, card.name);
      const loaded = cm.loadCareer(JSON.stringify(cm.trimCareer(bought)));
      assert.ok(loaded, card.name);
      assert.equal(loaded.squad.filter(p => p.name === card.name).length, 1);
      assert.ok(!cm.worldRosterFor(loaded, 'Ascoli').some(p => p.n === card.name));
      assert.equal(cm.buyPlayer(loaded, card), null);
    }
  }
  assert.ok(snapshot === JSON.stringify([old, fresh]));
  console.log('Ascoli market checks', before.length, 'previous and', after.length, 'current purchases');
}
marketAtOpening();
