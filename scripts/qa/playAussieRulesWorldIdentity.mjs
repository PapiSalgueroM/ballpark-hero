import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { setTimeout as delay } from 'node:timers/promises';
import { chromium } from '../lib/playwrightLoader.mjs';

const port = Number(process.env.AUSSIE_WORLD_PORT || 45302);
const site = 'http://127.0.0.1:' + port;
const route = '/aussie-rules-manager';
const key = 'aussie-rules-manager-save-v2';
const dropId = process.env.AUSSIE_WORLD_CONTROL === 'drop-id';
const host = spawn(process.execPath, ['scripts/lib/hostLikeServer.mjs', 'dist', String(port)], { stdio: 'inherit', windowsHide: true });
let browser;

try {
  for (let attempt = 0; !(await fetch(site + '/robots.txt').then(res => res.ok, () => false)); attempt++) {
    assert(attempt < 60, 'The built site did not start');
    await delay(200);
  }
  browser = await chromium.launch();
  const ids = new Set();
  for (const width of [390, 1280]) {
    const context = await browser.newContext({ viewport: { width, height: 844 }, reducedMotion: 'reduce', serviceWorkers: 'block' });
    try {
      await context.route('**/*', request => new URL(request.request().url()).origin === site ? request.continue() : request.abort());
      await context.routeWebSocket('**/*', socket => socket.close());
      await context.addInitScript(({ site, route, key, dropId }) => {
        if (location.origin !== site) return;
        localStorage.setItem('cookie-consent', 'essential');
        localStorage.setItem('rules-gate-seen:' + route, '1');
        Math.random = () => 0.125;
        const set = Storage.prototype.setItem;
        Storage.prototype.setItem = function (name, value) {
          if (this === localStorage && name === key && this.getItem(name) === null) {
            if (!sessionStorage.getItem('aussie-world-refused')) {
              sessionStorage.setItem('aussie-world-refused', '1');
              window.refusedAussieBytes = value;
              throw new DOMException('Fixture quota refusal', 'QuotaExceededError');
            }
            if (dropId) {
              const save = JSON.parse(value);
              if (!save.worldId) throw new Error('The removal control did not change the opening save');
              delete save.worldId;
              value = JSON.stringify(save);
            }
          }
          return set.call(this, name, value);
        };
      }, { site, route, key, dropId });
      const page = await context.newPage();
      page.setDefaultTimeout(15000);
      const read = () => page.evaluate(name => localStorage.getItem(name), key);
      const pick = () => page.locator('[data-arl-club="club-00"]').click();
      const button = name => page.getByRole('button', { name, exact: true });
      await page.goto(site + route);
      await pick();
      await button('Retry save').waitFor();
      const proposed = await page.evaluate(() => window.refusedAussieBytes);
      const opening = JSON.parse(proposed);
      assert.match(opening.worldId, /^[a-f0-9]{32}$/);
      ids.add(opening.worldId);
      assert.equal(await read(), null);
      await button('Retry save').click();
      await page.waitForFunction(name => localStorage.getItem(name) !== null, key);
      assert.ok(await read() === proposed, 'Aussie Rules retry must save the exact prepared world');

      await page.getByText('Next match', { exact: true }).click();
      await page.locator('[data-arl-prepare="rest"]').click();
      await button('Play the whole match').click();
      await page.waitForFunction(name => JSON.parse(localStorage.getItem(name)).results.length === 9, key);
      const played = await read();
      const original = JSON.parse(played);
      assert.equal(original.worldId, opening.worldId);
      await page.reload();
      await page.getByText('Next match', { exact: true }).waitFor();
      assert.ok(await read() === played, 'Reload must retain the played world');

      await button('New career').click();
      await button('Start again').click();
      await pick();
      await page.waitForFunction(name => localStorage.getItem(name) !== null, key);
      const replacement = JSON.parse(await read());
      assert.equal(replacement.seed, opening.seed);
      assert.equal(replacement.myClub, opening.myClub);
      assert.match(replacement.worldId, /^[a-f0-9]{32}$/);
      ids.add(replacement.worldId);

      delete original.worldId;
      const earlier = JSON.stringify(original);
      await page.evaluate(({ key, earlier }) => localStorage.setItem(key, earlier), { key, earlier });
      await page.reload();
      await page.getByText('Next match', { exact: true }).click();
      await page.locator('[data-arl-result]').waitFor();
      assert.ok(await read() === earlier, 'Earlier full seasons must reopen byte for byte');
      console.log(`Aussie Rules at ${width}px saved two distinct same-seed worlds and reopened the original match and earlier format.`);
    } finally {
      await context.close();
    }
  }
  assert.equal(ids.size, 4);
} finally {
  try { await browser?.close(); } finally { host.kill(); }
}
