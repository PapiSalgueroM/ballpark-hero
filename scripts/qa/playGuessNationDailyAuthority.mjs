/** Check two real Guess The Nation tabs with local ranking and country fixtures. */
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { readFile } from 'node:fs/promises';
import { setTimeout as delay } from 'node:timers/promises';
import { chromium } from '../lib/playwrightLoader.mjs';

const width = Number(process.env.WIDTH || 390);
const port = Number(process.env.SOCCER_NATION_DAILY_PORT || 45343);
const control = process.env.SOCCER_NATION_DAILY_CONTROL || '';
assert(['', 'mask-nation-checkpoint'].includes(control));
const origin = 'http://127.0.0.1:' + port;
const date = '2026-12-12';
const now = Date.parse(date + 'T15:00:00Z');
const entry = (await readFile('dist/index.html', 'utf8')).match(/assets\/index-[^"']+\.js/)?.[0];
assert(entry, 'Expected an exact Vite build.');
const nation = { slug: 'guess-the-nation', id: 'probe-5', name: 'Probe Nation Echo', score: 1100 };
const countries = ['Alpha', 'Bravo', 'Charlie', 'Delta', 'Echo', 'Foxtrot', 'Golf', 'Hotel'].map((name, index) => ({
  id: 'probe-' + (index + 1), country_name: 'Probe Nation ' + name, common_names: [],
  flag_emoji: '🏳️', continent: 'Oceania', difficulty: 'easy', season_focus: 'both',
  vibe_word: 'Fixture vibe', continent_hint: 'Fixture continent', population_hint: 'Fixture population',
  games_attended_hint: 'Fixture games', total_medals_hint: 'Fixture medals', best_sport_hint: 'Fixture sport',
  famous_moment_hint: 'Fixture moment', winter_history_hint: 'Fixture winter', gold_medal_hint: 'Fixture gold',
  flag_colors_hint: 'Fixture colors', country_size_hint: 'Fixture size', iconic_moment: 'Fixture iconic moment',
}));
const button = (page, name) => page.getByRole('button', { name });
const raw = (page, key) => page.evaluate(key => localStorage.getItem(key), key);
const scores = (score, clues) => ({
  puzzle_date: date, clues_used: clues, score, guessed: true, mode: 'daily',
});
const errors = [];
const contexts = [];
let browser;

async function exercise(action) {
  const spec = nation;
  const key = spec.slug + '-daily-' + date;
  const ranking = [];
  const context = await browser.newContext({
    viewport: { width, height: 900 }, reducedMotion: 'reduce', serviceWorkers: 'block',
    storageState: { cookies: [], origins: [{ origin, localStorage: [
      { name: 'cookie-consent', value: 'essential' },
      { name: 'rules-gate-seen:/' + spec.slug, value: '1' },
    ] }] },
  });
  contexts.push(context);
  await context.routeWebSocket('**/*', socket => socket.close());
  await context.route('**/*', route => {
    const request = route.request();
    const url = new URL(request.url());
    const method = request.method();
    if (url.origin === origin) {
      assert.equal(method, 'GET');
      return route.continue();
    }
    if (!url.pathname.startsWith('/rest/v1/')) return route.abort();
    const headers = {
      'access-control-allow-origin': '*',
      'access-control-allow-headers': request.headers()['access-control-request-headers'] || 'authorization,apikey,content-type,x-client-info',
      'access-control-allow-methods': 'GET,POST,OPTIONS',
    };
    if (method === 'OPTIONS') return route.fulfill({ status: 204, headers });
    if (method === 'POST' && url.pathname === '/rest/v1/guess_nation_scores') ranking.push(request.postDataJSON());
    const json = method === 'GET' && url.pathname === '/rest/v1/guess_nation_countries' ? countries : [];
    return route.fulfill({ status: 200, headers, json });
  });
  await context.clock.setFixedTime(now);

  async function open(stale) {
    const page = await context.newPage();
    page.setDefaultTimeout(20000);
    page.on('pageerror', error => errors.push(spec.slug + ': ' + error.message));
    if (stale) {
      await page.addInitScript(({ key, block }) => {
        window.dailyAuthorityProbe = { writes: 0, notifications: [] };
        const setItem = Storage.prototype.setItem;
        Storage.prototype.setItem = function (address, value) {
          if (this === localStorage && address === key) window.dailyAuthorityProbe.writes++;
          return setItem.call(this, address, value);
        };
        window.addEventListener('storage', event => {
          if (event.key !== key) return;
          window.dailyAuthorityProbe.notifications.push(event.newValue);
          if (block) event.stopImmediatePropagation();
        }, true);
      }, { key, block: action !== 'notify' });
    }
    const loaded = page.waitForResponse(origin + '/' + entry);
    await page.goto(origin + '/' + spec.slug);
    assert.equal((await loaded).status(), 200);
    await button(page, /Daily Challenge/).click();
    await page.waitForFunction(key => localStorage.getItem(key) !== null, key);
    return page;
  }

  async function guess(page) {
    await page.getByRole('textbox', { name: 'Search countries' }).fill(spec.name);
    await button(page, /Probe Nation Echo$/).click();
  }

  const stale = await open(true);
  const first = await raw(stale, key);
  assert.deepEqual(JSON.parse(first), {
    puzzleId: spec.id, revealedClues: 1, guesses: [], gameStatus: 'playing', score: 0, v: 1, date,
  });
  const winner = await open(false);
  await stale.evaluate(() => { window.dailyAuthorityProbe.writes = 0; });
  await button(winner, /^💡 Hint/).click();
  await guess(winner);
  await winner.waitForFunction(key => JSON.parse(localStorage.getItem(key) ?? '{}').gameStatus === 'won', key);
  const accepted = await raw(winner, key);
  assert.deepEqual(JSON.parse(accepted), {
    puzzleId: spec.id, revealedClues: 2, guesses: [],
    gameStatus: 'won', score: spec.score, v: 1, date,
  });
  for (let attempt = 0; !ranking.length && attempt < 50; attempt++) await delay(100);
  assert.deepEqual(ranking, [scores(1100, 2)]);
  await stale.waitForFunction(bytes => window.dailyAuthorityProbe.notifications.includes(bytes), accepted);

  if (control) {
    await stale.evaluate(({ key, first }) => {
      const getItem = Storage.prototype.getItem;
      Storage.prototype.getItem = function (address) {
        if (this === localStorage && address === key) {
          window.dailyAuthorityProbe.masked = true;
          Storage.prototype.getItem = getItem;
          return first;
        }
        return getItem.call(this, address);
      };
    }, { key, first });
  }
  if (action === 'hint') await button(stale, /^💡 Hint/).click();
  if (action === 'guess') await guess(stale);
  if (control) {
    await stale.waitForFunction(key => JSON.parse(localStorage.getItem(key) ?? '{}').score === 1200, key);
    for (let attempt = 0; ranking.length < 2 && attempt < 50; attempt++) await delay(100);
    assert(await stale.evaluate(() => window.dailyAuthorityProbe.masked === true));
    assert.notEqual(await raw(winner, key), accepted);
    assert.deepEqual(ranking, [scores(1100, 2), scores(1200, 1)]);
    console.log('Effective control: masking the real checkpoint replaced the accepted result and added a ranking POST.');
  } else {
    const result = new RegExp('You scored ' + spec.score + ' points!');
    await stale.getByText(result).first().waitFor();
    assert.equal(await raw(winner, key), accepted);
    assert.equal(await stale.evaluate(() => window.dailyAuthorityProbe.writes), 0);
    assert.equal(await stale.locator('[data-nation-feedback]').count(), 0);
    await winner.reload();
    await button(winner, /Daily Challenge/).click();
    await winner.getByText(result).first().waitFor();
    assert.equal(await raw(winner, key), accepted);
    assert.deepEqual(ranking, [scores(1100, 2)]);
    console.log(JSON.stringify({ slug: spec.slug, action, score: spec.score, exactRecord: true, rankingPosts: ranking.length }));
  }
  await context.close();
}

const server = spawn(process.execPath, ['scripts/lib/hostLikeServer.mjs', 'dist', String(port)], { stdio: 'inherit', windowsHide: true });
try {
  for (let attempt = 0; !(await fetch(origin + '/robots.txt').then(response => response.ok, () => false)); attempt++) {
    if (attempt >= 49) throw new Error('Loopback build did not start.');
    await delay(200);
  }
  browser = await chromium.launch({ headless: true });
  console.log(JSON.stringify({ entry, width, control, date }));
  if (!control) {
    await exercise('hint');
    await exercise('notify');
  }
  await exercise('guess');
  assert.deepEqual(errors, []);
} finally {
  for (const context of contexts) await context.close();
  await browser?.close();
  if (server.exitCode === null) {
    const closed = once(server, 'exit');
    server.kill();
    await closed;
  }
}
