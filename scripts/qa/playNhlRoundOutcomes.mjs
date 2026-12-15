// Run against a built loopback site. FO_ROUND_OUTCOME_SPORT=mlb selects the baseball board.
// Set NHL_ROUND_OUTCOME_CONTROL or MLB_ROUND_OUTCOME_CONTROL to wrong-winner for the selected sport.
// NHL_ROUND_OUTCOME_ARCHIVE=1 extends the NHL walk through a saved offseason and archive reopen.
// NHL_ROUND_OUTCOME_ARCHIVE=legacy uses the same played recap with its regular receipts removed.
// Add --outcome-report to the NHL archive walk to exercise retry and check winner-only reports.
// Add --injury-report to that walk to verify an actual diagnosis and reject an unsupported archived receipt.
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
const checkCalendar = process.argv.includes('--calendar');
const checkOutcomeReport = process.argv.includes('--outcome-report');
const checkInjuries = process.argv.includes('--injury-report');
assert(!archive || (nhl && !control), 'The NHL archive walk has its own saved-outcome control.');
assert(!checkCalendar || (archive && !legacyArchive));
assert(!checkOutcomeReport || (nhl && archive && !legacyArchive));
assert(!checkInjuries || checkOutcomeReport);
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
    ${archive ? "export { NHL_TEAM_MAP } from './src/data/conquestDataNhl';" : ''}
    export { keyedRng } from './src/lib/keyedRng';
    export { createFoRegularCalendar } from './src/lib/foRegularCalendar';
  ` },
  bundle: true, format: 'esm', platform: 'node', write: false, tsconfig: 'tsconfig.app.json',
});
const { initLeague, bookSeason, keyedRng, NHL_TEAM_MAP, createFoRegularCalendar, simNhlRound } = await import(`data:text/javascript;base64,${Buffer.from(source.outputFiles[0].text).toString('base64')}`);
const league = initLeague(keyedRng(nhl ? 'NHL accepted outcome team' : 'MLB accepted outcome roster'));
const openingWindow = { v: 1, sport: 'nhl', opening: '2026-09-29', finalDay: '2027-04-10' };
const nextWindow = { ...openingWindow, opening: '2027-09-29', finalDay: '2028-04-10' };
if (checkCalendar) {
  league.regularCalendar = createFoRegularCalendar('nhl', league.season);
  assert.deepEqual(league.regularCalendar, openingWindow);
}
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
  const report = simNhlRound(structuredClone(league), team, keyedRng(seed), { recordGameOutcomes: true, recordInjuries: checkInjuries });
  assert.deepEqual(report.gameOutcomes, outcomes);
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
  if (checkInjuries) console.log('Casey Mittelstadt: accepted engine diagnosis of 2 recovery rounds.');
  process.exit(0);
}

const browser = await chromium.launch({ args: ['--no-proxy-server', '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1'] });
try {
  for (const width of [390, 1280]) {
    const context = await browser.newContext({ viewport: { width, height: 844 }, reducedMotion: 'reduce', serviceWorkers: 'block' });
    try {
      await context.addInitScript(({ key, initial }) => {
        if (sessionStorage.getItem('front-office-outcome-proof')) return;
        sessionStorage.setItem('front-office-outcome-proof', '1');
        localStorage.setItem(key, initial);
        localStorage.setItem('cookie-consent', 'essential');
        localStorage.setItem('cookie-consent-v2', JSON.stringify({ version: 2, advertising: false, analytics: false, updatedAt: Date.now() }));
      }, { key, initial });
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
      const expectWinnerOnly = async description => {
        await lines.waitFor();
        assert.deepEqual(await displayed(), labels);
        assert.doesNotMatch(await lines.innerText(), /\bgoals?\b|\b\d+\s*[-:\u2013]\s*\d+\b/i, description);
      };
      const waitForSavedRound = number => page.waitForFunction(({ key, number }) =>
        JSON.parse(localStorage.getItem(key))?.lastRound?.round === number, { key, number });

      await page.goto(`${base.origin}/${sport}-front-office`);
      await open();
      assert.equal(await raw(), initial);
      await page.evaluate(sequence => {
        const random = Math.random;
        let next = 0;
        Math.random = () => next < sequence.length ? sequence[next++] : random();
      }, draws);
      await page.getByRole('button', { name: /^Play Round 1\b/ }).click();
      await waitForSavedRound(1);
      assert.deepEqual(JSON.parse(await raw()).roundHistory.rounds[0].gameOutcomes, outcomes);
      assert.deepEqual(await displayed(), labels);
      if (checkInjuries) {
        assert.deepEqual(JSON.parse(await raw()).lastRound.injuryReport, injuryReport);
        await expectInjury();
      }
      if (checkOutcomeReport) await expectWinnerOnly('Current NHL Round 1 must keep the recorded outcomes without a goal score');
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
      else assert.deepEqual(await displayed(), labels);
      if (checkInjuries) {
        assert.deepEqual(JSON.parse(accepted).roundHistory.rounds[0].injuryReport, injuryReport);
        await expectInjury();
      }
      if (checkOutcomeReport) await expectWinnerOnly('Reloaded current NHL Round 1');
      assert.equal(await raw(), accepted);
      assert.deepEqual(errors, []);
      console.log(`${width}px ${control || 'positive'} ${sport.toUpperCase()} outcome receipts passed`);
      if (archive) {
        for (let n = 3; n < 20; n++) {
          await page.getByRole('button', { name: `Play Round ${n}`, exact: true }).click();
          await waitForSavedRound(n);
        }
        await page.getByRole('button', { name: 'Final stretch + playoffs', exact: true }).click();
        await page.waitForFunction(key => JSON.parse(localStorage.getItem(key))?.phase === 'recap', key);
        const recapBytes = await raw();
        const recap = JSON.parse(recapBytes);
        assert.equal(recap.roundHistory.rounds.length, 20);
        assert.equal(recap.roundHistory.rounds.flatMap(row => row.gameOutcomes).length, 80);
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
          assert.deepEqual(await displayed(), labels);
          if (checkOutcomeReport) await expectWinnerOnly('Archived NHL Round 1 must keep the same results without a goal score');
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
          assert.deepEqual(await displayed(), labels);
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
        const club = id => { const row = NHL_TEAM_MAP.get(id); return `${row.city} ${row.name}`; };
        assert.deepEqual(await visibleSeries.evaluateAll(rows => rows.map(row => [...row.children].map(child => child.textContent))),
          recap.postseason.series.map(row => [row.name, `${club(row.home)} ${row.homeWins}`, `${club(row.away)} ${row.awayWins}`]));
        assert.equal(await raw(), rolled);
        if (legacyArchive) {
          assert.deepEqual(errors, []);
          console.log(`${width}px NHL ${edition.season} playoffs-only archive reopened 15 exact series with no regular round rows`);
          continue;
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
        assert.deepEqual(await displayed(), labels);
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
        if (checkOutcomeReport) console.log(`${width}px NHL current, reloaded and archived reports kept the saved results without goal scores after exact refusal and retry.`);
      }
    } finally {
      await context.close();
    }
  }
} finally {
  await browser.close();
}
