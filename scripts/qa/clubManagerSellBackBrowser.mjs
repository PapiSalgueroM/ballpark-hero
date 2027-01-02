// Run via TZ=UTC PORT=4173 node scripts/qa/clubManagerSellBack.mjs --browser [--webkit].
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { chromium, webkit } from '../lib/playwrightLoader.mjs';

export async function sellBackBrowser(key, scenarios) {
  const engine = process.argv.includes('--webkit') ? webkit : chromium;
  const origin = 'http://127.0.0.1:' + Number(process.env.PORT || 4173);
  const browser = await engine.launch({ timeout: 180000,
    ...(engine === webkit && process.env.WEBKIT_PATH && { executablePath: process.env.WEBKIT_PATH }) });
  try {
    for (const width of [320, 1408]) for (const scenario of scenarios) {
      const { year, talk, summer, signed, returned } = scenario;
      for (const entering of year === 2015 ? [false] : [true, false]) {
        const touch = width === 320;
        const context = await browser.newContext({ viewport: { width, height: touch ? 568 : 791 },
          serviceWorkers: 'block', hasTouch: touch, reducedMotion: 'reduce' });
        await context.route('**/*', r => new URL(r.request().url()).origin === origin && r.request().method() === 'GET'
          ? r.continue() : r.abort());
        await context.addInitScript(({ key, save }) => {
          if (localStorage.getItem('fixture-seeded')) return;
          localStorage.setItem('cookie-consent', 'essential');
          localStorage.setItem('fixture-seeded', '1');
          localStorage.setItem(key, save);
        }, { key, save: JSON.stringify(entering ? talk : summer) });
        const page = await context.newPage();
        page.setDefaultTimeout(45000);
        const errors = [];
        page.on('pageerror', err => errors.push(String(err)));
        const read = () => page.evaluate(k => JSON.parse(localStorage.getItem(k)), key);
        const button = name => page.getByRole('button', { name, exact: typeof name === 'string' });
        const press = async el => {
          await el.waitFor();
          await el.evaluate(e => e.scrollIntoView({ block: 'center', behavior: 'instant' }));
          if (touch) await el.tap();
          else await el.click();
        };
        const resume = async () => {
          await page.goto(origin + '/club-manager', { waitUntil: 'domcontentloaded' });
          await press(page.getByTestId('cm-slot-1').getByRole('button', { name: 'Resume Career', exact: true }));
          await page.getByTestId('cm-show-slots').waitFor();
          await press(page.getByRole('tab', { name: 'Market', exact: true }));
        };
        const quote = page.locator('[data-cm-sell-back-quote]');
        const desk = page.locator('[data-cm-sell-back]');
        const snapshot = async (el, kind) => {
          await el.evaluate(e => e.scrollIntoView({ block: 'center', behavior: 'instant' }));
          assert.ok(await el.evaluate(e => e.scrollWidth <= e.clientWidth + 1 && document.documentElement.scrollWidth <= innerWidth + 1));
          if (process.env.SHOTS) await el.screenshot({ path: join(process.env.SHOTS, kind + '-' + year + '-' + width + '.png') });
        };
        try {
          await resume();
          if (entering) {
            await quote.waitFor();
            const box = quote.getByRole('checkbox');
            assert.equal(await box.isChecked(), false);
            if (year === 2020) assert.match(await quote.innerText(), /wouldn’t go back right now/);
            await press(box);
            await press(box);
            assert.equal(await box.isChecked(), false);
            assert.equal((await read()).budget, talk.budget);
            await press(button('Give him what he wants'));
            await press(box);
            await quote.getByText(/Due if he signs/).waitFor();
            await snapshot(quote, 'option');
            await press(button('Put it to him'));
            await desk.waitFor();
            const saved = await read();
            assert.equal(saved.budget, signed.budget);
            assert.deepEqual(saved.sellBacks, signed.sellBacks);
            await resume();
          }
          await press(desk.locator('summary'));
          const sale = desk.getByRole('button', { name: /^Sell back for/ });
          const before = await read();
          if (entering || !returned) {
            assert.equal(await sale.count(), 0);
            assert.match(await desk.innerText(), entering ? /Opens in the summer of season 2/ :
              year === 2015 ? /enough left in their budget/ : /won’t go back to Everton/);
            assert.equal(before.budget, entering ? signed.budget : summer.budget);
            await snapshot(desk, entering ? 'waiting' : 'blocked');
          } else {
            await press(sale);
            await press(desk.getByRole('button', { name: 'Cancel' }));
            assert.deepEqual(await read(), before);
            await press(sale);
            await snapshot(desk, 'confirm');
            await press(desk.getByRole('button', { name: 'Confirm sale' }));
            await desk.getByText('Completed', { exact: true }).waitFor();
            await resume();
            await press(desk.locator('summary'));
            assert.equal(await sale.count(), 0);
            await snapshot(desk, 'completed');
            const saved = await read();
            assert.equal(saved.budget, returned.budget);
            assert.deepEqual(saved.sellBacks, returned.sellBacks);
            const [right] = returned.sellBacks;
            assert.equal(saved.squad.some(p => p.worldRosterKey === right.worldKey), false);
            assert.equal(saved.transferLog.filter(line => line.sellBackId === right.id && line.to === right.seller).length, 1);
          }
          assert.deepEqual(errors, []);
          console.log('PASS', engine.name(), width, year, entering ? 'sign and reload' : returned ? 'cancel, sell, reload' : 'blocked');
        } catch (error) {
          console.error('Failed', width, year, entering, errors.slice(0, 1), (await page.locator('body').innerText()).slice(0, 850));
          if (process.env.SHOTS) await page.screenshot({ path: join(process.env.SHOTS, 'failure.png') });
          throw error;
        } finally {
          await context.close();
        }
      }
    }
  } finally {
    await browser.close();
  }
}
