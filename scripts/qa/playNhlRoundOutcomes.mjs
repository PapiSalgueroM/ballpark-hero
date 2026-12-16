// Run against a built loopback site. FO_ROUND_OUTCOME_SPORT=mlb selects the baseball board.
// Set NHL_ROUND_OUTCOME_CONTROL or MLB_ROUND_OUTCOME_CONTROL to wrong-winner for the selected sport.
// NHL_ROUND_OUTCOME_ARCHIVE=1 extends the NHL walk through a saved offseason and archive reopen.
// NHL_ROUND_OUTCOME_ARCHIVE=legacy uses the same played recap with its regular receipts removed.
// Add --outcome-report to the NHL archive walk to exercise retry and check winner-only reports.
// Add --injury-report to that walk to verify an actual diagnosis and reject an unsupported archived receipt.
// Add --goal-scores to the NHL archive walk to check a new opening, accepted goals and earlier results.
// Add --playoff-goals to extend the NHL archive walk through the prospective scorebook.
import '../lib/offlineTransport.cjs';
import assert from 'node:assert/strict';
import { buildSync } from 'esbuild';
import { chromium } from '../lib/playwrightLoader.mjs';

const base = new URL(process.env.BASE ?? 'http://127.0.0.1:4271');
assert.equal(base.protocol, 'http:');
assert.equal(base.hostname, '127.0.0.1');
const sport = process.env.FO_ROUND_OUTCOME_SPORT ?? 'nhl';
assert(['nhl', 'mlb'].includes(sport), 'Unknown Front Office sport');
const nhl = sport === 'nhl';
const control = (nhl ? process.env.NHL_ROUND_OUTCOME_CONTROL : process.env.MLB_ROUND_OUTCOME_CONTROL) ?? '';
assert(['', 'wrong-winner'].includes(control), 'Unknown round outcome control');
const archiveMode = process.env.NHL_ROUND_OUTCOME_ARCHIVE ?? '';
assert(['', '1', 'legacy'].includes(archiveMode), 'Unknown NHL archive mode');
const archive = archiveMode !== '';
const legacyArchive = archiveMode === 'legacy';
const checkPlayoffGoals = process.argv.includes('--playoff-goals');
const checkGoalScores = checkPlayoffGoals || process.argv.includes('--goal-scores');
const checkCalendar = checkGoalScores || process.argv.includes('--calendar');
const checkOutcomeReport = checkGoalScores || process.argv.includes('--outcome-report');
const checkInjuries = process.argv.includes('--injury-report');
assert(!archive || (nhl && !control), 'The NHL archive walk has its own saved-outcome control.');
assert(!checkCalendar || (archive && !legacyArchive));
assert(!checkOutcomeReport || (nhl && archive && !legacyArchive));
assert(!checkInjuries || checkOutcomeReport);
assert(!(checkInjuries && checkGoalScores), 'Use a separate fixture for injury reports and goals.');
const key = `${sport}-front-office-save-v1`;
const team = 'BOS';
const engine = nhl ? 'nhlFrontOffice' : 'mlbFrontOffice';
const seed = checkInjuries ? 'fo injury review 3' : nhl ? 'NHL outcome receipt 4' : 'MLB outcome receipt 5';
const invalidWinner = nhl ? 'NYR' : 'ATL';
const tally = checkInjuries ? 'Won 3 · Lost 1 · OT losses 0' : nhl ? 'Won 2 · Lost 1 · OT losses 1' : 'Won 2 · Lost 4';
const source = buildSync({
  stdin: { resolveDir: process.cwd(), contents: `
    export { ${nhl ? 'initNhlLeague' : 'initMlbLeague'} as initLeague, ${nhl ? 'nhlBookSeason' : 'mlbBookSeason'} as bookSeason } from './src/lib/${engine}';
    ${checkOutcomeReport ? "export { simNhlRound } from './src/lib/nhlFrontOffice';" : ''}
    ${checkPlayoffGoals ? "export { runNhlFoPlayoffs } from './src/lib/nhlFrontOffice';" : ''}
    ${archive ? "export { NHL_TEAM_MAP } from './src/data/conquestDataNhl';" : ''}
    export { keyedRng } from './src/lib/keyedRng';
    export { createFoRegularCalendar } from './src/lib/foRegularCalendar';
  ` },
  bundle: true, format: 'esm', platform: 'node', write: false, tsconfig: 'tsconfig.app.json',
});
const { initLeague, bookSeason, keyedRng, NHL_TEAM_MAP, createFoRegularCalendar, simNhlRound, runNhlFoPlayoffs } = await import(`data:text/javascript;base64,${Buffer.from(source.outputFiles[0].text).toString('base64')}`);
const league = initLeague(keyedRng(nhl ? 'NHL accepted outcome team' : 'MLB accepted outcome roster'));
const openingWindow = { v: 1, sport: 'nhl', opening: '2026-09-29', finalDay: '2027-04-10' };
const nextWindow = { ...openingWindow, opening: '2027-09-29', finalDay: '2028-04-10' };
if (checkCalendar) {
  league.regularCalendar = createFoRegularCalendar('nhl', league.season);
  assert.deepEqual(league.regularCalendar, openingWindow);
}
const openingGoals = season => ({ v: 1, season, team, rounds: [] });
if (checkGoalScores) league.roundGoals = openingGoals(league.season);
if (checkPlayoffGoals) league.playoffGoalScoring = 1;
league.inSeasonRatings = true;
league.schedule = bookSeason(league, keyedRng(nhl ? 'NHL accepted outcome fixtures' : 'MLB accepted outcome schedule'));
const initial = JSON.stringify({ league, myTeam: team, phase: 'hub', titles: 0, seasonsPlayed: 0, draftClass: null, picksLeft: 0,
  ...(archive ? { trust: 100 } : {}) });
const outcomes = checkInjuries ? [
  { fixtureIndex: 11, home: 'BOS', away: 'DAL', winner: 'BOS', overtime: false },
  { fixtureIndex: 30, home: 'NYR', away: 'BOS', winner: 'BOS', overtime: false },
  { fixtureIndex: 38, home: 'VGK', away: 'BOS', winner: 'BOS', overtime: false },
  { fixtureIndex: 50, home: 'BOS', away: 'NSH', winner: 'NSH', overtime: false },
] : nhl ? [
  { fixtureIndex: 11, home: 'BOS', away: 'DAL', winner: 'BOS', overtime: false },
  { fixtureIndex: 30, home: 'NYR', away: 'BOS', winner: 'NYR', overtime: true },
  { fixtureIndex: 38, home: 'VGK', away: 'BOS', winner: 'VGK', overtime: false },
  { fixtureIndex: 50, home: 'BOS', away: 'NSH', winner: 'BOS', overtime: false },
] : [
  { fixtureIndex: 3, home: 'COL', away: 'BOS', winner: 'BOS' },
  { fixtureIndex: 22, home: 'BOS', away: 'ATL', winner: 'ATL' },
  { fixtureIndex: 44, home: 'BOS', away: 'MIA', winner: 'MIA' },
  { fixtureIndex: 55, home: 'MIL', away: 'BOS', winner: 'MIL' },
  { fixtureIndex: 73, home: 'LAA', away: 'BOS', winner: 'BOS' },
  { fixtureIndex: 75, home: 'BOS', away: 'LAD', winner: 'LAD' },
];
assert.deepEqual(outcomes.map(game => league.schedule[0][game.fixtureIndex]), outcomes.map(game => `${game.home}-${game.away}`));
let injuryReport;
if (checkOutcomeReport) {
  const simulated = structuredClone(league);
  const report = simNhlRound(simulated, team, keyedRng(seed), { recordGameOutcomes: true, recordInjuries: checkInjuries });
  assert.deepEqual(report.gameOutcomes, outcomes);
  if (checkGoalScores) checkSettledGoals(simulated.roundGoals.rounds[0], { round: 1, gameOutcomes: report.gameOutcomes });
  if (checkInjuries) {
    const player = league.teams[team].players.find(player => player.name === 'Casey Mittelstadt');
    injuryReport = { v: 1, entries: [[player.id, player.name, 2]] };
    assert.deepEqual(report.injuryReport, injuryReport);
  }
}
const rng = keyedRng(seed);
const draws = Array.from({ length: 2048 }, rng);
const labels = checkInjuries ? [
  ['Home vs Dallas Stars', 'Win'], ['Away at New York Rangers', 'Win'],
  ['Away at Vegas Golden Knights', 'Win'], ['Home vs Nashville Predators', 'Loss'],
] : nhl ? [
  ['Home vs Dallas Stars', 'Win'], ['Away at New York Rangers', 'OT loss'],
  ['Away at Vegas Golden Knights', 'Loss'], ['Home vs Nashville Predators', 'Win'],
] : [
  ['Away at Colorado Rockies', 'Win'], ['Home vs Atlanta Braves', 'Loss'], ['Home vs Miami Marlins', 'Loss'],
  ['Away at Milwaukee Brewers', 'Loss'], ['Away at Los Angeles Angels', 'Win'], ['Home vs Los Angeles Dodgers', 'Loss'],
];
if (process.argv.includes('--fixture-only')) {
  console.log(`${sport.toUpperCase()} ${league.season}: ${outcomes.length} fixtures and original outcomes verified for the opening round`);
  if (checkGoalScores) console.log('NHL goal fixture verified exact winners and a one-goal overtime margin.');
  if (checkPlayoffGoals) {
    const playoff = runNhlFoPlayoffs(league, keyedRng('NHL playoff goal native preflight'));
    checkPlayoffScorebook(playoff.series, league.season);
    console.log('NHL playoff goal fixture verified all 15 exact series totals and clinchers.');
  }
  if (checkInjuries) console.log('Casey Mittelstadt: accepted engine diagnosis of 2 recovery rounds.');
  process.exit(0);
}

function checkSettledGoals(goalRound, playedRound) {
  assert.equal(goalRound.round, playedRound.round);
  assert.equal(goalRound.games.length, 4);
  goalRound.games.forEach(([index, home, away, homeGoals, awayGoals, overtime], i) => {
    const saved = playedRound.gameOutcomes[i];
    assert.deepEqual([index, home, away, overtime], [saved.fixtureIndex, saved.home, saved.away, saved.overtime]);
    assert([homeGoals, awayGoals].every(score => Number.isInteger(score) && score >= 0));
    assert.equal(homeGoals > awayGoals ? home : away, saved.winner);
    assert.equal(homeGoals === awayGoals, false);
    if (overtime) assert.equal(Math.abs(homeGoals - awayGoals), 1);
  });
}

function checkPlayoffScorebook(rows, season) {
  assert.equal(rows.length, 15);
  rows.forEach(({ home, away, homeWins, awayWins, winner, goalScores }, i) => {
    assert.deepEqual([goalScores.v, goalScores.season, goalScores.round, goalScores.home, goalScores.away], [1, season, 21 + i, home, away]);
    assert.equal(goalScores.games.length, homeWins + awayWins);
    let firstWins = 0;
    let secondWins = 0;
    goalScores.games.forEach(([index, gameWinner, homeGoals, awayGoals], game) => {
      assert.equal(index, game);
      assert(firstWins < 4 && secondWins < 4, 'A playoff series already ended.');
      assert([homeGoals, awayGoals].every(score => Number.isInteger(score) && score >= 0) && homeGoals !== awayGoals);
      assert.equal(gameWinner, homeGoals > awayGoals ? home : away);
      if (gameWinner === home) firstWins += 1;
      else secondWins += 1;
    });
    assert.deepEqual([firstWins, secondWins], [homeWins, awayWins]);
    assert.equal(goalScores.games.at(-1)[1], winner);
  });
}

const browser = await chromium.launch({ args: ['--no-proxy-server', '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1',
  '--disk-cache-size=8388608', '--media-cache-size=1048576'] });
try {
  for (const width of [390, 1280]) {
    const context = await browser.newContext({ viewport: { width, height: 844 }, reducedMotion: 'reduce', serviceWorkers: 'block' });
    try {
      await context.addInitScript(({ key, initial }) => {
        if (sessionStorage.getItem('front-office-outcome-proof')) return;
        sessionStorage.setItem('front-office-outcome-proof', '1');
        if (initial !== null) localStorage.setItem(key, initial);
        localStorage.setItem('cookie-consent', 'essential');
        localStorage.setItem('cookie-consent-v2', JSON.stringify({ version: 2, advertising: false, analytics: false, updatedAt: Date.now() }));
      }, { key, initial: checkGoalScores ? null : initial });
      await context.routeWebSocket('**/*', ws => ws.close());
      await context.route('**/*', route => new URL(route.request().url()).origin === base.origin ? route.continue() : route.abort());
      const page = await context.newPage();
      const errors = [];
      page.on('pageerror', error => errors.push(error.message));
      const raw = () => page.evaluate(key => localStorage.getItem(key), key);
      const open = () => page.getByText('Play', { exact: true }).click();
      const round = page.getByRole('region', { name: 'Round results' });
      const lines = round.getByRole('list', { name: 'Game outcomes' });
      const injuries = round.getByRole('list', { name: 'Recorded injuries' });
      const playoffPanel = page.getByRole('region', { name: 'Modeled playoff game scores' });
      const club = id => { const row = NHL_TEAM_MAP.get(id); return `${row.city} ${row.name}`; };
      const playoffSeriesTitle = row => `${row.name} · ${club(row.home)} vs ${club(row.away)}`;
      const showPlayoffScore = async row => {
        const outer = playoffPanel.getByText('Modeled playoff game scores', { exact: true });
        if (!await outer.evaluate(summary => summary.parentElement.open)) await outer.click();
        const name = playoffPanel.getByText(playoffSeriesTitle(row), { exact: true });
        if (!await name.evaluate(summary => summary.parentElement.open)) await name.click();
        const results = name.locator('..').getByRole('list', { name: 'Game scores' });
        assert.deepEqual(await results.getByRole('listitem').evaluateAll(items => items.map(item => Array.from(item.children, node => node.textContent))),
          row.goalScores.games.map(([index, , home, away]) => [`Game ${index + 1}`, `${club(row.home)} ${home} · ${club(row.away)} ${away}`]));
        assert.equal(await results.locator('time').count(), 0);
        assert.doesNotMatch(await results.innerText(), /overtime|regulation|home vs|away at/i);
      };
      const expectInjury = async () => {
        await injuries.waitFor();
        assert.deepEqual(await injuries.getByRole('listitem').allTextContents(), ['Casey Mittelstadt · 2 rounds out']);
      };
      const period = round.getByRole('group', { name: 'Modeled round window' });
      const expectPeriod = async expected => {
        await period.waitFor();
        assert.deepEqual(await period.locator('time').evaluateAll(nodes => nodes.map(node => node.dateTime)), expected);
      };
      const displayed = () => lines.getByRole('listitem').evaluateAll(items =>
        items.map(item => Array.from(item.children, node => node.textContent.trim())));
      let firstRoundDisplay = labels;
      const expectWinnerOnly = async description => {
        await lines.waitFor();
        assert.deepEqual(await displayed(), labels);
        assert.doesNotMatch(await lines.innerText(), /\bgoals?\b|\b\d+\s*[-:\u2013]\s*\d+\b/i, description);
      };
      const waitForSavedRound = number => page.waitForFunction(({ key, number }) =>
        JSON.parse(localStorage.getItem(key))?.lastRound?.round === number, { key, number });

      await page.goto(`${base.origin}/${sport}-front-office`);
      if (checkGoalScores) {
        await page.getByRole('button', { name: /Boston Bruins/ }).click();
        await page.waitForFunction(key => localStorage.getItem(key) !== null, key);
        const fresh = JSON.parse(await raw());
        assert.deepEqual(fresh.league.roundGoals, openingGoals(fresh.league.season), 'The real opening enrolls only new worlds in goal scoring.');
        if (checkPlayoffGoals) assert.equal(fresh.league.playoffGoalScoring, 1, 'The real opening opts in to playoff game scores.');
        assert.deepEqual(fresh.league.regularCalendar, openingWindow);
        await page.evaluate(({ key, initial }) => localStorage.setItem(key, initial), { key, initial });
        await page.reload();
      }
      await open();
      assert.equal(await raw(), initial);
      await page.evaluate(sequence => {
        const random = Math.random;
        let next = 0;
        Math.random = () => next < sequence.length ? sequence[next++] : random();
      }, draws);
      if (checkGoalScores) {
        await page.evaluate(key => {
          const write = Storage.prototype.setItem;
          window.goalWrite = { refused: null, allowed: false };
          Storage.prototype.setItem = function(saveKey, value) {
            if (this === localStorage && saveKey === key && !window.goalWrite.allowed && JSON.parse(value).lastRound?.round === 1) {
              window.goalWrite.refused = value;
              return;
            }
            return write.call(this, saveKey, value);
          };
        }, key);
      }
      await page.getByRole('button', { name: /^Play Round 1\b/ }).click();
      if (checkGoalScores) {
        const retry = page.getByRole('button', { name: 'Retry save', exact: true });
        await retry.waitFor();
        assert.equal(await raw(), initial);
        await expectWinnerOnly('NHL round score is held until the ignored write succeeds.');
        const refused = await page.evaluate(() => {
          window.goalWrite.allowed = true;
          return window.goalWrite.refused;
        });
        assert(refused);
        await retry.click();
        await page.waitForFunction(({ key, refused }) => localStorage.getItem(key) === refused, { key, refused });
      }
      await waitForSavedRound(1);
      const firstSave = JSON.parse(await raw());
      assert.deepEqual(firstSave.roundHistory.rounds[0].gameOutcomes, outcomes);
      if (checkGoalScores) {
        const goals = firstSave.league.roundGoals.rounds[0];
        checkSettledGoals(goals, firstSave.roundHistory.rounds[0]);
        firstRoundDisplay = goals.games.map(([, home, , homeGoals, awayGoals], i) => [
          labels[i][0], labels[i][1] + ' · ' + (home === team ? [homeGoals, awayGoals] : [awayGoals, homeGoals]).join('-'),
        ]);
      }
      assert.deepEqual(await displayed(), firstRoundDisplay);
      if (checkInjuries) {
        assert.deepEqual(JSON.parse(await raw()).lastRound.injuryReport, injuryReport);
        await expectInjury();
      }
      if (checkOutcomeReport && !checkGoalScores) await expectWinnerOnly('Current NHL Round 1 must keep the recorded outcomes without a goal score');
      if (checkCalendar) await expectPeriod(['2026-09-29', '2026-10-08']);
      await page.getByRole('button', { name: /^Play Round 2\b/ }).click();
      await waitForSavedRound(2);
      let accepted = await raw();
      if (control) {
        const broken = JSON.parse(accepted);
        assert(broken.roundHistory.rounds[0].gameOutcomes[0].winner === team);
        broken.roundHistory.rounds[0].gameOutcomes[0].winner = invalidWinner;
        const changed = JSON.stringify(broken);
        assert.notEqual(changed, accepted);
        accepted = changed;
        await page.evaluate(({ key, changed }) => localStorage.setItem(key, changed), { key, changed });
      }
      await page.reload();
      await open();
      await round.getByRole('combobox', { name: 'Played round' }).selectOption('1');
      await round.getByText(tally).waitFor();
      if (control) assert.equal(await lines.count(), 0, 'Invalid winner leaves only the older aggregate view');
      else assert.deepEqual(await displayed(), firstRoundDisplay);
      if (checkInjuries) {
        assert.deepEqual(JSON.parse(accepted).roundHistory.rounds[0].injuryReport, injuryReport);
        await expectInjury();
      }
      if (checkOutcomeReport && !checkGoalScores) await expectWinnerOnly('Reloaded current NHL Round 1');
      assert.equal(await raw(), accepted);
      assert.deepEqual(errors, []);
      console.log(`${width}px ${control || 'positive'} ${sport.toUpperCase()} outcome receipts passed`);
      if (archive) {
        for (let n = 3; n < 20; n++) {
          await page.getByRole('button', { name: `Play Round ${n}`, exact: true }).click();
          await waitForSavedRound(n);
        }
        let beforeFinal;
        if (checkPlayoffGoals) {
          beforeFinal = await raw();
          await page.evaluate(key => {
            const write = Storage.prototype.setItem;
            window.playoffGoalWrite = { refused: null, allowed: false };
            Storage.prototype.setItem = function(saveKey, value) {
              if (this === localStorage && saveKey === key && !window.playoffGoalWrite.allowed && JSON.parse(value).phase === 'recap') {
                window.playoffGoalWrite.refused = value;
                return;
              }
              return write.call(this, saveKey, value);
            };
          }, key);
        }
        await page.getByRole('button', { name: 'Final stretch + playoffs', exact: true }).click();
        if (checkPlayoffGoals) {
          const retry = page.getByRole('button', { name: 'Retry save', exact: true });
          await retry.waitFor();
          assert.equal(await raw(), beforeFinal);
          assert.equal(await playoffPanel.count(), 0);
          const refused = await page.evaluate(() => {
            window.playoffGoalWrite.allowed = true;
            return window.playoffGoalWrite.refused;
          });
          assert(refused);
          await retry.click();
          await page.waitForFunction(({ key, refused }) => localStorage.getItem(key) === refused, { key, refused });
        }
        await page.waitForFunction(key => JSON.parse(localStorage.getItem(key))?.phase === 'recap', key);
        const recapBytes = await raw();
        const recap = JSON.parse(recapBytes);
        assert.equal(recap.roundHistory.rounds.length, 20);
        assert.equal(recap.roundHistory.rounds.flatMap(row => row.gameOutcomes).length, 80);
        if (checkGoalScores) {
          assert.equal(recap.league.roundGoals.rounds.length, 20);
          recap.league.roundGoals.rounds.forEach((goalRound, i) => checkSettledGoals(goalRound, recap.roundHistory.rounds[i]));
        }
        if (checkPlayoffGoals) {
          checkPlayoffScorebook(recap.postseason.series, recap.league.season);
          await showPlayoffScore(recap.postseason.series.at(-1));
        }
        if (legacyArchive) {
          assert(recap.lastRound && recap.postseason.series.length === 15);
          delete recap.roundHistory;
          delete recap.lastRound;
          const earlier = JSON.stringify(recap);
          assert.notEqual(earlier, recapBytes);
          await page.evaluate(({ key, earlier }) => localStorage.setItem(key, earlier), { key, earlier });
        }
        await page.reload();
        await page.getByRole('button', { name: 'Go to the draft', exact: true }).click();
        await page.waitForFunction(key => JSON.parse(localStorage.getItem(key))?.phase === 'draft', key);
        const draft = JSON.parse(await raw());
        assert.deepEqual(draft.postseason, recap.postseason);
        assert.deepEqual(draft.roundHistory, recap.roundHistory);
        if (checkOutcomeReport) {
          await page.evaluate(({ key, season }) => {
            const write = Storage.prototype.setItem;
            window.outcomeRollover = { refused: [], allowed: false };
            Storage.prototype.setItem = function(saveKey, value) {
              if (this === localStorage && saveKey === key && !window.outcomeRollover.allowed && JSON.parse(value).league.season === season + 1) {
                window.outcomeRollover.refused.push(value);
                throw new DOMException('outcome archive rollover control', 'QuotaExceededError');
              }
              return write.call(this, saveKey, value);
            };
          }, { key, season: recap.league.season });
        }
        let refusedRollover = false;
        for (let i = 0; i < 8; i++) {
          const before = await raw();
          if (JSON.parse(before).phase === 'hub') break;
          await page.getByRole('region', { name: 'Draft prospects' }).getByRole('button', { name: /· age \d+/ }).first().click();
          await page.waitForFunction(({ key, before }) =>
            localStorage.getItem(key) !== before || !!window.outcomeRollover?.refused.length, { key, before });
          if (!checkOutcomeReport) continue;
          const refused = await page.evaluate(() => window.outcomeRollover.refused);
          if (!refused.length) continue;
          assert.equal(refused.length, 1);
          assert.equal(await raw(), before);
          await page.evaluate(() => { window.outcomeRollover.allowed = true; });
          await page.getByRole('button', { name: 'Retry save', exact: true }).click();
          await page.waitForFunction(({ key, value }) => localStorage.getItem(key) === value, { key, value: refused[0] });
          refusedRollover = true;
          break;
        }
        if (checkOutcomeReport) assert(refusedRollover, 'NHL archive rollover must retry the exact refused bytes');
        const rolled = await raw();
        const settled = JSON.parse(rolled);
        assert.equal(settled.phase, 'hub');
        assert.equal(settled.league.season, recap.league.season + 1);
        assert.equal(settled.league.round, 1);
        const edition = settled.league.roundArchive[0];
        if (checkGoalScores) {
          assert.deepEqual(edition.roundGoals, recap.league.roundGoals);
          assert.deepEqual(settled.league.roundGoals, openingGoals(settled.league.season));
        }
        if (checkCalendar) {
          assert.deepEqual(edition.calendar, openingWindow);
          assert.deepEqual(settled.league.regularCalendar, nextWindow);
        }
        assert(edition?.postseason, 'The accepted draft must preserve the settled playoff series.');
        assert.equal(edition.season, recap.league.season);
        assert.equal(recap.postseason.series.length, 15);
        assert.deepEqual(edition.postseason, { series: recap.postseason.series, champion: recap.postseason.champion });
        assert.deepEqual(edition.rounds, (recap.roundHistory?.rounds ?? []).map(row => ({
          round: row.round, wins: row.wins, losses: row.losses, otLosses: row.otLosses,
          booked: row.gameOutcomes.map(game => [game.fixtureIndex, game.home, game.away]),
          outcomes: row.gameOutcomes.map(game => [game.winner, game.overtime]),
          ...(row.injuryReport ? { injuryReport: row.injuryReport } : {}),
        })));
        await page.reload();
        await open();
        if (legacyArchive) {
          await round.getByRole('heading', { name: `${recap.league.season} · Season results`, exact: true }).waitFor();
          assert.equal(await round.getByRole('combobox', { name: 'Played round' }).count(), 0);
          assert.equal(await lines.count(), 0);
        } else {
          await round.getByRole('combobox', { name: 'Played round' }).selectOption('1');
          await round.getByText(tally, { exact: true }).waitFor();
          assert.deepEqual(await displayed(), firstRoundDisplay);
          if (checkOutcomeReport && !checkGoalScores) await expectWinnerOnly('Archived NHL Round 1 must keep the same results without a goal score');
          if (checkInjuries) await expectInjury();
        }
        if (checkCalendar) {
          await expectPeriod(['2026-09-29', '2026-10-08']);
          await round.getByRole('combobox', { name: 'Played round' }).selectOption('20');
          await expectPeriod(['2027-04-02', '2027-04-10']);
          await round.getByRole('combobox', { name: 'Played round' }).selectOption('1');
          const badCalendar = JSON.parse(rolled);
          badCalendar.league.roundArchive[0].calendar.sport = 'mlb';
          const damaged = JSON.stringify(badCalendar);
          assert.notEqual(damaged, rolled);
          await page.evaluate(({ key, damaged }) => localStorage.setItem(key, damaged), { key, damaged });
          await page.reload();
          await open();
          await round.getByRole('combobox', { name: 'Played round' }).selectOption('1');
          assert.equal(await period.count(), 0);
          assert.deepEqual(await displayed(), firstRoundDisplay);
          assert.equal(await raw(), damaged);
          await page.evaluate(({ key, rolled }) => localStorage.setItem(key, rolled), { key, rolled });
          await page.reload();
          await open();
          await round.getByRole('combobox', { name: 'Played round' }).selectOption('1');
          await expectPeriod(['2026-09-29', '2026-10-08']);
          console.log(`${width}px NHL held both season windows and omitted only the damaged archived date.`);
        }
        await round.getByText('Playoff series', { exact: true }).click();
        const visibleSeries = round.getByRole('list', { name: 'Saved playoff series' }).getByRole('listitem');
        assert.deepEqual(await visibleSeries.evaluateAll(rows => rows.map(row => [...row.children].map(child => child.textContent))),
          recap.postseason.series.map(row => [row.name, `${club(row.home)} ${row.homeWins}`, `${club(row.away)} ${row.awayWins}`]));
        assert.equal(await raw(), rolled);
        if (legacyArchive) {
          assert.deepEqual(errors, []);
          console.log(`${width}px NHL ${edition.season} playoffs-only archive reopened 15 exact series with no regular round rows`);
          continue;
        }
        if (checkPlayoffGoals) {
          const firstSeries = edition.postseason.series[0];
          const finalSeries = edition.postseason.series.at(-1);
          await showPlayoffScore(finalSeries);
          for (const variant of ['conflicting winner', 'older totals-only playoffs']) {
            const changed = JSON.parse(rolled);
            const savedSeries = changed.league.roundArchive[0].postseason.series;
            if (variant === 'conflicting winner') {
              const game = savedSeries[0].goalScores.games[0];
              game[1] = game[1] === firstSeries.home ? firstSeries.away : firstSeries.home;
            } else {
              savedSeries.forEach(series => { delete series.goalScores; });
            }
            const bytes = JSON.stringify(changed);
            assert.notEqual(bytes, rolled);
            await page.evaluate(({ key, bytes }) => localStorage.setItem(key, bytes), { key, bytes });
            await page.reload();
            await open();
            await round.getByText('Playoff series', { exact: true }).click();
            assert.equal(await visibleSeries.count(), 15);
            if (variant === 'conflicting winner') {
              assert.equal(await playoffPanel.getByText(playoffSeriesTitle(firstSeries), { exact: true }).count(), 0);
              await showPlayoffScore(finalSeries);
            } else {
              assert.equal(await playoffPanel.count(), 0);
            }
            assert.equal(await raw(), bytes);
          }
          const gameCount = recap.postseason.series.reduce((total, series) => total + series.goalScores.games.length, 0);
          console.log(`${width}px NHL verified ${gameCount} accepted playoff game scores across 15 series, retried the exact finals save and reopened the final. A conflicting winner left the other series scores and all aggregates available.`);
        }
        if (checkGoalScores) {
          for (const variant of ['two-goal OT margin', 'older winner-only']) {
            const changed = JSON.parse(rolled);
            const scoredEdition = changed.league.roundArchive[0];
            if (variant === 'older winner-only') {
              delete scoredEdition.roundGoals;
              delete changed.league.roundGoals;
            } else {
              const goal = scoredEdition.roundGoals.rounds[0].games.find(game => game[5]);
              assert(goal && Math.abs(goal[3] - goal[4]) === 1, 'The invalid margin control requires an actual one-goal overtime result.');
              if (goal[3] > goal[4]) goal[3] += 1;
              else goal[4] += 1;
            }
            const bytes = JSON.stringify(changed);
            assert.notEqual(bytes, rolled);
            await page.evaluate(({ key, bytes }) => localStorage.setItem(key, bytes), { key, bytes });
            await page.reload();
            await open();
            await round.getByRole('combobox', { name: 'Played round' }).selectOption('1');
            await round.getByText('Goal totals are unavailable for this round.').waitFor();
            await expectWinnerOnly(variant);
            assert.equal(await round.getByText('Playoff series', { exact: true }).count(), 1);
            assert.equal(await raw(), bytes);
          }
          console.log(`${width}px NHL opened a scored world, verified all 80 settled goals, retried exact rollover, and reopened exact scores, the earlier winner-only report and an impossible overtime margin control.`);
        }
        if (checkInjuries) {
          for (const variant of ['legacy', 'unsupported version']) {
            const changed = JSON.parse(rolled);
            const first = changed.league.roundArchive[0].rounds[0];
            assert.deepEqual(first.injuryReport, injuryReport);
            if (variant === 'legacy') delete first.injuryReport;
            else first.injuryReport.v = 2;
            const bytes = JSON.stringify(changed);
            assert.notEqual(bytes, rolled);
            await page.evaluate(({ key, bytes }) => localStorage.setItem(key, bytes), { key, bytes });
            await page.reload();
            await open();
            await round.getByRole('combobox', { name: 'Played round' }).selectOption('1');
            await round.getByText(tally, { exact: true }).waitFor();
            assert.equal(await injuries.count(), 0);
            assert.deepEqual(await displayed(), labels);
            assert.equal(await round.getByText('Playoff series', { exact: true }).count(), 1);
            assert.equal(await raw(), bytes);
          }
          console.log(`${width}px NHL accepted Casey Mittelstadt’s 2-round diagnosis, reopened it after Round 2 and rollover, and kept exact legacy and unsupported receipt bytes.`);
        }
        const badPostseason = JSON.parse(rolled);
        const final = badPostseason.league.roundArchive[0].postseason.series.at(-1);
        final.awayWins = final.homeWins;
        const badPostseasonBytes = JSON.stringify(badPostseason);
        assert.notEqual(badPostseasonBytes, rolled);
        await page.evaluate(({ key, bytes }) => localStorage.setItem(key, bytes), { key, bytes: badPostseasonBytes });
        await page.reload();
        await open();
        await round.getByRole('combobox', { name: 'Played round' }).selectOption('1');
        await round.getByText(tally, { exact: true }).waitFor();
        assert.deepEqual(await displayed(), firstRoundDisplay);
        assert.equal(await round.getByText('Playoff series', { exact: true }).count(), 0);
        assert.equal(await raw(), badPostseasonBytes);
        edition.rounds[0].outcomes[0][0] = invalidWinner;
        const damaged = JSON.stringify(settled);
        assert.notEqual(damaged, rolled);
        await page.evaluate(({ key, damaged }) => localStorage.setItem(key, damaged), { key, damaged });
        await page.reload();
        await open();
        await round.getByRole('combobox', { name: 'Played round' }).selectOption('1');
        await round.getByText(tally, { exact: true }).waitFor();
        assert.equal(await lines.count(), 0);
        assert.equal(await raw(), damaged);
        assert.deepEqual(errors, []);
        console.log(`${width}px NHL offseason reopened 80 own-club outcomes and 15 series totals, with independent archived corruption controls`);
        if (checkOutcomeReport && !checkGoalScores) console.log(`${width}px NHL current, reloaded and archived reports kept the saved results without goal scores after exact refusal and retry.`);
      }
    } finally {
      await context.close();
    }
  }
} finally {
  await browser.close();
}
