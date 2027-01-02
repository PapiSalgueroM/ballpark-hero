// Run node scripts/qa/clubManagerSpanishCalendar.mjs [--italy] [--browser [--offer [--abroad]] [--webkit]] on a local build.
import assert from 'node:assert/strict';
import { build } from 'esbuild';

const { outputFiles } = await build({
  stdin: {
    resolveDir: process.cwd(), contents: `
    export { CAREER_RULES } from './src/hooks/useClubManager';
    export { entryDatesOf, seasonDays } from './src/lib/clubManagerCalendar';
    export { germanOfferRecord } from './src/lib/clubManagerGermanAppointment';
    export { italianCalendar } from './src/lib/clubManagerItalianCalendar';
    export { spanishManagerGames } from './src/lib/clubManagerSpanishCalendar';
    export * from './src/lib/clubManager';
    export { openTrainingYear } from './src/lib/clubManagerTrainingHistory';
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
  return next;
}


const italy = process.argv.includes('--italy');
const prefix = italy ? 'seriea' : 'laliga';
const domestic = italy ? 'Inter Milan' : 'Barcelona';
const destination = italy ? 'AC Milan' : 'Real Madrid';
const awayCup = italy ? 'italianAwayCup' : 'spanishAwayCup';
const rounds = italy ? '[data-cm-italian-rounds]' : '[data-cm-spanish-rounds]';
const years = [2005, 2010, 2015, 2020];
function open(year, name) {
  Math.random = cm.keyedRng((italy ? 'Italian dates|' : 'Spanish dates|') + year + '|' + name);
  const state = cm.startCareer(name, 'era' + year, undefined, undefined, undefined, undefined, cm.CAREER_RULES);
  assert.ok(state.leagueClubs.includes(name));
  assert.equal(cm.myLeagueMatchesLeft(state), cm.leagueRounds(state.leagueClubs.length));
  return cm.turnOnNoSack(cm.openTrainingYear(cm.beginLeagueCoachSeason({ ...state, worldRatingSeason: 1 })));
}

const abroad = process.argv.includes('--abroad');
const jobs = ['Arsenal', 'Bayern Munich', 'Lyon', italy ? 'Real Madrid' : 'AC Milan'];
function offer(year) {
  let state = open(year, abroad ? jobs[years.indexOf(year)] : domestic);
  const next = () => { state = cm.playNextEntry(state, { skipHalftime: true }).state; };
  while (state.week < state.calendar.length && cm.myLeagueMatchesLeft(state) > 22) next();
  const prev = Math.random, rolls = [0.4, 0.001];
  try {
    Math.random = () => rolls.shift() ?? prev();
    state = cm.applyForJob(state, destination);
  } finally { Math.random = prev; }
  assert.equal(state?.jobHunt?.open?.status, 'pending');
  while (state.week < state.calendar.length && state.jobHunt.open?.status === 'pending') next();
  assert.equal(state.jobHunt.open?.status, 'accepted');
  return reload(state);
}

// Archive comparisons use the original round. The calendar and the
// browser use the day played, including postponed Serie A fixtures.
function kickoff(game) {
  return Date.parse(game.date + ' 00:00:00 UTC');
}

function checkClub(state, other) {
  const draw = italy ? cm.italianCalendar.games(state) : cm.spanishManagerGames(state);
  assert.equal(draw.length, 38);
  const weeks = state.calendar.flatMap((e, i) => e.type === 'league' ? [i] : []);
  const schedule = weeks.map(i => state.calendar[i]);
  assert.equal(schedule.length, 38);
  const order = draw.map((_, i) => i);
  if (state.editionDates || (italy ? state.italianDates?.fixtures : state.italianDates?.linked)) {
    order.sort((a, b) => kickoff(draw[a]) - kickoff(draw[b]));
    const dates = cm.entryDatesOf(state);
    for (const [i, week] of weeks.entries()) {
      const { y, m, d } = dates[week];
      assert.equal(Date.UTC(y, m - 1, d), kickoff(draw[order[i]]), state.clubName + ' week ' + week);
    }
  }
  assert.deepEqual(schedule.map(e => e.round), order);
  const byRound = new Map(schedule.map(e => [e.round, e]));
  for (let i = 0; i < 38; i++) {
    const { home, away } = draw[i];
    const match = cm.fixtureFor(state, byRound.get(i));
    assert.equal(match.opponent, home === state.clubName ? away : home);
    assert.equal(match.home, home === state.clubName);
    if (other) assert.deepEqual(cm.careerRoundPairs(state, i), cm.careerRoundPairs(other, i));
  }
  return draw;
}

function allClubs(year) {
  const original = open(year, domestic);
  const matches = original.calendar.filter(e => e.type === 'league').flatMap(e => cm.careerRoundPairs(original, e.round));
  assert.equal(new Set(matches.map(pair => pair.join('|'))).size, 380);
  const draws = new Map();
  for (const club of original.leagueClubs) {
    const s = reload(open(year, club));
    assert.equal(cm.careerFixtureCoverage(s)?.key, prefix + '-' + year + '-rounds-v1');
    draws.set(club, checkClub(s, original));
  }
  for (const [club, draw] of draws) {
    for (const [i, game] of draw.entries()) {
      const opponent = game.home === club ? game.away : game.home;
      assert.deepEqual(draws.get(opponent)[i], game);
    }
  }
  // The independent two-source audit compares dates and venues as each
  // manager actually sees them, not just the raw calendar asset.
  if (italy && process.argv.includes('--audit')) {
    console.log('MATCHDAYS', JSON.stringify([year, Object.fromEntries(draws)]));
  }
  console.log('FIELD', year, draws.size, 'saves,', matches.length, 'matches and', matches.length * 2, 'club views');
}

const now = Date.now;
const random = Math.random;
try {
  await cm.ensureAllEraRosters();
  Date.now = () => 1786302500000;
  if (process.argv.includes('--browser')) {
    await inspect(years.map((year, i) => {
      if (process.argv.includes('--offer')) return { state: offer(year), year, width: [320, 1366, 390, 1366][i] };
      let state = open(year, domestic);
      while (state.week < state.calendar.length && state.table.find(t => t.club === state.clubName).w
        + state.table.find(t => t.club === state.clubName).d + state.table.find(t => t.club === state.clubName).l < 2) {
        state = cm.playNextEntry(state, { skipHalftime: true }).state;
      }
      return { state: reload(state), year, width: [320, 1366, 390, 328][i] };
    }));
  } else {
    for (const year of years) allClubs(year);
  }
} catch (error) {
  console.error(error.message.slice(0, 480), error.stack.split('\n').slice(-6).map(line => line.slice(0, 146)));
  process.exitCode = 1;
} finally {
  Date.now = now;
  Math.random = random;
}

async function inspect(games) {
  const { chromium, webkit } = await import('../lib/playwrightLoader.mjs');
  const { join } = await import('node:path');
  const origin = 'http://127.0.0.1:' + Number(process.env.PORT || 4173);
  const key = cm.SAVE_KEY;
  const engine = process.argv.includes('--webkit') ? webkit : chromium;
  const browser = await engine.launch({ timeout: 150000,
    ...(engine === webkit && process.env.WEBKIT_PATH ? { executablePath: process.env.WEBKIT_PATH } : {}),
  });
  try {
    for (const { state, year, width } of games) {
      const touch = width < 600;
      const context = await browser.newContext({
        viewport: { width, height: 840 }, hasTouch: touch, reducedMotion: 'reduce',
        serviceWorkers: 'block', storageState: {
          cookies: [], origins: [{
            origin, localStorage: [
              { name: key, value: JSON.stringify(cm.trimCareer(state)) },
              { name: 'cookie-consent', value: 'essential' }, { name: 'seasonCentre:help', value: '1' },
            ]
          }]
        }
      });
      await context.route('**/*', r => new URL(r.request().url()).origin === origin && r.request().method() === 'GET'
        ? r.continue() : r.abort());
      const page = await context.newPage();
      page.setDefaultTimeout(60000);
      const errors = [];
      page.on('pageerror', err => errors.push(err.message));
      const read = () => page.evaluate(k => JSON.parse(localStorage.getItem(k)), key);
      const press = async node => {
        await node.waitFor();
        await node.evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
        if (touch) await node.tap(); else await node.press('Enter');
      };
      const resume = async (tab = page) => {
        await press(tab.getByTestId('cm-slot-1').getByRole('button', { name: 'Resume Career', exact: true }));
        await tab.getByTestId('cm-show-slots').waitFor();
      };
      try {
        await page.goto(origin + '/club-manager', { waitUntil: 'domcontentloaded' });
        await resume();
        const hub = page.locator('[data-cm-hub-tiles]');
        if (process.argv.includes('--offer')) {
          const name = state.jobHunt.open.club;
          const record = cm.germanOfferRecord(state, name);
          assert.equal(record.league, italy ? 'Serie A' : 'La Liga');
          const tile = hub.getByText(touch ? 'Inbox' : 'Manager', { exact: true });
          await press(tile.locator('xpath=ancestor::button[1]'));
          const preview = page.getByRole('region', { name: 'Season you’ll inherit' });
          const detail = await preview.innerText();
          assert.ok(detail.includes('#' + record.place + ' · ' + record.points + ' pts from ' + record.games + ' games'));
          assert.ok(detail.includes((italy ? 'Coppa Italia' : 'Copa del Rey') + ' · ' + record.cup));
          if (record.player) assert.ok(detail.includes(record.player.name));
          await preview.evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
          assert.ok(await preview.evaluate(el => el.scrollWidth <= el.clientWidth + 1 && el.getBoundingClientRect().right <= innerWidth + 1));
          if (process.env.SHOTS) await page.screenshot({ path: join(process.env.SHOTS, year + '-' + width + '-offer.png') });
          assert.equal((await read()).clubName, abroad ? jobs[years.indexOf(year)] : domestic);
          await press(page.getByRole('button', { name: 'Join ' + destination + ' now' }));
          await page.waitForFunction(([k, c]) => JSON.parse(localStorage.getItem(k))?.clubName === c, [key, name]);
          await page.reload({ waitUntil: 'domcontentloaded' });
          await resume();
          const saved = await read();
          assert.equal(saved.clubName, name);
          assert.equal(saved.jobHunt.open, null);
          assert.equal(saved.handover.played, record.games);
          assert.deepEqual(saved.pairResults, state.pairResults);
          if (abroad) {
            assert.equal(italy ? saved.historicalItalianCalendar : saved.historicalSpanishCalendar, 1);
            assert.deepEqual(saved.table, state.world[prefix + year].table);
            assert.deepEqual(saved.cupBracket, state[awayCup].bracket.map(t => ({ ...t, mine: [t.home, t.away].includes(name) })));
            assert.deepEqual(saved.domesticCupScorers, state[awayCup].scorers);
            assert.equal(saved[awayCup], undefined);
          } else {
            assert.deepEqual(saved.table, state.table);
            assert.deepEqual(saved.cupBracket, state.cupBracket.map(t => ({ ...t, mine: [t.home, t.away].includes(name) })));
            assert.deepEqual(saved.domesticCupScorers, state.domesticCupScorers);
          }
          assert.deepEqual(errors, []);
          console.log('INHERITED', engine.name(), year, width, record.games, record.points, record.cup);
          continue;
        }
        const show = async () => {
          await press(hub.getByRole('button', { name: /Calendar/ }));
          await press(page.locator(rounds + ' summary'));
        };
        await show();
        const box = page.locator(rounds);
        const rows = await box.locator('li button').allTextContents();
        const expected = checkClub(state);
        assert.equal(rows.length, 38);
        const chronology = state.calendar.filter(e => e.type === 'league').map(e => e.round);
        const order = state.editionDates ? Array.from({ length: 38 }, (_, i) => i) : chronology;
        assert.deepEqual(await box.locator('li button').evaluateAll(nodes =>
          nodes.map(node => Number(node.dataset.round) - 1)), order);
        for (const [i, row] of rows.entries()) {
          const game = expected[order[i]];
          const home = game.home === state.clubName;
          assert.ok(row.includes(home ? game.away : game.home));
          assert.ok(row.includes('Original date · ' + game.date));
          const match = chronology.indexOf(order[i]);
          assert.ok(match >= 0);
          assert.equal(row.includes('Up next'), match === 2);
          if (match < 2) {
            const [hg, ag] = state.pairResults[prefix + year][game.home + '|' + game.away];
            assert.ok(row.includes(home ? hg + '-' + ag : ag + '-' + hg));
          }
        }
        assert.equal(await box.locator('li button:disabled').count(), 0);
        await box.evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
        assert.ok(await box.evaluate(el => el.scrollWidth <= el.clientWidth + 1));
        const snap = async name => {
          if (process.env.SHOTS) await page.screenshot({ path: join(process.env.SHOTS, year + '-' + width + '-' + name + '.png') });
        };
        await snap('schedule');
        for (const venue of ['Home', 'Away', 'All']) {
          await press(box.getByRole('button', { name: venue, exact: true }));
          assert.equal(await box.locator('li button').count(), venue === 'All' ? 38 : 19);
          if (venue !== 'All') assert.ok((await box.locator('li button').allTextContents()).every(row => row.includes(venue)));
        }
        const strip = page.getByTestId('cm-calendar-day');
        for (const round of [1, 38]) {
          if (round === 38) await press(box.locator('summary'));
          const game = expected[round - 1];
          const opponent = game.home === state.clubName ? game.away : game.home;
          await press(box.locator('[data-round="' + round + '"]'));
          await strip.filter({ hasText: opponent }).waitFor();
          await page.waitForFunction(() => document.activeElement?.getAttribute('data-testid') === 'cm-calendar-day');
          assert.equal(await box.evaluate(el => el.open), false);
          await snap('round-' + round);
        }
        await page.reload({ waitUntil: 'domcontentloaded' });
        await resume();
        await show();
        assert.deepEqual(await box.locator('li button').allTextContents(), rows);
        const after = await read();
        assert.deepEqual(after.pairResults, state.pairResults);
        assert.deepEqual(after.table, state.table);
        assert.equal(after.week, state.week);
        assert.deepEqual(errors, []);
        console.log('CALENDAR', engine.name(), year, width, rows.length, 'rounds, both venues, played and future games, reload');
      } catch (error) {
        console.error('Calendar problem', width, errors, (await page.locator('body').innerText()).slice(0, 750));
        throw error;
      } finally { await context.close(); }
    }
  } finally { await browser.close(); }
}
