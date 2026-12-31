import assert from 'node:assert/strict';

export async function checkResaleBrowser(cm, fixtures) {
  const { chromium, webkit } = await import('../lib/playwrightLoader.mjs');
  const engine = process.argv.includes('--webkit') ? webkit : chromium;
  const origin = 'http://127.0.0.1:' + Number(process.env.PORT || 4173);
  assert.equal(fixtures.length, 2);
  const browser = await engine.launch({ timeout: 180000,
    ...(engine === webkit && process.env.WEBKIT_PATH && { executablePath: process.env.WEBKIT_PATH }) });
  try {
    for (const { year, route, key, name, buyer, second, summer } of fixtures) {
      for (const width of [320, 1408]) for (const state of [second, summer]) {
        const touch = width === 320;
        const held = state === second;
        const context = await browser.newContext({ hasTouch: touch, isMobile: touch, reducedMotion: 'reduce',
          serviceWorkers: 'block', viewport: { width, height: touch ? 568 : 791 } });
        await context.route('**/*', r => new URL(r.request().url()).origin === origin && r.request().method() === 'GET'
          ? r.continue() : r.abort());
        await context.addInitScript(({ origin, slot, save }) => {
          if (window !== top || location.origin !== origin || localStorage.getItem(slot)) return;
          localStorage.setItem('cookie-consent', 'essential');
          localStorage.setItem(slot, save);
        }, { origin, slot: cm.SAVE_KEY, save: JSON.stringify(state) });
        const page = await context.newPage();
        page.setDefaultTimeout(45000);
        const errors = [];
        page.on('pageerror', e => errors.push(String(e)));
        const press = async el => {
          await el.evaluate(e => e.scrollIntoView({ block: 'center', behavior: 'instant' }));
          if (touch) await el.tap();
          else await el.click();
        };
        const phase = held ? 'held' : 'summer';
        const label = [engine.name(), width, year, phase].join('-');
        const snap = async note => {
          if (process.env.SHOTS) await page.screenshot({ path: process.env.SHOTS + '/' + label + '-' + note + '.png' });
        };
        try {
          console.log('Check', label, route, buyer, name);
          await page.goto(origin + '/club-manager', { waitUntil: 'domcontentloaded' });
          const resume = async () => {
            await press(page.getByTestId('cm-slot-1').getByRole('button', { name: 'Resume Career', exact: true }));
            await press(page.getByRole('tab', { name: 'Market', exact: true }));
          };
          await resume();
          await page.getByLabel('Search player or club').fill(name);
          const row = page.locator('[data-market-result]').filter({ hasText: name });
          await row.evaluate(e => e.scrollIntoView({ block: 'center', behavior: 'instant' }));
          await snap('market');
          assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
          const text = await row.innerText();
          const actions = row.getByRole('button').filter({ hasNotText: /^Save$/ });
          assert.ok(await actions.count());
          let agreedAsk;
          if (held) {
            assert.ok(text.includes('joined ' + buyer + ' this season'), text);
            assert.doesNotMatch(text, /Open to talks/);
            assert.ok(await actions.evaluateAll(nodes => nodes.every(el => el.disabled)));
          } else {
            assert.doesNotMatch(text, /only joined/);
            const talk = row.getByRole('button', { name: /^(Talk|Swap) ·/ });
            assert.ok(await talk.isEnabled(), text);
            await press(talk);
            await page.getByTestId('cm-deal-card').waitFor();
            await page.waitForFunction(slot => JSON.parse(localStorage.getItem(slot))?.negotiation?.status === 'open', cm.SAVE_KEY);
            const negotiating = cm.loadCareer(await page.evaluate(slot => localStorage.getItem(slot), cm.SAVE_KEY));
            agreedAsk = negotiating.negotiation?.theirAsk;
            assert.ok(agreedAsk > 0);
            assert.equal(negotiating.negotiation.player.worldRosterKey, key);
          }
          await page.reload({ waitUntil: 'domcontentloaded' });
          await resume();
          const saved = cm.loadCareer(await page.evaluate(slot => localStorage.getItem(slot), cm.SAVE_KEY));
          assert.equal(cm.worldRosterOwner(saved, key), buyer);
          assert.equal(saved.budget, state.budget);
          assert.equal(saved.season, state.season);
          if (held) {
            assert.ok(!saved.negotiation);
            await page.getByLabel('Search player or club').fill(name);
            await row.waitFor();
            assert.ok((await row.innerText()).includes('joined ' + buyer + ' this season'));
            assert.ok(await actions.count() && await actions.evaluateAll(nodes => nodes.every(el => el.disabled)));
          } else {
            assert.equal(saved.negotiation?.status, 'open');
            assert.equal(saved.negotiation.player.worldRosterKey, key);
            assert.equal(saved.negotiation.theirAsk, agreedAsk);
            const card = page.getByTestId('cm-deal-card');
            assert.ok((await card.innerText()).includes(name));
            await card.evaluate(e => e.scrollIntoView({ block: 'start', behavior: 'instant' }));
            await snap('reopened');
          }
          assert.deepEqual(errors, []);
          console.log('PASS', label, route, 'reloaded');
        } catch (error) {
          console.log(errors, (await page.locator('body').innerText()).slice(0, 800));
          await snap('error');
          throw error;
        } finally { await context.close(); }
      }
    }
  } finally { await browser.close(); }
}
