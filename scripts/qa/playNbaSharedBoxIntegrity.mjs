/** Check real saved NBA player boxes and recovery through both built linked roles. */
import assert from 'node:assert/strict';
import { playNbaSharedPostseasonRounds } from './nbaSharedPostseasonBrowser.mjs';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { readFile } from 'node:fs/promises';
import { setTimeout as delay } from 'node:timers/promises';
import { chromium } from '../lib/playwrightLoader.mjs';

const port = Number(process.env.NBA_BOX_INTEGRITY_PORT || 45321);
const width = Number(process.env.WIDTH || 390);
const origin = `http://127.0.0.1:${port}`;
const career = '/nba-my-career?season=shared';
const office = '/nba-front-office?season=shared';
const key = 'slot-2';
const unreadable = 'The shared season could not be opened. Its saved data is still on this device.';
const entry = (await readFile('dist/index.html', 'utf8')).match(/assets\/index-[^"']+\.js/)?.[0];
assert(entry, 'The exact build entry must be present.');
const server = spawn(process.execPath, ['scripts/lib/hostLikeServer.mjs', 'dist', String(port)], {
  stdio: 'inherit', windowsHide: true,
});
const button = (page, name) => page.getByRole('button', { name, exact: true });
const bytes = JSON.stringify;
const score = game => `${game.box.away.team} ${game.box.away.pts}, ${game.box.home.team} ${game.box.home.pts}`;
const athlete = (game, id) => [...game.box.home.men, ...game.box.away.men].find(player => player.id === id);
const record = (page, address, replace) => page.evaluate(({ address, replace }) => new Promise((resolve, reject) => {
  const open = indexedDB.open('dukb-nba-shared-season', 1);
  open.onerror = () => reject(open.error);
  open.onsuccess = () => {
    const db = open.result;
    const tx = db.transaction('worlds', replace ? 'readwrite' : 'readonly');
    const worlds = tx.objectStore('worlds');
    const request = replace ? worlds.put(replace, address) : worlds.get(address);
    tx.oncomplete = () => { db.close(); resolve(request.result); };
    tx.onabort = () => { db.close(); reject(tx.error); };
  };
}), { address, replace });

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
    const random = crypto.getRandomValues.bind(crypto);
    crypto.getRandomValues = values => {
      if (values instanceof Uint32Array && values.length === 1) { values[0] = 48219; return values; }
      return random(values);
    };
    window.boxIntegrityWrites = [];
    const put = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function (record, address) {
      const request = put.call(this, record, address);
      if (this.name === 'worlds' && this.transaction.db.name === 'dukb-nba-shared-season') {
        this.transaction.addEventListener('complete', () => window.boxIntegrityWrites.push([address, record.revision]), { once: true });
      }
      return request;
    };
  }, origin);
  const page = await context.newPage();
  page.setDefaultTimeout(25000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  const phase = label => page.locator('[data-shared-season-phase]').filter({ hasText: label });
  const originalScore = game => page.getByText(score(game), { exact: true }).and(page.locator('p'));
  let sibling;

  async function openRole(route, slot = '&slot=2') {
    await page.goto(origin + route + slot);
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
  async function assertReadOnly(expected) {
    assert.equal(bytes(await record(page, key)), bytes(expected));
    assert.equal(bytes(await record(page, 'active')), sibling);
    assert.deepEqual(await page.evaluate(() => window.boxIntegrityWrites), []);
  }
  async function expectRefused(damaged, healthy, label) {
    assert.notEqual(bytes(damaged), bytes(healthy), `${label} must change the real saved record`);
    await record(page, key, damaged);
    for (const role of [career, office]) {
      await openRole(role);
      await page.getByRole('alert').filter({ hasText: unreadable }).waitFor();
      assert.equal(await button(page, 'Play next round').count(), 0);
      await assertReadOnly(damaged);
    }
    console.log(`Refused ${label} in both roles with exact held bytes.`);
  }

  console.log(`Linked NBA box integrity build ${entry}, viewport ${width}px.`);
  await openRole(career, '');
  await start('Riley Mercer');
  sibling = bytes(await record(page, 'active'));
  await openRole(career);
  await start('Dana Orbit');
  await button(page, 'Play next round').click();
  await phase(/^Round 2 of 41/).waitFor();
  const active = await record(page, key);
  const activeGame = active.games.at(-1);
  assert(athlete(activeGame, active.athleteId));
  await originalScore(activeGame).waitFor();

  const missingActive = structuredClone(active);
  const missingGame = missingActive.games.at(-1);
  const missingPlayer = athlete(missingGame, missingActive.athleteId);
  assert.equal(typeof missingPlayer.starter, 'boolean');
  assert(missingGame.minutes[missingPlayer.id] > 0);
  delete missingPlayer.starter;
  delete missingGame.minutes[missingPlayer.id];
  await record(page, key, missingActive);
  for (const role of [career, office]) {
    await openRole(role);
    await originalScore(activeGame).waitFor();
    await page.locator('[data-shared-athlete-line]').filter({ hasText: 'Dana Orbit 0 min' }).waitFor();
    await assertReadOnly(missingActive);
  }

  const brokenActive = structuredClone(active);
  assert(brokenActive.games.at(-1).box.home.men[0]?.id);
  brokenActive.games.at(-1).box.home.men[0] = null;
  await button(page, 'Play next round').waitFor();
  await record(page, key, brokenActive);
  await page.evaluate(() => {
    window.boxIntegrityWrites = [];
    window.dispatchEvent(new Event('focus'));
  });
  await page.getByRole('alert').filter({ hasText: unreadable }).waitFor();
  assert.equal(await button(page, 'Play next round').count(), 0);
  await assertReadOnly(brokenActive);
  console.log('Refocus closed the older controls and kept the invalid active save and its sibling intact.');
  await expectRefused(brokenActive, active, 'null active player row');
  await record(page, key, active);
  await openRole(career);
  await originalScore(activeGame).waitFor();
  await button(page, 'Sim regular season').click();
  await playNbaSharedPostseasonRounds(page);
  await phase(/^Season complete/).waitFor();
  const complete = await record(page, key);
  await button(page, 'Start next season').click();
  await page.getByText('2027 season', { exact: true }).waitFor();
  const next = await record(page, key);
  const past = next.seasonArchive[0];
  assert.deepEqual(past.games, complete.games);
  assert.deepEqual(past.results, complete.results);
  const oldGame = past.games.find(game => game.id === activeGame.id);
  assert(oldGame && athlete(oldGame, past.athleteId));

  const missingArchive = structuredClone(next);
  const oldEdition = missingArchive.seasonArchive[0];
  const oldBox = oldEdition.games.find(game => game.id === oldGame.id);
  const oldPlayer = athlete(oldBox, oldEdition.athleteId);
  assert.equal(typeof oldPlayer.starter, 'boolean');
  assert(oldBox.minutes[oldPlayer.id] > 0);
  delete oldPlayer.starter;
  delete oldBox.minutes[oldPlayer.id];
  await record(page, key, missingArchive);
  for (const role of [career, office]) {
    await openRole(role);
    await button(page, 'Season archive').click();
    const line = page.getByRole('region', { name: 'Player season line' });
    await line.getByText('Not recorded', { exact: true }).waitFor();
    await page.getByLabel('Completed games').selectOption(oldGame.id);
    await originalScore(oldGame).waitFor();
    await page.getByText('Full box score', { exact: true }).click();
    const athleteRow = page.getByRole('row', { name: /^Dana Orbit / });
    assert.equal(await athleteRow.getByRole('cell').first().innerText(), '0');
    await assertReadOnly(missingArchive);
  }

  const brokenArchive = structuredClone(next);
  const damagedBox = brokenArchive.seasonArchive[0].games.find(game => game.id === oldGame.id);
  assert.equal(typeof damagedBox.minutes[past.athleteId], 'number');
  damagedBox.minutes[past.athleteId] = String(damagedBox.minutes[past.athleteId]);
  await expectRefused(brokenArchive, next, 'non-numeric archived minutes');
  assert.deepEqual(errors, []);
  console.log(`PASS ${width}px, both roles kept exact older optional fields, healthy box scores and sibling bytes. Two native corruptions were refused without a write.`);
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
