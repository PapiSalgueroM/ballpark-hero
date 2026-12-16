import '../lib/offlineTransport.cjs';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { chromium } from '../lib/playwrightLoader.mjs';

const base = new URL(process.env.BASE || 'http://127.0.0.1:45526');
assert(base.protocol === 'http:' && base.hostname === '127.0.0.1');
const route = '/stadium-tycoon';
const ledgerKey = 'tycoonRewardsV1';
const academyKey = 'wonderkidFactoryV1';
const now = Date.parse('2026-12-15T21:00:00Z');
const widths = process.env.WIDTH ? [Number(process.env.WIDTH)] : [390, 1280];
const entry = process.env.TYCOON_PACK_BUNDLE;
assert(/^index-[\w-]+\.js$/.test(entry || ''), 'Set TYCOON_PACK_BUNDLE to the exact compiled entry.');
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const source = fileURLToPath(new URL('../../src', import.meta.url));
const model = await build({
  bundle: true, platform: 'node', format: 'esm', write: false, logLevel: 'error',
  alias: { '@': source },
  stdin: { resolveDir: source, contents: `
    export { newFactory, serialize } from './lib/wonderkidFactory';
    export { creditFullTimes, newLedger } from './lib/tycoonRewards';
  ` },
});
const { newFactory, serialize, creditFullTimes, newLedger } = await import(
  'data:text/javascript;base64,' + Buffer.from(model.outputFiles[0].contents).toString('base64'));
const academy = serialize(newFactory(now, 856));
const ledger = creditFullTimes(newLedger(246), Array.from({ length: 25 }, (_, n) => ({
  totalMatches: n + 1, result: 'win', away: false,
})));
assert.equal(ledger.earned, 75);
const prior = JSON.stringify(ledger);

const browser = await chromium.launch({ args: ['--no-proxy-server', '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1'] });
try {
  for (const width of widths) {
    const context = await browser.newContext({
      viewport: { width, height: 844 }, reducedMotion: 'reduce', serviceWorkers: 'block',
      storageState: { cookies: [], origins: [{ origin: base.origin, localStorage: [
        { name: 'cookie-consent', value: 'essential' }, { name: 'rules-gate-seen:' + route, value: '1' },
        { name: ledgerKey, value: prior }, { name: academyKey, value: academy },
      ] }] },
    });
    try {
      await context.route('**/*', request => new URL(request.request().url()).origin === base.origin &&
        ['GET', 'HEAD'].includes(request.request().method()) ? request.continue() : request.abort());
      await context.routeWebSocket('**/*', socket => socket.close());
      await context.clock.install({ time: now - 60000 });
      await context.clock.pauseAt(now);
      const page = await context.newPage();
      page.setDefaultTimeout(12000);
      const errors = [];
      page.on('pageerror', error => errors.push(error.message));
      const read = key => page.evaluate(key => localStorage.getItem(key), key);
      const openPacks = async () => {
        const mode = page.locator('[data-room="academy"]');
        const help = page.getByRole('dialog', { name: 'How Stadium Tycoon works' });
        const close = help.getByRole('button', { name: 'Close the rules' });
        await mode.or(close).first().waitFor();
        if (await close.isVisible()) await close.click();
        await mode.click();
        await page.getByRole('button', { name: /^.*Packs.*gem/i }).click();
        await page.locator('[data-packs-panel]').waitFor();
      };
      await page.goto(new URL(route, base).href, { waitUntil: 'domcontentloaded' });
      assert.equal(await page.locator('script[type="module"][src^="/assets/index-"]').getAttribute('src'), '/assets/' + entry);
      await openPacks();
      assert.equal(await read(ledgerKey), prior);
      const originalAcademy = await read(academyKey);
      assert(originalAcademy);

      await page.evaluate(({ ledgerKey, academyKey }) => {
        const set = Storage.prototype.setItem;
        const record = { refuse: true, ledger: [], academy: [] };
        window.tycoonPackWrite = record;
        Storage.prototype.setItem = function (key, raw) {
          if (this === localStorage && key === ledgerKey) {
            record.ledger.push(raw);
            if (record.refuse) return;
          }
          if (this === localStorage && key === academyKey) record.academy.push(raw);
          set.call(this, key, raw);
        };
      }, { ledgerKey, academyKey });
      const club = page.locator('[data-open-pack="club"]');
      const reveal = page.locator('[data-pack-reveal]');
      const refused = page.locator('[data-pack-save-blocked]');
      const welcome = page.getByRole('button', { name: 'Welcome him in', exact: true });
      const attempts = () => page.evaluate(() => window.tycoonPackWrite);
      assert.equal(await club.innerText(), 'Open for 71 gems');
      await club.click();
      await page.evaluate(key => navigator.locks.request('dukb-career-save:' + key, () => undefined), academyKey);
      await page.getByText('Checking academy save...', { exact: true }).waitFor({ state: 'detached' });
      assert.equal((await attempts()).ledger.length, 1, 'The real Club Pack click attempted one ledger write.');
      assert.equal(await read(ledgerKey), prior);
      assert(await refused.isVisible(), 'TYCOON_PACK_SILENT_REFUSAL: the browser must show the refused purchase.');
      assert.equal(await reveal.count(), 0);
      assert.equal(await read(academyKey), originalAcademy);
      assert.deepEqual((await attempts()).academy, []);

      await page.evaluate(() => { window.tycoonPackWrite.refuse = false; });
      await club.click();
      await welcome.waitFor();
      assert.equal(await refused.count(), 0);
      const accepted = await read(ledgerKey);
      const deliveries = await read(academyKey);
      const prepared = (await attempts()).ledger;
      assert.deepEqual(prepared, [accepted, accepted], 'Retry must save the very same pack as the refused purchase.');
      const savedLedger = JSON.parse(accepted);
      assert.equal(savedLedger.earned, 75);
      assert.equal(savedLedger.spent, 71);
      assert.equal(savedLedger.opened.club, 1);
      assert.equal(savedLedger.pending.pack, 'club');
      assert.equal(savedLedger.pending.seq, 1);
      assert.equal(JSON.parse(deliveries).packsDelivered, 1);
      assert.equal(JSON.parse(deliveries).prospects.filter(player => player.name === savedLedger.pending.kid.name).length, 1);

      await page.reload({ waitUntil: 'domcontentloaded' });
      await openPacks();
      await welcome.waitFor();
      assert.equal(await read(ledgerKey), accepted);
      assert.equal(await read(academyKey), deliveries);
      await welcome.click();
      await reveal.waitFor({ state: 'hidden' });
      assert.deepEqual(JSON.parse(await read(ledgerKey)), { ...savedLedger, pending: null });
      assert.equal(await read(academyKey), deliveries);
      assert.deepEqual(errors, []);
      console.log(`PASS ${width}px ${entry}: rejected silent Club Pack write, paid 71 gems once, reopened one delivery and kept exact ledger SHA256 ${sha(accepted)}.`);
    } finally {
      await context.close();
    }
  }
} finally {
  await browser.close();
}
