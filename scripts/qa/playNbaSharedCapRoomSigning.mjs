/** Play the normal Cleveland opening market and carry a real cap-room deal through next season. */
import '../lib/offlineTransport.cjs';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { readFile } from 'node:fs/promises';
import { setTimeout as delay } from 'node:timers/promises';
import { chromium } from '../lib/playwrightLoader.mjs';
import { playNbaSharedPostseasonRounds } from './nbaSharedPostseasonBrowser.mjs';

const control = process.env.NBA_CAP_SIGNING_CONTROL;
assert(!control || ['shortened-term', 'predecessor'].includes(control), 'Unknown cap-room control.');
const port = Number(process.env.NBA_CAP_SIGNING_PORT || 45531);
const origin = 'http://127.0.0.1:' + port;
const widths = process.env.WIDTH ? [Number(process.env.WIDTH)] : [390, 1280];
const target = 'slot-2';
const office = '/nba-front-office?season=shared';
const career = '/nba-my-career?season=shared';
const slot = '&slot=2';
const playerId = 'LAC-8';
const shortTermCheck = 'The accepted player must retain three seasons';
const priorMarketCheck = 'The actual affordable market player must be offered';
const readableSigning = 'Signed Marquis Jarreau · C · 3 years · $27.3M per year';
const html = await readFile('dist/index.html', 'utf8');
const entry = html.match(/\/assets\/(index-[\w-]+\.js)/)?.[1];
assert(entry, 'An exact built app entry is required.');
if (process.env.NBA_CAP_SIGNING_BUNDLE) assert.equal(entry, process.env.NBA_CAP_SIGNING_BUNDLE);

const server = spawn(process.execPath, ['scripts/lib/hostLikeServer.mjs', 'dist', String(port)], {
  stdio: 'ignore', windowsHide: true,
});
const button = (page, name) => page.getByRole('button', { name, exact: true });
const bytes = JSON.stringify;
const phase = page => page.locator('[data-shared-season-phase]');
const read = (page, address = target) => page.evaluate(address => new Promise((resolve, reject) => {
  const request = indexedDB.open('dukb-nba-shared-season', 1);
  request.onerror = () => reject(request.error);
  request.onsuccess = () => {
    const db = request.result;
    const transaction = db.transaction('worlds', 'readonly');
    const record = transaction.objectStore('worlds').get(address);
    transaction.oncomplete = () => { db.close(); resolve(record.result); };
    transaction.onabort = () => { db.close(); reject(transaction.error); };
  };
}), address);

async function create(page, name, team) {
  await page.getByLabel('Player name').fill(name);
  await page.getByLabel('Team').selectOption(team);
  await button(page, 'Start shared season').click();
  await phase(page).filter({ hasText: /^Round 1 of 41/ }).waitFor();
}

async function finish(page) {
  await button(page, 'Sim regular season').click();
  await playNbaSharedPostseasonRounds(page);
  await button(page, 'Start next season').waitFor();
}

let browser;
let controlFired = false;
try {
  for (let tries = 0; ; tries++) {
    if (await fetch(origin + '/').then(response => response.text(), () => '') === html) break;
    assert(tries < 50, 'The exact loopback build did not start.');
    await delay(150);
  }
  browser = await chromium.launch({ args: ['--no-proxy-server', '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1'] });
  for (const width of widths) {
    const context = await browser.newContext({ viewport: { width, height: 844 }, serviceWorkers: 'block', reducedMotion: 'reduce' });
    try {
      await context.route('**/*', route => new URL(route.request().url()).origin === origin ? route.continue() : route.abort());
      await context.routeWebSocket('**/*', socket => socket.close());
      await context.addInitScript(({ origin, target, control, playerId }) => {
        if (location.origin !== origin) return;
        localStorage.setItem('cookie-consent', 'essential');
        const random = crypto.getRandomValues.bind(crypto);
        crypto.getRandomValues = values => {
          if (values instanceof Uint32Array && values.length === 1) { values[0] = 48219; return values; }
          return random(values);
        };
        const proof = window.capSigningProof = { refuse: true, refused: null, changed: 0, writes: [] };
        const put = IDBObjectStore.prototype.put;
        IDBObjectStore.prototype.put = function(record, key) {
          if (this.name !== 'worlds' || this.transaction.db.name !== 'dukb-nba-shared-season') return put.call(this, record, key);
          const signing = record.openingSigning;
          if (key === target && record.league.season === 2027 && record.league.round === 1
            && signing?.playerId === playerId && signing.terms === 'cap-room') {
            if (proof.refuse) {
              proof.refused = JSON.stringify(record);
              throw new DOMException('Proof cap-room refusal', 'QuotaExceededError');
            }
            if (control === 'shortened-term') {
              record = structuredClone(record);
              const player = record.league.teams.CLE.players.find(player => player.id === playerId);
              if (player?.years !== 3) throw Error('The native fault requires a real three-year contract.');
              player.years = 1;
              proof.changed++;
            }
          }
          const write = put.call(this, record, key);
          this.transaction.addEventListener('complete', () => proof.writes.push([key, record.revision]), { once: true });
          return write;
        };
      }, { origin, target, control, playerId });
      const page = await context.newPage();
      page.setDefaultTimeout(30_000);
      const errors = [];
      page.on('pageerror', error => errors.push(error.message));

      await page.goto(origin + office);
      await create(page, 'Separate World', 'BOS');
      const sibling = bytes(await read(page, 'active'));
      await page.goto(origin + office + slot);
      await create(page, 'Riley Mercer', 'CLE');
      await finish(page);
      const finished26 = await read(page);
      await button(page, 'Start next season').click();
      await page.getByText('2027 season', { exact: true }).waitFor();
      const opening = await read(page);
      assert.deepEqual(opening.seasonArchive[0].results, finished26.results);
      const market = opening.league.freeAgents.find(player => player.id === playerId);
      assert.deepEqual([market.name, market.age, market.salary, market.years], ['Marquis Jarreau', 27, 27.3, 1]);
      assert.deepEqual(opening.seasonArchive[0].seasonAdvance.payload.openingPayroll, {
        cap: 177, payroll: 119.9, deadMoney: 0, taxHeld: 0, capRoom: 57.1,
      });
      const openingBytes = bytes(opening);
      await button(page, 'Free agents').click();
      await page.getByRole('heading', { name: 'Free agents', exact: true }).waitFor();
      const marketSelect = page.getByLabel('Free agent');
      const offered = await marketSelect.locator('option').evaluateAll(elements => elements.map(option => option.value));
      if (control === 'predecessor') {
        await page.getByText('No free agent is asking for the minimum.', { exact: true }).waitFor();
        assert.equal(await marketSelect.count(), 0);
        assert(!offered.includes(playerId));
        assert.equal(await button(page, 'Sign for 3 years').count(), 0);
        assert.equal(bytes(await read(page)), openingBytes);
        assert.equal(bytes(await read(page, 'active')), sibling);
        controlFired = true;
      }
      assert(offered.includes(playerId), priorMarketCheck);
      await marketSelect.selectOption(playerId);
      assert(await button(page, 'Sign for one year').isDisabled());
      await page.getByText('3 years at $27.3M per year · Cap room after signing $29.8M', { exact: true }).waitFor();
      const approve = button(page, 'Sign for 3 years');
      await approve.click();
      await page.getByRole('alert').filter({ hasText: 'The change could not be saved' }).waitFor();
      assert.equal(bytes(await read(page)), openingBytes);
      assert.equal(bytes(await read(page, 'active')), sibling);
      const attempted = await page.evaluate(() => window.capSigningProof.refused);
      assert(attempted);
      await page.evaluate(() => { window.capSigningProof.refuse = false; });
      await approve.click();
      await page.getByText(readableSigning, { exact: true }).waitFor();
      const accepted = await read(page);
      assert.equal(accepted.revision, opening.revision + 1);
      assert.equal((await page.evaluate(() => window.capSigningProof.writes)).filter(([key, rev]) => key === target && rev === accepted.revision).length, 1);
      assert.deepEqual(accepted.seasonArchive, opening.seasonArchive);
      assert.equal(accepted.league.freeAgents.some(player => player.id === playerId), false);
      const signed = accepted.league.teams.CLE.players.find(player => player.id === playerId);
      if (control === 'shortened-term') {
        assert.equal(await page.evaluate(() => window.capSigningProof.changed), 1);
        assert.equal(accepted.openingSigning.years, 3);
        assert.equal(signed.years, 1);
        const damaged = bytes(accepted);
        await page.reload();
        await page.getByRole('alert').filter({ hasText: 'The shared season could not be opened' }).waitFor();
        assert.equal(bytes(await read(page)), damaged);
        assert.equal(bytes(await read(page, 'active')), sibling);
        assert.deepEqual(await page.evaluate(() => window.capSigningProof.writes), []);
        controlFired = true;
      }
      assert.equal(signed.years, 3, shortTermCheck);
      assert.equal(bytes(accepted), attempted);
      assert.deepEqual(signed, { ...market, years: 3 });
      await button(page, 'Back to season').click();
      await button(page, 'Payroll').click();
      const payroll = page.getByRole('region', { name: 'Current payroll' });
      await payroll.getByText('$29.8M', { exact: true }).waitFor();
      assert((await payroll.innerText()).includes('$147.2M'));

      await page.goto(origin + career + slot);
      await page.getByText(readableSigning, { exact: true }).waitFor();
      assert.equal(await button(page, 'Free agents').count(), 0);
      assert.equal(bytes(await read(page)), bytes(accepted));
      assert.deepEqual(await page.evaluate(() => window.capSigningProof.writes), []);
      await finish(page);
      const finished27 = await read(page);
      await button(page, 'Start next season').click();
      await page.getByText('2028 season', { exact: true }).waitFor();
      const next = await read(page);
      const returning = next.league.teams.CLE.players.find(player => player.id === playerId);
      assert.deepEqual([returning.age, returning.salary, returning.years], [28, 27.3, 2]);
      assert.deepEqual(next.seasonArchive.at(-1).openingSigning, accepted.openingSigning);
      assert.deepEqual(next.seasonArchive.at(-1).results, finished27.results);
      for (const role of [career, office]) {
        await page.goto(origin + role + slot);
        await button(page, 'Season archive').click();
        await page.getByText(readableSigning, { exact: true }).waitFor();
        assert.equal(bytes(await read(page)), bytes(next));
        assert.equal(bytes(await read(page, 'active')), sibling);
        assert.deepEqual(await page.evaluate(() => window.capSigningProof.writes), []);
      }
      assert.deepEqual(errors, []);
      console.log('PASS ' + entry + ' ' + width + 'px. Cleveland signed the real $27.3M three-year offer once after a refusal, held its other save, and reopened the original contract in both roles. Next season kept the same salary, age 28 and two years remaining.');
    } finally {
      await context.close();
    }
  }
} catch (error) {
  const wanted = control === 'shortened-term' ? shortTermCheck : priorMarketCheck;
  const expected = controlFired && error.code === 'ERR_ASSERTION' && error.message.startsWith(wanted);
  if (expected) console.error(control === 'shortened-term'
    ? 'CONTROL FIRED: one changed stored term refused the damaged slot and held both saves byte for byte.'
    : 'CONTROL FIRED: the genuine affordable three-year candidate exists in the market but the earlier app does not offer him.');
  console.error(error);
  process.exitCode = control && !expected ? 2 : 1;
} finally {
  await browser?.close();
  if (server.exitCode === null && server.signalCode === null) {
    const ended = once(server, 'exit');
    server.kill();
    await ended;
  }
}
