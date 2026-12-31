// Play real seasons across both rule changes. Use a fixed clock and reload each summer.
import assert from 'node:assert/strict';
import { build } from 'esbuild';

const { outputFiles } = await build({
  stdin: { resolveDir: process.cwd(), contents: `
    export * from './src/lib/clubManager';
    export * from './src/lib/soccerEuropeanQualifying';
    export * from './src/lib/soccerEuropeanPoints';
    export { ensureEraRosters } from './src/lib/clubManagerEras';
    export { joinClubNow } from './src/lib/clubManagerCalendar';
    export { worldUclView } from './src/lib/clubManagerWorldView';
    export { isSoccerCareerSave } from './src/lib/soccerCareerSave';
    export { historicalGroupVisitors } from './src/lib/clubManagerEuropeanVisitors';
    export { turnOnNoSack } from './src/lib/clubManagerStart';
    export { keyedRng } from './src/lib/keyedRng';
  ` },
  platform: 'node', format: 'esm', bundle: true, write: false, logLevel: 'error',
});
const cm = await import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64'));

function reopen(state) {
  const raw = JSON.stringify(cm.trimCareer(state));
  const restored = cm.loadCareer(raw);
  assert.ok(restored);
  assert.deepEqual(restored.pendingSummary?.qualifyingPath, JSON.parse(raw).pendingSummary?.qualifyingPath);
  assert.deepEqual(restored.europeanPlayoff, JSON.parse(raw).europeanPlayoff);
  return restored;
}

let review;
const coverage = new Set();
function verifyGroups(state, old, tables, holder) {
  const year = cm.worldYear(state);
  const view = cm.worldUclView(state);
  const path = state.europeanPlayoff;
  const france = tables.find(t => cm.LEAGUE_NATIONS[t.league.id] === 'France').clubs;
  assert.equal(path?.club, france[2]);
  assert.equal(path.year, year);
  const field = view.clubs;
  assert.equal(new Set(field).size, 32);
  assert.equal(field.length, 32);
  assert.deepEqual([...field].sort(), [...state.uclField].sort());
  const simulated = cm.leaguePathView(path, true);
  const europa = cm.historicalEuropaWinner(year);
  const country = c => cm.uclClubCountry(state, c);
  const exempt = [holder, europa].filter(c => c && (year === 2021 || country(c) !== 'Russia'));
  const admitted = new Set([...exempt, ...simulated.winners]);
  for (const t of tables) {
    const nation = cm.LEAGUE_NATIONS[t.league.id];
    const seats = t.clubs === france ? 2 : 4;
    for (const club of t.clubs.slice(0, seats)) {
      if ([...admitted].filter(c => country(c) === nation).length < 5) admitted.add(club);
    }
  }
  for (const club of admitted) assert.ok(field.includes(club), year + ' missing ' + club);
  for (const club of [...cm.leaguePathVisitors(year), path.club]) {
    assert.equal(field.includes(club), admitted.has(club), year + ' route ' + club);
  }
  const known = new Set([...admitted, ...cm.historicalGroupVisitors(year, 1), ['Brøndby','Trabzonspor','AEK Athens'][year-2021]]);
  for (const club of field) {
    assert.ok(known.has(club), year + ' unexpected ' + club);
    assert.ok(field.filter(c => country(c) === country(club)).length <= 5);
  }
  for (const group of view.groups) {
    const nations = group.rows.map(t => country(t.club));
    assert.equal(new Set(nations).size, 4);
    assert.ok(nations.every(Boolean));
    if (nations.includes('Russia')) {
      assert.equal(year, 2021);
      assert.ok(!nations.includes('Ukraine'));
      coverage.add('Russia 2021');
    }
  }
  const earned = admitted.has(state.clubName);
  assert.equal(view.mode, earned ? 'in' : 'watching');
  if (state.clubName === old.clubName && !cm.leaguePathView(old.pendingSummary?.qualifyingPath ?? path).next) {
    assert.equal(old.pendingSummary.qualifiedUcl, earned);
  }
  if (!old.pendingSummary.qualifyingPath) assert.equal(old.pendingSummary.qualifiedUcl, admitted.has(old.clubName));
  coverage.add(view.mode);
  console.log(state.clubName, year, view.mode, 'holders', holder, europa, 'path', path.club, simulated.winners);
}

let reports = 0, pendingReports = 0, reopenedFinals = 0;
function verifyPoints(state, year, previous) {
  if (year < 2021 || year > 2023) return previous;
  const view = cm.worldUclView(state);
  const done = view.nightsDone;
  if (previous === done) return done;
  assert.equal(done, previous + 1);
  const ranking = cm.managerClubPoints(year, view);
  assert.equal(ranking?.length, 32, state.clubName + ' ' + year + ' night ' + done);
  const results = view.nights.slice(0, done).flatMap(n => n.fixtures);
  const pending = results.filter(f => f.homeGoals === null || f.awayGoals === null);
  for (const fx of pending) assert.equal(fx.homeGoals, fx.awayGoals);
  const known = results.length - pending.length;
  const bonus = 4 * 32 + (done >= 6 ? 5 * 16 : 0) + (done >= 8 ? 8 : 0)
    + (done >= 10 ? 4 : 0) + (done >= 12 ? 2 : 0);
  assert.equal(ranking.reduce((sum, row) => sum + row.games, 0), known * 2);
  assert.equal(ranking.reduce((sum, row) => sum + row.earned, 0), known * 2);
  assert.equal(ranking.reduce((sum, row) => sum + row.bonus, 0), bonus);
  assert.equal(ranking.filter(row => row.pending).length, 2 * pending.length);
  if (pending.length) {
    assert.ok([7, 9, 11].includes(done));
    pendingReports++;
  }
  if (done === 12) {
    const loaded = cm.worldUclView(reopen(state));
    assert.deepEqual(cm.managerClubPoints(year, loaded), ranking);
    assert.equal(ranking.filter(r => r.bonus === 12).length, 2);
    reopenedFinals++;
  }
  if (done === 13) {
    assert.equal(known, 125);
    assert.equal(ranking.reduce((sum, row) => sum + row.total, 0), 472);
    assert.equal(ranking.find(r => r.club === view.winner).games, 13);
  }
  reports++;
  return done;
}

let transfers = 0;
function changeJob(source, entrant) {
  const before = cm.worldUclView(source);
  const league = cm.ERA_LEAGUES[source.eraId].find(t => !t.clubs.includes(source.clubName) && t.euro
    && t.clubs.some(c => before.clubs.includes(c) === entrant));
  const club = league.clubs.find(c => before.clubs.includes(c) === entrant);
  const open = { club, league: league.id, tier: 3, season: source.season, week: source.week,
    matchesLeft: 0, roll: 0, status: 'accepted' };
  const next = cm.joinClubNow({ ...source, jobHunt: { open, cooldowns: [], sentSeason: source.season, sent: 1, summerMove: null } });
  assert.ok(next);
  const loaded = reopen(next);
  assert.equal(loaded.europeanAccess, 1);
  assert.deepEqual(loaded.europeanPlayoff, source.europeanPlayoff);
  const after = cm.worldUclView(loaded);
  assert.equal(after.mode, entrant ? 'in' : 'watching');
  assert.equal(after.nightsDone, 4);
  const scores = v => v.nights.slice(0,4).flatMap(n => n.fixtures.map(f => [f.home, f.away, f.homeGoals, f.awayGoals])).sort();
  assert.equal(scores(before).length, 64);
  assert.deepEqual(scores(after), scores(before));
  const tables = v => v.groups.map(g => [g.letter, g.rows.map(t => [t.club, t.w, t.d, t.l, t.gf, t.ga])]);
  assert.deepEqual(tables(after), tables(before));
  const year = cm.worldYear(source);
  assert.deepEqual(cm.managerClubPoints(year, after), cm.managerClubPoints(year, before));
  transfers++;
}

async function simulate(club, seed, start = 2020) {
  const era = 'era' + start;
  await cm.ensureEraRosters(era);
  Math.random = cm.keyedRng('31|' + seed);
  let state = cm.turnOnNoSack(cm.startCareer(club, era, undefined, undefined, undefined, undefined,
    { historicUclField: true, europeanSeasonRules: true, europeanAccess: 1 }));
  for (let year = start; year <= 2023; year++) {
    assert.equal(cm.worldYear(state), year);
    assert.equal(state.europeanAccess, 1);
    let moved = false;
    let checked = verifyPoints(state, year, -1);
    for (let i = 0; i < 160 && state.week < state.calendar.length; i++) {
      state = cm.playNextEntry(state, { skipHalftime: true, noCoach: true }).state;
      checked = verifyPoints(state, year, checked);
      if (year >= 2021 && !moved && (state.uclGroup?.matchday ?? cm.worldUclNightsDone(state)) === 4) {
        const seed = Math.random;
        try {
          Math.random = cm.keyedRng('new job|' + club + year);
          changeJob(structuredClone(state), true);
          changeJob(structuredClone(state), false);
        } finally { Math.random = seed; }
        moved = true;
      }
    }
    assert.equal(state.week, state.calendar.length);
    if (year >= 2021) {
      const view = cm.worldUclView(state);
      assert.ok(view.winner);
      assert.equal(view.winner, cm.uclHolderOf(state));
      assert.equal(view.nights.filter(n => n.stage === 'md').flatMap(n => n.fixtures).length, 96);
    }
    let old = reopen(cm.finishSeason(state).state);
    const tables = cm.finishedLeagueTables(old, l => !!l.euro);
    const holder = cm.uclHolderOf(old);
    if (year === 2020 && seed === 2) {
      assert.equal(old.pendingSummary.position, 3);
      assert.equal(old.pendingSummary.qualifiedUcl, false);
      assert.ok(old.pendingSummary.qualifyingPath);
      review = structuredClone(old);
      if (process.argv.includes('--browser')) return;
    }
    if (old.pendingSummary.qualifyingPath) {
      assert.equal(cm.playManagerQualifier({ ...old, sacked: true }, 0, 'attack'), null);
      const p = old.pendingSummary.qualifyingPath;
      const expired = { ...old, pendingSummary: { ...old.pendingSummary, qualifyingPath: { ...p, seed: p.seed + 1 } } };
      assert.equal(cm.playManagerQualifier(expired, 0, 'contain'), null);
      for (const [index, call] of ['contain','attack','balance','attack'].entries()) {
        const before = cm.leaguePathView(old.pendingSummary.qualifyingPath);
        if (!before.next) break;
        const next = cm.playManagerQualifier(old, index, call);
        assert.ok(next);
        assert.equal(cm.playManagerQualifier(next, index, call), null);
        assert.equal(old.pendingSummary.qualifyingPath.calls.length, index);
        old = reopen(next);
        assert.equal(old.pendingSummary.qualifiedUcl, cm.leaguePathView(old.pendingSummary.qualifyingPath).through);
      }
      assert.equal(cm.leaguePathView(old.pendingSummary.qualifyingPath).next, undefined);
      assert.equal(cm.playManagerQualifier(old, old.pendingSummary.qualifyingPath.calls.length, 'attack'), null);
    }
    state = reopen(cm.startNextSeason(old));
    if (year >= 2020 && year <= 2022) {
      verifyGroups(state, old, tables, holder);
      if (old.pendingSummary.qualifyingPath) assert.deepEqual(state.europeanPlayoff, old.pendingSummary.qualifyingPath);
    }
    if (year === 2023) {
      assert.equal(cm.worldUclView(state)?.clubs.length, 36);
      assert.equal(state.europeanPlayoff, undefined);
    }
  }
}

const original = Math.random, clock = Date.now;
try {
  Date.now = () => 1800000000000;
  await simulate('Lille', 2);
  if (!process.argv.includes('--browser')) {
    await simulate('Real Madrid', 3);
    await simulate('Everton', 4);
    await simulate('Lyon', 5, 2015);
    assert.deepEqual([...coverage].sort(), ['Russia 2021','in','watching']);
    assert.equal(transfers, 24);
    assert.equal(reports, 12 * 14);
    assert.equal(reopenedFinals, 12);
    assert.ok(pendingReports > 0);
    console.log({ reports, pendingReports, reopenedFinals });
    console.log(transfers, 'moves and', transfers * 64, 'preserved results');
  }
} finally { Math.random = original; Date.now = clock; }

async function checkBrowser() {
  const { chromium } = await import('../lib/playwrightLoader.mjs');
  const { engine, saves } = await import('./soccerBallotFixture.mjs');
  const browser = await chromium.launch({ timeout: 150000 });
  const origin = 'http://127.0.0.1:' + Number(process.env.PORT || 4173);
  const skills = { pace: 77, shooting: 78, passing: 79, dribbling: 78, defending: 79, physical: 78, reflexes: 77 };
  const clubs = engine.FALLBACK_CLUBS;
  const start = engine.initCareer('Elise Pierre', 'France', 'ST', '2020s', skills, 78, 2020, clubs, null, 90);
  const club = clubs.find(team => team.name === 'Lille');
  assert.ok(club);
  const signed = engine.acceptOffer(start, { club, contractYears: 5, wage: 30000, transferFee: 0 });
  const player = { ...signed, phase: 'playing', age: 23, rival: null, europeanAccess: 1, historicalLeagueFields: 1,
    seasons: [{ type: 'playing', year: 2020, club: 'Lille', clubCountry: 'France', clubTier: club.tier, leagueTitle: false,
      cleanSheets: 0, yellowCards: 2, redCards: 0, domesticCup: false, championsLeague: false, worldCup: false,
      intApps: 0, intGoals: 0, intAssists: 0, intRating: 0, tournament: null, tournamentResult: null, ballonDor: false, ballonDorRank: null,
      apps: 40, leagueApps: 30, goals: 12, assists: 7, age: 22, rating: 7.1, leagueSize: 20, leagueFinish: 3 }] };
  try {
    assert.ok(cm.isSoccerCareerSave(player));
    for (const width of [320, 1366]) for (const manager of [false, true]) {
      const key = manager ? cm.SAVE_KEY : 'soccerCareerSave';
      const route = manager ? '/club-manager' : '/soccer-career';
      const raw = manager ? JSON.stringify(cm.trimCareer(review)) : saves.serializeSoccerCareerSave(player, 1);
      const context = await browser.newContext({ viewport: { width, height: 850 }, reducedMotion: 'reduce',
        hasTouch: width < 500, serviceWorkers: 'block', storageState: { cookies: [], origins: [{ origin, localStorage: [
          { name: 'cookie-consent', value: 'essential' }, { name: 'seasonCentre:help', value: '1' }, { name: key, value: raw },
        ] }] } });
      await context.route('**/*', r => r.request().method() === 'GET' && new URL(r.request().url()).origin === origin
        ? r.continue() : r.abort());
      const page = await context.newPage();
      page.setDefaultTimeout(45000);
      const errors = [];
      page.on('pageerror', e => errors.push(String(e)));
      const section = page.getByRole('region', { name: 'Champions League qualifying' });
      const press = async node => {
        await node.waitFor();
        await node.evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
        if (width < 500) await node.tap(); else await node.press('Enter');
      };
      const resume = async () => {
        await page.goto(origin + route, { waitUntil: 'domcontentloaded' });
        const slot = manager ? page.getByTestId('cm-slot-1').getByRole('button', { name: 'Resume Career', exact: true })
          : page.getByRole('link', { name: 'Resume slot 1' });
        // A single active playing career can open directly on its dashboard.
        await slot.or(section).first().waitFor();
        if (!await section.isVisible()) await press(slot);
        await section.waitFor();
        assert.ok(await section.evaluate(el => el.scrollWidth <= el.clientWidth + 1));
      };
      const read = async () => {
        const saved = await page.evaluate(k => localStorage.getItem(k), key);
        return manager ? JSON.parse(saved) : saves.parseSoccerCareerSave(saved);
      };
      const savedPath = async () => {
        const state = await read();
        return manager ? state.pendingSummary.qualifyingPath : state.qualifyingPath;
      };
      try {
        await resume();
        const calls = ['contain','attack','balance','attack'];
        let path;
        for (const [index, tactic] of ['Stay compact','Push forward','Balanced','Push forward'].entries()) {
          const play = section.getByRole('button', { name: 'Play leg ' + (index % 2 + 1) });
          assert.ok(await play.isDisabled());
          await press(section.getByRole('button', { name: tactic }));
          const previous = await page.evaluate(k => localStorage.getItem(k), key);
          await press(play);
          await page.waitForFunction(([k, old]) => localStorage.getItem(k) !== old, [key, previous]);
          path = await savedPath();
          assert.deepEqual(path.calls, calls.slice(0, index + 1));
          const decided = cm.leaguePathView(path);
          if (index === 0) {
            const first = decided.rounds[0].flatMap(t => t.legs).find(l => l.call);
            assert.equal(first.away, 'Lille');
            await resume();
            assert.deepEqual(await savedPath(), path);
            await section.getByText('Home to Sparta Prague').waitFor();
            await section.getByText(first.goals.join(' - '), { exact: true }).waitFor();
          }
          if (!decided.next) break;
        }
        const decided = cm.leaguePathView(path);
        await section.getByText('Into the groups · ' + decided.winners.join(' and ')).waitFor();
        await press(section.getByText('League Path draw', { exact: true }));
        assert.ok(await section.evaluate(el => el.scrollWidth <= el.clientWidth + 1));
        assert.deepEqual(await savedPath(), path);
        if (manager) {
          // A real review may require decisions on contracts before the manager can continue.
          const contracts = page.locator('[data-cm-deals-rest]');
          if (await contracts.count() && await contracts.isEnabled()) {
            await press(contracts);
            await page.locator('[data-cm-deals-open]').filter({ hasText: 'Every deal has an answer.' }).waitFor();
            assert.deepEqual(await savedPath(), path);
          }
          await press(page.getByRole('button', { name: /Continue to Season 2/ }).first());
          await page.waitForFunction(k => JSON.parse(localStorage.getItem(k)).season === 2, key);
          await page.getByTestId('cm-show-slots').waitFor();
          await press(page.locator('[data-cm-hub-tiles]').getByRole('button', { name: /\bCups\b/ }));
          await press(page.locator('[data-cm-world-tile="ucl"]'));
          await section.getByText('Into the groups · ' + decided.winners.join(' and ')).waitFor();
          const next = await read();
          assert.deepEqual(next.europeanPlayoff, path);
          for (const name of decided.winners) assert.ok(next.uclField.includes(name));
          assert.equal(next.uclField.includes('Lille'), decided.through);
          const summary = page.locator('summary').filter({ hasText: 'Club coefficient points' });
          await press(summary);
          const selector = page.getByLabel('Check a club');
          assert.equal(await selector.locator('option').count(), 32);
          await selector.selectOption(decided.winners[1]);
          const points = summary.locator('..');
          await points.getByText('4 pts', { exact: true }).waitFor();
          assert.ok(await points.evaluate(el => el.scrollWidth <= el.clientWidth + 1));
          assert.deepEqual((await read()).europeanPlayoff, path);
          assert.deepEqual((await read()).uclField, next.uclField);
        } else {
          // Complete a copy through the season engine, then open the resulting
          // report in the same isolated browser profile. Never touch live slots.
          assert.equal(decided.through, true);
          const saved = await read();
          const random = Math.random;
          let result;
          try {
            Math.random = cm.keyedRng('player coefficient report');
            const played = engine.advanceProSeason(saved, clubs);
            const afterNews = played.phase === 'newspaper' ? engine.dismissNewspaper(played) : played;
            result = engine.dismissSummary(afterNews, clubs);
          } finally { Math.random = random; }
          const report = cm.playerClubPoints(result.lastUCLResult);
          assert.ok(report);
          assert.ok(cm.isSoccerCareerSave(result));
          assert.deepEqual(result.lastUCLResult.qualifying, path);
          await page.goto('about:blank');
          await context.addInitScript(({ k, data }) => {
            if (location.pathname === '/soccer-career') localStorage.setItem(k, data);
          }, { k: key, data: saves.serializeSoccerCareerSave(result, 1) });
          await page.goto(origin + route, { waitUntil: 'domcontentloaded' });
          const slot = page.getByRole('link', { name: 'Resume slot 1' });
          const summary = page.locator('summary').filter({ hasText: 'Club coefficient points' });
          await slot.or(summary).first().waitFor();
          if (!await summary.isVisible()) await press(slot);
          await press(summary);
          const points = summary.locator('..');
          await points.getByText(report.total + ' pts', { exact: true }).waitFor();
          assert.ok(await points.evaluate(el => el.scrollWidth <= el.clientWidth + 1));
          assert.deepEqual(cm.playerClubPoints((await read()).lastUCLResult), report);
        }
        assert.deepEqual(errors, []);
        console.log('Qualifying', route, width, 'saved', path.calls, 'winners', decided.winners);
      } catch (e) {
        console.error(route, width, errors, (await page.locator('body').innerText()).slice(0, 850));
        throw e;
      } finally { await context.close(); }
    }
  } finally { await browser.close(); }
}
if (process.argv.includes('--browser')) await checkBrowser();
