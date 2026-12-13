/** Exercise actual daily entries across midnight on a locally served built app. */
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { readFile } from 'node:fs/promises';
import { setTimeout as delay } from 'node:timers/promises';
import { chromium } from '../lib/playwrightLoader.mjs';

const width = Number(process.env.WIDTH || 390);
const port = Number(process.env.DAILY_DATE_PORT || 45341);
const scope = process.env.DAILY_DATE_SCOPE || 'all';
const control = process.env.DAILY_DATE_CONTROL || '';
assert(['all', 'direct', 'ladder'].includes(scope));
assert(['', 'replace-seed', 'older-write', 'older-load'].includes(control));
assert(!(scope === 'ladder' && ['replace-seed', 'older-write'].includes(control)));
assert(!(scope === 'direct' && control === 'older-load'));
const origin = 'http://127.0.0.1:' + port;
const earlier = '2026-12-11';
const later = '2026-12-12';
const before = Date.parse(later + 'T04:59:59Z');
const after = Date.parse(later + 'T05:00:01Z');
const entry = (await readFile('dist/index.html', 'utf8')).match(/assets\/index-[^"']+\.js/)?.[0];
assert(entry, 'Expected an exact Vite build.');

const driverInput = 'input[placeholder="Type driver name..."]';
const cases = [
  { slug: 'f1-driver', input: driverInput, before: ['albon', 'Alex Albon'], after: ['tsunoda', 'Yuki Tsunoda'], score: 800, held: true, racing: true },
  { slug: 'f1-constructor', input: 'input[placeholder="Type constructor name..."]', before: ['ferrari', 'Ferrari'], after: ['mclaren', 'McLaren'], score: 800, held: true },
  { slug: 'guess-nfl-team', input: 'input[placeholder="Search for a team..."]', before: ['49ers', 'San Francisco 49ers'], after: ['seahawks', 'Seattle Seahawks'], score: 1200, held: true },
  { slug: 'guess-nascar-driver', input: driverInput, before: ['Dave Marcis', 'Dave Marcis'], after: ['Davey Allison', 'Davey Allison'], score: 800, racing: true },
  { slug: 'guess-tennis-player', input: 'input[aria-label="Search tennis players"]', before: ['fixture-racket-4', 'Fixture Racket 4'], after: ['fixture-racket-5', 'Fixture Racket 5'], score: 1000, racing: true },
];
const tennisRows = Array.from({ length: 8 }, (_, index) => {
  const number = String(index + 1);
  return {
    id: 'fixture-racket-' + number, player_name: 'Fixture Racket ' + number, common_names: [],
    vibe_word: 'Vibe ' + number, nationality_era_hint: 'Era ' + number, tour_hint: 'Tour ' + number,
    slam_count_hint: 'Count ' + number, slam_detail_hint: 'Detail ' + number, famous_moment_hint: 'Moment ' + number,
  };
});
const storageKey = (slug, date) => slug + '-daily-' + date;
const raw = (page, key) => page.evaluate(key => localStorage.getItem(key), key);
const button = (page, name) => page.getByRole('button', { name });
const enter = page => button(page, /Daily Challenge/).click();
const hint = page => button(page, /^💡 Hint/).click();
const ladderReveal = page => button(page, /^Reveal next stint/);
const regexEscape = name => name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const errors = [];
const contexts = [];
let browser;
let controlFailure;

async function newContext(slug, fixtures = async () => null) {
  const context = await browser.newContext({
    viewport: { width, height: 900 }, reducedMotion: 'reduce', serviceWorkers: 'block',
    storageState: { cookies: [], origins: [{ origin, localStorage: [
      { name: 'cookie-consent', value: 'essential' },
      { name: 'rules-gate-seen:/' + slug, value: '1' },
    ] }] },
  });
  contexts.push(context);
  await context.routeWebSocket('**/*', socket => socket.close());
  await context.route('**/*', async route => {
    const request = route.request();
    const url = new URL(request.url());
    if (url.origin === origin) {
      assert.equal(request.method(), 'GET');
      return route.continue();
    }
    if (!url.pathname.startsWith('/rest/v1/')) return route.abort();
    const headers = {
      'access-control-allow-origin': '*',
      'access-control-allow-headers': request.headers()['access-control-request-headers'] || 'authorization,apikey,content-type,x-client-info',
      'access-control-allow-methods': 'GET,POST,OPTIONS',
    };
    if (request.method() === 'OPTIONS') return route.fulfill({ status: 204, headers });
    const data = request.method() === 'GET' ? await fixtures(request, url) : [];
    return route.fulfill({ status: 200, headers, json: data ?? [] });
  });
  await context.clock.setFixedTime(before);
  return context;
}

async function open(context, slug, beforeNavigation = () => {}) {
  const page = await context.newPage();
  await beforeNavigation(page);
  page.setDefaultTimeout(20000);
  page.on('pageerror', error => errors.push(slug + ': ' + error.message));
  const loadedEntry = page.waitForResponse(origin + '/' + entry);
  await page.goto(origin + '/' + slug);
  assert.equal((await loadedEntry).status(), 200);
  return page;
}

function matchRecord(bytes, date, id, state, score) {
  assert(bytes, 'Missing daily record for ' + date);
  const record = JSON.parse(bytes);
  assert.deepEqual([record.v, record.date, record.puzzleId ?? record.puzzle?.id, record.gameStatus, record.score],
    [1, date, id, state, score]);
  return record;
}

async function finish(page, spec, date, [id, name]) {
  if (spec.score === 800) await hint(page);
  await page.locator(spec.input).fill(name);
  const optionRole = spec.slug === 'f1-driver' ? 'option' : 'button';
  await page.getByRole(optionRole, { name: new RegExp('(?:^|\\s)' + regexEscape(name) + '$') }).click();
  const key = storageKey(spec.slug, date);
  await page.waitForFunction(key => JSON.parse(localStorage.getItem(key) ?? '{}').gameStatus === 'won', key);
  const bytes = await raw(page, key);
  matchRecord(bytes, date, id, 'won', spec.score);
  return bytes;
}

async function setFault(page, fault, key, replacement = null) {
  await page.evaluate(({ fault, key, replacement }) => {
    if (fault === 'replace-seed') {
      const getItem = Storage.prototype.getItem;
      Storage.prototype.getItem = function (name) {
        const bytes = getItem.call(this, name);
        if (this !== localStorage || name !== key || !bytes) return bytes;
        const saved = JSON.parse(bytes);
        if (saved.puzzleId === replacement) throw new Error('Seed control must change the held puzzle.');
        window.dailyDateFaultFired = true;
        Storage.prototype.getItem = getItem;
        return JSON.stringify({ ...saved, puzzleId: replacement });
      };
    } else {
      const at = Storage.prototype.key;
      Storage.prototype.key = function (index) {
        const address = at.call(this, index);
        if (this === localStorage && address === key) {
          window.dailyDateFaultFired = true;
          Storage.prototype.key = at;
          this.removeItem(key);
        }
        return address;
      };
    }
  }, { fault, key, replacement });
}

async function checkBytes(page, key, expected, message, fault) {
  const stored = await raw(page, key);
  if (fault) {
    assert(await page.evaluate(() => window.dailyDateFaultFired === true), 'The fault did not reach the actual storage call.');
    assert.notEqual(stored, expected, 'The fault did not change the expected bytes.');
    try {
      assert.equal(stored, expected, message);
    } catch (error) {
      controlFailure = error;
      throw error;
    }
  }
  assert.equal(stored, expected, message);
}

async function heldLobby(spec) {
  const context = await newContext(spec.slug);
  const key = storageKey(spec.slug, earlier);
  const first = await open(context, spec.slug);
  await enter(first);
  const stayed = await finish(first, spec, earlier, spec.before);
  await first.close();
  const held = await open(context, spec.slug);
  await button(held, /Daily Challenge/).waitFor();
  await context.clock.setFixedTime(after);
  const fault = control === 'replace-seed' && spec.slug === 'f1-driver';
  if (fault) await setFault(held, 'replace-seed', key, spec.after[0]);
  await enter(held);
  if (fault) {
    await held.waitForFunction(key => JSON.parse(localStorage.getItem(key) ?? '{}').gameStatus === 'playing', key);
  } else {
    await held.getByText(spec.score === 1200 ? /You scored 1200 points!/ : /Guessed in 2 clues: 800 pts/).first().waitFor();
  }
  await checkBytes(held, key, stayed, spec.slug + ' must retain its pinned finished daily', fault);
  await held.close();
  const fresh = await open(context, spec.slug);
  await enter(fresh);
  const laterKey = storageKey(spec.slug, later);
  await fresh.waitForFunction(key => localStorage.getItem(key) !== null, laterKey);
  matchRecord(await raw(fresh, laterKey), later, spec.after[0], 'playing', 0);
  assert.equal(await raw(fresh, key), null);
  console.log(JSON.stringify({ slug: spec.slug, held: spec.before[0], score: spec.score, next: spec.after[0], exactRecord: true }));
  await context.close();
}

async function olderWrite(spec) {
  const context = await newContext(spec.slug, async (_request, url) =>
    url.pathname === '/rest/v1/tennis_players' ? tennisRows : null);
  const older = await open(context, spec.slug);
  const earlierKey = storageKey(spec.slug, earlier);
  const laterKey = storageKey(spec.slug, later);
  await enter(older);
  await older.waitForFunction(key => localStorage.getItem(key) !== null, earlierKey);
  matchRecord(await raw(older, earlierKey), earlier, spec.before[0], 'playing', 0);
  await context.clock.setFixedTime(after);
  const newer = await open(context, spec.slug);
  await enter(newer);
  const newerBytes = await finish(newer, spec, later, spec.after);
  assert.equal(await raw(newer, earlierKey), null);
  const fault = control === 'older-write' && spec.slug === 'f1-driver';
  if (fault) await setFault(older, 'prune', laterKey);
  await hint(older);
  await older.waitForFunction(key => JSON.parse(localStorage.getItem(key) ?? '{}').revealedClues === 2, earlierKey);
  await checkBytes(older, laterKey, newerBytes, spec.slug + ' must retain the newer daily after an older turn', fault);
  await newer.reload();
  await enter(newer);
  await newer.getByText(/Guessed in \d+ clues?: [\d,]+ pts/).first().waitFor();
  await checkBytes(newer, laterKey, newerBytes, spec.slug + ' reload changed the newer record');
  assert.equal(await raw(newer, earlierKey), null);
  console.log(JSON.stringify({ slug: spec.slug, older: spec.before[0], newer: spec.after[0], score: spec.score, exactRecord: true }));
  await context.close();
}

async function delayedLadder() {
  const slug = 'career-ladder';
  const rows = JSON.parse(await readFile('src/data/careerLadderRoster.json', 'utf8')).entries;
  const players = rows.map(([id, , , name]) => ({ id, player_name: name, position: 'FW', nationality: 'Brazil' }));
  const seasons = players.flatMap(({ id }, index) => Array.from({ length: 4 }, (_, sort_order) => ({
    player_id: id, season: String(2000 + sort_order), club: 'Fixture club ' + index, sort_order,
  })));
  let oldPage;
  let markWaiting;
  let release;
  const requested = new Promise(resolve => { markWaiting = resolve; });
  const queued = new Promise(resolve => { release = resolve; });
  const context = await newContext(slug, async (request, url) => {
    if (url.pathname === '/rest/v1/career_players') {
      if (request.frame().page() === oldPage) { markWaiting(); await queued; }
      return players;
    }
    if (url.pathname === '/rest/v1/career_seasons') {
      const offset = Number(url.searchParams.get('offset') ?? 0);
      return seasons.slice(offset, offset + 1000);
    }
    return null;
  });
  try {
    const earlierKey = storageKey(slug, earlier);
    const laterKey = storageKey(slug, later);
    const first = await open(context, slug);
    await ladderReveal(first).click();
    await first.waitForFunction(key => localStorage.getItem(key) !== null, earlierKey);
    const earlierId = JSON.parse(await raw(first, earlierKey)).puzzleId;
    assert(earlierId);
    await first.close();
    const older = await open(context, slug, page => { oldPage = page; });
    await Promise.race([requested, delay(10000, undefined, { ref: false }).then(() => { throw new Error('Older Career Ladder pool request never started.'); })]);
    assert.equal(await ladderReveal(older).count(), 0);
    await context.clock.setFixedTime(after);
    const newer = await open(context, slug);
    await ladderReveal(newer).click();
    assert.equal(await raw(newer, earlierKey), null);
    await newer.waitForFunction(key => localStorage.getItem(key) !== null, laterKey);
    const progress = JSON.parse(await raw(newer, laterKey));
    assert.notEqual(progress.puzzleId, earlierId);
    const answer = players.find(player => player.id === progress.puzzleId)?.player_name;
    assert(answer);
    const guess = newer.getByRole('textbox', { name: 'Guess the player by name' });
    await guess.fill(answer);
    await guess.press('Enter');
    await newer.getByText('You know ball', { exact: true }).waitFor();
    const bytes = await raw(newer, laterKey);
    const result = JSON.parse(bytes);
    assert.deepEqual(result.guesses.map(guess => guess.t), ['reveal', 'won']);
    assert.equal(result.date, later);
    const fault = control === 'older-load';
    if (fault) await setFault(older, 'prune', laterKey);
    release();
    await ladderReveal(older).waitFor();
    await checkBytes(older, laterKey, bytes, 'Career Ladder must retain its newer accepted result during older pool admission', fault);
    await ladderReveal(older).click();
    await older.waitForFunction(key => localStorage.getItem(key) !== null, earlierKey);
    const old = JSON.parse(await raw(older, earlierKey));
    assert.deepEqual([old.puzzleId, old.date, old.guesses], [earlierId, earlier, [{ t: 'reveal' }]]);
    await newer.reload();
    await newer.getByText('You know ball', { exact: true }).waitFor();
    await checkBytes(newer, laterKey, bytes, 'Career Ladder reload changed the newer result');
    assert.equal(await raw(newer, earlierKey), null);
    console.log(JSON.stringify({ slug, earlierId, laterId: result.puzzleId, score: result.guesses[1].score, exactRecord: true }));
  } finally {
    release();
    await context.close();
  }
}

const server = spawn(process.execPath, ['scripts/lib/hostLikeServer.mjs', 'dist', String(port)], { stdio: 'inherit', windowsHide: true });
try {
  for (let attempt = 0; !(await fetch(origin + '/robots.txt').then(response => response.ok, () => false)); attempt++) {
    if (attempt >= 49) throw new Error('Loopback build did not start.');
    await delay(200);
  }
  browser = await chromium.launch({ headless: true });
  console.log(JSON.stringify({ entry, width, scope, control }));
  if (scope !== 'ladder' && control !== 'older-load') {
    if (control !== 'older-write') for (const spec of cases.filter(row => row.held)) await heldLobby(spec);
    if (control !== 'replace-seed') for (const spec of cases.filter(row => row.racing)) await olderWrite(spec);
  }
  if (scope !== 'direct' && (!control || control === 'older-load')) await delayedLadder();
  assert.deepEqual(errors, []);
  assert(!control, 'The injected fault was not detected.');
} catch (error) {
  if (error !== controlFailure) throw error;
  assert.deepEqual(errors, []);
  console.log('Effective control: ' + error.message.split('\n')[0]);
} finally {
  for (const context of contexts) await context.close();
  await browser?.close();
  if (server.exitCode === null) {
    const closed = once(server, 'exit');
    server.kill();
    await closed;
  }
}
