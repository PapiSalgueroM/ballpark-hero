// Run against the local production preview. A new player must reach the
// throwback draft from a cold visit without loading the board in the creator.
import assert from 'node:assert/strict';
import { chromium } from '../lib/playwrightLoader.mjs';

const origin = 'http://127.0.0.1:' + Number(process.env.PORT || 4173);
const saveKey = 'nba-my-career-save-v1';
const browser = await chromium.launch({ timeout: 180000 });
try {
  const context = await browser.newContext({
    viewport: { width: 390, height: 810 }, hasTouch: true, reducedMotion: 'reduce', serviceWorkers: 'block',
    storageState: { cookies: [], origins: [{ origin, localStorage: [{ name: 'cookie-consent', value: 'essential' }] }] },
  });
  const requests = [];
  await context.route('**/*', route => {
    const url = new URL(route.request().url());
    if (url.origin !== origin || route.request().method() !== 'GET') return route.abort();
    if (/NbaMyCareerBoard-.*\.js$/.test(url.pathname)) requests.push(url.pathname);
    return route.continue();
  });
  const page = await context.newPage();
  page.setDefaultTimeout(60000);
  const errors = [];
  page.on('pageerror', err => errors.push(err.message));
  const tap = name => page.getByRole('button', { name, exact: typeof name === 'string' }).tap();
  await page.goto(origin + '/nba-my-career', { waitUntil: 'domcontentloaded' });
  await tap(/Let.s Play!/);
  await page.getByRole('textbox', { name: 'Your player name' }).fill('Casey Grant');
  await tap(/2003-04 throwback/);
  await tap('C');
  await tap(/Paint Beast/);
  const readSave = () => page.evaluate(key => JSON.parse(localStorage.getItem(key)), saveKey);
  assert.equal(await readSave(), null);
  assert.equal(requests.length, 0, 'The board loaded before the draft was requested');
  const start = Date.now();
  await tap('Enter the draft');
  await page.waitForFunction(key => !!localStorage.getItem(key), saveKey);
  const elapsed = Date.now() - start;
  const { c } = await readSave();
  assert.equal(c.name, 'Casey Grant');
  assert.equal(c.pos, 'C');
  assert.equal(c.eraId, 'y2004');
  assert.equal(c.archetype.id, 'paintbeast');
  assert.equal(requests.length, 1);
  assert.deepEqual(errors, []);
  console.log('NBA draft saved the selected athlete in', elapsed, 'ms, with one board request.');
} finally {
  await browser.close();
}
