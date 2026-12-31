// TZ=UTC node scripts/qa/clubManagerOpeningPurchases.mjs
import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { latest } from './clubManagerEraContinuity.mjs';

const { outputFiles } = await build({
  stdin: { resolveDir: process.cwd(), contents: `
    export * from './src/lib/clubManager';
    export { turnOnNoSack } from './src/lib/clubManagerStart';
    export { keyedRng } from './src/lib/keyedRng';
    export { isoDate } from './src/lib/calDate';
    export { entryDatesOf, joinClubNow } from './src/lib/clubManagerCalendar';
    export { worldRosterOwner, worldRosterView } from './src/lib/clubManagerWorldRoster';
    export { ensureAllEraRosters } from './src/lib/clubManagerEras';` },
  platform: 'node', format: 'esm', bundle: true, write: false, logLevel: 'error',
});
const cm = await import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64'));
await cm.ensureAllEraRosters();
const save = s => {
  assert.ok(s);
  const loaded = cm.loadCareer(JSON.stringify(cm.trimCareer(s)));
  assert.equal(loaded.budget, s.budget);
  return loaded;
};
for (const [year, buyer, name, parent, start, deadline] of [
  [2005, 'Hertha BSC', 'Marko Pantelić', 'Red Star Belgrade', '2006-04-14', '2006-06-01'],
  [2010, 'Cesena', 'Yuto Nagatomo', 'FC Tokyo', '2011-01-01', '2011-01-27'],
]) {
  Math.random = cm.keyedRng('Opening purchase ' + buyer);
  let tick = Date.UTC(year, 7, 1);
  Date.now = () => tick++;
  const opts = year === 2010 ? { ...latest, latestRosters: false, historicalRoster: 20100914, historicalTransferCover: 1 } : latest;
  let state = save(cm.turnOnNoSack(cm.startCareer(buyer, 'era' + year, undefined, undefined, undefined, undefined, opts)));
  const date = s => {
    const next = cm.entryDatesOf(s)[s.week];
    const day = next ? cm.isoDate(next) : (year + s.season) + '-06-30';
    const handover = year === 2005 ? s.loanHandover05 : s.loanHandover10;
    return handover && handover > day ? handover : day;
  };
  let games = 0;
  const advance = () => {
    const step = cm.playNextEntry(state, { skipHalftime: true });
    assert.ok(!step.blocked);
    if (step.kind === 'match') games++;
    state = step.state;
    return step.kind;
  };
  for (let i = 0; i < 120 && date(state) < start; i++) advance();
  state = save(state);
  const p = state.squad.find(m => m.name === name);
  const key = p.worldRosterKey;
  const record = s => cm.worldRosterView(s).records.find(r => r.key === key);
  const day = date(state);
  assert.ok(day >= start && day < deadline);
  assert.ok(p.onLoan && p.loanOptionFee > 0 && key);
  assert.equal(p.loanFrom, parent);
  assert.equal(cm.worldRosterOwner(state, key), parent);
  if (year === 2005) assert.equal(state.transferWindow, null);
  assert.equal(record(state).acquiredSeason, undefined);
  const original = JSON.stringify(state);
  const bought = save(cm.exerciseLoanOption(state, p.id));
  assert.equal(JSON.stringify(state), original);
  assert.equal(bought.budget, cm.afterTransferCost(state, p.loanOptionFee));
  assert.equal(cm.exerciseLoanOption(bought, p.id), null);
  const feeds = Array.from({ length: 80 }, (_, i) => ({
    name: 'Loan ' + (i + 1), from: 'Fulham', to: 'Marseille', season: 1, week: state.week, fee: 0.1, loan: true,
  }));
  let moved = save({ ...bought, transferLog: feeds });
  for (const club of ['Inter Milan', 'Manchester City', buyer]) {
    moved = save(cm.joinClubNow({ ...moved, jobHunt: { cooldowns: [], open: { club, status: 'accepted' } } }));
    assert.equal(moved.clubName, club);
    assert.equal(cm.worldRosterOwner(moved, key), buyer);
    assert.equal(record(moved).acquiredSeason, 1);
    const matches = moved.squad.filter(m => m.worldRosterKey === key);
    const offers = cm.marketForScreen(moved).filter(m => m.worldRosterKey === key);
    console.log(day, name, p.loanOptionFee, club, matches.length, offers.length, offers[0]?.joinedThisSeason);
    if (buyer === club) {
      assert.equal(matches.length, 1);
      assert.ok(!matches[0].onLoan);
      assert.equal(offers.length, 0);
    } else {
      assert.equal(matches.length, 0);
      assert.equal(offers.length, 1);
      assert.equal(offers[0].joinedThisSeason, true);
      assert.equal(cm.buyPlayer(moved, offers[0]), null);
      assert.equal(cm.startNegotiation(moved, offers[0]), null);
    }
  }
  for (let i = 0; i < 50 && date(state) < deadline; i++) advance();
  state = save(state);
  assert.ok(date(state) >= deadline);
  assert.equal(cm.exerciseLoanOption(state, p.id), null);
  assert.equal(cm.worldRosterOwner(state, key), parent);
  assert.equal(record(state).acquiredSeason, undefined);
  state = moved;
  for (let i = 0; i < 110; i++) if (advance() === 'seasonOver') break;
  const next = save(cm.startNextSeason(save(state)));
  assert.equal(next.season, 2);
  assert.equal(cm.worldRosterOwner(next, key), buyer);
  assert.equal(next.squad.filter(m => m.worldRosterKey === key).length, 1);
  assert.equal(cm.joinedThisSeasonRefusal(next, { club: buyer, worldRosterKey: key, name }), null);
  console.log('PASS opening option', year, name, games, 'matches across branches');
}
