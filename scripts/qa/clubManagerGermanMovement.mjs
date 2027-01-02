import assert from 'node:assert/strict';
import { build } from 'esbuild';

const { outputFiles } = await build({
  stdin: { resolveDir: process.cwd(), contents: `
    export * from './src/lib/clubManager';
    export { keyedRng } from './src/lib/keyedRng';
    export { turnOnNoSack } from './src/lib/clubManagerStart';
    export { germanExchange } from './src/lib/clubManagerGermanMovement';
    export { germanChallengers } from './src/lib/clubManagerGermanMembership';
  ` },
  platform: 'node', format: 'esm', bundle: true, write: false, logLevel: 'error',
});
const cm = await import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64'));

function reload(state) {
  const raw = JSON.stringify(cm.trimCareer(state));
  const next = cm.loadCareer(raw);
  assert.ok(next, 'Unreadable season ' + state.season + ', week ' + state.week);
  assert.deepEqual(next.table, JSON.parse(raw).table);
  assert.deepEqual(next.leagueOverrides, JSON.parse(raw).leagueOverrides);
  assert.deepEqual(next.pairResults, JSON.parse(raw).pairResults);
  assert.deepEqual(next.bundesligaPlayoff, JSON.parse(raw).bundesligaPlayoff);
  return next;
}

async function start(year, club, seed, noSack) {
  const era = 'era' + year;
  await cm.ensureEraRosters(era);
  Math.random = cm.keyedRng(seed);
  const opening = cm.startCareer(club, era, undefined, undefined, undefined, undefined, {
    historicalGermanTier: 1, historicalGermanPyramid: 1, historicalMatchdayCover: 1,
    historicUclField: true, europeanSeasonRules: true,
  });
  assert.equal(opening.historicalGermanPyramid, 1);
  assert.equal(opening.leagueOverrides, undefined);
  return noSack ? cm.turnOnNoSack(opening) : opening;
}

function play(state, stop = () => false) {
  for (let n = 0; n < 180 && state.week < state.calendar.length && !state.sacked && !stop(state); n++) {
    state = cm.playNextEntry(state, { skipHalftime: true, noCoach: true }).state;
  }
  return state;
}

function checkField(state, year, changes) {
  const { top, second } = changes;
  const leagues = cm.worldLeagueDefs(state);
  const all = leagues.flatMap(l => l.clubs);
  assert.equal(new Set(all).size, 116);
  assert.equal(all.length, 116);
  const list = names => names.slice().sort();
  const clubs = id => leagues.find(l => l.id === id).clubs;
  const a = clubs('bundesliga' + year), b = clubs('zweite' + year);
  assert.deepEqual(list(a), list(top));
  assert.deepEqual(list(b), list(second));
  const startClubs = cm.ERA_LEAGUES['era' + year].find(l => l.id === 'bundesliga' + year).clubs;
  assert.deepEqual(list([...a, ...b]), list([...startClubs, ...cm.germanChallengers(year)]));
  assert.equal(state.calendar.filter(e => e.type === 'league').length, state.leagueClubs.length === 18 ? 34 : 38);
  assert.equal(cm.applyTargets(state).length, 115);
  const mine = cm.mySquadNames(state);
  for (const club of [...a, ...b]) if (state.clubName !== club) {
    const xi = cm.leagueBookEleven(state, club);
    assert.equal(xi?.length, 11, club);
    assert.equal(new Set(xi.map(p => p.n)).size, 11);
    assert.ok(xi.some(p => p.p === 'GK') && xi.every(p => !mine.has(p.n)));
  }
}

async function stay(year, club) {
  let state = await start(year, club, 'german-check|' + year + '|' + club, true);
  const seed = state.worldSeed;
  for (let season = 1; season <= 2; season++) {
    state = reload(play(reload(state)));
    assert.equal(state.week, state.calendar.length);
    const race = cm.historicGermanRace(state);
    assert.ok(race);
    const tie = state.bundesligaPlayoff?.tie;
    assert.equal(!!tie, year + season - 1 >= 2008);
    const change = cm.germanExchange(race, tie);
    assert.ok(change);
    if (season === 1) {
      assert.ok(change.down.includes(club));
      assert.equal(cm.seasonFate(state), 'down');
    }
    const after = reload(cm.startNextSeason(reload(cm.finishSeason(state).state)));
    assert.equal(after.clubName, club);
    assert.equal(after.worldSeed, seed);
    assert.equal(after.season, season + 1);
    checkField(after, year, change);
    const id = cm.careerLeagueOf(after).id;
    if (season === 1) assert.equal(id, 'zweite' + year);
    console.log(JSON.stringify({ year, club, season, place: cm.leaguePosition(state), next: id, up: change.up, down: change.down }));
    state = after;
  }
  const corrupt = JSON.parse(JSON.stringify(cm.trimCareer(state)));
  corrupt.leagueOverrides['zweite' + year][0] = corrupt.leagueOverrides['bundesliga' + year][0];
  assert.equal(cm.loadCareer(JSON.stringify(corrupt)), null);
}

async function inspectPlayoff(completed, after) {
  const { chromium } = await import('../lib/playwrightLoader.mjs');
  const origin = 'http://127.0.0.1:' + Number(process.env.PORT || 4173);
  const browser = await chromium.launch({ timeout: 150000 });
  const key = cm.SAVE_KEY;
  const tie = completed.bundesligaPlayoff.tie;
  const promoted = tie.away;
  assert.equal(tie.winner, promoted);
  try {
    for (const width of [320, 1366]) for (const state of [completed, after]) {
      const raw = JSON.stringify(cm.trimCareer(state));
      const context = await browser.newContext({ viewport: { width, height: 860 }, hasTouch: width === 320,
        serviceWorkers: 'block', reducedMotion: 'reduce', storageState: { cookies: [], origins: [{ origin, localStorage: [
          { name: 'dukb-theme', value: width === 320 ? 'dark' : 'light' },
          { name: key, value: raw }, { name: 'cookie-consent', value: 'essential' },
        ] }] } });
      try {
        await context.route('**/*', r => new URL(r.request().url()).origin === origin && r.request().method() === 'GET'
          ? r.continue() : r.abort());
        const page = await context.newPage();
        const read = () => page.evaluate(k => localStorage.getItem(k), key);
        page.setDefaultTimeout(60000);
        const errors = [];
        page.on('pageerror', error => errors.push(String(error)));
        const press = async node => {
          await node.waitFor();
          await node.evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
          if (width === 320) await node.tap(); else await node.press('Enter');
        };
        try {
          await page.goto(origin + '/club-manager', { waitUntil: 'domcontentloaded' });
          await press(page.getByTestId('cm-slot-1').getByRole('button', { name: 'Resume Career', exact: true }));
          const tab = page.getByRole('tab', { name: 'Table', exact: true });
          await tab.waitFor();
          const loaded = await read();
          assert.equal(JSON.parse(loaded).historicalGermanPyramid, 1);
          assert.equal(JSON.parse(loaded).season, state.season);
          await press(tab);
          const card = page.getByRole('region', { name: 'German promotion race' });
          await card.waitFor();
          const table = page.locator('[data-world-tables]');
          const snapshot = await card.innerText();
          assert.match(snapshot, /Away goals break a tie/);
          if (state === completed) {
            assert.ok(snapshot.includes(tie.home + ' ' + tie.leg1.homeGoals + '-' + tie.leg1.awayGoals + ' ' + tie.away));
            assert.ok(snapshot.includes(tie.away + ' ' + tie.leg2.awayGoals + '-' + tie.leg2.homeGoals + ' ' + tie.home));
            assert.ok(snapshot.includes(tie.away + ' win promotion'));
            assert.doesNotMatch(await table.innerText(), /stay in this division next season/);
          } else {
            assert.doesNotMatch(snapshot, /win promotion/);
            assert.equal(cm.careerLeagueOf(state).id, 'zweite2015');
            const browse = table.getByRole('button', { name: 'Browse leagues' });
            for (const [id, team] of [['bundesliga2015', promoted], ['zweite2015', state.clubName]]) {
              await press(browse);
              const germany = table.getByRole('region', { name: 'Germany' });
              assert.equal(await germany.locator('[data-world-league]').count(), 2);
              await press(germany.locator('[data-world-league="' + id + '"]'));
              await card.waitFor();
              assert.ok((await table.innerText()).includes(team));
              assert.equal(await table.locator('[data-club="' + team + '"]').count(), 1);
              const other = team === state.clubName ? promoted : state.clubName;
              assert.equal(await table.locator('[data-club="' + other + '"]').count(), 0);
            }
          }
          assert.ok(await card.evaluate(el => el.scrollWidth <= el.clientWidth + 1));
          await card.evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
          if (process.env.SHOTS) await page.screenshot({ path: process.env.SHOTS + '/playoff-' + state.season + '-' + width + '.png' });
          assert.equal(await read(), loaded);
          assert.deepEqual(errors, []);
          console.log('German playoff', width, state.season, state.clubName, 'unchanged save');
        } catch (e) {
          console.error(width, state.season, errors, (await page.locator('body').innerText()).slice(0, 1300));
          throw e;
        }
      } finally { await context.close(); }
    }
  } finally { await browser.close(); }
}

async function managePlayoff() {
  const club = 'Köln';
  let before = await start(2015, club, 'german-match|Köln|6', true);
  before = play(before, s => !!s.bundesligaPlayoff);
  assert.equal(cm.leaguePosition(before), 16);
  const legOne = before.calendar.findIndex(e => e.type === 'promotion');
  assert.ok(legOne >= before.week);
  while (before.week < legOne) {
    before = cm.playNextEntry(before, { skipHalftime: true, noCoach: true, untilWeek: legOne }).state;
  }
  assert.equal(before.week, legOne);
  assert.equal(before.bundesligaPlayoff.tie.leg1, undefined);
  const outcomes = { stayed: 0, relegated: 0, awayGoals: 0, penalties: 0 };
  let saved;
  for (let i = 0; i < 15; i++) {
    Math.random = cm.keyedRng('second-chance|' + i);
    let state = reload(before);
    for (const leg of [1, 2]) {
      assert.equal(state.calendar[state.week].round, leg);
      const half = cm.playNextEntry(state, { noCoach: true });
      assert.equal(half.kind, 'halftime');
      state = reload(cm.resumeMatch(reload(half.state)).state);
      if (leg === 1) {
        assert.equal(state.bundesligaPlayoff.tie.winner, null);
        assert.equal(cm.startNextSeason(state), state);
        assert.throws(() => cm.finishSeason(state));
      }
    }
    const tie = state.bundesligaPlayoff.tie;
    const next = reload(cm.startNextSeason(reload(cm.finishSeason(state).state)));
    const staying = tie.winner === club;
    assert.equal(cm.careerLeagueOf(next).id, staying ? 'bundesliga2015' : 'zweite2015');
    outcomes[staying ? 'stayed' : 'relegated']++;
    if (tie.byAwayGoals) outcomes.awayGoals++;
    if (tie.pens) outcomes.penalties++;
    if (!staying && tie.byAwayGoals) saved = { state, next };
  }
  assert.ok(Object.values(outcomes).every(n => n > 0));
  console.log('Two playable legs', outcomes);
  if (process.argv.includes('--browser')) {
    assert.ok(saved);
    Math.random = originalRandom;
    await inspectPlayoff(saved.state, saved.next);
  }
}

async function takeJobs() {
  const outcomes = { hired: [], dismissed: [] };
  for (const year of [2005, 2010, 2015, 2020]) {
    let state = await start(year, 'Bayern Munich', 'normal-career|' + year, false);
    state = play(state);
    assert.ok(!state.sacked);
    const race = cm.historicGermanRace(state);
    state = reload(cm.startNextSeason(reload(cm.finishSeason(state).state)));
    const second = 'zweite' + year;
    const jobs = cm.applyTargets(state);
    assert.equal(jobs.length, 115);
    assert.equal(jobs.find(o => o.club === race.up[0]).leagueId, 'bundesliga' + year);
    state = play(state, s => cm.myLeagueMatchesLeft(s) <= 5);
    if (state.sacked) {
      outcomes.dismissed.push(year);
      assert.ok(reload(state).sacked);
      continue;
    }
    const original = cm.ERA_LEAGUES['era' + year].flatMap(l => l.clubs);
    const chosen = jobs.find(o => o.leagueId === second && !original.includes(o.club) && !cm.jobApplyRefusal(state, o.club));
    assert.ok(chosen);
    // Keep normal dismissal rules. Control just the response timing and
    // board decision to exercise a successful application and handover.
    const rolls = [0.4, 0.01], prev = Math.random;
    Math.random = () => rolls.shift() ?? prev();
    const sent = cm.applyForJob(state, chosen.club);
    Math.random = prev;
    assert.equal(rolls.length, 0);
    assert.equal(sent?.jobHunt?.open?.status, 'pending');
    state = play(reload(sent));
    assert.ok(!state.sacked);
    const { state: closed, summary } = cm.finishSeason(state);
    assert.ok(summary.offers.some(o => o.club === chosen.club));
    const next = reload(cm.startNextSeason(reload(closed), chosen.club));
    assert.equal(next.clubName, chosen.club);
    assert.equal(next.season, 3);
    assert.ok(next.squad.length >= 16);
    assert.equal(new Set(next.squad.map(p => p.id)).size, next.squad.length);
    assert.ok(next.squad.some(p => !p.generated && !p.isYouth));
    const stepped = reload(cm.playNextEntry(next, { skipHalftime: true, noCoach: true }).state);
    assert.ok(stepped.week > next.week);
    outcomes.hired.push([year, chosen.club, cm.careerLeagueOf(next).id]);
  }
  assert.ok(outcomes.hired.length >= 3);
  console.log('Board outcomes', outcomes);
}

async function foreign() {
  for (const year of [2005, 2010, 2015, 2020]) {
    const club = 'Arsenal', era = 'era' + year;
    await cm.ensureEraRosters(era);
    Math.random = cm.keyedRng('German-abroad|' + year);
    let s = cm.turnOnNoSack(cm.startCareer(club, era, undefined, undefined, undefined, undefined, {
      historicalGermanTier: 1, historicalGermanPyramid: 1, historicalMatchdayCover: 1, historicUclField: true,
      europeanSeasonRules: true, europeanAccess: 2, europeanKnockoutRules: 1, europeanVisitorScorers: 1,
      marketFit: true, inSeasonRatings: true, worldRatingTiming: true,
    }));
    for (let i = 1; i <= 3; i++) {
      s = reload(play(s));
      const race = cm.historicGermanRace(s);
      assert.ok(race);
      const exchange = cm.germanExchange(race, s.bundesligaPlayoff?.tie);
      assert.ok(exchange);
      assert.equal(s.world['bundesliga' + year].round, 34);
      s = reload(cm.startNextSeason(reload(cm.finishSeason(s).state)));
      assert.equal(s.clubName, club);
      assert.equal(s.leagueClubs.length, 20);
      checkField(s, year, exchange);
    }
    console.log('Foreign club', year, club, 'three summers with simultaneous 38 and 34 round schedules');
  }
}

const originalRandom = Math.random, originalTime = Date.now;
try {
  Date.now = () => 1800000000000;
  if (!process.argv.includes('--browser')) {
    for (const [year, club] of [[2015, 'Darmstadt'], [2020, 'Arminia Bielefeld'], [2005, 'Duisburg'], [2010, 'St. Pauli']]) {
      await stay(year, club);
    }
    await takeJobs();
    await foreign();
  }
  await managePlayoff();
} finally {
  Date.now = originalTime;
  Math.random = originalRandom;
}
