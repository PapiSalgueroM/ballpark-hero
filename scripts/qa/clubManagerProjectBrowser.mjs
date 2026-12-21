// PORT points to the built site. Only the initial manager is seeded.
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { build } from 'esbuild';
import { chromium } from '../lib/playwrightLoader.mjs';

async function preseason() {
  const temp = await mkdtemp(join(tmpdir(), 'cm-ownership-'));
  try {
    const outfile = join(temp, 'owner.cjs');
    await build({
      stdin: { resolveDir: process.cwd(), contents: `
        import { startCareer, ensureAcademy, SAVE_KEY } from '@/lib/clubManager';
        import { keyedRng } from '@/lib/keyedRng';
        const previous = Math.random;
        Math.random = keyedRng('vale-board');
        const c = startCareer('Manchester City');
        ensureAcademy(c);
        c.academy.facilities = 14;
        c.inSeasonRatings = true;
        c.budget = 130.57;
        Math.random = previous;
        module.exports = { key: SAVE_KEY, career: JSON.stringify(c) };
      ` },
      bundle: true, platform: 'node', format: 'cjs', outfile, alias: { '@': resolve('src') }, logLevel: 'error',
    });
    return createRequire(import.meta.url)(outfile);
  } finally { await rm(temp, { recursive: true, force: true }); }
}

const owner = await preseason();
const origin = 'http://127.0.0.1:' + Number(process.env.PORT || 4173);
const browser = await chromium.launch({ timeout: 180000 });
try {
  for (const width of [320, 360, 1366]) {
    const touch = width < 600, coaching = width === 360;
    const kind = coaching ? 'Development partnership' : 'East stand lease';
    const context = await browser.newContext({ viewport: { width, height: 840 }, hasTouch: touch, serviceWorkers: 'block' });
    await context.route('**/*', r => new URL(r.request().url()).origin === origin && r.request().method() === 'GET'
      ? r.continue() : r.abort());
    await context.addInitScript(({ key, career }) => {
      if (localStorage.getItem('fixture-seeded')) return;
      localStorage.setItem('cookie-consent', 'essential');
      localStorage.setItem(key, career);
      localStorage.setItem('fixture-seeded', '1');
    }, owner);
    const page = await context.newPage();
    page.setDefaultTimeout(90000);
    const errors = [];
    page.on('pageerror', err => errors.push(String(err)));
    const read = () => page.evaluate(key => JSON.parse(localStorage.getItem(key)), owner.key);
    const press = async element => {
      await element.waitFor();
      await element.evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
      if (touch) await element.tap(); else await element.press('Enter');
    };
    const button = name => page.getByRole('button', { name, exact: typeof name === 'string' });
    const open = title => press(page.locator('summary').filter({ hasText: title }));
    const tile = name => press(page.locator('[data-cm-hub-tiles]').getByRole('button', { name }));
    const finance = async () => {
      await page.goto(origin + '/club-manager', { waitUntil: 'domcontentloaded' });
      await press(page.getByTestId('cm-slot-1').getByRole('button', { name: 'Resume Career', exact: true }));
      await tile(/Finances/);
    };
    const project = page.locator('details[aria-label="Second club projects"]');
    const inspect = async label => {
      await project.evaluate(el => el.scrollIntoView({ block: 'start', behavior: 'instant' }));
      assert.ok(await project.evaluate(el => el.scrollWidth <= el.clientWidth + 1 &&
        [...el.querySelectorAll('button')].every(b => b.offsetHeight >= 44 && b.offsetWidth >= 44)));
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
      if (process.env.SHOTS) await page.screenshot({ path: join(process.env.SHOTS, 'project-' + label + '-' + width + '.png') });
    };
    try {
      await finance();
      await open('Buy a second club');
      await press(button(/^Buy Foundry Vale for/));
      await open('Four-season projects');
      await press(button('Review East stand lease'));
      await press(button('Cancel'));
      assert.equal((await read()).seniorClub.project, undefined);
      await press(button('Review ' + kind));
      await inspect('quote');
      await press(button('Confirm ' + kind));
      await project.getByText(/Year 1 of 4/).waitFor();
      if (coaching) {
        await open('Player development loan');
        const select = page.getByLabel('Choose a player', { exact: true });
        const initial = await select.inputValue();
        const options = await select.locator('option').evaluateAll(items => items.map(o => ({ id: o.value, label: o.textContent })));
        const high = options.find(o => / · (8[5-9]|9\d) OVR$/.test(o.label));
        assert.ok(high && high.id !== initial);
        assert.match(options.find(o => o.id === initial).label, / · ([1-7]\d|8[0-4]) OVR$/);
        await select.selectOption(high.id);
        await page.getByText(/at this rating he cannot earn the extra point/).waitFor();
        if (process.env.SHOTS) await page.screenshot({ path: join(process.env.SHOTS, 'project-limit-' + width + '.png') });
        assert.equal((await read()).seniorClub.assignment, undefined);
        await select.selectOption(initial);
        await press(button(/^Loan .* to Foundry Vale$/));
        await project.getByText(/ · 0 starts · 0 minutes/).waitFor();
      }
      const paid = await read();
      assert.equal(paid.budget, coaching ? 34.57 : 32.57);
      assert.equal(paid.seniorClub.balance, 11);
      assert.equal(paid.seniorClub.project.kind, coaching ? 'coaching' : 'stand');
      if (coaching) assert.ok(paid.loanedOut.some(l => l.player.id === paid.seniorClub.assignment.playerId));
      if (width !== 320) {
        await press(button('Club home'));
        await tile(/Manager/);
        await press(button(/Retire from management/));
        await page.getByText('Retire now?', { exact: true }).waitFor();
        await press(button('Keep managing'));
        await page.locator('[data-cm-retire-door]').waitFor();
        assert.deepEqual(await read(), paid);
        await press(button('Club home'));
        await tile(/Cups/);
        await open('International tournaments · Off');
        await press(page.getByRole('group', { name: 'International tournament plan' }).getByRole('button', { name: 'Balanced' }));
        await page.getByText('Tournament plan saved.').waitFor();
        assert.equal((await read()).cupSeries.plan, 'balanced');
      }
      await finance();
      await open('Foundry Vale boardroom');
      await open(kind + ' · Year 1 of 4');
      await inspect('saved');
      assert.equal(await project.getByRole('button').count(), 0);
      assert.deepEqual((await read()).seniorClub, paid.seniorClub);
      if (coaching) await project.getByText(paid.seniorClub.assignment.name, { exact: false }).waitFor();
      if (width !== 320) {
        await press(button('Club home'));
        await tile(/Cups/);
        await open('International tournaments · Balanced');
        const balanced = page.getByRole('group', { name: 'International tournament plan' }).getByRole('button', { name: 'Balanced' });
        assert.equal(await balanced.getAttribute('aria-pressed'), 'true');
        console.log(width, 'cancelled retirement without changing the save and resumed the tournament plan');
      }
      assert.deepEqual(errors, []);
      console.log(width, kind, 'cancelled quote, committed, verified both wallets and resumed without a second charge');
    } catch (error) {
      console.error(width, errors, (await page.locator('body').innerText()).slice(-1450));
      if (process.env.SHOTS) await page.screenshot({ path: join(process.env.SHOTS, 'project-error-' + width + '.png') });
      throw error;
    } finally { await context.close(); }
  }
} finally { await browser.close(); }
