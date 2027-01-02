// Check the shipped market fallback with external requests disabled.
// BUDGET_RECORDS also replays pool2026.json, pool2015.json and pool2007.json.
// Each is a saved response to the public market query, ordered as in fetchSquadPool.
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { chromium, webkit } from '../lib/playwrightLoader.mjs';

const engine = process.argv.includes('--webkit') ? webkit : chromium;
const source = 'http://127.0.0.1:' + Number(process.env.PORT || 4173);
const origin = 'https://shortlist-check.invalid';
const browser = await engine.launch({
  ...(engine === webkit && process.env.WEBKIT_PATH && { executablePath: process.env.WEBKIT_PATH }),
  timeout: 120000,
});
const files = new Map();
async function asset(path) {
  const response = await fetch(source + path, { redirect: 'error' });
  assert.ok(response.ok);
  return { body: Buffer.from(await response.arrayBuffer()), contentType: response.headers.get('content-type') };
}

const years = [2026, 2015, 2007];

async function markets({ page, button, visible, click }) {
  const formation = page.getByLabel('Choose formation');
  const list = page.locator('#budget-signing-picker');
  const rows = list.getByRole('button', { name: /^Preview signing/ });
  const slot = button(/^RW slot/);
  const search = page.getByRole('textbox', { name: /Search eligible/ });
  for (const year of years) {
    if (year !== 2026) await click(button(new RegExp(year + ' ')));
    await formation.waitFor();
    const selector = page.getByLabel('Choose player pool');
    const pools = year === 2026
      ? await selector.locator('option').evaluateAll(options => options.map(o => o.value))
      : ['all'];
    assert.equal(pools.length, year === 2026 ? 6 : 1);
    for (const pool of pools) {
      if (year === 2026) await selector.selectOption(pool);
      const totals = [];
      for (const shape of ['4-3-3', '4-2-3-1', '3-4-3']) {
        await formation.selectOption(shape);
        await click(button(/^GK slot/));
        await search.fill('keeper only');
        await click(slot);
        await visible(rows.first());
        assert.equal(await search.inputValue(), '');
        const stats = await list.getByRole('status').innerText();
        const eligible = Number(/of (\d+) eligible/.exec(stats)?.[1]);
        const wingers = rows.filter({ has: page.locator('strong', { hasText: /^RW$/ }) });
        assert.ok(eligible > 0 && await wingers.count() > 0, year + ' ' + pool + ' ' + shape);
        totals.push(eligible);
        if (year === 2015) {
          assert.equal(eligible, 72);
          await search.fill('Adama Traoré');
          assert.equal(await rows.count(), 1);
          assert.match(await rows.first().innerText(), /FC Barcelona/);
        }
        await click(wingers.first());
        await click(button('Confirm signing'));
        assert.ok(!(await slot.getAttribute('aria-label')).endsWith('empty'));
        await click(button('Reset'));
      }
      assert.equal(new Set(totals).size, 1);
      console.log(engine.name(), year, pool, 'eligible', totals[0], 'RW signed in all three formations');
    }
  }
}

async function run(width, height, records) {
  const mobile = width < 600;
  const context = await browser.newContext({ viewport: { width, height }, isMobile: mobile,
    hasTouch: mobile, serviceWorkers: 'block', locale: 'en-US', timezoneId: 'America/New_York' });
  const reads = [];
  const errors = [];
  await context.routeWebSocket('**/*', ws => ws.close());
  await context.route('**/*', async route => {
    const req = route.request();
    const { pathname, origin: host } = new URL(req.url());
    if (records && pathname === '/rest/v1/player_market_values') {
      const headers = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*',
        'Access-Control-Allow-Methods': 'GET, OPTIONS' };
      if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers });
      assert.equal(req.method(), 'GET');
      const query = new URL(req.url()).searchParams;
      const year = Number(/^eq\.(\d+)$/.exec(query.get('year'))?.[1]);
      assert.ok(years.includes(year));
      assert.equal(query.get('limit'), '1000');
      assert.equal(query.get('order'), 'market_value_usd.desc,player_name.asc');
      const json = JSON.parse(readFileSync(join(records, 'pool' + year + '.json'), 'utf8'));
      assert.equal(json.length, 1000);
      reads.push(year);
      return route.fulfill({ headers, json });
    }
    if (host !== origin || req.method() !== 'GET' ||
      !(pathname === '/budget-builder' || /^\/assets\/[\w.-]+\.(?:css|js|woff2?)$/.test(pathname))) return route.abort();
    if (!files.has(pathname)) files.set(pathname, asset(pathname));
    await route.fulfill(await files.get(pathname));
  });
  await context.addInitScript(() => localStorage.setItem('cookie-consent', 'essential'));
  const page = await context.newPage();
  page.on('pageerror', e => errors.push(e.message));
  page.setDefaultTimeout(25000);
  const button = name => page.getByRole('button', { name, exact: typeof name === 'string' }).first();
  const click = async locator => {
    await locator.waitFor();
    await locator.evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
    if (mobile) await locator.tap();
    else await locator.click();
  };
  // Measure without Playwright moving the page to reach a locator.
  const visible = async locator => {
    await locator.waitFor();
    await page.waitForFunction(node => {
      const rect = node.getBoundingClientRect();
      if (rect.top < 0 || rect.bottom > innerHeight) return false;
      return node.contains(document.elementFromPoint(rect.x + rect.width / 2, rect.y + rect.height / 2));
    }, await locator.elementHandle());
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
  };
  try {
    await page.goto(origin + '/budget-builder', { waitUntil: 'domcontentloaded' });
    if (records) {
      await markets({ page, button, visible, click });
      assert.deepEqual(reads, years);
      assert.deepEqual(errors, []);
      return;
    }
    const rw = button(/^RW slot 9: empty/);
    const winger = button(/^Preview signing Lamine Yamal /);
    const search = page.getByRole('textbox', { name: /Search eligible/ });
    await click(rw);
    await visible(winger);
    assert.match(await winger.innerText(), /RW/);
    if (mobile) assert.equal(await search.evaluate(el => el === document.activeElement), false);
    const sort = page.getByRole('combobox', { name: 'Sort eligible players by price' });
    await visible(sort);
    // Native WebKit menus painted white on the dark shortlist.
    assert.equal(await sort.evaluate(el => getComputedStyle(el).appearance), 'none');
    const firstY = Math.round((await winger.boundingBox()).y);
    if (process.env.SHOTS) await page.screenshot({ scale: 'css',
      path: join(process.env.SHOTS, ['shortlist', engine.name(), width].join('-') + '.png') });
    // Moving the pager to the middle of a phone can leave the first offer
    // above the screen. Check it before any locator can scroll it back.
    const list = page.locator('#budget-signing-picker');
    const pages = list.getByRole('navigation', { name: 'Signing shortlist pages' });
    const offers = list.getByRole('button', { name: /^Preview signing/ });
    const status = list.getByRole('status');
    await click(pages.getByRole('button', { name: 'Next' }));
    assert.match(await status.innerText(), /Showing 61 to/);
    await visible(offers.first());
    if (process.env.SHOTS) await page.screenshot({ scale: 'css',
      path: join(process.env.SHOTS, ['second', engine.name(), width].join('-') + '.png') });
    await click(pages.getByRole('button', { name: 'Previous' }));
    await visible(winger);
    await offers.first().evaluate(el => { el.parentElement.scrollTop = el.parentElement.scrollHeight; });
    assert.ok(await offers.first().evaluate(el => el.parentElement.scrollTop > 0));
    await click(button(/^GK slot/));
    await click(rw);
    await visible(winger);
    assert.equal(await winger.evaluate(el => el.parentElement.scrollTop), 0);
    await click(pages.getByRole('button', { name: 'Next' }));
    await visible(offers.first());
    await click(button(/^GK slot/));
    await search.fill('keeper only');
    await click(rw);
    await visible(winger);
    assert.equal(await search.inputValue(), '');
    assert.match(await status.innerText(), /Showing 1 to 60 of/);
    console.log(engine.name(), width, 'page and scroll reset', await status.innerText());
    await search.fill('no such player');
    await click(button('Clear search'));
    await visible(winger);
    await click(winger);
    const confirm = button('Confirm signing');
    await visible(confirm);
    await click(confirm);
    const signed = button(/^RW slot 9: Lamine Yamal/);
    await visible(signed);
    assert.equal(await signed.evaluate(node => node === document.activeElement), true);
    await click(signed);
    await visible(button(/^Release Lamine Yamal/));
    await click(button(/^Release Lamine Yamal/));
    await visible(rw);
    await page.getByText('$1000M', { exact: true }).first().waitFor();
    assert.deepEqual(errors, []);
    console.log(engine.name(), width, height, 'RW visible at', firstY, 'search reset, signed and refunded');
  } finally {
    await context.close();
  }
}

try {
  await run(1358, 642);
  await run(320, 568);
  if (process.env.BUDGET_RECORDS) await run(1358, 642, process.env.BUDGET_RECORDS);
} finally {
  await browser.close();
}
