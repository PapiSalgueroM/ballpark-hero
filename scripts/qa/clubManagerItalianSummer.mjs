// Run separately from timing-sensitive component tests. All saves stay
// in a private map. Test both the ordinary career and an isolated proposal.
import assert from 'node:assert/strict';
import { build } from 'esbuild';

const storage = new Map();
globalThis.localStorage = {
  get length() { return storage.size; },
  key(i) { return [...storage.keys()][i] ?? null; },
  getItem(k) { return storage.get(k) ?? null; },
  setItem(k, v) { storage.set(k, String(v)); },
  removeItem(k) { storage.delete(k); },
  clear() { storage.clear(); },
};
const { outputFiles } = await build({
  stdin: { resolveDir: process.cwd(), contents: `
    export { turnOnNoSack } from './src/lib/clubManagerStart';
    export * from './src/lib/clubManagerItalianIntake';
    export * from './src/lib/clubManagerItalianDivision';
    export * from './src/lib/clubManagerItalianSummer';
    export * as cm from './src/lib/clubManager';
    export { CAREER_RULES } from './src/hooks/useClubManager';
    export { ensureAllEraRosters } from './src/lib/clubManagerEras';
    export { keyedRng } from './src/lib/keyedRng';
    export { saveFence } from './src/lib/saveFence';
    export { readWorldRoster } from './src/lib/clubManagerWorldRoster';
    export { ITALIAN_OPENING_2010 } from './src/data/clubManagerItalianOpening';
    export * from './src/lib/clubManagerItalianRoster';
    export * from './src/lib/clubManagerItalianLoans';
  ` }, platform: 'node', format: 'esm', bundle: true, write: false, logLevel: 'error',
});
const game = await import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64'));
const { cm } = game;
await game.ensureAllEraRosters();
const league = cm.ERA_LEAGUES.era2010.find(l => l.id === 'seriea2010');
let saves = 0, peak = 0, checked = 0;
function reload(state) {
  game.saveFence.release(cm.SAVE_KEY);
  storage.clear();
  assert.equal(cm.saveCareer(state), true);
  peak = Math.max(peak, storage.get(cm.SAVE_KEY).length);
  const loaded = cm.loadCareer();
  assert.ok(loaded);
  assert.deepEqual(game.readWorldRoster(loaded), JSON.parse(JSON.stringify(game.readWorldRoster(state))));
  for (const k of ['budget', 'clubName', 'startYear', 'season', 'week', 'worldSeed', 'table']) assert.deepEqual(loaded[k], state[k]);
  saves++;
  return loaded;
}

// Never add a parent contract before the last match. Keep the eight
// original finishes as controls and run the remaining twelve teams too.
const controls = new Map(Object.entries({
  Brescia: 12, 'AC Milan': 1, Cesena: 19, Lecce: 20, Bari: 19, Bologna: 20, Napoli: 12, Sampdoria: 19,
}));
const order = ['Udinese', 'Genoa', ...league.clubs.filter(c => !['Udinese', 'Genoa'].includes(c))];
assert.equal(new Set(order).size, 20);
const ended = [], oversize = [];
let managed = 0, playerDays = 0, leagues = 0;
const copy = value => JSON.parse(JSON.stringify(value));

function checkPlayingDay(state, plan, date, count) {
  const day = game.italianPlayingDay2010(state, plan, date);
  assert.ok(day);
  const sheet = game.italianLoanReturns2010(plan.seed).filter(l => !l.shared);
  const last = new Map();
  for (const spell of sheet) {
    if (date < spell.date && !last.has(spell.key)) last.set(spell.key, spell);
  }
  assert.equal(last.size, count);
  const seen = new Set();
  const clubs = new Set(sheet.flatMap(l => [l.to, l.from]));
  const keys = new Set(sheet.map(l => l.key));
  assert.equal(keys.size, 78);
  for (const club of clubs) {
    const base = (game.italianSquad2010(club, plan.seed, 1) ?? []).map(cm.bakedToCMPlayer);
    for (const p of day.club(club, base)) {
      if (!keys.has(p.worldRosterKey)) continue;
      const key = p.worldRosterKey;
      assert.ok(!seen.has(key), p.name);
      seen.add(key);
      const loan = last.get(key);
      if (loan) {
        assert.equal(club, loan.from);
        assert.equal(p.loanFrom, loan.to);
        assert.equal(p.openingLoan.endDate, loan.date);
        assert.equal(day.transferHold(club, p), 'loan');
      } else {
        assert.equal(club, sheet.find(l => l.key === key).to);
        assert.ok(!p.onLoan);
      }
    }
  }
  assert.deepEqual(seen, keys);
  playerDays += seen.size;
}

// --second follows those same contracts through 2011-12. Change only
// Udinese's summer decisions. Keep every first-year check above intact.
const follow = process.argv.includes('--second');
let nextChecks = 0, nextMatches = 0, currentOwners = 0, retired = 0, absent = 0, released = 0;

function udineseWindow(start, keys) {
  let s = start;
  const outgoing = [];
  const back = start.squad.filter(p => keys.has(p.worldRosterKey));
  assert.equal(back.length, 7);
  assert.equal(back[0].name, 'Kelvin Matute');
  s = reload(cm.releasePlayer(s, back[0].id));
  assert.equal(s.freeAgents.filter(f => f.worldRosterKey === back[0].worldRosterKey).length, 1);
  assert.equal(cm.signFreeAgent(s, back[0].name), null);
  for (const p of [...back.slice(1), ...start.squad.filter(p => !keys.has(p.worldRosterKey))]) {
    if (s.squad.length === 29) break;
    if (cm.loanOutRefusal(s, p.id)) continue;
    if (s.squad.length === 30) {
      assert.ok(s.freeAgents.some(f => cm.freeAgentBlock(s, f) === 'squadFull'));
      for (const f of s.freeAgents) assert.equal(cm.signFreeAgent(s, f.name), null);
    }
    const sent = cm.loanOutPlayer(s, p.id, undefined, undefined, 'straight');
    assert.ok(sent);
    s = reload(sent);
    const loan = s.loanedOut.find(l => l.player.id === p.id);
    assert.equal(loan.optionFee, undefined);
    outgoing.push(loan);
  }
  assert.equal(s.squad.length, 29);
  assert.equal(outgoing.length, 8);
  const available = s.freeAgents.filter(p => !cm.freeAgentBlock(s, p));
  assert.equal(available.length, 6);
  const terms = cm.freeAgentTerms(available[0], s);
  const budget = s.budget;
  s = reload(cm.signFreeAgent(s, available[0].name));
  assert.equal(s.squad.length, 30);
  assert.equal(s.squad.filter(p => p.name === available[0].name).length, 1);
  assert.equal(Math.round((budget - s.budget) * 1e6), Math.round(terms.fee * 1e6));
  assert.equal(cm.signFreeAgent(s, available[0].name), null);
  assert.equal(cm.signFreeAgent(s, available[1].name), null);
  assert.equal(cm.recallLoanedPlayer(s, outgoing[0].player.id), null);
  const market = cm.marketForScreen(s);
  const held = game.readWorldRoster(s).records;
  for (const { player: p, club } of outgoing) {
    assert.ok(!market.some(m => m.name === p.name));
    assert.ok(!cm.worldRosterFor(s, s.clubName).some(row => row.n === p.name));
    const borrowed = cm.oppRosterFor(s, club).filter(row => row.n === p.name);
    assert.equal(borrowed.length, 1, p.name);
    assert.equal(borrowed[0].r, p.rating);
    if (p.worldRosterKey) {
      assert.equal(borrowed[0].worldRosterKey, p.worldRosterKey);
      assert.equal(held.find(r => r.key === p.worldRosterKey).owner, s.clubName);
    }
  }
  console.log('Udinese: one release, eight loans, six willing free agents at 29, one signed, further deals blocked at 30');
  return { state: s, outgoing };
}

function secondSummer(after, byKey, saved) {
  const club = after.clubName;
  const window = club === 'Udinese' ? udineseWindow(after, byKey) : { state: after, outgoing: [] };
  let s = window.state;
  let finished = false;
  for (let i = 0; i < 160; i++) {
    const turn = cm.playNextEntry(s, { skipHalftime: true });
    s = turn.state;
    if (turn.kind === 'seasonOver') { finished = true; break; }
    if (i % 12 === 0) s = reload(s);
  }
  assert.ok(finished);
  const { state: review } = cm.finishSeason(reload(s));
  assert.equal(Object.keys(review.pairResults.seriea2010).length, 380);
  nextMatches += 380;
  const third = reload(cm.startNextSeason(reload(review)));
  assert.equal(third.season, 3);
  assert.equal(third.clubName, club);
  const world = game.readWorldRoster(third);
  const records = new Map(world.records.map(r => [r.key, r]));
  assert.equal(records.size, world.records.length);
  const listed = cm.marketForScreen(third);
  const rosters = new Map();
  const contains = (c, key) => {
    if (!rosters.has(c)) rosters.set(c, cm.worldRosterFor(third, c));
    return rosters.get(c).filter(row => row.worldRosterKey === key).length;
  };
  for (const [key, loan] of byKey) {
    const before = saved.get(key);
    const now = records.get(key);
    const local = third.squad.filter(p => p.worldRosterKey === key);
    const free = third.freeAgents.filter(p => p.worldRosterKey === key);
    const market = listed.filter(p => p.worldRosterKey === key);
    assert.ok(!third.loanedOut.some(l => l.player.worldRosterKey === key));
    assert.ok(local.length + free.length + market.length <= 1, loan.player.name);
    if (before.status === 'retired') assert.ok(!now || now.status === 'retired');
    if (!now || now.status === 'retired') {
      if (!now) {
        assert.equal(before.status, 'retired');
        absent++;
      } else {
        assert.equal(now.owner, null);
        retired++;
      }
      assert.equal(local.length + free.length + market.length, 0);
      assert.equal(contains(loan.parent, key), 0);
    } else {
      assert.equal(now.year, 2012);
      assert.equal(now.player.age, before.player.age + 1);
      assert.equal(now.player.name, before.player.name);
      if (now.status === 'owned') {
        assert.ok(now.player.contractYears > 0);
        assert.equal(contains(now.owner, key), 1);
        assert.equal(local.length, Number(now.owner === club));
        assert.equal(free.length, 0);
        currentOwners++;
      } else {
        assert.equal(now.status, 'released');
        assert.equal(now.owner, null);
        assert.equal(local.length + market.length, 0);
        assert.equal(contains(loan.parent, key), 0);
        released++;
      }
    }
    nextChecks++;
  }
  for (const { player: p, club: borrower } of window.outgoing) {
    const home = third.squad.filter(row => row.name === p.name);
    const free = third.freeAgents.filter(row => row.name === p.name);
    assert.equal(home.length + free.length, 1);
    assert.equal(free.length, Number(p.contractYears === 1));
    assert.ok(!cm.oppRosterFor(third, borrower).some(row => row.n === p.name));
    if (home.length) assert.equal(home[0].contractYears, p.contractYears - 1);
  }
  console.log(club, 'second summer', third.squad.length, 'players');
}

// The archived 20 careers used a generated draw in both countries.
// Retain those controls, including the exact eight finishes and the second
// summer contract checks. Current calendars run in --italian-pyramid.
const original = { ...game.CAREER_RULES };
for (const option of [
  'historicalSpanishCalendar', 'historicalItalianCalendar', 'italianCupClock', 'italianCupLegs',
  'italianCupField', 'italianDates', 'italianWindows', 'italianCupDates', 'italianFinalDates',
  'linkedLeagueDates', 'spanishStartDates', 'italianFixtureDates', 'historicalItalianPyramid',
  'spanishFixtureDates', 'foreignFixtureDates', 'editionFixtureDates', 'directFixtureDates',
]) delete original[option];

for (const club of order) {
  let tick = Date.UTC(2026, 7, 1);
  Date.now = () => tick++;
  Math.random = game.keyedRng('italian-first|' + club);
  game.saveFence.release(cm.SAVE_KEY);
  storage.clear();
  let state = game.turnOnNoSack(cm.startCareer(club, 'era2010', undefined, undefined, undefined, undefined, original));
  const initial = JSON.stringify(state);
  const plan = copy(game.openItalianLoanSeason2010(state));
  assert.ok(plan);
  checkPlayingDay(state, plan, '2010-09-01', 78);
  const extra = game.bookItalianLoans2010(state);
  const registered = game.italianBorrowings2010({ ...state, worldRoster: extra }, '2010-09-01');
  const byKey = new Map(registered.map(l => [l.key, l]));
  const byName = new Set(registered.map(l => l.player.name));
  assert.equal(byKey.size, 78);
  // The normal club and market may not expose those players at their parents.
  for (const parent of new Set(registered.map(l => l.parent))) {
    assert.ok(cm.worldRosterFor(state, parent).every(p => !byName.has(p.n)), parent);
  }
  assert.ok(cm.marketForScreen(state).every(p => !byName.has(p.name)));
  assert.equal(JSON.stringify(state), initial);
  let finished = false;
  for (let i = 0; i < 160; i++) {
    const turn = cm.playNextEntry(state, { skipHalftime: true });
    state = turn.state;
    if (turn.kind === 'seasonOver') { finished = true; break; }
    if (i % 12 === 0) state = reload(state);
  }
  assert.ok(finished);
  const end = reload(state);
  assert.equal(game.prepareItalianReturns2010(end, plan), null);
  const { state: review, summary } = cm.finishSeason(end);
  if (controls.has(club)) assert.equal(summary.position, controls.get(club));
  leagues += Object.keys(review.pairResults.seriea2010).length;
  const before = JSON.stringify(review);
  checkPlayingDay(review, plan, '2011-01-23', 78);
  checkPlayingDay(review, plan, '2011-01-24', 78);
  checkPlayingDay(review, plan, '2011-06-29', 77);
  checkPlayingDay(review, plan, '2011-06-30', 0);
  const completed = game.prepareItalianReturns2010(review, plan);
  assert.ok(completed);
  assert.equal(JSON.stringify(review), before);
  assert.deepEqual(completed.pendingSummary, summary);
  assert.equal(completed.budget, review.budget);
  const closing = reload(completed);
  assert.equal(game.prepareItalianReturns2010(closing, plan), null);
  const loansBefore = game.readWorldRoster(review).records;
  const records = game.readWorldRoster(closing).records;
  assert.deepEqual(records.slice(0, loansBefore.length), copy(loansBefore));
  assert.equal(records.length, loansBefore.length + 78);
  const next = cm.startNextSeason(closing);
  assert.equal(next.season, 2);
  const after = reload(next);
  assert.equal(after.clubName, club);
  assert.equal(game.prepareItalianReturns2010(after, plan), null);
  const saved = new Map(game.readWorldRoster(after).records.map(r => [r.key, r]));
  const intake = game.italianOpeningExchange2010({
    season: 1, clubs: league.clubs, table: end.table, results: end.pairResults.seriea2010,
  }, plan.seed);
  const entrants = game.italianIntake2011(after, intake.changes, '2011-10-01');
  const incoming = entrants.clubs.flatMap(t => t.rows);
  assert.equal(incoming.length, 91);
  for (const name of ['Antonio Donnarumma', 'Giuseppe Pugliese', 'Raffaele Alcibiade']) {
    const entry = incoming.find(r => r.name === name);
    assert.equal(entry.key, registered.find(l => l.player.name === name).key);
    assert.equal(entry.owner, saved.get(entry.key).owner);
    assert.equal(entry.player !== undefined, name === 'Giuseppe Pugliese');
  }
  if (club === 'Brescia') {
    const mareco = incoming.find(r => r.name === 'Víctor Mareco');
    assert.equal(mareco.status, 'released');
    assert.equal(after.freeAgents.filter(p => p.worldRosterKey === mareco.key).length, 1);
  }
  const market = cm.marketForScreen(after);
  const parents = new Map();
  for (const [key, loan] of byKey) {
    const r = saved.get(key);
    assert.ok(r);
    assert.equal(r.year, 2011);
    assert.equal(r.player.age, loan.player.age + 1);
    assert.equal(r.player.contractYears, loan.player.contractYears - 1);
    assert.equal(r.player.name, loan.player.name);
    assert.equal(r.player.worldRosterKey, key);
    assert.ok(!r.player.openingLoan && !r.player.onLoan);
    assert.ok(!after.loanedOut.some(l => l.player.worldRosterKey === key));
    assert.ok(!after.freeAgents.some(p => p.worldRosterKey === key || p.name === r.player.name));
    if (!parents.has(loan.parent)) parents.set(loan.parent, cm.worldRosterFor(after, loan.parent));
    const member = parents.get(loan.parent).filter(p => p.worldRosterKey === key);
    const ours = after.squad.filter(p => p.worldRosterKey === key);
    if (r.status === 'retired') {
      ended.push([club, r.player.name]);
      assert.equal(r.owner, null);
      assert.equal(member.length + ours.length, 0);
      assert.ok(!market.some(p => p.name === r.player.name));
    } else {
      assert.equal(r.status, 'owned');
      assert.equal(r.owner, loan.parent);
      assert.equal(member.length, 1);
      assert.equal(ours.length, Number(club === loan.parent));
      if (ours.length) {
        for (const k of ['age', 'rating', 'contractYears', 'wage', 'name']) assert.equal(ours[0][k], r.player[k]);
        managed++;
      }
    }
    checked++;
  }
  if (after.squad.length > cm.SQUAD_LIMIT) {
    const before = JSON.stringify(after);
    assert.match(cm.januarySpotNotice(after), /Get below 30/);
    assert.ok(after.freeAgents.some(p => cm.freeAgentBlock(after, p) === 'squadFull'));
    for (const p of after.freeAgents) assert.equal(cm.signFreeAgent(after, p.name), null);
    assert.ok(market.length);
    assert.equal(cm.buyPlayer(after, market[0]), null);
    assert.equal(JSON.stringify(after), before);
    oversize.push([club, after.squad.length]);
  }
  if (follow) secondSummer(after, byKey, saved);
  console.log(club, 'finish', summary.position, 'after returns', after.squad.length);
}
assert.equal(checked, 1560);
assert.equal(playerDays, 7800);
assert.equal(leagues, 7600);
assert.deepEqual(ended, [['Udinese', 'Ferdinando Coppola'], ['Fiorentina', 'Marco Malagò']]);
assert.deepEqual(oversize, [['Udinese', 38]]);
console.log(JSON.stringify({ checked, playerDays, leagues, managed, ended, oversize, saves, peak }));
if (follow) {
  assert.equal(nextChecks, 1560);
  assert.equal(nextMatches, 7600);
  console.log(JSON.stringify({ nextChecks, nextMatches, currentOwners, retired, absent, released }));
}
