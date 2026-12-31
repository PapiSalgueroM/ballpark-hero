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
    export { gradeFit } from './src/lib/positionFit';
    export { keyedRng } from './src/lib/keyedRng';
  ` },
  platform: 'node', format: 'esm', bundle: true, write: false,
});
const cm = await import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64'));
const key = cm.SAVE_KEY;
const origin = 'http://127.0.0.1:' + Number(process.env.PORT || 4173);
const engine = process.argv.includes('--webkit') ? webkit : chromium;

function fixture(year, formation, nation, opponent) {
  const random = Math.random;
  try {
    Math.random = cm.keyedRng('Everton dual-national intake ' + year);
    const base = { ...cm.startCareer('Everton'), startYear: year - 1,
      nationJob: { nation, since: 1, played: 0, won: 0, lastResult: null, lastYear: null } };
    const { eligible, prospects } = cm.nationalAvailability(base);
    const target = prospects.find(p => [p.origin.parent, p.origin.birth].includes(opponent));
    if (nation === 'Turkey') {
      assert.ok(eligible.some(p => p.name === 'Arda Güler'));
      assert.ok(eligible.some(p => p.name === 'Kenan Yıldız'));
    }
    const eleven = cm.defaultNationalXI(formation, eligible);
    const keys = cm.defaultNationalSquad(eligible, eleven);
    const held = cm.setNationalXI(cm.setNationalSquad(base, { year, keys }), { year, formation, keys: eleven });
    const out = eligible.find(p => !eleven.includes(p.key) && keys.includes(p.key) && p.position !== 'GK');
    const save = JSON.stringify(cm.trimCareer(held));
    return { save, target, out, eleven, squad: keys.map(k => k === out.key ? target.key : k), club: held.xiIds };
  } finally { Math.random = random; }
}

const browser = await engine.launch(engine === webkit && process.env.WEBKIT_PATH
  ? { executablePath: process.env.WEBKIT_PATH } : {});
try {
  const scenarios = process.argv.includes('--turkey') ? [[360, 2028, 1, 'Turkey', 'Germany']]
    : [[328, 2028, 1, 'England', 'Ireland'], [1300, 2030, 2, 'England', 'Ireland']];
  for (const [width, year, formation, nation, opponent] of scenarios) {
    const { save, target, out, eleven, squad, club } = fixture(year, formation, nation, opponent);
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
      if (process.env.SHOTS) await page.screenshot({ path: join(process.env.SHOTS, 'prospect-' + label + '-' + width + '.png') });
    };
    const read = async () => cm.loadCareer(await page.evaluate(k => localStorage.getItem(k), key));
    const resume = async () => {
      await page.goto(origin + '/club-manager');
      await press(page.getByTestId('cm-slot-1').getByRole('button', { name: 'Resume Career', exact: true }));
      await page.getByTestId('cm-show-slots').waitFor();
      await press(page.getByRole('button', { name: new RegExp('Manager.*' + nation + ' manager', 'i') }));
      await press(page.getByRole('button', { name: 'Edit national starting XI', exact: true }));
      await page.locator('[data-cm-national-xi]').waitFor();
    };
    try {
      await resume();
      await press(page.getByRole('button', { name: 'Edit national call-ups', exact: true }));
      const box = page.locator('[data-cm-national-prospects]');
      const summary = box.locator('summary');
      await press(summary);
      const recruit = box.getByLabel('Dual-national prospect');
      await recruit.selectOption({ value: target.key });
      await box.getByText('Born in ' + target.origin.birth + ' · Parent from ' + target.origin.parent, { exact: false }).waitFor();
      const outgoing = box.getByLabel(/Make room for/);
      const invite = box.getByRole('button', { name: 'Add to squad' });
      assert.equal(await invite.isEnabled(), false);
      const options = await outgoing.locator('option').evaluateAll(items => items.map(o => o.value));
      assert.equal(options.length, 14);
      assert.equal(options.some(k => eleven.includes(k)), false);
      assert.equal(await checkPickers(box.locator('select')), 2);
      await outgoing.selectOption({ value: out.key });
      for (const el of [summary, recruit, outgoing, invite]) {
        const size = await el.boundingBox();
        assert.ok(size.width >= 44 && size.height >= 44, JSON.stringify(size));
      }
      await box.evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1));
      await snap('selected');
      await press(invite);
      await box.getByText(/In your squad/).waitFor();
      assert.ok(!(await read()).nationJob.squad.keys.includes(target.key));
      await press(page.getByRole('button', { name: 'Save national squad', exact: true }));
      await page.getByText('Squad saved for ' + year + '.', { exact: true }).waitFor();
      await resume();
      assert.equal(await checkPickers(page.locator('[data-cm-national-xi] select')), 12);
      const bench = await read();
      assert.deepEqual(bench.nationJob.xi, { year, keys: eleven, formation });
      assert.deepEqual(bench.nationJob.squad, { year, keys: squad });
      assert.equal(bench.nationalCommitments, undefined);
      const other = { ...bench, nationJob: { ...bench.nationJob, nation: opponent, squad: undefined, xi: undefined } };
      assert.deepEqual(cm.nationalAvailability(other).prospects.find(p => p.key === target.key), target);
      assert.equal(cm.startNextSeason(bench).nationalCommitments, undefined);
      const shirts = page.getByLabel(/National shirt/);
      const slots = cm.FORMATIONS[formation].slots;
      const index = slots.findIndex(slot => ['natural', 'family'].includes(cm.gradeFit([target.position], slot.allowed)));
      assert.ok(index > 0);
      const mismatch = slots.findIndex(slot => cm.gradeFit([target.position], slot.allowed) === 'wrong');
      assert.ok(mismatch > 0);
      const warning = page.getByText(/Out of position · loses/);
      assert.equal(await warning.count(), 0);
      await shirts.nth(mismatch).selectOption({ value: target.key });
      await warning.waitFor();
      await shirts.nth(mismatch).selectOption({ value: eleven[mismatch] });
      await shirts.nth(index).selectOption({ value: target.key });
      assert.equal(await warning.count(), 0);
      await press(page.getByRole('button', { name: 'Save starting XI', exact: true }));
      await page.getByText('Lineup saved for ' + year + '.', { exact: true }).waitFor();
      await resume();
      const expected = eleven.map((key, i) => i === index ? target.key : key);
      assert.deepEqual(await shirts.evaluateAll(items => items.map(el => el.value)), expected);
      const after = await read();
      assert.deepEqual(after.xiIds, club);
      assert.deepEqual(after.nationJob.xi.keys, expected);
      assert.deepEqual(after.nationJob.squad.keys, squad);
      assert.equal(after.nationalCommitments, undefined);
      const result = cm.startNextSeason(after);
      assert.deepEqual(result.nationalCommitments, [{ key: target.key, year, stage: 'qualifying', nation }]);
      assert.deepEqual(result.nationCampaign.committed, [target.name]);
      const reopened = cm.loadCareer(JSON.stringify(cm.trimCareer(result)));
      assert.deepEqual(reopened.nationalCommitments, result.nationalCommitments);
      assert.equal(cm.nationalAvailability({ ...other, nationalCommitments: reopened.nationalCommitments })
        .prospects.some(p => p.key === target.key), false);
      await shirts.nth(index).evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
      await snap('saved');
      assert.deepEqual(errors, []);
      console.log(engine.name(), width, year, cm.FORMATIONS[formation].name, '25 retained, reserve unbound, reload, start, one commitment, second team excluded');
    } catch (error) {
      console.error((await page.locator('body').innerText()).slice(0, 1100));
      await snap('error').catch(() => {});
      throw error;
    } finally { await context.close(); }
  }
} finally { await browser.close(); }
