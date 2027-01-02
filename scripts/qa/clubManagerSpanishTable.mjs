// Run node scripts/qa/clubManagerSpanishTable.mjs [--browser] on a local build.
import assert from 'node:assert/strict';
import { build } from 'esbuild';

const { outputFiles } = await build({
  stdin: {
    resolveDir: process.cwd(), contents: `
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

async function open(year, name) {
  const era = 'era' + year;
  await cm.ensureEraRosters(era);
  Math.random = cm.keyedRng('spanish-table|' + year + '|' + name);
  const state = cm.startCareer(name, era, undefined, undefined, undefined, undefined, {
    historicalSpanishTable: 1, historicalGermanTier: 1, historicalGermanPyramid: 1, historicalGermanSeasons: 1, historicalMatchdayCover: 1,
    historicUclField: true, europeanSeasonRules: true, ...rules,
  });
  return cm.turnOnNoSack(kickoff(state));
}
// A reproducible set of home and away results for exploring close tables.
// Fixture generation is independent of the match engine, not a balance test.
function season(clubs, seed) {
  let x = seed;
  function goals() {
    x = (Math.imul(x, 1664525) + 1013904223) >>> 0;
    const p = x / 4294967296;
    return p < 0.25 ? 0 : p < 0.6 ? 1 : p < 0.85 ? 2 : p < 0.95 ? 3 : p < 0.99 ? 4 : 5;
  }
  const pairs = {};
  for (const a of clubs) for (const b of clubs) if (a !== b) pairs[a + '|' + b] = [goals(), goals()];
  return pairs;
}

function compute(clubs, games) {
  return clubs.map(club => {
    const row = { club, w: 0, d: 0, l: 0, gf: 0, ga: 0, pts: 0 };
    for (const rival of clubs) {
      if (club === rival) continue;
      for (const home of [true, false]) {
        const score = games[home ? club + '|' + rival : rival + '|' + club];
        const a = score[+!home], b = score[+home];
        row.gf += a;
        row.ga += b;
        row[a > b ? 'w' : b > a ? 'l' : 'd']++;
      }
    }
    row.pts = row.w * 3 + row.d;
    return row;
  });
}

function expected(table, games) {
  const order = [];
  const gd = r => r.gf - r.ga;
  // Start from the top remaining score. Split off one level at a time.
  function settle(teams) {
    if (teams.length < 2) { order.push(...teams); return; }
    const mini = compute(teams.map(t => t.club), games);
    for (const read of [r => r.pts, gd]) {
      const ranks = mini.map(read);
      if (Math.min(...ranks) === Math.max(...ranks)) continue;
      for (let score = Math.max(...ranks); score >= Math.min(...ranks); score--) {
        settle(teams.filter((_, i) => ranks[i] === score));
      }
      return;
    }
    order.push(...teams.slice().sort((a, b) => gd(b) - gd(a) || b.gf - a.gf || a.club.localeCompare(b.club)));
  }
  const points = [...new Set(table.map(row => row.pts))].sort((a, b) => b - a);
  for (const p of points) settle(table.filter(r => r.pts === p));
  return order;
}

async function many() {
  const state = await open(2010, 'Levante');
  const clubs = state.leagueClubs.slice().sort();
  const totals = { ties: 0, changed: 0, first: 0, fourth: 0 };
  for (let seed = 1; seed <= 2500; seed++) {
    const pairs = season(clubs, seed);
    const table = compute(clubs, pairs);
    const order = expected(table, pairs);
    const world = { ...state, pairResults: { laliga2010: pairs } };
    const results = cm.sortedWorldTable(world, 'laliga2010', table);
    const was = cm.sortedWorldTable({ ...world, historicalSpanishTable: undefined }, 'laliga2010', table);
    assert.deepEqual(results, order);
    if (table.some(c => table.filter(x => x.pts === c.pts).length >= 3)) totals.ties++;
    if (was.some((x, i) => x !== order[i])) totals.changed++;
    if (was[0] !== order[0]) totals.first++;
    if (was.slice(0, 4).some(x => !order.slice(0, 4).includes(x))) totals.fourth++;
  }
  assert.deepEqual(totals, { ties: 1628, changed: 196, first: 3, fourth: 11 });
  console.log('2,500 generated seasons, 950,000 scorelines', totals);
}

const screens = [];
async function checkBoundaries() {
  for (const [club, seed, finish, rival, width] of [
    ['Barcelona', 255, 1, 'Málaga', 320],
    ['Sevilla', 568, 4, 'Valencia', 1366],
  ]) {
    const s = reload(play(await open(2010, club)));
    assert.equal(s.week, s.calendar.length);
    const clubs = s.leagueClubs.slice().sort();
    const pairs = season(clubs, seed);
    const table = compute(clubs, pairs);
    const ranked = expected(table, pairs);
    const field = ranked.filter(t => t.pts === ranked[finish - 1].pts);
    assert.equal(field.length, 3);
    assert.equal(field[0].club, club);
    const meetings = compute(field.map(t => t.club), pairs);
    assert.deepEqual(meetings.map(t => t.pts), [7, 7, 3]);
    assert.deepEqual(compute([club, rival], pairs).map(t => t.pts), [4, 1]);
    // Exercise the actual season review with a complete controlled league.
    // Keep its cup and squad. Every table line agrees with its 38 matches.
    const full = reload({ ...s, table, pairResults: { ...s.pairResults, laliga2010: pairs } });
    assert.equal(full.historicalSpanishTable, 1);
    assert.deepEqual(cm.sortedLeagueTable(full), ranked);
    const old = reload({ ...full, historicalSpanishTable: undefined });
    const carried = cm.finishSeason(old);
    assert.equal(cm.sortedLeagueTable(old)[finish - 1].club, rival);
    assert.equal(carried.summary.position, finish + 1);
    assert.equal(carried.summary.qualifiedUcl, finish === 1);
    const complete = cm.finishSeason(full);
    assert.equal(complete.summary.position, finish);
    assert.equal(complete.summary.champion, ranked[0].club);
    assert.equal(complete.summary.qualifiedUcl, true);
    assert.equal(complete.summary.trophies.includes(cm.LEAGUE_TITLE_NAME), finish === 1);
    const sealed = reload(complete.state);
    assert.equal(sealed.pendingSummary.position, finish);
    const next = reload(nextSummer(sealed));
    assert.equal(next.season, 2);
    assert.equal(next.historicalSpanishTable, 1);
    assert.ok(next.uclGroup);
    assert.equal(next.history.at(-1).position, finish);
    assert.equal(next.trophies.filter(t => t.name === cm.LEAGUE_TITLE_NAME && t.season === 1).length, +(finish === 1));
    assert.deepEqual(next.pairResults.laliga2010 ?? {}, {});
    console.log('New and old', club, finish, carried.summary.position, 'record and next season checked');
    screens.push({ state: full, club, rival, width, points: field[0].pts });
  }
}

async function realSaves() {
  let campaigns = 0, matches = 0, ties = 0;
  for (const [year, club] of [[2005, 'Arsenal'], [2010, 'Levante'], [2015, 'Barcelona'], [2020, 'Real Madrid']]) {
    let s = reload(await open(year, club));
    const id = 'laliga' + year;
    for (let i = 0; i < 3; i++) {
      s = reload(play(s));
      assert.equal(s.week, s.calendar.length);
      assert.equal(s.historicalSpanishTable, 1);
      const own = cm.careerLeagueOf(s).id === id;
      const table = own ? s.table : s.world[id].table;
      const pairs = s.pairResults[id];
      const clubs = table.map(t => t.club);
      assert.equal(clubs.length, 20);
      assert.equal(Object.keys(pairs).length, 380);
      const details = compute(clubs, pairs);
      assert.deepEqual(table, details);
      const order = expected(details, pairs);
      const sorted = own ? cm.sortedLeagueTable(s) : cm.sortedWorldTable(s, id, table);
      assert.deepEqual(sorted, order);
      const finished = cm.finishSeason(s);
      if (own) {
        assert.equal(finished.summary.position, 1 + order.findIndex(t => t.club === club));
        assert.equal(finished.summary.champion, order[0].club);
      }
      campaigns++;
      matches += Object.keys(pairs).length;
      ties += order.filter((t, j) => t.pts === order[j - 1]?.pts && t.pts !== order[j - 2]?.pts).length;
      if (i < 2) s = reload(nextSummer(reload(finished.state)));
    }
  }
  assert.deepEqual([campaigns, matches], [12, 4560]);
  assert.ok(ties > 0);
  console.log('Engine seasons', { campaigns, matches, ties });
}

const realTime = Date.now, realRandom = Math.random;
try {
  Date.now = () => 1786302500000;
  await many();
  await checkBoundaries();
  await realSaves();
} catch (error) {
  console.error(error.message.slice(0, 540), error.stack.split('\n').slice(-4).map(l => l.slice(0, 160)));
  process.exitCode = 1;
} finally {
  Date.now = realTime;
  Math.random = realRandom;
}

if (!process.exitCode && process.argv.includes('--browser')) await inspect(screens);

async function inspect(games) {
  const { chromium } = await import('../lib/playwrightLoader.mjs');
  const { join } = await import('node:path');
  const origin = 'http://127.0.0.1:' + Number(process.env.PORT || 4173);
  const key = cm.SAVE_KEY;
  const browser = await chromium.launch({ timeout: 150000 });
  try {
    for (const { state, club, rival, width, points } of games) {
      const touch = width === 320;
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
        await press(page.getByRole('tab', { name: 'Table', exact: true }));
        const card = page.locator('[data-spanish-ties]');
        await press(card.locator(':scope > summary'));
        const heading = page.getByRole('heading', { name: '3 clubs on ' + points + ' points', exact: true });
        const level = card.locator(':scope > div').filter({ has: heading });
        await level.waitFor();
        assert.equal(await level.count(), 1);
        const reduced = level.locator('section').filter({ hasText: 'Only these clubs' });
        const two = reduced.getByRole('listitem');
        assert.equal(await two.count(), 2);
        assert.ok((await two.first().innerText()).includes(club));
        assert.ok((await two.first().innerText()).includes('4 pts · +1 GD'));
        assert.ok((await two.last().innerText()).includes(rival));
        assert.ok((await two.last().innerText()).includes('1 pt · -1 GD'));
        await press(level.getByText('Matches between these clubs', { exact: true }));
        const meetings = level.locator('details').getByRole('listitem');
        assert.equal(await meetings.count(), 6);
        const list = await meetings.allTextContents();
        for (const [home, away] of [[club, rival], [rival, club]]) {
          const score = state.pairResults.laliga2010[home + '|' + away];
          assert.ok(list.includes(home + ' ' + score.join('-') + ' ' + away));
        }
        await level.evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
        assert.ok(await level.evaluate(el => el.scrollWidth <= el.clientWidth + 1));
        if (process.env.SHOTS) await page.screenshot({ path: join(process.env.SHOTS, 'manager-tie-' + width + '.png') });
        const after = await read();
        assert.deepEqual(after.pairResults.laliga2010, state.pairResults.laliga2010);
        assert.deepEqual(after.table, state.table);
        assert.equal(after.week, state.week);
        assert.deepEqual(errors, []);
        console.log('League table', width, club, 'ahead of', rival);
      } catch (error) {
        console.error('Table problem', width, errors, (await page.locator('body').innerText()).slice(0, 750));
        throw error;
      } finally { await context.close(); }
    }
  } finally { await browser.close(); }
}
