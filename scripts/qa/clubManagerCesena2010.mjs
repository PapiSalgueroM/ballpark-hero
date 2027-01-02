// TZ=UTC node scripts/qa/clubManagerCesena2010.mjs
// Follow the loans as both managers, including a purchase and job changes.
import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { acceptJob, acceptedApplication, latest } from './clubManagerEraContinuity.mjs';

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

const bari = process.argv.includes('--bari-2010');
const bologna = bari || process.argv.includes('--bologna-2010');
const transfers = bologna || process.argv.includes('--transfers-2010');
const udinese = transfers || process.argv.includes('--udinese-2010');
const spain = udinese || process.argv.includes('--spain-2010');
const wearside = spain || process.argv.includes('--sunderland-2010');
const english = wearside || process.argv.includes('--blackpool-2010');
const edition = bari ? 20100911 : bologna ? 20100910 : transfers ? 20100909 : udinese ? 20100908 : spain ? 20100907 : wearside ? 20100906 : english ? 20100905 : 20100904;
const options = { ...latest, latestRosters: false, historicalTransferCover: 1, historicalRoster: edition };
const loans = [
  ...(bari ? [
    ['Nico Pulzetti', 'Livorno', undefined, 'Bari'],
    ['Daniele Padelli', 'Sampdoria', undefined, 'Bari'],
    ['Marco Rossi (1987)', 'Parma', undefined, 'Bari'],
    ['Andrea Raggi', 'Palermo', undefined, 'Bari'],
    ["Marco D'Alessandro", 'Roma', '2011-01-30', 'Bari'],
  ] : []),
  ...(bologna ? [
    ['Matteo Rubin', 'Torino', undefined, 'Bologna'],
    ['Ivan Radovanović', 'Atalanta', undefined, 'Bologna'],
    ['Luca Siligardi', 'Inter Milan', undefined, 'Bologna'],
    ['Andrea Esposito', 'Genoa', undefined, 'Bologna'],
  ] : []),
  ...(udinese ? [
    ['Nemanja Matić', 'Chelsea', undefined, 'Vitesse'],
    ['Gelson Fernandes', 'Saint-Étienne', undefined, 'Chievo Verona'],
    ['Kévin Constant', 'Châteauroux', undefined, 'Chievo Verona'],
    ['Marco Silvestri', 'Modena', undefined, 'Chievo Verona'],
    ['Roberto Guana', 'Palermo', undefined, 'Chievo Verona'],
    ['Mariano Bogliacino', 'Napoli', undefined, 'Chievo Verona'],
    ['Marco Motta', 'Udinese', undefined, 'Juventus'],
    ['Simone Pepe', 'Udinese', undefined, 'Juventus'],
    ['Antonio Candreva', 'Udinese', undefined, 'Parma'],
    ['Jaime Romero', 'Udinese', undefined, 'Bari'],
  ] : []),
  ...(spain ? [
    ['Waldo Ponce', "O'Higgins", '2010-12-31', 'Racing Santander'],
    ['Henrique', 'Barcelona', undefined, 'Racing Santander'],
    ['Markus Rosenberg', 'Werder Bremen', undefined, 'Racing Santander'],
    ['Alexandros Tziolis', 'Siena', undefined, 'Racing Santander'],
  ] : []),
  ...(wearside ? [
    ['Nyron Nosworthy', 'Sunderland', '2011-04-16', 'Sheffield United'],
    ['Danny Welbeck', 'Manchester United', '2011-05-31', 'Sunderland'],
    ['Nedum Onuoha', 'Manchester City', '2011-05-31', 'Sunderland'],
    ['John Mensah', 'Lyon', '2011-05-31', 'Sunderland'],
    ['Ahmed Elmohamady', 'ENPPI', '2011-05-31', 'Sunderland'],
  ] : []),
  ...(english ? [['Luke Varney', 'Derby County', '2011-05-31']] : []),
  ['Odion Ighalo', 'Udinese', '2010-12-01'],
  ['Panagiotis Tachtsidis', 'Genoa', '2010-12-31'],
  ['Ezequiel Schelotto', 'Atalanta', '2011-01-24'],
  ['Yuto Nagatomo', 'FC Tokyo', '2011-01-27'],
  ['Maximiliano Pellegrino', 'Atalanta'],
  ['Fabio Caserta', 'Atalanta'],
  ['Gabriele Paonessa', 'Parma'],
  ['Luis Jiménez', 'Ternana'],
  ['Igor Budan', 'Palermo'],
  ['Ivan Fatić', 'Genoa'],
  ['Nicolás Gorobsov', 'Torino'],
];
const additions = ['Sunderland', 'Sheffield United', 'Manchester City', 'Manchester United', 'Lyon'];
const secondTier = new Set(['Derby County', 'Sheffield United']);
const linked = [...(spain ? ['Racing Santander', 'Sporting Gijón', 'Barcelona', 'Werder Bremen'] : []),
  ...(wearside ? additions : []), ...(english ? ['Blackpool', 'Derby County'] : []), 'Cesena', 'Genoa', 'Udinese', 'Parma', 'Palermo'];
// Visit both sides of each new loan where the club is playable. Check every
// linked squad on the same day, including teams outside the job rotation.
const clubs = bari ? ['Bari', 'Chievo Verona', 'Roma', 'Parma', 'Palermo', 'Sampdoria', 'Cesena'] : bologna ? ['Bologna', 'Genoa', 'Inter Milan', 'Cesena'] : transfers ? ['Manchester City', 'Manchester United', 'Barcelona', 'Valencia',
  'Deportivo La Coruña', 'Udinese', 'Chelsea', 'Cesena'] : udinese ? ['Udinese', 'Chievo Verona', 'Parma', 'Bari', 'Juventus', 'Palermo', 'Napoli', 'Saint-Étienne', 'Chelsea', 'Cesena'] : linked;
const sides = new Set([...clubs, ...linked, ...(bari ? ['Bologna'] : []), ...(udinese ? ['Vitesse', 'Juventus', 'Chievo Verona', 'Bari', 'Napoli', 'Saint-Étienne'] : []), ...loans.map(row => row[1])]);
const counts = { matches: 0, jobs: 0, reloads: 0, summers: 0 };
function date(s) {
  const next = entryDatesOf(s)[s.week];
  const day = next ? isoDate(next) : (2010 + s.season) + '-06-30';
  return s.loanHandover10 && s.loanHandover10 > day ? s.loanHandover10 : day;
}

function homeAndParentAbsent(s, team, name) {
  return [...sides, team].every(c => cm.worldRosterFor(s, c).every(r => r.n !== name))
    && s.squad.every(p => p.name !== name) && s.loanedOut.every(l => l.player.name !== name);
}

function check(state, purchased, full = false) {
  const day = date(state);
  const where = [state.clubName, state.season, state.week, day, purchased].join(' ');
  const s = cm.loadCareer(JSON.stringify(cm.trimCareer(state)));
  assert.ok(s, 'Reload refused ' + where);
  counts.reloads++;
  assert.equal(s.historicalRoster, edition);
  assert.equal(s.budget, state.budget);
  const first = s.season === 1;
  const exits = loans.filter(([name, , end]) => end && end <= day && !(purchased && name === 'Yuto Nagatomo'));
  assert.equal(s.cesenaReturns10, first ? exits.length : undefined, where);
  assert.equal(!!s.nagatomoBought10, first && purchased, where);
  const records = game.worldRosterView(s).records;
  const market = full && cm.buildMarket(s);
  const freeAgents = full && cm.freeAgentsAtCurrentRatings(s);
  const squads = full && [...sides].map(c => [c, cm.worldRosterFor(s, c)]);
  const exchanged = bari && day >= '2011-01-25';
  if (bari) assert.equal(s.bariExchange, first ? exchanged ? 'completed' : 'scheduled' : undefined, where);
  const effective = exchanged ? [
    ...loans.map(l => l[0] === 'Nico Pulzetti' ? [l[0], l[1], undefined, 'Chievo Verona'] : l),
    ['Simone Bentivoglio', 'Chievo Verona', undefined, 'Bari'],
  ] : loans;
  for (const [name, parent, end, registered] of effective) {
    const tag = where + ' ' + name;
    const bought = purchased && name === 'Yuto Nagatomo';
    const borrowing = first && !bought && (!end || day < end);
    const owner = bought ? 'Cesena' : parent;
    const team = borrowing ? registered ?? (name === 'Luke Varney' ? 'Blackpool' : 'Cesena') : owner;
    const record = records.filter(r => r.origin.name === name);
    assert.equal(record.length, 1, tag);
    // Sporting's new world seed retires Caserta in the first summer.
    // Check the seeded outcome exactly, including the absence of a second copy.
    if (spain && s.clubName === 'Sporting Gijón' && !first && name === 'Fabio Caserta') {
      assert.deepEqual([record[0].owner, record[0].status, record[0].year, record[0].player.age],
        [null, 'retired', 2011, 32], tag);
      assert.ok(homeAndParentAbsent(s, team, name), tag);
      assert.ok(full && market.every(p => p.name !== name), tag);
      assert.ok(freeAgents.every(p => p.name !== name), tag);
      continue;
    }
    assert.equal(record[0].owner, owner, tag);
    const home = s.squad.filter(p => p.name === name);
    const away = s.loanedOut.filter(l => l.player.name === name);
    assert.equal(home.length, Number(team === s.clubName), tag);
    assert.equal(away.length, Number(borrowing && parent === s.clubName), tag);
    const p = home[0] ?? away[0]?.player;
    if (p) {
      assert.equal(p.worldRosterKey, record[0].key, tag);
      assert.equal(p.openingLoan?.endDate, borrowing ? end ?? '2011-06-30' : undefined, tag);
      assert.equal(cm.hasCesenaOption(s, p), borrowing && name === 'Yuto Nagatomo', tag);
    }
    if (!full) continue;
    assert.deepEqual(squads.flatMap(([c, roster]) => roster.filter(r => r.n === name).map(() => c)),
      [team], tag);
    assert.deepEqual(market.filter(r => r.name === name).map(r => r.club),
      borrowing || owner === s.clubName ? [] : [owner], tag);
    assert.ok(freeAgents.every(p => p.name !== name), tag);
  }
  return s;
}

// At the end of the calendar the promotion places are sealed. A manager
// with an accepted application has to take the summer option at this point.
let summerJobs = 0;
function afterPlayoffs(state, to) {
  assert.equal(state.week, state.calendar.length);
  assert.ok(cm.promotionAppointmentHeld(state));
  const application = acceptedApplication(game, state, to);
  const before = JSON.stringify(application);
  assert.equal(game.joinClubNow(application), null);
  assert.equal(JSON.stringify(application), before);
  const booked = cm.joinClubInSummer(application);
  assert.ok(booked);
  assert.equal(booked.jobHunt.summerMove.club, to);
  const held = cm.engineRegistrations();
  try {
    const loaded = check(booked, false, true);
    assert.equal(loaded.clubName, state.clubName);
    assert.equal(loaded.jobHunt.summerMove.club, to);
    const end = cm.playNextEntry(loaded, { skipHalftime: true });
    assert.equal(end.kind, 'seasonOver');
    const next = cm.startNextSeason(end.state);
    assert.equal(next.season, 2);
    assert.ok(!next.jobHunt?.summerMove);
    assert.ok(!cm.promotionAppointmentHeld(next));
    summerJobs++;
    return next;
  } finally {
    cm.restoreEngineRegistrations(held);
  }
}

for (const [club, purchase] of [...clubs.map(c => [c, false]), ['Cesena', true]]) {
  Math.random = keyedRng('Serie A registrations ' + club + purchase);
  let tick = Date.UTC(2010, 7, 1);
  Date.now = () => tick++;
  let s = check(turnOnNoSack(cm.startCareer(club, 'era2010', undefined, undefined, undefined, undefined, options)), false, true);
  let bought = false;
  const visited = new Set();
  for (let turn = 0; turn < 110; turn++) {
    if (purchase && !bought && date(s) >= '2011-01-01') {
      const p = s.squad.find(p => p.name === 'Yuto Nagatomo');
      assert.ok(cm.hasCesenaOption(s, p));
      s = check(cm.exerciseLoanOption(s, p.id), true, true);
      bought = true;
    }
    const exits = s.cesenaReturns10;
    if (s.week > 1 && !visited.has(exits)) {
      visited.add(exits);
      check(s, bought, true);
      // The Championship is playable in careers opened in England. Italian
      // starts still track Derby's loan but do not simulate its league.
      if (english) assert.equal(cm.worldLeagueDefs(s).some(l => l.clubs.includes('Derby County')),
        club === 'Blackpool' || club === 'Derby County' || (wearside && additions.includes(club) && club !== 'Lyon') || (udinese && club === 'Chelsea'));
      for (const to of clubs.filter(c => c !== club && (!secondTier.has(c) || s.historicalEnglishPyramid))) {
        const branch = structuredClone(s);
        const sealed = transfers && club === 'Barcelona' && exits === 11;
        const job = check(sealed ? afterPlayoffs(branch, to) : acceptJob(game, branch, to), bought, true);
        assert.equal(job.clubName, to);
        counts.jobs++;
      }
    }
    const before = JSON.stringify(s);
    const result = cm.playNextEntry(s, { skipHalftime: true });
    assert.ok(!result.blocked);
    assert.equal(before, JSON.stringify(s));
    if (result.kind === 'match') counts.matches++;
    s = check(result.state, bought);
    if (result.kind === 'seasonOver') {
      s = check(cm.startNextSeason(s), bought, true);
      counts.summers++;
      break;
    }
  }
  assert.equal(bought, purchase);
  assert.equal(s.season, 2);
  if (spain) {
    // Ponce and Tachtsidis must both return on the same tick.
    assert.ok(visited.has(0) && visited.has(1) && visited.has(3) && visited.has(purchase ? 4 : 5));
    assert.ok(!visited.has(2));
  } else {
    assert.ok(visited.has(0) && visited.has(1) && visited.has(2) && visited.has(purchase ? 3 : 4));
  }
  console.log('Complete', club, { purchase, visited: [...visited] });
}
assert.equal(counts.summers, bari ? 8 : bologna ? 5 : transfers ? 9 : udinese ? 11 : spain ? 17 : wearside ? 13 : english ? 8 : 6);
assert.equal(summerJobs, transfers && !bologna ? 7 : 0);
if (transfers && !bologna) console.log('Summer appointments', summerJobs);
console.log('Cesena registrations', counts);
