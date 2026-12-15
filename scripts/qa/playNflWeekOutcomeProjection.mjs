import '../lib/offlineTransport.cjs';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { chromium } from '../lib/playwrightLoader.mjs';

const base = new URL(process.env.BASE ?? 'http://127.0.0.1:45524');
assert.equal(base.protocol, 'http:');
assert.equal(base.hostname, '127.0.0.1');
const bundle = process.env.NFL_OUTCOME_BUNDLE;
assert.match(bundle ?? '', /^index-[A-Za-z0-9_-]+\.js$/);
const route = await fetch(new URL('/front-office', base));
assert(route.ok);
assert((await route.text()).includes('/assets/' + bundle), 'The Front Office page did not serve the pinned entry.');
const asset = await fetch(new URL('/assets/' + bundle, base));
assert(asset.ok);
const sha256 = createHash('sha256').update(Buffer.from(await asset.arrayBuffer())).digest('hex');
assert.equal(sha256, process.env.NFL_OUTCOME_SHA256?.toLowerCase());
const duplicateControl = process.argv.includes('--duplicate-control');
const key = 'front-office-save-v1';

async function verify(page, width) {
  const raw = () => page.evaluate(key => localStorage.getItem(key), key);
  const thisWeek = () => page.getByRole('button').filter({ has: page.getByText('This week', { exact: true }) });
  const playedWeek = () => page.getByRole('combobox', { name: 'Played week', exact: true });
  const weekRegion = name => page.getByRole('region', { name, exact: true });
  const scoreRows = name => weekRegion(name).locator('div.grid.max-h-56 > div');
  const window = page.getByRole('group', { name: 'Modeled week window', exact: true });
  const upcoming = page.getByRole('group', { name: 'Upcoming modeled week window', exact: true });
  const waitForSave = expect => page.waitForFunction(({ key, expect }) => {
    const save = JSON.parse(localStorage.getItem(key));
    return save && (expect.phase === undefined || save.phase === expect.phase)
      && (expect.week === undefined || save.league.week === expect.week)
      && (expect.season === undefined || save.league.season === expect.season);
  }, { key, expect });
  const compareWindow = async (locator, start, end) => {
    await locator.waitFor();
    assert.deepEqual(await locator.locator('time').evaluateAll(times => times.map(time => time.dateTime)), [start, end]);
  };
  const compareWeek = async (name, games) => {
    await weekRegion(name).waitFor();
    assert.deepEqual(await scoreRows(name).evaluateAll(rows => rows.map(row => [
      row.firstElementChild.textContent, row.lastElementChild.textContent,
    ])), games.map(({ home, away, homeScore, awayScore }) => [`${home} ${homeScore}`, `${awayScore} ${away}`]));
  };
  const reopen = async save => {
    const bytes = JSON.stringify(save);
    await page.evaluate(({ key, bytes }) => localStorage.setItem(key, bytes), { key, bytes });
    await page.reload({ waitUntil: 'domcontentloaded' });
    return bytes;
  };
  const checkDuplicate = async accepted => {
    const damaged = structuredClone(accepted);
    const week = damaged.league.schedule[1];
    const other = week.flatMap(({ home, away }, index) => home !== accepted.myTeam && away !== accepted.myTeam ? [index] : []);
    assert(other.length >= 2 && week[other[0]].home !== week[other[1]].home);
    week[other[1]] = structuredClone(week[other[0]]);
    const bytes = await reopen(damaged);
    await thisWeek().click();
    await page.getByRole('button', { name: 'Play Week 3', exact: true }).waitFor();
    assert.equal(await weekRegion('Week 2 league scores').count(), 0, 'Duplicate club control: Week 2 exposed corrupted scores.');
    await compareWeek('Week 1 league scores', accepted.league.schedule[0]);
    assert.equal(await raw(), bytes);
  };

  await page.goto(new URL('/front-office', base).href, { waitUntil: 'domcontentloaded' });
  await page.evaluate(() => {
    let state = 60914;
    Math.random = () => {
      state = (Math.imul(1664525, state) + 1013904223) >>> 0;
      return state / 4294967296;
    };
  });
  await page.getByRole('button', { name: /Seattle Seahawks/ }).click();
  await waitForSave({ phase: 'hub', week: 1, season: 2026 });
  const opening = JSON.parse(await raw());
  assert.match(opening.worldId, /^[a-f0-9]{32}$/);
  const press = page.locator('[data-gm-press] button').first();
  if (await press.isVisible()) await press.click();
  await thisWeek().click();
  await compareWindow(upcoming, '2026-09-09', '2026-09-16');
  for (const week of [1, 2]) {
    await page.getByRole('button', { name: `Play Week ${week}`, exact: true }).click();
    await waitForSave({ phase: 'hub', week: week + 1 });
    await compareWeek(`Week ${week} league scores`, JSON.parse(await raw()).league.schedule[week - 1]);
  }
  const accepted = JSON.parse(await raw());
  if (duplicateControl) {
    await checkDuplicate(accepted);
    console.log(`NFL ${width}px duplicate control retained Week 1 and withheld Week 2`);
    return;
  }

  for (let week = 3; week < 17; week++) {
    await page.getByRole('button', { name: `Play Week ${week}`, exact: true }).click();
    await waitForSave({ phase: 'hub', week: week + 1 });
  }
  await page.getByRole('button', { name: 'Play the final week + playoffs', exact: true }).click();
  await waitForSave({ phase: 'recap', season: 2026 });
  const closed = JSON.parse(await raw());
  const schedule = closed.league.schedule;
  assert.equal(schedule.flat().length, 272);
  assert(schedule.flat().every(({ winner }) => winner));
  assert.deepEqual(schedule.slice(0, 2), accepted.league.schedule.slice(0, 2));
  await page.getByText('Regular-season results', { exact: true }).click();
  for (let week = 1; week <= schedule.length; week++) {
    await playedWeek().selectOption(String(week));
    await compareWeek(`Week ${week} league scores`, schedule[week - 1]);
  }
  await compareWindow(window, '2027-01-04', '2027-01-10');
  assert.equal(await raw(), JSON.stringify(closed));

  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.getByRole('button', { name: 'Go to the draft', exact: true }).click();
  await waitForSave({ phase: 'draft', season: 2026 });
  for (let pick = 0; pick < 12; pick++) {
    const before = await raw();
    if (JSON.parse(before).league.season === 2027) break;
    await page.locator('button[data-draft-prospect]').first().click();
    await page.getByRole('button', { name: 'Confirm draft', exact: true }).click();
    await page.waitForFunction(({ key, before }) => localStorage.getItem(key) !== before, { key, before });
  }
  const rolledRaw = await raw();
  const rolled = JSON.parse(rolledRaw);
  assert.equal(rolled.worldId, opening.worldId);
  assert.equal(rolled.league.season, 2027);
  const archive = rolled.league.regularSeasonArchive.find(edition => edition.season === 2026);
  assert.deepEqual(archive.weeks, schedule.map(week => week.map(({ home, away, homeScore, awayScore }) => [home, away, homeScore, awayScore])));
  await page.reload({ waitUntil: 'domcontentloaded' });
  await thisWeek().click();
  await compareWindow(upcoming, '2027-09-09', '2027-09-16');
  for (let week = 1; week <= schedule.length; week++) {
    await playedWeek().selectOption(String(week));
    await compareWeek(`2026 · Week ${week} league scores`, schedule[week - 1]);
  }
  await playedWeek().selectOption('1');
  await compareWindow(window, '2026-09-09', '2026-09-16');
  assert.equal(await raw(), rolledRaw);

  const earlier = structuredClone(accepted);
  delete earlier.worldId;
  delete earlier.league.regularCalendar;
  const firstWeek = earlier.league.schedule[0];
  firstWeek.splice(firstWeek.findIndex(game => game.home !== earlier.myTeam && game.away !== earlier.myTeam), 1);
  assert.equal(firstWeek.length, 15);
  const earlierBytes = await reopen(earlier);
  await thisWeek().click();
  await playedWeek().selectOption('1');
  await compareWeek('Week 1 league scores', firstWeek);
  assert.equal(await window.count(), 0);
  assert.equal(await raw(), earlierBytes);
  await checkDuplicate(accepted);

  const invalidRival = structuredClone(accepted);
  const row = invalidRival.league.schedule[1][0];
  const oldHome = row.home;
  row.home = 'NOT_A_FRANCHISE';
  if (row.winner === oldHome) row.winner = row.home;
  const rivalBytes = await reopen(invalidRival);
  await page.getByRole('button', { name: 'Delete unusable save', exact: true }).waitFor();
  assert.equal(await weekRegion('Week 2 league scores').count(), 0);
  assert.equal(await raw(), rivalBytes);
  console.log(`NFL ${width}px ${bundle} ${sha256}: 272 exact live and archived scores, retained modeled dates, 15 earlier results, rejected duplicate and foreign rivals`);
}

const browser = await chromium.launch({ args: ['--no-proxy-server', '--disk-cache-size=1048576', '--media-cache-size=1048576'] });
try {
  for (const width of duplicateControl ? [390] : [390, 1280]) {
    const context = await browser.newContext({ viewport: { width, height: 844 }, reducedMotion: 'reduce', serviceWorkers: 'block' });
    try {
      await context.route('**/*', route => new URL(route.request().url()).origin === base.origin && route.request().method() === 'GET'
        ? route.continue() : route.abort());
      await context.routeWebSocket('**/*', socket => socket.close());
      await context.addInitScript(() => {
        localStorage.setItem('cookie-consent-v2', JSON.stringify({ version: 2, advertising: false, analytics: false, updatedAt: Date.now() }));
      });
      const page = await context.newPage();
      await verify(page, width);
    } finally {
      await context.close();
    }
  }
} finally {
  await browser.close();
}
