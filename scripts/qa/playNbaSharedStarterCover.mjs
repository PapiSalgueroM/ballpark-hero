import '../lib/offlineTransport.cjs';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { readFile } from 'node:fs/promises';
import { setTimeout as delay } from 'node:timers/promises';
import { build } from 'esbuild';

const seed = 26;
const target = 'slot-2';
const port = Number(process.env.NBA_STARTER_COVER_PORT ?? 45371);
const origin = 'http://127.0.0.1:' + port;
const control = process.env.NBA_STARTER_COVER_CONTROL;
assert(!control || control === 'drop-receipt', 'Unknown starter cover control.');
const receiptCheck = 'Both actual Round 1 covers must survive the accepted turn';
const { outputFiles } = await build({
  stdin: { resolveDir: process.cwd(), loader: 'ts', contents: `
    import { createNbaSharedSeason, advanceNbaSharedSeason, NBA_SHARED_ROUNDS, startNextNbaSharedSeason } from './src/lib/nbaSharedSeason';
    import { readNbaSharedStarterCover } from './src/lib/nbaSharedStarterCover';
    export const earlierOpening = createNbaSharedSeason({ name: 'Riley Mercer', position: 'G', team: 'BOS', seed: ${seed}, slot: 2 });
    export const first = advanceNbaSharedSeason(earlierOpening);
    export const completed = advanceNbaSharedSeason(advanceNbaSharedSeason(first, NBA_SHARED_ROUNDS));
    export const archive = startNextNbaSharedSeason(completed).seasonArchive[0];
    export const recovered = archive.games.find(game => game.id === 'r3-2');
    export const wear = archive.games.find(game => game.id === 'p18');
    export const playoffReturn = archive.games.find(game => game.id === 'p20');
    export const visible = readNbaSharedStarterCover(wear, archive);
  ` },
  bundle: true, write: false, format: 'esm', platform: 'node', tsconfig: 'tsconfig.app.json',
});
const { earlierOpening, first, completed, archive, recovered, wear, playoffReturn, visible } = await import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64'));
const required = [{ slot: 4, preferred: { id: 'BOS-athlete', name: 'Riley Mercer' }, replacementId: 'BOS-8' }];
assert.deepEqual(first.games.map(game => [game.id, game.box.home.pts, game.box.away.pts]), [['r1-10', 126, 104], ['r1-20', 95, 112]]);
assert.deepEqual(first.games.map(game => game.starterCover), [required, required]);
assert.deepEqual(archive.results, completed.results);
assert.equal(archive.results.length, 1319);
assert.equal(recovered.starterCover, undefined);
assert.equal(playoffReturn.starterCover, undefined);
assert.equal(wear.minutes['BOS-8'], 32);
assert.deepEqual(visible, [{ slot: 3, preferred: 'Quentin Oakhurst', replacement: 'Jalen Castleton' }]);
console.log('NBA BOS seed 26: two actual Round 1 covers, Round 3 return, playoff cover p18 and return p20, 1,319 outcomes.');
if (process.argv.includes('--fixture-only')) process.exit(0);

const { chromium } = await import('../lib/playwrightLoader.mjs');
const html = await readFile('dist/index.html', 'utf8');
const entry = html.match(/\/assets\/index-[\w-]+\.js/)?.[0];
assert(entry, 'An exact built entry is required.');
const server = spawn(process.execPath, ['scripts/lib/hostLikeServer.mjs', 'dist', String(port)], { stdio: 'ignore', windowsHide: true });
let browser;
let fired = false;
try {
  for (let tries = 0; ; tries++) {
    if (await fetch(origin + '/').then(response => response.text(), () => '') === html) break;
    if (tries >= 50) throw new Error('Loopback did not start with the built manifest.');
    await delay(150);
  }
  console.log('entry ' + entry);
  browser = await chromium.launch({ args: ['--no-proxy-server', '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1'] });
  const widths = process.env.WIDTH ? [Number(process.env.WIDTH)] : [390, 1280];
  for (const width of widths) {
    const context = await browser.newContext({ viewport: { width, height: 844 }, reducedMotion: 'reduce', serviceWorkers: 'block' });
    try {
      await context.route('**/*', request => new URL(request.request().url()).origin === origin ? request.continue() : request.abort());
      await context.routeWebSocket('**/*', socket => socket.close());
      await context.addInitScript(({ origin, target, seed, control }) => {
        if (location.origin !== origin) return;
        localStorage.setItem('cookie-consent', 'essential');
        const values = crypto.getRandomValues.bind(crypto);
        crypto.getRandomValues = array => {
          if (array instanceof Uint32Array && array.length === 1) { array[0] = seed; return array; }
          return values(array);
        };
        const proof = window.coverProof = { refuse: true, refused: null, dropped: 0, writes: [] };
        const put = IDBObjectStore.prototype.put;
        IDBObjectStore.prototype.put = function(record, key) {
          if (this.name !== 'worlds' || this.transaction.db.name !== 'dukb-nba-shared-season') return put.call(this, record, key);
          const first = key === target && record.revision === 1 && record.games[0]?.id === 'r1-10';
          if (first && proof.refuse) {
            proof.refused = JSON.stringify(record);
            throw new DOMException('Fixture quota refusal', 'QuotaExceededError');
          }
          if (first && control === 'drop-receipt' && record.games[0].starterCover) {
            record = structuredClone(record);
            delete record.games[0].starterCover;
            proof.dropped++;
          }
          const accepted = put.call(this, record, key);
          this.transaction.addEventListener('complete', () => proof.writes.push([key, record.revision]), { once: true });
          return accepted;
        };
      }, { origin, target, seed, control });
      const page = await context.newPage();
      const errors = [];
      page.on('pageerror', error => errors.push(error.message));
      page.setDefaultTimeout(25_000);
      const button = name => page.getByRole('button', { name, exact: true });
      const href = (role, slot = '') => origin + (role === 'career' ? '/nba-my-career' : '/nba-front-office') + '?season=shared' + slot;
      const record = (key, value) => page.evaluate(({ key, value }) => new Promise((resolve, reject) => {
        const open = indexedDB.open('dukb-nba-shared-season', 1);
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const db = open.result;
          const tx = db.transaction('worlds', value ? 'readwrite' : 'readonly');
          const store = tx.objectStore('worlds');
          const request = value ? store.put(value, key) : store.get(key);
          tx.oncomplete = () => { db.close(); resolve(request.result); };
          tx.onabort = () => { db.close(); reject(tx.error); };
        };
      }), { key, value });
      const read = key => record(key);
      const selectBox = async (id, player, minutes, receipt = null) => {
        await page.getByRole('combobox', { name: 'Completed games' }).selectOption(id);
        const details = page.locator('details').filter({ has: page.getByText('Full box score', { exact: true }) });
        if (!(await details.evaluate(node => node.open))) await details.locator('summary').click();
        const row = details.getByRole('table', { name: 'Boston Celtics' }).getByRole('row', { name: new RegExp('^' + player + ' ') });
        assert.equal(await row.getByRole('cell').first().innerText(), String(minutes));
        const cover = details.getByRole('list', { name: 'Starter cover' });
        if (receipt) await cover.getByText(receipt, { exact: true }).waitFor();
        else assert.equal(await cover.count(), 0);
      };
      const starter5 = 'Starter 5 · Jalen Castleton covered for Riley Mercer.';
      const starter4 = 'Starter 4 · Jalen Castleton covered for Quentin Oakhurst.';
      async function create(name) {
        await page.getByLabel('Player name').fill(name);
        await page.getByLabel('Team').selectOption('BOS');
        await button('Start shared season').click();
        await page.locator('[data-shared-season-phase]').filter({ hasText: /^Round 1 of 41/ }).waitFor();
      }
      await page.goto(href('career'));
      await create('Separate World');
      const sibling = JSON.stringify(await read('active'));
      // Keep the earlier draw stream for the known p18/p20 availability witness.
      await record(target, earlierOpening);
      await page.goto(href('career', '&slot=2'));
      await button('Play next round').waitFor();
      const opening = await read(target);
      assert.deepEqual(opening, earlierOpening);
      assert.equal(opening.seed, seed);
      await button('Play next round').click();
      await page.getByRole('alert').filter({ hasText: 'could not be saved' }).waitFor();
      assert.equal(JSON.stringify(await read(target)), JSON.stringify(opening));
      assert.equal(JSON.stringify(await read('active')), sibling);
      await page.evaluate(() => { window.coverProof.refuse = false; });
      await button('Play next round').click();
      await page.locator('[data-shared-season-phase]').filter({ hasText: /^Round 2 of 41/ }).waitFor();
      const accepted = await read(target);
      if (control) {
        assert.equal(await page.evaluate(() => window.coverProof.dropped), 1);
        assert.equal(accepted.games[0].starterCover, undefined);
        assert.deepEqual(accepted.games[1].starterCover, required);
        fired = true;
      }
      assert.deepEqual(accepted.games.map(game => game.starterCover), [required, required], receiptCheck);
      assert.equal(JSON.stringify(accepted), await page.evaluate(() => window.coverProof.refused));
      assert.deepEqual(await page.evaluate(() => window.coverProof.writes.filter(([key, revision]) => key === 'slot-2' && revision > 0)), [[target, 1]]);
      for (const role of ['career', 'front-office']) {
        await page.goto(href(role, '&slot=2'));
        await button('Schedule and results').click();
        await selectBox('r1-10', 'Jalen Castleton', 30, starter5);
        await selectBox('r1-20', 'Jalen Castleton', 30, starter5);
        assert.equal(JSON.stringify(await read(target)), JSON.stringify(accepted));
        assert.deepEqual(await page.evaluate(() => window.coverProof.writes), []);
      }
      await button('Back to season').click();
      await button('Sim regular season').click();
      await button('Play postseason').waitFor();
      const beforePostseason = await read(target);
      assert.equal(await button('Play next postseason round').count(), 0);
      await button('Play postseason').click();
      await button('Start next season').waitFor();
      const closed = await read(target);
      assert.equal(closed.revision, beforePostseason.revision + 1);
      assert.deepEqual(closed.results, completed.results);
      assert.deepEqual(closed.games, completed.games);
      await button('Start next season').click();
      await page.getByText('2027 season', { exact: true }).waitFor();
      const rolled = await read(target);
      assert.deepEqual(rolled.seasonArchive[0].games, closed.games);
      for (const role of ['career', 'front-office']) {
        await page.goto(href(role, '&slot=2'));
        await button('Season archive').click();
        await selectBox('r1-10', 'Jalen Castleton', 30, starter5);
        await selectBox('r1-20', 'Jalen Castleton', 30, starter5);
        await selectBox('r3-2', 'Riley Mercer', 30);
        await selectBox('p18', 'Jalen Castleton', 32, starter4);
        await selectBox('p20', 'Quentin Oakhurst', 32);
        assert.equal(JSON.stringify(await read(target)), JSON.stringify(rolled));
        assert.equal(JSON.stringify(await read('active')), sibling);
        assert.deepEqual(await page.evaluate(() => window.coverProof.writes), []);
      }
      const damaged = structuredClone(rolled);
      damaged.seasonArchive[0].games[0].starterCover[0].replacementId = 'BOS-1';
      assert.notEqual(JSON.stringify(damaged), JSON.stringify(rolled));
      await page.evaluate(({ target, damaged }) => new Promise((resolve, reject) => {
        const open = indexedDB.open('dukb-nba-shared-season', 1);
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const db = open.result;
          const tx = db.transaction('worlds', 'readwrite');
          tx.objectStore('worlds').put(damaged, target);
          tx.oncomplete = () => { db.close(); resolve(); };
          tx.onabort = () => { db.close(); reject(tx.error); };
        };
      }), { target, damaged });
      await page.reload();
      await button('Season archive').click();
      await selectBox('r1-10', 'Jalen Castleton', 30);
      await page.locator('[data-shared-season-archive] p').filter({ hasText: /^BOS 104, ATL 126$/ }).waitFor();
      await selectBox('r1-20', 'Jalen Castleton', 30, starter5);
      assert.equal(JSON.stringify(await read(target)), JSON.stringify(damaged));
      assert.equal(JSON.stringify(await read('active')), sibling);
      assert.deepEqual(await page.evaluate(() => window.coverProof.writes), []);
      assert.deepEqual(errors, []);
      console.log(`PASS ${width}px linked NBA starter cover. Exact quota, both same-round fixtures, both roles, playoff wear and a damaged detail with score and sibling held.`);
    } finally {
      await context.close();
    }
  }
} catch (error) {
  const caught = fired && error.code === 'ERR_ASSERTION' && error.message.startsWith(receiptCheck);
  if (caught) console.error('CONTROL FIRED: the native write lost one of the actual Round 1 starter covers.');
  console.error(error);
  process.exitCode = control && !caught ? 2 : 1;
} finally {
  await browser?.close();
  if (server.exitCode === null && server.signalCode === null) {
    const ended = once(server, 'exit');
    server.kill();
    await ended;
  }
}
