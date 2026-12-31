// TZ=UTC node scripts/qa/clubManagerSiena2005.mjs
// Check each registered player before and after the two summer returns,
// including a January recall on the same day as the Treviso exchange.
import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { italyClubs, italyContracts } from './clubManagerItaly2005.mjs';
import { acceptJob, italyEdition05, sienaEdition05 } from './clubManagerEraContinuity.mjs';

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
const settings = italy ? italyEdition05 : sienaEdition05;
const clubs = italy ? italyClubs : ['Siena', 'Juventus', 'Reggina', 'Treviso', 'Bayer Leverkusen'];
const bachini = 'Jonathan Bachini';
const contracts = [
  ...(italy ? italyContracts : []),
  ...['Rey Volpato', 'Antonio Mirante', 'Matteo Paro', 'Igor Tudor', 'Nicola Legrottaglie']
    .map(name => [name, 'Siena', 'Juventus', '2006-06-30']),
  ['Douglas Packer', 'Siena', 'Juventus', '2007-06-30'],
  ['Francesco Cozza', 'Reggina', 'Siena', '2006-06-30'],
  ['Roberto Nanni', 'Siena', 'Dynamo Kyiv', '2006-01-30'],
];
const returns = ['2005-10-20', '2006-01-04', '2006-01-09', '2006-01-26', '2006-01-30', '2006-01-31'];
if (italy) returns.splice(1, 0, '2005-12-31');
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
  assert.equal(s.historicalRoster, italy ? 20050917 : 20050916);
  assert.equal(s.budget, state.budget);
  const identity = x => x.squad.map(p => [p.id, p.name, p.worldRosterKey, p.loanFrom, p.openingLoan]);
  assert.deepEqual(identity(s), identity(state), where);
  assert.equal(new Set(s.squad.map(p => p.id)).size, s.squad.length, where);
  assert.equal(s.westHamReturns05, s.season === 1 ? returns.filter(d => d <= day).length : undefined, where);
  const market = full ? cm.buildMarket(s) : null;
  if (s.season === 1) {
    const cleared = day >= '2005-10-15';
    const atSiena = s.clubName === 'Siena';
    assert.equal(s.squad.filter(p => p.name === bachini).length, Number(cleared && atSiena), where);
    if (full) {
      assert.deepEqual(market.filter(p => p.name === bachini).map(p => p.club), cleared && !atSiena ? ['Siena'] : [], where);
      assert.equal(cm.worldRosterFor(s, 'Siena').filter(p => p.n === bachini).length, Number(cleared), where);
    }
  }
  const records = game.worldRosterView(s).records;
  for (const [name, club, owner, endDate] of contracts) {
    const tag = where + ' ' + name;
    const record = records.filter(r => r.origin.name === name);
    assert.equal(record.length, 1, tag);
    const borrowed = name === 'Roberto Nanni' || name === 'Zé Rodolpho' ? s.season === 1 && day < endDate
      : 2005 + s.season <= Number(endDate.slice(0, 4));
    if (borrowed || s.season <= 2) assert.equal(record[0].owner, owner, tag);
    const held = s.squad.filter(p => p.name === name && p.openingLoan);
    const out = s.loanedOut.filter(l => l.player.name === name && l.player.openingLoan);
    assert.equal(held.length, Number(borrowed && s.clubName === club), tag);
    assert.equal(out.length, Number(borrowed && s.clubName === owner), tag);
    if (held.length) {
      const p = held[0];
      assert.equal(p.loanFrom, owner, tag);
      assert.equal(p.openingLoan.endDate, endDate, tag);
      assert.equal(p.worldRosterKey, record[0].key, tag);
      assert.equal(cm.releasePlayer(s, p.id), null, tag);
      assert.equal(cm.renewContract(s, p.id), null, tag);
      assert.equal(cm.loanOutPlayer(s, p.id), null, tag);
    }
    if (out.length) {
      assert.equal(out[0].club, club, tag);
      assert.equal(out[0].player.openingLoan.endDate, endDate, tag);
      assert.equal(out[0].player.worldRosterKey, record[0].key, tag);
    }
    if (!full || (s.season > 2 && name !== 'Douglas Packer')) continue;
    const expected = borrowed ? club : owner;
    const playing = [club, owner].flatMap(c => cm.worldRosterFor(s, c).filter(p => p.n === name).map(() => c));
    assert.deepEqual(playing, [expected], tag);
    assert.deepEqual(market.filter(p => p.name === name).map(p => [p.club, p.worldRosterKey]),
      borrowed || owner === s.clubName ? [] : [[owner, record[0].key]], tag);
    assert.ok(cm.freeAgentsAtCurrentRatings(s).every(p => p.name !== name), tag);
  }
  assert.equal(JSON.stringify(cm.trimCareer(state)), saved, where);
  return s;
}

// The delayed registration can happen only once. A later release must
// stay on the market and must not be a route around the re-signing rule.
function releaseAfterClearance() {
  Math.random = keyedRng('Siena release after clearance');
  let tick = Date.UTC(2005, 7, 1);
  Date.now = () => tick++;
  let s = turnOnNoSack(cm.startCareer('Siena', 'era2005', undefined, undefined, undefined, undefined, settings));
  const step = () => {
    const result = cm.playNextEntry(s, { skipHalftime: true });
    assert.ok(!result.blocked && result.kind !== 'seasonOver');
    const copy = cm.loadCareer(JSON.stringify(cm.trimCareer(result.state)));
    assert.ok(copy);
    s = copy;
  };
  for (let i = 0; i < 24 && date(s) < '2005-10-15'; i++) step();
  const left = s.squad.find(p => p.name === bachini);
  assert.ok(left);
  const released = cm.releasePlayer(s, left.id);
  assert.ok(released);
  s = released;
  for (let i = 0; i < 4; i++) {
    step();
    assert.equal(s.squad.some(p => p.name === bachini), false);
    assert.equal(cm.worldRosterFor(s, 'Siena').some(p => p.n === bachini), false);
    const pool = cm.freeAgentsAtCurrentRatings(s).filter(p => p.name === bachini);
    assert.equal(pool.length, 1);
    assert.equal(cm.freeAgentBlock(s, pool[0]), 'releasedByYou');
    assert.equal(cm.signFreeAgent(s, bachini), null);
  }
  console.log('Bachini stayed released through four advances and reloads.');
}

if (process.argv.includes('--release')) {
  releaseAfterClearance();
  process.exit(0);
}
for (const club of clubs) {
  Math.random = keyedRng('Siena registration ' + club);
  let tick = Date.UTC(2005, 7, 1);
  Date.now = () => tick++;
  let s = resume(turnOnNoSack(cm.startCareer(club, 'era2005', undefined, undefined, undefined, undefined, settings)), true);
  if (club === 'Siena') {
    for (let i = 0; i < 3; i++) {
      const player = cm.freeAgentsAtCurrentRatings(s).find(p => !cm.freeAgentBlock(s, p));
      assert.ok(player);
      s = resume(cm.signFreeAgent(s, player.name), true);
    }
    assert.equal(s.squad.length, 29);
    assert.equal(cm.squadPlacesUsed(s), 30);
  }
  const visited = new Set();
  for (let turn = 0; turn < 200; turn++) {
    const day = date(s);
    const phase = s.season === 2 ? 'second' : day < '2005-10-15' ? 'early' : day < (italy ? '2005-12-31' : '2006-01-01') ? 'autumn'
      : day < '2006-01-30' ? 'winter' : 'back';
    if (s.week > 1 && !visited.has(phase)) {
      visited.add(phase);
      resume(s, true);
      if (club === 'Siena' && phase === 'autumn') {
        assert.equal(s.squad.length, 30);
        assert.equal(s.squad.filter(p => p.name === bachini).length, 1);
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
      counts.summers++;
      if (s.season === 3) break;
    }
  }
  assert.deepEqual([...visited], ['early', 'autumn', 'winter', 'back', 'second']);
  console.log(club, 'checked through two summers');
}
assert.equal(counts.jobs, italy ? 150 : 100);
assert.equal(counts.summers, italy ? 12 : 10);
console.log(italy ? 'Italian registrations' : 'Siena registrations', counts);
