// Run node scripts/qa/clubManagerEraLists.mjs [--long] [--browser] on a local build.
import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { buildBirths, ageOn } from '../lib/cmAges.mjs';
import { DB_TO_ENGINE } from '../lib/dbClubNames.mjs';
import { readFileSync } from 'node:fs';

const { outputFiles } = await build({
  stdin: {
    resolveDir: process.cwd(), contents: `
    export { ERA2005_ROSTERS } from './src/data/clubManagerEra2005';
    export { ERA2010_ROSTERS } from './src/data/clubManagerEra2010';
    export { ERA2015_ROSTERS } from './src/data/clubManagerEra2015';
    export { ERA2020_ROSTERS } from './src/data/clubManagerEra2020';
    export * from './src/lib/clubManager';
    export { summerScorers } from './src/lib/clubManagerSummerScorers';
    export { isoDate } from './src/lib/calDate';
    export { entryDatesOf, joinClubNow } from './src/lib/clubManagerCalendar';
    export * from './src/lib/clubManagerUclRegistration';
    export { historicalTrainingDates, historicalTrainingBirth, trainingStatus, openTrainingYear } from './src/lib/clubManagerTrainingHistory';
    export { keyedRng } from './src/lib/keyedRng';
    export { turnOnNoSack } from './src/lib/clubManagerStart';
  ` },
  platform: 'node', format: 'esm', bundle: true, write: false, logLevel: 'error',
});
const cm = await import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64'));

function reload(state) {
  const raw = JSON.stringify(cm.trimCareer(state));
  const input = JSON.parse(raw);
  const next = cm.loadCareer(raw);
  assert.ok(next, 'Unreadable season ' + state.season + ', week ' + state.week);
  assert.deepEqual(next.table, input.table);
  assert.deepEqual(next.leagueOverrides, input.leagueOverrides);
  assert.deepEqual(next.pairResults, input.pairResults);
  assert.deepEqual(next.bundesligaPlayoff, input.bundesligaPlayoff);
  assert.deepEqual(next.squad.map(p => p.trainingHistory), input.squad.map(p => p.trainingHistory));
  assert.equal(next.historicalEuropeanLists, input.historicalEuropeanLists);
  assert.equal(next.historicalAcademyIds, input.historicalAcademyIds);
  return next;
}

const rules = {
  europeanAccess: 2, europeanKnockoutRules: 1, europeanVisitorScorers: 1,
  marketFit: true, inSeasonRatings: true, worldRatingTiming: true,
};
function kickoff(s) {
  return cm.openTrainingYear(cm.beginLeagueCoachSeason({ ...s, worldRatingSeason: s.season }));
}
function nextSummer(s) {
  return kickoff(cm.startNextSeason(s));
}

function play(state) {
  for (let n = 0; n < 180 && state.week < state.calendar.length && !state.sacked; n++) {
    state = cm.playNextEntry(state, { skipHalftime: true, noCoach: true }).state;
  }
  return state;
}

async function open(year, name, legacy = false, academy = false) {
  const era = 'era' + year;
  await cm.ensureEraRosters(era);
  Math.random = cm.keyedRng('36 clubs|' + year + '|' + name);
  const state = cm.startCareer(name, era, undefined, undefined, undefined, undefined, {
    ...(academy ? { historicalAcademyIds: 1 } : {}),
    ...(!legacy ? { historicalEuropeanLists: 1, historicalWorldScoring: 1 } : {}), historicalSpanishTable: 1, historicalGermanTier: 1,
    historicalGermanPyramid: 1, historicalGermanSeasons: 1, historicalMatchdayCover: 1,
    historicUclField: true, europeanSeasonRules: true, ...rules,
  });
  return cm.turnOnNoSack(kickoff(state));
}

const json = path => JSON.parse(readFileSync('scripts/data/' + path, 'utf8'));
const births = buildBirths({
  ledgerRows: json('cmBirthDates2026.json').rows,
  round669: json('defensiveMidfield2026.json'),
  missing: json('window2026/missingPlayers.json'),
  dbToEngine: DB_TO_ENGINE,
});
const checks = [];
for (const year of [2005, 2010, 2015, 2020]) {
  const rosters = cm['ERA' + year + '_ROSTERS'];
  for (const [club, players] of Object.entries(rosters)) for (const { n: name, a: age } of players) {
    if (age > 21) continue;
    const dates = [...new Set((births.get(name) ?? []).filter(d => d.clubs.has(club)).map(d => d.born))];
    if (dates.length !== 1) continue;
    const onJan = ageOn(dates[0], year + '-01-01');
    checks.push([year, club, name, age, onJan, dates[0]]);
  }
}
assert.ok(checks.every(([, , , age, onJan]) => age === onJan));
assert.deepEqual(checks.map(([year, club, name, age, , date]) => [year, club, name, age, date]), cm.historicalTrainingDates);
console.log('Exact birthday records', checks.length);

function renew(s) {
  for (const p of s.squad.filter(p => p.contractYears === 1 && !p.onLoan).sort((a, b) => b.rating - a.rating))
    s = cm.renewContract(s, p.id) ?? s;
  return s;
}

async function toLeaguePhase(club, legacy = false, academy = false) {
  let s = reload(await open(2020, club, legacy, academy));
  for (let year = 2020; year < 2024; year++) {
    assert.equal(cm.worldYear(s), year);
    assert.equal(cm.uclRegistrationDesk(s), null);
    assert.equal(s.historicalEuropeanLists, legacy ? undefined : 1);
    if (legacy) assert.ok(!s.squad.some(p => p.trainingHistory));
    const end = reload(play(renew(s)));
    assert.equal(end.week, end.calendar.length);
    const closed = reload(cm.finishSeason(end).state);
    s = reload(nextSummer(closed));
  }
  assert.equal(cm.worldYear(s), 2024);
  assert.equal(s.worldComps.ucl.f, 'l36');
  return s;
}
const step = s => {
  const result = cm.playNextEntry(s, { skipHalftime: true, noCoach: true });
  if (result.state.week <= s.week) throw Error('Stalled at ' + s.week + ' in ' + s.clubName + ', ' + result.blocked);
  return result.state;
};
function beforeFirst(s) {
  while (s.week < s.calendar.length && s.calendar[s.week].type !== 'uclNight') s = step(s);
  assert.equal(s.calendar[s.week]?.night?.k, 'ucl');
  assert.equal(s.calendar[s.week].night.n, 0);
  return s;
}

function guardDamaged(saved) {
  const reg = saved.uclRegistration;
  const broken = reload({ ...saved, uclRegistration: { ...reg, ids: [...reg.ids, reg.ids[0]] } });
  assert.equal(cm.uclRegistrationDesk(broken).status, 'damaged');
  const prior = JSON.stringify(broken);
  for (const skipHalftime of [true, false]) {
    const stopped = cm.playNextEntry(broken, { skipHalftime });
    assert.equal(stopped.blocked, 'ucl-registration-cover');
    assert.equal(stopped.state.week, saved.week);
  }
  assert.equal(JSON.stringify(broken), prior);
  assert.deepEqual(cm.repairUclList(broken).uclRegistration, reg);
}

function register(s) {
  const club = s.clubName;
  const expected = club === 'Bayern Munich' ? 4 : 2;
  const desk = cm.uclRegistrationDesk(s);
  assert.equal(desk.status, 'open');
  assert.equal(desk.active, false);
  const suggested = desk.suggested;
  const prior = cm.uclRecordedPlaces(s, suggested);
  assert.equal(prior.club, expected);
  assert.equal(prior.limit, 17 + expected);
  assert.equal(prior.association, 0);
  assert.equal(cm.submitUclList(s, suggested, true), null);
  const youth = cm.uclYouthPlaces(s, desk, suggested);
  assert.equal(youth.length, club === 'Bayern Munich' ? 1 : 0);
  for (const id of youth) {
    const player = s.squad.find(p => p.id === id);
    const info = cm.trainingStatus(s, player);
    assert.equal(info.youth, true);
    assert.equal(info.route, 'Two club years');
    assert.equal(cm.historicalTrainingBirth(s, player, 2024), '2003-02-26');
    assert.deepEqual(info.years.map(r => r.year).slice(-2), [2022, 2023]);
    assert.ok(info.years.every(r => r.club === club));
    assert.equal(cm.trainingStatus(s, { ...player, age: 25 }).youth, false);
    console.log('Observed youth route', club, player.name, player.age, info.years.map(r => [r.year, r.rounds]));
  }
  // Real teams on this path have two keepers, so the optional stricter
  // limits need another keeper, even after adjusting down to seventeen.
  const ids = suggested.slice(0, 17);
  assert.equal(cm.submitUclList(s, ids, true), null);
  assert.match(cm.uclListIssue(s, desk, ids, true), /three across both lists/);
  const registered = reload(cm.submitUclList(s, ids));
  assert.equal(registered.uclRegistration.locked, undefined);
  assert.equal(registered.uclRegistration.ids.length, 17);
  assert.deepEqual(registered.uclRegistration.youth ?? [], youth);
  const first = reload(beforeFirst(registered));
  assert.equal(first.uclRegistration.locked, undefined);
  guardDamaged(first);
  assert.deepEqual(cm.matchFacts(first).uclSquad, [...ids, ...youth]);
  const match = cm.playNextEntry(first);
  assert.equal(match.kind, 'halftime');
  const half = reload(match.state);
  assert.equal(half.uclRegistration.locked, true);
  assert.equal(cm.uclRegistrationDesk(half).status, 'live');
  assert.equal(half.live.startXi.length, 11);
  assert.ok(half.live.startXi.every(id => [...ids, ...youth].includes(id)));
  assert.equal(cm.submitUclList(half, suggested), null);
  let after = reload(step(first));
  assert.equal(after.uclRegistration.locked, true);
  assert.equal(cm.submitUclList(after, suggested), null);
  console.log(club, prior, 'eligible', ids.length + youth.length, 'kickoff', first.week, 'on pitch', half.live.startXi.filter(id => youth.includes(id)).length);
  while (after.week < after.calendar.length && cm.uclRegistrationDesk(after).phase !== 'knockout') {
    const d = cm.uclRegistrationDesk(after);
    if (d.status === 'emergency') after = reload(cm.submitUclList(after, d.suggested));
    after = step(after);
  }
  after = reload(after);
  const stage = cm.uclRegistrationDesk(after);
  console.log('Final league match', club, after.week, stage.status, stage.phase, stage.leagueIds?.length, cm.uclProgressRank(after));
  if (stage.status === 'open') {
    assert.deepEqual(stage.leagueIds, ids);
    const extra = suggested.filter(id => !ids.includes(id)).slice(0, 4);
    assert.equal(extra.length, 4);
    assert.equal(cm.submitUclList(after, [...ids, ...extra]), null);
    assert.match(cm.uclListIssue(after, stage, [...ids, ...extra]), /Only three/);
    const changed = reload(cm.submitUclList(after, [...ids, ...extra.slice(0, 3)]));
    assert.deepEqual(changed.uclRegistration.leagueIds, ids);
    after = changed;
  }
  const ended = reload(play(after));
  assert.equal(ended.week, ended.calendar.length);
  const finished = reload(cm.finishSeason(ended).state);
  const next = reload(nextSummer(finished));
  assert.equal(next.historicalWorldScoring, 1);
  const cup = finished.clubWorldCup2025;
  assert.deepEqual(next.clubWorldCup2025, cup);
  const scores = cm.summerScorers(cup);
  assert.ok(scores, 'No scoring record for ' + club);
  assert.equal(scores.fixtures.length, 63);
  const goals = scores.fixtures.reduce((sum, { match, credits }) => {
    const home = match.homeGoals + (match.extraTime?.homeGoals ?? 0);
    const away = match.awayGoals + (match.extraTime?.awayGoals ?? 0);
    assert.equal(credits.length, home + away);
    for (const [i, credit] of credits.entries()) {
      if (!credit || credit === 'own-goal') continue;
      assert.equal(credit.club, i < home ? match.home : match.away);
      if (credit.club === club) assert.ok(ended.squad.some(p =>
        p.name === credit.name && p.position !== 'GK' && p.injuryWeeks === 0), credit.name);
    }
    return sum + home + away;
  }, 0);
  const { rows, ownGoals, unresolved } = scores.race;
  const credited = rows.reduce((total, row) => total + row.goals, 0);
  assert.equal(credited + ownGoals + unresolved, goals);
  assert.ok(rows.some(row => row.club === club));
  assert.equal(unresolved, 0);
  const legacyEnd = cm.finishSeason({ ...ended, historicalWorldScoring: undefined }).state.clubWorldCup2025;
  const { scorers: _scorers, ...simulated } = cup;
  assert.deepEqual(legacyEnd, simulated);
  console.log('Summer scorers', club, { goals, credited, ownGoals, unresolved, players: rows.length,
    teams: new Set(rows.map(r => r.club)).size, bytes: Buffer.byteLength(JSON.stringify(cup.scorers)) });
  summerScreens.push([next, club === 'Bayern Munich' ? 320 : 1366]);
  assert.equal(next.uclRegistration, undefined);
  assert.equal(next.historicalEuropeanLists, 1);
  return stage.status === 'open';
}

// Apply, wait for acceptance and take the job in the existing draw. The
// destination club cannot play any of its already settled fixtures again.
function changeClub(original, afterNight, target = 'Real Madrid', waitUntil) {
  const previous = Math.random;
  try {
    Math.random = cm.keyedRng('Bayern 2024 league phase');
    const submitted = reload(cm.submitUclList(original, cm.uclRegistrationDesk(original).suggested));
    assert.equal(submitted.uclRegistration.club, original.clubName);
    let state = submitted;
    while (cm.worldUclNightsDone(state) < afterNight) state = step(state);
    // Control only the application delay and decision. Earlier matches and
    // the rest of the European campaign must not consume those draws.
    const rolls = [0.4, 0.001], remaining = cm.keyedRng('registration takeover');
    Math.random = () => rolls.shift() ?? remaining();
    state = cm.applyForJob(state, target);
    assert.equal(rolls.length, 0);
    assert.equal(state?.jobHunt?.open?.status, 'pending');
    for (let i = 0; i < 4 && state.jobHunt.open.status === 'pending'; i++) state = step(state);
    assert.equal(state.jobHunt.open.status, 'accepted');
    if (waitUntil !== undefined) {
      while (cm.worldUclNightsDone(state) < waitUntil) state = step(state);
      assert.equal(cm.worldUclNightsDone(state), waitUntil);
    }
    state = reload(state);
    const past = cm.evalWorldUcl(state);
    const next = reload(cm.joinClubNow(state));
    const after = cm.evalWorldUcl(next);
    assert.equal(next.clubName, target);
    assert.equal(next.historicalEuropeanLists, 1);
    assert.equal(next.uclRegistration, undefined);
    assert.equal(cm.worldYear(next), 2024);
    assert.equal(next.squad.some(p => p.trainingHistory?.years?.length), false);
    assert.equal(cm.uclParticipant(next), true);
    assert.deepEqual(after, past);
    assert.deepEqual(next.worldComps.ucl.scorers, state.worldComps.ucl.scorers);
    assert.deepEqual(next.worldComps.ucl.fx, state.worldComps.ucl.fx);
    assert.equal(next.worldComps.ucl.mine, undefined);
    assert.equal(next.calendar.slice(0, next.week).filter(e => e.type === 'uclNight').length, past.nightsDone);
    assert.deepEqual(next.calendar.filter(e => e.type === 'uclNight').map(e => e.night.n), Array.from({ length: 17 }, (_, i) => i));
    const days = cm.entryDatesOf(next).map(cm.isoDate);
    assert.deepEqual(days, [...new Set(days)].sort());
    if (target === 'Real Madrid' && afterNight === 13) {
      assert.equal(past.nightsDone, 14);
      assert.deepEqual(next.calendar.flatMap((e, i) => e.type === 'uclNight' && [14, 15].includes(e.night.n)
        ? [days[i]] : []), ['2025-05-07', '2025-05-14']);
    }
    const fresh = cm.uclRegistrationDesk(next);
    assert.equal(fresh.active, false);
    assert.ok(fresh.suggested.every(id => next.squad.some(p => p.id === id)));
    assert.equal(cm.uclRecordedPlaces(next, fresh.suggested).club, 0);
    assert.equal(fresh.phase, past.nightsDone >= 8 ? 'knockout' : 'league');
    let upcoming = fresh.status === 'open' ? reload(cm.submitUclList(next, fresh.suggested)) : next;
    while (upcoming.week < upcoming.calendar.length) {
      const desk = cm.uclRegistrationDesk(upcoming);
      if (desk.status === 'emergency') upcoming = reload(cm.submitUclList(upcoming, desk.suggested));
      upcoming = step(upcoming);
    }
    const settled = reload(upcoming);
    const results = cm.evalWorldUcl(settled);
    assert.ok(results.done);
    assert.deepEqual(results.nights.slice(0, past.nightsDone), past.nights.slice(0, past.nightsDone));
    const managed = Object.keys(settled.worldComps.ucl.mine ?? {}).map(Number);
    assert.ok(managed.every(n => n >= past.nightsDone));
    const remainingGames = results.nights.slice(past.nightsDone).filter(n => n.fixtures.some(f => [f.home, f.away].includes(target)));
    assert.equal(managed.length, remainingGames.length);
    if (target === 'Liverpool' && waitUntil === 11) assert.equal(managed[0], 11);
    assert.equal(submitted.uclRegistration.club, original.clubName);
    console.log('Move to', target, 'after', past.nightsDone, 'nights', fresh.phase, fresh.status, 'played', managed.length, 'winner', results.winner);
  } finally { Math.random = previous; }
}

// A single step can skip a non-participating cup night, play a league
// fixture and return its result. Count completed games from the table and
// independently check the home and away fixtures against the final field.
function checkLeague(state) {
  const context = state.clubName + ', season starting ' + cm.worldYear(state);
  const clubs = [...state.leagueClubs].sort();
  assert.deepEqual(state.table.map(r => r.club).sort(), clubs, context);
  assert.equal(new Set(clubs).size, clubs.length, context);
  const matches = state.calendar.filter(e => e.type === 'league')
    .map(e => cm.fixtureFor(state, e)).filter(Boolean);
  const rivals = clubs.filter(c => c !== state.clubName);
  assert.equal(matches.length, rivals.length * 2, context);
  for (const home of [true, false]) {
    assert.deepEqual(matches.filter(m => m.home === home).map(m => m.opponent).sort(), rivals, context);
  }
  for (const row of state.table) {
    assert.equal(row.w + row.d + row.l, matches.length, context + ', ' + row.club);
    assert.equal(row.pts, 3 * row.w + row.d, context + ', ' + row.club);
  }
  const total = key => state.table.reduce((sum, row) => sum + row[key], 0);
  assert.equal(total('w'), total('l'), context);
  assert.equal(total('d') % 2, 0, context);
  assert.equal(total('gf'), total('ga'), context);
  return matches.length;
}

// Carry each opening roster through actual games and transfers. No season
// counter edits, reconstructed players, fixture skips or fresh start in 2024.
async function longSummer(start, club) {
  let state = reload(await open(start, club, false, true));
  let domestic = 0;
  for (let year = start; year <= 2024; year++) {
    assert.equal(cm.worldYear(state), year);
    assert.equal(state.clubWorldCup2025, undefined);
    assert.equal(state.historicalWorldScoring, 1);
    assert.equal(state.historicalAcademyIds, 1);
    state = renew(state);
    while (state.week < state.calendar.length) {
      const d = cm.uclRegistrationDesk(state);
      if (d?.status === 'open' || d?.status === 'emergency') {
        state = reload(cm.submitUclList(state, d.suggested));
      }
      state = step(state);
    }
    const ended = reload(state);
    domestic += checkLeague(ended);
    const result = reload(cm.finishSeason(ended).state);
    if (year < 2024) assert.equal(result.clubWorldCup2025, undefined);
    else {
      const control = cm.finishSeason({ ...ended, historicalWorldScoring: undefined }).state;
      const { scorers, ...saved } = result.clubWorldCup2025;
      assert.ok(scorers);
      assert.deepEqual(control.clubWorldCup2025, saved);
      const { race, fixtures } = cm.summerScorers(result.clubWorldCup2025);
      assert.equal(fixtures.length, 63);
      for (const row of race.rows.filter(t => t.club === saved.club)) {
        assert.ok(ended.squad.some(p => p.name === row.name && p.position !== 'GK' && !p.injuryWeeks));
      }
      console.log('Historical summer', start, club, domestic, 'league games,', race.rows.length,
        'scorers,', race.unresolved, 'unknown,', JSON.stringify(scorers).length, 'characters');
    }
    state = reload(nextSummer(result));
    assert.deepEqual(state.clubWorldCup2025, result.clubWorldCup2025);
  }
  assert.equal(cm.worldYear(state), 2025);
}

const screens = [], summerScreens = [];
const realTime = Date.now, realRandom = Math.random;
try {
  Date.now = () => 1786302500000;
  // Keep the two original knockout comparisons on their original ID rules.
  // The long starts use the version for fresh saves. Running those FIRST
  // must no longer alter the next career's youth counter or qualification.
  const initialMadrid = process.argv.includes('--long') ? await toLeaguePhase('Real Madrid', false, true) : undefined;
  if (initialMadrid) {
    for (const [year, club] of [[2005, 'Chelsea'], [2010, 'Inter Milan'], [2015, 'PSG'], [2020, 'Bayern Munich']]) {
      await longSummer(year, club);
    }
  }
  let knockouts = 0;
  for (const club of ['Bayern Munich', 'Real Madrid']) {
    const s = await toLeaguePhase(club);
    assert.ok(cm.uclParticipant(s));
    screens.push([s, club === 'Bayern Munich' ? 320 : 1366]);
    knockouts += +register(s);
  }
  assert.equal(knockouts, 2);
  if (initialMadrid) {
    const laterMadrid = await toLeaguePhase('Real Madrid', false, true);
    assert.equal(laterMadrid.historicalAcademyIds, 1);
    assert.ok(initialMadrid.squad.some(p => p.id.startsWith('youth-')));
    for (const key of ['worldSeed', 'table', 'squad', 'worldComps', 'pairResults', 'history', 'budget', 'calendar']) {
      assert.deepEqual(laterMadrid[key], initialMadrid[key], 'Madrid after other saves, ' + key);
    }
    console.log('Madrid matched after other careers, four years of player IDs, results, finances and draws');
  }
  const watching = await toLeaguePhase('Everton');
  assert.equal(cm.uclParticipant(watching), false);
  assert.equal(cm.uclRegistrationDesk(watching), null);
  const legacy = await toLeaguePhase('Bayern Munich', true);
  assert.equal(cm.uclParticipant(legacy), true);
  assert.equal(cm.uclRegistrationDesk(legacy), null);
  assert.equal(legacy.squad.some(p => p.trainingHistory), false);
  const marked = screens[0][0];
  for (const key of ['table', 'calendar', 'worldSeed', 'worldComps', 'academy', 'cupBracket', 'pairResults', 'history']) {
    assert.deepEqual(legacy[key], marked[key], key);
  }
  const roster = s => s.squad.map(p => [p.id, p.name, p.age, p.rating, p.contractYears, p.fitness, p.morale]);
  assert.deepEqual(roster(legacy), roster(marked));
  console.log('Everton watching and Bayern qualified with no list prompt on a legacy save. Four seasons matched.');
  for (const night of [0, 1, 4, 7, 8, 10, 11, 12, 13]) changeClub(marked, night);
  // Take charge between the two legs of the round of 16.
  changeClub(marked, 10, 'Liverpool', 11);
} catch (error) {
  console.error(error.message.slice(0, 540), error.stack.split('\n').slice(-4).map(l => l.slice(0, 160)));
  process.exitCode = 1;
} finally {
  Date.now = realTime;
  Math.random = realRandom;
}
if (!process.exitCode && process.argv.includes('--browser')) await verifyBrowser([...screens, ...summerScreens]);

async function verifyBrowser(saves) {
  const { chromium } = await import('../lib/playwrightLoader.mjs');
  const { join } = await import('node:path');
  const origin = 'http://127.0.0.1:' + Number(process.env.PORT || 4173);
  const browser = await chromium.launch({ timeout: 150000 });
  try {
    for (const [state, width] of saves) {
      const career = cm.trimCareer(state);
      const context = await browser.newContext({ viewport: { width, height: 850 }, reducedMotion: 'reduce',
        hasTouch: width < 500, serviceWorkers: 'block', storageState: { cookies: [], origins: [{ origin, localStorage: [
          { name: 'cookie-consent', value: 'essential' }, { name: cm.SAVE_KEY, value: JSON.stringify(career) },
        ] }] } });
      await context.route('**/*', route => route.request().method() === 'GET' && new URL(route.request().url()).origin === origin
        ? route.continue() : route.abort());
      const page = await context.newPage();
      page.setDefaultTimeout(60000);
      const errors = [];
      page.on('pageerror', err => errors.push(String(err)));
      const read = () => page.evaluate(k => JSON.parse(localStorage.getItem(k)), cm.SAVE_KEY);
      const press = async node => {
        await node.waitFor();
        await node.evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
        if (width < 500) await node.tap(); else await node.press('Enter');
      };
      const resume = async () => {
        await page.goto(origin + '/club-manager', { waitUntil: 'domcontentloaded' });
        await press(page.getByTestId('cm-slot-1').getByRole('button', { name: 'Resume Career', exact: true }));
        await page.getByTestId('cm-show-slots').waitFor();
      };
      const europe = async () => {
        await press(page.locator('[data-cm-hub-tiles]').getByRole('button', { name: /\bCups\b/ }));
        await press(page.locator('[data-cm-world-tile="ucl"]'));
      };
      try {
        await resume();
        if (state.clubWorldCup2025) {
          await press(page.locator('[data-cm-hub-tiles]').getByRole('button', { name: /\bCups\b/ }));
          await press(page.locator('[data-cm-world-tile="cwc"]'));
          const card = page.locator('[data-cm-club-world-cup]');
          await press(card.getByText(/Cup scorers · 63 matches/));
          const select = card.getByRole('combobox', { name: 'Show scorers for' });
          assert.equal(await select.locator('option').count(), 33);
          await select.selectOption(state.clubName);
          const scores = cm.summerScorers(state.clubWorldCup2025);
          const leader = scores.race.rows.find(row => row.club === state.clubName);
          const name = card.getByText(leader.name, { exact: true }).first();
          await press(name.locator('xpath=ancestor::summary[1]'));
          const details = name.locator('xpath=ancestor::details[1]');
          await details.locator('li').first().waitFor();
          assert.equal(await details.locator('li').count(),
            scores.fixtures.filter(f => f.credits.some(c => c && c !== 'own-goal' && c.id === leader.id)).length);
          await details.evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
          assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
          if (process.env.SHOTS) await page.screenshot({ path: join(process.env.SHOTS, 'summer-scorers-' + width + '.png') });
          assert.deepEqual((await read()).clubWorldCup2025, state.clubWorldCup2025);
          assert.deepEqual(errors, []);
          console.log('Summer scoring list reopened', width, state.clubName, leader.goals);
          continue;
        }
        await europe();
        const list = page.getByRole('region', { name: 'European squad registration' });
        await press(list.getByRole('button', { name: /European squad list/ }));
        const desk = cm.uclRegistrationDesk(state);
        const ids = desk.suggested;
        const places = cm.uclRecordedPlaces(state, ids);
        const youth = cm.uclYouthPlaces(state, desk, ids);
        const a = list.locator('[data-historic-list]');
        assert.ok((await a.innerText()).includes('2024/25'));
        await press(list.getByText('Homegrown · ' + places.club + ' confirmed · ' + places.unknown + ' unknown'));
        await list.getByText('Recorded places · ' + places.limit + '/25', { exact: true }).waitFor();
        if (youth.length) {
          await list.getByText('Youth list · 1 extra place').waitFor();
          await list.getByText('Birth date used for registration · 2003-02-26').waitFor();
        }
        const box = list.getByRole('checkbox', { name: 'Use recorded limits' });
        if (width < 500) await box.tap(); else await box.press('Space');
        await list.getByText('Recorded limits on · ' + ids.length + '/' + places.limit + ' main places').waitFor();
        const confirm = list.getByRole('button', { name: 'Submit European squad' });
        assert.ok(await confirm.isDisabled());
        assert.equal((await read()).uclRegistration, undefined);
        await a.evaluate(el => el.scrollIntoView({ block: 'start', behavior: 'instant' }));
        assert.ok(await list.evaluate(el => el.scrollWidth <= el.clientWidth + 1));
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
        if (process.env.SHOTS) await page.screenshot({ path: join(process.env.SHOTS, 'uefa-list-' + width + '.png') });
        await press(list.getByRole('button', { name: 'Discard edits' }));
        assert.equal(await box.isChecked(), false);
        await press(confirm);
        await list.getByRole('button', { name: /Submitted/ }).waitFor();
        await resume();
        await europe();
        await press(list.getByRole('button', { name: /Submitted/ }));
        const saved = await read();
        assert.deepEqual(saved.uclRegistration.ids, ids);
        assert.deepEqual(saved.uclRegistration.youth ?? [], youth);
        assert.deepEqual(saved.squad.map(p => p.trainingHistory), state.squad.map(p => p.trainingHistory));
        assert.deepEqual(errors, []);
        console.log('Registration saved and resumed', width, state.clubName, ids.length, youth.length);
      } catch (error) {
        console.error(width, errors, (await page.locator('body').innerText()).slice(0, 1060));
        throw error;
      } finally { await context.close(); }
    }
  } finally { await browser.close(); }
}
