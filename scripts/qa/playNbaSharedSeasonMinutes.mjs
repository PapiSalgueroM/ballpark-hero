/** Reconcile active and archived NBA regular-season minutes to the native saved boxes. */
import assert from 'node:assert/strict';
import { playNbaSharedPostseasonRounds } from './nbaSharedPostseasonBrowser.mjs';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { readFile } from 'node:fs/promises';
import { setTimeout as delay } from 'node:timers/promises';
import { chromium } from '../lib/playwrightLoader.mjs';

const width = Number(process.env.WIDTH || 390);
const port = Number(process.env.NBA_MINUTES_PORT || 45329);
const control = process.env.NBA_SHARED_MINUTES_CONTROL;
assert(!control || control === 'zero-total', 'Unknown NBA regular minutes control.');
const origin = `http://127.0.0.1:${port}`;
const career = '/nba-my-career?season=shared';
const office = '/nba-front-office?season=shared';
const key = 'slot-2';
const totalCheck = 'Regular season minutes must equal the settled boxes';
const entry = (await readFile('dist/index.html', 'utf8')).match(/assets\/index-[^"']+\.js/)?.[0];
assert(entry, 'The exact build entry must be present.');
const server = spawn(process.execPath, ['scripts/lib/hostLikeServer.mjs', 'dist', String(port)], {
  stdio: 'inherit', windowsHide: true,
});
const button = (page, name) => page.getByRole('button', { name, exact: true });
const record = (page, address, replace) => page.evaluate(({ address, replace }) => new Promise((resolve, reject) => {
  const open = indexedDB.open('dukb-nba-shared-season', 1);
  open.onerror = () => reject(open.error);
  open.onsuccess = () => {
    const db = open.result;
    const tx = db.transaction('worlds', replace ? 'readwrite' : 'readonly');
    const store = tx.objectStore('worlds');
    const request = replace ? store.put(replace, address) : store.get(address);
    tx.oncomplete = () => { db.close(); resolve(request.result); };
    tx.onabort = () => { db.close(); reject(tx.error); };
  };
}), { address, replace });
const appearances = (season, stage) => season.games.filter(game => game.stage === stage
  && [...game.box.home.men, ...game.box.away.men].some(player => player.id === season.athleteId));
const bytes = JSON.stringify;

let browser;
let context;
let fired = false;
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
    const random = crypto.getRandomValues.bind(crypto);
    crypto.getRandomValues = values => {
      if (values instanceof Uint32Array && values.length === 1) { values[0] = 48219; return values; }
      return random(values);
    };
    window.minutesWrites = [];
    const put = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function (record, address) {
      const request = put.call(this, record, address);
      if (this.name === 'worlds' && this.transaction.db.name === 'dukb-nba-shared-season') {
        this.transaction.addEventListener('complete', () => window.minutesWrites.push([address, record.revision]), { once: true });
      }
      return request;
    };
  }, origin);
  const page = await context.newPage();
  page.setDefaultTimeout(25000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  const phase = label => page.locator('[data-shared-season-phase]').filter({ hasText: label });
  const metric = label => page.getByRole('region', { name: 'Player season line' })
    .getByText(label, { exact: true }).locator('..').locator('dd');
  const writes = () => page.evaluate(() => window.minutesWrites);
  let sibling;

  async function open(role, slot = '&slot=2') {
    await page.goto(origin + role + slot);
    await page.getByRole('navigation', { name: 'Season role' }).getByRole('link', {
      name: role === career ? 'Player career' : 'Front office', exact: true,
    }).and(page.locator('[aria-current="page"]')).waitFor();
  }
  async function start(name) {
    await page.getByLabel('Player name').fill(name);
    await page.getByLabel('Team').selectOption('BOS');
    await button(page, 'Start shared season').click();
    await phase(/^Round 1 of 41/).waitFor();
  }
  async function line(games, total, average) {
    assert.equal(await metric('Games').innerText(), String(games));
    assert.equal(await metric('Minutes played').innerText(), String(total), totalCheck);
    assert.equal(await metric('Minutes per game').innerText(), average);
  }
  async function stillExact(world) {
    assert.equal(bytes(await record(page, key)), bytes(world));
    assert.equal(bytes(await record(page, 'active')), sibling);
    assert.deepEqual(await writes(), []);
  }

  console.log(`Linked NBA regular minutes build ${entry}, viewport ${width}px.`);
  await open(career, '');
  await start('Riley Mercer');
  sibling = bytes(await record(page, 'active'));
  await open(office);
  await start('Dana Orbit');
  await line(0, 0, '0.0');
  const opening = await record(page, key);
  await button(page, 'Rotation').click();
  await page.getByLabel(/^Starter 1 /).selectOption(opening.athleteId);
  await page.waitForFunction(([key, revision]) => window.minutesWrites.some(
    ([address, savedRevision]) => address === key && savedRevision === revision), [key, opening.revision + 1]);
  await button(page, 'Back to season').click();
  await button(page, 'Play next round').click();
  await phase(/^Round 2 of 41/).waitFor();
  const active = await record(page, key);
  const activeBoxes = appearances(active, 'regular');
  assert.deepEqual(activeBoxes.map(game => game.minutes[active.athleteId]), [36, 36]);
  assert.equal(new Set(activeBoxes.map(game => game.id)).size, 2);
  await line(2, 72, '36.0');
  if (control) {
    await metric('Minutes played').evaluate(total => { total.textContent = '0'; });
    assert.equal(await metric('Minutes played').innerText(), '0');
    assert.equal(bytes(await record(page, key)), bytes(active));
    fired = true;
    await line(2, 72, '36.0');
  }
  await open(career);
  await line(2, 72, '36.0');
  await stillExact(active);

  const olderActive = structuredClone(active);
  delete olderActive.games[0].minutes[active.athleteId];
  assert.notEqual(bytes(olderActive), bytes(active));
  await record(page, key, olderActive);
  for (const role of [career, office]) {
    await open(role);
    await line(2, 'Not recorded', 'Not recorded');
    await button(page, 'Schedule and results').click();
    await page.getByLabel('Completed games').selectOption(olderActive.games[0].id);
    await page.getByText('Full box score', { exact: true }).click();
    assert.equal(await page.getByRole('row', { name: /^Dana Orbit / }).getByRole('cell').first().innerText(), '0');
    await stillExact(olderActive);
  }
  await record(page, key, active);
  await open(office);
  await line(2, 72, '36.0');
  await button(page, 'Sim regular season').click();
  await playNbaSharedPostseasonRounds(page);
  await phase(/^Season complete/).waitFor();
  const complete = await record(page, key);
  const regular = appearances(complete, 'regular');
  const playoffs = appearances(complete, 'postseason');
  const total = regular.reduce((sum, game) => sum + game.minutes[complete.athleteId], 0);
  const playoffMinutes = playoffs.reduce((sum, game) => sum + game.minutes[complete.athleteId], 0);
  assert.equal(complete.games.filter(game => game.stage === 'regular').length, 82);
  assert(regular.length < 82 && regular.length > 2, 'The fixture needs regular appearances and actual missed games.');
  assert(playoffMinutes > 0, 'The fixture needs real postseason minutes to exclude.');
  await line(regular.length, total, (total / regular.length).toFixed(1));
  await button(page, 'Start next season').click();
  await page.getByText('2027 season', { exact: true }).waitFor();
  const next = await record(page, key);
  assert.deepEqual(next.seasonArchive[0].games, complete.games);
  assert.deepEqual(next.seasonArchive[0].results, complete.results);
  for (const role of [career, office]) {
    await open(role);
    await button(page, 'Season archive').click();
    await line(regular.length, total, (total / regular.length).toFixed(1));
    await stillExact(next);
  }

  const olderArchive = structuredClone(next);
  const archived = olderArchive.seasonArchive[0];
  delete archived.games.find(game => game.id === regular[0].id).minutes[archived.athleteId];
  assert.notEqual(bytes(olderArchive), bytes(next));
  await record(page, key, olderArchive);
  for (const role of [career, office]) {
    await open(role);
    await button(page, 'Season archive').click();
    await line(regular.length, 'Not recorded', 'Not recorded');
    await stillExact(olderArchive);
  }
  assert.deepEqual(errors, []);
  console.log(`PASS ${width}px, 72 active minutes and ${total} archived regular minutes across ${regular.length} appearances. Excluded ${playoffMinutes} playoff minutes. Older missing values reopened byte for byte.`);
} catch (error) {
  const expected = fired && error.code === 'ERR_ASSERTION' && error.message.startsWith(totalCheck);
  if (expected) console.error('CONTROL FIRED: replacing the visible 72 with zero failed against two exact saved 36-minute appearances.');
  console.error(error);
  process.exitCode = control && !expected ? 2 : 1;
} finally {
  await context?.close();
  await browser?.close();
  if (server.exitCode === null && server.signalCode === null) {
    const ended = once(server, 'exit');
    server.kill();
    await ended;
  }
}
