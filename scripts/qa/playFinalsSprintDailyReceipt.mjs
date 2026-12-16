import '../lib/offlineTransport.cjs';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { buildSync } from 'esbuild';
import { chromium } from '../lib/playwrightLoader.mjs';

const base = new URL(process.env.BASE ?? 'http://127.0.0.1:45523');
assert.equal(base.hostname, '127.0.0.1');
assert.equal(base.protocol, 'http:');
const bundle = process.env.FINALS_SPRINT_RECEIPT_BUNDLE;
assert.match(bundle ?? '', /^index-[A-Za-z0-9_-]+\.js$/);
const response = await fetch(new URL('/alphabet-sprint', base));
assert(response.ok);
assert((await response.text()).includes('/assets/' + bundle), 'Finals Sprint route did not serve the pinned entry');
const asset = await fetch(new URL('/assets/' + bundle, base));
assert(asset.ok);
const sha256 = createHash('sha256').update(Buffer.from(await asset.arrayBuffer())).digest('hex');
assert.equal(sha256, process.env.FINALS_SPRINT_RECEIPT_SHA256?.toLowerCase());

const data = buildSync({ entryPoints: ['src/data/sportChallengePilot.ts'], write: false, format: 'esm', bundle: true });
const { finals } = await import('data:text/javascript;base64,' + Buffer.from(data.outputFiles[0].text).toString('base64'));
const key = 'dukb-finals-v1-soccer-daily';
const browser = await chromium.launch({ args: ['--no-proxy-server', '--disk-cache-size=1048576', '--media-cache-size=1048576'] });
try {
  for (const width of [390, 1280]) {
    const context = await browser.newContext({ viewport: { width, height: 844 }, reducedMotion: 'reduce', serviceWorkers: 'block' });
    try {
      await context.routeWebSocket('**/*', socket => socket.close());
      await context.route('**/*', route => new URL(route.request().url()).origin === base.origin
        && route.request().method() === 'GET' ? route.continue() : route.abort());
      await context.addInitScript(key => {
        localStorage.setItem('cookie-consent-v2', JSON.stringify({
          version: 2, advertising: false, analytics: false, updatedAt: Date.now(),
        }));
        const write = Storage.prototype.setItem;
        window.finalsReceipt = { deny: true, denied: [] };
        Storage.prototype.setItem = function (name, value) {
          if (this === window.localStorage && name === key && window.finalsReceipt.deny) {
            window.finalsReceipt.denied.push(value);
            return;
          }
          return write.call(this, name, value);
        };
      }, key);

      const page = await context.newPage();
      const raw = () => page.evaluate(key => localStorage.getItem(key), key);
      const denied = () => page.evaluate(() => window.finalsReceipt.denied);
      const permit = value => page.evaluate(value => { window.finalsReceipt.deny = !value; }, value);
      await page.clock.install({ time: new Date('2026-11-26T16:00:00Z') });
      await page.goto(new URL('/alphabet-sprint', base).href);
      await page.getByRole('link', { name: 'Try the Finals Sprint preview' }).click();
      const start = page.getByRole('button', { name: 'Start daily preview' });
      const current = page.getByRole('region', { name: 'Current round' });
      const result = page.getByRole('region', { name: 'Round results' });
      const clue = current.getByRole('heading');
      const input = current.getByRole('textbox', { name: 'Team name' });
      const alert = page.getByRole('alert');

      await start.click();
      await page.getByText(/could not start/).waitFor();
      assert.equal(await raw(), null);
      assert.equal(await current.count(), 0);
      assert.equal((await denied()).length, 1);

      await permit(true);
      await start.click();
      const first = await clue.innerText();
      const year = Number(first.match(/\b\d{4}\b/)?.[0]);
      const row = finals.soccer.find(([played]) => played === year);
      assert(row);
      const [, points, team] = row;
      const started = await raw();
      await permit(false);
      await input.fill(team);
      await input.press('Enter');
      await page.getByText(/could not save this move/).waitFor();
      assert.equal(await input.inputValue(), team);
      assert.equal(await clue.innerText(), first);
      assert.equal(await raw(), started);

      await permit(true);
      await current.getByRole('button', { name: 'Submit' }).click();
      await current.getByText(/1\/6 solved/).waitFor();
      const accepted = await raw();
      assert.equal(accepted, (await denied()).at(-1));
      assert.deepEqual(JSON.parse(accepted).answers.map(answer => answer.answerId), [team]);

      await permit(false);
      await page.clock.fastForward(61000);
      await page.getByText(/could not save the finish/).waitFor();
      assert.equal(await result.count(), 0);
      assert.equal(await raw(), accepted);
      const prepared = (await denied()).at(-1);
      assert.equal(prepared, JSON.stringify({ ...JSON.parse(accepted), completed: true }));

      await page.reload();
      await page.getByText(/could not save the finish/).waitFor();
      assert.deepEqual(await denied(), [prepared]);
      assert.equal(await raw(), accepted);
      assert.equal(await page.getByRole('button', { name: 'Share score' }).count(), 0);
      await permit(true);
      await alert.getByRole('button', { name: 'Retry saving result' }).click();
      await result.getByRole('heading', { name: points + ' points' }).waitFor();
      assert.equal(await raw(), prepared);

      await page.reload();
      await result.getByRole('heading', { name: points + ' points' }).waitFor();
      assert.deepEqual(await denied(), []);
      assert.equal(await raw(), prepared);
      console.log(`${width}px ${bundle} ${sha256} held the refused start, answer and timeout and reopened the exact ${points}-point result`);
    } finally {
      await context.close();
    }
  }
} finally {
  await browser.close();
}
