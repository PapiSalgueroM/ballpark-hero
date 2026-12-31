// Run with PORT pointing at the local build. Construct two simultaneous
// offers against a single remaining place to exercise a stale second bid.
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { build } from 'esbuild';
import { chromium, webkit } from '../lib/playwrightLoader.mjs';
import { cupMinutesRules } from './clubManagerCupMinutes.mjs';

const { outputFiles } = await build({
  stdin: { resolveDir: process.cwd(), contents: `
    export * as cm from './src/lib/clubManager';
    export { ensureAllEraRosters } from './src/lib/clubManagerEras';
    export { keyedRng } from './src/lib/keyedRng';
    export { worldRosterOwner } from './src/lib/clubManagerWorldRoster';
  ` },
  platform: 'node', format: 'esm', bundle: true, write: false, logLevel: 'error',
});
const game = await import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64'));
await game.ensureAllEraRosters();
const { cm } = game;
const previous = Math.random;
Math.random = game.keyedRng('slots|era2005');
const career = cm.startCareer('Everton', 'era2005', undefined, undefined, undefined, undefined,
  { ...cupMinutesRules(cm), buyerSquadLimit: 1 });
Math.random = previous;
const buyer = 'Hertha BSC';
assert.equal(cm.worldRosterFor(career, buyer).length, 29);
const pair = career.squad.filter(p => !career.xiIds.includes(p.id) && !p.onLoan && p.position !== 'GK').slice(0, 2);
// --loan and --recall repeat the fixture with a sale and a loan, in both orders.
const recall = process.argv.includes('--recall');
const loan = recall || process.argv.includes('--loan');
const save = JSON.stringify({ ...career, incomingBids: pair.map(p => ({
  playerId: p.id, playerName: p.name, club: buyer, status: 'open',
  ...(loan && p === pair[1] ? { loan: true, offer: cm.loanOutFee(p) } : { offer: 1.3 }),
})) });
const origin = 'http://127.0.0.1:' + Number(process.env.PORT || 4173);
const engine = process.argv.includes('--webkit') ? webkit : chromium;
const browser = await engine.launch(engine === webkit && process.env.WEBKIT_PATH
  ? { executablePath: process.env.WEBKIT_PATH } : {});
try {
  for (const [width, height] of [[320, 568], [1300, 609]]) {
    const touch = width === 320;
    const context = await browser.newContext({ viewport: { width, height }, hasTouch: touch,
      reducedMotion: 'reduce', serviceWorkers: 'block' });
    await context.route('**/*', r => new URL(r.request().url()).origin === origin && r.request().method() === 'GET'
      ? r.continue() : r.abort());
    await context.addInitScript(({ key, save }) => {
      if (localStorage.getItem('seeded')) return;
      localStorage.setItem('cookie-consent', 'essential');
      localStorage.setItem('seeded', '1');
      localStorage.setItem(key, save);
    }, { key: cm.SAVE_KEY, save });
    const page = await context.newPage();
    page.setDefaultTimeout(60000);
    const errors = [];
    page.on('pageerror', e => errors.push(String(e)));
    const read = async () => cm.loadCareer(await page.evaluate(key => localStorage.getItem(key), cm.SAVE_KEY));
    const press = async item => {
      await item.waitFor();
      await item.evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
      if (touch) await item.tap();
      else await item.click();
    };
    const open = async n => {
      await page.goto(origin + '/club-manager', { waitUntil: 'domcontentloaded' });
      await press(page.getByTestId('cm-slot-1').getByRole('button', { name: 'Resume Career', exact: true }));
      await page.getByTestId('cm-show-slots').waitFor();
      await press(page.getByRole('tab', { name: 'Market', exact: true }));
      await press(page.getByRole('button', { name: 'Sell ' + n, exact: true }));
    };
    const accept = page.getByRole('button', { name: 'Accept', exact: true });
    const verify = async () => {
      const reason = page.getByText('Hertha BSC have a full squad. They need to make room before signing him.', { exact: true });
      await reason.waitFor();
      assert.equal(await accept.count(), 1);
      if (loan) {
        await page.getByText('(season loan)', { exact: true }).waitFor();
        assert.equal(await page.getByText(/The host can buy him for/).count(), 0);
      }
      assert.equal(await page.getByText(/Reject and they might come back higher/).count(), 0);
      await page.getByText(/Dismissing an offer from a full squad/).waitFor();
      assert.equal(await accept.isDisabled(), true);
      assert.equal(await accept.getAttribute('aria-describedby'), await reason.getAttribute('id'));
      await reason.evaluate(e => e.scrollIntoView({ block: 'center', behavior: 'instant' }));
      assert.ok(await reason.evaluate(el => el.getBoundingClientRect().left >= 0
        && el.getBoundingClientRect().right <= innerWidth && document.documentElement.scrollWidth <= innerWidth + 1));
      const s = await read();
      assert.equal(s.budget, career.budget + 1.3);
      assert.equal(cm.wageBill(s), cm.wageBill(career) - pair[0].wage);
      assert.equal(s.squad.length, career.squad.length - 1);
      assert.ok(s.squad.some(p => p.id === pair[1].id));
      assert.ok(!s.squad.some(p => p.id === pair[0].id));
      const registered = cm.worldRosterFor(s, buyer);
      assert.equal(registered.length, 30);
      assert.equal(registered.filter(p => p.n === pair[0].name).length, 1);
      const signed = registered.find(p => p.n === pair[0].name);
      assert.equal(game.worldRosterOwner(s, signed.worldRosterKey), buyer);
      assert.equal(cm.acceptBid(s, pair[1].id), null);
    };
    try {
      await open(2);
      await accept.first().waitFor();
      assert.equal(await accept.count(), 2);
      assert.ok(await accept.nth(1).isEnabled());
      if (loan) {
        const text = await page.locator('[data-sale-bid]').nth(1).innerText();
        assert.match(text.replace(/\s+/g, ' '), /Hertha BSC offer £200k to borrow Tony Hibbert/);
      }
      if (recall) {
        await press(accept.nth(1));
        const reason = page.getByText(/Hertha BSC have a full squad/);
        await reason.waitFor();
        await open(1);
        await reason.waitFor();
        assert.ok(await accept.isDisabled());
        assert.equal(await page.locator('[data-cm-buyback-sale]').count(), 0);
        const loaned = await read();
        const away = loaned.loanedOut.find(l => l.player.id === pair[1].id);
        assert.equal(away.club, buyer);
        assert.equal(loaned.budget, career.budget + away.fee);
        assert.equal(cm.acceptBid(loaned, pair[0].id, 'buyback'), null);
        const bringBack = page.getByRole('button', { name: /^Recall ·/ });
        await press(bringBack);
        await bringBack.waitFor({ state: 'detached' });
        const compare = page.locator('[data-cm-buyback-sale] summary');
        await compare.waitFor();
        assert.ok(await accept.isEnabled());
        const back = await read();
        assert.equal(back.squad.filter(p => p.id === pair[1].id).length, 1);
        assert.equal(back.budget, Math.round((loaned.budget - away.recallFee) * 100) / 100);
        const terms = cm.buybackSaleTerms(back, pair[0].id);
        assert.ok(terms);
        await press(compare);
        const deal = page.getByRole('button', { name: 'Accept with buyback' });
        await press(deal);
        await deal.waitFor({ state: 'detached' });
        await page.goto(origin + '/club-manager', { waitUntil: 'domcontentloaded' });
        await press(page.getByTestId('cm-slot-1').getByRole('button', { name: 'Resume Career', exact: true }));
        await page.getByTestId('cm-show-slots').waitFor();
        const sold = await read();
        assert.equal(sold.budget, Math.round((back.budget + terms.netSaleFee) * 100) / 100);
        assert.equal(sold.squad.filter(p => p.id === pair[1].id).length, 1);
        assert.equal(sold.buybackOptions.length, 1);
        assert.equal(game.worldRosterOwner(sold, sold.buybackOptions[0].worldKey), buyer);
        assert.equal(cm.worldRosterFor(sold, buyer).length, 30);
        assert.deepEqual(sold.incomingBids, []);
        assert.deepEqual(errors, []);
        console.log('Recalled', engine.name(), width, away.player.name, away.fee, away.recallFee, terms.netSaleFee, sold.budget);
        continue;
      }
      await press(accept.first());
      await verify();
      await open(1);
      await verify();
      if (process.env.SHOTS) await page.screenshot({
        path: join(process.env.SHOTS, (loan ? 'loan-' : 'bid-') + engine.name() + '-' + width + '.png'),
      });
      const prior = await read();
      const dismiss = page.getByRole('button', { name: 'Dismiss', exact: true });
      await press(dismiss);
      await dismiss.waitFor({ state: 'detached' });
      await page.goto(origin + '/club-manager', { waitUntil: 'domcontentloaded' });
      await press(page.getByTestId('cm-slot-1').getByRole('button', { name: 'Resume Career', exact: true }));
      await page.getByTestId('cm-show-slots').waitFor();
      const cleared = await read();
      assert.deepEqual(cleared.incomingBids, []);
      assert.deepEqual(cleared.squad, prior.squad);
      assert.equal(cleared.budget, prior.budget);
      assert.deepEqual(cleared.transferLog, prior.transferLog);
      assert.equal(cm.worldRosterFor(cleared, buyer).length, 30);
      console.log('Dismissed', engine.name(), width, pair[1].name, 'morale and balance unchanged');
      assert.deepEqual(errors, []);
      console.log('Final slot', engine.name(), width, pair[0].name, buyer, '29 to 30, second bid blocked after reload');
    } catch (error) {
      console.log((await page.locator('body').innerText()).slice(0, 900), errors);
      throw error;
    } finally {
      await context.close();
    }
  }
} finally {
  await browser.close();
}
