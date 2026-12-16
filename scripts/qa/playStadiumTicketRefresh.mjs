/** Exercise the real site Refresh button over an unsaved Stadium ticket offer. */
import '../lib/offlineTransport.cjs';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { readFile } from 'node:fs/promises';
import { setTimeout as delay } from 'node:timers/promises';
import { chromium } from '../lib/playwrightLoader.mjs';

const dist = process.env.STADIUM_TICKET_DIST || 'dist';
const width = Number(process.env.WIDTH || 390);
const port = Number(process.env.STADIUM_TICKET_PORT || 45519);
const origin = 'http://127.0.0.1:' + port;
const rootUrl = origin + '/';
const route = '/stadium-tycoon';
const key = 'stadiumTycoonSaveV1';
const academy = 'wonderkidFactoryV1';
const academyBytes = 'untouched academy bytes';
const now = Date.parse('2026-12-12T14:00:00Z');
const index = await readFile(dist + '/index.html', 'utf8');
const html = await readFile(dist + route + '/index.html', 'utf8');
const entry = index.match(/\/assets\/index-[\w-]+\.js/)?.[0];
assert(entry && html.includes(entry), 'Stadium snapshot must include the exact build entry.');
const server = spawn(process.execPath, ['scripts/lib/hostLikeServer.mjs', dist, String(port)],
  { stdio: 'ignore', windowsHide: true });

async function until(read, expected, message) {
  for (let count = 0; count < 120; count++) {
    if ((await read()) === expected) return;
    await delay(50);
  }
  assert.fail(message);
}

let browser;
try {
  await until(() => fetch(rootUrl).then(reply => reply.text(), () => null), index, 'Exact loopback mount failed.');
  assert.equal(await fetch(origin + route).then(reply => reply.text()), html);
  console.log(`Stadium Ticket Office build ${entry}, ${width}px.`);
  browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({
    viewport: { width, height: 844 }, reducedMotion: 'reduce', serviceWorkers: 'block',
    storageState: { cookies: [], origins: [{ origin, localStorage: [
      { name: 'cookie-consent', value: 'essential' },
      { name: 'rules-gate-seen:' + route, value: '1' },
      { name: academy, value: academyBytes },
    ] }] },
  });
  try {
    await context.route('**/*', route => new URL(route.request().url()).origin === origin ? route.continue() : route.abort());
    await context.routeWebSocket('**/*', socket => socket.close());
    await context.clock.install({ time: now - 60000 });
    await context.clock.pauseAt(now);
    await context.addInitScript(key => {
      const write = Storage.prototype.setItem;
      window.ticketWrite = { mode: 'accept', attempts: [] };
      Storage.prototype.setItem = function (name, bytes) {
        if (this !== localStorage || name !== key) return write.call(this, name, bytes);
        const probe = window.ticketWrite;
        probe.attempts.push([probe.mode, bytes]);
        if (probe.mode === 'quota') throw new DOMException('Fixture ticket quota', 'QuotaExceededError');
        if (probe.mode === 'ignore') return;
        write.call(this, name, bytes);
      };
    }, key);
    const page = await context.newPage();
    const errors = [];
    page.setDefaultTimeout(12000);
    page.on('pageerror', error => errors.push(error.message));
    await page.goto(origin + route, { waitUntil: 'domcontentloaded' });
    await page.evaluate(now => { Date.now = () => now; }, now);
    assert.equal(await page.evaluate(() => typeof navigator.locks?.request), 'function');
    const button = name => page.getByRole('button', { name, exact: typeof name === 'string' });
    const office = page.locator('[data-office-panel="upgrades"]');
    const close = button('Close the rules');
    await office.or(close).first().waitFor();
    if (await close.isVisible()) await close.click();
    await office.click();
    const read = name => page.evaluate(name => localStorage.getItem(name), name);
    await button(/Ticket Office/).click();
    await until(async () => JSON.parse(await read(key))?.levels?.tickets, 1, 'Ticket Office purchase did not save.');

    const offers = page.locator('[data-office-panel="tickets"]');
    await offers.click();
    await button('Premium').click();
    await until(async () => JSON.parse(await read(key))?.ticketPolicy, 'premium', 'Premium policy did not save.');
    const previous = await read(key);
    assert.equal(JSON.parse(previous).money, 15);
    const setMode = mode => page.evaluate(mode => { window.ticketWrite.mode = mode; }, mode);
    const attempts = () => page.evaluate(() => window.ticketWrite.attempts);
    await page.evaluate(() => { window.ticketWrite.attempts = []; });

    await setMode('quota');
    await button('Community').click();
    const retry = button('Retry save');
    await retry.waitFor();
    assert.equal(await button('Community').getAttribute('aria-pressed'), 'true');
    assert.equal(await read(key), previous);
    const pending = JSON.stringify({ ...JSON.parse(previous), ticketPolicy: 'community' });
    assert.deepEqual(await attempts(), [['quota', pending]]);

    // Advertise a different version only to the real UpdateNudge fetch.
    await page.route(rootUrl, route => {
      const req = route.request();
      if (req.resourceType() !== 'fetch' || req.method() !== 'GET') return route.fallback();
      return route.fulfill({ contentType: 'text/html', headers: { 'x-stadium-ticket-update': '1' },
        body: '<script type="module" src="/assets/index-ticket-refresh-fixture.js"></script>' });
    });
    await page.bringToFront();
    await Promise.all([
      page.waitForResponse(reply => reply.url() === rootUrl && reply.headers()['x-stadium-ticket-update'] === '1'),
      page.evaluate(() => {
        if (document.visibilityState !== 'visible') throw new Error('The update check needs a visible Stadium tab.');
        document.dispatchEvent(new Event('visibilitychange'));
      }),
    ]);
    // Let the toast render without advancing a Stadium simulation tick.
    await context.clock.runFor(64);
    const refresh = page.locator('[data-sonner-toast]').filter({ hasText: 'DoUKnowBall just got an update' })
      .getByRole('button', { name: 'Refresh', exact: true });
    await refresh.waitFor();
    const [paused] = await Promise.all([
      Promise.race([
        page.getByText('Not refreshed yet', { exact: true }).waitFor().then(() => true),
        page.waitForEvent('framenavigated', { predicate: frame => frame === page.mainFrame() }).then(() => false),
      ]),
      refresh.click().then(() => context.clock.runFor(64)),
    ]);
    if (!paused) {
      await page.waitForLoadState('domcontentloaded');
      assert.equal(await read(key), previous, 'The stale refresh should still have the exact earlier Premium bytes.');
      console.log('The new document opened on the earlier Premium save after the refused Community selection.');
    }
    assert(paused, 'Refresh reloaded the document before the ticket policy was saved.');
    assert.equal(await read(key), previous);
    assert.equal(await button('Community').getAttribute('aria-pressed'), 'true');
    await until(async () => (await attempts()).length, 2, 'Refresh did not retry the refused policy exactly once.');
    assert.deepEqual(await attempts(), [['quota', pending], ['quota', pending]]);

    await setMode('ignore');
    await retry.click();
    await until(async () => (await attempts()).length, 3, 'Silent refusal fixture did not receive the retry.');
    assert.equal(await read(key), previous);
    await setMode('accept');
    await retry.click();
    await retry.waitFor({ state: 'hidden' });
    assert.equal(await read(key), pending);
    assert.deepEqual(await attempts(), [['quota', pending], ['quota', pending], ['ignore', pending], ['accept', pending]]);
    await page.reload({ waitUntil: 'domcontentloaded' });
    await offers.click();
    assert.equal(await button('Community').getAttribute('aria-pressed'), 'true');
    assert.equal(await read(key), pending);
    assert.equal(await read(academy), academyBytes);
    assert.deepEqual(errors, []);
    console.log('PASS real Refresh held the refused policy and exact Retry reopened Community, $15 and Ticket Office level 1.');
  } finally {
    await context.close();
  }
} finally {
  await browser?.close();
  if (server.exitCode === null && server.signalCode === null) {
    const closed = once(server, 'exit');
    server.kill();
    await closed;
  }
}
