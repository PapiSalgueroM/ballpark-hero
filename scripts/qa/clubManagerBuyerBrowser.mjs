// Run with PORT pointing at a local production preview. The game in the
// browser owns every change to the initial career, including weekly bids.
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { createRequire } from 'node:module';
import { build } from 'esbuild';
import { chromium } from '../lib/playwrightLoader.mjs';

async function createFixture() {
  const folder = await mkdtemp(join(tmpdir(), 'cm-buyers-'));
  const outfile = join(folder, 'career.cjs');
  try {
    await build({
      stdin: { contents: `
        import { startCareer, findSaleBuyers, approachSaleBuyer, setTransferStatus, worldSeedOf, SAVE_KEY } from '@/lib/clubManager';
        import { buyerWillBid } from '@/lib/clubManagerBuyerFinder';
        const career = startCareer('Brentford');
        career.transferLog = [];
        career.incomingBids = [];
        const player = career.squad.find(p => !p.onLoan && p.position !== 'GK' && !career.xiIds.includes(p.id));
        for (const p of career.squad) {
          delete p.releaseClause;
          delete p.wantsOut;
          if (p.id !== player.id) p.transferStatus = 'blocked';
        }
        player.sellOnOwed = { club: 'Former FC', pct: 20 };
        const listed = setTransferStatus(career, player.id, 'listed');
        const quote = findSaleBuyers(listed, player.id, 'quick');
        const index = quote.buyers.findIndex(b => {
          const next = approachSaleBuyer(listed, player.id, b.club, 'quick', quote.fee);
          return b.chance > 20 && buyerWillBid(next.saleApproach, b.chance - 12, worldSeedOf(listed));
        });
        if (index < 0) throw new Error('Need an affordable interested buyer');
        module.exports = { key: SAVE_KEY, save: JSON.stringify(career), name: player.name, id: player.id,
          listing: [...career.squad].sort((a,b) => b.rating - a.rating).indexOf(player),
          index, buyer: quote.buyers[index].club, ask: quote.fee, net: quote.netFee };
      `, resolveDir: process.cwd() },
      bundle: true, platform: 'node', format: 'cjs', outfile, alias: { '@': resolve('src') }, logLevel: 'error',
    });
    return createRequire(import.meta.url)(outfile);
  } finally {
    await rm(folder, { recursive: true, force: true });
  }
}

const { key, save, name, id, listing, index, buyer, ask, net } = await createFixture();
const origin = 'http://127.0.0.1:' + Number(process.env.PORT || 4173);
const browser = await chromium.launch({ timeout: 180000 });
try {
  for (const width of [320, 360, 1366]) {
    const touch = width < 600;
    const context = await browser.newContext({ viewport: { width, height: 840 }, serviceWorkers: 'block',
      hasTouch: touch, reducedMotion: touch ? 'reduce' : 'no-preference' });
    await context.route('**/*', r => new URL(r.request().url()).origin === origin && r.request().method() === 'GET'
      ? r.continue() : r.abort());
    await context.addInitScript(({ key, save }) => {
      if (localStorage.getItem('fixture-seeded')) return;
      localStorage.setItem('cookie-consent', 'essential');
      localStorage.setItem('fixture-seeded', '1');
      localStorage.setItem(key, save);
    }, { key, save });
    const page = await context.newPage();
    page.setDefaultTimeout(120000);
    const errors = [];
    page.on('pageerror', err => errors.push(String(err)));
    const read = () => page.evaluate(k => JSON.parse(localStorage.getItem(k)), key);
    const button = name => page.getByRole('button', { name, exact: typeof name === 'string' });
    const press = async el => {
      await el.waitFor();
      await el.evaluate(e => e.scrollIntoView({ block: 'center', behavior: 'instant' }));
      if (touch) await el.tap();
      else await el.press('Enter');
    };
    const resume = async () => {
      await page.goto(origin + '/club-manager', { waitUntil: 'domcontentloaded' });
      await press(page.getByTestId('cm-slot-1').getByRole('button', { name: 'Resume Career', exact: true }));
      await page.getByTestId('cm-show-slots').waitFor();
    };
    const sell = async () => {
      await press(page.getByRole('tab', { name: 'Market', exact: true }));
      await press(button('Sell'));
    };
    const panel = page.getByRole('region', { name: 'Buyer finder' });
    const checkLayout = async () => {
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
      assert.ok(await panel.evaluate(p => p.scrollWidth <= p.clientWidth + 1 &&
        [...p.querySelectorAll('button, select')].every(el => el.offsetHeight >= 44 && el.offsetWidth >= 44)));
    };
    const shot = async label => {
      if (!process.env.SHOTS) return;
      await panel.evaluate(el => el.scrollIntoView({ block: 'start', behavior: 'instant' }));
      await page.screenshot({ path: join(process.env.SHOTS, label + '-' + width + '.png') });
    };
    try {
      await resume();
      await sell();
      const before = await read();
      await press(button('Transfer list').nth(listing));
      const open = button('Find buyers for ' + name);
      await open.waitFor();
      const listed = await read();
      assert.equal(listed.squad.find(p => p.id === id).transferStatus, 'listed');
      await press(open);
      assert.equal(await panel.getByRole('combobox').inputValue(), id);
      await press(button(/^Premium/));
      await press(button(/^Quick sale/));
      await panel.getByText(/to Former FC/).waitFor();
      await checkLayout();
      for (let i = 0; i < Math.floor(index / 3); i++) await press(panel.getByRole('button', { name: 'Next', exact: true }));
      assert.deepEqual(await read(), listed);
      await shot('buyer-finder');
      await press(panel.getByRole('button', { name: /^Approach / }).nth(index % 3));
      await panel.getByText(/Reply due/).waitFor();
      await checkLayout();
      const pending = await read();
      assert.equal(pending.budget, before.budget);
      assert.equal(pending.saleApproach.buyer, buyer);
      assert.equal(pending.saleApproach.fee, ask);
      assert.equal(pending.incomingBids.length, 0);
      assert.equal(pending.squad.length, before.squad.length);
      await resume();
      await sell();
      await panel.getByText(/Reply due/).waitFor();
      assert.deepEqual((await read()).saleApproach, pending.saleApproach);
      console.log(width, name, 'listed, compared prices, contacted', buyer, 'and reloaded the pending request');
      await press(page.getByRole('tab', { name: 'Home', exact: true }));
      // Hold back automatic bids so this run isolates the targeted response.
      await page.evaluate(() => { Math.random = () => 0.61; });
      await press(page.locator('[data-cm-way="quick"]'));
      await press(button('Continue'));
      await press(button(/Review in Sell/));
      await panel.getByText(/buyer made an offer/).waitFor();
      await checkLayout();
      const weekly = await read();
      assert.equal(weekly.windowWeeksLeft, pending.windowWeeksLeft - 1);
      assert.equal(weekly.incomingBids.length, 1);
      assert.equal(weekly.incomingBids[0].club, buyer);
      assert.equal(weekly.incomingBids[0].offer, ask);
      assert.ok(weekly.squad.some(p => p.id === id));
      await shot('buyer-offer');
      await press(button('Accept'));
      await panel.getByText(/no longer open/).waitFor();
      const sold = await read();
      assert.equal(sold.budget, Math.round((weekly.budget + net) * 10) / 10);
      assert.ok(!sold.squad.some(p => p.id === id));
      assert.ok(sold.transferLog.some(t => t.name === name && t.to === buyer && t.fee === ask));
      await resume();
      const settled = await read();
      assert.ok(!settled.squad.some(p => p.id === id));
      assert.equal(settled.budget, sold.budget);
      assert.deepEqual(errors, []);
      console.log(width, 'Quick Sim, response, acceptance, sell-on and reload passed', ask, net);
    } catch (error) {
      console.error(width, (await page.locator('body').innerText()).slice(0, 1400), errors);
      if (process.env.SHOTS) await page.screenshot({ path: join(process.env.SHOTS, 'buyer-trouble-' + width + '.png') });
      throw error;
    } finally {
      await context.close();
    }
  }
} finally {
  await browser.close();
}
