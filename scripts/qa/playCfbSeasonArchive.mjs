/* Play through a CFB season and reopen its accepted scores after recruiting. */
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { setTimeout as delay } from 'node:timers/promises';
import { build } from 'esbuild';
import { chromium } from '../lib/playwrightLoader.mjs';

const key = 'cfb-dynasty-save-v1';
const path = '/cfb-dynasty';
const testDateAdvance = process.argv.includes('--date-advance');
const testFinalProgression = process.argv.includes('--final-progression');
const site = new URL(process.env.BASE || 'http://127.0.0.1:' + (process.env.CFB_ARCHIVE_PORT || 45454));
assert(['http:', 'https:'].includes(site.protocol) && ['127.0.0.1', 'localhost', '[::1]'].includes(site.hostname), 'Use loopback.');
const bundle = await build({ stdin: { loader: 'ts', resolveDir: process.cwd(), contents:
  "import { CFB_SCHOOLS } from './src/lib/cfbDynasty'; export const names = Object.fromEntries(CFB_SCHOOLS.map(s => [s.id, s.name]));",
}, tsconfig: 'tsconfig.app.json', bundle: true, write: false, format: 'esm', platform: 'node' });
const { names } = await import('data:text/javascript;base64,' + Buffer.from(bundle.outputFiles[0].text).toString('base64'));
assert.equal(names.ALA, 'Alabama');
if (process.env.CFB_ARCHIVE_FIXTURE_ONLY === '1') {
  console.log('Football dynasty labels for ' + Object.keys(names).length + ' schools loaded from the engine.');
  process.exit(0);
}
const html = await readFile('dist/index.html', 'utf8');
const entry = html.match(/\/assets\/index-[\w-]+\.js/)?.[0];
assert.ok(entry);
const host = process.env.BASE ? null : spawn(process.execPath, ['scripts/lib/hostLikeServer.mjs', 'dist', site.port],
  { windowsHide: true, stdio: 'ignore' });
const raw = page => page.evaluate(key => localStorage.getItem(key), key);
const put = (page, bytes) => page.evaluate(({ key, bytes }) => localStorage.setItem(key, bytes), { key, bytes });
const button = (page, name) => page.getByRole('button', { name, exact: true });
const past = page => page.locator('[data-cfb-season-archive]');
const dates2026 = [
  '2026-08-29', '2026-09-05', '2026-09-12', '2026-09-19', '2026-10-03', '2026-10-10',
  '2026-10-17', '2026-10-24', '2026-10-31', '2026-11-14', '2026-11-21', '2026-11-28',
];
const dates = locator => locator.evaluateAll(nodes => nodes.map(node => node.getAttribute('datetime')));

async function seededPlay(page) {
  await page.evaluate(() => {
    let state = 392389127;
    Math.random = () => {
      state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
      return state / 4294967296;
    };
  });
}

async function advanceToSixthWeek(page) {
  const before = await raw(page);
  await seededPlay(page);
  for (let week = 1; week <= 6; week++) await button(page, 'Play Week ' + week).click();
  await button(page, 'Play Week 7').waitFor();
  const weekly = await raw(page);
  assert.equal(JSON.parse(weekly).st.mySlate.length, 6);
  await put(page, before);
  await page.reload({ waitUntil: 'domcontentloaded' });
  await button(page, 'Play').click();
  await button(page, 'Play Week 1').waitFor();
  const selection = page.getByRole('combobox', { name: 'Last week to play', exact: true });
  assert.equal(await selection.count(), 1, 'A booked future date must be available from Week 1.');
  const advance = button(page, 'Play through date');
  for (const control of [selection, advance]) {
    const box = await control.boundingBox();
    assert.ok(box && box.height >= 44 && box.x >= 0 && box.x + box.width <= page.viewportSize().width,
      'Date controls must fit the viewport and remain at least 44px high.');
  }
  assert.equal(await selection.getByRole('option', { name: /Week 12/ }).count(), 0);
  await selection.selectOption('6');
  assert.match(await selection.locator('option:checked').textContent(), /^Sat 10 Oct · Week 6$/);
  assert.equal(await raw(page), before, 'Choosing a date keeps the current save before play.');
  await seededPlay(page);
  await page.evaluate(key => {
    const put = Storage.prototype.setItem;
    Storage.prototype.setItem = function(name, value) {
      if (this === localStorage && name === key && JSON.parse(value).st.round === 7 && !window.refusedCfbDate) {
        window.refusedCfbDate = value;
        throw new DOMException('CFB date advance quota control', 'QuotaExceededError');
      }
      return put.call(this, name, value);
    };
  }, key);
  await advance.click();
  await button(page, 'Retry save').waitFor();
  assert.equal(await raw(page), before, 'Refusing the dated action leaves Week 1 exact.');
  assert.equal(await page.evaluate(() => window.refusedCfbDate), weekly, 'The dated action prepares the six genuine weekly outcomes.');
  await button(page, 'Retry save').click();
  await button(page, 'Play Week 7').waitFor();
  assert.equal(await raw(page), weekly, 'The dated retry commits the original six-week result verbatim.');
  await page.reload({ waitUntil: 'domcontentloaded' });
  await button(page, 'Play').click();
  await button(page, 'Play Week 7').waitFor();
  assert.equal(await raw(page), weekly, 'Week 7 reopens with the same results.');
}

async function review(page, archive) {
  const panel = past(page);
  await panel.getByText('Past seasons', { exact: true }).click();
  await panel.getByText(names[archive.school] + ' · ' + archive.season, { exact: true }).click();
  const regular = panel.getByRole('list', { name: names[archive.school] + ' ' + archive.season + ' schedule results' });
  const playoffs = panel.getByRole('list', { name: archive.season + ' postseason results' });
  const labels = await regular.getByRole('listitem').allTextContents();
  assert.deepEqual(await dates(regular.locator('time')), archive.calendar ? dates2026 : []);
  assert.deepEqual(labels.map(label => archive.calendar ? label.slice(0, label.lastIndexOf(' · ')) : label), archive.regular.map(g =>
    'Week ' + g.round + ' · ' + (g.home ? 'vs ' : 'at ') + names[g.opp] + ' · ' + (g.won ? 'W ' : 'L ') + g.us + '-' + g.them));
  assert.deepEqual(await playoffs.getByRole('listitem').allTextContents(), [...archive.ccgs, ...archive.bracket].map(g =>
    g.name + ' · ' + names[g.home] + ' ' + g.hs + ', ' + names[g.away] + ' ' + g.as + ' · ' + names[g.winner] + ' won'));
}

let browser;
try {
  let served;
  for (let i = 0; i < 50 && served !== html; i++) {
    served = await fetch(new URL('/', site), { redirect: 'error' }).then(r => r.text()).catch(() => null);
    if (served !== html) await delay(150);
  }
  assert.ok(served === html, 'The served index must match the local build.');
  console.log('entry ' + entry);
  browser = await chromium.launch();
  for (const width of testFinalProgression ? [320, 390, 768, 1366] : [390, 1280]) {
    const timezoneId = width === 390 ? 'America/Los_Angeles' : 'Pacific/Auckland';
    const context = await browser.newContext({ viewport: { width, height: 844 }, reducedMotion: 'reduce', serviceWorkers: 'block',
      timezoneId,
      storageState: { cookies: [], origins: [{ origin: site.origin, localStorage: [
        { name: 'cookie-consent', value: 'essential' }, { name: 'rules-gate-seen:' + path, value: '1' },
      ] }] } });
    try {
      await context.route('**/*', route => new URL(route.request().url()).origin === site.origin ? route.continue() : route.abort());
      await context.routeWebSocket('**/*', socket => socket.close());
      const page = await context.newPage();
      const errors = [];
      page.setDefaultTimeout(15000);
      page.on('pageerror', error => errors.push(error.message));
      await page.goto(new URL(path, site).href, { waitUntil: 'domcontentloaded' });
      await button(page, /^Alabama Prestige/).click();
      await button(page, 'Schedule').click();
      assert.deepEqual(JSON.parse(await raw(page)).st.calendar, { version: 1, opening: '2026-08-29' },
        'The new CFB world must save its booked opening date.');
      await page.getByText('Simulated dates', { exact: true }).waitFor();
      assert.deepEqual(await dates(page.locator('[data-college-schedule-date] time')), dates2026);
      await button(page, 'Play').click();
      if (testDateAdvance) await advanceToSixthWeek(page);
      for (let week = testDateAdvance ? 7 : 1; week < 12; week++) await button(page, 'Play Week ' + week).click();
      await button(page, 'Final week + the Playoff').click();
      const trail = button(page, 'Hit the recruiting trail');
      await trail.waitFor();
      const closed = JSON.parse(await raw(page));
      assert.equal(closed.phase, 'recap');
      assert.equal(closed.st.completedSeasons?.length, 1, 'The accepted final must record the completed school schedule and playoff results.');
      const [archive] = closed.st.completedSeasons;
      assert.deepEqual([archive.season, archive.school, archive.regular.length, archive.ccgs.length, archive.bracket.length],
        [2026, 'ALA', 12, 4, 11]);
      assert.deepEqual(archive.calendar, closed.st.calendar);
      assert.deepEqual([archive.regular, archive.ccgs, archive.bracket], [closed.st.mySlate, closed.postseason.ccgs, closed.postseason.bracket]);
      delete closed.st.completedSeasons;
      const earlier = JSON.stringify(closed);
      await put(page, earlier);
      await page.reload({ waitUntil: 'domcontentloaded' });
      await trail.waitFor();
      assert.ok(await raw(page) === earlier, 'An earlier held recap is read without changing its bytes.');

      await page.evaluate(key => {
        const put = Storage.prototype.setItem;
        Storage.prototype.setItem = function(name, value) {
          if (this === localStorage && name === key && JSON.parse(value).phase === 'recruit' && !window.refusedCfbArchive) {
            window.refusedCfbArchive = value;
            throw new DOMException('CFB archive quota control', 'QuotaExceededError');
          }
          return put.call(this, name, value);
        };
      }, key);
      await trail.click();
      await button(page, 'Retry save').waitFor();
      assert.ok(await raw(page) === earlier, 'Refusing recruiting leaves the held recap exact.');
      const attempted = await page.evaluate(() => window.refusedCfbArchive);
      assert.deepEqual(JSON.parse(attempted).st.completedSeasons, [archive]);
      await button(page, 'Retry save').click();
      await button(page, 'Close the class, run it back').waitFor();
      assert.ok(await raw(page) === attempted, 'Recruiting retries the exact prepared archive.');
      await review(page, archive);
      assert.ok(await raw(page) === attempted, 'Viewing the archive does not change recruiting bytes.');
      await button(page, 'Close the class, run it back').click();
      await button(page, 'Schedule').waitFor();
      const next = await raw(page);
      const reopened = JSON.parse(next);
      assert.deepEqual([reopened.st.season, reopened.st.round, reopened.st.mySlate, reopened.st.completedSeasons], [2027, 1, [], [archive]]);
      assert.deepEqual(reopened.st.calendar, { version: 1, opening: '2027-08-28' });
      await page.reload({ waitUntil: 'domcontentloaded' });
      await button(page, 'Schedule').click();
      await review(page, archive);
      assert.ok(await raw(page) === next, 'Rollover and reload retain the earlier schedule and bracket.');

      const undated = JSON.parse(next);
      delete undated.st.calendar;
      delete undated.st.completedSeasons[0].calendar;
      const undatedBytes = JSON.stringify(undated);
      await put(page, undatedBytes);
      await page.reload({ waitUntil: 'domcontentloaded' });
      await button(page, 'Schedule').click();
      assert.equal(await page.locator('[data-college-schedule-date] time').count(), 0);
      await review(page, undated.st.completedSeasons[0]);
      assert.equal(await raw(page), undatedBytes);
      if (testDateAdvance) {
        await button(page, 'Play').click();
        await button(page, 'Play Week 1').waitFor();
        assert.equal(await page.getByRole('combobox', { name: 'Last week to play', exact: true }).count(), 0);
        assert.equal(await raw(page), undatedBytes);
      }

      const title = reopened.st.completedSeasons[0].bracket.at(-1);
      assert.notEqual(title.hs, title.as);
      [title.hs, title.as] = [title.as, title.hs];
      const damaged = JSON.stringify(reopened);
      await put(page, damaged);
      await page.reload({ waitUntil: 'domcontentloaded' });
      await button(page, 'Schedule').click();
      assert.equal(await past(page).count(), 0, 'The swapped score conflicts with the saved title winner.');
      assert.ok(await raw(page) === damaged);
      if (testFinalProgression) {
        const wrongFinalist = JSON.parse(next);
        const bracket = wrongFinalist.st.completedSeasons[0].bracket;
        const title = bracket.at(-1);
        const side = title.winner === title.home ? 'away' : 'home';
        const semifinal = bracket.slice(-3, -1).find(game => game.winner === title[side]);
        title[side] = semifinal.winner === semifinal.home ? semifinal.away : semifinal.home;
        const impossible = JSON.stringify(wrongFinalist);
        assert.notEqual(impossible, next);
        await put(page, impossible);
        await page.reload({ waitUntil: 'domcontentloaded' });
        await button(page, 'Schedule').click();
        assert.equal(await past(page).count(), 0, 'An eliminated school cannot advance to the saved final.');
        assert.equal(await raw(page), impossible);
        console.log(width + 'px: a previously eliminated finalist with a valid score and champion is withheld.');
      }
      assert.deepEqual(errors, []);
      if (testDateAdvance) console.log(width + 'px (' + timezoneId + '): six weekly results match the chosen date, including exact quota retry and reload.');
      console.log(width + 'px: accepted 12 weeks and 15 postseason scores, exact older read and retry, 2027 reload and score conflict control.');
    } finally { await context.close(); }
  }
} finally {
  await browser?.close();
  host?.kill();
}
