// Check two saves with the same opening clubs and different odds rules against
// a local preview. The inputs and expected results come from the prior engine.
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { chromium } from '../lib/playwrightLoader.mjs';

const origin = 'http://127.0.0.1:' + Number(process.env.PORT || 4173);
const opening = {
  version: 'soccer-ps-clubs-2026-v1', mode: 'daily', date: '2026-11-03', seed: 1116667772,
  actions: [
    ['vitinho', 'RB'], ['pau torres', 'RCB'], ['andre onana', 'GK'], ['jean-philippe mateta', 'ST'],
    ['lionel messi', 'RW'], ['alessandro bastoni', 'LCB'], ['sebastian szymanski', 'RCM'],
    ['romain faivre', 'CM'], ['murillo', 'LB'], ['nico williams', 'LW'],
  ].map(([playerId, slot]) => ({ type: 'pick', playerId, slot })),
  revealed: 0, completionRecorded: false,
};
const keys = 'dukb-soccer-perfect-season-' + opening.version + '-';
const daily = { ...opening, actions: [] };
const unlimited = { ...opening, mode: 'unlimited', date: null, oddsRule: 'opening-draw' };
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined, timeout: 150000 });
try {
  for (const width of [360, 1366]) {
    const mobile = width < 500;
    const context = await browser.newContext({ viewport: { width, height: 860 }, hasTouch: mobile,
      reducedMotion: mobile ? 'reduce' : 'no-preference', serviceWorkers: 'block' });
    await context.route('**/*', route => new URL(route.request().url()).origin === origin && route.request().method() === 'GET'
      ? route.continue() : route.abort());
    await context.addInitScript(({ keys, daily, unlimited }) => {
      if (sessionStorage.getItem('started')) return;
      sessionStorage.setItem('started', '1');
      localStorage.setItem('cookie-consent', 'essential');
      localStorage.setItem('rules-gate-seen:/soccer-perfect-season', '1');
      localStorage.setItem(keys + 'daily', JSON.stringify(daily));
      localStorage.setItem(keys + 'unlimited', JSON.stringify(unlimited));
    }, { keys, daily, unlimited });
    const page = await context.newPage();
    page.setDefaultTimeout(45000);
    const errors = [];
    page.on('pageerror', error => errors.push(String(error)));
    const press = locator => mobile ? locator.tap() : locator.click();
    const action = name => page.locator('[data-soccer-ps-action="' + name + '"]');
    const pick = async ({ playerId, slot }) => {
      await press(page.locator('[data-soccer-ps-offer="' + playerId + '"]'));
      await press(page.locator('[data-soccer-ps-slot="' + slot + '"]'));
    };
    const raw = mode => page.evaluate(key => localStorage.getItem(key), keys + mode);
    const checkWidth = async () => assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
    const shot = async label => {
      if (process.env.SHOTS) await page.screenshot({ path: join(process.env.SHOTS, 'ps-' + label + '-' + width + '.png') });
    };
    try {
      await page.goto(origin + '/soccer-perfect-season', { waitUntil: 'domcontentloaded' });
      const saved = {};
      for (const [mode, wins, points, score, swapped] of [['daily', 35, 105, 92, 99], ['unlimited', 38, 114, 100, 114]]) {
        await press(action('resume-' + mode));
        if (mode === 'daily') {
          for (const player of opening.actions) await pick(player);
          assert.deepEqual(JSON.parse(await raw(mode)), opening);
          assert.deepEqual(JSON.parse(await raw('unlimited')), unlimited);
        }
        const club = page.locator('[data-soccer-ps-club]');
        assert.equal(await club.innerText(), 'VfL Wolfsburg');
        await press(action('reroll'));
        assert.equal(await club.innerText(), 'VfB Stuttgart');
        assert.match(await action('reroll').innerText(), /1 left/);
        await checkWidth();
        await shot(mode + '-pick');
        await pick({ playerId: 'angelo stiller', slot: 'LCM' });
        await press(action('next-match'));
        assert.equal(JSON.parse(await raw(mode)).revealed, 1);
        await page.reload({ waitUntil: 'domcontentloaded' });
        await press(action('resume-' + mode));
        await page.locator('[data-soccer-ps-record][data-played="1"]').waitFor();
        await press(action('finish-season'));
        await page.locator('[data-soccer-ps="done"]').waitFor();
        const record = page.locator('[data-soccer-ps-record]');
        for (const [field, value] of Object.entries({ wins, draws: 0, losses: 38 - wins, points, score, played: 38 })) {
          assert.equal(await record.getAttribute('data-' + field), String(value));
        }
        const results = page.locator('ol[aria-label="Match results"] li');
        const sequence = mode === 'daily' ? 'WWWWWLWWWWWWWWWWWWWWWLLWWWWWWWWWWWWWWW' : 'W'.repeat(38);
        assert.equal((await results.allTextContents()).join(''), sequence);
        saved[mode] = await raw(mode);
        assert.equal(JSON.parse(saved[mode]).completionRecorded, true);
        await press(page.getByText('Try a different draft pick', { exact: true }));
        await page.locator('select').filter({ has: page.locator('option[value="ST:eddie nketiah"]') }).selectOption('ST:eddie nketiah');
        const review = await page.locator('[data-soccer-swap-result]').innerText();
        assert.match(review, new RegExp('With this pick.*' + swapped + ' points'));
        assert.match(review, new RegExp('Recorded XI.*' + points + ' points'));
        await checkWidth();
        await shot(mode + '-comparison');
        await press(action('back-menu'));
        for (const [slot, bytes] of Object.entries(saved)) assert.equal(await raw(slot), bytes);
      }
      await page.reload({ waitUntil: 'domcontentloaded' });
      await press(action('resume-daily'));
      await page.locator('[data-soccer-ps-record][data-wins="35"]').waitFor();
      for (const [slot, bytes] of Object.entries(saved)) assert.equal(await raw(slot), bytes);
      assert.deepEqual(errors, []);
      console.log(width, 'same draw, archived Daily 35 wins, Unlimited 38 wins, match reload, swaps and both saved records passed');
    } catch (error) {
      await shot('error');
      throw error;
    } finally { await context.close(); }
  }
} finally { await browser.close(); }
