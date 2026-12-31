// Deterministic campaigns through the Lisbon exception and the following delayed summer.
import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { createHash } from 'node:crypto';

// Recorded before visitor credits were added. These controls cover every score,
// the draw, champion, calendar, finances and the unmodified scorer book.
const controls = {
  'rotated Madrid': [
    '479596bfad33db554de85e9dd1cabace5cec4d9934ff35ca69700b899440a458',
    '9329e9403ac59823ceaa0fbc3049688b5a2fbf20d92bfeae96c3416124b3cfde', 309, 113,
  ],
  'Lyon legacy': [
    '7aed2b4dda7b96e113cbfc7a44d4767a8d007b8af1ef333623a3d983995d98c5',
    '60f7ba5db681e853dc9a7a4d028d0b2ba9f637a1a40dab1549c7769f08224b3a', 345, 112,
  ],
  'Madrid legacy': [
    '827a22045c3963467d18238fed719330eee347673d2377d39ce3849b873183af',
    'f6f5cb0ef8e252c2839fc62beaa9589d689b5451a5a15544282548e85a0a4071', 321, 111,
  ],
  'Lyon': [
    'bc1a1685be58c3aa80287e2a0c4d10289c531d59402a7a42eb059895d7d399e0',
    'f00db5e0b2645439e31b02d9161d3bb168e6ad11ec62dbdffb2c7547e4c1bd5d', 332, 111,
  ],
  'Madrid': [
    '04329b3d64758769af66b50d4d190b476d0748830b547e54d33b02e3819c4240',
    'f3379fb9e93410e0308ae0f9233dada9c29bf8db5177aa61bfe5df79213aee4a', 316, 114,
  ],
};
const visitors = process.argv.includes('--visitors');
const digest = value => createHash('sha256').update(JSON.stringify(value)).digest('hex');


const { outputFiles } = await build({
  stdin: { resolveDir: process.cwd(), contents: `
    export * from './src/lib/clubManager';
    export { EUROPEAN_STARTERS_2019 } from './src/data/clubManagerEuropeanStarters2019';
    export { initCareer, FALLBACK_CLUBS, simulateUCL } from './src/lib/soccerCareerEngine';
    export { isSoccerCareerSave } from './src/lib/soccerCareerSave';
    export { cupSeason } from './src/test/fixtures/soccerSeasonCompetitions1173';
    export * from './src/lib/soccerEuropeanQualifying';
    export { ensureEraRosters } from './src/lib/clubManagerEras';
    export { entryDatesOf, lateSummerWindowWeeks } from './src/lib/clubManagerCalendar';
    export { worldUclView } from './src/lib/clubManagerWorldView';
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


const era = 'era2015';
const rules = { historicUclField: true, europeanSeasonRules: true, europeanAccess: 2 };

function players(edition) {
  Math.random = cm.keyedRng('opening');
  const stats = { pace: 87, shooting: 88, passing: 89, dribbling: 89, defending: 72, physical: 84, reflexes: 61 };
  const start = cm.initCareer('Lisbon', 'France', 'ST', '2010s', stats, 88, 2018, cm.FALLBACK_CLUBS, null, 93, null, null, 'Lyon');
  const state = { ...start, phase: 'playing', currentClub: 'Lyon', currentClubTier: 1, currentLeague: 'Ligue 1',
    currentClubCountry: 'France', age: 23, europeanAccess: 2, historicalLeagueFields: 1, europeanKnockoutRules: edition,
    seasons: [{ ...cm.cupSeason, year: 2018, club: 'Lyon', clubCountry: 'France', leagueSize: 20, leagueFinish: 2 }] };
  let qf = 0, sf = 0, finals = 0, returns = 0;
  for (let i = 0; i < 200; i++) {
    const run = () => {
      Math.random = cm.keyedRng('Lisbon19|' + i);
      return cm.simulateUCL(state, { ...state.seasons[0], year: 2019 });
    };
    const result = run();
    assert.deepEqual(run(), result);
    const matches = result.matches;
    if (matches.some(m => m.round === 'QF')) qf++;
    if (matches.some(m => m.round === 'SF')) sf++;
    if (matches.some(m => m.round === 'Final')) {
      finals++;
      assert.equal(matches.length, edition ? 5 : 7);
    }
    returns += matches.filter(m => m.leg === 2 && ['QF','SF'].includes(m.round)).length;
    for (const round of new Set(matches.map(m => m.round))) {
      const tie = matches.filter(m => m.round === round);
      const single = round === 'Final' || (!!edition && (round === 'QF' || round === 'SF'));
      assert.equal(tie.length, single ? 1 : 2);
      if (single) {
        assert.equal(tie[0].leg, 1);
        assert.equal(tie[0].home, false);
        assert.notEqual(tie[0].decidedBy, 'awayGoals');
        assert.equal(tie[0].aggFor, tie[0].goalsFor);
        assert.equal(tie[0].aggAgainst, tie[0].goalsAgainst);
      }
    }
  }
  if (!edition) assert.deepEqual([qf,sf,finals,returns], [101,50,27,151]);
  else {
    assert.equal(qf, 101);
    assert.equal(returns, 0);
    assert.ok(finals > 0 && sf > finals && qf > sf);
  }
  console.log('Player', edition ?? 'legacy', { qf, sf, finals, returns });
}

function finished(state, edition, label) {
  const view = cm.worldUclView(state);
  const rounds = view.nights.filter(n => n.stage !== 'md');
  assert.equal(view.nights.length, edition ? 11 : 13);
  assert.equal(view.ties.length, 15);
  assert.equal(view.nightsDone, view.nights.length);
  assert.ok(view.winner);
  assert.equal(view.winner, cm.uclHolderOf(state));
  assert.equal(rounds.flatMap(n => n.fixtures).length, edition ? 23 : 29);
  for (const t of view.ties) {
    assert.equal(t.legs, t.round === 'F' || (edition && t.round !== 'R16') ? 1 : 2);
    if (t.legs === 1) {
      assert.equal(t.leg2, undefined);
      assert.ok(!t.byAwayGoals);
    }
  }
  const race = cm.championsLeagueScorerRace(state);
  assert.notEqual(race.status, 'unavailable');
  const goals = view.nights.flatMap(n => n.fixtures).reduce((sum, m) => {
    assert.ok(Number.isSafeInteger(m.homeGoals) && Number.isSafeInteger(m.awayGoals));
    return sum + m.homeGoals + m.awayGoals;
  }, 0);
  assert.equal(race.rows.reduce((n,p) => n + p.goals, race.unresolved + race.ownGoals), goals);
  const [fixtures, oldRace, total, missing] = controls[label];
  assert.equal(digest([view.nights, view.ties, view.winner, state.calendar, finances(state)]), fixtures);
  assert.equal(goals, total);
  const guestRows = race.rows.filter(row => row.id.startsWith('ucl:2019:'));
  if (visitors && edition) {
    assert.equal(state.europeanVisitorScorers, 1);
    assert.equal(race.unresolved, 0);
    assert.equal(guestRows.reduce((sum, p) => sum + p.goals, 0), missing);
    assert.equal(new Set(guestRows.map(row => row.id)).size, guestRows.length);
    assert.ok(guestRows.every(p => p.name && !p.generated && !p.name.includes(' No. ')));
    assert.ok(race.status === 'winner' || race.status === 'shared');
    for (const { name } of guestRows) {
      assert.ok(!state.squad.some(p => p.name === name));
      assert.ok(!state.goneNames?.includes(name));
    }
  } else {
    assert.equal(digest(race), oldRace);
    assert.equal(race.unresolved, missing);
    assert.equal(guestRows.length, 0);
  }
  if (race.status === 'undecided') assert.equal(race.leaders.length, 0);
  const restored = reopen(state);
  assert.deepEqual(cm.worldUclView(restored), view);
  assert.deepEqual(cm.championsLeagueScorerRace(restored), race);
  assert.deepEqual(restored.calendar, state.calendar);
  console.log(state.clubName, view.mode, edition ?? 'legacy', view.winner, { goals, own: race.ownGoals,
    unresolved: race.unresolved, award: race.status });
}

function dates(s) {
  const entries = cm.entryDatesOf(s);
  const lisbon = [[8,12],[8,18],[8,23]].map(([m,d]) => ({ y: 2020, m, d }));
  assert.deepEqual(entries.slice(-3), lisbon);
  assert.deepEqual(s.calendar.slice(-3).map(e => e.uclRound), ['QF','SF','F']);
  assert.ok(s.calendar.slice(-3).every(e => e.uclLeg === undefined));
  assert.deepEqual(s.calendar.filter(e => e.uclRound === 'R16').map(e => e.uclLeg), [1,2]);
  for (const day of entries.slice(0,-3)) assert.ok(day.y === 2019 || (day.y === 2020 && day.m < 8));
  assert.deepEqual(cm.entryDatesOf(reopen(s)), entries);
}

function finances(s) {
  const { homeGames = 0, tickets = 0, concessions = 0 } = s.books?.season ?? {};
  return { homeGames, tickets, concessions };
}

function checkUnavailable(before) {
  const stream = Math.random;
  try {
    const replay = (state) => {
      Math.random = cm.keyedRng('unavailable visitors');
      const { state: played } = cm.playNextEntry(state, { skipHalftime: true, noCoach: true });
      const view = cm.worldUclView(played);
      const race = cm.championsLeagueScorerRace(played);
      assert.equal(view.nightsDone, 1);
      assert.deepEqual(cm.championsLeagueScorerRace(reopen(played)), race);
      return { fixtures: view.nights[0].fixtures, race };
    };
    const active = replay(structuredClone(before));
    const scored = active.race.rows.filter(row => row.id.startsWith('ucl:2019:'));
    assert.ok(scored.length > 0);
    assert.equal(active.race.unresolved, 0);
    const absent = structuredClone(before);
    const names = [...cm.EUROPEAN_STARTERS_2019.values()].flat().map(([, name]) =>
      name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replaceAll("'", '').toUpperCase());
    absent.goneNames = [...(absent.goneNames ?? []), ...names];
    const without = replay(absent);
    assert.deepEqual(without.fixtures, active.fixtures);
    assert.equal(without.race.ownGoals, active.race.ownGoals);
    assert.equal(without.race.rows.filter(row => row.id.startsWith('ucl:2019:')).length, 0);
    assert.equal(without.race.unresolved, scored.reduce((sum, row) => sum + row.goals, 0));
    console.log('Excluded departed players', scored.length, 'missing goals', without.race.unresolved);
  } finally {
    Math.random = stream;
  }
}

async function campaign(club, seed, edition, rotate = false) {
  Math.random = cm.keyedRng(rotate ? 'LisbonStart|' + club : '31|' + seed);
  let s = cm.turnOnNoSack(cm.startCareer(club, era, undefined, undefined, undefined, undefined,
    { ...rules, europeanKnockoutRules: edition, europeanVisitorScorers: visitors && edition ? 1 : undefined }));
  const reports = [];
  for (let year = 2015; year <= 2019; year++) {
    if (rotate) {
      for (const { player } of cm.expiringDeals(s)) {
        if (player.rating >= 76) s = cm.renewContract(s, player.id) ?? s;
      }
      if (year === 2019) Math.random = cm.keyedRng('LisbonStart|' + club + '0');
    }
    if (year === 2019 && edition) dates(s);
    else for (const round of ['QF','SF']) assert.equal(s.calendar.filter(e => e.uclRound === round).length, 2);
    for (let i = 0; i < 160 && s.week < s.calendar.length; i++) {
      if (rotate) s.xiIds = cm.autoPickXI(s.squad, cm.FORMATIONS[s.formationIndex], true);
      if (rotate && process.argv.includes('--browser') && year === 2019 && s.week === s.calendar.length - 3) {
        return reopen(s);
      }
      if (visitors && rotate && year === 2019 && s.calendar[s.week].type === 'uclGroup' && s.calendar[s.week].round === 0) {
        checkUnavailable(s);
      }
      const before = finances(s);
      const next = cm.playNextEntry(s, { skipHalftime: true, noCoach: true });
      s = next.state;
      if (year === 2019 && edition && next.report && s.week > s.calendar.length - 3) {
        const report = next.report;
        assert.match(report.compLabel, /Lisbon/);
        assert.equal(report.detail.venue, 'neutral');
        assert.equal(report.detail.attendance, 0);
        assert.deepEqual(finances(s), before);
        reports.push(s.calendar[s.week - 1].uclRound);
        s = reopen(s);
      }
    }
    assert.equal(s.week, s.calendar.length);
    if (year === 2019) {
      if (rotate) assert.deepEqual(reports, ['QF','SF','F']);
      const side = club === 'Lyon' ? 'Lyon' : 'Madrid';
      finished(s, edition, rotate ? 'rotated Madrid' : edition ? side : side + ' legacy');
    }
    if (year === 2019 && edition && visitors) {
      const leaders = cm.championsLeagueScorerRace(s).leaders;
      assert.ok(leaders.length);
      const winners = leaders.map(({ name, club, goals, generated }) =>
        ({ name, club, goals, ...(generated ? { generated: true } : {}) }));
      const { state, summary } = cm.finishSeason(s);
      assert.deepEqual(summary.uclScorerAward, winners);
      const saved = reopen(state);
      assert.deepEqual(saved.pendingSummary.uclScorerAward, winners);
      s = reopen(cm.startNextSeason(saved));
      assert.deepEqual(s.history.find(row => row.season === state.season)?.uclScorerAward, winners);
      console.log('Season history', club, winners);
    } else {
      s = reopen(cm.startNextSeason(cm.finishSeason(s).state));
    }
  }
  if (edition) {
    assert.equal(cm.worldYear(s), 2020);
    for (const round of ['QF','SF']) assert.deepEqual(s.calendar.filter(e => e.uclRound === round).map(e => e.uclLeg), [1,2]);
    const open = cm.entryDatesOf(s)[0];
    assert.deepEqual(open, club === 'Lyon' ? { y: 2020, m: 8, d: 29 } : { y: 2020, m: 9, d: 12 });
    assert.equal(s.windowWeeksLeft, cm.lateSummerWindowWeeks(s));
    assert.equal(s.windowWeeksLeft, s.summerWindow.matchWeeks);
  }
}

async function checkBrowser(manager) {
  const { chromium } = await import('../lib/playwrightLoader.mjs');
  const { engine, saves } = await import('./soccerBallotFixture.mjs');
  const clubs = engine.FALLBACK_CLUBS;
  const skills = { pace: 87, shooting: 88, passing: 89, dribbling: 89, defending: 72, physical: 84, reflexes: 61 };
  const club = clubs.find(t => t.name === 'Lyon');
  assert.ok(club);
  Math.random = cm.keyedRng('Lisbon player opening');
  const start = engine.initCareer('Elise Pierre', 'France', 'ST', '2010s', skills, 88, 2018, clubs, null, 93);
  const signed = engine.acceptOffer(start, { club, contractYears: 5, wage: 30000, transferFee: 0 });
  const active = { ...signed, phase: 'playing', age: 23, rival: null, europeanAccess: 2, historicalLeagueFields: 1,
    europeanKnockoutRules: 1, seasons: [{ ...cm.cupSeason, year: 2018, club: 'Lyon', clubCountry: 'France',
      clubTier: club.tier, cupRun: undefined, leagueSize: 20, leagueFinish: 2 }] };
  let result;
  for (let i = 0; i < 100; i++) {
    Math.random = cm.keyedRng('Lisbon player season ' + i);
    const played = engine.advanceProSeason(structuredClone(active), clubs);
    const afterNews = played.phase === 'newspaper' ? engine.dismissNewspaper(played) : played;
    const candidate = engine.dismissSummary(afterNews, clubs);
    if (candidate.lastUCLResult?.matches?.at(-1)?.round === 'Final') { result = candidate; break; }
  }
  assert.ok(result);
  assert.equal(result.lastUCLResult.matches.length, 5);
  assert.equal(result.lastUCLResult.seasonYear, 2019);
  assert.ok(cm.isSoccerCareerSave(result));
  Math.random = original;
  Date.now = clock;
  const origin = 'http://127.0.0.1:' + Number(process.env.PORT || 4173);
  const browser = await chromium.launch({ timeout: 150000 });
  try {
    for (const width of [320, 1366]) for (const managed of [false, true]) {
      const route = managed ? '/club-manager' : '/soccer-career';
      const key = managed ? cm.SAVE_KEY : 'soccerCareerSave';
      const value = managed ? JSON.stringify(cm.trimCareer(manager)) : saves.serializeSoccerCareerSave(result, 1);
      const context = await browser.newContext({ viewport: { width, height: 850 }, reducedMotion: 'reduce',
        hasTouch: width === 320, serviceWorkers: 'block', storageState: { cookies: [], origins: [{ origin, localStorage: [
          { name: 'cookie-consent', value: 'essential' }, { name: 'seasonCentre:help', value: '1' }, { name: key, value },
        ] }] } });
      await context.route('**/*', r => r.request().method() === 'GET' && new URL(r.request().url()).origin === origin
        ? r.continue() : r.abort());
      const page = await context.newPage();
      page.setDefaultTimeout(45000);
      const errors = [];
      page.on('pageerror', e => errors.push(String(e)));
      const fit = async node => assert.ok(await node.evaluate(el => el.scrollWidth <= el.clientWidth + 1));
      const press = async node => {
        await node.waitFor();
        await node.evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
        if (width === 320) await node.tap(); else await node.press('Enter');
      };
      try {
        await page.goto(origin + route, { waitUntil: 'domcontentloaded' });
        if (!managed) {
          const report = page.getByRole('region', { name: 'Continental cup result' });
          const slot = page.getByRole('link', { name: 'Resume slot 1' });
          await slot.or(report).first().waitFor();
          if (!await report.isVisible()) await press(slot);
          await report.getByText(/one match in Lisbon/).waitFor();
          assert.equal(await report.getByText(/QF L2|SF L2/).count(), 0);
          assert.equal(await report.getByText('R16 L2', { exact: true }).count(), 1);
          await fit(report);
          const raw = await page.evaluate(k => localStorage.getItem(k), key);
          assert.deepEqual(saves.parseSoccerCareerSave(raw).lastUCLResult.matches, result.lastUCLResult.matches);
        } else {
          const slot = page.getByTestId('cm-slot-1').getByRole('button', { name: 'Resume Career', exact: true });
          const hub = page.locator('[data-cm-hub-tiles]');
          await slot.or(hub).first().waitFor();
          if (!await hub.isVisible()) await press(slot);
          await press(hub.getByRole('button', { name: /\bCups\b/ }));
          await press(page.locator('[data-cm-world-tile="ucl"]'));
          const card = page.locator('[data-cm-world-comp="ucl"]').first();
          await card.getByText(/no fans or home advantage/).waitFor();
          await fit(card);
          await press(page.locator('[data-cm-world-help-toggle]'));
          await page.getByText(/one match per round in Lisbon/).waitFor();
          assert.equal(await page.getByText(/Two legs to the semi-finals/).count(), 0);
          const raw = await page.evaluate(k => localStorage.getItem(k), key);
          const loaded = cm.loadCareer(raw);
          assert.deepEqual(loaded.calendar, manager.calendar);
          assert.deepEqual(cm.worldUclView(loaded), cm.worldUclView(manager));
        }
        if (managed) {
          await page.reload({ waitUntil: 'domcontentloaded' });
          const slot = page.getByTestId('cm-slot-1').getByRole('button', { name: 'Resume Career', exact: true });
          const menu = page.locator('[data-cm-hub-tiles]');
          await slot.or(menu).first().waitFor();
          if (!await menu.isVisible()) await press(slot);
          await press(menu.getByRole('button').filter({ has: page.getByText('Manager', { exact: true }) }));
        } else {
          await press(page.locator('[data-open-season-ratings]'));
        }
        const titles = page.locator('[data-league-archive]');
        await titles.waitFor();
        const originalSave = await page.evaluate(k => localStorage.getItem(k), key);
        if (managed) {
          const book = page.locator('[data-manager-meetings]');
          await press(book.locator('summary'));
          const team = book.getByLabel('Manager opponent');
          const matches = manager.h2h;
          assert.ok(matches.length > 100);
          const opponent = matches.find(row => row.comp === 'league'
            && matches.filter(h => h.opp === row.opp && h.comp === 'league').length > 6
            && matches.some(h => h.opp === row.opp && h.comp !== 'league'))?.opp;
          assert.equal(opponent, 'Eibar');
          await team.selectOption({ label: opponent });
          const games = book.getByRole('list', { name: 'Manager meetings' });
          const against = matches.filter(row => row.opp === opponent).reverse();
          assert.equal(against.length, 11);
          assert.equal(await games.getByRole('listitem').count(), against.length);
          await games.getByText('W 1-1', { exact: true }).waitFor();
          assert.match(await book.locator('[data-manager-record]').innerText(), /W 9 · D 0 · L 2/);
          await book.getByLabel('Filter meetings by competition').selectOption('league');
          const league = against.filter(row => row.comp === 'league');
          const entries = await games.getByRole('listitem').allInnerTexts();
          assert.equal(entries.length, league.length);
          assert.equal(league.length, 10);
          assert.match(await book.locator('[data-manager-record]').innerText(), /W 8 · D 0 · L 2/);
          league.forEach((row, i) => {
            assert.ok(entries[i].includes('Started ' + (manager.startYear + row.season - 1)));
            assert.ok(entries[i].includes(row.res + ' ' + row.score));
          });
          await fit(book);
          assert.equal(await page.evaluate(k => localStorage.getItem(k), key), originalSave);
          console.log('Manager meetings', width, opponent, league.length, 'of', against.length, 'retained', matches.length);
          await press(book.locator('summary'));
        }
        await press(titles.locator('summary'));
        const year = titles.getByLabel('Champions by season');
        assert.equal(await year.inputValue(), managed ? '2018' : '2019');
        assert.equal(await year.locator('option').count(), managed ? 29 : 30);
        await year.selectOption('1992');
        await titles.locator('[data-champions-country="France"]').getByText('No title awarded').waitFor();
        await year.selectOption('2004');
        await titles.locator('[data-champions-country="Italy"]').getByText('No title awarded').waitFor();
        await titles.getByLabel('Count titles by country').selectOption({ label: 'Germany' });
        const playoff = titles.locator('[data-german-playoff="record"]');
        const second = titles.locator('[data-second-tier]');
        assert.equal(await second.count(), 0);
        const standings = async (yearValue, name, result) => {
          await second.locator('summary').waitFor();
          assert.equal(await second.getAttribute('data-second-tier'), yearValue);
          await press(second.locator('summary'));
          const table = second.getByRole('table');
          await table.waitFor();
          assert.equal(await table.getByRole('row').count(), 19);
          const row = table.getByRole('row', { name });
          await row.waitFor();
          assert.match(await row.innerText(), result);
          await fit(second);
          await fit(table);
        };
        await year.selectOption('2007');
        await standings('2007', /TuS Koblenz/, /41\s*\*/);
        await second.getByText(/TuS Koblenz lost 6 points/).waitFor();
        await titles.getByText(/bottom three went down/).waitFor();
        assert.equal(await playoff.count(), 0);
        await year.selectOption('2018');
        await playoff.getByText('Union Berlin go up on away goals.').waitFor();
        await standings('2018', /Union Berlin/, /Up via playoff/);
        const show = async node => {
          await node.evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
          await page.waitForFunction(el => {
            const rect = el.getBoundingClientRect();
            const at = document.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2);
            return at && el.contains(at);
          }, await node.elementHandle());
        };
        const lastRow = second.getByRole('row', { name: /Duisburg/ });
        await show(lastRow);
        assert.match(await lastRow.innerText(), /39-65/);
        if (process.env.SHOTS && width === 320) {
          const mode = managed ? 'manager' : 'player';
          await page.screenshot({ path: process.env.SHOTS + '/table-bottom-' + mode + '.png' });
          await show(second.getByRole('row', { name: /Union Berlin/ }));
          await page.screenshot({ path: process.env.SHOTS + '/table-top-' + mode + '.png' });
        }
        assert.match(await playoff.innerText(), /Stuttgart 2-2 Union Berlin/);
        assert.match(await playoff.innerText(), /Union Berlin 0-0 Stuttgart/);
        await fit(playoff);
        await year.selectOption('2014');
        await playoff.getByText(/Karlsruhe 1-2 Hamburg after extra time/).waitFor();
        await standings('2014', /Karlsruhe/, /Lost playoff/);
        await year.selectOption('2015');
        await titles.getByLabel('Count titles by country').selectOption({ label: 'England' });
        await titles.locator('[data-champions-country="England"]').getByText('Leicester City').waitFor();
        assert.equal(await playoff.count(), 0);
        assert.equal(await second.count(), 0);
        console.log('German archive', route, width, '2007, 2018, 2014 and second division totals');
        const totals = titles.getByLabel('Titles in this period');
        await totals.getByText('Leicester City').waitFor();
        assert.match(await totals.innerText(), /Manchester United\s*13/);
        await year.selectOption('1990');
        await titles.getByText('First Division', { exact: true }).waitFor();
        assert.equal(await totals.getByText('Leicester City').count(), 0);
        await fit(titles);
        assert.equal(await page.evaluate(k => localStorage.getItem(k), key), originalSave);
        console.log('Real winners', route, width, 'cutoff, 1992, 2004, 2015, 1990 and unchanged save');
        assert.deepEqual(errors, []);
        console.log('Lisbon', route, width, 'layout, rules and save passed');
      } catch (error) {
        console.log('Failed', route, width, errors, (await page.locator('body').innerText()).slice(0, 550));
        throw error;
      } finally { await context.close(); }
    }
  } finally { await browser.close(); }
}

const original = Math.random, clock = Date.now;
try {
  Date.now = () => 1800000000000;
  players(undefined);
  players(1);
  await cm.ensureEraRosters(era);
  const review = await campaign('Real Madrid', 0, 1, true);
  if (process.argv.includes('--browser')) {
    assert.equal(cm.worldUclView(review).nightsDone, 8);
    await checkBrowser(review);
  } else {
    for (const edition of [undefined, 1]) {
      await campaign('Lyon', 5, edition);
      await campaign('Real Madrid', 3, edition);
    }
  }
} finally { Math.random = original; Date.now = clock; }
