// Generate temporary saves with LOAN_FIXTURES set when running clubManagerLoanExtension.mjs.
// Only a local build and disposable browser profiles are used here.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { chromium, webkit } from '../lib/playwrightLoader.mjs';

const engine = process.argv.includes('--webkit') ? webkit : chromium;
const source = 'http://127.0.0.1:' + Number(process.env.PORT || 4173);
const origin = 'https://loan-test.invalid';
const browser = await engine.launch({
  ...(engine === webkit && process.env.WEBKIT_PATH && { executablePath: process.env.WEBKIT_PATH }),
});
async function test(era, width, height, contracts = false) {
  const mobile = width < 600;
  const context = await browser.newContext({ viewport: { width, height }, isMobile: mobile, hasTouch: mobile,
    serviceWorkers: 'block', reducedMotion: 'reduce', timezoneId: 'America/New_York' });
  const { key, save, fee, name } = JSON.parse(readFileSync(join(process.env.LOAN_FIXTURES, era + '.json'), 'utf8'));
  const initial = JSON.parse(save);
  const errors = [];
  await context.routeWebSocket('**/*', socket => socket.close());
  await context.route('**/*', async route => {
    const req = route.request();
    const { origin: host, pathname } = new URL(req.url());
    if (host !== origin || req.method() !== 'GET' ||
        !(pathname === '/club-manager' || /^\/assets\/[\w.-]+\.(?:css|js|woff2?)$/.test(pathname))) return route.abort();
    const response = await fetch(source + pathname, { redirect: 'error' });
    assert.ok(response.ok);
    await route.fulfill({ body: Buffer.from(await response.arrayBuffer()), contentType: response.headers.get('content-type') });
  });
  await context.addInitScript(({ key, save }) => {
    if (localStorage.getItem('seeded')) return;
    localStorage.setItem('cookie-consent', 'essential');
    localStorage.setItem(key, save);
    localStorage.setItem('seeded', '1');
  }, { key, save });
  const page = await context.newPage();
  page.setDefaultTimeout(30000);
  page.on('pageerror', error => errors.push(error.message));
  const button = name => page.getByRole('button', { name, exact: typeof name === 'string' });
  const click = async element => {
    await element.waitFor();
    await element.evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
    if (mobile) await element.tap();
    else await element.click();
  };
  const panel = page.getByRole('region', { name: 'Loan extensions' });
  const read = () => page.evaluate(key => JSON.parse(localStorage.getItem(key)), key);
  const shot = async label => {
    if (process.env.SHOTS) await page.screenshot({ scale: 'css',
      path: join(process.env.SHOTS, [contracts ? 'contract' : 'loan', era, engine.name(), width, label].join('-') + '.png') });
  };
  const resume = async () => {
    await page.goto(origin + '/club-manager', { waitUntil: 'domcontentloaded' });
    await click(page.getByTestId('cm-slot-1').getByRole('button', { name: 'Resume Career', exact: true }));
    await page.locator('[data-cm-hub-tiles]').waitFor();
  };
  const open = async () => {
    await resume();
    await click(page.getByRole('tab', { name: 'Market', exact: true }));
    await panel.waitFor();
    if (!mobile) await click(button(/^Sell( \d+)?$/).first());
    await panel.waitFor();
    assert.ok((await panel.innerText()).includes(name));
  };
  async function reviewContract() {
    const calendar = page.locator('[data-cm-contract-calendar]');
    const enter = async () => {
      await resume();
      const backup = page.getByRole('region', { name: 'Your kept aside save' });
      if (await backup.isVisible()) {
        const before = await read();
        await click(backup.getByRole('button', { name: 'Leave it aside' }));
        await backup.waitFor({ state: 'hidden' });
        assert.deepEqual(await read(), before);
        console.log(engine.name(), era, 'kept backup aside, current slot unchanged');
      }
      await click(page.getByRole('tab', { name: 'Squad', exact: true }));
      await click(button(/Contracts · Renew/));
      await click(button(/^Contract calendar/));
      await calendar.getByRole('searchbox').waitFor();
    };
    const owned = initial.squad.filter(p => !p.onLoan);
    const player = era === 'now'
      ? owned.filter(p => p.openingContract?.status === 'undisclosed')[5]
      : owned.filter(p => p.contractYears === 1).sort((a, b) => b.rating - a.rating)[3];
    assert.ok(player, era);
    const search = player.name.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
    const focus = async () => {
      await calendar.getByRole('searchbox').fill(search);
      const row = calendar.getByRole('listitem');
      assert.equal(await row.count(), 1);
      await calendar.evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
      assert.ok(await calendar.evaluate(el => el.scrollWidth <= el.clientWidth + 1 &&
        document.documentElement.scrollWidth <= innerWidth + 1));
      await shot(await menu.inputValue() === 'null' ? 'undisclosed' : 'calendar-' + await menu.inputValue());
      await click(button('Review ' + player.name));
      await page.waitForFunction(id => document.activeElement?.id === 'cm-deal-' + id, player.id);
      const target = page.locator('[id="cm-deal-' + player.id + '"]');
      assert.ok(await target.evaluate(el => {
        const box = el.getBoundingClientRect();
        return box.top < innerHeight && box.bottom > 0 && box.right <= innerWidth + 1 && box.left >= -1;
      }));
      return target;
    };
    await enter();
    assert.equal(await calendar.getByText(name, { exact: true }).count(), 0);
    const year = initial.startYear + initial.season - 1;
    const menu = calendar.getByRole('combobox');
    await menu.selectOption(era === 'now' ? 'null' : String(year + 1));
    const terms = await focus();
    const before = await read();
    assert.equal(before.budget, initial.budget);
    assert.equal(await terms.getAttribute(era === 'now' ? 'data-cm-unpublished-deal' : 'data-cm-final-year'), player.id);
    const renew = terms.getByRole('button', { name: /^Renew ·/ });
    assert.ok(await renew.evaluate(el => {
      const box = el.getBoundingClientRect();
      return box.top >= 0 && box.bottom <= innerHeight && el.contains(document.elementFromPoint(
        box.x + box.width / 2, box.y + box.height / 2));
    }), 'the actual renewal action must be visible and unobstructed after Review');
    if (mobile) await renew.tap();
    else await renew.click();
    await page.waitForFunction(({ key, id }) => JSON.parse(localStorage.getItem(key)).squad
      .some(p => p.id === id && p.contractYears > 1), { key, id: player.id });
    const after = await read();
    assert.ok(after.budget < initial.budget);
    const years = after.squad.find(p => p.id === player.id).contractYears;
    assert.equal(await calendar.getByRole('listitem').count(), 0);
    await enter();
    await menu.selectOption(String(year + years));
    const renewed = await focus();
    assert.equal(await renewed.getAttribute('data-cm-early-renewal'), player.id);
    assert.equal((await read()).budget, after.budget);
    assert.deepEqual(errors, []);
    console.log(engine.name(), era, width, height, player.name, year + years, initial.budget, after.budget, 'renewed and reopened');
  }
  try {
    if (contracts) return await reviewContract();
    await open();
    await click(button('Request extension'));
    await click(button('Cancel'));
    assert.equal((await read()).budget, initial.budget);
    await click(button('Request extension'));
    await button(/^Confirm · /).waitFor();
    await panel.evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
    assert.ok(await panel.evaluate(el => el.scrollWidth <= el.clientWidth + 1 &&
      document.documentElement.scrollWidth <= innerWidth + 1));
    await shot('review');
    await click(button(/^Confirm · /));
    await panel.getByRole('status').waitFor();
    await page.waitForFunction(key => JSON.parse(localStorage.getItem(key))?.loanExtensions?.length === 1, key);
    await open();
    assert.match(await panel.innerText(), /Extended through season 2/);
    assert.equal(await panel.getByRole('button').count(), 0);
    const saved = await read();
    assert.equal(saved.loanExtensions.length, 1);
    assert.equal(saved.loanExtensions[0].fee, fee);
    assert.equal(saved.budget, Math.round((initial.budget - fee) * 1e8) / 1e8);
    assert.equal(saved.squad.filter(p => p.name === name && p.onLoan).length, 1);
    await panel.evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
    await shot('reloaded');
    assert.deepEqual(errors, []);
    console.log(engine.name(), era, width, height, name, initial.budget, saved.budget, 'cancel, confirm, reload passed');
  } catch (error) {
    console.error((await page.locator('body').innerText()).slice(0, 350), errors);
    await shot('failure');
    throw error;
  } finally {
    await context.close();
  }
}
try {
  await test('now', 328, 554);
  await test('era2015', 1300, 609);
  if (process.argv.includes('--contracts')) {
    await test('now', 328, 554, true);
    await test('era2015', 1300, 609, true);
    await test('era2010', 375, 700, true);
    await test('era2005', 1080, 758, true);
    await test('era2020', 320, 568, true);
  }
} finally {
  await browser.close();
}
