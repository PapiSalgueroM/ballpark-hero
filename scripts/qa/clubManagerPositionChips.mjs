// Replay actual summer transfers captured by clubManagerCareerContinuity.mjs.
// Use --browser with --promoted-2020 or --opening-2020-loans.
import assert from 'node:assert/strict';
import { chromium, webkit } from '../lib/playwrightLoader.mjs';

export async function checkPositionChips(signings) {
  assert.ok(signings.length);
  const origin = 'http://127.0.0.1:' + Number(process.env.PORT || 4173);
  const engine = process.argv.includes('--webkit') ? webkit : chromium;
  const browser = await engine.launch({
    ...(engine === webkit && process.env.WEBKIT_PATH && { executablePath: process.env.WEBKIT_PATH }),
    timeout: 120000,
  });
  try {
    for (const { name, id, roles, key, save } of signings) {
      const touch = engine === webkit;
      const context = await browser.newContext({
        viewport: touch ? { width: 320, height: 568 } : { width: 1300, height: 609 },
        hasTouch: touch, reducedMotion: 'reduce', serviceWorkers: 'block',
        storageState: { cookies: [], origins: [{ origin, localStorage: [
          { name: 'cookie-consent', value: 'essential' }, { name: 'seasonCentre:help', value: '1' }, { name: key, value: save },
        ] }] },
      });
      try {
        await context.route('**/*', r => new URL(r.request().url()).origin === origin && r.request().method() === 'GET'
          ? r.continue() : r.abort());
        const page = await context.newPage();
        page.setDefaultTimeout(55000);
        const errors = [];
        page.on('pageerror', e => errors.push(e.message));
        const press = el => touch ? el.tap() : el.click();
        await page.goto(origin + '/club-manager', { waitUntil: 'domcontentloaded' });
        await press(page.getByTestId('cm-slot-1').getByRole('button', { name: 'Resume Career', exact: true }));
        await page.getByTestId('cm-show-slots').waitFor();
        await press(page.getByRole('tab', { name: 'Squad', exact: true }));
        const row = page.locator('[data-cm-squad-row="' + id + '"]');
        await row.waitFor();
        const positions = row.locator('[data-cm-second-position]');
        assert.deepEqual(await positions.allTextContents(), roles, name);
        for (const position of await positions.all()) {
          assert.equal(await position.getAttribute('title'), 'Verified natural position');
          assert.ok(await position.evaluate(e => e.getBoundingClientRect().right <= innerWidth + 1));
        }
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
        assert.deepEqual(errors, []);
        console.log(engine.name(), name, roles, 'after transfer and resume');
      } finally { await context.close(); }
    }
  } finally { await browser.close(); }
}
