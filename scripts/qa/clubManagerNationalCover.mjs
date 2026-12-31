// PORT=4173 node scripts/qa/clubManagerNationalCover.mjs [--webkit]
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

function fixture(year, formation) {
  const random = Math.random;
  try {
    Math.random = cm.keyedRng('Everton national cover ' + year);
    const base = { ...cm.startCareer('Everton'), startYear: year - 1,
      nationJob: { nation: 'England', since: 1, played: 0, won: 0, lastResult: null, lastYear: null } };
    const pool = cm.nationalPool(base);
    const keeper = pool.find(p => p.name === 'Jordan Pickford');
    const back = pool.find(p => p.name === 'Jarrad Branthwaite');
    const eleven = cm.defaultNationalXI(formation, pool);
    for (const [i, player] of [[0, keeper], [1, back]]) {
      const existing = eleven.indexOf(player.key);
      if (existing >= 0) eleven[existing] = eleven[i];
      eleven[i] = player.key;
    }
    const keys = cm.defaultNationalSquad(pool, eleven);
    const held = cm.setNationalXI(cm.setNationalSquad(base, { year, keys }), { year, formation, keys: eleven });
    const unavailable = { ...held, squad: held.squad.map(p => p.name === keeper.name ? { ...p, injuryWeeks: 1 }
      : p.name === back.name ? { ...p, injuryWeeks: 4 } : p) };
    const save = JSON.stringify(cm.trimCareer(unavailable));
    const missing = cm.nationalAvailability(cm.loadCareer(save)).injured;
    assert.ok([keeper, back].every(p => missing.some(m => m.key === p.key)));
    const backups = [keeper, back].map(p => pool.find(m => m.position === p.position && !keys.includes(m.key)));
    assert.ok(backups.every(Boolean));
    const swap = k => k === keeper.key ? backups[0].key : k === back.key ? backups[1].key : k;
    return { save, backups, expected: eleven.map(swap), squad: keys.map(swap), club: held.xiIds };
  } finally { Math.random = random; }
}

const browser = await engine.launch(engine === webkit && process.env.WEBKIT_PATH
  ? { executablePath: process.env.WEBKIT_PATH } : {});
try {
  for (const [width, year, formation] of [[328, 2028, 1], [1300, 2030, 2]]) {
    const { save, backups, expected, squad, club } = fixture(year, formation);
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
      if (process.env.SHOTS) await page.screenshot({ path: join(process.env.SHOTS, 'cover-' + label + '-' + width + '.png') });
    };
    const read = async () => cm.loadCareer(await page.evaluate(k => localStorage.getItem(k), key));
    const resume = async () => {
      await page.goto(origin + '/club-manager');
      await press(page.getByTestId('cm-slot-1').getByRole('button', { name: 'Resume Career', exact: true }));
      await page.getByTestId('cm-show-slots').waitFor();
      await press(page.getByRole('button', { name: /Manager.*England manager/i }));
      await press(page.getByRole('button', { name: 'Edit national starting XI', exact: true }));
      await page.locator('[data-cm-national-xi]').waitFor();
    };
    try {
      await resume();
      const cover = page.getByRole('group', { name: 'Injury replacements' });
      await cover.waitFor();
      const saveButton = cover.getByRole('button', { name: 'Confirm replacements' });
      assert.equal(await saveButton.isEnabled(), false);
      for (const [i, name] of ['Jordan Pickford', 'Jarrad Branthwaite'].entries()) {
        const select = cover.getByRole('combobox', { name: 'Replace ' + name });
        const size = await select.boundingBox();
        assert.ok(size.width >= 44 && size.height >= 44);
        assert.equal(await select.locator('option').evaluateAll(options => options.some(o => o.value === ''), null), true);
        assert.equal(await select.locator('option').evaluateAll((options, key) => options.some(o => o.value === key),
          backups[1 - i].key), false);
        await select.selectOption({ value: backups[i].key });
        assert.equal(await saveButton.isEnabled(), i === 1);
      }
      assert.equal(await checkPickers(cover.locator('select')), 2);
      await cover.evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1));
      await snap('selected');
      await press(saveButton);
      await cover.waitFor({ state: 'hidden' });
      await page.getByText('Replacements saved for ' + year + '.', { exact: true }).waitFor();
      assert.deepEqual((await read()).nationJob.squad, { year, keys: squad });
      await resume();
      assert.equal(await checkPickers(page.locator('[data-cm-national-xi] select')), 12);
      assert.equal(await cover.count(), 0);
      assert.deepEqual(await page.getByLabel(/National shirt/).evaluateAll(items => items.map(el => el.value)), expected);
      const after = await read();
      assert.deepEqual(after.nationJob.xi, { year, keys: expected, formation });
      assert.deepEqual(after.nationJob.squad, { year, keys: squad });
      assert.deepEqual(after.xiIds, club);
      const xi = cm.selectedNationalXI(after, year);
      assert.deepEqual(xi.xi.map(p => p.key), expected);
      const result = cm.startNextSeason(after);
      assert.deepEqual(result.nationCampaign.xi.players.map(p => p.name), xi.xi.map(p => p.name));
      assert.equal(result.nationCampaign.squad.length, 26);
      await page.locator('[data-cm-national-xi] h3').evaluate(el => el.scrollIntoView({ block: 'start', behavior: 'instant' }));
      await snap('saved');
      assert.deepEqual(errors, []);
      console.log(engine.name(), width, year, cm.FORMATIONS[formation].name, 'two replacements, 24 retained, XI and campaign matched');
    } catch (error) {
      console.error((await page.locator('body').innerText()).slice(0, 1100));
      await snap('error').catch(() => {});
      throw error;
    } finally { await context.close(); }
  }
} finally { await browser.close(); }
