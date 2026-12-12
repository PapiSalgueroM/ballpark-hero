import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { setTimeout as delay } from 'node:timers/promises';
import { chromium } from '../lib/playwrightLoader.mjs';

const port = Number(process.env.COLLEGE_WORLD_PORT || 45301);
const site = 'http://127.0.0.1:' + port;
const cases = [
  ['/cfb-dynasty', 'cfb-dynasty-save-v1', /^Alabama Prestige/, 'Week'],
  ['/cbb-dynasty', 'cbb-dynasty-save-v1', /^Duke Prestige/, 'Round'],
];
const host = spawn(process.execPath, ['scripts/lib/hostLikeServer.mjs', 'dist', String(port)], { stdio: 'inherit', windowsHide: true });
const ids = new Set();
let browser;

try {
  for (let attempt = 0; !(await fetch(site + '/robots.txt').then(res => res.ok, () => false)); attempt++) {
    assert(attempt < 60, 'The built site did not start');
    await delay(200);
  }
  browser = await chromium.launch();
  for (const width of [390, 1280]) for (const [route, key, school, period] of cases) {
    const context = await browser.newContext({
      viewport: { width, height: 844 }, reducedMotion: 'reduce', serviceWorkers: 'block',
      storageState: { cookies: [], origins: [{ origin: site, localStorage: [{ name: 'cookie-consent', value: 'essential' }] }] },
    });
    try {
      await context.route('**/*', request => new URL(request.request().url()).origin === site ? request.continue() : request.abort());
      await context.routeWebSocket('**/*', socket => socket.close());
      await context.addInitScript(({ storageKey, dropId }) => {
        const setItem = Storage.prototype.setItem;
        Storage.prototype.setItem = function (name, value) {
          if (this === localStorage && storageKey === name && this.getItem(name) === null) {
            if (!window.refusedDynastyBytes) {
              window.refusedDynastyBytes = value;
              throw new DOMException('Fixture quota refusal', 'QuotaExceededError');
            }
            if (dropId) {
              const saved = JSON.parse(value);
              if (!saved.st.worldId) throw new Error('World ID control did not change the opening save');
              delete saved.st.worldId;
              value = JSON.stringify(saved);
            }
          }
          return setItem.call(this, name, value);
        };
      }, { storageKey: key, dropId: process.env.COLLEGE_WORLD_CONTROL === 'drop-id' });
      const page = await context.newPage();
      page.setDefaultTimeout(15000);
      const read = () => page.evaluate(name => localStorage.getItem(name), key);
      const choosePlay = () => page.getByRole('button', { name: 'Play', exact: true }).click();
      await page.goto(site + route, { waitUntil: 'domcontentloaded' });
      await page.getByRole('button', { name: school }).click();
      const retry = page.getByRole('button', { name: 'Retry save' });
      await retry.waitFor();
      const attempted = await page.evaluate(() => window.refusedDynastyBytes);
      assert.equal(await read(), null, 'The refused opening must leave storage empty');
      const opening = JSON.parse(attempted);
      assert.match(opening.st.worldId, /^[a-f0-9]{32}$/);
      assert(!ids.has(opening.st.worldId), 'Each initial save has its own world ID');
      ids.add(opening.st.worldId);

      await retry.click();
      await page.waitForFunction(name => localStorage.getItem(name) !== null, key);
      assert.ok(await read() === attempted, 'Retry must write the exact prepared world');
      await page.getByRole('button', { name: 'Play', exact: true }).waitFor();
      await choosePlay();
      await page.getByRole('button', { name: `Play ${period} 1`, exact: true }).click();
      await page.waitForFunction(name => JSON.parse(localStorage.getItem(name)).st.round === 2, key);
      const accepted = await read();
      const state = JSON.parse(accepted);
      assert.equal(state.st.worldId, opening.st.worldId);
      await page.reload({ waitUntil: 'domcontentloaded' });
      await choosePlay();
      await page.getByRole('button', { name: `Play ${period} 2`, exact: true }).waitFor();
      assert.ok(await read() === accepted, 'The new world must reopen with its accepted bytes');

      delete state.st.worldId;
      const old = JSON.stringify(state);
      await page.evaluate(({ name, value }) => localStorage.setItem(name, value), { name: key, value: old });
      await page.reload({ waitUntil: 'domcontentloaded' });
      await choosePlay();
      await page.getByRole('button', { name: `Play ${period} 2`, exact: true }).waitFor();
      assert.ok(await read() === old, 'Reopening the earlier format must keep its exact bytes');
      console.log(`${route} at ${width}px: exact opening retry, stable played world and unchanged earlier format verified.`);
    } finally {
      await context.close();
    }
  }
  assert.equal(ids.size, 4);
} finally {
  try { await browser?.close(); } finally { host.kill(); }
}
