import '../lib/offlineTransport.cjs';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { chromium } from '../lib/playwrightLoader.mjs';

const base = new URL(process.env.BASE || 'http://127.0.0.1:45526');
assert(base.protocol === 'http:' && base.hostname === '127.0.0.1');
const entry = process.env.TYCOON_DELIVERY_BUNDLE;
assert(/^index-[\w-]+\.js$/.test(entry || ''), 'Set TYCOON_DELIVERY_BUNDLE to the exact compiled entry.');
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const entryBytes = await fetch(new URL('/assets/' + entry, base)).then(async response => {
  assert(response.ok);
  return Buffer.from(await response.arrayBuffer());
});
assert.equal(sha(entryBytes), process.env.TYCOON_DELIVERY_SHA?.toLowerCase());

const now = Date.parse('2026-12-15T22:00:00Z');
const academyKey = 'wonderkidFactoryV1';
const ledgerKey = 'tycoonRewardsV1';
const fence = 'dukb-fence:' + academyKey;
const routes = ['/wonderkid-factory', '/stadium-tycoon'];
const starts = process.env.TYCOON_DELIVERY_START ? [process.env.TYCOON_DELIVERY_START] : routes;
assert(starts.every(route => routes.includes(route)));
const widths = process.env.WIDTH ? [Number(process.env.WIDTH)] : [390, 1280];
const source = fileURLToPath(new URL('../../src', import.meta.url));
const model = await build({
  bundle: true, platform: 'node', format: 'esm', write: false, logLevel: 'error',
  alias: { '@': source },
  stdin: { resolveDir: source, contents: `
    export { newFactory, serialize } from './lib/wonderkidFactory';
    export { newLedger, creditFullTimes } from './lib/tycoonRewards';
  ` },
});
const { newFactory, serialize, newLedger, creditFullTimes } = await import(
  'data:text/javascript;base64,' + Buffer.from(model.outputFiles[0].contents).toString('base64'));
const original = serialize({ ...newFactory(now, 856), awayMs: 0 });
const ledger = JSON.stringify(creditFullTimes(newLedger(246), Array.from({ length: 25 }, (_, n) => ({
  totalMatches: n + 1, result: 'win', away: false,
}))));

const browser = await chromium.launch({ args: [
  '--no-proxy-server', '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1',
  '--disk-cache-size=1', '--media-cache-size=1',
] });
try {
  for (const width of widths) {
    for (const start of starts) {
      const context = await browser.newContext({
        viewport: { width, height: 844 }, reducedMotion: 'reduce', serviceWorkers: 'block',
        storageState: { cookies: [], origins: [{ origin: base.origin, localStorage: [
          { name: 'cookie-consent', value: 'essential' }, { name: academyKey, value: original },
          { name: ledgerKey, value: ledger }, { name: fence, value: '4' },
          ...routes.map(path => ({ name: 'rules-gate-seen:' + path, value: '1' })),
        ] }] },
      });
      try {
        await context.route('**/*', request => new URL(request.request().url()).origin === base.origin &&
          ['GET', 'HEAD'].includes(request.request().method()) ? request.continue() : request.abort());
        await context.routeWebSocket('**/*', socket => socket.close());
        await context.clock.install({ time: now - 60000 });
        await context.clock.pauseAt(now);
        await context.addInitScript(key => {
          const original = Storage.prototype.setItem;
          window.academyDelivery = { refused: true, attempts: [] };
          Storage.prototype.setItem = function (name, raw) {
            if (this === localStorage && name === key && JSON.parse(raw).packsDelivered === 1) {
              window.academyDelivery.attempts.push(raw);
              if (window.academyDelivery.refused) return;
            }
            original.call(this, name, raw);
          };
        }, academyKey);
        const page = await context.newPage();
        page.setDefaultTimeout(12000);
        const errors = [];
        page.on('pageerror', error => errors.push(error.message));
        const read = key => page.evaluate(key => localStorage.getItem(key), key);
        const attempts = () => page.evaluate(() => window.academyDelivery.attempts);
        const busy = page.getByText('Checking academy save...', { exact: true });
        const settle = async () => {
          await page.evaluate(key => navigator.locks.request('dukb-career-save:' + key, () => undefined), academyKey);
          await busy.waitFor({ state: 'detached' });
        };
        const openPacks = async route => {
          await page.goto(new URL(route, base).href, { waitUntil: 'domcontentloaded' });
          assert.equal(await page.locator('script[type="module"][src^="/assets/index-"]').getAttribute('src'), '/assets/' + entry);
          if (route === routes[1]) {
            const tab = page.locator('[data-room="academy"]');
            const help = page.getByRole('dialog', { name: 'How Stadium Tycoon works' });
            const close = help.getByRole('button', { name: 'Close the rules' });
            await tab.or(close).first().waitFor();
            if (await close.isVisible()) await close.click();
            await tab.click();
          }
          await page.getByRole('button', { name: /Packs.*gem/i }).click();
          await page.locator('[data-packs-panel]').waitFor();
        };
        await openPacks(start);
        const refused = page.locator('[data-pack-save-blocked]');
        const welcome = page.getByRole('button', { name: 'Welcome him in', exact: true });
        const retry = page.getByRole('button', { name: 'Retry delivery', exact: true });
        await page.getByRole('button', { name: 'Open for 71 gems', exact: true }).click();
        await settle();
        const paid = await read(ledgerKey);
        const draw = JSON.parse(paid);
        assert.equal(draw.spent, 71);
        assert.equal(draw.opened.club, 1);
        assert.equal(draw.pending.seq, 1);
        const [originalDelivery] = await attempts();
        assert.equal(JSON.parse(originalDelivery).prospects[0].name, draw.pending.kid.name);
        assert.equal(await read(academyKey), original);
        assert.equal(await welcome.count(), 0, 'ACADEMY_DELIVERY_SILENT_REFUSAL: a prospect without a saved bed cannot be welcomed.');
        assert.equal(await read(fence), '4');
        assert(await refused.isVisible());
        await retry.click();
        await settle();
        assert.deepEqual(await attempts(), [originalDelivery, originalDelivery]);
        assert.equal(await read(ledgerKey), paid);

        const other = routes.find(route => route !== start);
        await openPacks(other);
        assert.equal(await read(ledgerKey), paid);
        await context.clock.runFor(300);
        await settle();
        await retry.waitFor();
        assert.equal(await welcome.count(), 0);
        const failed = await attempts();
        assert(failed.length > 0);
        assert.equal(await read(academyKey), original);
        await page.evaluate(() => { window.academyDelivery.refused = false; });
        await retry.click();
        await welcome.waitFor();
        const delivery = await read(academyKey);
        assert.equal(delivery, failed.at(-1));
        assert.deepEqual((await attempts()).slice(-1), [delivery]);
        assert.equal(JSON.parse(delivery).packsDelivered, 1);
        assert.deepEqual(JSON.parse(delivery).prospects.map(player => player.name), [draw.pending.kid.name]);
        assert.equal(await read(ledgerKey), paid);
        await welcome.click();
        await page.locator('[data-pack-reveal]').waitFor({ state: 'hidden' });
        assert.deepEqual(JSON.parse(await read(ledgerKey)), { ...draw, pending: null });
        assert.equal(await read(academyKey), delivery);
        assert.deepEqual(errors, []);
        console.log(`PASS ${width}px ${entry}: ${start} to ${other}, paid draw ${sha(paid)}, one saved delivery ${sha(delivery)}.`);
      } finally {
        await context.close();
      }
    }
  }
} finally {
  await browser.close();
}
