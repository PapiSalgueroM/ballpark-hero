import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { setTimeout as delay } from 'node:timers/promises';
import { build } from 'esbuild';
import { chromium } from '../lib/playwrightLoader.mjs';

const port = Number(process.env.NBA_SHARED_QA_PORT || 4276);
const origin = 'http://127.0.0.1:' + port;
const control = process.env.NBA_SHARED_ROLLOVER_CONTROL;
assert(control === undefined || control === 'missing-score', 'Unknown NBA rollover control.');
const career = '/nba-my-career';
const office = '/nba-front-office';
const careerKey = 'nba-my-career-save-v1';
const officeKey = 'nba-front-office-save-v1';
const fixture = JSON.parse(readFileSync('src/test/fixtures/nbaOldSaves1103.json', 'utf8'));
const legacy = fixture.entries.find(entry => entry.key === 'board:mid').save;
const server = spawn(process.execPath, ['scripts/lib/hostLikeServer.mjs', 'dist', String(port)], { stdio: 'inherit' });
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

function displayScore(result) {
  return `${result.away} ${result.awayPoints}, ${result.home} ${result.homePoints}`;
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

async function checkAvailabilityDelay() {
  const bundle = await build({
    entryPoints: ['src/lib/nbaSharedSeason.ts'], bundle: true, write: false, format: 'esm', platform: 'node',
  });
  const { createNbaSharedSeason, advanceNbaSharedSeason } =
    await import('data:text/javascript;base64,' + Buffer.from(bundle.outputFiles[0].text).toString('base64'));
  const start = createNbaSharedSeason({ name: 'Riley Mercer', position: 'G', team: 'OKC', seed: 1956 });
  const before = advanceNbaSharedSeason(start, 33);
  const expected = advanceNbaSharedSeason(before);
  const delayed = expected.games.at(-2);
  assert.equal(delayed.round, 34);
  assert.deepEqual(delayed.availabilityDelay, {
    recoveryRounds: 1, required: 8, clubs: [{ team: 'OKC', available: 5 }],
  }, 'The engine fixture crosses the regular-season availability threshold.');
  const otherGame = expected.games.at(-1);
  assert.equal(otherGame.round, delayed.round);
  assert.equal(otherGame.availabilityDelay, undefined, 'The other fixture is an undelayed control.');
  assert.deepEqual(expected.results.find(result => result.id === delayed.id)?.availabilityDelay, delayed.availabilityDelay);

  const context = await browser.newContext({ viewport: { width: 320, height: 900 }, serviceWorkers: 'block' });
  const seedUrl = origin + '/__nba-shared-season-fixture';
  await context.route('**/*', route => new URL(route.request().url()).origin === origin ? route.continue() : route.abort());
  await context.routeWebSocket('**/*', socket => socket.close());
  await context.route(seedUrl, route => route.fulfill({ contentType: 'text/html', body: '<title>NBA fixture</title>' }));
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  try {
    await page.goto(seedUrl);
    await page.evaluate(value => new Promise((resolve, reject) => {
      localStorage.setItem('cookie-consent', 'essential');
      const open = indexedDB.open('dukb-nba-shared-season', 1);
      open.onerror = () => reject(open.error);
      open.onupgradeneeded = () => open.result.createObjectStore('worlds');
      open.onsuccess = () => {
        const db = open.result;
        const tx = db.transaction('worlds', 'readwrite');
        tx.objectStore('worlds').put(value, 'active');
        tx.oncomplete = () => { db.close(); resolve(); };
        tx.onabort = () => { db.close(); reject(tx.error); };
      };
    }), before);
    await page.addInitScript(() => {
      window.sharedWorldWrites = 0;
      for (const method of ['add', 'put', 'delete', 'clear']) {
        const original = IDBObjectStore.prototype[method];
        IDBObjectStore.prototype[method] = function (...args) {
          if (this.name === 'worlds' && this.transaction.db.name === 'dukb-nba-shared-season') window.sharedWorldWrites++;
          return original.apply(this, args);
        };
      }
    });

    await page.goto(origin + office + '?season=shared');
    await page.getByRole('button', { name: 'Play next round' }).click();
    const committed = await waitForWorld(page, world => world.revision === before.revision + 1);
    assert.deepEqual(committed, { ...expected, revision: before.revision + 1 });
    const saved = JSON.stringify(committed);
    const { away, home } = delayed.box;
    const score = `${away.team} ${away.pts}, ${home.team} ${home.pts}`;
    let receiptText;

    async function checkSavedGame(expectedWrites) {
      await page.getByRole('button', { name: 'Schedule and results' }).click();
      const games = page.getByLabel('Completed games');
      await games.selectOption(otherGame.id);
      assert.equal(await page.locator('[data-shared-availability-delay]').count(), 0, 'The undelayed game has no receipt.');
      await games.selectOption(delayed.id);
      const receipt = page.locator('[data-shared-availability-delay]');
      await receipt.waitFor({ state: 'visible' });
      await page.getByText(score, { exact: true }).waitFor({ state: 'visible' });
      const text = await receipt.innerText();
      assert.match(text, /The league delayed this game by 1 recovery round\./);
      assert.match(text, /Oklahoma City Thunder had 5 of the 8 eligible players required\./);
      receiptText ??= text;
      assert.equal(text, receiptText);
      assert.equal(JSON.stringify(await readShared(page)), saved, 'Reading the box preserves the exact shared save.');
      assert.equal(await page.evaluate(() => window.sharedWorldWrites), expectedWrites, 'Reading the box issues no world writes.');
      await checkWidth(page, 320);
    }

    await checkSavedGame(1);
    await page.getByRole('link', { name: 'Player career' }).click();
    await page.waitForURL(origin + career + '?season=shared');
    await checkSavedGame(1);
    await page.reload();
    await checkSavedGame(0);
    await page.getByRole('link', { name: 'Front office' }).click();
    await page.waitForURL(origin + office + '?season=shared');
    await checkSavedGame(0);
    await page.reload();
    await checkSavedGame(0);
    assert.deepEqual(errors, []);
    console.log('320px: round ' + delayed.round + ' availability receipt and score agree across both roles and reloads, with no save writes.');
  } finally {
    await context.close();
  }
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

    const finishedBytes = JSON.stringify(finished);
    const rollover = page.getByRole('button', { name: 'Start next season' });
    const stale = await context.newPage();
    await stale.goto(origin + career + '?season=shared');
    const staleRollover = stale.getByRole('button', { name: 'Start next season' });
    await staleRollover.waitFor();

    await page.evaluate(() => { window.refuseSharedSave = true; });
    await rollover.evaluate(button => button.click());
    await page.getByRole('alert').filter({ hasText: 'could not be saved' }).waitFor();
    assert.equal(JSON.stringify(await readShared(page)), finishedBytes, 'A refused rollover keeps exact year-one bytes.');
    await page.evaluate(() => { window.refuseSharedSave = false; });

    if (control === 'missing-score') {
      await page.evaluate(() => {
        const put = IDBObjectStore.prototype.put;
        window.nbaArchiveControl = 0;
        IDBObjectStore.prototype.put = function(value, key) {
          if (this.name === 'worlds' && this.transaction.db.name === 'dukb-nba-shared-season' && value.seasonArchive?.[0]?.results.length) {
            const changed = structuredClone(value);
            changed.seasonArchive[0].results.shift();
            window.nbaArchiveControl++;
            return put.call(this, changed, key);
          }
          return put.call(this, value, key);
        };
      });
    }
    await rollover.evaluate(button => button.click());
    const resumed = await waitForWorld(page, world => world.league.season === 2027);
    if (control === 'missing-score') {
      assert.equal(await page.evaluate(() => window.nbaArchiveControl), 1, 'The control must remove a score from one persisted write.');
      assert.equal(resumed.seasonArchive[0].results.length, finished.results.length - 1);
      console.log('CONTROL FIRED: one committed archive score was removed.');
    }
    assert.equal(resumed.id, opening.id);
    assert.equal(resumed.revision, finished.revision + 1);
    assert.equal(resumed.league.round, 1);
    assert.equal(resumed.league.schedule.length, 41);
    assert(resumed.league.schedule.every(slate => slate.length === 30));
    assert.equal(resumed.athleteId, opening.athleteId);
    assert.equal(resumed.seasonArchive.length, 1);
    assert.equal(resumed.seasonArchive[0].results.length, finished.results.length, 'Archive retains every settled league and postseason score.');
    for (const field of ['league', 'games', 'results', 'postseason', 'champion', 'team', 'athleteId']) {
      assert.deepEqual(resumed.seasonArchive[0][field], finished[field]);
    }
    await staleRollover.evaluate(button => button.click());
    await stale.getByRole('alert').filter({ hasText: 'changed in another tab' }).waitFor();
    assert.equal(JSON.stringify(await readShared(stale)), JSON.stringify(resumed), 'A stale rollover cannot replace the committed archive.');
    await stale.close();

    const archivedFeatured = finished.games[0];
    const archivedResult = finished.results.find(result => result.id === archivedFeatured.id);
    const otherClub = finished.results.find(result => result.round === 1 && result.home !== finished.team && result.away !== finished.team);
    async function checkArchive() {
      await page.getByRole('button', { name: 'Season archive' }).click();
      await page.getByLabel('Archived season').waitFor();
      assert.equal(await page.getByLabel('Archived season').inputValue(), '2026');
      assert.equal(await page.getByRole('region', { name: 'Season recap' }).innerText(), recap);
      const games = page.getByLabel('Completed games');
      assert.equal(await games.locator('option').count(), finished.games.length);
      await games.selectOption(archivedFeatured.id);
      await page.locator('[data-shared-season-archive] p').filter({ hasText: displayScore(archivedResult) }).waitFor();
      await page.getByText('League scores', { exact: true }).click();
      const scores = page.getByRole('list', { name: 'League results' });
      await scores.getByText(displayScore(otherClub), { exact: true }).waitFor();
      assert.equal(await scores.getByRole('listitem').count(), 30);
      await page.getByLabel('League round').selectOption('42');
      await scores.getByText(displayScore(finished.results.at(-1)), { exact: true }).waitFor();
      assert.equal(await scores.getByRole('listitem').count(), finished.results.length - regular.results.length);
      assert.equal(JSON.stringify(await readShared(page)), JSON.stringify(resumed), 'Reviewing the archive is read-only.');
      await checkWidth(page, width);
    }

    await checkArchive();
    await page.getByRole('link', { name: 'Player career' }).click();
    await page.waitForURL(origin + career + '?season=shared');
    await page.reload();
    await checkArchive();
    await page.getByRole('button', { name: 'Back to season' }).click();
    await page.getByRole('button', { name: 'Play next round' }).click();
    const yearTwo = await waitForWorld(page, world => world.league.season === 2027 && world.league.round === 2);
    assert.equal(yearTwo.games.length, 2);
    assert.equal(yearTwo.results.length, 30);
    assert.deepEqual(yearTwo.seasonArchive, resumed.seasonArchive);
    assert.equal(await page.locator('[data-shared-season-year]').innerText(), '2027 season');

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
      + ', exact rollover and season-two opening round, archive and reload in both roles, stale and refused writes checked, both legacy saves restored.');
    await context.close();
  }
  await checkAvailabilityDelay();
} finally {
  await browser?.close();
  server.kill();
}
