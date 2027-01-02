// PORT=4173 TZ=UTC node scripts/qa/clubManagerKickOrders.mjs [--webkit]
// Real careers and isolated local storage. Reject all outbound requests.
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { build } from 'esbuild';
import { chromium, webkit } from '../lib/playwrightLoader.mjs';

const { outputFiles } = await build({
  stdin: { resolveDir: process.cwd(), contents: `
    import './src/lib/clubManagerTactics';
    export * as cm from './src/lib/clubManager';
    export { ensureAllEraRosters } from './src/lib/clubManagerEras';
  ` },
  platform: 'node', format: 'esm', bundle: true, write: false, logLevel: 'error',
});
const game = await import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64'));
await game.ensureAllEraRosters();
const { cm } = game;
const key = cm.SAVE_KEY;
const origin = 'http://127.0.0.1:' + Number(process.env.PORT || 4173);
const engine = process.argv.includes('--webkit') ? webkit : chromium;
function fixture(era) {
  const original = Math.random;
  let n = 7162;
  Math.random = () => ((n = (Math.imul(n, 1664525) + 1013904223) >>> 0) / 4294967296);
  try {
    const career = cm.beginLeagueCoachSeason(cm.startCareer('Everton', era, undefined, undefined, undefined, undefined,
      { latestRosters: true, historicalMatchdayCover: 1, inSeasonRatings: true }));
    cm.ensureSetPieces(career);
    return career;
  } finally { Math.random = original; }
}
const browser = await engine.launch(engine === webkit && process.env.WEBKIT_PATH ? { executablePath: process.env.WEBKIT_PATH } : {});
try {
  for (const [era, width, height] of [
    ['now', 320, 568], ['era2005', 328, 554], ['era2010', 390, 730],
    ['era2015', 1080, 758], ['era2020', 1408, 791], ['now', 1300, 609],
  ]) {
    const start = fixture(era);
    const touch = width <= 390;
    const context = await browser.newContext({
      viewport: { width, height }, hasTouch: touch, isMobile: touch, reducedMotion: 'reduce',
      serviceWorkers: 'block', storageState: { cookies: [], origins: [{ origin, localStorage: [
        { name: 'cookie-consent', value: 'essential' }, { name: key, value: JSON.stringify(cm.trimCareer(start)) },
      ] }] },
    });
    const page = await context.newPage();
    const errors = [];
    const tag = [engine.name(), era, width].join('-');
    page.on('pageerror', e => errors.push(e.message));
    const press = el => touch ? el.tap() : el.click();
    const panel = page.locator('[data-cm-kick-orders]');
    const role = panel.getByLabel('Set piece to rank', { exact: true });
    const slots = panel.locator('label select');
    const read = () => page.evaluate(k => JSON.parse(localStorage.getItem(k)), key);
    const snap = async suffix => {
      if (process.env.SHOTS) await page.screenshot({ scale: 'css', path: join(process.env.SHOTS, tag + '-' + suffix + '.png') });
    };
    const open = async () => {
      await page.goto(origin + '/club-manager');
      await press(page.getByTestId('cm-slot-1').getByRole('button', { name: 'Resume Career', exact: true }));
      await press(page.getByRole('tab', { name: 'Tactics', exact: true }));
      await press(page.locator('[data-cm-tile-btn="setpieces"]'));
      await panel.waitFor();
      await panel.evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
    };
    try {
      await context.route('**/*', route => new URL(route.request().url()).origin === origin && route.request().method() === 'GET'
        ? route.continue() : route.abort());
      await open();
      const old = await read();
      const starters = old.xiIds.filter(id => old.squad.some(p => p.id === id && p.position !== 'GK' && cm.isAvailable(p)));
      const [a, b, c] = starters.slice(-3);
      const pick = async (i, id) => {
        await slots.nth(i).selectOption({ value: id });
        assert.equal(await panel.getByRole('alert').count(), 0);
      };
      await pick(0, a);
      await pick(1, b);
      await pick(2, c);
      await pick(1, c);
      const longFreeKicks = [a, c, b];
      const orders = { longFreeKicks };
      assert.deepEqual((await read()).setPieces.kickOrders, orders);
      assert.ok((await panel.getByRole('status').innerText()).includes(old.squad.find(p => p.id === a).name));
      await panel.evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
      assert.ok(await panel.evaluate(el => el.scrollWidth <= el.clientWidth + 1 &&
        [...el.querySelectorAll('select')].every(s => s.getBoundingClientRect().height >= 44)));
      await snap('ranked');
      for (const job of ['freeKicks', 'penalties', 'cornersLeft', 'cornersRight']) {
        await role.selectOption(job);
        const primary = old.setPieces[job];
        const choices = await slots.first().locator('option').evaluateAll(opts => opts.map(o => o.value));
        assert.ok(!choices.includes(primary));
        assert.ok(!old.squad.some(p => p.position === 'GK' && choices.includes(p.id)));
        const [first, second] = starters.filter(id => id !== primary);
        await pick(0, first);
        await pick(1, second);
        await pick(0, second);
        orders[job] = [second, first];
        assert.deepEqual((await read()).setPieces.kickOrders, orders);
      }
      await open();
      const resumed = await read();
      assert.deepEqual(resumed.setPieces.kickOrders, orders);
      assert.deepEqual(resumed.xiIds, old.xiIds);
      assert.equal(resumed.week, old.week);
      assert.equal(resumed.budget, old.budget);
      assert.deepEqual(await slots.evaluateAll(els => els.map(e => e.value)), longFreeKicks);
      await pick(0, '');
      assert.deepEqual((await read()).setPieces.kickOrders.longFreeKicks, [c, b]);
      await press(page.locator('[data-cm-sp-auto]'));
      assert.ok(!(await read()).setPieces.kickOrders);
      assert.deepEqual(errors, []);
      console.log(tag, 'all five orders saved, swapped, reopened, promoted and cleared');
    } catch (err) {
      await snap('failed');
      console.error(tag, errors, await panel.innerText({ timeout: 300 }).catch(() => 'panel closed'));
      throw err;
    } finally { await context.close(); }
  }
} finally { await browser.close(); }
