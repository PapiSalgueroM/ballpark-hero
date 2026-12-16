import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { setTimeout as delay } from 'node:timers/promises';
import { chromium } from '../lib/playwrightLoader.mjs';

const port = Number(process.env.FO_WORLD_PORT || 45294);
const site = 'http://127.0.0.1:' + port;
const cases = [
  ['/front-office', 'front-office-save-v1', /Seattle Seahawks/],
  ['/nba-front-office', 'nba-front-office-save-v1', /Boston Celtics/],
  ['/mlb-front-office', 'mlb-front-office-save-v1', /New York Yankees/],
  ['/nhl-front-office', 'nhl-front-office-save-v1', /Boston Bruins/],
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
  for (const width of [390, 1280]) for (const [route, key, team] of cases) {
    const context = await browser.newContext({
      viewport: { width, height: 844 }, reducedMotion: 'reduce', serviceWorkers: 'block',
      storageState: { cookies: [], origins: [{ origin: site, localStorage: [{ name: 'cookie-consent', value: 'essential' }] }] },
    });
    try {
      await context.route('**/*', request => new URL(request.request().url()).origin === site ? request.continue() : request.abort());
      await context.routeWebSocket('**/*', socket => socket.close());
      const page = await context.newPage();
      page.setDefaultTimeout(15000);
      const raw = () => page.evaluate(storageKey => localStorage.getItem(storageKey), key);
      const failures = [];
      page.on('pageerror', error => failures.push(error.message));
      await page.goto(site + route, { waitUntil: 'domcontentloaded' });
      await page.getByRole('button', { name: team }).click();
      await page.waitForFunction(storageKey => localStorage.getItem(storageKey) !== null, key);
      const initial = await raw();
      const { worldId } = JSON.parse(initial);
      assert.match(worldId, /^[a-f0-9]{32}$/, route + ' opening save has a world ID');
      assert(!ids.has(worldId), 'Each admission has its own world ID');
      ids.add(worldId);

      await page.locator('[data-gm-press] button:visible').first().click();
      await page.waitForFunction(({ storageKey, before }) => localStorage.getItem(storageKey) !== before, { storageKey: key, before: initial });
      const accepted = await raw();
      const state = JSON.parse(accepted);
      assert.equal(state.worldId, worldId);
      await page.reload({ waitUntil: 'domcontentloaded' });
      await page.getByText(team).first().waitFor();
      assert.ok(await raw() === accepted, 'Reopening must keep the exact accepted decision');

      delete state.worldId;
      const legacy = JSON.stringify(state);
      await page.evaluate(({ storageKey, bytes }) => localStorage.setItem(storageKey, bytes), { storageKey: key, bytes: legacy });
      await page.reload({ waitUntil: 'domcontentloaded' });
      await page.getByText(team).first().waitFor();
      assert.ok(await raw() === legacy, 'An earlier save format must reopen byte for byte');
      assert.deepEqual(failures, []);
      console.log(`${route} at ${width}px: new ID, saved press decision and exact earlier format verified.`);
    } finally {
      await context.close();
    }
  }
  assert.equal(ids.size, 8);
} finally {
  try { await browser?.close(); } finally { host.kill(); }
}
