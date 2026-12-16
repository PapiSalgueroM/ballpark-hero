/** Verify two real same-profile Stadium Tycoon admissions and a native Keeper swap. */
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { readFile } from 'node:fs/promises';
import { setTimeout as delay } from 'node:timers/promises';
import { chromium } from '../lib/playwrightLoader.mjs';

const width = Number(process.env.WIDTH || 390);
const port = Number(process.env.STADIUM_IDENTITY_PORT || 45331);
const control = process.env.STADIUM_IDENTITY_CONTROL;
assert(!control || control === 'repeat-id', 'Unknown Stadium identity control.');
const origin = `http://127.0.0.1:${port}`;
const path = '/stadium-tycoon';
const fixture = origin + '/__stadium_identity_fixture';
const now = Date.parse('2026-12-12T14:00:00Z');
const key = 'stadiumTycoonSaveV1';
const backup = key + '.broken-2026-12-12T13-59-59';
const clubName = 'Northquay Swifts';
const identityCheck = 'Separate Stadium careers must have different IDs';
const entry = (await readFile('dist/index.html', 'utf8')).match(/assets\/index-[^"']+\.js/)?.[0];
assert(entry, 'The exact build entry must be present.');
const server = spawn(process.execPath, ['scripts/lib/hostLikeServer.mjs', 'dist', String(port)], {
  stdio: 'inherit', windowsHide: true,
});
const button = (page, name) => page.getByRole('button', { name, exact: true });
const raw = page => page.evaluate(key => localStorage.getItem(key), key);
const set = (page, address, value) => page.evaluate(([address, value]) => localStorage.setItem(address, value), [address, value]);

let browser;
const contexts = [];
let fired = false;
try {
  for (let attempt = 0; !(await fetch(origin + '/robots.txt').then(response => response.ok, () => false)); attempt++) {
    if (attempt >= 49) throw new Error('Loopback build did not start.');
    await delay(200);
  }
  browser = await chromium.launch({ headless: true });
  const errors = [];

  async function fresh(forcedWords = null) {
    const context = await browser.newContext({ viewport: { width, height: 900 }, serviceWorkers: 'block', reducedMotion: 'reduce' });
    contexts.push(context);
    await context.route('**/*', route => new URL(route.request().url()).origin === origin ? route.continue() : route.abort());
    await context.routeWebSocket('**/*', socket => socket.close());
    await context.route(fixture, route => route.fulfill({ contentType: 'text/html', body: '<title>Stadium identity fixtures</title>' }));
    await context.clock.install({ time: now - 60000 });
    await context.clock.pauseAt(now);
    await context.addInitScript(({ site, forcedWords }) => {
      if (location.origin !== site || !forcedWords) return;
      const original = crypto.getRandomValues.bind(crypto);
      crypto.getRandomValues = values => {
        if (values instanceof Uint32Array && values.length === 4) {
          values.set(forcedWords);
          return values;
        }
        return original(values);
      };
    }, { site: origin, forcedWords });
    const page = await context.newPage();
    page.setDefaultTimeout(25000);
    page.on('pageerror', error => errors.push(error.message));
    await page.goto(fixture);
    await set(page, 'cookie-consent', 'essential');
    await set(page, 'rules-gate-seen:' + path, '1');
    await page.goto(origin + path);
    const help = page.getByRole('dialog', { name: 'How Stadium Tycoon works' });
    await help.getByRole('button', { name: 'Close the rules' }).click();
    await page.locator('[data-room="league"]').click();
    await page.locator('[data-club-name-pick]').getByRole('button', { name: clubName, exact: true }).click();
    await page.waitForFunction(([key, clubName]) => JSON.parse(localStorage.getItem(key) ?? '{}').clubName === clubName, [key, clubName]);
    const save = await raw(page);
    return { page, save, state: JSON.parse(save) };
  }

  async function buyTicket(page) {
    await page.locator('[data-room="stadium"]').click();
    await page.locator('[data-office-panel="upgrades"]').click();
    await page.getByRole('button', { name: /Ticket Office/ }).click();
    await page.waitForFunction(key => JSON.parse(localStorage.getItem(key) ?? '{}').levels?.tickets === 1, key);
  }

  console.log(`Stadium identity build ${entry}, viewport ${width}px.`);
  const first = await fresh();
  assert.match(first.state.worldId, /^[a-f0-9]{32}$/);
  const repeated = control ? first.state.worldId.match(/.{8}/g).map(word => Number.parseInt(word, 16)) : null;
  const second = await fresh(repeated);
  assert.match(second.state.worldId, /^[a-f0-9]{32}$/);
  const { worldId: firstId, ...firstProfile } = first.state;
  const { worldId: secondId, ...secondProfile } = second.state;
  assert.deepEqual(secondProfile, firstProfile);
  assert.equal(firstProfile.savedAt, now);
  assert.equal(firstProfile.league.seed, 820895488);
  if (control) {
    assert.equal(second.save, first.save);
    fired = true;
  }
  assert.notEqual(secondId, firstId, identityCheck);

  const { page } = second;
  await set(page, backup, first.save);
  await page.reload();
  await button(page, 'Put that save back').waitFor();
  assert.equal(await raw(page), second.save);
  await buyTicket(page);
  const upgraded = await raw(page);
  assert.equal(JSON.parse(upgraded).worldId, secondId);
  await button(page, 'Put that save back').click();
  await page.waitForFunction(([key, expected]) => localStorage.getItem(key) === expected, [key, first.save]);
  await page.locator('[data-room="stadium"]').waitFor();
  assert.equal(await raw(page), first.save);
  assert(await page.evaluate(([key, upgraded]) => Object.keys(localStorage)
    .some(address => address.startsWith(key + '.broken-') && localStorage.getItem(address) === upgraded), [key, upgraded]));

  await page.goto(fixture);
  const ready = { ...first.state, lifetime: 4_000_000 };
  await set(page, key, JSON.stringify(ready));
  await page.goto(origin + path);
  await button(page, 'Review selling up').click();
  await page.getByRole('dialog', { name: 'Sell up review' }).getByRole('button', { name: 'Sell and restart', exact: true }).click();
  await page.waitForFunction(key => JSON.parse(localStorage.getItem(key) ?? '{}').rep === 1, key);
  const sold = JSON.parse(await raw(page));
  assert.equal(sold.worldId, firstId);
  assert.equal(sold.clubName, clubName);

  await first.page.goto(fixture);
  const earlier = JSON.stringify(firstProfile);
  await set(first.page, key, earlier);
  await first.page.goto(origin + path);
  await first.page.locator('[data-room="stadium"]').waitFor();
  assert.equal(await raw(first.page), earlier);
  await buyTicket(first.page);
  const earlierPurchase = JSON.parse(await raw(first.page));
  assert.equal(Object.hasOwn(earlierPurchase, 'worldId'), false);
  assert.equal(earlierPurchase.levels.tickets, 1);
  assert.deepEqual(errors, []);
  console.log(`PASS ${width}px, independent same-profile IDs, locked exact restore, prestige and older-ID omission.`);
} catch (error) {
  const expected = fired && error.code === 'ERR_ASSERTION' && error.message.startsWith(identityCheck);
  if (expected) console.error('CONTROL FIRED: forcing the same minted ID made two real named saves byte-identical.');
  console.error(error);
  process.exitCode = control && !expected ? 2 : 1;
} finally {
  for (const context of contexts) await context.close();
  await browser?.close();
  if (server.exitCode === null && server.signalCode === null) {
    const ended = once(server, 'exit');
    server.kill();
    await ended;
  }
}
