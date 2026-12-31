// PORT=4173 node scripts/qa/clubManagerNationalDepth.mjs [--webkit]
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
    const base = { ...cm.startCareer('Everton'), startYear: year - 1,
      nationJob: { nation, since: 1, played: 0, won: 0, lastResult: null, lastYear: null } };
    return JSON.stringify(cm.trimCareer(base));
  } finally { Math.random = random; }
}

const browser = await engine.launch(engine === webkit && process.env.WEBKIT_PATH
  ? { executablePath: process.env.WEBKIT_PATH } : {});
try {
  const scenarios = [
    ['Wales', 328, 2028, '3 more goalkeepers and 2 more outfield players'],
    ['Ivory Coast', 320, 2028, '1 more goalkeeper'],
    ['Bosnia & Herzegovina', 1300, 2028, '1 more outfield player'],
    ['Ireland', 360, 2030, 'at least 1 dual-national prospect'],
    ['Turkey', 328, 2028, null],
  ];
  for (const [nation, width, year, hint] of scenarios) {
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
      if (process.env.SHOTS) await page.screenshot({ path: join(process.env.SHOTS, 'depth-' + nation.split(' ')[0] + '-' + label + '-' + width + '.png') });
    };
    const read = async () => cm.loadCareer(await page.evaluate(k => localStorage.getItem(k), key));
    const resume = async () => {
      await page.goto(origin + '/club-manager');
      await press(page.getByTestId('cm-slot-1').getByRole('button', { name: 'Resume Career', exact: true }));
      await page.getByTestId('cm-show-slots').waitFor();
      await press(page.getByRole('button', { name: new RegExp('Manager.*' + nation + ' manager', 'i') }));
      await press(page.getByRole('button', { name: /^(Pick|Edit) national starting XI$/ }));
      await page.locator('[data-cm-national-xi]').waitFor();
    };
    try {
      await resume();
      const depth = page.getByLabel('National squad depth', { exact: true });
      const saveXI = page.getByRole('button', { name: 'Save starting XI', exact: true });
      const shirts = page.getByLabel(/National shirt/);
      const details = page.locator('[data-cm-national-player-detail]');
      const checkHint = async () => {
        if (hint) {
          await depth.waitFor();
          assert.ok((await depth.innerText()).includes(hint), await depth.innerText());
        } else assert.equal(await depth.count(), 0);
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1));
      };
      await checkHint();
      assert.equal(await checkPickers(shirts), 11);
      assert.ok(await shirts.evaluateAll(list => list.every(el =>
        el.parentElement.scrollWidth <= el.parentElement.clientWidth + 1)));
      assert.equal(await saveXI.isEnabled(), nation !== 'Wales');
      await page.locator('[data-cm-national-xi] h3').evaluate(el => el.scrollIntoView({ block: 'start', behavior: 'instant' }));
      await snap('lineup');
      const before = await read();
      if (nation === 'Ivory Coast' || nation === 'Bosnia & Herzegovina') {
        await press(saveXI);
        await page.getByText('Lineup saved for ' + year + '.', { exact: true }).waitFor();
      }
      await press(page.getByRole('button', { name: 'Pick national call-ups', exact: true }));
      const confirm = page.getByRole('button', { name: 'Save national squad', exact: true });
      await confirm.waitFor();
      await checkHint();
      assert.equal(await confirm.isEnabled(), nation === 'Turkey');
      if (nation === 'Ireland' || nation === 'Turkey') {
        const box = page.locator('[data-cm-national-prospects]');
        await press(box.locator('summary'));
        if (nation === 'Turkey') await box.getByLabel(/Make room for/).selectOption({ index: 1 });
        const chosen = await box.getByLabel('Dual-national prospect').inputValue();
        await press(box.getByRole('button', { name: 'Add to squad' }));
        assert.equal(await depth.count(), 0);
        await press(confirm);
        await page.getByText('Squad saved for ' + year + '.', { exact: true }).waitFor();
        const already = await shirts.evaluateAll((items, key) => items.findIndex(el => el.value === key), chosen);
        if (already < 0) {
          const prospect = cm.nationalPool(await read()).find(p => p.key === chosen);
          const i = cm.FORMATIONS[0].slots.findIndex(slot => slot.allowed.includes(prospect.position));
          await shirts.nth(i > 0 ? i : 6).selectOption({ value: chosen });
        }
        await press(saveXI);
        await page.getByText('Lineup saved for ' + year + '.', { exact: true }).waitFor();
      } else {
        await press(page.getByRole('button', { name: 'Suggest squad' }));
        assert.equal(await confirm.isEnabled(), false);
        await press(page.getByRole('button', { name: '← Starting XI' }));
      }
      await resume();
      const after = await read();
      assert.deepEqual(after.xiIds, before.xiIds);
      assert.equal(after.nationalCommitments, undefined);
      if (nation === 'Ireland' || nation === 'Turkey') {
        assert.equal(after.nationJob.squad.keys.length, 26);
        assert.equal(await depth.count(), 0);
        const detail = details.filter({ hasText: 'Generated' });
        await detail.waitFor();
        await detail.evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
        assert.equal(await details.count(), 11);
        assert.ok(await details.evaluateAll(items => items.every(el => el.innerText && el.scrollWidth <= el.clientWidth + 1)));
        await snap('details');
      } else {
        await checkHint();
        assert.equal(after.nationJob.squad, undefined);
        if (nation === 'Wales') assert.equal(after.nationJob.xi, undefined);
        else assert.equal(cm.selectedNationalXI(after, year).xi.length, 11);
      }
      assert.deepEqual(errors, []);
      console.log(engine.name(), nation, year, width, hint ?? 'full pool', 'confirmed on reload');
    } catch (error) {
      console.error((await page.locator('body').innerText()).slice(0, 1100));
      await snap('error').catch(() => {});
      throw error;
    } finally { await context.close(); }
  }
} finally { await browser.close(); }
