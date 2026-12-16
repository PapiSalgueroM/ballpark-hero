/** On the built Linked NBA routes, identify which role committed each selected score. */
import assert from 'node:assert/strict';
import { playNbaSharedPostseasonRounds } from './nbaSharedPostseasonBrowser.mjs';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { readFile } from 'node:fs/promises';
import { setTimeout as delay } from 'node:timers/promises';
import { chromium } from '../lib/playwrightLoader.mjs';

const port = Number(process.env.NBA_MATCH_SOURCE_PORT || 45318);
const width = Number(process.env.WIDTH || 390);
const control = process.env.NBA_MATCH_SOURCE_CONTROL;
assert(!control || control === 'missing-source', 'Unknown match provenance control.');
const origin = `http://127.0.0.1:${port}`;
const career = '/nba-my-career?season=shared';
const office = '/nba-front-office?season=shared';
const slot = '&slot=2';
const key = 'slot-2';
const sourceCheck = 'A scored round with its saved event must display the original source';
const entry = (await readFile('dist/index.html', 'utf8')).match(/assets\/index-[^"']+\.js/)?.[0];
assert(entry, 'The exact build entry must be present.');

const server = spawn(process.execPath, ['scripts/lib/hostLikeServer.mjs', 'dist', String(port)], {
  stdio: 'inherit', windowsHide: true,
});
const button = (page, name) => page.getByRole('button', { name, exact: true });
const source = page => page.locator('[data-shared-match-source]');
const score = game => `${game.box.away.team} ${game.box.away.pts}, ${game.box.home.team} ${game.box.home.pts}`;
const scored = (page, game) => page.getByText(score(game), { exact: true }).and(page.locator('p'));
const bytes = JSON.stringify;
const record = (page, address, replace) => page.evaluate(({ address, replace }) => new Promise((resolve, reject) => {
  const open = indexedDB.open('dukb-nba-shared-season', 1);
  open.onerror = () => reject(open.error);
  open.onsuccess = () => {
    const db = open.result;
    const transaction = db.transaction('worlds', replace ? 'readwrite' : 'readonly');
    const store = transaction.objectStore('worlds');
    const request = replace ? store.put(replace, address) : store.get(address);
    transaction.oncomplete = () => { db.close(); resolve(request.result); };
    transaction.onabort = () => { db.close(); reject(transaction.error); };
  };
}), { address, replace });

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
    window.matchSourceWrites = [];
    const put = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function (record, address) {
      const request = put.call(this, record, address);
      if (this.name === 'worlds' && this.transaction.db.name === 'dukb-nba-shared-season') {
        this.transaction.addEventListener('complete', () => window.matchSourceWrites.push([address, record.revision]), { once: true });
      }
      return request;
    };
  }, origin);
  const page = await context.newPage();
  page.setDefaultTimeout(25000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));

  const phase = label => page.locator('[data-shared-season-phase]').filter({ hasText: label });
  const writes = () => page.evaluate(() => window.matchSourceWrites);
  const show = async expected => {
    await source(page).filter({ hasText: expected }).waitFor();
    assert.equal(await source(page).count(), 1);
    assert.equal(await source(page).innerText(), expected);
  };
  async function openRole(route, selectedSlot = slot) {
    await page.goto(origin + route + selectedSlot);
    await page.getByRole('navigation', { name: 'Season role' }).getByRole('link', {
      name: route === career ? 'Player career' : 'Front office', exact: true,
    }).and(page.locator('[aria-current="page"]')).waitFor();
  }
  async function start(name) {
    await page.getByLabel('Player name').fill(name);
    await page.getByLabel('Team').selectOption('BOS');
    await button(page, 'Start shared season').click();
    await phase(/^Round 1 of 41/).waitFor();
  }
  async function played(role, action, prefix) {
    await button(page, action).click();
    await phase(prefix).waitFor();
    const world = await record(page, key);
    const game = world.games.at(-1);
    const event = world.matchEvents.at(-1);
    assert.equal(event.actor.kind, role);
    assert.equal(event.subject.id, game.id);
    assert.equal(event.worldId, world.id);
    assert.equal(event.timestamp.season, world.league.season);
    await scored(page, game).waitFor();
    return { world, game, event };
  }

  console.log(`Linked NBA provenance build ${entry}, viewport ${width}px.`);
  await openRole(career, '');
  await start('Riley Mercer');
  const sibling = bytes(await record(page, 'active'));
  await openRole(career);
  await start('Dana Orbit');
  const athlete = await played('athlete', 'Play next round', /^Round 2 of 41/);
  assert.equal(athlete.event.source.action, 'play-round');
  await show('Round played from Player career');
  if (control) {
    const missing = structuredClone(athlete.world);
    assert.equal(missing.matchEvents.length, 2);
    delete missing.matchEvents;
    assert.notEqual(bytes(missing), bytes(athlete.world));
    await record(page, key, missing);
    await openRole(office);
    await scored(page, athlete.game).waitFor();
    assert.equal(bytes(await record(page, key)), bytes(missing));
    assert.equal(bytes(await record(page, 'active')), sibling);
    assert.deepEqual(await writes(), []);
    fired = true;
    assert.equal(await source(page).count(), 1, sourceCheck);
  }
  await openRole(office);
  await show('Round played from Player career');
  assert.deepEqual(await writes(), []);
  const manager = await played('front-office', 'Play next round', /^Round 3 of 41/);
  assert.equal(manager.event.source.action, 'play-round');
  await show('Round played from Front office');
  await button(page, 'Schedule and results').click();
  const picker = page.getByLabel('Completed games');
  await picker.selectOption(athlete.game.id);
  await show('Round played from Player career');
  await scored(page, athlete.game).waitFor();
  assert.equal(bytes(await record(page, key)), bytes(manager.world));
  await button(page, 'Back to season').click();
  const batch = await played('front-office', 'Sim regular season', /Postseason · Play-in next/);
  assert.equal(batch.event.source.action, 'sim-regular-season');
  await show('Regular season simulated from Front office');
  await openRole(career);
  await show('Regular season simulated from Front office');
  await playNbaSharedPostseasonRounds(page);
  const finish = await record(page, key);
  const playoff = { world: finish, game: finish.games.at(-1), event: finish.matchEvents.at(-1) };
  assert.equal(playoff.game.stage, 'postseason');
  assert.equal(playoff.event.subject.id, playoff.game.id);
  assert.equal(playoff.event.actor.kind, 'athlete');
  assert.equal(playoff.event.source.action, 'play-postseason-stage');
  await scored(page, playoff.game).waitFor();
  await show('Postseason round played from Player career');
  await button(page, 'Start next season').click();
  await page.getByText('2027 season', { exact: true }).waitFor();
  const full = await record(page, key);
  const archive = full.seasonArchive[0];
  assert.deepEqual(archive.matchEvents, playoff.world.matchEvents);
  assert.deepEqual(archive.games, playoff.world.games);
  assert.deepEqual(archive.results, playoff.world.results);

  for (const route of [career, office]) {
    await openRole(route);
    await button(page, 'Season archive').click();
    for (const [step, expected] of [
      [athlete, 'Round played from Player career'],
      [manager, 'Round played from Front office'],
      [batch, 'Regular season simulated from Front office'],
      [playoff, 'Postseason round played from Player career'],
    ]) {
      await picker.selectOption(step.game.id);
      await show(expected);
      await scored(page, step.game).waitFor();
    }
    assert.equal(bytes(await record(page, key)), bytes(full));
    assert.deepEqual(await writes(), []);
  }

  const legacy = structuredClone(full);
  const removed = legacy.seasonArchive[0].matchEvents.splice(0, 2);
  assert.equal(removed.at(-1).subject.id, athlete.game.id);
  assert.notEqual(bytes(legacy), bytes(full));
  await record(page, key, legacy);
  for (const route of [career, office]) {
    await openRole(route);
    await button(page, 'Season archive').click();
    await picker.selectOption(athlete.game.id);
    await scored(page, athlete.game).waitFor();
    assert.equal(await source(page).count(), 0);
    await picker.selectOption(manager.game.id);
    await show('Round played from Front office');
    assert.equal(bytes(await record(page, key)), bytes(legacy));
    assert.equal(bytes(await record(page, 'active')), sibling);
    assert.deepEqual(await writes(), []);
  }
  assert.deepEqual(errors, []);
  console.log(`PASS ${width}px, original roles and three actions on four saved matches, both archive routes, accepted legacy prefix and zero read writes.`);
} catch (error) {
  const expected = fired && error.code === 'ERR_ASSERTION' && error.message.startsWith(sourceCheck);
  if (expected) console.error('CONTROL FIRED: missing native match events removed provenance and preserved the score and exact save.');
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
