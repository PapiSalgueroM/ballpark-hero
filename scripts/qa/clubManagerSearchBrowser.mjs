// Run with PORT pointing at a local Vite production preview. Uses a new
// career in an isolated context. No live saves, accounts or outbound calls.
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { createRequire } from 'node:module';
import { build } from 'esbuild';
import { chromium } from '../lib/playwrightLoader.mjs';

async function createFixture() {
  const folder = await mkdtemp(join(tmpdir(), 'cm-search-'));
  const outfile = join(folder, 'career.cjs');
  try {
    await build({
      stdin: { contents: `
        import { startCareer, marketForScreen, SAVE_KEY } from '@/lib/clubManager';
        const state = startCareer('Brentford');
        const market = marketForScreen(state);
        const target = market.filter(p => !p.generated && p.name.includes(' ') && p.price > 0)
          .sort((a, b) => b.rating - a.rating).find(p => market.filter(m => m.name.includes(p.name)).length === 1);
        state.freeAgents = ['West Test', 'East Test'].map(name => ({
          name, rating: 72, age: 26, since: 1, position: 'CM', generated: true, reason: 'unattached',
        }));
        module.exports = { key: SAVE_KEY, save: JSON.stringify(state), player: target.name };
      `, resolveDir: process.cwd() },
      bundle: true, platform: 'node', format: 'cjs', outfile, alias: { '@': resolve('src') }, logLevel: 'error',
    });
    return createRequire(import.meta.url)(outfile);
  } finally {
    await rm(folder, { recursive: true, force: true });
  }
}

const { key, save, player } = await createFixture();
const origin = 'http://127.0.0.1:' + Number(process.env.PORT || 4173);
const browser = await chromium.launch({ timeout: 180000 });
try {
  for (const width of [360, 1366]) {
    const touch = width === 360;
    const context = await browser.newContext({ viewport: { width, height: 820 }, serviceWorkers: 'block',
      hasTouch: touch, reducedMotion: touch ? 'reduce' : 'no-preference' });
    await context.route('**/*', r => new URL(r.request().url()).origin === origin && r.request().method() === 'GET'
      ? r.continue() : r.abort());
    await context.addInitScript(({ key, save }) => {
      localStorage.setItem('cookie-consent', 'essential');
      if (!localStorage.getItem(key)) localStorage.setItem(key, save);
    }, { key, save });
    const page = await context.newPage();
    page.setDefaultTimeout(90000);
    const errors = [];
    page.on('pageerror', err => errors.push(String(err)));
    const read = () => page.evaluate(k => localStorage.getItem(k), key);
    const button = name => page.getByRole('button', { name, exact: true });
    const checkLayout = async () => assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
    const squad = page.getByRole('searchbox', { name: 'Find a squad player' });
    const buy = page.getByRole('textbox', { name: 'Search player or club' });
    const free = page.getByRole('searchbox', { name: 'Find a free agent' });
    const openSquad = () => page.getByRole('tab', { name: 'Squad', exact: true }).click();
    const checkField = async (field, text) => {
      await field.waitFor();
      assert.equal(await field.inputValue(), text);
      assert.ok(await field.evaluate(el => document.activeElement === el), 'Search has keyboard focus');
      await page.waitForFunction(label => {
        const rect = document.querySelector('input[aria-label="' + label + '"]')?.getBoundingClientRect();
        return rect && rect.top >= 0 && rect.bottom <= innerHeight;
      }, await field.getAttribute('aria-label'));
      await checkLayout();
    };
    try {
      await page.goto(origin + '/club-manager', { waitUntil: 'domcontentloaded' });
      await page.getByTestId('cm-slot-1').getByRole('button', { name: 'Resume Career', exact: true }).click();
      await page.getByTestId('cm-show-slots').waitFor();
      await openSquad();
      await squad.fill(player);
      await button('View in Transfers (1)').waitFor();
      await checkLayout();
      const before = await read();
      await button('View in Transfers (1)').click();
      await checkField(buy, player);
      await button('Save ' + player).waitFor();
      console.log(width, 'Squad handed a real market player to Transfers');
      await page.getByRole('textbox', { name: /Maximum asking price/ }).fill('0');
      await page.getByText('0 results · 1 hidden by filters', { exact: true }).waitFor();
      await button('Clear filters').click();
      await checkField(buy, player);
      await button('Save ' + player).waitFor();
      const row = page.locator('[data-market-result]');
      assert.equal(await row.count(), 1);
      assert.equal(await row.locator('[data-market-name]').textContent(), player);
      assert.ok(await row.evaluate(el => {
        const name = el.querySelector('[data-market-name]');
        return name.scrollWidth <= name.clientWidth + 1 && el.scrollWidth <= el.clientWidth + 1 &&
          [...el.querySelectorAll('button')].every(button => button.offsetHeight >= 44 && button.offsetWidth >= 44);
      }), 'Full player name and 44px targets fit the market');
      if (process.env.SHOTS) await page.screenshot({ path: join(process.env.SHOTS, 'market-search-' + width + '.png') });
      await button('Clear search').click();
      await button('Next players').click();
      await page.getByText(/^51 to 100 of /).waitFor();
      await checkLayout();
      await buy.fill(player);
      await button('Save ' + player).waitFor();
      await button('Clear search').click();
      assert.ok(await button('Previous players').isDisabled());
      console.log(width, 'Hidden result, reset and second market page passed');
      await openSquad();
      await squad.fill('East Test');
      await button('View free agents (1)').click();
      await checkField(free, 'East Test');
      await page.getByText('1 of 2 free agents', { exact: true }).waitFor();
      assert.equal(await page.getByText('West Test', { exact: true }).count(), 0);
      assert.equal(await page.locator('[data-sign-index]').getAttribute('data-sign-index'), '1');
      assert.ok(before && (await read()) === before, 'Browsing preserved the complete save');
      assert.deepEqual(errors, []);
      console.log(width, 'Free agent retained source index, search left the save alone');
      await checkTactics(page, context, width, key, read, checkLayout);
      assert.deepEqual(errors, []);
    } catch (err) {
      console.error(width, (await page.locator('body').innerText()).slice(-1000), errors);
      if (process.env.SHOTS) await page.screenshot({ path: join(process.env.SHOTS, 'market-trouble-' + width + '.png') });
      throw err;
    } finally {
      await context.close();
    }
  }
} finally {
  await browser.close();
}

// The small viewport uses Chromium's touch input. The large viewport uses
// the mouse and Escape. Both must update real XI IDs on disk exactly once.
async function checkTactics(page, context, width, key, read, checkLayout) {
  const pitch = page.locator('[data-cm-pitch]');
  await page.getByRole('tab', { name: 'Tactics', exact: true }).click();
  await pitch.waitFor();
  await page.evaluate(() => document.fonts.ready);
  await pitch.evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
  const original = JSON.parse(await read());
  const ids = original.xiIds;
  assert.equal(ids.length, 11);
  const slot = i => page.locator('[data-cm-slot="' + i + '"]');
  const centre = async i => {
    const box = await slot(i).boundingBox();
    assert.ok(box);
    const point = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
    assert.equal(await page.evaluate(({ x, y }) =>
      document.elementFromPoint(x, y)?.closest('[data-cm-slot]')?.dataset.cmSlot, point), String(i));
    return point;
  };
  const session = width === 360 ? await context.newCDPSession(page) : null;
  async function drag(cancel) {
    await pitch.evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
    const from = await centre(1), to = await centre(2);
    if (session) {
      await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [from] });
      await session.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [to] });
    } else {
      await page.mouse.move(from.x, from.y);
      await page.mouse.down();
      await page.mouse.move(to.x, to.y, { steps: 5 });
    }
    const preview = page.locator('[data-cm-preview]');
    await preview.waitFor();
    const expected = await preview.getAttribute('data-cm-preview');
    assert.deepEqual(JSON.parse(await read()).xiIds, ids);
    if (session) {
      await session.send('Input.dispatchTouchEvent', { type: cancel ? 'touchCancel' : 'touchEnd', touchPoints: [] });
    } else {
      if (cancel) await page.keyboard.press('Escape');
      await page.mouse.up();
    }
    await preview.waitFor({ state: 'detached' });
    return expected;
  }
  await drag(true);
  assert.deepEqual(JSON.parse(await read()).xiIds, ids);
  assert.equal(await page.getByRole('dialog').count(), 0);
  const rating = await drag(false);
  assert.equal(await page.getByRole('dialog').count(), 0, 'A completed drag must leave Undo accessible');
  const undo = page.getByRole('button', { name: 'Undo lineup edit' });
  await undo.waitFor();
  const changed = ids.slice();
  [changed[1], changed[2]] = [ids[2], ids[1]];
  await page.waitForFunction(({ key, changed }) => JSON.stringify(JSON.parse(localStorage.getItem(key)).xiIds) === JSON.stringify(changed), { key, changed });
  assert.equal(await page.locator('[data-cm-xi-avg]').getAttribute('data-cm-xi-avg'), rating);
  await checkLayout();
  if (process.env.SHOTS) await page.screenshot({ path: join(process.env.SHOTS, 'tactics-' + width + '.png') });
  await undo.click();
  await page.getByText('Previous lineup restored.', { exact: true }).waitFor();
  assert.deepEqual(JSON.parse(await read()).xiIds, ids);
  const picker = page.getByRole('dialog');
  // A fresh pointer press after a drag must still open the position picker.
  if (session) await slot(1).tap();
  else await slot(1).click();
  await picker.getByText(/XI rating .*→/).first().waitFor();
  await page.keyboard.press('Escape');
  await picker.waitFor({ state: 'hidden' });
  assert.deepEqual(JSON.parse(await read()).xiIds, ids);
  await slot(1).press('Enter');
  await picker.getByText(/XI rating .*→/).first().waitFor();
  await checkLayout();
  await page.keyboard.press('Escape');
  await picker.waitFor({ state: 'hidden' });
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.getByTestId('cm-slot-1').waitFor();
  assert.deepEqual(JSON.parse(await read()).xiIds, ids);
  console.log(width, 'Cancelled drag, swapped two players, matched the preview, restored the XI, checked picker and reloaded');
}
