import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { setTimeout as delay } from 'node:timers/promises';
import { chromium } from '../lib/playwrightLoader.mjs';

const port = Number(process.env.NHL_GOALIE_PORT || '45449');
const omitRoster = process.env.NHL_GOALIE_CONTROL === 'omit-roster';
const base = 'http://127.0.0.1:' + port;
const expected = await readFile('dist/index.html', 'utf8');
const host = spawn(process.execPath, ['scripts/lib/hostLikeServer.mjs', 'dist', String(port)], { windowsHide: true, stdio: 'ignore' });
const names = ['Jonathan Quick', 'Darcy Kuemper'];
let browser;
try {
  let ready = false;
  for (let i = 0; i < 40 && !ready; i++) {
    ready = await fetch(base + '/').then(response => response.text()).then(body => body === expected, () => false);
    if (!ready) await delay(150);
  }
  assert(ready, 'Use the exact local build.');
  console.log('entry ' + expected.match(/\/assets\/index-[\w-]+\.js/)?.[0]);
  browser = await chromium.launch();
  for (const width of [390, 1280]) {
    const context = await browser.newContext({ viewport: { width, height: 844 }, reducedMotion: 'reduce', serviceWorkers: 'block', storageState: { cookies: [], origins: [{ origin: base, localStorage: [{ name: 'cookie-consent', value: 'essential' }] }] } });
    const submits = [];
    let rosterReads = 0;
    const headers = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': 'GET,POST,OPTIONS' };
    const json = (route, value) => route.fulfill({ json: value, headers });
    try {
      await context.routeWebSocket('**/*', socket => socket.close());
      await context.route('**/*', route => {
        const req = route.request();
        const url = new URL(req.url());
        if (url.origin === base) return route.continue();
        if (url.hostname !== 'flawuiqbvjobmkfkauhw.supabase.co') return route.abort();
        if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers });
        if (url.pathname === '/rest/v1/nhl_players' && req.method() === 'GET' && url.searchParams.get('position') === 'eq.G') {
          rosterReads++;
          return json(route, omitRoster ? [] : [...names, names[0]].map(full_name => ({ full_name })));
        }
        if (url.pathname === '/rest/v1/nhl_player_stats' && req.method() === 'GET') return json(route, []);
        if (url.pathname === '/functions/v1/nhl-connect4-validate' && req.method() === 'POST') {
          submits.push(req.postDataJSON());
          return json(route, { valid: false, unverified: true, reason: 'Fixture retry, please try again.' });
        }
        return route.abort();
      });
      const page = await context.newPage();
      const errors = [];
      page.on('pageerror', error => errors.push(error.message));
      await page.goto(base + '/nhl-connect-4');
      await page.getByRole('button', { name: /^Empty square,/ }).first().click();
      const input = page.getByPlaceholder('Enter any NHL player (any era)...');
      for (const name of names) {
        await input.fill(name.split(' ').at(-1));
        const option = page.getByRole('option', { name, exact: true });
        await option.waitFor({ timeout: 3500 }).catch(() => {});
        assert.equal(await option.count(), 1, name + ' must appear exactly once from the roster.');
        await option.click();
        assert.equal(submits.at(-1).playerName, name);
        assert.ok(submits.at(-1).rowAttribute && submits.at(-1).columnAttribute);
        await page.getByText('Fixture retry, please try again.', { exact: true }).waitFor();
        assert.equal(await page.getByRole('button', { name: new RegExp('^' + name + ',') }).count(), 0);
        await page.getByText("Red's Turn", { exact: true }).waitFor();
      }
      assert.equal(rosterReads, 1);
      assert.equal(submits.length, 2);
      assert.deepEqual(errors, []);
      console.log(width + 'px: two exact goalie options, original clue payloads and no disc or lost turn on refusal.');
    } finally { await context.close(); }
  }
} finally {
  await browser?.close();
  host.kill();
}
