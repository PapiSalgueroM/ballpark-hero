// Add --injury-report to verify a real played diagnosis and its optional archive receipt.
// Add --calendar to follow the saved modeled week windows through rollover and reload.
// Add --partial to draft from the tracked earlier compact schedule with one missing fixture.
// Add --playoff-projection to play out a live bracket before reopening those same scores after the draft.
import '../lib/offlineTransport.cjs';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { build } from 'esbuild';

const key = 'front-office-save-v1';
const route = '/front-office';
const withPersonnel = process.argv.includes('--personnel');
const withInjuries = process.argv.includes('--injury-report');
const withCalendar = process.argv.includes('--calendar');
const withPartial = process.argv.includes('--partial') || process.argv.includes('--partial-control');
const withPlayoffProjection = process.argv.includes('--playoff-projection');
assert(!(withPartial && (withCalendar || withInjuries || withPersonnel)), 'Use the older partial fixture on its own.');
assert(!(withPlayoffProjection && (withPartial || withInjuries || withPersonnel)), 'Use the playoff projection with a complete regular schedule.');
const port = Number(process.env.NFL_WEEK_ARCHIVE_PORT || 45341);
const dist = process.env.NFL_WEEK_ARCHIVE_DIST || 'dist';
const base = 'http://127.0.0.1:' + port;
const { outputFiles } = await build({
  stdin: { contents: `
    import { FO_DEPTH } from './src/data/frontOfficeDepth';
    import { initLeague, injuryPass, aiWeeklyMoves, simGame, reviewNflWeekRatings, settleNflWeekResults, runPlayoffs, REGULAR_WEEKS, withPracticeElevations, setTwoTightEndPlan } from './src/lib/frontOffice';
    import { nflTell, nflWhere } from './src/lib/frontOfficeGameDay';
    import { isFrontOfficeSave } from './src/lib/frontOfficeSave';
    ${withPlayoffProjection ? "import { archiveNflPlayoffBook } from './src/lib/frontOfficePostseason'; import { readNflPlayoffMatches } from './src/lib/nflPlayoffMatches';" : ''}
    import { keyedRng } from './src/lib/keyedRng';
    import { createFoRegularCalendar } from './src/lib/foRegularCalendar';
    ${withPartial ? "import earlier from './scripts/data/nflLegacyRecapFixture.json';" : ''}
    const rng = keyedRng(${withInjuries ? "'nfl injury history 0'" : "'NFL native archived regular season'"});
    const myTeam = 'SEA';
    const league = ${withPartial ? 'earlier.league' : `initLeague(${withInjuries ? "keyedRng('NFL Front Office regular archive audit')" : 'rng'}, { depth: FO_DEPTH, userTeam: myTeam })`};
    ${withPartial ? 'league.schedule[0].splice(0, 1);' : ''}
    ${withCalendar ? "league.regularCalendar = createFoRegularCalendar('nfl', league.season);" : ''}
    export const kickoff = { league: structuredClone(league), myTeam, phase: 'hub', trust: 100 };
    export const openingDraws = ${withInjuries ? "Array.from({ length: 6000 }, keyedRng('nfl injury history 0'))" : '[]'};
    for (let week = 1; week <= REGULAR_WEEKS; week++) {
      league.week = week;
      if (${withPersonnel} && week <= 2) {
        if (week === 2) for (const player of league.teams[myTeam].players.filter(player => player.pos === 'TE').slice(1)) player.out = 4;
        if (!setTwoTightEndPlan(league, myTeam, true)) throw new Error('The planned fixture was refused');
      }
      const injuries = [];
      const games = withPracticeElevations(league, myTeam, () => {
        injuryPass(league.teams, rng, undefined, ${withInjuries ? '{ team: myTeam, entries: injuries }' : 'undefined'});
        aiWeeklyMoves(league, myTeam, rng);
        return league.schedule[week - 1].map(game => nflTell(simGame(game, league.teams, rng), league.teams, league.season, nflWhere(week)).game);
      });
      reviewNflWeekRatings(league, myTeam);
      league.schedule[week - 1] = settleNflWeekResults(league, games, myTeam, injuries);
    }
    const { rounds, champion } = runPlayoffs(league.teams, rng);
    league.champions.push({ season: league.season, team: champion });
    const told = rounds.map(round => ({ ...round, games: round.games.map(game => nflTell(game, league.teams, league.season, round.name).game) }));
    export const fixture = { league, myTeam, phase: 'recap', titles: Number(myTeam === champion), seasonsPlayed: 1,
      trust: 100, draftClass: null, picksLeft: 0, postseason: { rounds: told, champion, gradeLine: 'Saved season verdict' } };
    export const admitted = isFrontOfficeSave(fixture, 'NFL', REGULAR_WEEKS);
    ${withPlayoffProjection ? `
      const book = archiveNflPlayoffBook(league, fixture.postseason);
      if (!book || readNflPlayoffMatches(league, league.season, book)?.size !== 13) throw new Error('The full playoff fixture could not be projected.');
      const active = { ...league, week: REGULAR_WEEKS + 1, champions: league.champions.filter(row => row.season !== league.season) };
      const playoffs = { ...book, played: book.played.slice(0, 6) };
      if (readNflPlayoffMatches(active, league.season, playoffs)?.size !== 6) throw new Error('The first playoff slate could not be projected.');
      export const liveFixture = { ...fixture, league: active, worldId: 'd'.repeat(32), phase: 'hub', titles: 0, seasonsPlayed: 0,
        postseason: null, playoffs };
      if (!isFrontOfficeSave(liveFixture, 'NFL', REGULAR_WEEKS)) throw new Error('The real live bracket fixture must be loadable.');
    ` : ''}
  `, loader: 'ts', resolveDir: process.cwd() },
  tsconfig: 'tsconfig.app.json', platform: 'node', bundle: true, write: false, format: 'esm',
});
const { fixture, admitted, kickoff, openingDraws, liveFixture } = await import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64'));
const { season, schedule } = fixture.league;
const calendar = { v: 1, sport: 'nfl', opening: '2026-09-09', finalDay: '2027-01-10' };
const nextCalendar = { ...calendar, opening: '2027-09-09', finalDay: '2028-01-10' };
if (withCalendar) assert.deepEqual(fixture.league.regularCalendar, calendar);
const weeks = schedule.map(games => games.map(game => [game.home, game.away, game.homeScore, game.awayScore]));
const archive = [{ v: withPartial ? 2 : 1, season, weeks, ...(withCalendar ? { calendar } : {}) }];
const injuries = withInjuries ? { team: fixture.myTeam, weeks: schedule.flat().flatMap(game => game.injuryReport ? [game.injuryReport] : []) } : undefined;
const firstDiagnosis = injuries?.weeks[0];
const injuryLabels = ['Leonard Williams · 3 weeks out', 'Rylie Mills · 1 week out', 'Brandon Pili · 3 weeks out'];
if (withInjuries) {
  assert.equal(firstDiagnosis?.week, 1);
  assert.deepEqual(firstDiagnosis.entries.map(([, name, n]) => `${name} · ${n} ${n === 1 ? 'week' : 'weeks'} out`), injuryLabels);
  console.log(`Actual opening diagnoses: ${injuryLabels.join(', ')}`);
}
const plannedGames = schedule.flat().filter(game => game.personnel?.team === fixture.myTeam);
const personnel = withPersonnel ? { team: fixture.myTeam, games: plannedGames.map(game => [game.week, game.home, game.away, game.personnel.result]) } : undefined;
assert.deepEqual(plannedGames.map(game => [game.week, game.personnel.result]), withPersonnel ? [[1, 'used'], [2, 'unavailable']] : []);
const postseason = fixture.postseason.rounds.flatMap(round => round.games.map(({ home, away, homeScore, awayScore, winner }) =>
  ({ home, away, homeScore, awayScore, winner })));
const scoreCount = withPartial ? 271 : 272;
assert(admitted && schedule.flat().length === scoreCount && schedule.flat().every(game => game.winner), 'The real closed fixture needs every settled score.');
if (withPartial) assert.deepEqual(weeks.map(week => week.length), [15, ...Array(16).fill(16)]);
assert.equal(postseason.length, 13, 'The same fixture must carry the full played postseason.');
console.log(`NFL ${season}: ${scoreCount} admitted regular-season finals and 13 admitted playoff finals`);
if (personnel) console.log(`Actual formation outcomes: ${JSON.stringify(personnel)}`);
if (process.argv.includes('--fixture-only')) process.exit(0);

const { chromium } = await import('../lib/playwrightLoader.mjs');
const html = await readFile(join(dist, 'index.html'), 'utf8');
const entry = html.match(/\/assets\/index-[\w-]+\.js/)?.[0];
assert(entry, 'The exact built entry is required.');
if (process.env.NFL_WEEK_ARCHIVE_BUNDLE) assert.equal(entry, '/assets/' + process.env.NFL_WEEK_ARCHIVE_BUNDLE);
const host = spawn(process.execPath, ['scripts/lib/hostLikeServer.mjs', dist, String(port)], { stdio: 'ignore', windowsHide: true });
let browser;
try {
  let serverHtml;
  for (let i = 0; i < 50 && serverHtml !== html; i++) {
    serverHtml = await fetch(base + '/').then(response => response.text()).catch(() => null);
    if (serverHtml !== html) await delay(150);
  }
  assert.equal(serverHtml, html, 'The loopback server must serve the exact built manifest.');
  const entryResponse = await fetch(base + entry);
  assert(entryResponse.ok);
  const sha256 = createHash('sha256').update(Buffer.from(await entryResponse.arrayBuffer())).digest('hex');
  if (process.env.NFL_WEEK_ARCHIVE_SHA256) assert.equal(sha256, process.env.NFL_WEEK_ARCHIVE_SHA256.toLowerCase());
  console.log(`entry ${entry} ${sha256}`);
  browser = await chromium.launch({ args: ['--no-proxy-server', '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1',
    '--disk-cache-size=1048576', '--media-cache-size=1048576'] });
  for (const width of process.argv.includes('--partial-control') ? [390] : [390, 1280]) {
    const context = await browser.newContext({
      viewport: { width, height: 844 }, reducedMotion: 'reduce', serviceWorkers: 'block',
      storageState: { cookies: [], origins: [{ origin: base, localStorage: [{ name: key, value: JSON.stringify(liveFixture ?? fixture) }, { name: 'cookie-consent', value: 'essential' }] }] },
    });
    try {
      await context.route('**/*', request => new URL(request.request().url()).origin === base ? request.continue() : request.abort());
      await context.routeWebSocket('**/*', socket => socket.close());
      await context.addInitScript(({ key, nextSeason }) => {
        const put = Storage.prototype.setItem;
        window.archiveProbe = { hold: false, refused: [], accepted: [] };
        Storage.prototype.setItem = function(storageKey, value) {
          if (this !== localStorage || storageKey !== key) return put.call(this, storageKey, value);
          if (window.archiveProbe.hold && JSON.parse(value).league.season === nextSeason) {
            window.archiveProbe.refused.push(value);
            throw new DOMException('archive rollover control', 'QuotaExceededError');
          }
          put.call(this, storageKey, value);
          window.archiveProbe.accepted.push(value);
        };
      }, { key, nextSeason: season + 1 });
      const page = await context.newPage();
      page.setDefaultTimeout(15000);
      const raw = () => page.evaluate(key => localStorage.getItem(key), key);
      const thisWeek = () => page.getByRole('button').filter({ has: page.getByText('This week', { exact: true }) });
      const grid = name => page.getByRole('region', { name, exact: true }).locator('div.grid > div').evaluateAll(rows =>
        rows.map(row => [row.firstElementChild.textContent, row.lastElementChild.textContent]));
      const scoreLines = week => weeks[week - 1].map(([home, away, hs, as]) => [`${home} ${hs}`, `${as} ${away}`]);
      const diagnosisList = page.getByRole('list', { name: 'Recorded injuries' });
      const weekWindow = page.getByRole('group', { name: 'Modeled week window', exact: true });
      const upcomingWindow = page.getByRole('group', { name: 'Upcoming modeled week window', exact: true });
      const expectWindow = async (group, start, end) => {
        await group.waitFor();
        assert.deepEqual(await group.locator('time').evaluateAll(times => times.map(time => time.dateTime)), [start, end]);
      };
      const expectDiagnosis = async () => {
        await diagnosisList.waitFor();
        assert.deepEqual(await diagnosisList.getByRole('listitem').allTextContents(), injuryLabels);
      };

      await page.goto(base + route, { waitUntil: 'domcontentloaded' });
      let recap = fixture.postseason;
      if (withPlayoffProjection) {
        await thisWeek().click();
        const bracket = page.getByRole('group', { name: 'Playoff rounds' });
        await bracket.getByRole('button', { name: 'Wild Card', exact: true }).click();
        const earlier = await raw();
        assert.equal(earlier, JSON.stringify(liveFixture));
        for (const tie of liveFixture.playoffs.played) {
          const row = page.locator(`[data-bracket-tie="${tie.id}"]`);
          assert.deepEqual(await row.locator('[data-bracket-score]').allTextContents(),
            [String(tie.games[0].homeScore), String(tie.games[0].awayScore)]);
        }
        await bracket.getByRole('button', { name: 'Divisional', exact: true }).click();
        assert((await page.locator('[data-bracket-score]').allTextContents()).every(score => score === ''));
        assert.equal(await raw(), earlier);
        await page.getByRole('button', { name: 'Sim the rest of the playoffs', exact: true }).click();
        await page.waitForFunction(key => JSON.parse(localStorage.getItem(key)).phase === 'recap', key);
        const recapBytes = await raw();
        recap = JSON.parse(recapBytes).postseason;
        assert.equal(recap.rounds.flatMap(round => round.games).length, 13);
        const final = recap.rounds.at(-1);
        assert.equal(final.name, 'Super Bowl');
        const [game] = final.games;
        await page.getByText(new RegExp(`Super Bowl:.*${Math.max(game.homeScore, game.awayScore)}-${Math.min(game.homeScore, game.awayScore)}`)).waitFor();
        await page.reload({ waitUntil: 'domcontentloaded' });
        assert.equal(await raw(), recapBytes);
      }
      if (withCalendar) {
        await page.getByText('Regular-season results', { exact: true }).click();
        await expectWindow(weekWindow, '2027-01-04', '2027-01-10');
      }
      await page.getByRole('button', { name: 'Go to the draft', exact: true }).click();
      await page.waitForFunction(id => JSON.parse(localStorage.getItem(id)).phase === 'draft', key);
      const draft = JSON.parse(await raw());
      assert.deepEqual(draft.postseason, recap);
      assert.deepEqual(draft.league.schedule, schedule);
      await page.evaluate(() => { window.archiveProbe.hold = true; });
      let prior;
      for (let i = 0; i < 12; i++) {
        prior = await raw();
        await page.locator('button[data-draft-prospect]').first().click();
        await page.getByRole('button', { name: 'Confirm draft', exact: true }).click();
        await page.waitForFunction(({ id, prior }) => localStorage.getItem(id) !== prior || window.archiveProbe.refused.length, { id: key, prior });
        if (await page.evaluate(() => window.archiveProbe.refused.length)) break;
      }
      const refused = await page.evaluate(() => window.archiveProbe.refused);
      assert.equal(refused.length, 1);
      assert.equal(await raw(), prior);
      const editions = JSON.parse(refused[0]).league.regularSeasonArchive;
      assert(editions?.length === 1, withPartial ? 'Partial archive missing from the exact prepared draft rollover.' : 'Complete archive missing from the exact prepared draft rollover.');
      const [edition] = editions;
      const { playoffs, personnel: savedPersonnel, injuries: savedInjuries, ...regular } = edition;
      if (personnel) assert(savedPersonnel, 'The accepted draft must preserve both settled personnel decisions.');
      assert.deepEqual(savedPersonnel, personnel);
      assert.deepEqual(savedInjuries, injuries);
      assert.deepEqual([regular], archive, `The retry payload must preserve all ${scoreCount} regular-season scores.`);
      if (withCalendar) assert.deepEqual(JSON.parse(refused[0]).league.regularCalendar, nextCalendar);
      assert(playoffs, 'The retry payload must also preserve the scored playoff bracket.');
      assert.equal(playoffs.season, season);
      assert.equal(playoffs.played.length, 13);
      const recapGames = recap.rounds.flatMap(round => round.games.map(({ home, away, homeScore, awayScore, winner }) =>
        ({ home, away, homeScore, awayScore, winner })));
      assert.deepEqual(playoffs.played.flatMap(tie => tie.games.map(game => ({ home: tie.home, away: tie.away, ...game }))), recapGames);
      await page.evaluate(() => { window.archiveProbe.hold = false; window.archiveProbe.accepted = []; });
      await page.getByRole('button', { name: 'Retry save', exact: true }).click();
      await page.waitForFunction(({ key, value }) => localStorage.getItem(key) === value, { key, value: refused[0] });
      assert.deepEqual(await page.evaluate(() => window.archiveProbe.accepted), refused);
      await page.reload({ waitUntil: 'domcontentloaded' });
      await thisWeek().click();
      await page.getByRole('combobox', { name: 'Played week' }).selectOption('1');
      assert.deepEqual(await grid(`${season} · Week 1 league scores`), scoreLines(1));
      if (withPartial) {
        assert.equal(scoreLines(1).length, 15);
        await page.getByText('Some regular-season scores were not recorded.', { exact: true }).waitFor();
        assert.equal(await weekWindow.count(), 0);
        await expectWindow(upcomingWindow, '2027-09-09', '2027-09-16');
      }
      if (withCalendar) {
        await expectWindow(weekWindow, '2026-09-09', '2026-09-16');
        await expectWindow(upcomingWindow, '2027-09-09', '2027-09-16');
      }
      if (withInjuries) await expectDiagnosis();
      if (personnel) {
        await page.getByText('Your club played with two tight ends.', { exact: true }).waitFor();
        await page.getByRole('combobox', { name: 'Played week' }).selectOption('2');
        await page.getByText('Your club used the usual lineup because the two-tight-end group was short at kickoff.', { exact: true }).waitFor();
        assert.deepEqual(await grid(`${season} · Week 2 league scores`), scoreLines(2));
        await page.getByRole('combobox', { name: 'Played week' }).selectOption('1');
      }
      const expectPlayoffScores = async () => {
        await page.getByText('Playoff results', { exact: true }).click();
        for (const round of recap.rounds) {
          const rows = page.getByRole('region', { name: round.name, exact: true }).getByRole('listitem');
          assert.deepEqual(await rows.evaluateAll(items => items.map(row => [row.firstElementChild.textContent, row.lastElementChild.textContent])),
            round.games.map(game => [`${game.home} ${game.homeScore}`, `${game.awayScore} ${game.away}`]));
        }
      };
      await expectPlayoffScores();
      assert.equal(await raw(), refused[0]);

      if (withPartial) {
        const playoffOnly = JSON.parse(refused[0]);
        const earlier = playoffOnly.league.regularSeasonArchive[0];
        earlier.weeks = earlier.weeks.map(() => []);
        const bytes = JSON.stringify(playoffOnly);
        await page.evaluate(({ key, bytes }) => localStorage.setItem(key, bytes), { key, bytes });
        await page.reload({ waitUntil: 'domcontentloaded' });
        await thisWeek().click();
        await page.getByRole('region', { name: `${season} · Season results`, exact: true }).waitFor();
        await page.getByText('No regular-season scores were recorded.', { exact: true }).waitFor();
        assert.equal(await page.getByRole('combobox', { name: 'Played week' }).count(), 0);
        assert.equal(await weekWindow.count(), 0);
        await expectPlayoffScores();
        assert.equal(await raw(), bytes);
      }

      if (withCalendar) {
        for (const fault of ['undated edition', 'unexpected closing day']) {
          const changed = JSON.parse(refused[0]);
          const earlier = changed.league.regularSeasonArchive[0];
          if (fault === 'undated edition') delete earlier.calendar;
          else earlier.calendar.finalDay = '2027-01-09';
          const bytes = JSON.stringify(changed);
          assert.notEqual(bytes, refused[0]);
          await page.evaluate(({ key, bytes }) => localStorage.setItem(key, bytes), { key, bytes });
          await page.reload({ waitUntil: 'domcontentloaded' });
          await thisWeek().click();
          await page.getByRole('combobox', { name: 'Played week' }).selectOption('1');
          assert.deepEqual(await grid(`${season} · Week 1 league scores`), scoreLines(1));
          assert.equal(await weekWindow.count(), 0);
          if (withInjuries) await expectDiagnosis();
          if (withPersonnel) await page.getByText('Your club played with two tight ends.', { exact: true }).waitFor();
          assert.equal(await page.getByText('Playoff results', { exact: true }).count(), 1);
          assert.equal(await raw(), bytes);
        }
      }

      if (withInjuries) {
        const changed = JSON.parse(refused[0]);
        const report = changed.league.regularSeasonArchive[0].injuries.weeks[0];
        assert.deepEqual(report, firstDiagnosis);
        report.entries[0][2] = 5;
        const damaged = JSON.stringify(changed);
        assert.notEqual(damaged, refused[0]);
        await page.evaluate(({ key, damaged }) => localStorage.setItem(key, damaged), { key, damaged });
        await page.reload({ waitUntil: 'domcontentloaded' });
        await thisWeek().click();
        await page.getByRole('combobox', { name: 'Played week' }).selectOption('1');
        assert.deepEqual(await grid(`${season} · Week 1 league scores`), scoreLines(1));
        assert.equal(await diagnosisList.count(), 0);
        assert.equal(await page.getByText('Playoff results', { exact: true }).count(), 1);
        assert.equal(await raw(), damaged);
      }

      if (personnel) {
        const moved = JSON.parse(refused[0]);
        const plan = moved.league.regularSeasonArchive[0].personnel.games[0];
        const changed = plan[1] === fixture.myTeam ? 2 : 1;
        plan[changed] = Object.keys(fixture.league.teams).find(team => team !== plan[1] && team !== plan[2]);
        const bytes = JSON.stringify(moved);
        assert.notEqual(bytes, refused[0]);
        await page.evaluate(({ key, bytes }) => localStorage.setItem(key, bytes), { key, bytes });
        await page.reload({ waitUntil: 'domcontentloaded' });
        await thisWeek().click();
        await page.getByRole('combobox', { name: 'Played week' }).selectOption('1');
        assert.deepEqual(await grid(`${season} · Week 1 league scores`), scoreLines(1));
        assert.equal(await page.getByText('Your club played with two tight ends.', { exact: true }).count(), 0);
        assert.equal(await page.getByText('Playoff results', { exact: true }).count(), 1);
        await page.getByRole('combobox', { name: 'Played week' }).selectOption('2');
        await page.getByText('Your club used the usual lineup because the two-tight-end group was short at kickoff.', { exact: true }).waitFor();
        assert.equal(await raw(), bytes);
        console.log(`NFL ${width}px: both actual personnel outcomes reopened, and a displaced fixture withheld only its own receipt`);
      }

      const damagedPlayoffs = JSON.parse(refused[0]);
      const final = damagedPlayoffs.league.regularSeasonArchive[0].playoffs.played.at(-1).games[0];
      final.awayScore = final.homeScore;
      const damagedPlayoffBytes = JSON.stringify(damagedPlayoffs);
      assert.notEqual(damagedPlayoffBytes, refused[0]);
      await page.evaluate(({ key, value }) => localStorage.setItem(key, value), { key, value: damagedPlayoffBytes });
      await page.reload({ waitUntil: 'domcontentloaded' });
      await thisWeek().click();
      await page.getByRole('combobox', { name: 'Played week' }).selectOption('1');
      assert.deepEqual(await grid(`${season} · Week 1 league scores`), scoreLines(1));
      assert.equal(await page.getByText('Playoff results', { exact: true }).count(), 0);
      assert.equal(await raw(), damagedPlayoffBytes);

      const corrupt = JSON.parse(refused[0]);
      const row = corrupt.league.regularSeasonArchive[0].weeks[0][0];
      row[2] = row[3];
      const damaged = JSON.stringify(corrupt);
      assert.notEqual(damaged, refused[0]);
      await page.evaluate(({ key, damaged }) => localStorage.setItem(key, damaged), { key, damaged });
      await page.reload({ waitUntil: 'domcontentloaded' });
      await thisWeek().click();
      await page.getByRole('button', { name: 'Play Week 1', exact: true }).waitFor();
      assert.equal(await page.getByRole('combobox', { name: 'Played week' }).count(), 0);
      assert.equal(await raw(), damaged);
      console.log(`NFL ${width}px: exact draft refusal and retry, ${scoreCount} regular and 13 playoff archived scores, and isolated tied-score controls`);
      if (withPlayoffProjection) console.log(`NFL ${width}px: six exact selected Wild Card scores, an unplayed Divisional slate, 13 accepted playoff scores and the same 13 results after rollover.`);
      if (withInjuries || withCalendar) {
        await page.evaluate(({ key, kickoff }) => localStorage.setItem(key, JSON.stringify(kickoff)), { key, kickoff });
        await page.reload({ waitUntil: 'domcontentloaded' });
        await thisWeek().click();
        if (withCalendar) await expectWindow(upcomingWindow, '2026-09-09', '2026-09-16');
        await page.evaluate(draws => {
          const random = Math.random;
          let index = 0;
          Math.random = () => index < draws.length ? draws[index++] : random();
        }, openingDraws);
        for (const week of [1, 2]) {
          await page.getByRole('button', { name: `Play Week ${week}`, exact: true }).click();
          await page.waitForFunction(({ key, week }) => JSON.parse(localStorage.getItem(key)).league.week === week + 1, { key, week });
          if (withInjuries) {
            const saved = JSON.parse(await raw());
            assert.deepEqual(saved.league.schedule[0].find(game => game.injuryReport)?.injuryReport, firstDiagnosis);
            if (week === 1) await expectDiagnosis();
          }
          if (withCalendar && week === 1) {
            await expectWindow(weekWindow, '2026-09-09', '2026-09-16');
            await expectWindow(upcomingWindow, '2026-09-17', '2026-09-23');
          }
        }
        const accepted = await raw();
        await page.reload({ waitUntil: 'domcontentloaded' });
        await thisWeek().click();
        await page.getByRole('combobox', { name: 'Played week' }).selectOption('1');
        if (withInjuries) await expectDiagnosis();
        if (withCalendar) await expectWindow(weekWindow, '2026-09-09', '2026-09-16');
        assert.equal(await raw(), accepted);
        if (withInjuries) console.log(`NFL ${width}px: all three live Week 1 diagnoses reopened after Week 2 and rollover; the impossible archived duration left only the injury panel absent.`);
        if (withCalendar) console.log(`NFL ${width}px: modeled Week 1 window advanced and reopened, the earlier edition and new opening remained distinct, and malformed or absent dates preserved exact scores and receipts.`);
      }
    } finally {
      await context.close();
    }
  }
} finally {
  await browser?.close();
  host.kill();
}
