// From the repository root, run TZ=UTC node scripts/qa/clubManagerTreviso2005.mjs.
// Complete the first season, switch jobs before and after the keeper exchange
// on separate branches and preserve both the shirt history and ownership.
import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { acceptJob, racingEdition05 as current, ascoliEdition05 as currentStart } from './clubManagerEraContinuity.mjs';

const priorEdition = process.argv.includes('--treviso-edition');
const kaiserslautern = process.argv.includes('--kaiserslautern-edition');
const london = process.argv.includes('--west-ham-edition');
const getafe = process.argv.includes('--getafe-edition');
const ascoli = process.argv.includes('--ascoli-edition');
const latest = getafe ? { ...current, latestRosters: false, historicalRoster: 20050910, historicalTransferCover: 1 }
  : london ? { ...current, latestRosters: false, historicalRoster: 20050909, historicalTransferCover: 1 }
  : kaiserslautern ? { ...current, latestRosters: false, historicalRoster: 20050908, historicalTransferCover: 1 }
  : priorEdition ? { ...current, latestRosters: false, historicalRoster: 20050907, historicalTransferCover: 1 } : ascoli ? currentStart : current;

const { outputFiles } = await build({
  stdin: { resolveDir: process.cwd(), contents: `
    export * as cm from './src/lib/clubManager';
    export { ensureAllEraRosters } from './src/lib/clubManagerEras';
    export { worldRosterView } from './src/lib/clubManagerWorldRoster';
    export { keyedRng } from './src/lib/keyedRng';
    export { turnOnNoSack } from './src/lib/clubManagerStart';
    export { entryDatesOf, joinClubNow } from './src/lib/clubManagerCalendar';
    export { isoDate } from './src/lib/calDate';
  ` },
  platform: 'node', format: 'esm', bundle: true, write: false, logLevel: 'error',
});
const game = await import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64'));
const { cm, keyedRng, entryDatesOf, isoDate, worldRosterView } = game;
await game.ensureAllEraRosters();
const samir = 'Samir Handanović', sereni = 'Matteo Sereni';
const loans = [[samir, 'Udinese'], ['Raffaele De Martino', 'Udinese'], ['Paolo Dellafiore', 'Inter Milan'],
  ['Gustavo Lazzaretti', 'Botafogo'], ['André Pinga', 'Torino'], ['Andrea Russotto', 'Bellinzona']];
const clubs = ['Lazio', 'Treviso', 'Udinese', 'Inter Milan'];
const log = { matches: 0, summers: 0, jobs: 0, reloads: 0, peakChars: 0 };
const resume = s => {
  const save = JSON.stringify(cm.trimCareer(s));
  const copy = cm.loadCareer(save);
  assert.ok(copy, [s.clubName, s.season, s.week, s.trevisoKeepers].join(' '));
  log.peakChars = Math.max(log.peakChars, save.length);
  log.reloads++;
  assert.equal(copy.budget, s.budget);
  assert.equal(copy.trevisoKeepers, s.trevisoKeepers);
  assert.deepEqual(copy.squad.map(p => [p.id, p.name, p.worldRosterKey]), s.squad.map(p => [p.id, p.name, p.worldRosterKey]));
  return copy;
};
function check(s) {
  if (priorEdition) assert.equal(s.historicalRoster, 20050907);
  else if (kaiserslautern) assert.equal(s.historicalRoster, 20050908);
  else if (london) assert.equal(s.historicalRoster, 20050909);
  else if (getafe) assert.equal(s.historicalRoster, 20050910);
  else if (ascoli) assert.equal(s.historicalRoster, 20050912);
  else assert.equal(s.historicalRoster, 20050911);
  const roster = worldRosterView(s);
  const switched = s.trevisoKeepers === 'completed';
  const market = cm.buildMarket(s);
  const rows = new Map([...clubs, 'Botafogo', 'Torino', 'Bellinzona'].map(club =>
    [club, club === s.clubName ? s.squad.map(p => p.name) : cm.worldRosterFor(s, club).map(p => p.n)]));
  for (const [name, owner] of [...loans, [sereni, 'Lazio']]) {
    const records = roster.records.filter(r => r.origin.name === name);
    if (name !== sereni || switched) assert.equal(records.length, 1, name);
    if (records.length) assert.equal(records[0].owner, owner, name);
    const at = s.season > 1 ? owner : name === sereni ? (switched ? 'Treviso' : owner)
      : name === samir && switched ? 'Lazio' : 'Treviso';
    const listed = [...rows].flatMap(([club, players]) => players.filter(p => p === name).map(() => club));
    assert.deepEqual(listed, [at], s.clubName + ' ' + name + ' ' + s.season);
    const away = s.loanedOut.filter(l => l.player.name === name);
    assert.deepEqual(away.map(l => l.club), at !== owner && s.clubName === owner ? [at] : [], name);
    if (at !== owner) assert.equal(market.some(p => p.name === name), false);
    if (at === s.clubName && at !== owner) assert.equal(s.squad.find(p => p.name === name).loanFrom, owner);
  }
}
function play(club, decline = false) {
  Math.random = keyedRng('Treviso winter ' + club);
  let s = game.turnOnNoSack(cm.startCareer(club, 'era2005', undefined, undefined, undefined, undefined, latest));
  const before = s.squad.find(p => p.name === (club === 'Treviso' ? samir : sereni));
  if (decline) s = cm.setKeeperExchange05(s, false);
  s = resume(s);
  check(s);
  let crossed = false;
  for (let i = 0; i < 95; i++) {
    const nextDate = entryDatesOf(s)[s.week];
    const ledger = JSON.stringify(s);
    const keeper = before && s.squad.find(p => p.id === before.id);
    if (keeper && !crossed && cm.isAvailable(keeper) && nextDate && isoDate(nextDate) < '2006-01-30') {
      const slots = cm.FORMATIONS[s.formationIndex].slots;
      const ids = cm.autoPickXI(s.squad, cm.FORMATIONS[s.formationIndex], true);
      ids[slots.findIndex(f => f.allowed.includes('GK'))] = keeper.id;
      s = { ...s, xiIds: ids };
    }
    const copy = JSON.stringify(s);
    const result = cm.playNextEntry(s, { skipHalftime: true });
    assert.equal(JSON.stringify(s) === copy, true, 'Previous slot mutated while advancing');
    assert.ok(!result.blocked);
    if (result.kind === 'match') log.matches++;
    const next = result.state;
    const due = entryDatesOf(next)[next.week];
    if (!crossed && due && isoDate(due) >= '2006-01-30') {
      crossed = true;
      assert.ok(isoDate(nextDate) <= '2006-01-29');
      assert.equal(next.trevisoKeepers, decline ? 'declined' : 'completed');
      assert.equal(cm.setKeeperExchange05(next, !decline), null);
      check(resume(next));
      if (before && !decline) {
        const past = next.departedLeagueLines?.find(p => p.id === before.id);
        assert.ok(past?.apps > 0, 'Missing league appearances for ' + before.name);
        assert.ok(!next.xiIds.includes(before.id));
        assert.ok(!next.incomingBids.some(b => b.playerId === before.id));
        console.log(club, before.name, past.apps, 'league appearances saved at departure');
      }
      if (!decline) {
        const after = resume(next);
        assert.equal(cm.loadCareer(JSON.stringify({ ...after, trevisoKeepers: 'scheduled' })), null);
        for (const source of [JSON.parse(ledger), after]) {
          const dest = clubs[(clubs.indexOf(club) + 1) % clubs.length];
          const moved = resume(acceptJob(game, structuredClone(source), dest));
          assert.equal(moved.clubName, dest);
          assert.equal(moved.trevisoKeepers, source.trevisoKeepers);
          check(moved);
          log.jobs++;
        }
      }
    }
    s = resume(next);
    if (result.kind === 'seasonOver') {
      assert.ok(crossed);
      assert.equal(s.trevisoKeepers, decline ? 'declined' : 'completed');
      for (const name of [samir, sereni]) assert.equal(s.transferLog.filter(t => t.name === name && t.loan).length, decline ? 0 : 1);
      const nextYear = resume(cm.startNextSeason(s));
      assert.equal(nextYear.trevisoKeepers, undefined);
      assert.equal(nextYear.season, 2);
      check(nextYear);
      log.summers++;
      return;
    }
  }
  assert.fail('No summer at ' + club);
}
// Selling a player before the winter agreement must win over history.
function intervene() {
  Math.random = keyedRng('Treviso alternate agreement');
  const s = cm.startCareer('Arsenal', 'era2005', undefined, undefined, undefined, undefined, {
    historicalTransferCover: 1, inSeasonRatings: true,
    ...(getafe ? { historicalRoster: 20050910 } : london ? { historicalRoster: 20050909 } : kaiserslautern ? { historicalRoster: 20050908 }
      : priorEdition ? { historicalRoster: 20050907 } : ascoli ? { historicalRoster: 20050912 } : { historicalRoster: 20050911 }),
  });
  assert.equal(s.historicalRoster, kaiserslautern ? 20050908 : priorEdition ? 20050907 : london ? 20050909 : getafe ? 20050910 : ascoli ? 20050912 : 20050911);
  const card = cm.buildMarket(s).find(p => p.name === sereni);
  assert.equal(card.club, 'Lazio');
  let current = resume(game.turnOnNoSack(cm.buyPlayer(s, card)));
  for (let i = 0; i < 90 && current.trevisoKeepers === 'scheduled'; i++) {
    const tick = cm.playNextEntry(current, { skipHalftime: true });
    assert.ok(!tick.blocked);
    if (tick.kind === 'match') log.matches++;
    current = resume(tick.state);
  }
  assert.equal(current.trevisoKeepers, 'cancelled');
  assert.equal(current.squad.filter(p => p.name === sereni && !p.onLoan).length, 1);
  for (const c of clubs) {
    const names = cm.oppRosterFor(current, c).map(p => p.n);
    assert.equal(names.includes(samir), c === 'Treviso');
    assert.ok(!names.includes(sereni));
  }
  assert.ok(!current.transferLog.some(t => t.loan && (t.name === sereni || t.name === samir)));
  console.log('Prior sale respected in January');
}
intervene();
for (const club of clubs) play(club);
play('Treviso', true);
assert.equal(log.jobs, 8);
assert.equal(log.summers, 5);
console.log('Treviso winter and summer', log);

// A midweek move can switch to a club on a different league calendar.
// Keep the registration and the clock aligned on each side of the cutoff.
function compareJobDates() {
  Math.random = keyedRng('winter switch');
  const destinations = ['Arsenal', 'Bayern Munich', 'PSG', 'Barcelona', 'AC Milan'];
  let s = game.turnOnNoSack(cm.startCareer('Treviso', 'era2005', undefined, undefined, undefined, undefined, latest));
  const when = state => isoDate(entryDatesOf(state)[state.week]);
  let switches = 0;
  for (let i = 0; i < 45; i++) {
    const tick = cm.playNextEntry(s, { skipHalftime: true });
    assert.ok(!tick.blocked);
    if (s.trevisoKeepers !== tick.state.trevisoKeepers) {
      assert.deepEqual([when(s), when(tick.state)], ['2006-01-25', '2006-02-04']);
      for (const source of [s, tick.state]) {
        const expected = when(source) < '2006-01-30' ? 'scheduled' : 'completed';
        assert.equal(source.trevisoKeepers, expected);
        for (const destination of destinations) {
          const moved = resume(acceptJob(game, structuredClone(source), destination));
          assert.equal(moved.clubName, destination);
          assert.equal(when(moved), when(source));
          assert.equal(moved.trevisoKeepers, expected);
          check(moved);
          switches++;
          console.log(destination, when(moved), expected, 'after reload');
        }
      }
      break;
    }
    s = tick.state;
  }
  assert.equal(switches, 10);
}
compareJobDates();
