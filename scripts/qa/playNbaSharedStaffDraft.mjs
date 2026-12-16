/** Prove two delegated linked NBA drafts and exact slot isolation using native storage. */
import assert from 'node:assert/strict';
import { playNbaSharedPostseasonRounds } from './nbaSharedPostseasonBrowser.mjs';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { setTimeout as delay } from 'node:timers/promises';
import { build } from 'esbuild';
import { chromium } from '../lib/playwrightLoader.mjs';

const width = Number(process.env.WIDTH || 390);
const port = Number(process.env.NBA_STAFF_DRAFT_PORT || 45276);
const origin = `http://127.0.0.1:${port}`;
const career = origin + '/nba-my-career?season=shared';
const office = origin + '/nba-front-office?season=shared';
const control = process.env.NBA_STAFF_DRAFT_CONTROL;
assert(!control || control === 'drop-source', 'Unknown delegated draft control.');
const sourceCheck = 'The saved delegated draft must identify its staff source';
const bytes = JSON.stringify;
const button = (page, name) => page.getByRole('button', { name, exact: true });
const read = (page, key) => page.evaluate(key => new Promise((resolve, reject) => {
  const open = indexedDB.open('dukb-nba-shared-season', 1);
  open.onerror = () => reject(open.error);
  open.onsuccess = () => {
    const db = open.result;
    const transaction = db.transaction('worlds', 'readonly');
    const request = transaction.objectStore('worlds').get(key);
    transaction.oncomplete = () => { db.close(); resolve(request.result); };
    transaction.onabort = () => { db.close(); reject(transaction.error); };
  };
}), key);

const { outputFiles } = await build({ entryPoints: ['src/lib/nbaSharedDraft.ts'], bundle: true, write: false, format: 'esm', platform: 'node' });
const { delegateNbaSharedDraft } = await import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].text).toString('base64'));

const server = spawn(process.execPath, ['scripts/lib/hostLikeServer.mjs', 'dist', String(port)], {
  stdio: 'inherit', windowsHide: true,
});
let browser;
let context;
let controlFired = false;
try {
  for (let tries = 0; !(await fetch(origin + '/robots.txt').then(response => response.ok, () => false)); tries++) {
    if (tries === 49) throw new Error('Loopback build did not start.');
    await delay(200);
  }
  browser = await chromium.launch({ headless: true });
  context = await browser.newContext({ viewport: { width, height: 900 }, serviceWorkers: 'block' });
  await context.route('**/*', route => new URL(route.request().url()).origin === origin ? route.continue() : route.abort());
  await context.routeWebSocket('**/*', socket => socket.close());
  await context.addInitScript(({ site, control }) => {
    if (location.origin !== site) return;
    localStorage.setItem('cookie-consent', 'essential');
    const random = crypto.getRandomValues.bind(crypto);
    crypto.getRandomValues = values => {
      if (values instanceof Uint32Array && values.length === 1) { values[0] = 48219; return values; }
      return random(values);
    };
    const proof = { refuse: true, rejected: 0, altered: 0, writes: [] };
    window.staffDraftProof = proof;
    const put = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function (value, key) {
      if (this.name !== 'worlds' || this.transaction.db.name !== 'dukb-nba-shared-season') return put.call(this, value, key);
      const draft = value.seasonArchive?.at(-1)?.draft;
      const rollover = key === 'slot-2' && value.league.season === 2027 && value.league.round === 1 && draft?.source === 'staff';
      if (rollover && proof.refuse) {
        proof.rejected++;
        throw new DOMException('Proof quota exceeded', 'QuotaExceededError');
      }
      if (rollover && control === 'drop-source') {
        value = structuredClone(value);
        delete value.seasonArchive.at(-1).draft.source;
        proof.altered++;
      }
      const request = put.call(this, value, key);
      this.transaction.addEventListener('complete', () => proof.writes.push([key, value.revision]), { once: true });
      return request;
    };
  }, { site: origin, control });

  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.setDefaultTimeout(30000);
  const staff = button(page, 'Staff draft and start next season');
  await page.goto(career);
  async function create(name) {
    await page.getByLabel('Player name').fill(name);
    await page.getByLabel('Team').selectOption('BOS');
    await button(page, 'Start shared season').click();
    await page.locator('[data-shared-season-phase]').filter({ hasText: /^Round 1 of 41/ }).waitFor();
  }
  await create('Riley Mercer');
  const worldOne = bytes(await read(page, 'active'));
  await page.getByRole('navigation', { name: 'Shared NBA worlds' }).getByRole('link', { name: 'World 2', exact: true }).click();
  await page.waitForURL(career + '&slot=2');
  await create('Dana Orbit');
  const worldId = (await read(page, 'slot-2')).id;

  async function runDraft(year, refuse) {
    assert.equal(await staff.count(), 0);
    await button(page, 'Sim regular season').click();
    await playNbaSharedPostseasonRounds(page);
    await staff.waitFor();
    await button(page, 'Start next season').click({ trial: true });
    const finished = await read(page, 'slot-2');
    assert.equal(finished.phase, 'complete');
    if (!refuse) {
      await button(page, 'Draft a player').click();
      await page.getByText(new RegExp(`^${year} draft · Pick`)).waitFor();
      await button(page, 'Back to season').click();
      assert.equal(bytes(await read(page, 'slot-2')), bytes(finished));
    }
    const expected = delegateNbaSharedDraft(finished).receipt;
    if (refuse) {
      await staff.click();
      await page.getByRole('alert').filter({ hasText: 'The change could not be saved.' }).waitFor();
      assert.equal(bytes(await read(page, 'slot-2')), bytes(finished));
      assert.equal(await page.evaluate(() => window.staffDraftProof.rejected), 1);
      await page.evaluate(() => { window.staffDraftProof.refuse = false; });
    }
    await staff.click();
    await page.getByText(`${year} season`, { exact: true }).waitFor();
    const next = await read(page, 'slot-2');
    const archive = next.seasonArchive.at(-1);
    assert.equal(next.id, worldId);
    assert.equal(next.slot, 2);
    assert.equal(next.revision, finished.revision + 1);
    assert.equal(next.league.round, 1);
    assert.deepEqual(archive.results, finished.results);
    assert.deepEqual(next.seasonArchive.slice(0, -1), finished.seasonArchive ?? []);
    if (control) {
      assert.equal(await page.evaluate(() => window.staffDraftProof.altered), 1);
      assert.equal(archive.draft.source, undefined);
      assert.equal(archive.draft.picks.length, 60);
      controlFired = true;
    }
    assert.equal(archive.draft.source, 'staff', sourceCheck);
    assert.deepEqual(archive.draft, expected);
    assert.equal(archive.draft.picks.length, 60);
    assert.equal(archive.draft.picks.filter(pick => pick.selectedBy === 'cpu').length, 58);
    assert.deepEqual(archive.draft.picks.filter(pick => pick.team === next.team).map(pick => pick.selectedBy), ['staff', 'staff']);
    assert(archive.draft.picks.every(pick => next.league.teams[pick.team].players.some(player => player.id === pick.playerId)));
    assert.equal(bytes(await read(page, 'active')), worldOne);
    assert.equal((await page.evaluate(() => window.staffDraftProof.writes)).filter(([key, revision]) => key === 'slot-2' && revision === next.revision).length, 1);
    return next;
  }

  const first = await runDraft(2027, true);
  await page.getByRole('link', { name: 'Front office', exact: true }).click();
  await page.waitForURL(office + '&slot=2');
  await page.getByText('2027 season', { exact: true }).waitFor();
  assert.equal(bytes(await read(page, 'slot-2')), bytes(first));
  const second = await runDraft(2028, false);
  assert.deepEqual(second.seasonArchive.map(archive => archive.draft.year), [2027, 2028]);
  for (const route of [career, office]) {
    await page.goto(route + '&slot=2');
    await button(page, 'Season archive').click();
    for (const edition of [2026, 2027]) {
      await page.getByLabel('Archived season').selectOption(String(edition));
      const picks = page.getByRole('list', { name: 'Draft picks' });
      if (!(await picks.isVisible())) await page.getByText('Draft results', { exact: true }).click();
      await page.getByText(`${edition + 1} draft`, { exact: true }).waitFor();
      assert.equal(await picks.getByRole('listitem').count(), 60);
      assert.equal(await picks.getByText(/· Staff pick$/).count(), 2);
    }
    assert.equal(bytes(await read(page, 'slot-2')), bytes(second));
    assert.equal(bytes(await read(page, 'active')), worldOne);
    assert.deepEqual(await page.evaluate(() => window.staffDraftProof.writes), []);
  }
  assert.deepEqual(errors, []);
  console.log(`PASS linked NBA staff drafts at ${width}px. Quota retry saved once, 120 picks survived both role reloads, and the other world stayed exact.`);
} catch (error) {
  const fired = controlFired && error.code === 'ERR_ASSERTION' && error.message.startsWith(sourceCheck);
  if (fired) console.error('CONTROL FIRED: all picks were saved after the delegated draft source was removed.');
  console.error(error);
  process.exitCode = control && !fired ? 2 : 1;
} finally {
  await context?.close();
  await browser?.close();
  if (server.exitCode === null && server.signalCode === null) {
    const ended = once(server, 'exit');
    server.kill();
    await ended;
  }
}
