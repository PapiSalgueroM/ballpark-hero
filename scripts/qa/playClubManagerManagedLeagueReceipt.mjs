import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { spawn } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { setTimeout as wait } from 'node:timers/promises';
import { decodeManager, managerRaw, MANAGER_SAVE_KEY as key } from '../lib/clubManagerGoldenPath.mjs';
import { chromium } from '../lib/playwrightLoader.mjs';

const site = new URL(process.env.BASE || 'http://127.0.0.1:' + (process.env.CM_MATCH_RECEIPT_PORT || 45595));
const widths = (process.env.WIDTHS || '320,390,1280').split(',').map(Number);
const modes = (process.env.CM_MATCH_MODES || 'quick,live,calendar').split(',');
const falseAcceptance = process.argv.includes('--false-acceptance');
assert.ok(site.protocol === 'http:' && ['127.0.0.1', 'localhost', '[::1]'].includes(site.hostname));
assert.ok(modes.length && modes.every(mode => ['quick', 'live', 'calendar'].includes(mode)));
const html = await readFile('dist/index.html', 'utf8');
const entry = html.match(/\/assets\/index-[\w-]+\.js/)?.[0];
assert.ok(entry);
const sha = createHash('sha256').update(await readFile('dist' + entry)).digest('hex');
if (process.env.CM_MATCH_BUNDLE) assert.equal(sha, process.env.CM_MATCH_BUNDLE.toLowerCase());
const host = process.env.BASE ? null : spawn(process.execPath, ['scripts/lib/hostLikeServer.mjs', 'dist', site.port],
  { windowsHide: true, stdio: 'ignore' });
const button = (page, name) => page.getByRole('button', { name, exact: typeof name === 'string' });
const hub = page => page.locator('[data-cm-hub]');
const report = page => page.getByRole('heading', { name: 'FULL TIME', exact: true });
const retry = page => button(page, 'Retry saving');
const cell = (page, text) => page.getByTestId('cm-calendar-grid').getByRole('button', { name: new RegExp('^' + text + ':') });

async function appointEverton(page) {
  await page.goto(new URL('/club-manager', site).href, { waitUntil: 'domcontentloaded' });
  await button(page, /2026-27/).first().click();
  await button(page, /^England/).click();
  await button(page, /^Premier League/).click();
  await button(page.locator('[data-cm-club-grid]'), /Everton/).click();
  await button(page, 'Take the job').click();
  await button(page, /Skip: just manage/i).click();
  await hub(page).waitFor();
  await page.waitForFunction(saveKey => JSON.parse(localStorage.getItem(saveKey))?.realLeagueFixtures === 'premier-2026-27-v1', key);
}

async function openCalendar(page) {
  await page.getByRole('button').filter({ has: page.getByText('Calendar', { exact: true }) }).click();
  await page.getByTestId('cm-calendar-grid').waitFor();
}

let browser;
try {
  let served;
  for (let i = 0; i < 50 && served !== html; i++) {
    served = await fetch(new URL('/', site), { redirect: 'error' }).then(res => res.text()).catch(() => null);
    if (served !== html) await wait(150);
  }
  assert.equal(served, html);
  console.log('entry ' + entry + ' sha256 ' + sha);
  browser = await chromium.launch({ args: ['--disk-cache-size=1048576', '--media-cache-size=1048576'] });
  for (const width of widths) for (const mode of modes) {
    const context = await browser.newContext({
      viewport: { width, height: 900 }, reducedMotion: 'reduce', serviceWorkers: 'block',
      storageState: { cookies: [], origins: [{ origin: site.origin, localStorage: [{ name: 'cookie-consent', value: 'essential' }] }] },
    });
    try {
      await context.route('**/*', route => new URL(route.request().url()).origin === site.origin ? route.continue() : route.abort());
      await context.routeWebSocket('**/*', socket => socket.close());
      const page = await context.newPage(), errors = [];
      page.on('pageerror', error => errors.push(error.message));
      page.setDefaultTimeout(17000);
      await appointEverton(page);
      await page.evaluate(({ saveKey, noOp }) => {
        const put = Storage.prototype.setItem;
        window.allowMatchReceipt = false;
        Storage.prototype.setItem = function(name, value) {
          if (this === localStorage && name === saveKey && !window.allowMatchReceipt && JSON.parse(value).resultLog?.length) {
            window.refusedFixture ??= { source: localStorage.getItem(saveKey), candidate: value };
            if (noOp) return;
            throw new DOMException('Manager fixture quota control', 'QuotaExceededError');
          }
          return put.call(this, name, value);
        };
      }, { saveKey: key, noOp: falseAcceptance });

      if (mode === 'calendar') {
        await openCalendar(page);
        await cell(page, 'Mon 24 Aug').click();
        await button(page, 'Sim to Mon 24 Aug').click();
      } else {
        await page.locator('[data-cm-way="' + mode + '"]').click();
        if (mode === 'live') {
          await button(page, 'Skip').click();
          await button(page, 'Second half').click();
          await button(page, 'Skip').click();
        }
      }

      await retry(page).waitFor();
      const refused = await page.evaluate(() => window.refusedFixture);
      assert.ok(refused?.candidate && refused?.source && refused.candidate !== refused.source, 'The browser must refuse a real completed score.');
      assert.equal(await managerRaw(page), refused.source);
      const result = decodeManager(refused.candidate).resultLog[0];
      assert.equal(result.opp, 'Crystal Palace');
      assert.equal(result.competition, 'league');
      if (mode === 'live') {
        assert.equal(await button(page, 'Full report').count(), 0, 'CM_REFUSED_REPORT_PUBLISHED');
        if (process.argv.includes('--check-live-focus')) {
          assert.equal(await page.locator('[data-cm-live-stagebox]').getByRole('button', { name: 'Retry saving' }).count(), 1);
          await page.waitForFunction(() => document.activeElement?.textContent?.trim() === 'Retry saving');
          assert.equal(await retry(page).count(), 1);
        }
      } else assert.equal(await report(page).count(), 0, 'CM_REFUSED_REPORT_PUBLISHED');
      await page.evaluate(() => { window.allowMatchReceipt = true; });
      await retry(page).click();
      await page.waitForFunction(({ saveKey, accepted }) => localStorage.getItem(saveKey) === accepted, { saveKey: key, accepted: refused.candidate });
      if (mode === 'live') await button(page, 'Full report').click();
      await report(page).waitFor();
      const stamp = page.locator('time[data-cm-match-receipt]');
      assert.equal(await stamp.getAttribute('datetime'), '2026-08-22');
      const accepted = decodeManager(refused.candidate);
      const id = accepted.worldId + ':match:premier-2026-27-v1:1:Everton:Crystal Palace';
      assert.equal(await stamp.getAttribute('data-cm-match-receipt'), id);
      assert.deepEqual(accepted.managedLeagueArchive.matches[0], [1, 'Everton', '2026-08-22', ...result.score.split('-').map(Number)]);
      assert.deepEqual(accepted.pairResults.premier['Everton|Crystal Palace'], result.score.split('-').map(Number));
      assert.equal(accepted.calendarAdvance?.date, mode === 'calendar' ? '2026-08-24' : undefined);
      assert.equal(await stamp.locator('..').getByText(result.score.replace('-', ' - '), { exact: true }).count(), 1);
      await page.reload({ waitUntil: 'domcontentloaded' });
      await button(page.getByTestId('cm-slot-1'), 'Resume Career').click();
      await hub(page).waitFor();
      assert.equal(await managerRaw(page), refused.candidate);
      await openCalendar(page);
      await cell(page, 'Sat 22 Aug').click();
      const stored = page.getByTestId('cm-calendar-day').locator('[data-cm-match-receipt]');
      assert.equal(await stored.getAttribute('data-cm-match-receipt'), id);
      assert.ok((await stored.textContent()).includes(result.score));
      assert.deepEqual(errors, []);
      console.log(width + 'px ' + mode + ': refused full time, exact retry, ' + result.score + ' on Aug 22, same receipt after reopening');
    } finally { await context.close(); }
  }
} finally {
  if (browser) await browser.close();
  host?.kill();
}
