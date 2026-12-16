/* Play the modeled regular season and reopen its accepted results after recruiting. */
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { setTimeout as delay } from 'node:timers/promises';
import { build } from 'esbuild';
import { chromium } from '../lib/playwrightLoader.mjs';

const path = '/cbb-dynasty';
const key = 'cbb-dynasty-save-v1';
const postseasonOnly = process.argv.includes('--postseason-only');
const scoredReports = process.argv.includes('--scored-reports');
const datedMarch = process.argv.includes('--dated-march');
const marchCalendar = datedMarch || scoredReports || process.argv.includes('--march-calendar');
assert.ok(!postseasonOnly || !marchCalendar);
const dist = process.env.CBB_ARCHIVE_DIST || 'dist';
const site = new URL(process.env.BASE || 'http://127.0.0.1:' + (process.env.CBB_ARCHIVE_PORT || 45526));
assert(['http:', 'https:'].includes(site.protocol) && ['127.0.0.1', 'localhost', '[::1]'].includes(site.hostname));
const widths = (process.env.CBB_ARCHIVE_WIDTHS || '320,390,1280').split(',').map(Number);
assert.ok(widths.every(width => [320, 390, 1280].includes(width)));
const html = await readFile(dist + '/index.html', 'utf8');
const snapshot = await readFile(dist + path + '/index.html', 'utf8');
const entry = html.match(/\/assets\/index-[\w-]+\.js/)?.[0];
assert.ok(entry && snapshot.includes(entry));
if (process.env.CBB_ARCHIVE_BUNDLE) assert.equal(entry, '/assets/' + process.env.CBB_ARCHIVE_BUNDLE);
const entryBytes = await readFile(dist + entry);
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const bundle = await build({ stdin: { loader: 'ts', resolveDir: process.cwd(), contents: `
  import { CBB_SCHOOLS } from './src/lib/cbbDynasty';
  export { CBB_CONFS, CBB_ROUNDS, initCbb, poyRace, runMarch, simCbbRound } from './src/lib/cbbDynasty';
  export { keyedRng } from './src/lib/keyedRng';
  export const names = Object.fromEntries(CBB_SCHOOLS.map(s => [s.id, s.name]));
`,
}, tsconfig: 'tsconfig.app.json', bundle: true, write: false, format: 'esm', platform: 'node' });
const { names, CBB_CONFS, CBB_ROUNDS, initCbb, poyRace, runMarch, simCbbRound, keyedRng } =
  await import('data:text/javascript;base64,' + Buffer.from(bundle.outputFiles[0].text).toString('base64'));
assert.equal(names.DUKE, 'Duke');
const host = process.env.BASE ? null : spawn(process.execPath, ['scripts/lib/hostLikeServer.mjs', dist, site.port],
  { windowsHide: true, stdio: 'ignore' });
const button = (page, name) => page.getByRole('button', { name, exact: true });
const raw = page => page.evaluate(key => localStorage.getItem(key), key);
const put = (page, bytes) => page.evaluate(({ key, bytes }) => localStorage.setItem(key, bytes), { key, bytes });
const dates = locator => locator.locator('time').evaluateAll(nodes => nodes.map(node => node.getAttribute('datetime')));
const past = page => page.locator('[data-cbb-season-archive]');
const windows = [
  ['2026-11-02', '2026-11-05'], ['2026-11-16', '2026-11-19'], ['2026-11-30', '2026-12-03'],
  ['2026-12-14', '2026-12-17'], ['2026-12-28', '2026-12-31'], ['2027-01-11', '2027-01-14'],
  ['2027-01-25', '2027-01-28'], ['2027-02-08', '2027-02-11'], ['2027-02-22', '2027-02-25'],
  ['2027-03-01', '2027-03-06'],
];
const marchWindows = { version: 1, windows: [
  { stage: 'Conference finals', from: '2027-03-13', through: '2027-03-14' },
  { stage: 'Round of 32', from: '2027-03-20', through: '2027-03-21' },
  { stage: 'Sweet 16', from: '2027-03-25', through: '2027-03-26' },
  { stage: 'Elite Eight', from: '2027-03-27', through: '2027-03-28' },
  { stage: 'Final Four', from: '2027-04-03', through: '2027-04-03' },
  { stage: 'National Championship', from: '2027-04-05', through: '2027-04-05' },
] };
const conf = { B1G: 'Big Ten', B12: 'Big 12', BE: 'Big East', MM: 'Mid-Majors' };
const marchList = section => section.getByRole('list', { name: 'Modeled postseason windows' });

async function reviewMarchWindows(section) {
  const rows = marchList(section).getByRole('listitem');
  assert.equal(await rows.count(), marchWindows.windows.length);
  for (const [i, { stage, from, through }] of marchWindows.windows.entries()) {
    assert.ok((await rows.nth(i).textContent()).startsWith(stage + ' · '));
    assert.deepEqual(await dates(rows.nth(i)), from === through ? [from] : [from, through]);
  }
}

async function seed(page) {
  await page.evaluate(() => {
    let state = 392389127;
    Math.random = () => {
      state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
      return state / 4294967296;
    };
  });
}

async function refuseOnce(page, kind) {
  await page.evaluate(({ key, kind }) => {
    const write = Storage.prototype.setItem;
    window.cbbRefusal = [];
    Storage.prototype.setItem = function (name, bytes) {
      const target = this === localStorage && name === key
        && (kind === 'date' ? JSON.parse(bytes).st.round === 7 : JSON.parse(bytes).phase === kind);
      if (target) {
        window.cbbRefusal.push(bytes);
        if (window.cbbRefusal.length === 1) {
          if (kind === 'recruit') throw new DOMException('CBB recruiting write control', 'QuotaExceededError');
          return;
        }
      }
      return write.call(this, name, bytes);
    };
  }, { key, kind });
}

async function playThroughJan14(page) {
  await button(page, 'Play').click();
  const before = await raw(page);
  await seed(page);
  for (let round = 1; round <= 6; round++) await button(page, 'Play Round ' + round).click();
  await button(page, 'Play Round 7').waitFor();
  const manual = await raw(page);
  assert.deepEqual(JSON.parse(manual).st.mySlate.map(game => game.round), [1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6]);
  await put(page, before);
  await page.reload({ waitUntil: 'domcontentloaded' });
  await button(page, 'Play').click();
  const selected = page.getByRole('combobox', { name: 'Last round to play' });
  const advance = button(page, 'Play through date');
  for (const control of [selected, advance]) {
    const box = await control.boundingBox();
    assert.ok(box && box.height >= 44 && box.x >= 0 && box.x + box.width <= page.viewportSize().width,
      'Each date control must fit the viewport and have a 44px touch target.');
  }
  assert.equal(await selected.getByRole('option', { name: /Round 10/ }).count(), 0);
  await selected.selectOption('6');
  assert.equal(await selected.locator('option:checked').textContent(), 'Thu 14 Jan · Round 6');
  assert.equal(await raw(page), before, 'Choosing the date does not advance a save.');
  await seed(page);
  await refuseOnce(page, 'date');
  await advance.click();
  await button(page, 'Retry save').waitFor();
  assert.equal(await raw(page), before);
  assert.equal(await page.locator('[data-college-schedule-date]').count(), 0);
  assert.deepEqual(await page.evaluate(() => window.cbbRefusal), [manual]);
  await button(page, 'Retry save').click();
  await button(page, 'Play Round 7').waitFor();
  assert.deepEqual(await page.evaluate(() => window.cbbRefusal), [manual, manual]);
  assert.equal(await raw(page), manual);
  await page.reload({ waitUntil: 'domcontentloaded' });
  await button(page, 'Play').click();
  await button(page, 'Play Round 7').waitFor();
  assert.deepEqual(await dates(page.locator('[data-college-schedule-date]')), windows[6]);
  assert.equal(await raw(page), manual);
  return sha(manual);
}

async function review(page, archive, dated, marchDated = marchCalendar) {
  const panel = past(page);
  await panel.getByText('Past seasons', { exact: true }).click();
  await panel.getByText('Duke · 2026', { exact: true }).click();
  const regular = panel.getByRole('list', { name: 'Duke 2026 schedule results' });
  const march = panel.getByRole('list', { name: '2026 postseason results' });
  if (archive.postseasonOnly) {
    assert.ok(await panel.getByText('This season saved only the postseason scores.', { exact: true }).isVisible());
    assert.equal(await regular.count(), 0);
    assert.deepEqual(await dates(panel), []);
  } else {
    const labels = await regular.getByRole('listitem').allTextContents();
    assert.deepEqual(await dates(regular), dated ? archive.regular.flatMap(game => windows[game.round - 1]) : []);
    assert.deepEqual(labels.map(label => dated ? label.slice(0, label.lastIndexOf(' · ')).trimEnd() : label),
      archive.regular.map(game => 'Round ' + game.round + ' · ' + (game.home ? 'vs ' : 'at ') + names[game.opp]
        + ' · ' + (game.won ? 'W ' : 'L ') + game.us + '-' + game.them));
  }
  if (marchDated) await reviewMarchWindows(panel);
  else if (marchCalendar) assert.equal(await marchList(panel).count(), 0);
  const namesByRound = [...CBB_CONFS.map(id => (conf[id] || id) + ' final'), ...archive.bracket.map(game => game.name)];
  assert.deepEqual(await march.getByRole('listitem').allTextContents(), [...archive.confFinals, ...archive.bracket].map((game, i) =>
    namesByRound[i] + ' · ' + names[game.home] + ' ' + game.hs + ', ' + names[game.away] + ' ' + game.as + ' · ' + names[game.winner] + ' won'));
  assert.deepEqual(await dates(march), []);
}

async function playOlderRecap(page) {
  const rng = keyedRng('older-cbb-closed');
  const st = initCbb('DUKE', rng);
  for (let round = 1; round <= CBB_ROUNDS; round++) {
    st.round = round;
    simCbbRound(st, rng);
  }
  const result = runMarch(st, rng);
  const poy = poyRace(st, rng);
  st.titles.push({ season: st.season, team: result.champion });
  st.poyWinners.push(poy[0].name);
  st.seasonsPlayed += 1;
  if (result.champion === st.myTeam) st.myTitles += 1;
  assert.equal(st.depth, undefined);
  assert.equal(st.mySlate, undefined);
  assert.equal(result.confFinals.length + result.bracket.length, 37);
  const before = JSON.stringify({ st, phase: 'recap', recruits: null, portal: null, march: { result, poy } });
  await put(page, before);
  await page.reload({ waitUntil: 'domcontentloaded' });
  const trail = button(page, 'Hit the recruiting trail');
  await trail.waitFor();
  assert.equal(await raw(page), before, 'Opening the saved postseason keeps the original recap exact.');
  await refuseOnce(page, 'recruit');
  await trail.click();
  await button(page, 'Retry save').waitFor();
  assert.equal(await raw(page), before);
  const archive = { version: 1, season: st.season, school: st.myTeam, regular: [], postseasonOnly: true,
    champion: result.champion, confFinals: result.confFinals, bracket: result.bracket };
  const [attempted] = await page.evaluate(() => window.cbbRefusal);
  assert.deepEqual(JSON.parse(attempted).st.completedSeasons, [archive], 'Recruiting must retain the real 37-score older postseason.');
  await button(page, 'Retry save').click();
  const rollover = button(page, 'Close the class, run it back');
  await rollover.waitFor();
  assert.deepEqual(await page.evaluate(() => window.cbbRefusal), [attempted, attempted]);
  assert.equal(await raw(page), attempted);
  await review(page, archive, false);
  await rollover.click();
  await button(page, 'Schedule').waitFor();
  const accepted = await raw(page);
  const next = JSON.parse(accepted);
  assert.deepEqual([next.st.season, next.st.round, next.st.depth, next.st.mySlate, next.st.completedSeasons],
    [2027, 1, 1, [], [archive]]);
  await page.reload({ waitUntil: 'domcontentloaded' });
  await button(page, 'Schedule').click();
  await review(page, archive, false);
  assert.equal(await raw(page), accepted);

  delete next.st.completedSeasons[0].postseasonOnly;
  const invalid = JSON.stringify(next);
  assert.notEqual(invalid, accepted);
  await put(page, invalid);
  await page.reload({ waitUntil: 'domcontentloaded' });
  await button(page, 'Schedule').click();
  assert.equal(await past(page).count(), 0);
  await button(page, 'Play').click();
  await button(page, 'Play Round 1').waitFor();
  assert.equal(await raw(page), invalid);
  console.log(page.viewportSize().width + 'px: older 37-score postseason, exact quota retry and 2027 reopening; missing marker withheld.');
}

function eliminatedFinalist(bracket) {
  const final = bracket.at(-1);
  const side = final.winner === final.home ? 'away' : 'home';
  const semifinal = bracket.slice(-3, -1).find(game => game.winner === final[side]);
  const loser = semifinal.winner === semifinal.home ? 'away' : 'home';
  assert.notEqual(final[side], semifinal[loser]);
  final[side] = semifinal[loser];
  final[side === 'home' ? 'homeSeed' : 'awaySeed'] = semifinal[loser === 'home' ? 'homeSeed' : 'awaySeed'];
}

async function checkScoredReports(page, beforeFinal, closedBytes, next) {
  const damagedMarch = JSON.parse(closedBytes);
  eliminatedFinalist(damagedMarch.march.result.bracket);
  const invalidRecap = JSON.stringify(damagedMarch);
  await put(page, invalidRecap);
  await page.reload({ waitUntil: 'domcontentloaded' });
  await button(page, 'Hit the recruiting trail').waitFor();
  assert.equal(await page.getByText(/^Title game:/).count(), 0, 'A saved postseason with an eliminated finalist is withheld.');
  assert.ok(await page.getByText('Postseason results are unavailable for this save.', { exact: true }).isVisible());
  assert.equal(await raw(page), invalidRecap);

  const damagedRegular = JSON.parse(beforeFinal);
  const roundNine = damagedRegular.st.mySlate.find(match => match.round === 9);
  assert.notEqual(roundNine.opp, damagedRegular.st.myTeam);
  roundNine.opp = damagedRegular.st.myTeam;
  const invalidGame = JSON.stringify(damagedRegular);
  await put(page, invalidGame);
  await page.reload({ waitUntil: 'domcontentloaded' });
  await button(page, 'Play').click();
  const prior = page.getByRole('region', { name: 'Round 8 results', exact: true });
  await prior.waitFor();
  assert.equal(await prior.getByRole('list', { name: 'Your results' }).getByRole('listitem').count(), 2);
  assert.equal(await page.getByRole('region', { name: 'Round 9 results', exact: true }).count(), 0);
  assert.equal(await raw(page), invalidGame);

  const damagedArchive = JSON.parse(next);
  eliminatedFinalist(damagedArchive.st.completedSeasons[0].bracket);
  const invalidSeason = JSON.stringify(damagedArchive);
  await put(page, invalidSeason);
  await page.reload({ waitUntil: 'domcontentloaded' });
  await button(page, 'Schedule').click();
  assert.equal(await past(page).count(), 0);
  assert.equal(await raw(page), invalidSeason);
  console.log(page.viewportSize().width + 'px: shared score reports withheld a self-match and an eliminated finalist on both March routes.');
}

async function playDatedMarch(page) {
  await button(page, 'Play').click();
  const selector = page.getByRole('combobox', { name: 'Last round to play' });
  await selector.selectOption('9');
  await seed(page);
  await button(page, 'Play through date').click();
  await button(page, 'Final round + March').waitFor();
  const start = button(page, 'Start dated postseason');
  assert.equal(await start.count(), 1, 'The final regular round must offer dated postseason play.');
  const beforeFinal = await raw(page);
  assert.equal(JSON.parse(beforeFinal).st.mySlate.length, 18);

  await seed(page);
  await button(page, 'Final round + March').click();
  const trail = button(page, 'Hit the recruiting trail');
  await trail.waitFor();
  const expectedClosed = await raw(page);
  const expected = JSON.parse(expectedClosed);
  const [archive] = expected.st.completedSeasons;
  await put(page, beforeFinal);
  await page.reload({ waitUntil: 'domcontentloaded' });
  await button(page, 'Play').click();
  await seed(page);
  await start.click();

  const staged = page.getByRole('region', { name: 'Dated postseason' });
  await staged.waitFor();
  const prepared = JSON.parse(await raw(page));
  assert.equal(prepared.phase, 'postseason');
  assert.equal(prepared.march, null);
  assert.deepEqual(prepared.st.mySlate, archive.regular);
  assert.deepEqual([prepared.st.marchProgress.confFinals, prepared.st.marchProgress.bracket, prepared.st.titles], [[], [], []]);
  assert.equal(await trail.count(), 0);
  assert.equal(await staged.getByRole('list', { name: 'Conference finals results' }).count(), 0);
  assert.equal(await staged.getByRole('list', { name: 'National bracket results' }).count(), 0);

  for (const [index, { stage, from, through }] of marchWindows.windows.entries()) {
    await staged.waitFor();
    assert.deepEqual(await dates(staged), from === through ? [from] : [from, through]);
    const advance = button(staged, 'Play ' + stage);
    const target = await advance.boundingBox();
    assert.ok(target && target.height >= 44 && target.x >= 0 && target.x + target.width <= page.viewportSize().width,
      'The stage action must fit the viewport and have a 44px touch target.');
    const before = await raw(page);
    const refusedPhase = index === 0 ? 'postseason' : index === 5 ? 'recap' : undefined;
    if (refusedPhase) await refuseOnce(page, refusedPhase);
    await advance.click();
    if (refusedPhase) {
      const retry = button(page, 'Retry save');
      await retry.waitFor();
      const [attempt] = await page.evaluate(() => window.cbbRefusal);
      assert.equal(await raw(page), before);
      assert.equal(await staged.count(), 0);
      assert.equal(await trail.count(), 0);
      assert.equal(JSON.parse(attempt).phase, refusedPhase);
      await retry.click();
      if (index === 5) await trail.waitFor();
      else await staged.waitFor();
      assert.deepEqual(await page.evaluate(() => window.cbbRefusal), [attempt, attempt]);
      assert.equal(await raw(page), attempt);
    }
    if (index === 5) break;
    await button(staged, 'Play ' + marchWindows.windows[index + 1].stage).waitFor();

    const accepted = await raw(page);
    const state = JSON.parse(accepted);
    const reached = [0, 16, 24, 28, 30][index];
    assert.equal(state.phase, 'postseason');
    assert.equal(state.march, null);
    assert.deepEqual(state.st.titles, []);
    assert.equal(state.st.completedSeasons?.length ?? 0, 0);
    assert.deepEqual(state.st.marchProgress.confFinals, archive.confFinals);
    const played = archive.bracket.slice(0, reached);
    assert.deepEqual(state.st.marchProgress.bracket, played);
    const confList = staged.getByRole('list', { name: 'Conference finals results' }).getByRole('listitem');
    assert.deepEqual(await confList.allTextContents(), archive.confFinals.map((game, position) =>
      (conf[CBB_CONFS[position]] || CBB_CONFS[position]) + ' final · ' + names[game.home] + ' ' + game.hs + ', ' + names[game.away] + ' ' + game.as));
    const bracketList = staged.getByRole('list', { name: 'National bracket results' }).getByRole('listitem');
    assert.deepEqual(await bracketList.allTextContents(), played.map(game =>
      game.name + ' · (' + game.homeSeed + ') ' + names[game.home] + ' ' + game.hs + ', (' + game.awaySeed + ') ' + names[game.away] + ' ' + game.as));
    assert.equal(await trail.count(), 0);
    await page.reload({ waitUntil: 'domcontentloaded' });
    await staged.getByRole('list', { name: 'Conference finals results' }).waitFor();
    assert.equal(await raw(page), accepted);
  }

  assert.equal(await raw(page), expectedClosed, 'Dated and one-click March must write the same complete recap.');
  await page.reload({ waitUntil: 'domcontentloaded' });
  await trail.waitFor();
  await reviewMarchWindows(page);
  assert.equal(await raw(page), expectedClosed);
  await trail.click();
  const rollover = button(page, 'Close the class, run it back');
  await rollover.waitFor();
  assert.deepEqual(JSON.parse(await raw(page)).st.completedSeasons, [archive]);
  await rollover.click();
  await button(page, 'Schedule').waitFor();
  const next = await raw(page);
  assert.deepEqual([JSON.parse(next).st.season, JSON.parse(next).st.completedSeasons], [2027, [archive]]);
  await page.reload({ waitUntil: 'domcontentloaded' });
  await button(page, 'Schedule').click();
  await review(page, archive, true, true);
  assert.equal(await raw(page), next);
  if (scoredReports) await checkScoredReports(page, beforeFinal, expectedClosed, next);
  console.log(page.viewportSize().width + 'px: six dated March stages; exact conference and title refusals/retries, '
    + '20 regular and 37 March results matching the one-click save, stage reloads and 2027 archive ' + sha(expectedClosed) + '.');
}

let browser;
try {
  let served;
  for (let i = 0; i < 50 && served !== html; i++) {
    served = await fetch(new URL('/', site), { redirect: 'error' }).then(response => response.text()).catch(() => null);
    if (served !== html) await delay(150);
  }
  assert.equal(served, html);
  assert.equal(await fetch(new URL(path, site)).then(response => response.text()), snapshot);
  assert.equal(sha(Buffer.from(await fetch(new URL(entry, site)).then(response => response.arrayBuffer()))), sha(entryBytes));
  console.log('Entry ' + entry + ' SHA256 ' + sha(entryBytes));
  browser = await chromium.launch();
  for (const width of widths) {
    const timezoneId = width === 1280 ? 'Pacific/Auckland' : 'America/Los_Angeles';
    const context = await browser.newContext({ viewport: { width, height: 844 }, timezoneId, reducedMotion: 'reduce',
      serviceWorkers: 'block', storageState: { cookies: [], origins: [{ origin: site.origin, localStorage: [
        { name: 'cookie-consent', value: 'essential' }, { name: 'rules-gate-seen:' + path, value: '1' },
      ] }] } });
    try {
      await context.route('**/*', route => new URL(route.request().url()).origin === site.origin ? route.continue() : route.abort());
      await context.routeWebSocket('**/*', socket => socket.close());
      const page = await context.newPage();
      const errors = [];
      page.setDefaultTimeout(12000);
      page.on('pageerror', error => errors.push(error.message));
      await page.goto(new URL(path, site).href, { waitUntil: 'domcontentloaded' });
      if (postseasonOnly) {
        await playOlderRecap(page);
        assert.deepEqual(errors, []);
        continue;
      }
      await seed(page);
      await button(page, /^Duke Prestige/).click();
      await button(page, 'Schedule').waitFor();
      const opening = await raw(page);
      assert.deepEqual(JSON.parse(opening).st.calendar, { version: 1, opening: '2026-11-02' },
        'The new CBB world must save its modeled opening date.');
      if (marchCalendar) assert.deepEqual(JSON.parse(opening).st.postseasonCalendar, marchWindows,
        'The new CBB world must record its six postseason windows.');
      await button(page, 'Schedule').click();
      const upcoming = page.getByRole('list', { name: 'Upcoming round windows' });
      assert.deepEqual(await dates(upcoming), windows.flat());
      assert.equal(await upcoming.getByRole('listitem').count(), 10);
      assert.ok(!(await upcoming.textContent()).match(/\b(vs|at)\b/));
      assert.equal(await raw(page), opening);
      if (datedMarch) {
        await playDatedMarch(page);
        assert.deepEqual(errors, []);
        continue;
      }
      const jan14 = await playThroughJan14(page);
      for (let round = 7; round <= 9; round++) await button(page, 'Play Round ' + round).click();
      const final = button(page, 'Final round + March');
      await final.waitFor();
      assert.equal(await button(page, 'Play through date').count(), 0);
      assert.deepEqual(await dates(page.locator('[data-college-schedule-date]')), windows[9]);
      const beforeFinal = await raw(page);
      if (marchCalendar) await refuseOnce(page, 'recap');
      await final.click();
      if (marchCalendar) {
        await button(page, 'Retry save').waitFor();
        assert.equal(await raw(page), beforeFinal);
        assert.equal(await marchList(page).count(), 0);
        assert.equal(await page.getByText(/National Player of the Year:/).count(), 0);
        await button(page, 'Retry save').click();
      }
      const trail = button(page, 'Hit the recruiting trail');
      await trail.waitFor();
      const closedBytes = await raw(page);
      const closed = JSON.parse(closedBytes);
      assert.equal(closed.phase, 'recap');
      assert.equal(closed.st.completedSeasons.length, 1);
      const [archive] = closed.st.completedSeasons;
      assert.deepEqual([archive.season, archive.school, archive.regular.length, archive.confFinals.length, archive.bracket.length],
        [2026, 'DUKE', 20, 6, 31]);
      assert.deepEqual([archive.regular, archive.confFinals, archive.bracket, archive.champion, archive.calendar],
        [closed.st.mySlate, closed.march.result.confFinals, closed.march.result.bracket, closed.march.result.champion, closed.st.calendar]);
      if (marchCalendar) {
        assert.deepEqual(await page.evaluate(() => window.cbbRefusal), [closedBytes, closedBytes]);
        assert.deepEqual(archive.postseasonCalendar, marchWindows);
        await reviewMarchWindows(page);
        await page.reload({ waitUntil: 'domcontentloaded' });
        await trail.waitFor();
        await reviewMarchWindows(page);
        assert.equal(await raw(page), closedBytes);
      }

      delete closed.st.completedSeasons;
      const earlier = JSON.stringify(closed);
      await put(page, earlier);
      await page.reload({ waitUntil: 'domcontentloaded' });
      await trail.waitFor();
      assert.equal(await raw(page), earlier, 'Opening a prior recap leaves the save exact.');
      await refuseOnce(page, 'recruit');
      await trail.click();
      await button(page, 'Retry save').waitFor();
      assert.equal(await raw(page), earlier);
      const [attempted] = await page.evaluate(() => window.cbbRefusal);
      assert.deepEqual(JSON.parse(attempted).st.completedSeasons, [archive]);
      await button(page, 'Retry save').click();
      await button(page, 'Close the class, run it back').waitFor();
      assert.deepEqual(await page.evaluate(() => window.cbbRefusal), [attempted, attempted]);
      assert.equal(await raw(page), attempted);
      await review(page, archive, true);
      assert.equal(await raw(page), attempted);
      await button(page, 'Close the class, run it back').click();
      await button(page, 'Schedule').waitFor();
      const next = await raw(page);
      const reopened = JSON.parse(next);
      assert.deepEqual([reopened.st.season, reopened.st.round, reopened.st.mySlate, reopened.st.completedSeasons], [2027, 1, [], [archive]]);
      assert.deepEqual(reopened.st.calendar, { version: 1, opening: '2027-11-01' });
      if (marchCalendar) assert.deepEqual(reopened.st.postseasonCalendar.windows.at(-1),
        { stage: 'National Championship', from: '2028-04-03', through: '2028-04-03' });
      await page.reload({ waitUntil: 'domcontentloaded' });
      await button(page, 'Schedule').click();
      await review(page, archive, true);
      assert.equal(await raw(page), next);

      for (const ineligible of [undefined, { version: 1, opening: '2026-11-03' }]) {
        const edited = JSON.parse(next);
        edited.st.calendar = ineligible;
        edited.st.completedSeasons[0].calendar = ineligible;
        const undated = JSON.stringify(edited);
        assert.notEqual(undated, next);
        await put(page, undated);
        await page.reload({ waitUntil: 'domcontentloaded' });
        await button(page, 'Schedule').click();
        assert.equal(await page.getByRole('list', { name: 'Upcoming round windows' }).count(), 0);
        await review(page, archive, false);
        assert.equal(await raw(page), undated);
        await button(page, 'Play').click();
        await button(page, 'Play Round 1').waitFor();
        assert.equal(await button(page, 'Play through date').count(), 0);
        assert.equal(await raw(page), undated);
      }
      if (marchCalendar) {
        const altered = structuredClone(marchWindows);
        altered.windows.at(-1).through = '2027-04-06';
        for (const ineligible of [undefined, altered]) {
          const edited = JSON.parse(next);
          edited.st.completedSeasons[0].postseasonCalendar = ineligible;
          const undatedMarch = JSON.stringify(edited);
          assert.notEqual(undatedMarch, next);
          await put(page, undatedMarch);
          await page.reload({ waitUntil: 'domcontentloaded' });
          await button(page, 'Schedule').click();
          await review(page, archive, true, false);
          assert.equal(await raw(page), undatedMarch);
        }
        console.log(width + 'px: all six postseason windows matched the saved calendar through an exact final-round retry and 2027 rollover.');
      }
      if (scoredReports) await checkScoredReports(page, beforeFinal, closedBytes, next);
      assert.deepEqual(errors, []);
      console.log(width + 'px (' + timezoneId + '): Jan 14 exact ' + jan14 + '; 20 regular and 37 March scores, champion '
        + names[archive.champion] + ', silent date and quota recruiting retries, 2027 reload and both date controls.');
    } finally { await context.close(); }
  }
} finally {
  await browser?.close();
  host?.kill();
}
