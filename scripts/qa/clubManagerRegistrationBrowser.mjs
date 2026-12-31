import assert from 'node:assert/strict';

// Run isolated local builds. Only the earlier Las Palmas save switches builds
// between the first load and the reload. All other cases keep the same bundle.
export async function registrationBrowser(prefix, shots, playerFor, upgradePhase, checkAfterReload) {
  const { chromium, webkit } = await import('../lib/playwrightLoader.mjs');
  const engine = process.argv.includes('--webkit') ? webkit : chromium;
  const origin = 'http://127.0.0.1:' + Number(process.env.PORT || 4173);
  const key = 'dukb-club-manager-save';
  const prior = 'http://127.0.0.1:' + Number(process.env.PRIOR_PORT);
  if (upgradePhase) assert.ok(prior !== origin && Number(process.env.PRIOR_PORT) > 0);
  const browser = await engine.launch(engine === webkit && process.env.WEBKIT_PATH
    ? { executablePath: process.env.WEBKIT_PATH } : {});
  try {
    for (const [width, height] of [[328, 554], [1300, 609]]) {
      for (const [phase, value] of shots) {
        const initial = JSON.parse(value);
        const mobile = width < 500;
        const ctx = await browser.newContext({
          viewport: { width, height }, reducedMotion: 'reduce', isMobile: mobile, hasTouch: mobile,
          serviceWorkers: 'block', storageState: { cookies: [], origins: [{ origin, localStorage: [
            { name: key, value }, { name: 'cookie-consent', value: 'essential' },
          ] }] },
        });
        await ctx.routeWebSocket('**/*', s => s.close());
        let older = phase === upgradePhase;
        await ctx.route('**/*', async route => {
          const url = new URL(route.request().url());
          if (url.origin !== origin || route.request().method() !== 'GET') return route.abort();
          if (!older) return route.continue();
          const response = await route.fetch({ url: prior + url.pathname, maxRedirects: 0 });
          return route.fulfill({ response });
        });
        const page = await ctx.newPage();
        const errors = [];
        page.on('pageerror', e => errors.push(String(e)));
        const press = b => mobile ? b.tap() : b.click();
        await page.goto(origin + '/club-manager');
        const expected = playerFor(phase, initial);
        const bundle = () => page.locator('script[type="module"][src]').first().getAttribute('src');
        const firstBundle = await bundle();
        const player = initial.squad.find(p => p.name === expected);
        console.log('Opening', engine.name(), width, phase, expected);
        for (let pass = 0; pass < 2; pass++) {
          if (pass) {
            older = false;
            await page.reload();
            if (phase === upgradePhase) {
              const current = await bundle();
              assert.notEqual(current, firstBundle);
              console.log('Upgraded', firstBundle, current);
            }
          }
          await press(page.getByTestId('cm-slot-1').getByRole('button', { name: 'Resume Career', exact: true }));
          await press(page.getByRole('tab', { name: 'Squad', exact: true }));
          const row = page.locator('[data-cm-squad-row="' + player.id + '"]');
          await row.waitFor();
          await row.evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
          assert.ok((await row.innerText()).includes(expected.split(' ').at(-1)));
          const rect = await row.boundingBox();
          assert.ok(rect.x >= -1 && rect.x + rect.width <= width + 1, JSON.stringify(rect));
          assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
          const saved = await page.evaluate(k => JSON.parse(localStorage.getItem(k)), key);
          for (const prop of ['historicalRoster', 'budget', 'xiIds', 'week', 'februaryReturns15', 'table']) {
            assert.deepEqual(saved[prop], initial[prop], prop);
          }
          const roster = s => s.squad.map(p => [p.id, p.name, p.shirtNumber, p.loanFrom, p.openingLoan?.endDate]);
          assert.deepEqual(roster(saved), roster(initial));
          if (pass && process.env.SHOTS) {
            await page.screenshot({ path: process.env.SHOTS + '/' + prefix + '-' + phase + '-' + engine.name() + '-' + width + '.png' });
          }
        }
        if (checkAfterReload) await checkAfterReload({ phase, page, press, key, initial, width, engine });
        assert.deepEqual(errors, []);
        console.log('Reloaded', engine.name(), width, phase, initial.historicalRoster, initial.squad.length);
        await ctx.close();
      }
    }
  } finally { await browser.close(); }
}
