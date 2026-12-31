// TZ=UTC node scripts/qa/clubManagerBundesliga2005.mjs
// Play both possible outcomes and cross the registration dates in other jobs.
import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { acceptJob, bundesligaEdition05, latest } from './clubManagerEraContinuity.mjs';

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


const france = process.argv.includes('--france-edition');
const clubs = ['Wolfsburg', 'Hertha BSC', 'Siena'];
const marko = 'Marko Pantelić';
const chris = 'Christopher Lamprecht';
const events = ['2005-10-20', '2005-12-31', '2006-01-04', '2006-01-09', '2006-01-26', '2006-01-30', '2006-01-31'];
const contracts = [
  [marko, 'Hertha BSC', 'Red Star Belgrade', '2006-06-01'],
  ['Bojan Neziri', 'Wolfsburg', 'Metalurh Donetsk', '2006-06-30'],
];
const counts = { matches: 0, jobs: 0, reloads: 0, summers: 0, peaks: 0 };
function date(s) {
  const next = entryDatesOf(s)[s.week];
  const day = next ? isoDate(next) : (2005 + s.season) + '-06-30';
  return s.loanHandover05 && s.loanHandover05 > day ? s.loanHandover05 : day;
}
function resume(state, full = false) {
  const day = date(state);
  const where = [state.clubName, state.season, state.week, day].join(' ');
  const saved = JSON.stringify(cm.trimCareer(state));
  const s = cm.loadCareer(saved);
  assert.ok(s, 'Reload refused ' + where);
  counts.reloads++;
  counts.peaks = Math.max(counts.peaks, saved.length);
  assert.equal(s.historicalRoster, france ? 20050919 : 20050918);
  assert.equal(s.pantelicBought05, state.pantelicBought05);
  const bought = s.pantelicBought05 === true;
  const returns = bought ? events : [...events, '2006-06-01'];
  assert.equal(s.budget, state.budget);
  const identity = x => x.squad.map(p => [p.id, p.name, p.worldRosterKey, p.loanFrom, p.openingLoan]);
  assert.deepEqual(identity(s), identity(state), where);
  assert.equal(new Set(s.squad.map(p => p.id)).size, s.squad.length, where);
  assert.equal(s.westHamReturns05, s.season === 1 ? returns.filter(d => d <= day).length : undefined, where);
  const market = full ? cm.buildMarket(s) : null;
  if (s.season === 1) {
    const cleared = day >= '2005-10-01';
    const wolf = s.clubName === 'Wolfsburg';
    assert.equal(s.squad.filter(p => p.name === chris).length, Number(cleared && wolf), where);
    if (full) {
      assert.deepEqual(market.filter(p => p.name === chris).map(p => p.club), cleared && !wolf ? ['Wolfsburg'] : [], where);
      assert.equal(cm.worldRosterFor(s, 'Wolfsburg').filter(p => p.n === chris).length, Number(cleared), where);
    }
  }
  const records = game.worldRosterView(s).records;
  for (const [name, club, owner, endDate] of contracts) {
    const tag = where + ' ' + name;
    const record = records.filter(r => r.origin.name === name);
    assert.equal(record.length, 1, tag);
    const signed = name === marko && (bought || (s.season > 1 && record[0].owner === club));
    const borrowed = !signed && s.season === 1 && (name !== marko || day < endDate);
    if (s.season <= 2) assert.equal(record[0].owner, signed ? club : owner, tag);
    const held = s.squad.filter(p => p.name === name && p.openingLoan);
    const out = s.loanedOut.filter(l => l.player.name === name && l.player.openingLoan);
    assert.equal(held.length, Number(borrowed && s.clubName === club), tag);
    assert.equal(out.length, Number(borrowed && s.clubName === owner), tag);
    if (held.length) {
      const p = held[0];
      assert.equal(cm.hasHerthaOption(s, p), name === marko, tag);
      assert.equal(p.loanFrom, owner, tag);
      assert.equal(p.openingLoan.endDate, endDate, tag);
      assert.equal(p.worldRosterKey, record[0].key, tag);
      assert.equal(cm.releasePlayer(s, p.id), null, tag);
      assert.equal(cm.renewContract(s, p.id), null, tag);
      assert.equal(cm.loanOutPlayer(s, p.id), null, tag);
    }
    if (!full || s.season > 2) continue;
    const expected = borrowed || signed ? club : owner;
    const playing = [club, owner].flatMap(c => cm.worldRosterFor(s, c).filter(p => p.n === name).map(() => c));
    assert.deepEqual(playing, [expected], tag);
    assert.deepEqual(market.filter(p => p.name === name).map(p => [p.club, p.worldRosterKey]),
      borrowed || expected === s.clubName ? [] : [[expected, record[0].key]], tag);
    assert.ok(cm.freeAgentsAtCurrentRatings(s).every(p => p.name !== name), tag);
  }
  return s;
}

for (const [club, buy] of [['Wolfsburg', false], ['Hertha BSC', false], ['Hertha BSC', true], ['Siena', false]]) {
  Math.random = keyedRng('Bundesliga registration ' + club);
  let tick = Date.UTC(2005, 7, 1);
  Date.now = () => tick++;
  let s = resume(turnOnNoSack(cm.startCareer(club, 'era2005', undefined, undefined, undefined, undefined, france ? latest : bundesligaEdition05)), true);
  if (club === 'Wolfsburg') {
    for (let i = 0; i < 4; i++) {
      const agent = cm.freeAgentsAtCurrentRatings(s).find(p => !cm.freeAgentBlock(s, p));
      assert.ok(agent);
      s = resume(cm.signFreeAgent(s, agent.name));
    }
    assert.equal(s.squad.length, 29);
    assert.equal(cm.squadPlacesUsed(s), 30);
  }
  const visited = new Set();
  for (let turn = 0; turn < 200; turn++) {
    const day = date(s);
    const phase = s.season === 2 ? 'second' : day < '2005-10-01' ? 'early' : day < '2006-01-01' ? 'autumn'
      : day < '2006-04-14' ? 'winter' : day < '2006-06-01' ? 'spring' : 'summer';
    if (s.week > 1 && !visited.has(phase)) {
      visited.add(phase);
      resume(s, true);
      if (club === 'Wolfsburg' && phase === 'autumn') {
        assert.equal(s.squad.length, 30);
        assert.equal(s.squad.filter(p => p.name === chris).length, 1);
      }
      if (buy && phase === 'spring') {
        const p = s.squad.find(p => p.name === marko);
        const budget = s.budget;
        assert.equal(s.transferWindow, null);
        s = resume(cm.exerciseLoanOption(s, p.id), true);
        assert.equal(s.budget, Math.round((budget - 2.1) * 100) / 100);
        assert.equal(cm.exerciseLoanOption(s, p.id), null);
      }
      for (const to of clubs.filter(c => c !== club)) {
        const switched = resume(acceptJob(game, structuredClone(s), to), true);
        assert.equal(switched.clubName, to);
        counts.jobs++;
      }
    }
    const before = JSON.stringify(s);
    const result = cm.playNextEntry(s, { skipHalftime: true });
    assert.ok(!result.blocked);
    assert.equal(before, JSON.stringify(s));
    if (result.kind === 'match') counts.matches++;
    s = resume(result.state);
    if (result.kind === 'seasonOver') {
      s = resume(cm.startNextSeason(s), true);
      if (club === 'Hertha BSC' && s.season === 2) {
        const retained = s.squad.filter(p => p.name === marko);
        assert.equal(retained.length, Number(buy));
        if (buy) assert.equal(retained[0].contractYears, 3);
        assert.equal(s.pantelicBought05, undefined);
      }
      counts.summers++;
      if (s.season === 3) break;
    }
  }
  for (const phase of ['early', 'autumn', 'winter', 'spring', 'second']) assert.ok(visited.has(phase), phase);
  assert.equal(s.season, 3);
  console.log('Complete', club, buy ? 'with option' : 'without option');
}
assert.ok(counts.jobs >= 40);
assert.equal(counts.summers, 8);
console.log('Bundesliga registrations', counts);
