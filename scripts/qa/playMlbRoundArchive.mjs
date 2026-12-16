// Run against a built loopback site. Use --fixture-only to verify the saved input without Chromium.
// Add --outcome-report to compare the winner-only rows in the current and archived editions.
// Add --injury-report to also walk a saved injury across reload and distinguish damaged optional data.
// Add --run-scores for the scored regular-season edition, exact rollover, and a new opening.
// Add --october-scores for the real October scorebooks and their exact winter retry.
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
    export function makeFixture(myTeam, hasRounds, calendar, recordInjuries, scored, scoredOctober) {
      let league = initMlbLeague(keyedRng('MLB accepted outcome roster'));
      if (calendar) league.regularCalendar = createFoRegularCalendar('mlb', league.season);
      if (scored) league.roundRuns = { v: 1, season: league.season, team: myTeam, rounds: [] };
      if (scoredOctober) league.octoberScoring = 1;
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
const checkOctoberScores = process.argv.includes('--october-scores');
const legacy = checkOctoberScores || process.argv.includes('--legacy-only');
const checkScores = process.argv.includes('--run-scores');
const checkCalendar = checkScores || process.argv.includes('--calendar');
const checkOutcomeReport = checkScores || process.argv.includes('--outcome-report');
const checkInjuries = process.argv.includes('--injury-report');
assert(!legacy || (!checkCalendar && !checkOutcomeReport));
assert(!checkInjuries || checkOutcomeReport);
assert(!checkScores || !checkInjuries, 'Run scores and injury-report controls run independently.');
const fixture = makeFixture(legacy ? 'NYY' : 'BOS', !legacy, checkCalendar, checkInjuries, checkScores, checkOctoberScores);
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
  ...(checkCalendar ? { calendar: openingWindow } : {}), ...(checkScores ? { roundRuns: fixture.league.roundRuns } : {}) }];
if (checkCalendar) assert.deepEqual(fixture.league.regularCalendar, openingWindow);
assert.equal(series.length, 11);
const { runScores: finalRuns, ...finalSeries } = series.at(-1);
assert.deepEqual(finalSeries, { name: 'World Series', home: 'CLE', away: 'MIL', homeWins: 3, awayWins: 4, winner: 'MIL' });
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
if (checkScores) {
  assert.equal(fixture.league.roundRuns.rounds.length, 27);
  assert.equal(fixture.league.roundRuns.rounds.flatMap(row => row.games).length, 162);
  assert(fixture.league.roundRuns.rounds.every(row => row.games.every(([, home, away, hs, as], index) =>
    hs !== as && (hs > as ? home : away) === rounds[row.round - 1].winners[index])));
  console.log('MLB 162 original runs reconcile to the same booked winners and 11 postseason series');
}
if (checkOctoberScores) {
  let counted = 0;
  for (const [index, row] of series.entries()) {
    assert.deepEqual({ v: row.runScores.v, season: row.runScores.season, round: row.runScores.round }, { v: 1, season, round: 28 + index });
    const games = row.runScores.games;
    assert.equal(games.length, row.homeWins + row.awayWins);
    assert.equal(games.filter(([, , , hs, as]) => hs > as).length, row.homeWins);
    assert.deepEqual(games.map(([game, home, away]) => [game, home, away]), games.map((_, game) => [game, row.home, row.away]));
    if (row.october) assert.deepEqual(games.map(([, home, , hs, as]) => (hs > as) === (home === fixture.myTeam)), row.october.games.map(game => game.won));
    counted += games.length;
  }
  assert.equal(finalRuns.games.length, 7);
  console.log('MLB October exact accepted game scores:', counted, 'games across 11 series, including all pitched decisions');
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
      const expectOutcomes = async (games, description, runRow) => {
        const outcomes = view.getByRole('list', { name: 'Game outcomes' });
        await outcomes.waitFor();
        const actual = await outcomes.getByRole('listitem').evaluateAll(items =>
          items.map(item => [...item.children].map(child => child.textContent.trim())));
        assert.equal(games.length, 6);
        const expected = games.map(({ fixtureIndex, home, away, winner }, i) => {
          const atHome = home === fixture.myTeam;
          const opponent = MLB_TEAM_MAP.get(atHome ? away : home);
          assert(opponent && (atHome || away === fixture.myTeam) && (winner === home || winner === away));
          const outcome = winner === fixture.myTeam ? 'Win' : 'Loss';
          if (!runRow) return [`${atHome ? 'Home vs' : 'Away at'} ${opponent.city} ${opponent.name}`, outcome];
          const [index, host, visitor, hs, as] = runRow.games[i];
          assert.deepEqual([fixtureIndex, home, away], [index, host, visitor]);
          assert.equal(hs > as ? home : away, winner);
          const ordered = atHome ? [hs, as] : [as, hs];
          return [`${atHome ? 'Home vs' : 'Away at'} ${opponent.city} ${opponent.name}`, outcome + ' · ' + ordered.join('-')];
        });
        assert.deepEqual(actual, expected, `${description} must show the exact ordered results`);
        if (!runRow) assert.doesNotMatch(await outcomes.innerText(), /\bruns?\b|\b\d+\s*[-:\u2013]\s*\d+\b/i, description);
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
      const octoberScores = () => page.getByRole('region', { name: 'October game scores' });
      const showOctoberScores = async row => {
        const label = id => { const club = MLB_TEAM_MAP.get(id); return [club.city, club.name].join(' '); };
        const title = row.name + ' · ' + label(row.home) + ' vs ' + label(row.away);
        const series = octoberScores().getByText(title, { exact: true });
        await series.click();
        const list = series.locator('..').getByRole('list', { name: 'Game scores' });
        const rows = row.runScores.games.map(([index, home, away, homeRuns, awayRuns]) =>
          'Game ' + (index + 1) + label(home) + ' ' + homeRuns + ' · ' + label(away) + ' ' + awayRuns);
        assert.deepEqual(await list.getByRole('listitem').allTextContents(), rows, title + ' must show the accepted run scores.');
        assert.equal(await list.locator('time').count(), 0);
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
      if (checkScores) await expectOutcomes(fixture.lastRound.gameOutcomes, 'Active MLB Round 27', fixture.league.roundRuns.rounds.at(-1));
      if (checkOctoberScores) await showOctoberScores(series.at(-1));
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
      if (checkScores) assert.deepEqual(next.league.roundRuns, { v: 1, team: fixture.myTeam, season: season + 1, rounds: [] });
      if (checkCalendar) assert.deepEqual(next.league.regularCalendar, nextWindow);
      await page.reload();
      await open();
      await readEarlier();
      await readPlayoffs();
      if (checkOctoberScores) {
        await showOctoberScores(series.at(-1));
        assert.equal(await octoberScores().locator('summary').count(), 11);
        const damaged = JSON.parse(rolled);
        const scorebook = damaged.league.roundArchive[0].postseason.series[octoberIndex].runScores;
        scorebook.games[0][0] = 1;
        const altered = JSON.stringify(damaged);
        assert.notEqual(altered, rolled);
        await page.evaluate(({ key, altered }) => { window.archiveProbe.hold = false; localStorage.setItem(key, altered); }, { key, altered });
        await page.reload();
        await open();
        await readPlayoffs();
        assert.equal(await octoberScores().locator('summary').count(), 10);
        await showOctoberScores(series.at(-1));
        assert.equal(await view.getByRole('region', { name: 'October starters' }).count(), 1);
        assert.equal(await savedString(), altered);
        const prior = JSON.parse(rolled);
        for (const row of prior.league.roundArchive[0].postseason.series) delete row.runScores;
        const priorBytes = JSON.stringify(prior);
        assert.notEqual(priorBytes, rolled);
        await page.evaluate(({ key, priorBytes }) => { window.archiveProbe.hold = false; localStorage.setItem(key, priorBytes); }, { key, priorBytes });
        await page.reload();
        await open();
        await readPlayoffs();
        assert.equal(await octoberScores().count(), 0);
        assert.equal(await view.getByRole('region', { name: 'October starters' }).count(), 1);
        assert.equal(await savedString(), priorBytes);
        await page.evaluate(({ key, rolled }) => { window.archiveProbe.hold = false; localStorage.setItem(key, rolled); }, { key, rolled });
        await page.reload();
        await open();
        await readPlayoffs();
        console.log(width + 'px October game scores survived exact winter retry, omitted a damaged series and preserved earlier pitching and scores.');
      }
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
      if (checkScores) {
        const first = fixture.roundHistory.rounds[0];
        const corrupted = JSON.parse(rolled);
        const [firstGame] = corrupted.league.roundArchive[0].roundRuns.rounds[0].games;
        firstGame[2] = 'SEA';
        const damaged = JSON.stringify(corrupted);
        assert.notEqual(damaged, rolled);
        await page.evaluate(({ key, damaged }) => { window.archiveProbe.hold = false; localStorage.setItem(key, damaged); }, { key, damaged });
        await page.reload();
        await open();
        await readEarlier();
        await expectOutcomes(first.gameOutcomes, 'Earlier MLB Round 1 with a damaged runs receipt');
        await view.getByText('Run scores are unavailable for this round.', { exact: true }).waitFor();
        await expectPeriod(['2026-03-25', '2026-03-31']);
        await readPlayoffs();
        await view.getByRole('combobox', { name: 'Played round' }).selectOption('2');
        await expectOutcomes(fixture.roundHistory.rounds[1].gameOutcomes, 'Unrelated MLB Round 2', fixture.league.roundRuns.rounds[1]);
        assert.equal(await savedString(), damaged);
        const older = JSON.parse(rolled);
        delete older.league.roundArchive[0].roundRuns;
        delete older.league.roundArchive[0].calendar;
        const earlier = JSON.stringify(older);
        await page.evaluate(({ key, earlier }) => { window.archiveProbe.hold = false; localStorage.setItem(key, earlier); }, { key, earlier });
        await page.reload();
        await open();
        await readEarlier();
        await expectOutcomes(first.gameOutcomes, 'Legacy undated MLB Round 1');
        assert.equal(await period.count(), 0);
        assert.equal(await savedString(), earlier);
        await page.evaluate(({ key, rolled }) => { window.archiveProbe.hold = false; localStorage.setItem(key, rolled); }, { key, rolled });
        await page.reload();
        await open();
        await readEarlier();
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
        await expectOutcomes(injuredRound.gameOutcomes, 'MLB Round with a damaged diagnosis');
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
        if (checkOutcomeReport) await expectOutcomes(fixture.roundHistory.rounds[0].gameOutcomes, 'Archived MLB Round 1', fixture.league.roundRuns?.rounds[0]);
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
        if (checkScores) assert.equal(saved.league.roundRuns.rounds.length, 1);
        await expectOutcomes(games, 'Current MLB Round 1', saved.league.roundRuns?.rounds[0]);
        if (checkInjuries) {
          assert.deepEqual(saved.roundHistory.rounds[0].injuryReport, openingDiagnosis);
          await expectInjuries(openingDiagnosis);
        }
        await page.reload();
        await open();
        await view.getByRole('heading', { name: 'Round 1 results', exact: true }).waitFor();
        await expectOutcomes(games, 'Reloaded current MLB Round 1', saved.league.roundRuns?.rounds[0]);
        if (checkInjuries) await expectInjuries(openingDiagnosis);
        assert.equal(await savedString(), current);
        console.log(`${width}px MLB current, reloaded and archived reports match the saved ${checkScores ? 'run scores' : 'winners without run scores'}.`);
      }
      if (checkScores) {
        await page.evaluate(key => localStorage.removeItem(key), key);
        await page.reload();
        await page.getByRole('button', { name: /Boston Red Sox/ }).click();
        await page.waitForFunction(key => JSON.parse(localStorage.getItem(key))?.myTeam === 'BOS', key);
        const newBytes = await savedString();
        assert.deepEqual(JSON.parse(newBytes).league.roundRuns, { v: 1, season, team: fixture.myTeam, rounds: [] },
          'A newly admitted board must opt into scored regular games.');
        await open();
        await page.evaluate(key => {
          const set = Storage.prototype.setItem;
          window.opening = { hold: true, attempts: [] };
          Storage.prototype.setItem = function(name, bytes) {
            if (this === localStorage && name === key) {
              window.opening.attempts.push(bytes);
              if (window.opening.hold) return;
            }
            return set.call(this, name, bytes);
          };
        }, key);
        await page.getByRole('button', { name: 'Play Round 1', exact: true }).click();
        await page.getByRole('button', { name: 'Retry save', exact: true }).waitFor();
        assert.equal(await savedString(), newBytes);
        const [proposal] = await page.evaluate(() => window.opening.attempts);
        const opening = JSON.parse(proposal);
        const { gameOutcomes } = opening.lastRound;
        await expectOutcomes(gameOutcomes, 'Refused and unconfirmed opening MLB round');
        await page.evaluate(() => { window.opening.hold = false; });
        await page.getByRole('button', { name: 'Retry save', exact: true }).click();
        await page.waitForFunction(({ key, proposal }) => localStorage.getItem(key) === proposal, { key, proposal });
        assert.deepEqual(await page.evaluate(() => window.opening.attempts), [proposal, proposal]);
        await expectOutcomes(gameOutcomes, 'Accepted opening MLB round', opening.league.roundRuns.rounds[0]);
        await expectPeriod(['2026-03-25', '2026-03-31']);
        console.log(`${width}px new scored opening kept exact bytes across a silent write refusal and retry. A damaged archive row kept the valid outcomes, window and October.`);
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
