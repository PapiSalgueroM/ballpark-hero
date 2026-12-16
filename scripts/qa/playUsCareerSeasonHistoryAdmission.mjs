/** Reopen earlier career saves, record a live turn and hold damaged history through the built routes. */
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { readFile } from 'node:fs/promises';
import { setTimeout as delay } from 'node:timers/promises';
import { chromium } from '../lib/playwrightLoader.mjs';

const port = Number(process.env.US_CAREER_HISTORY_PORT || 45323);
const width = Number(process.env.WIDTH || 390);
const origin = `http://127.0.0.1:${port}`;
const entry = (await readFile('dist/index.html', 'utf8')).match(/assets\/index-[^"']+\.js/)?.[0];
assert(entry, 'The exact build entry must be present.');
const { sports: older } = JSON.parse(await readFile('scripts/data/usBoardFixture.json', 'utf8'));
const oldNba = JSON.parse(await readFile('src/test/fixtures/nbaOldSaves1103.json', 'utf8')).entries
  .find(entry => entry.key === 'board:mid').save;
const fields = { nba: 'ppg', mlb: 'hr', nfl: 'recYds', nhl: 'points' };
const sibling = 'classic history sibling bytes';
const siblingKey = 'dukb-career-history-proof-sibling';
const button = (page, name) => page.getByRole('button', { name, exact: true });
const server = spawn(process.execPath, ['scripts/lib/hostLikeServer.mjs', 'dist', String(port)], {
  stdio: 'inherit', windowsHide: true,
});

let browser;
let context;
try {
  for (let attempt = 0; !(await fetch(origin + '/robots.txt').then(response => response.ok, () => false)); attempt++) {
    if (attempt >= 49) throw new Error('Loopback build did not start.');
    await delay(200);
  }
  browser = await chromium.launch({ headless: true });
  context = await browser.newContext({ viewport: { width, height: 900 }, serviceWorkers: 'block' });
  await context.route('**/*', route => new URL(route.request().url()).origin === origin ? route.continue() : route.abort());
  await context.routeWebSocket('**/*', socket => socket.close());
  await context.addInitScript(site => {
    if (location.origin !== site) return;
    localStorage.setItem('cookie-consent', 'essential');
    Math.random = () => 0.44;
    const calls = [];
    window.careerHistoryWrites = calls;
    const write = Storage.prototype.setItem;
    const remove = Storage.prototype.removeItem;
    const localCareer = /^(nba|nfl|mlb|nhl)-my-career-save-v1/;
    Storage.prototype.setItem = function (key, value) {
      if (this === localStorage && localCareer.test(key)) calls.push(['write', key]);
      return write.call(this, key, value);
    };
    Storage.prototype.removeItem = function (key) {
      if (this === localStorage && localCareer.test(key)) calls.push(['remove', key]);
      return remove.call(this, key);
    };
    if (typeof navigator.locks?.request === 'function') {
      const lock = navigator.locks.request.bind(navigator.locks);
      navigator.locks.request = (name, ...args) => {
        if (name.startsWith('dukb-career-save:')) {
          const locks = JSON.parse(sessionStorage.getItem('career-history-locks') ?? '[]');
          sessionStorage.setItem('career-history-locks', JSON.stringify([...locks, name]));
        }
        return lock(name, ...args);
      };
    }
  }, origin);
  const page = await context.newPage();
  page.setDefaultTimeout(25000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto(origin + '/robots.txt');
  await page.evaluate(([key, value]) => localStorage.setItem(key, value), [siblingKey, sibling]);

  async function seed(path, key, raw) {
    await page.goto(origin + '/robots.txt');
    await page.evaluate(([key, raw]) => localStorage.setItem(key, raw), [key, raw]);
    await page.goto(origin + path);
  }
  async function checkExact(key, raw) {
    const snapshot = await page.evaluate(([key, siblingKey]) => ({
      raw: localStorage.getItem(key), sibling: localStorage.getItem(siblingKey), calls: window.careerHistoryWrites,
    }), [key, siblingKey]);
    assert.deepEqual(snapshot, { raw, sibling, calls: [] });
  }

  console.log(`Classic career history build ${entry}, viewport ${width}px.`);
  for (const [sport, field] of Object.entries(fields)) {
    const path = `/${sport}-my-career`;
    const key = `${sport}-my-career-save-v1`;
    const raw = sport === 'nba' ? JSON.stringify({ c: oldNba, phase: 'season', teamQuality: 80 }) : older[sport].saves.mid;
    const old = JSON.parse(raw);
    assert(old.c.seasons.length > 0);
    await seed(path, key, raw);
    await button(page, "Let's Play!").click();
    const play = button(page, `Play the ${old.c.year} season`);
    await play.waitFor();
    await page.getByText(/^Career so far:/).waitFor();
    await checkExact(key, raw);

    await play.click();
    await page.waitForFunction(([key, before]) => JSON.parse(localStorage.getItem(key) ?? '{}').c?.seasons?.length === before + 1, [key, old.c.seasons.length]);
    const accepted = await page.evaluate(key => localStorage.getItem(key), key);
    const current = JSON.parse(accepted);
    assert.deepEqual(current.c.seasons.slice(0, -1), old.c.seasons);
    assert((await page.evaluate(() => window.careerHistoryWrites)).some(([operation, target]) => operation === 'write' && target === key));

    for (const issue of ['null row', 'numeric string']) {
      const broken = JSON.parse(raw);
      if (issue === 'null row') broken.c.seasons[0] = null;
      else {
        const line = broken.c.seasons.at(-1);
        assert.equal(typeof line[field], 'number');
        line[field] = String(line[field]);
      }
      const damaged = JSON.stringify(broken);
      assert.notEqual(damaged, JSON.stringify(old));
      await seed(path, key, damaged);
      await page.getByRole('alert').filter({ hasText: /season history could not be read/ }).waitFor();
      assert.equal(await play.count(), 0);
      await button(page, 'Back up save and start fresh').waitFor();
      await checkExact(key, damaged);
    }
    console.log(`${sport}: ${old.c.seasons.length} earlier seasons reopened, the normal turn committed one, and both damaged copies stayed exact.`);

    if (sport === 'nba') {
      const damaged = await page.evaluate(key => localStorage.getItem(key), key);
      await page.evaluate(() => sessionStorage.removeItem('career-history-locks'));
      await button(page, 'Back up save and start fresh').click();
      await page.waitForFunction(([key, damaged]) => localStorage.getItem(key) === null
        && Object.keys(localStorage).some(copy => copy.startsWith(`${key}.broken-`) && localStorage.getItem(copy) === damaged), [key, damaged]);
      await button(page, 'Put that save back').waitFor();
      const used = await page.evaluate(() => JSON.parse(sessionStorage.getItem('career-history-locks') ?? '[]'));
      assert.deepEqual(used, [`dukb-career-save:${key}`]);
    }
  }
  assert.deepEqual(errors, []);
  console.log(`PASS ${width}px, four native old/current routes, eight held corruptions, one locked exact recovery.`);
} catch (error) {
  console.error(error);
  process.exitCode = 1;
} finally {
  await context?.close();
  await browser?.close();
  if (server.exitCode === null && server.signalCode === null) {
    const ended = once(server, 'exit');
    server.kill();
    await ended;
  }
}
