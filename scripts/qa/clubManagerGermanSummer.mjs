// The first summer in a historical German managerial save. Keep the
// unmarked control after any change to the rules for new careers.
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { checkEntrants } from './clubManagerGermanEntrants.mjs';

const { outputFiles } = await build({
  stdin: { resolveDir: process.cwd(), contents: `
    export * from './src/lib/clubManager';
    export { germanDivisionClock } from './src/lib/clubManagerGermanClock';
    export { germanDivisionAt } from './src/lib/clubManagerGermanDivision';
    export { germanDivisionSquad } from './src/lib/clubManagerGermanRoster';
    export { ensureEraRosters, eraUpliftRating, eraTop } from './src/lib/clubManagerEras';
    export { worldRosterView } from './src/lib/clubManagerWorldRoster';
    export { historicalOpponentSquad } from './src/lib/clubManagerEraMatchday';
    export { ERA_RATING_AGE_SHIFT, readInWorld } from './src/lib/cmAgeRead';
    export { recordedGermanPlayoff } from './src/lib/soccerBundesligaPlayoff';
    export { germanLedgerName, germanSecondTierRecord } from './src/lib/soccerGermanSecondTier';
    export { turnOnNoSack } from './src/lib/clubManagerStart';
    export { keyedRng } from './src/lib/keyedRng';
  ` },
  platform: 'node', format: 'esm', bundle: true, write: false, logLevel: 'error',
});
const cm = await import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64'));

const ledger = JSON.parse(readFileSync('scripts/data/leagueSeasons/bundesliga.json', 'utf8'));
const field = year => ledger.seasons.find(s => s.startYear === year).clubs.map(c => c.canon || c.printed.at(-1));
const labels = new Map([
  ['Borussia Dortmund', 'Dortmund'], ['Hertha BSC', 'Hertha Berlin'], ['Bayer Leverkusen', 'Leverkusen'],
  ['Eintracht Frankfurt', 'Frankfurt'], ['Nürnberg', 'Nurnberg'], ['Duisburg', 'MSV Duisburg'],
  ['Köln', 'Koln'], ['RB Leipzig', 'Leipzig'], ['Ingolstadt', 'FC Ingolstadt 04'],
]);
function reopen(state) {
  const raw = JSON.stringify(cm.trimCareer(state));
  const restored = cm.loadCareer(raw);
  assert.ok(restored);
  assert.deepEqual(restored.calendar, JSON.parse(raw).calendar);
  assert.deepEqual(restored.table, JSON.parse(raw).table);
  return restored;
}
const own = 'Bayern Munich';
const now = Date.now, rng = Math.random;
const alias = name => labels.get(name) ?? name;
async function checkBrowser(state, year, runIn, next) {
  const { chromium } = await import('../lib/playwrightLoader.mjs');
  const origin = 'http://127.0.0.1:' + Number(process.env.PORT || 4173);
  const browser = await chromium.launch({ timeout: 150000 });
  const key = cm.SAVE_KEY;
  const raw = JSON.stringify(cm.trimCareer(state));
  const name = year === 2020 ? 'Arminia Bielefeld' : 'Darmstadt';
  const players = cm.oppRosterFor(state, name).filter(p => p.matchdayCover === 1);
  assert.ok(players.length > 0);
  try {
    for (const width of [320, 1366]) {
      const context = await browser.newContext({ viewport: { width, height: 860 }, hasTouch: width === 320,
        serviceWorkers: 'block', reducedMotion: 'reduce', storageState: { cookies: [], origins: [{ origin, localStorage: [
          { name: 'dukb-theme', value: width === 320 ? 'dark' : 'light' },
          { name: key, value: raw }, { name: 'cookie-consent', value: 'essential' },
        ] }] } });
      try {
        await context.route('**/*', r => new URL(r.request().url()).origin === origin && r.request().method() === 'GET'
          ? r.continue() : r.abort());
        const page = await context.newPage();
        page.setDefaultTimeout(90000);
        const errors = [];
        page.on('pageerror', error => errors.push(String(error)));
        const read = () => page.evaluate(k => localStorage.getItem(k), key);
        const press = async node => {
          await node.waitFor();
          await node.evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
          if (width === 320) await node.tap(); else await node.press('Enter');
        };
        const tab = page.getByRole('tab', { name: 'Table', exact: true });
        const card = page.getByRole('region', { name: 'Historical league rules' });
        try {
          await page.goto(origin + '/club-manager', { waitUntil: 'domcontentloaded' });
          await press(page.getByTestId('cm-slot-1').getByRole('button', { name: 'Resume Career', exact: true }));
          await tab.waitFor();
          const loaded = await read();
          assert.equal(JSON.parse(loaded).historicalMatchdayCover, 1);
          await press(tab);
          await card.waitFor();
          assert.equal(JSON.parse(loaded).historicalGermanTier, 1);
          const toggle = card.locator('[data-german-division] > summary');
          const division = card.getByRole('region', { name: 'Simulated second division' });
          const board = division.getByRole('table', { name: 'Second division live standings' });
          await press(toggle);
          await board.waitFor();
          assert.match(await division.innerText(), /No results yet/);
          assert.equal(await board.getByRole('button').count(), 18);
          assert.ok(await division.evaluate(el => el.scrollWidth <= el.clientWidth + 1));
          await press(toggle);
          assert.equal(await read(), loaded);
          await press(card.getByText('Matchday call-ups', { exact: true }));
          await press(card.getByText(name + ' · ' + players.length, { exact: true }));
          const list = card.getByRole('list', { name: name + ' academy call-ups' });
          await list.waitFor();
          assert.equal(await list.locator('li').count(), players.length);
          const names = await list.innerText();
          for (const p of players) assert.ok(names.includes(p.n) && names.includes(p.r + ' OVR'));
          assert.ok(await card.evaluate(el => el.scrollWidth <= el.clientWidth + 1));
          assert.equal(await read(), loaded);
          assert.deepEqual(errors, []);
          if (process.env.SHOTS) await card.screenshot({ path: process.env.SHOTS + '/callups-' + year + '-' + width + '.png' });
          const intake = card.locator('[data-german-intake="' + year + '"]');
          await press(intake.locator('summary'));
          assert.match(await intake.innerText(), year === 2015 ? /59 pts/ : /68 pts/);
          await press(intake.getByRole('button', { name, exact: true }));
          const details = page.locator('[data-matchday-cover="' + players.length + '"]');
          await details.waitFor();
          const registered = cm.worldRosterFor(state, name).length;
          await page.getByText('Squad (' + registered + ' on the books)', { exact: true }).waitFor();
          assert.ok(await details.evaluate(el => el.scrollWidth <= el.clientWidth + 1));
          assert.equal(await read(), loaded);
          assert.deepEqual(errors, []);
          console.log('Matchday cover', name, width, players.length, 'verified, stored save unchanged');
          const rawRunIn = JSON.stringify(cm.trimCareer(runIn));
          // Allow the original slot's pagehide write to finish before seeding
          // a different test fixture. The game must never write over this setup.
          const blank = origin + '/__historical_save_setup__';
          await page.route(blank, route => route.fulfill({ contentType: 'text/html', body: '<!doctype html>' }));
          await page.goto(blank);
          await page.evaluate(([k, value]) => localStorage.setItem(k, value), [key, rawRunIn]);
          assert.equal(await read(), rawRunIn);
          await page.goto(origin + '/club-manager', { waitUntil: 'domcontentloaded' });
          await press(page.getByTestId('cm-slot-1').getByRole('button', { name: 'Resume Career', exact: true }));
          await tab.waitFor();
          const second = await read();
          assert.equal(JSON.parse(second).week, runIn.week);
          await press(tab);
          await press(toggle);
          await board.waitFor();
          const data = cm.germanDivisionAt(year, runIn.worldSeed, 29);
          const standings = board.locator('tbody tr');
          assert.equal(await standings.count(), 18);
          for (const [index, t] of data.table.entries()) {
            const row = (await standings.nth(index).innerText()).replace(/\s+/g, '');
            assert.equal(row, [index + 1, t.club, [t.w, t.d, t.l].join('-'), t.gf + '-' + t.ga, t.pts].join('').replace(/\s+/g, ''));
          }
          const club = data.table.at(-1).club;
          const team = division.getByLabel('Follow a club');
          const round = division.getByLabel('Results by round');
          await press(board.getByRole('button').last());
          assert.equal(await team.inputValue(), club);
          assert.equal(await round.inputValue(), '29');
          assert.equal(await round.locator('option').count(), 29);
          const verifyRound = async n => {
            const fixture = data.reports[n - 1].find(g => g.home === club || g.away === club);
            const score = [fixture.home, fixture.hg + '-' + fixture.ag, fixture.away].join(' ');
            assert.equal(await division.locator('[data-division-score]').innerText(), score);
            for (const goal of fixture.goals) {
              const item = goal.minute + '′ ' + goal.name + ' · ' + goal.club;
              assert.ok((await division.innerText()).includes(item));
            }
            return fixture;
          };
          await verifyRound(29);
          await round.selectOption('2');
          const fixture = await verifyRound(2);
          const results = division.getByText('All nine results · Round 2', { exact: true });
          await press(results);
          assert.equal(await results.locator('..').locator('p').count(), 9);
          await press(results);
          const squad = division.locator('summary').filter({ hasText: club + ' squad' });
          await press(squad);
          const xi = await division.getByRole('table', { name: club + ' squad' }).locator('[data-xi]').allInnerTexts();
          assert.equal(xi.length, 11);
          for (const p of fixture.home === club ? fixture.homeXI : fixture.awayXI) assert.ok(xi.some(line => line.includes(p)));
          assert.ok(await division.evaluate(el => el.scrollWidth <= el.clientWidth + 1));
          await press(squad);
          const verifySquad = async elapsed => {
            const label = elapsed ? 'Squad changes' : 'Squad values';
            const view = division.locator('summary').filter({ hasText: label });
            await press(view);
            const values = division.getByRole('table', { name: club + ' player values' });
            await values.waitFor();
            const rows = values.locator('tbody tr');
            const current = cm.germanDivisionSquad(year, runIn.worldSeed, club, elapsed)
              .sort((a, b) => b.r - a.r || a.n.localeCompare(b.n));
            const displayed = await rows.evaluateAll(list => list.map(row => Array.from(row.cells, c => c.innerText)));
            assert.equal(displayed.length, current.length);
            for (const [i, p] of current.entries()) {
              const [name, age, rating, value] = displayed[i];
              assert.ok(name.includes(p.n.replace(/ \(Generated\)$/, '')));
              assert.equal(name.includes('Generated'), !!p.g);
              assert.equal(Number(age), p.a);
              assert.equal(Number(rating.split('\n')[0]), p.r);
              assert.equal(Number(value), p.v);
            }
            assert.ok(await division.evaluate(el => el.scrollWidth <= el.clientWidth + 1));
            if (elapsed && process.env.SHOTS) {
              await view.evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
              await page.screenshot({ path: process.env.SHOTS + '/growth-' + year + '-' + width + '.png' });
            }
            await press(view);
          };
          await verifySquad(0);
          const leaders = division.getByText('Top scorers', { exact: true });
          await press(leaders);
          assert.equal(await leaders.locator('..').locator('li').count(), 10);
          assert.ok(await division.evaluate(el => el.scrollWidth <= el.clientWidth + 1));
          await press(leaders);
          await toggle.evaluate(el => el.scrollIntoView({ block: 'start', behavior: 'instant' }));
          if (process.env.SHOTS) await page.screenshot({ path: process.env.SHOTS + '/second-' + year + '-' + width + '.png' });
          assert.equal(await read(), second);
          assert.deepEqual(errors, []);
          console.log('Division run-in', year, width, club, '18 rows, 29 rounds, 11 starters, 10 scorers, saved game unchanged');
          await page.goto(blank);
          const rawSummer = JSON.stringify(cm.trimCareer(next));
          await page.evaluate(([k, value]) => localStorage.setItem(k, value), [key, rawSummer]);
          assert.equal(await read(), rawSummer);
          await page.goto(origin + '/club-manager', { waitUntil: 'domcontentloaded' });
          await press(page.getByTestId('cm-slot-1').getByRole('button', { name: 'Resume Career', exact: true }));
          await tab.waitFor();
          const summer = await read();
          assert.equal(JSON.parse(summer).season, 2);
          await press(tab);
          await press(toggle);
          await board.waitFor();
          assert.equal(await round.locator('option').count(), 34);
          await team.selectOption(club);
          await round.selectOption('2');
          await verifyRound(2);
          await verifySquad(1);
          assert.equal(await read(), summer);
          assert.deepEqual(errors, []);
          console.log('After summer', year, width, club, 'archived report and new values checked');
        } catch (e) {
          console.error(width, errors, (await page.locator('body').innerText()).slice(0, 950));
          throw e;
        }
      } finally { await context.close(); }
    }
  } finally { await browser.close(); }
}

// Branch off a real run-in without changing the main career's draw order.
// Control only the application roll to exercise both board decisions.
function checkApplications(source, year, clubs, german) {
  const original = Math.random;
  try {
    const names = cm.applyTargets(source).map(t => t.club);
    assert.deepEqual(names.slice().sort(), [...clubs].filter(n => n !== own).sort());
    const target = german.clubs.filter(n => n !== own)
      .sort((a, b) => cm.worldRosterFor(source, a).length - cm.worldRosterFor(source, b).length)[0];
    for (const incoming of field(year + 1).filter(n => !field(year).includes(n))) {
      assert.ok(!names.map(alias).includes(incoming));
      assert.equal(cm.applyForJob(source, incoming), null);
    }
    for (const accepted of [false, true]) {
      const draws = cm.keyedRng('historic job|' + year);
      const input = [0.4, accepted ? 0.01 : 0.99];
      Math.random = () => input.shift() ?? draws();
      const sent = cm.applyForJob(source, target);
      assert.ok(sent, 'Blocked application to ' + target + ': ' + cm.jobApplyRefusal(source, target));
      assert.equal(input.length, 0);
      let job = reopen(sent);
      assert.equal(job.jobHunt.open.status, 'pending');
      for (let i = 0; i < 40 && job.week < job.calendar.length; i++) {
        job = cm.playNextEntry(job, { skipHalftime: true, noCoach: true }).state;
      }
      assert.equal(job.week, job.calendar.length);
      const { state, summary } = cm.finishSeason(job);
      assert.ok(summary.offers.every(o => clubs.has(o.club)));
      assert.equal(summary.offers.some(o => o.club === target), accepted);
      if (!accepted) continue;
      assert.equal(summary.offers[0].club, target);
      const next = reopen(cm.startNextSeason(reopen(state), target));
      assert.equal(next.clubName, target);
      assert.equal(next.historicalMatchdayCover, 1);
      assert.deepEqual(cm.germanDivisionClock(next), { year, seed: source.worldSeed, completed: 34, archive: true });
      assert.equal(cm.worldYear(next), year + 1);
      assert.deepEqual(next.leagueClubs.slice().sort(), german.clubs.slice().sort());
      assert.equal(next.calendar.filter(e => e.type === 'league').length, 34);
      assert.ok(next.squad.length >= 16);
      assert.equal(new Set(next.squad.map(p => p.id)).size, next.squad.length);
      // The incoming manager gets permanent academy players via ensureSquadCoverage.
      // They also use (Youth), but none may be an opponent's temporary call-up.
      const temporary = new Set(cm.oppRosterFor(job, target).filter(p => p.matchdayCover).map(p => p.n));
      assert.ok(next.squad.every(p => !temporary.has(p.name) && !p.matchdayCover));
      assert.ok(next.squad.filter(p => p.name.endsWith(' (Youth)')).every(p => p.isYouth && p.id.startsWith('youth-')));
      const before = new Set(cm.worldRosterFor(source, target).map(p => p.n));
      const returning = next.squad.filter(p => before.has(p.name)).length;
      assert.ok(returning > 0);
      const former = cm.leagueBookEleven(next, own);
      assert.equal(former.length, 11);
      const mine = cm.mySquadNames(next);
      assert.ok(former.every(p => !mine.has(p.n)));
      console.log(JSON.stringify({ year, target, applicants: names.length, returning, squad: next.squad.length }));
    }
  } finally {
    Math.random = original;
  }
}
async function audit(year, support) {
  const era = 'era' + year;
  await cm.ensureEraRosters(era);
  const divisions = cm.ERA_LEAGUES[era];
  const german = divisions.find(l => l.id === 'bundesliga' + year);
  const clubs = new Set(divisions.flatMap(l => l.clubs));
  assert.deepEqual(german.clubs.map(alias).sort(), field(year).sort());
  assert.ok(!divisions.some(l => l.name === '2. Bundesliga'));
  Math.random = cm.keyedRng('historic summer|' + year);
  let s = cm.turnOnNoSack(cm.startCareer(own, era, undefined, undefined, undefined, undefined, {
    historicUclField: true, europeanSeasonRules: true, bundesligaPlayoff: true,
    ...(support ? { historicalMatchdayCover: 1, historicalGermanTier: 1 } : {}),
  }));
  s = reopen(s);
  const opening = reopen(s);
  const seed = s.worldSeed;
  assert.deepEqual(cm.germanDivisionClock(s), support ? { year, seed, completed: 0, archive: false } : null);
  assert.equal(s.historicalMatchdayCover, support ? 1 : undefined);
  assert.equal(cm.worldYear(s), year);
  assert.equal(s.bundesligaPlayoffRules, undefined);
  assert.equal(s.calendar.filter(e => e.type === 'league').length, 34);
  let runIn;
  for (let n = 0; n < 160 && s.week < s.calendar.length; n++) {
    if (support && !runIn && cm.myLeagueMatchesLeft(s) === 5) runIn = reopen(s);
    s = cm.playNextEntry(s, { skipHalftime: true, noCoach: true }).state;
  }
  assert.equal(s.week, s.calendar.length);
  assert.deepEqual(cm.germanDivisionClock(s), support ? { year, seed, completed: 34, archive: false } : null);
  assert.equal(s.calendar.some(e => e.type === 'promotion'), false);
  const table = cm.sortedLeagueTable(s);
  assert.equal(table.length, 18);
  assert.ok(table.every(t => t.w + t.d + t.l === 34));
  const subset = table.slice(14, 18).map(t => t.club);
  const squad = (state, name) => name === own ? state.squad.map(p => p.id) : cm.worldRosterFor(state, name).map(p => p.n);
  const old = subset.map(name => squad(s, name));
  const owned = s.squad.map(p => p.id);
  assert.equal(new Set(owned).size, owned.length);
  assert.equal(cm.seasonFate(s), null);
  const { state, summary } = cm.finishSeason(s);
  const vacancies = (state.pendingVacancies ?? []).map(v => v.club);
  assert.ok(vacancies.every(name => german.clubs.includes(name) && name !== own));
  const jobs = summary.offers.map(o => o.club);
  assert.ok(jobs.every(name => clubs.has(name)));
  const next = reopen(cm.startNextSeason(state));
  assert.deepEqual(cm.germanDivisionClock(next), support ? { year, seed, completed: 34, archive: true } : null);
  assert.equal(cm.worldYear(next), year + 1);
  assert.deepEqual(next.leagueClubs.slice().sort(), german.clubs.slice().sort());
  assert.equal(next.calendar.filter(e => e.type === 'league').length, 34);
  if (process.argv.includes('--browser') && support && year >= 2015) {
    // Playwright generates its own IDs. Keep those draws off the career's stream.
    const sim = Math.random;
    Math.random = rng;
    try { await checkBrowser(opening, year, runIn, next); } finally { Math.random = sim; }
  }
  const future = field(year + 1);
  const arriving = future.filter(name => !field(year).includes(name));
  const missing = arriving.filter(name => !next.leagueClubs.map(alias).includes(name));
  const kept = subset.map((name, i) => {
    const roster = squad(next, name);
    const xi = cm.leagueBookEleven(next, name);
    const selected = cm.oppRosterFor(next, name);
    if (support) {
      assert.ok(selected.length >= 11);
      assert.equal(xi.length, 11);
      assert.equal(new Set(xi.map(p => p.n)).size, 11);
      assert.ok(xi.some(p => p.p === 'GK'));
    } else if (roster.length < 11) assert.equal(xi, null);
    return roster.filter(p => old[i].includes(p)).length;
  });
  const retained = next.squad.filter(p => owned.includes(p.id)).length;
  assert.ok(retained > 0);
  assert.equal(new Set(next.squad.map(p => p.id)).size, next.squad.length);
  const managed = cm.mySquadNames(next);
  for (const club of next.leagueClubs) if (club !== next.clubName) {
    const list = cm.oppRosterFor(next, club);
    assert.ok(list.every(p => !managed.has(p.n)));
  }
  if (support) {
    assert.ok(runIn);
    assert.deepEqual(cm.germanDivisionClock(runIn), { year, seed, completed: 29, archive: false });
    const board = cm.germanDivisionAt(year, next.worldSeed, 34);
    assert.deepEqual(board.reports.slice(0, 29), cm.germanDivisionAt(year, runIn.worldSeed, 29).reports);
    checkApplications(runIn, year, clubs, german);
    console.log(JSON.stringify(checkEntrants(cm, next, arriving)));
  }
  console.log(JSON.stringify({ year, support, subset, kept, retained, jobs, vacancies, missing,
    direct: cm.leagueRulesOf(german.id).drop, eligibleIncoming: arriving.filter(name => [...clubs].map(alias).includes(name)) }));
}
try {
  Date.now = () => 1800000000000;
  for (const year of [2005, 2010, 2015, 2020]) {
    await audit(year, false);
    await audit(year, true);
  }
} finally {
  Math.random = rng;
  Date.now = now;
}
