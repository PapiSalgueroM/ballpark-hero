// Run against a built loopback site. --fixture-only verifies the real completed season without Chromium.
// Add --calendar to verify the original regular-season window and the next accepted date.
import '../lib/offlineTransport.cjs';
import assert from 'node:assert/strict';
import { buildSync } from 'esbuild';

const base = new URL(process.env.BASE ?? 'http://127.0.0.1:4271');
assert(base.protocol === 'http:' && base.hostname === '127.0.0.1');
const key = 'nba-front-office-save-v1';
const injuryMode = process.argv.includes('--injury-report');
const calendarMode = process.argv.includes('--calendar');
const legacy = process.argv.includes('--legacy-only');
const dated = calendarMode && !legacy;
const { outputFiles } = buildSync({
  stdin: { resolveDir: process.cwd(), loader: 'ts', contents: `
    import { initNbaLeague, NBA_ROUNDS, nbaTipOff, simRound, runNbaPlayoffs } from './src/lib/nbaFrontOffice';
    import { nbaCloseSeasonStats } from './src/lib/nbaSeasonStats';
    import { appendFoRoundHistory, foRatingChanges } from './src/lib/foRoundHistory';
    import { isSavedFrontOfficePostseason } from './src/lib/frontOfficeSave';
    import { createFoRegularCalendar } from './src/lib/foRegularCalendar';
    import { keyedRng } from './src/lib/keyedRng';

    const league = initNbaLeague(keyedRng('NBA classic preserved results roster'));
    ${dated ? "league.regularCalendar = createFoRegularCalendar('nba', league.season);" : ''}
    league.inSeasonRatings = true;
    const rng = keyedRng('NBA classic preserved results season');
    const myTeam = 'BOS';
    nbaTipOff(league, rng, myTeam);
    let roundHistory = null, lastRound = null;
    for (let round = 1; round <= NBA_ROUNDS; round++) {
      league.round = round;
      const opening = new Map(league.teams[myTeam].players.map(player => [player.id, player.ovr]));
      const report = simRound(league, myTeam, rng, ${injuryMode ? '{ recordInjuries: true }' : 'undefined'});
      const result = { round, team: myTeam, season: league.season, wins: report.myWins, losses: report.myLosses, notes: report.notes.slice(0, 4),
        ...(report.injuryReport ? { injuryReport: report.injuryReport } : {}) };
      roundHistory = appendFoRoundHistory(roundHistory, lastRound, result, foRatingChanges(league.teams[myTeam].players, opening));
      lastRound = result;
    }
    const postseason = runNbaPlayoffs(league, rng);
    league.champions.push({ season: league.season, team: postseason.champion });
    nbaCloseSeasonStats(league);
    if (!isSavedFrontOfficePostseason(postseason, league, 'NBA')) throw new Error('NBA fixture did not settle its postseason');
    export const fixture = { league, myTeam, postseason: { ...postseason, gradeLine: null, tax: null }, roundHistory, lastRound,
      phase: 'recap', draftClass: null, picksLeft: 0, trust: 100, seasonsPlayed: 1, titles: 0 };
  ` },
  bundle: true, platform: 'node', format: 'esm', write: false, tsconfig: 'tsconfig.app.json',
});
const { fixture } = await import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64'));
const { season } = fixture.league;
const { champion, series } = fixture.postseason;
const rounds = (legacy ? [] : fixture.roundHistory.rounds).map(({ round, wins, losses, injuryReport }) => (
  { round, wins, losses, ...(injuryReport ? { injuryReport } : {}) }));
const injured = ['Payton Pritchard · 2 rounds out', 'Jordan Walsh · 3 rounds out'];
const calendar = { v: 1, sport: 'nba', opening: '2026-10-20', finalDay: '2027-04-11' };
const nextCalendar = { ...calendar, opening: '2027-10-20', finalDay: '2028-04-11' };
if (calendarMode) assert.deepEqual(fixture.league.regularCalendar, dated ? calendar : undefined);
assert.equal(series.length, 21);
assert.deepEqual(series.at(-1), { name: 'NBA Finals', home: 'BOS', away: 'DEN', homeWins: 2, awayWins: 4, winner: 'DEN' });
if (legacy) {
  delete fixture.roundHistory;
  delete fixture.lastRound;
} else {
  assert.equal(rounds.length, 20);
  const { injuryReport, ...tally } = rounds[10];
  assert.deepEqual(tally, { round: 11, wins: 3, losses: 1 });
  if (injuryMode) assert.deepEqual(injuryReport.entries.map(([, name, count]) => `${name} · ${count} rounds out`), injured);
  else assert.equal(injuryReport, undefined);
  assert.equal(rounds.reduce((games, row) => games + row.wins + row.losses, 0), 80);
}
const input = JSON.stringify(fixture, null, 2);
const expected = [{ v: 1, season, team: fixture.myTeam, rounds, postseason: { champion, series }, ...(dated ? { calendar } : {}) }];
console.log(`Classic NBA ${season}: ${rounds.length} stored round tallies / 21 settled series (${Buffer.byteLength(JSON.stringify(expected[0]))} UTF-8 bytes)`);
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
        window.archiveProbe = { hold: true, refused: [], accepted: [] };
        const set = Storage.prototype.setItem;
        Storage.prototype.setItem = function (item, bytes) {
          if (item !== key || JSON.parse(bytes).league.season !== nextSeason) return set.call(this, item, bytes);
          if (window.archiveProbe.hold) {
            window.archiveProbe.refused.push(bytes);
            throw new DOMException('NBA results archive control', 'QuotaExceededError');
          }
          set.call(this, item, bytes);
          window.archiveProbe.accepted.push(bytes);
        };
      }, { key, nextSeason: season + 1 });
      const page = await context.newPage();
      page.setDefaultTimeout(15_000);
      const read = () => page.evaluate(key => localStorage.getItem(key), key);
      const draft = page.getByRole('button', { name: 'Go to the draft', exact: true });
      const openPlay = () => page.getByText('Play', { exact: true }).click();
      const results = page.getByRole('region', { name: 'Round results', exact: true });
      const playoffButton = results.getByText('Playoff series', { exact: true });
      const diagnosis = results.getByRole('list', { name: 'Recorded injuries', exact: true });
      const archivedWindow = results.getByRole('group', { name: 'Modeled round window', exact: true });
      const upcomingWindow = page.getByRole('group', { name: 'Upcoming modeled round window', exact: true });
      const expectWindow = async (group, start, end) => {
        await group.waitFor();
        assert.deepEqual(await group.locator('time').evaluateAll(times => times.map(time => time.dateTime)), [start, end]);
      };
      const recallPast = async () => {
        if (legacy) {
          await results.getByRole('heading', { name: `${season} · Season results` }).waitFor();
          assert.equal(await results.getByRole('combobox', { name: 'Played round' }).count(), 0);
        } else {
          await results.getByRole('combobox', { name: 'Played round' }).selectOption('11');
          await results.getByText('Won 3 · Lost 1', { exact: true }).waitFor();
        }
      };
      await page.goto(new URL('/nba-front-office', base).href);
      await draft.waitFor();
      if (dated) await expectWindow(archivedWindow, '2027-04-04', '2027-04-11');
      if (process.env.NBA_ROUND_ARCHIVE_BUNDLE) {
        const entry = await page.locator('script[type="module"][src^="/assets/index-"]').getAttribute('src');
        assert.equal(entry, '/assets/' + process.env.NBA_ROUND_ARCHIVE_BUNDLE);
      }
      assert.equal(await read(), input);
      await draft.click();
      await page.waitForFunction(key => JSON.parse(localStorage.getItem(key))?.phase === 'draft', key);
      assert.deepEqual(JSON.parse(await read()).postseason, fixture.postseason);
      assert.deepEqual(JSON.parse(await read()).roundHistory, fixture.roundHistory);
      let before;
      for (let pick = 0; pick < 4; pick++) {
        before = await read();
        await page.getByRole('button', { name: /· age \d+/ }).first().click();
        await page.waitForFunction(({ key, before }) => localStorage.getItem(key) !== before || window.archiveProbe.refused.length, { key, before });
        if (await page.evaluate(() => window.archiveProbe.refused.length)) break;
      }
      const refused = await page.evaluate(() => window.archiveProbe.refused);
      assert.equal(refused.length, 1);
      assert.equal(await read(), before);
      const retryArchive = JSON.parse(refused[0]).league.roundArchive;
      assert(Array.isArray(retryArchive), 'The accepted draft must preserve the settled season tallies and series.');
      assert.deepEqual(retryArchive, expected);
      await page.evaluate(() => { window.archiveProbe.hold = false; });
      await page.getByRole('button', { name: 'Retry save', exact: true }).click();
      await page.waitForFunction(({ key, bytes }) => localStorage.getItem(key) === bytes, { key, bytes: refused[0] });
      assert.deepEqual(await page.evaluate(() => window.archiveProbe.accepted), refused);
      const rolled = await read();
      const next = JSON.parse(rolled);
      assert(next.phase === 'hub' && next.league.season === season + 1 && next.league.round === 1 && next.postseason === null);
      if (calendarMode) assert.deepEqual(next.league.regularCalendar, nextCalendar);
      await page.reload();
      await openPlay();
      await recallPast();
      if (injuryMode && !legacy) assert.deepEqual(await diagnosis.getByRole('listitem').allTextContents(), injured);
      if (dated) await expectWindow(archivedWindow, '2027-01-15', '2027-01-23');
      if (calendarMode && legacy) assert.equal(await archivedWindow.count(), 0);
      await playoffButton.click();
      const list = results.getByRole('list', { name: 'Playoff series', exact: true }).getByRole('listitem');
      assert.equal(await list.count(), 21);
      assert.match(await list.filter({ hasText: 'NBA Finals' }).innerText(), /Boston Celtics 2\s*·\s*Denver Nuggets 4/);
      assert.equal(await read(), rolled);

      if (injuryMode && !legacy) {
        const missingDiagnosis = JSON.parse(rolled);
        assert.equal(missingDiagnosis.league.roundArchive[0].rounds[10].injuryReport.entries[1][2], 3);
        missingDiagnosis.league.roundArchive[0].rounds[10].injuryReport.entries[1][2] = 4;
        const damaged = JSON.stringify(missingDiagnosis);
        await page.evaluate(({ key, damaged }) => {
          window.archiveProbe.hold = false;
          localStorage.setItem(key, damaged);
        }, { key, damaged });
        await page.reload();
        await openPlay();
        await recallPast();
        assert.equal(await diagnosis.count(), 0);
        if (dated) await expectWindow(archivedWindow, '2027-01-15', '2027-01-23');
        await playoffButton.click();
        assert.equal(await list.count(), 21);
        assert.equal(await read(), damaged);
      }

      if (dated) {
        const missingWindow = JSON.parse(rolled);
        assert.equal(missingWindow.league.roundArchive[0].calendar.finalDay, calendar.finalDay);
        missingWindow.league.roundArchive[0].calendar.finalDay = '2027-04-10';
        const damaged = JSON.stringify(missingWindow);
        assert.notEqual(damaged, rolled);
        await page.evaluate(({ key, damaged }) => {
          window.archiveProbe.hold = false;
          localStorage.setItem(key, damaged);
        }, { key, damaged });
        await page.reload();
        await openPlay();
        await recallPast();
        assert.equal(await archivedWindow.count(), 0);
        if (injuryMode) assert.deepEqual(await diagnosis.getByRole('listitem').allTextContents(), injured);
        await playoffButton.click();
        assert.equal(await list.count(), 21);
        assert.equal(await read(), damaged);
      }

      const semi = next.league.roundArchive[0].postseason.series[7];
      const loser = semi.winner === semi.home ? 'away' : 'home';
      semi[loser] = ['ATL', 'BOS', 'CLE'].find(team => team !== semi.home && team !== semi.away);
      const altered = JSON.stringify(next);
      assert.notEqual(altered, rolled);
      await page.evaluate(({ key, altered }) => {
        window.archiveProbe.hold = false;
        localStorage.setItem(key, altered);
      }, { key, altered });
      await page.reload();
      await openPlay();
      if (legacy) assert.equal(await results.count(), 0);
      else {
        await recallPast();
        assert.equal(await playoffButton.count(), 0);
        if (injuryMode) assert.deepEqual(await diagnosis.getByRole('listitem').allTextContents(), injured);
      }
      assert.equal(await read(), altered);
      if (calendarMode) {
        await page.evaluate(({ key, rolled }) => {
          window.archiveProbe.hold = false;
          localStorage.setItem(key, rolled);
        }, { key, rolled });
        await page.reload();
        await openPlay();
        await expectWindow(upcomingWindow, '2027-10-20', '2027-10-28');
        await page.evaluate(() => { window.archiveProbe.hold = false; });
        await page.getByRole('button', { name: 'Play Round 1', exact: true }).click();
        await page.waitForFunction(key => JSON.parse(localStorage.getItem(key))?.league.round === 2, key);
        const played = await read();
        await expectWindow(archivedWindow, '2027-10-20', '2027-10-28');
        await expectWindow(upcomingWindow, '2027-10-29', '2027-11-06');
        await page.reload();
        await openPlay();
        await expectWindow(archivedWindow, '2027-10-20', '2027-10-28');
        assert.equal(await read(), played);
        console.log(`${width}px classic NBA ${dated ? 'dated archive and isolated malformed window' : 'undated legacy archive'}; one accepted round advanced the next season’s modeled date through reload.`);
      }
      console.log(`${width}px classic NBA exact rollover refusal/retry; ${legacy ? 'postseason only' : '20 regular tallies'} and 21 stored series; altered progression isolated${injuryMode && !legacy ? '; round diagnoses survived and invalid duration was isolated' : ''}`);
    } finally {
      await context.close();
    }
  }
} finally {
  await browser.close();
}
