import '../lib/offlineTransport.cjs';
import assert from 'node:assert/strict';
import { chromium } from '../lib/playwrightLoader.mjs';

// Serve an existing build with hostLikeServer. CC_SIGNING_BUNDLE pins its app entry when supplied.
const site = new URL(process.env.BASE ?? 'http://127.0.0.1:4173');
assert(site.protocol === 'http:' && site.hostname === '127.0.0.1');
const route = '/contract-chaos';
const key = 'dukb-contract-chaos-v1';
const legacy = {
  played: 7, best: 86, total: 401,
  daily: { date: '2026-11-21', score: 65, club: 'Old Club', verdict: 'Old verdict' },
};
const original = JSON.stringify(legacy);
const browser = await chromium.launch({ args: ['--no-proxy-server', '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1'] });

try {
  for (const width of [390, 1280]) {
    const context = await browser.newContext({
      viewport: { width, height: 844 }, hasTouch: width === 390, reducedMotion: 'reduce', serviceWorkers: 'block',
      storageState: { cookies: [], origins: [{ origin: site.origin, localStorage: [
        { name: key, value: original },
        { name: 'cookie-consent', value: 'essential' },
        { name: 'rules-gate-seen:' + route, value: '1' },
      ] }] },
    });
    try {
      await context.route('**/*', request => new URL(request.request().url()).origin === site.origin
        && ['GET', 'HEAD'].includes(request.request().method()) ? request.continue() : request.abort());
      await context.routeWebSocket('**/*', socket => socket.close());
      await context.addInitScript(saveKey => {
        // This Free Play draw has a rotation offer that can be countered for a starting role.
        Math.random = () => 0.12;
        window.ccSigningProbe = { refuse: false, attempts: [] };
        const originalSet = Storage.prototype.setItem;
        Storage.prototype.setItem = function (name, bytes) {
          if (this === localStorage && name === saveKey) {
            const { refuse, attempts } = window.ccSigningProbe;
            attempts.push({ bytes, refused: refuse });
            if (refuse) return;
          }
          originalSet.call(this, name, bytes);
        };
      }, key);

      const page = await context.newPage();
      page.setDefaultTimeout(20000);
      const errors = [];
      page.on('pageerror', error => errors.push(error.message));
      const button = name => page.getByRole('button', { name, exact: true });
      const bytes = () => page.evaluate(saveKey => localStorage.getItem(saveKey), key);
      await page.goto(new URL('/club-manager', site).href, { waitUntil: 'domcontentloaded' });
      await button('How to play').click();
      const link = page.getByRole('dialog', { name: 'How to Play Club Manager' })
        .getByRole('link', { name: 'Play as a player agent', exact: true });
      assert.equal(await link.getAttribute('href'), route);
      await link.click();
      await page.waitForURL(new URL(route, site).href);
      const bundle = await page.locator('script[type="module"][src^="/assets/index-"]').getAttribute('src');
      assert(bundle, 'The agent page must be served from a built artifact.');
      if (process.env.CC_SIGNING_BUNDLE) assert.equal(bundle, '/assets/' + process.env.CC_SIGNING_BUNDLE);

      assert.equal(await bytes(), original);
      await button('Deal me a client').click();
      const offer = page.getByRole('button', { name: /a year,/ }).first();
      await offer.click();
      const forClient = page.getByText(/^For .+, \d+, rated /);
      const club = await forClient.locator('..').getByRole('heading', { level: 2 }).innerText();
      const clientLine = await forClient.innerText();
      const client = /^For (.+?), \d+,/.exec(clientLine)?.[1];
      assert(client, clientLine);
      const wage = page.getByText('Wage', { exact: true }).locator('xpath=following-sibling::dd[1]');
      assert.equal(await wage.innerText(), '€2.1M a year');
      await button('Counter for a starting role').click();
      assert.equal(await wage.innerText(), '€1.8M a year');

      await page.evaluate(() => { window.ccSigningProbe.refuse = true; });
      await button('Sign here').click();
      await page.getByRole('alert').filter({ hasText: /Could not save this signing/ }).waitFor();
      assert(await button('All offers').isDisabled());
      assert.equal(await page.getByRole('heading', { name: 'Season 1 of 5' }).count(), 0);
      assert.equal(await bytes(), original);
      const firstAttempt = await page.evaluate(() => window.ccSigningProbe.attempts);
      assert.equal(firstAttempt.length, 1);
      assert.equal(firstAttempt[0].refused, true);

      await page.evaluate(() => { window.ccSigningProbe.refuse = false; });
      await button('Retry signing').click();
      await page.getByRole('heading', { name: 'Season 1 of 5' }).waitFor();
      await page.getByText(/starter, played/i).waitFor();
      const accepted = await bytes();
      assert.equal(accepted, firstAttempt[0].bytes);
      assert.deepEqual(await page.evaluate(() => window.ccSigningProbe.attempts), [
        firstAttempt[0], { bytes: accepted, refused: false },
      ]);
      const saved = JSON.parse(accepted);
      assert.equal(saved.played, legacy.played + 1);
      assert.deepEqual(saved.daily, legacy.daily);
      assert.equal(saved.recent.length, 1);
      const receipt = saved.recent[0];
      assert.deepEqual([receipt.player, receipt.club, receipt.mode], [client, club, 'free']);
      assert.equal(saved.total, legacy.total + receipt.score);
      assert.equal(saved.best, Math.max(legacy.best, receipt.score));
      for (let season = 2; season <= 5; season++) {
        await button('Play the next season').click();
        await page.getByRole('heading', { name: 'Season ' + season + ' of 5' }).waitFor();
      }
      assert.match(await page.getByText(/^Season 5, age /).locator('..').innerText(), new RegExp(' to ' + receipt.finalOvr + '\\b'));

      await page.reload({ waitUntil: 'domcontentloaded' });
      const recent = page.getByRole('region', { name: 'Recent clients' });
      await recent.getByText('Recent clients', { exact: true }).click();
      await recent.getByText(client, { exact: true }).waitFor();
      await recent.getByText(club, { exact: true }).waitFor();
      await recent.getByText(receipt.score + '/100', { exact: true }).waitFor();
      assert.equal(await bytes(), accepted);
      assert.deepEqual(await page.evaluate(() => window.ccSigningProbe.attempts), []);
      assert.deepEqual(errors, []);
      console.log(`PASS Contract Chaos ${width}px ${bundle}. Manager Help link, refused signature, same receipt, five seasons, saved client after reload.`);
    } finally {
      await context.close();
    }
  }
} finally {
  await browser.close();
}
