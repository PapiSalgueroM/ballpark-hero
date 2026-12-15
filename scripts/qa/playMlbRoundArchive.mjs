// Run against a built loopback site. Use --fixture-only to verify the saved input without Chromium.
// Add --outcome-report to compare the winner-only rows in the current and archived editions.
// Add --injury-report to also walk a saved injury across reload and distinguish damaged optional data.
import '../lib/offlineTransport.cjs';
import assert from 'node:assert/strict';
import { buildSync } from 'esbuild';

const base = new URL(process.env.BASE ?? 'http://127.0.0.1:4271');
assert(base.protocol === 'http:' && base.hostname === '127.0.0.1');
const key = 'mlb-front-office-save-v1';
const source = buildSync({
  stdin: { resolveDir: process.cwd(), contents: `
    import { initMlbLeague, mlbBookSeason, mlbAiMoves, simMlbRound, runMlbPlayoffs, MLB_ROUNDS, setMlbOctoberRotation } from './src/lib/mlbFrontOffice';
    import { appendFoRoundHistory, foRatingChanges, readFoRoundHistory } from './src/lib/foRoundHistory';
    import { isSavedFrontOfficePostseason } from './src/lib/frontOfficeSave';
    import { createFoRegularCalendar } from './src/lib/foRegularCalendar';
    import { keyedRng } from './src/lib/keyedRng';
    export { MLB_TEAM_MAP } from './src/data/conquestDataMlb';
    export { simMlbRound, keyedRng };
    export function makeFixture(myTeam, hasRounds, calendar, recordInjuries) {
      let league = initMlbLeague(keyedRng('MLB accepted outcome roster'));
      if (calendar) league.regularCalendar = createFoRegularCalendar('mlb', league.season);
      league.inSeasonRatings = true;
      league.schedule = mlbBookSeason(league, keyedRng('MLB accepted outcome schedule'));
      const rng = keyedRng('MLB outcome receipt 5');
      let lastRound = null, history = null;
      for (let round = 1; round <= MLB_ROUNDS; round++) {
        league.round = round;
        if (!hasRounds && round === MLB_ROUNDS) league = setMlbOctoberRotation(league, myTeam, 'elimination');
        const opening = new Map(league.teams[myTeam].players.map(player => [player.id, player.ovr]));
        const report = simMlbRound(league, myTeam, rng, { recordGameOutcomes: true, ...(recordInjuries ? { recordInjuries: true } : {}) });
        const changes = foRatingChanges(league.teams[myTeam].players, opening);
        mlbAiMoves(league, myTeam, rng);
        const result = { team: myTeam, season: league.season, round, wins: report.myWins, losses: report.myLosses,
          notes: report.notes.slice(0, 4), gameOutcomes: report.gameOutcomes,
          ...(report.injuryReport ? { injuryReport: report.injuryReport } : {}) };
        history = appendFoRoundHistory(history, lastRound, result, changes);
        lastRound = result;
      }
      const postseason = { ...runMlbPlayoffs(league, rng, undefined, myTeam), gradeLine: 'Saved season verdict' };
      league.champions.push({ season: league.season, team: postseason.champion });
      const roundHistory = readFoRoundHistory(history, league, myTeam, MLB_ROUNDS, 'winner-only', 'mlb');
      if (!isSavedFrontOfficePostseason(postseason, league, 'MLB')) throw new Error('Inadmissible fixture');
      return { league, myTeam, phase: 'recap', postseason, ...(hasRounds ? { roundHistory, lastRound } : {}),
        seasonsPlayed: 1, titles: Number(postseason.champion === myTeam), draftClass: null, picksLeft: 0, trust: 100 };
    }
  `, loader: 'ts' },
  bundle: true, platform: 'node', format: 'esm', write: false, tsconfig: 'tsconfig.app.json',
});
const { makeFixture, MLB_TEAM_MAP, simMlbRound, keyedRng } = await import('data:text/javascript;base64,' + Buffer.from(source.outputFiles[0].contents).toString('base64'));
const legacy = process.argv.includes('--legacy-only');
const checkCalendar = process.argv.includes('--calendar');
const checkOutcomeReport = process.argv.includes('--outcome-report');
const checkInjuries = process.argv.includes('--injury-report');
assert(!legacy || (!checkCalendar && !checkOutcomeReport));
assert(!checkInjuries || checkOutcomeReport);
const fixture = makeFixture(legacy ? 'NYY' : 'BOS', !legacy, checkCalendar, checkInjuries);
const { season } = fixture.league;
const input = JSON.stringify(fixture);
const rounds = (fixture.roundHistory?.rounds ?? []).map(row => ({
  round: row.round, wins: row.wins, losses: row.losses,
  booked: row.gameOutcomes.map(game => [game.fixtureIndex, game.home, game.away]),
  winners: row.gameOutcomes.map(game => game.winner),
  ...(row.injuryReport ? { injuryReport: row.injuryReport } : {}),
}));
const injuredRound = fixture.roundHistory?.rounds.find(row => row.injuryReport);
if (checkInjuries) {
  assert(injuredRound, 'The accepted season must contain a real Boston injury.');
  console.log(`MLB Round ${injuredRound.round} engine diagnoses:`, injuredRound.injuryReport.entries.map(([, name, rounds]) => [name, rounds]));
}
const { champion, series } = fixture.postseason;
const openingWindow = { v: 1, sport: 'mlb', opening: '2026-03-25', finalDay: '2026-09-27' };
const nextWindow = { ...openingWindow, opening: '2027-03-25', finalDay: '2027-09-27' };
const expectedArchive = [{ v: 1, season, team: fixture.myTeam, rounds, postseason: { champion, series },
  ...(checkCalendar ? { calendar: openingWindow } : {}) }];
if (checkCalendar) assert.deepEqual(fixture.league.regularCalendar, openingWindow);
assert.equal(series.length, 11);
assert.deepEqual(series.at(-1), { name: 'World Series', home: 'CLE', away: 'MIL', homeWins: 3, awayWins: 4, winner: 'MIL' });
const octoberIndex = series.findIndex(row => row.october);
if (legacy) {
  assert.equal(rounds.length, 0);
  assert(octoberIndex >= 0, 'The earlier-shaped fixture must include actual pitched games');
  assert.deepEqual(series[octoberIndex].october.games[0], { pitcher: 'Cam Schlittler', rating: 95, won: false });
  console.log('MLB 2026: 11 actual postseason series, one Yankees pitching receipt, zero stored regular rounds');
} else {
  assert(rounds.length === 27 && rounds.flatMap(row => row.winners).length === 162);
  assert.deepEqual(rounds[0].winners, ['BOS', 'ATL', 'MIA', 'MIL', 'BOS', 'LAD']);
  assert.equal(octoberIndex, -1);
  console.log('MLB 2026: 162 accepted Boston winners and 11 actual postseason series');
}
if (process.argv.includes('--fixture-only')) process.exit(0);

const { chromium } = await import('../lib/playwrightLoader.mjs');
const browser = await chromium.launch({ args: ['--no-proxy-server', '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1'] });
try {
  for (const width of [390, 1280]) {
    const context = await browser.newContext({ viewport: { width, height: 844 }, reducedMotion: 'reduce', serviceWorkers: 'block',
      storageState: { cookies: [], origins: [{ origin: base.origin, localStorage: [{ name: key, value: input }, { name: 'cookie-consent', value: 'essential' }] }] } });
    try {
      await context.route('**/*', route => new URL(route.request().url()).origin === base.origin ? route.continue() : route.abort());
      await context.routeWebSocket('**/*', socket => socket.close());
      await context.addInitScript(({ key, nextSeason }) => {
        const write = Storage.prototype.setItem;
        window.archiveProbe = { hold: true, refused: [], accepted: [] };
        Storage.prototype.setItem = function(storageKey, value) {
          if (this !== localStorage || storageKey !== key || JSON.parse(value).league.season !== nextSeason) {
            return write.call(this, storageKey, value);
          }
          if (window.archiveProbe.hold) {
            window.archiveProbe.refused.push(value);
            throw new DOMException('archive rollover control', 'QuotaExceededError');
          }
          write.call(this, storageKey, value);
          window.archiveProbe.accepted.push(value);
        };
      }, { key, nextSeason: season + 1 });
      const page = await context.newPage();
      page.setDefaultTimeout(15000);
      const savedString = () => page.evaluate(key => localStorage.getItem(key), key);
      const open = () => page.getByText('Play', { exact: true }).click();
      const view = page.getByRole('region', { name: 'Round results' });
      const period = view.getByRole('group', { name: 'Modeled round window' });
      const injuries = view.getByRole('list', { name: 'Recorded injuries' });
      const expectInjuries = async ({ entries }) => {
        await injuries.waitFor();
        const labels = entries.map(([, name, rounds]) => `${name} · ${rounds} ${rounds === 1 ? 'round' : 'rounds'} out`);
        assert.deepEqual(await injuries.getByRole('listitem').allTextContents(), labels);
      };
      const expectWinnerOnly = async (games, description) => {
        const outcomes = view.getByRole('list', { name: 'Game outcomes' });
        await outcomes.waitFor();
        const actual = await outcomes.getByRole('listitem').evaluateAll(items =>
          items.map(item => [...item.children].map(child => child.textContent.trim())));
        assert.equal(games.length, 6);
        const expected = games.map(({ home, away, winner }) => {
          const atHome = home === fixture.myTeam;
          const opponent = MLB_TEAM_MAP.get(atHome ? away : home);
          assert(opponent && (atHome || away === fixture.myTeam) && (winner === home || winner === away));
          return [`${atHome ? 'Home vs' : 'Away at'} ${opponent.city} ${opponent.name}`, winner === fixture.myTeam ? 'Win' : 'Loss'];
        });
        assert.deepEqual(actual, expected, `${description} must show exact ordered winners with no run scores`);
        assert.doesNotMatch(await outcomes.innerText(), /\bruns?\b|\b\d+\s*[-:\u2013]\s*\d+\b/i, description);
      };
      const expectPeriod = async expected => {
        await period.waitFor();
        assert.deepEqual(await period.locator('time').evaluateAll(nodes => nodes.map(node => node.dateTime)), expected);
      };
      const readEarlier = async () => {
        if (legacy) {
          await view.getByRole('heading', { name: '2026 · Season results', exact: true }).waitFor();
          assert.equal(await view.getByRole('combobox', { name: 'Played round' }).count(), 0);
          assert.equal(await view.getByRole('list', { name: 'Game outcomes' }).count(), 0);
        } else {
          await view.getByRole('combobox', { name: 'Played round' }).selectOption('1');
          await view.getByText('Won 2 · Lost 4', { exact: true }).waitFor();
        }
      };
      const readPlayoffs = async () => {
        await view.getByText('Playoff series', { exact: true }).click();
        const rows = view.getByRole('list', { name: 'Playoff series', exact: true }).getByRole('listitem');
        assert.equal(await rows.count(), 11);
        assert.match(await rows.filter({ hasText: 'World Series' }).innerText(), /Cleveland Guardians 3\s*·\s*Milwaukee Brewers 4/);
      };
      await page.goto(new URL('/mlb-front-office', base).href);
      await page.getByRole('button', { name: 'Go to the draft', exact: true }).waitFor();
      assert.equal(await savedString(), input);
      if (checkCalendar) await expectPeriod(['2026-09-22', '2026-09-27']);
      await page.getByRole('button', { name: 'Go to the draft', exact: true }).click();
      await page.waitForFunction(key => JSON.parse(localStorage.getItem(key))?.phase === 'draft', key);
      const draft = JSON.parse(await savedString());
      assert.deepEqual(draft.postseason, fixture.postseason);
      assert.deepEqual(draft.roundHistory, fixture.roundHistory);
      let before;
      for (let i = 0; i < 12; i++) {
        before = await savedString();
        await page.getByRole('button', { name: /· age \d+/ }).first().click();
        await page.waitForFunction(({ key, before }) => localStorage.getItem(key) !== before || window.archiveProbe.refused.length, { key, before });
        if (await page.evaluate(() => window.archiveProbe.refused.length)) break;
      }
      const refused = await page.evaluate(() => window.archiveProbe.refused);
      assert.equal(refused.length, 1);
      assert.equal(await savedString(), before);
      const preparedArchive = JSON.parse(refused[0]).league.roundArchive;
      assert(preparedArchive?.[0]?.postseason, 'The accepted winter must preserve the settled October series.');
      assert.deepEqual(preparedArchive, expectedArchive, 'The retry payload must retain the exact recorded edition.');
      await page.evaluate(() => { window.archiveProbe.hold = false; });
      await page.getByRole('button', { name: 'Retry save', exact: true }).click();
      await page.waitForFunction(({ key, value }) => localStorage.getItem(key) === value, { key, value: refused[0] });
      assert.deepEqual(await page.evaluate(() => window.archiveProbe.accepted), refused);
      const rolled = await savedString();
      const next = JSON.parse(rolled);
      assert(next.phase === 'hub' && next.league.season === season + 1 && next.league.round === 1);
      assert.deepEqual(next.league.roundArchive, expectedArchive);
      if (checkCalendar) assert.deepEqual(next.league.regularCalendar, nextWindow);
      await page.reload();
      await open();
      await readEarlier();
      await readPlayoffs();
      if (checkCalendar) {
        await expectPeriod(['2026-03-25', '2026-03-31']);
        const badCalendar = JSON.parse(rolled);
        badCalendar.league.roundArchive[0].calendar.finalDay = openingWindow.opening;
        const damaged = JSON.stringify(badCalendar);
        assert.notEqual(damaged, rolled);
        await page.evaluate(({ key, damaged }) => {
          window.archiveProbe.hold = false;
          localStorage.setItem(key, damaged);
        }, { key, damaged });
        await page.reload();
        await open();
        await readEarlier();
        assert.equal(await period.count(), 0);
        assert.equal(await view.getByRole('list', { name: 'Game outcomes' }).getByRole('listitem').count(), 6);
        assert.equal(await savedString(), damaged);
        await page.evaluate(({ key, rolled }) => {
          window.archiveProbe.hold = false;
          localStorage.setItem(key, rolled);
        }, { key, rolled });
        await page.reload();
        await open();
        await readEarlier();
        await expectPeriod(['2026-03-25', '2026-03-31']);
        console.log(`${width}px MLB held both season windows and omitted only the damaged archived date.`);
      }
      if (checkInjuries) {
        const chooseInjuredRound = () => view.getByRole('combobox', { name: 'Played round' }).selectOption(String(injuredRound.round));
        await chooseInjuredRound();
        await expectInjuries(injuredRound.injuryReport);
        assert.equal(await savedString(), rolled);
        const broken = JSON.parse(rolled);
        const diagnosis = broken.league.roundArchive[0].rounds.find(row => row.round === injuredRound.round).injuryReport;
        diagnosis.entries[0][2] = 5;
        const damaged = JSON.stringify(broken);
        assert.notEqual(damaged, rolled);
        await page.evaluate(({ key, damaged }) => {
          window.archiveProbe.hold = false;
          localStorage.setItem(key, damaged);
        }, { key, damaged });
        await page.reload();
        await open();
        await chooseInjuredRound();
        await expectWinnerOnly(injuredRound.gameOutcomes, 'MLB Round with a damaged diagnosis');
        assert.equal(await injuries.count(), 0);
        assert.equal(await view.getByText('Playoff series', { exact: true }).count(), 1);
        assert.equal(await savedString(), damaged);
        await page.evaluate(({ key, rolled }) => {
          window.archiveProbe.hold = false;
          localStorage.setItem(key, rolled);
        }, { key, rolled });
        await page.reload();
        await open();
        await readEarlier();
        console.log(`${width}px MLB archived Boston diagnoses reopen after exact rollover retry and an impossible duration stays hidden.`);
      }
      if (legacy) {
        const october = view.getByRole('region', { name: 'October starters' });
        await october.getByText('ALDS vs Tampa Bay Rays', { exact: true }).click();
        await october.getByText('Game 1 · Cam Schlittler · 95 OVR · Loss', { exact: true }).waitFor();
        next.league.roundArchive[0].postseason.series[octoberIndex].october.games[0].won = true;
      } else {
        const matches = view.getByRole('list', { name: 'Game outcomes' }).getByRole('listitem');
        assert.match(await matches.filter({ hasText: 'Atlanta Braves' }).innerText(), /Loss/);
        assert.match(await matches.filter({ hasText: 'Los Angeles Angels' }).innerText(), /Win/);
        if (checkOutcomeReport) await expectWinnerOnly(fixture.roundHistory.rounds[0].gameOutcomes, 'Archived MLB Round 1');
        next.league.roundArchive[0].rounds[0].winners[0] = 'ATL';
        next.league.roundArchive[0].postseason.series[2].away = 'BOS';
      }
      assert.equal(await savedString(), rolled);
      const altered = JSON.stringify(next);
      assert.notEqual(altered, rolled);
      await page.evaluate(({ key, altered }) => {
        window.archiveProbe.hold = false;
        localStorage.setItem(key, altered);
      }, { key, altered });
      await page.reload();
      await open();
      await readEarlier();
      if (legacy) {
        await readPlayoffs();
        assert.equal(await view.getByRole('region', { name: 'October starters' }).count(), 0);
      } else {
        assert.equal(await view.getByRole('list', { name: 'Game outcomes' }).count(), 0);
        assert.equal(await view.getByText('Playoff series', { exact: true }).count(), 0);
      }
      assert.equal(await savedString(), altered);
      if (checkOutcomeReport) {
        await page.evaluate(({ key, rolled }) => {
          window.archiveProbe.hold = false;
          localStorage.setItem(key, rolled);
        }, { key, rolled });
        await page.reload();
        await open();
        await page.evaluate(() => { window.archiveProbe.hold = false; });
        let openingDiagnosis;
        if (checkInjuries) {
          for (let attempt = 0; attempt < 32 && !openingDiagnosis; attempt++) {
            const seed = 'MLB native opening injury ' + attempt;
            const simulated = simMlbRound({ ...structuredClone(next.league), inSeasonRatings: true }, fixture.myTeam, keyedRng(seed),
              { recordInjuries: true });
            if (!simulated.injuryReport) continue;
            openingDiagnosis = simulated.injuryReport;
            await page.evaluate(draws => {
              const random = Math.random;
              let index = 0;
              Math.random = () => index < draws.length ? draws[index++] : random();
            }, Array.from({ length: 2048 }, keyedRng(seed)));
          }
          assert(openingDiagnosis, 'The new accepted roster must have a source-proven opening diagnosis.');
        }
        await page.getByRole('button', { name: 'Play Round 1', exact: true }).click();
        await page.waitForFunction(key => JSON.parse(localStorage.getItem(key))?.lastRound?.round === 1, key);
        const current = await savedString();
        const saved = JSON.parse(current);
        const games = saved.roundHistory.rounds[0].gameOutcomes;
        assert.equal(saved.league.season, season + 1);
        assert.deepEqual(games.map(({ fixtureIndex, home, away }) => [fixtureIndex, home + '-' + away]),
          games.map(({ fixtureIndex }) => [fixtureIndex, saved.league.schedule[0][fixtureIndex]]));
        await view.getByRole('heading', { name: 'Round 1 results', exact: true }).waitFor();
        await expectWinnerOnly(games, 'Current MLB Round 1');
        if (checkInjuries) {
          assert.deepEqual(saved.roundHistory.rounds[0].injuryReport, openingDiagnosis);
          await expectInjuries(openingDiagnosis);
        }
        await page.reload();
        await open();
        await view.getByRole('heading', { name: 'Round 1 results', exact: true }).waitFor();
        await expectWinnerOnly(games, 'Reloaded current MLB Round 1');
        if (checkInjuries) await expectInjuries(openingDiagnosis);
        assert.equal(await savedString(), current);
        console.log(`${width}px MLB current, reloaded and archived reports match the saved winners without run scores.`);
      }
      console.log(width + 'px exact refusal/retry and untouched archive read: ' +
        (legacy ? 'Yankees postseason-only, altered October game withheld' : 'Boston 162 winners and 11 playoff series, altered winner and advancement withheld'));
    } finally {
      await context.close();
    }
  }
} finally {
  await browser.close();
}
