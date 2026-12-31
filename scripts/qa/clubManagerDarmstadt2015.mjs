import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { acceptJob, latest } from './clubManagerEraContinuity.mjs';
const { outputFiles } = await build({
  stdin: { resolveDir: process.cwd(), contents: `
    export * from './src/lib/clubManager';
    export { entryDatesOf, joinClubNow } from './src/lib/clubManagerCalendar';
    export { worldRosterView, worldRosterOwner } from './src/lib/clubManagerWorldRoster';
    export { isoDate } from './src/lib/calDate';
    export { assignShirtNumber } from './src/lib/clubManagerShirtNumbers';
    export { keyedRng } from './src/lib/keyedRng';
    export { turnOnNoSack } from './src/lib/clubManagerStart';` },
  platform: 'node', format: 'esm', bundle: true, write: false, logLevel: 'error',
});
const cm = await import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64'));
await cm.ensureAllEraRosters();

// Play the actual fixture list. The calendar of a job offer can fall
// behind the last registration in the old job, but cannot undo it.
const club = 'Darmstadt', bremen = 'Werder Bremen', schalke = 'Schalke 04';
const luca = 'Luca Caldirola', felix = 'Felix Platte', slobodan = 'Slobodan Rajković';
const september = '2015-09-29', february = '2016-02-01';
const systemTime = Date.now, random = Math.random;
const counters = { matches: 0, reloads: 0, jobs: 0, rejections: 0 };
const raw = s => JSON.stringify(cm.trimCareer(s));
const shots = new Map();
const snapshot = (name, state) => {
  if (!shots.has(name)) shots.set(name, raw(state));
};
const edition = process.argv.includes('--darmstadt-2015') ? 20150905 : 20150906;
function open(team, prior = false) {
  let tick = Date.UTC(2015, 7, 1);
  Date.now = () => tick++;
  Math.random = cm.keyedRng('Darmstadt registration|' + team);
  const options = prior || edition === 20150905
    ? { ...latest, latestRosters: false, historicalRoster: prior ? 20150904 : edition, historicalTransferCover: 1 }
    : latest;
  return cm.beginLeagueCoachSeason(cm.turnOnNoSack(cm.startCareer(team, 'era2015',
    undefined, undefined, undefined, undefined, options)));
}
function day(s) {
  const next = cm.entryDatesOf(s)[s.week];
  return next ? cm.isoDate(next) : (2015 + s.season) + '-06-30';
}
function reject(s, change) {
  const bad = structuredClone(s);
  change(bad);
  assert.ok(cm.loadCareer(raw(bad)) === null, change.toString());
  counters.rejections++;
}
function inspect(s) {
  const date = day(s), where = [s.clubName, s.season, s.week, date].join(' ');
  const reached = d => s.season > 1 || date >= d || s.loanHandover15 >= d;
  assert.equal(s.historicalRoster, edition);
  assert.equal(s.februaryReturns15, s.season === 1 ? Number(reached(february)) : undefined, where);
  const registered = reached(september);
  const visiting = reached(february) && s.season <= 2;
  const group = team => cm.worldRosterFor(s, team);
  const actual = group(club);
  if (s.season === 1) {
    assert.equal(actual.filter(p => p.n === slobodan).length, Number(registered), where);
    assert.equal(s.squad.filter(p => p.name === slobodan).length, Number(registered && s.clubName === club), where);
    if (registered && s.clubName === club) assert.equal(s.squad.find(p => p.name === slobodan).shirtNumber, 35);
  }
  for (const [name, parent, active, end] of [
    [luca, bremen, s.season === 1, '2016-06-30'], [felix, schalke, visiting, '2017-06-30'],
  ]) {
    if (s.season > (name === luca ? 2 : 3)) continue;
    const label = where + ' ' + name;
    const record = cm.worldRosterView(s).records.filter(r => r.origin.name === name);
    assert.equal(record.length, 1, label);
    const key = record[0].key;
    assert.equal(cm.worldRosterOwner(s, key), parent, label);
    assert.equal(actual.filter(p => p.n === name).length, Number(active), label);
    assert.equal(group(parent).filter(p => p.n === name).length, Number(!active), label);
    const local = s.squad.filter(p => p.name === name || p.worldRosterKey === key);
    const away = s.loanedOut.filter(l => l.player.name === name || l.player.worldRosterKey === key);
    assert.equal(local.length, Number(s.clubName === (active ? club : parent)), label);
    assert.equal(away.length, Number(active && s.clubName === parent), label);
    for (const p of [...local, ...away.map(l => l.player)]) {
      assert.equal(p.worldRosterKey, key, label);
      assert.equal(p.openingLoan?.endDate, active ? end : undefined, label);
      if (name === felix) assert.equal(p.shirtNumber, s.clubName === club ? 19 : 36, label);
    }
    if (active && local.length) {
      assert.equal(local[0].loanFrom, parent);
      assert.equal(cm.releasePlayer(s, local[0].id), null);
    }
  }
  if (s.clubName === club && s.season === 1) {
    assert.equal(cm.squadPlacesUsed(s), s.squad.length + Number(!registered) + Number(!visiting));
    snapshot(visiting ? 'both' : registered ? 'september' : 'opening', s);
  }
  assert.ok(s.xiIds.every(id => !id || s.squad.some(p => p.id === id)), where);
  return s;
}
function reload(s) {
  const held = cm.loadCareer(raw(s));
  assert.ok(held, [s.clubName, s.season, s.week, day(s)].join(' '));
  counters.reloads++;
  assert.equal(held.budget, s.budget);
  assert.deepEqual(held.xiIds, s.xiIds);
  assert.deepEqual(held.table, s.table);
  return inspect(held);
}
function step(s) {
  const t = cm.playNextEntry(s, { skipHalftime: true });
  assert.ok(!t.blocked);
  if (t.kind === 'match') counters.matches++;
  return reload(t.state);
}

for (const team of [club, schalke, bremen]) {
  let s = reload(open(team));
  for (let summer = 1; summer <= 2; summer++) {
    for (let k = 0; s.week < s.calendar.length; k++) {
      assert.ok(k < 150);
      s = step(s);
    }
    if (team === club && summer === 1) {
      const visitor = s.squad.find(p => p.name === felix);
      const changed = cm.assignShirtNumber(s, visitor.id, 88);
      const continued = cm.startNextSeason(cm.finishSeason(changed).state);
      assert.equal(cm.loadCareer(raw(continued)).squad.find(p => p.name === felix).shirtNumber, 88);
    }
    const summary = cm.finishSeason(s);
    s = reload(cm.beginLeagueCoachSeason(cm.startNextSeason(reload(summary.state))));
    assert.equal(s.season, summer + 1);
    console.log('After summer', team, 2015 + summer, s.squad.filter(p => p.openingLoan).map(p => p.name));
  }
}
const pre = cm.loadCareer(shots.get('opening'));
const post = cm.loadCareer(shots.get('both'));
reject(pre, s => { s.februaryReturns15 = 1; });
reject(pre, s => { s.squad.push(post.squad.find(p => p.name === slobodan)); });
reject(pre, s => { s.loanHandover15 = september; });
reject(post, s => { s.squad = s.squad.filter(p => p.name !== felix); });
reject(post, s => { s.squad.find(p => p.name === felix).openingLoan.endDate = '2016-06-30'; });
reject(post, s => { s.squad.find(p => p.name === felix).loanOptionFee = 1; });
reject(post, s => { s.squad.find(p => p.name === felix).loanFrom = bremen; });
// Old saves with a duplicate man are repaired before loan validation.
// Keep that recovery path, but reject a conflicting identity using his key.
const duplicate = structuredClone(post);
const striker = duplicate.squad.find(p => p.name === felix);
duplicate.squad.push({ ...striker, id: 'duplicate' });
const repaired = reload(duplicate);
assert.deepEqual(repaired.squad.filter(p => p.name === felix), [striker]);
reject(post, s => { s.squad.push({ ...striker, id: 'conflict', age: striker.age + 1 }); });
for (const team of [club, schalke, bremen]) {
  const old = open(team, true);
  const legacy = cm.loadCareer(raw(old));
  assert.equal(legacy.historicalRoster, 20150904);
  assert.deepEqual(legacy.squad, JSON.parse(raw(old)).squad);
  assert.equal(legacy.budget, old.budget);
  assert.ok(!legacy.squad.some(p => p.name === felix || p.name === slobodan));
  if (team === club) {
    assert.equal(legacy.squad.filter(p => !p.isYouth && !p.generated).length, 8);
    snapshot('earlier', legacy);
  }
}
let host = reload(open('Everton'));
for (const date of ['2015-09-12', september, '2016-01-15', february]) {
  while (day(host) < date) host = step(host);
  for (const team of [club, schalke, bremen]) {
    const joined = acceptJob({ cm, joinClubNow: cm.joinClubNow }, structuredClone(host), team);
    let next = reload(joined);
    assert.equal(next.clubName, team);
    counters.jobs++;
    console.log('Joined', team, 'from', day(host), 'to', day(next), 'retained date', next.loanHandover15);
    for (let n = 0; n < 5; n++) next = step(next);
  }
}
console.log('Darmstadt 2015', counters);

// The opening squad needs a playable XI even if any one starter is out.
let teams = 0;
for (const missing of pre.squad) {
  const fit = pre.squad.filter(p => p.id !== missing.id);
  for (const formation of cm.FORMATIONS) {
    const xi = cm.pickTacticsXI(fit, formation);
    assert.equal(new Set(xi).size, 11);
    assert.ok(xi.every((id, i) => {
      const player = fit.find(p => p.id === id);
      return player && cm.heldPositions(player).some(role => formation.slots[i].allowed.includes(role));
    }), missing.name + ' ' + formation.name);
    teams++;
  }
}
assert.equal(teams, 391);
console.log('Single absences', teams);

// A dated arrival is not a recurring free replacement after a release.
const registered = cm.loadCareer(shots.get('september'));
const defender = registered.squad.find(p => p.name === slobodan);
const released = cm.releasePlayer(registered, defender.id);
assert.ok(released);
let clubAfter = cm.loadCareer(raw(released));
for (let count = 0; count < 4; count++) {
  const result = cm.playNextEntry(clubAfter, { skipHalftime: true });
  assert.ok(!result.blocked);
  clubAfter = cm.loadCareer(raw(result.state));
  assert.ok(clubAfter && !clubAfter.squad.some(p => p.name === slobodan));
  assert.ok(!cm.worldRosterFor(clubAfter, club).some(p => p.n === slobodan));
}
console.log('Released Rajković stayed out through four entries');

if (process.argv.includes('--browser')) {
  Date.now = systemTime;
  Math.random = random;
  const { registrationBrowser } = await import('./clubManagerRegistrationBrowser.mjs');
  await registrationBrowser('darmstadt', shots, phase => phase === 'both' ? felix : phase === 'september' ? slobodan : luca);
}
