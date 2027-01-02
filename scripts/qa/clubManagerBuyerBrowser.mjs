// Run with PORT pointing at a local production preview. The game in the
// browser owns every change to the initial career, including weekly bids.
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { createRequire } from 'node:module';
import { build } from 'esbuild';
import { chromium, webkit } from '../lib/playwrightLoader.mjs';

const modern = process.env.CM_TEST_FIT === '1';

async function createFixture(useNewRules, injured = false) {
  const folder = await mkdtemp(join(tmpdir(), 'cm-buyers-'));
  const outfile = join(folder, 'career.cjs');
  try {
    await build({
      stdin: { contents: `
        import { buyerPool, startCareer, findSaleBuyers, approachSaleBuyer, setTransferStatus, worldSeedOf, SAVE_KEY } from '@/lib/clubManager';
        import { buyerWillBid } from '@/lib/clubManagerBuyerFinder';
        const previous = Math.random;
        let seed = 1;
        Math.random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
        const career = startCareer('Brentford', 'now', undefined, undefined, undefined, undefined,
          ${useNewRules} ? { marketFit: true } : {});
        Math.random = previous;
        if (!career.marketFit) career.transferLog = [];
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
        // An additional saved opening, with an independent offer still on
        // the table when a listed player gets injured. No mid-game edits.
        if (${injured}) {
          player.injuryWeeks = 3;
          player.transferStatus = 'listed';
          career.incomingBids = [{ playerId: player.id, playerName: player.name,
            club: quote.buyers[index].club, offer: quote.fee, status: 'open' }];
        }
        module.exports = { key: SAVE_KEY, arsenalBudget: buyerPool(career).find(team => team.name === 'Arsenal').budget, save: JSON.stringify(career), name: player.name, id: player.id,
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

const mainFixture = await createFixture(modern);
const legacyFixture = modern ? await createFixture(false) : mainFixture;
const injuredFixture = modern && await createFixture(true, true);
const origin = 'http://127.0.0.1:' + Number(process.env.PORT || 4173);
const engine = process.argv.includes('--webkit') ? webkit : chromium;
const browser = await engine.launch({ timeout: 180000,
  ...(engine === webkit && process.env.WEBKIT_PATH && {executablePath: process.env.WEBKIT_PATH}) });
try {
  const cases = [320, 360, 1366].map(width => ({ width, injuryCase: false }));
  if (modern) for (const width of [320, 1366]) cases.push({ width, injuryCase: true });
  for (const { width, injuryCase } of cases) {
    const checkLegacy = modern && width === 360;
    const { key, save, name, id, listing, index, buyer, ask, net } =
      injuryCase ? injuredFixture : checkLegacy ? legacyFixture : mainFixture;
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
      await press(button(injuryCase ? 'Sell 1' : 'Sell'));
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
      if (injuryCase) {
        const group = page.getByRole('group', { name: 'Transfer options for ' + name, exact: true });
        const unlist = group.getByRole('button', { name: 'Unlist', exact: true });
        await unlist.waitFor();
        await group.evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
        await group.getByText('Injured for 3 more weeks').waitFor();
        await group.getByText('Unlisting keeps the current offer open.').waitFor();
        assert.ok(await group.evaluate(el => el.scrollWidth <= el.clientWidth + 1 &&
          [...el.querySelectorAll('button')].every(b => b.offsetHeight >= 44 && b.offsetWidth >= 44)));
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
        const before = await read();
        const own = state => state.squad.find(p => p.id === id);
        assert.equal(own(before).transferStatus, 'listed');
        if (process.env.SHOTS) await page.screenshot({ path: join(process.env.SHOTS, 'injury-list-' + width + '.png') });
        await press(unlist);
        await group.getByRole('button', { name: 'Transfer list', exact: true }).waitFor();
        const after = await read();
        assert.equal(own(after).transferStatus, undefined);
        const { transferStatus, ...unchanged } = own(before);
        assert.equal(transferStatus, 'listed');
        assert.deepEqual(own(after), unchanged);
        assert.deepEqual(after.incomingBids, before.incomingBids);
        assert.equal(after.budget, before.budget);
        await resume();
        await sell();
        await group.getByRole('button', { name: 'Transfer list', exact: true }).waitFor();
        const reloaded = await read();
        assert.deepEqual(own(reloaded), unchanged);
        assert.deepEqual(reloaded.incomingBids, before.incomingBids);
        assert.equal(reloaded.budget, before.budget);
        assert.deepEqual(errors, []);
        console.log(width, 'Injured player taken off the list with offer and time out intact after reload');
        continue;
      }
      if (checkLegacy) {
        await press(button('Latest'));
        await press(page.getByText('Recruitment rules · Keep or update'));
        await press(button('Use new rules next summer'));
        await button('Cancel recruitment update').waitFor();
        const scheduled = await read();
        assert.equal(scheduled.marketFit, undefined);
        assert.equal(scheduled.marketFitNext, scheduled.season + 1);
        await resume();
        await sell();
        await press(button('Latest'));
        await press(page.getByText('Recruitment rules · Next summer'));
        await press(button('Cancel recruitment update'));
        await button('Use new rules next summer').waitFor();
        assert.equal((await read()).marketFitNext, undefined);
        await press(button('Sell'));
        console.log(width, 'Old career retained its rules and could schedule, reload and cancel');
      } else if (modern) {
        await press(button('Latest'));
        const summary = page.getByText('How clubs choose signings', { exact: true });
        await press(summary);
        const news = page.getByTestId('cm-transfer-news');
        assert.match(await news.innerText(), /starting lineup|first-team place|understaffed position|young understudy/);
        assert.ok(await news.evaluate(el => el.scrollWidth <= el.clientWidth + 1));
        if (process.env.SHOTS) await page.screenshot({ path: join(process.env.SHOTS, 'buyer-news-' + width + '.png') });
        await press(button('Sell'));
      }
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
      if (modern) {
        const compare = panel.getByRole('button', { name: /^Compare prices at / }).nth(index % 3);
        await press(compare);
        await panel.getByText('Quick sale · Selected').waitFor();
        await checkLayout();
        if (process.env.SHOTS) await page.screenshot({ path: join(process.env.SHOTS, 'buyer-compare-' + width + '.png') });
        await press(compare);
        assert.deepEqual(await read(), listed);
      }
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
      if (modern) {
        const details = page.locator('[data-sale-bid]');
        assert.ok((await details.innerText()).includes(name));
        assert.ok(await details.evaluate(el => el.scrollWidth <= el.clientWidth + 1));
        await page.getByText(/Keep .* to Former FC/).waitFor();
      }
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
  if (modern) {
    const { checkBidTabs } = await import('./clubManagerBidTabs.mjs');
    await checkBidTabs(browser, origin, injuredFixture);
  }
} finally {
  await browser.close();
}
