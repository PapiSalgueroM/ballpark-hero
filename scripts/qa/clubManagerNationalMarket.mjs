// PORT=4173 node scripts/qa/clubManagerNationalMarket.mjs [--webkit]
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { build } from 'esbuild';
import { checkPickers } from './clubManagerNationalPickers.mjs';
import { chromium, webkit } from '../lib/playwrightLoader.mjs';

const { outputFiles } = await build({
  stdin: { resolveDir: process.cwd(), contents: `
    export * from './src/lib/clubManager';
    export * from './src/lib/clubManagerNationalXI';
    export { keyedRng } from './src/lib/keyedRng';
  ` },
  platform: 'node', format: 'esm', bundle: true, write: false,
});
const cm = await import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64'));
const key = cm.SAVE_KEY;
const origin = 'http://127.0.0.1:' + Number(process.env.PORT || 4173);
const engine = process.argv.includes('--webkit') ? webkit : chromium;

function fixture(nation, year) {
  const random = Math.random;
  try {
    Math.random = cm.keyedRng('national slot audit');
    const career = cm.startCareer('Everton');
    const state = {
      ...career, startYear: year - 1,
      manager: { name: 'Morgan Hall', nationality: nation, background: 'exPlayer', style: 'balanced' },
      careerStats: { ...career.careerStats, played: 200, wins: 130, draws: 40, losses: 30 },
      trophies: [1, 2, 3].map(season => ({ season, name: 'League', emoji: '🏆' })),
    };
    assert.equal(cm.nationOfferFor(state)?.nation, nation);
    return JSON.stringify(cm.trimCareer(state));
  } finally { Math.random = random; }
}

const browser = await engine.launch(engine === webkit && process.env.WEBKIT_PATH
  ? { executablePath: process.env.WEBKIT_PATH } : {});
try {
  for (const [nation, width, year, full] of [['Morocco', 320, 2028, false], ['Ireland', 360, 2030, true], ['England', 1300, 2028, true]]) {
    const save = fixture(nation, year);
    const touch = width < 600;
    const context = await browser.newContext({
      viewport: { width, height: touch ? 554 : 690 }, hasTouch: touch, isMobile: touch,
      serviceWorkers: 'block', reducedMotion: 'reduce',
      storageState: { cookies: [], origins: [{ origin, localStorage: [
        { name: 'cookie-consent', value: 'essential' }, { name: key, value: save },
      ] }] },
    });
    await context.routeWebSocket('**/*', ws => ws.close());
    await context.route('**/*', r => new URL(r.request().url()).origin === origin && r.request().method() === 'GET'
      ? r.continue() : r.abort());
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    const press = el => touch ? el.tap() : el.press('Enter');
    const snap = async label => {
      if (process.env.SHOTS) await page.screenshot({ path: join(process.env.SHOTS, 'market-' + nation.split(' ')[0] + '-' + label + '-' + width + '.png') });
    };
    const read = async () => cm.loadCareer(await page.evaluate(k => localStorage.getItem(k), key));
    const resume = async first => {
      await page.goto(origin + '/club-manager');
      await press(page.getByTestId('cm-slot-1').getByRole('button', { name: 'Resume Career', exact: true }));
      await page.getByTestId('cm-show-slots').waitFor();
      await press(page.getByRole('button', { name: first ? /Manager.*Your country is calling/i : new RegExp('Manager.*' + nation + ' manager', 'i') }));
      if (first) await press(page.getByRole('button', { name: '🌐 Take the ' + nation + ' job as well' }));
      await press(page.getByRole('button', { name: /^(Pick|Edit) national starting XI$/ }));
      await page.locator('[data-cm-national-xi]').waitFor();
    };
    const fits = async () => assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1));
    try {
      await resume(true);
      const before = await read();
      assert.equal(before.nationJob.marketCountries, 1);
      const shirts = page.getByLabel(/National shirt/);
      assert.equal(await checkPickers(shirts), 11);
      await fits();
      const pool = cm.nationalPool(before);
      const keeper = pool.find(p => p.generated && p.position === 'GK');
      const listing = cm.buildMarket(before).find(p => p.generated && p.name === keeper.name && p.club === keeper.club);
      assert.equal(listing?.nation, nation);
      await shirts.first().selectOption(keeper.key);
      const detail = page.locator('[data-cm-national-player-detail]').first();
      assert.equal(await detail.innerText(), 'Generated · ' + keeper.club);
      await press(page.getByRole('button', { name: 'Save starting XI' }));
      await page.getByText('Lineup saved for ' + year + '.', { exact: true }).waitFor();
      await press(page.getByRole('button', { name: 'Pick national call-ups', exact: true }));
      const search = page.getByRole('searchbox', { name: 'Search eligible players' });
      if (!full) {
        const status = page.getByText('24/26 called up · 1/3 goalkeepers', { exact: true });
        await status.waitFor();
        const bench = page.getByRole('checkbox', { checked: false }).first();
        assert.ok(await bench.isDisabled());
        await press(page.getByRole('button', { name: 'Suggest squad' }));
        await status.waitFor();
        const dual = page.locator('[data-cm-national-prospects]');
        await press(dual.locator('summary'));
        const add = dual.getByRole('button', { name: 'Add to squad' });
        assert.ok(await add.isDisabled());
        await dual.getByLabel(/Make room for/).selectOption({ index: 1 });
        await press(add);
        await status.waitFor();
        assert.ok(await bench.isDisabled());
        await press(dual.locator('summary'));
      }
      await search.fill(keeper.name);
      const row = page.getByRole('checkbox', { name: new RegExp(keeper.name + '.*Generated') });
      await row.waitFor();
      assert.ok(await row.isChecked());
      const confirm = page.getByRole('button', { name: 'Save national squad' });
      assert.equal(await confirm.isEnabled(), full);
      await fits();
      await row.evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
      await snap('callups');
      if (full) {
        await press(confirm);
        await page.getByText('Squad saved for ' + year + '.', { exact: true }).waitFor();
      } else {
        await press(page.getByRole('button', { name: '← Starting XI' }));
      }
      await resume(false);
      const after = await read();
      assert.equal(after.nationJob.marketCountries, 1);
      assert.equal(after.nationJob.squad?.keys.length, full ? 26 : undefined);
      assert.equal(cm.selectedNationalXI(after, year).xi[0].key, keeper.key);
      assert.deepEqual(after.xiIds, before.xiIds);
      assert.equal(after.nationalCommitments, undefined);
      assert.equal(await shirts.first().inputValue(), keeper.key);
      assert.equal(await detail.innerText(), 'Generated · ' + keeper.club);
      assert.ok(await shirts.evaluateAll(list => list.every(el => el.parentElement.scrollWidth <= el.parentElement.clientWidth + 1)));
      await detail.evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
      await fits();
      await snap('resumed');
      assert.deepEqual(errors, []);
      console.log(engine.name(), nation, year, width, keeper.name, keeper.club, 'market, job, XI, call-ups and reload passed');
    } catch (error) {
      console.error((await page.locator('body').innerText()).slice(0, 2000));
      await snap('error').catch(() => {});
      throw error;
    } finally { await context.close(); }
  }
} finally { await browser.close(); }
