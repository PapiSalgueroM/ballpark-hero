import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { setTimeout as delay } from 'node:timers/promises';
import { chromium } from 'playwright';

const origin = 'http://127.0.0.1:4276';
const career = '/nba-my-career';
const office = '/nba-front-office';
const careerKey = 'nba-my-career-save-v1';
const officeKey = 'nba-front-office-save-v1';
const fixture = JSON.parse(readFileSync('src/test/fixtures/nbaOldSaves1103.json', 'utf8'));
const legacy = fixture.entries.find(entry => entry.key === 'board:mid').save;
const server = spawn(process.execPath, ['scripts/lib/hostLikeServer.mjs', 'dist', '4276'], { stdio: 'inherit' });
let browser;

function readShared(page) {
  return page.evaluate(() => new Promise((resolve, reject) => {
    const open = indexedDB.open('dukb-nba-shared-season', 1);
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const db = open.result;
      const tx = db.transaction('worlds', 'readonly');
      const get = tx.objectStore('worlds').get('active');
      get.onsuccess = () => resolve(get.result);
      get.onerror = () => reject(get.error);
      tx.oncomplete = () => db.close();
    };
  }));
}

async function waitForWorld(page, valid) {
  for (let tries = 0; tries < 100; tries += 1) {
    const world = await readShared(page);
    if (world && valid(world)) return world;
    await delay(100);
  }
  throw new Error('The shared season did not settle the requested move.');
}

async function checkWidth(page, width) {
  const size = await page.evaluate(() => ({ page: document.documentElement.scrollWidth, viewport: innerWidth }));
  assert(size.page <= size.viewport + 1, 'Horizontal scrolling at ' + width + 'px: ' + size.page);
}

try {
  for (let retry = 0; retry < 50; retry += 1) {
    if (await fetch(origin).then(() => true, () => false)) break;
    if (retry === 49) throw new Error('The built site did not start.');
    await delay(200);
  }
  browser = await chromium.launch({ headless: true });

  for (const width of [320, 1366]) {
    const context = await browser.newContext({ viewport: { width, height: 900 }, serviceWorkers: 'block' });
    await context.route('**/*', route => new URL(route.request().url()).origin === origin ? route.continue() : route.abort());
    await context.addInitScript(({ key, data, siteOrigin }) => {
      if (window.top !== window || location.origin !== siteOrigin) return;
      localStorage.setItem('cookie-consent', 'essential');
      if (!localStorage.getItem(key)) localStorage.setItem(key, data);
      // Force the competing tab to keep its observed revision until it tries to write.
      Object.defineProperty(window, 'BroadcastChannel', { configurable: true, value: undefined });
      const random = crypto.getRandomValues.bind(crypto);
      crypto.getRandomValues = value => {
        if (value instanceof Uint32Array && value.length === 1) {
          value[0] = 48219;
          return value;
        }
        return random(value);
      };
    }, { key: careerKey, data: JSON.stringify({ c: legacy, phase: 'season', teamQuality: 70 }), siteOrigin: origin });
    const errors = [];
    context.on('page', page => page.on('pageerror', error => errors.push(error.message)));
    const page = await context.newPage();

    await page.goto(origin + office);
    await page.getByRole('button', { name: /Boston Celtics/i }).first().click();
    await page.waitForFunction(key => JSON.parse(localStorage.getItem(key) ?? '{}').myTeam === 'BOS', officeKey);
    const before = await page.evaluate(keys => keys.map(key => localStorage.getItem(key)), [careerKey, officeKey]);
    assert(before.every(Boolean), 'Both legacy saves are present.');

    await page.getByRole('link', { name: 'Open Shared Season' }).click();
    await page.getByLabel('Player name').fill('Riley Mercer');
    await page.getByLabel('Team').selectOption('BOS');
    await page.getByRole('button', { name: 'Start shared season' }).click();
    const opening = await waitForWorld(page, world => world.revision === 0);
    assert.equal(opening.games.length, 0);
    await checkWidth(page, width);

    await page.getByRole('button', { name: 'Rotation' }).click();
    await page.getByLabel(/^Starter 1 /).selectOption(opening.athleteId);
    const rotation = await waitForWorld(page, world => world.revision === 1);
    assert.equal(rotation.league.teams.BOS.rotation[0], opening.athleteId);
    await page.getByRole('button', { name: 'Back to season' }).click();

    const competing = await context.newPage();
    await competing.goto(origin + career + '?season=shared');
    await competing.getByRole('button', { name: 'Play next round' }).waitFor();
    await page.getByRole('button', { name: 'Play next round' }).evaluate(button => button.click());
    const played = await waitForWorld(page, world => world.revision === 2);
    assert.equal(played.games.length, 2);
    await competing.getByRole('button', { name: 'Play next round' }).evaluate(button => button.click());
    await competing.getByRole('alert').filter({ hasText: 'changed in another tab' }).waitFor();
    assert.equal((await readShared(competing)).revision, played.revision);
    assert.equal((await readShared(competing)).results.length, played.results.length);
    await competing.close();

    const officeResult = await page.locator('[data-shared-latest-result]').innerText();
    await page.getByRole('link', { name: 'Player career' }).click();
    assert.equal(await page.locator('[data-shared-latest-result]').innerText(), officeResult);
    await page.reload();
    assert.equal(await page.locator('[data-shared-latest-result]').innerText(), officeResult);
    assert.equal((await readShared(page)).games.at(-1).minutes[opening.athleteId], 36);
    await page.getByRole('button', { name: 'Train player' }).click();
    const trained = await waitForWorld(page, world => world.trainingSessions === 1);
    assert.equal(trained.league.teams.BOS.players.find(player => player.id === opening.athleteId).ovr, 82);
    assert.deepEqual(trained.games, played.games);

    await page.evaluate(() => {
      const put = IDBObjectStore.prototype.put;
      window.refuseSharedSave = true;
      IDBObjectStore.prototype.put = function (...args) {
        if (this.name === 'worlds' && window.refuseSharedSave) throw new DOMException('Proof refusal', 'QuotaExceededError');
        return put.apply(this, args);
      };
    });
    await page.getByRole('button', { name: 'Play next round' }).click();
    await page.getByRole('alert').filter({ hasText: 'could not be saved' }).waitFor();
    assert.equal((await readShared(page)).revision, trained.revision);
    await page.evaluate(() => { window.refuseSharedSave = false; });
    await page.getByRole('button', { name: 'Play next round' }).click();
    await waitForWorld(page, world => world.revision === trained.revision + 1);

    await page.getByRole('button', { name: 'Sim regular season' }).click();
    const regular = await waitForWorld(page, world => world.phase === 'postseason');
    assert.equal(regular.games.length, 82);
    assert.equal(regular.results.length, 1230);
    assert.equal(Object.values(regular.league.teams).filter(team => team.wins + team.losses === 82).length, 30);

    await page.getByRole('button', { name: 'Play postseason' }).click();
    const finished = await waitForWorld(page, world => world.phase === 'complete');
    assert(finished.champion);
    const recap = await page.getByRole('region', { name: 'Season recap' }).innerText();
    assert.match(recap, /Champions/);
    await page.getByRole('link', { name: 'Front office' }).click();
    assert.equal((await waitForWorld(page, world => world.phase === 'complete')).id, opening.id);
    assert.equal(await page.getByRole('region', { name: 'Season recap' }).innerText(), recap);
    await checkWidth(page, width);
    assert.deepEqual(await page.evaluate(keys => keys.map(key => localStorage.getItem(key)), [careerKey, officeKey]), before,
      'The shared season left both legacy saves byte-identical.');

    await page.goto(origin + career);
    await page.getByText(legacy.name).first().waitFor();
    await page.goto(origin + office);
    await page.getByText('Roster', { exact: true }).first().waitFor();
    if (width === 320) {
      const damaged = { ...finished, league: { ...finished.league, schedule: [] } };
      await page.evaluate(value => new Promise((resolve, reject) => {
        const open = indexedDB.open('dukb-nba-shared-season', 1);
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const db = open.result;
          const tx = db.transaction('worlds', 'readwrite');
          tx.objectStore('worlds').put(value, 'active');
          tx.oncomplete = () => { db.close(); resolve(); };
          tx.onabort = () => { db.close(); reject(tx.error); };
        };
      }), damaged);
      await page.goto(origin + office + '?season=shared');
      await page.getByRole('alert').filter({ hasText: 'could not be opened' }).waitFor();
      assert.equal(await page.getByRole('button', { name: 'Start shared season' }).count(), 0);
      assert.deepEqual((await readShared(page)).league.schedule, []);
      console.log('320px: damaged slot cannot overwrite its schedule.');
    }
    assert.deepEqual(errors, []);
    console.log(width + 'px: 82 games, ' + finished.results.length + ' total results, champion ' + finished.champion
      + ', shared boxes and reload, stale write rejected, failed write retried, both legacy saves restored.');
    await context.close();
  }
} finally {
  await browser?.close();
  server.kill();
}
