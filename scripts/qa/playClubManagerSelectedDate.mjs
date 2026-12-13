/* Exercise an exact calendar date through the saved Club Manager route. */
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { setTimeout as delay } from 'node:timers/promises';
import { decodeManager, managerRaw, MANAGER_SAVE_KEY as key } from '../lib/clubManagerGoldenPath.mjs';
import { chromium } from '../lib/playwrightLoader.mjs';

const site = new URL(process.env.BASE || 'http://127.0.0.1:' + (process.env.CM_SELECTED_DATE_PORT || 45515));
const ordinary = process.argv.includes('--ordinary');
assert(['http:', 'https:'].includes(site.protocol) && ['127.0.0.1', 'localhost', '[::1]'].includes(site.hostname), 'Use loopback.');
const target = { text: 'Mon 24 Aug', date: '2026-08-24' };
const future = { text: 'Sat 29 Aug', date: '2026-08-29' };
const html = await readFile('dist/index.html', 'utf8');
const entry = html.match(/\/assets\/index-[\w-]+\.js/)?.[0];
assert.ok(entry);
const host = process.env.BASE ? null : spawn(process.execPath, ['scripts/lib/hostLikeServer.mjs', 'dist', site.port],
  { windowsHide: true, stdio: 'ignore' });
const button = (page, name) => page.getByRole('button', { name, exact: typeof name === 'string' });
const hub = page => page.locator('[data-cm-hub]');
const grid = page => page.getByTestId('cm-calendar-grid');
const cell = (page, day) => grid(page).getByRole('button', { name: new RegExp('^' + day.text + ':') });

async function openCalendar(page) {
  await page.getByRole('button').filter({ has: page.getByText('Calendar', { exact: true }) }).click();
  await grid(page).waitFor();
}

async function resume(page) {
  await button(page.getByTestId('cm-slot-1'), 'Resume Career').click();
  await hub(page).waitFor();
}

let browser;
try {
  let served;
  for (let attempt = 0; attempt < 50 && served !== html; attempt++) {
    served = await fetch(new URL('/', site), { redirect: 'error' }).then(res => res.text()).catch(() => null);
    if (served !== html) await delay(150);
  }
  assert.ok(served === html, 'The served index must match the compiled candidate.');
  console.log('entry ' + entry);
  browser = await chromium.launch();
  for (const width of [390, 1280]) {
    const context = await browser.newContext({ viewport: { width, height: 900 }, reducedMotion: 'reduce', serviceWorkers: 'block',
      storageState: { cookies: [], origins: [{ origin: site.origin, localStorage: [{ name: 'cookie-consent', value: 'essential' }] }] } });
    try {
      await context.route('**/*', route => new URL(route.request().url()).origin === site.origin ? route.continue() : route.abort());
      await context.routeWebSocket('**/*', socket => socket.close());
      const page = await context.newPage();
      const errors = [];
      page.setDefaultTimeout(20000);
      page.on('pageerror', error => errors.push(error.message));
      await page.goto(new URL('/club-manager', site).href, { waitUntil: 'domcontentloaded' });
      await button(page, /2026-27/).first().click();
      await button(page, /^England/).click();
      await button(page, /^Premier League/).click();
      await button(page.locator('[data-cm-club-grid]'), /Everton/).click();
      await button(page, 'Take the job').click();
      await button(page, /Skip: just manage/i).click();
      const generated = button(page, /Start on generated fixtures/i);
      await hub(page).or(generated).first().waitFor();
      if (await generated.isVisible()) await generated.click();
      await hub(page).waitFor();
      await page.waitForFunction(key => JSON.parse(localStorage.getItem(key))?.clubName === 'Everton', key);
      const before = await managerRaw(page);
      assert.equal(decodeManager(before).calendarAdvance, undefined);
      await openCalendar(page);
      if (!ordinary) await page.evaluate(({ key, date }) => {
        const put = Storage.prototype.setItem;
        window.allowCalendarProgress = false;
        Storage.prototype.setItem = function(name, value) {
          if (this === localStorage && name === key && !window.allowCalendarProgress
            && JSON.parse(value).calendarAdvance?.date === date) {
            window.refusedCalendarProgress ??= value;
            throw new DOMException('Selected date quota control', 'QuotaExceededError');
          }
          return put.call(this, name, value);
        };
      }, { key, date: target.date });
      await cell(page, target).click();
      await button(page, 'Sim to ' + target.text).click();
      let attempted;
      if (ordinary) {
        await page.waitForFunction(key => JSON.parse(localStorage.getItem(key))?.resultLog?.length === 1, key);
        attempted = await managerRaw(page);
      } else {
        await button(page, 'Retry saving').waitFor();
        assert.ok(await managerRaw(page) === before, 'A refused write keeps the previous manager bytes exact.');
        attempted = await page.evaluate(() => window.refusedCalendarProgress);
        await page.evaluate(() => { window.allowCalendarProgress = true; });
        await button(page, 'Retry saving').click();
        await page.waitForFunction(({ key, bytes }) => localStorage.getItem(key) === bytes, { key, bytes: attempted });
      }
      const accepted = decodeManager(attempted);
      assert.deepEqual(accepted.calendarAdvance, { club: 'Everton', season: 1, week: 1, date: target.date },
        'The accepted calendar advances to August 24 before the next fixture.');
      assert.equal(accepted.resultLog.length, 1);
      assert.equal(accepted.resultLog[0].week, 0);
      await page.reload({ waitUntil: 'domcontentloaded' });
      await resume(page);
      await openCalendar(page);
      assert.equal(await cell(page, target).getAttribute('aria-current'), 'date');
      assert.equal(await cell(page, future).getAttribute('aria-current'), null);
      await cell(page, future).click();
      await button(page, 'Sim to ' + future.text).waitFor();
      assert.ok(await managerRaw(page) === attempted, 'Inspecting the future does not advance the save.');
      await button(page, 'Sim to ' + future.text).click();
      await page.waitForFunction(key => JSON.parse(localStorage.getItem(key))?.calendarAdvance?.date === '2026-08-29', key);
      assert.equal(decodeManager(await managerRaw(page)).resultLog.length, 2);

      const damaged = JSON.parse(attempted);
      damaged.calendarAdvance.date = future.date;
      const altered = JSON.stringify(damaged);
      assert.notEqual(altered, attempted);
      await page.evaluate(({ key, altered }) => localStorage.setItem(key, altered), { key, altered });
      await page.reload({ waitUntil: 'domcontentloaded' });
      await resume(page);
      await openCalendar(page);
      assert.equal(await cell(page, target).getAttribute('aria-current'), null);
      assert.equal(await cell(page, future).getAttribute('aria-current'), 'date');
      assert.ok(await managerRaw(page) === altered, 'An out-of-interval marker is ignored without rewriting it.');
      assert.deepEqual(errors, []);
      console.log(width + 'px: quiet date, ' + (ordinary ? 'ordinary save' : 'exact refusal and retry')
        + ', unplayed future date, accepted next match and stale-marker control.');
    } finally { await context.close(); }
  }
} finally {
  await browser?.close();
  host?.kill();
}
