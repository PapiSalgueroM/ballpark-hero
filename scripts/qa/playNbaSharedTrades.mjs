/** Normal linked season trade and rollover through the mounted roles and real IndexedDB.
 * NBA_SHARED_TRADE_CONTROL=missing-receipt drops a real accepted receipt before it reaches storage.
 * NBA_SHARED_TRADE_CONTROL=early-stop plays one round short and must fail the closure check.
 */
import assert from 'node:assert/strict';
import { playNbaSharedPostseasonRounds } from './nbaSharedPostseasonBrowser.mjs';
import { spawn } from 'node:child_process';
import { setTimeout as delay } from 'node:timers/promises';
import { build } from 'esbuild';
import { chromium } from '../lib/playwrightLoader.mjs';

const port = Number(process.env.NBA_SHARED_TRADE_PORT || 45264);
const site = new URL(process.env.BASE || `http://127.0.0.1:${port}`);
assert(['127.0.0.1', 'localhost', '[::1]'].includes(site.hostname), 'Use an isolated loopback build.');
const control = process.env.NBA_SHARED_TRADE_CONTROL;
assert(control === undefined || control === 'missing-receipt' || control === 'early-stop', 'Unknown NBA trade control.');
const width = Number(process.env.WIDTH || 390);
const office = '/nba-front-office?season=shared';
const career = '/nba-my-career?season=shared';
const seed = 48219;
const choices = [
  { partner: 'NYK', outgoing: 'BOS-1', incoming: 'NYK-2' },
  { partner: 'CLE', outgoing: 'NYK-2', incoming: 'CLE-13' },
];

const bundle = await build({
  stdin: { contents: `
    export { advanceNbaSharedSeason, NBA_SHARED_ROUNDS, NBA_SHARED_GAMES_PER_ROUND } from './src/lib/nbaSharedSeason';
    export { nbaTrade } from './src/lib/nbaFrontOffice';
  `, resolveDir: process.cwd() },
  bundle: true, write: false, format: 'esm', platform: 'node',
});
const { advanceNbaSharedSeason, NBA_SHARED_ROUNDS, NBA_SHARED_GAMES_PER_ROUND, nbaTrade } =
  await import('data:text/javascript;base64,' + Buffer.from(bundle.outputFiles[0].text).toString('base64'));

const button = (page, name) => page.getByRole('button', { name, exact: true });
const receipts = page => page.locator('[data-shared-trade-receipt]');
const counts = page => page.evaluate(() => window.tradeProof);
const bytes = world => JSON.stringify(world);
const player = world => world.league.teams[world.team].players.find(row => row.id === world.athleteId);

function readWorld(page) {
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

async function openRole(page, name, path) {
  const link = page.getByRole('link', { name, exact: true });
  await link.click();
  await page.waitForURL(new URL(path, site).href);
  await link.and(page.locator('[aria-current="page"]')).waitFor();
}

async function chooseTrade(page, { partner, outgoing, incoming }) {
  await page.getByLabel('Trade partner').selectOption(partner);
  await page.getByLabel('Offer player').selectOption(outgoing);
  await page.getByLabel('Request player').selectOption(incoming);
}

function checkSwap(before, saved, choice) {
  const home = { ...before.league.teams[before.team] };
  const away = { ...before.league.teams[choice.partner] };
  const outgoing = home.players.find(row => row.id === choice.outgoing);
  const incoming = away.players.find(row => row.id === choice.incoming);
  assert.equal(nbaTrade(home, away, choice.outgoing, choice.incoming, false, before.league.cap, before.league.taxScale),
    'accepted', 'The selected, unmodified roster pair meets the existing trade rules.');

  assert.equal(saved.revision, before.revision + 1);
  assert.deepEqual(saved.league, {
    ...before.league, teams: { ...before.league.teams, [before.team]: home, [choice.partner]: away },
  }, 'The only league change is the original engine’s swap.');
  assert.equal(bytes(saved.results), bytes(before.results));
  assert.equal(bytes(saved.games), bytes(before.games));
  assert.equal(bytes(saved.matchEvents), bytes(before.matchEvents));
  assert.deepEqual(player(saved), player(before), 'The created player stays on the same team with the same record.');
  return {
    sequence: (before.trades?.length ?? 0) + 1, round: before.league.round, partner: choice.partner,
    outgoing: { id: outgoing.id, name: outgoing.name },
    incoming: { id: incoming.id, name: incoming.name },
  };
}

async function seeReceipt(page, receipt) {
  const row = page.locator(`[data-shared-trade-receipt="${receipt.sequence}"]`);
  await row.waitFor();
  const display = await row.innerText();
  assert(display.includes(`Acquired ${receipt.incoming.name} for ${receipt.outgoing.name}.`));
  assert(display.endsWith(`Round ${receipt.round}`));
}

async function seeTradeHistory(page, history) {
  await seeReceipt(page, history.at(-1));
  const earlier = page.getByText('Earlier trades', { exact: true });
  await earlier.click();
  await seeReceipt(page, history[0]);
  assert.equal(await receipts(page).count(), history.length);
}

async function seePlayer(page, world, clubName) {
  const athlete = player(world);
  assert(athlete, 'The created player is still on the saved club roster.');
  const card = page.getByRole('region', { name: 'Team record' });
  await card.getByRole('heading', { name: clubName, exact: true }).waitFor();
  const line = `${athlete.name} · ${athlete.pos} · ${athlete.ovr} OVR · Age ${athlete.age}${athlete.out > 0 ? ' · Injured' : ''}`;
  await card.getByText(line, { exact: true }).waitFor();
}

const server = process.env.BASE ? null : spawn(
  process.execPath, ['scripts/lib/hostLikeServer.mjs', 'dist', String(port)], { stdio: 'inherit', windowsHide: true },
);
let browser;
try {
  for (let attempt = 0; !(await fetch(site).then(response => response.ok, () => false)); attempt++) {
    if (attempt === 49) throw new Error('The loopback build did not start.');
    await delay(200);
  }
  browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({ viewport: { width, height: 900 }, serviceWorkers: 'block' });
  await context.route('**/*', route => new URL(route.request().url()).origin === site.origin ? route.continue() : route.abort());
  await context.routeWebSocket('**/*', socket => socket.close());
  await context.addInitScript(({ origin, seed, control }) => {
    if (window.top !== window || location.origin !== origin) return;
    localStorage.setItem('cookie-consent', 'essential');
    const entropy = crypto.getRandomValues.bind(crypto);
    crypto.getRandomValues = words => {
      if (words instanceof Uint32Array && words.length === 1) { words[0] = seed; return words; }
      return entropy(words);
    };

    const proof = { refuse: false, refused: 0, stripped: 0, commits: [] };
    window.tradeProof = proof;
    const put = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function (value, key) {
      if (this.name !== 'worlds' || this.transaction.db.name !== 'dukb-nba-shared-season' || key !== 'active') {
        return put.call(this, value, key);
      }
      if (proof.refuse && value.trades?.length === 1) {
        proof.refused++;
        throw new DOMException('Trade proof refusal', 'QuotaExceededError');
      }
      if (control === 'missing-receipt' && !proof.stripped && value.trades?.length === 1) {
        value = { ...value };
        delete value.trades;
        proof.stripped++;
      }
      const checkpoint = { revision: value.revision, trades: value.trades?.length ?? 0 };
      this.transaction.addEventListener('complete', () => proof.commits.push(checkpoint), { once: true });
      return put.call(this, value, key);
    };
  }, { origin: site.origin, seed, control });

  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.setDefaultTimeout(16000);
  await page.goto(new URL(office, site).href);
  await page.getByLabel('Player name').fill('Riley Mercer');
  await page.getByLabel('Position').selectOption('G');
  await page.getByLabel('Team').selectOption('BOS');
  const clubName = await page.getByLabel('Team').locator('option:checked').textContent();
  await button(page, 'Start shared season').click();
  const phase = page.locator('[data-shared-season-phase]');
  await phase.filter({ hasText: 'Round 1 of 41' }).waitFor();
  const opening = await readWorld(page);
  assert.equal(opening.seed, seed);
  assert.equal(opening.team, 'BOS');
  assert.equal(opening.revision, 0);
  await button(page, 'Play next round').click();
  await phase.filter({ hasText: 'Round 2 of 41' }).waitFor();
  const played = await readWorld(page);
  assert.equal(played.revision, 1);
  assert.equal(played.results.length, opening.league.schedule[0].length);
  assert.equal(played.games.length, NBA_SHARED_GAMES_PER_ROUND);
  assert.deepEqual((await counts(page)).commits, [{ revision: 0, trades: 0 }, { revision: 1, trades: 0 }]);

  await button(page, 'Trades').click();
  await chooseTrade(page, choices[0]);
  await page.evaluate(() => { window.tradeProof.refuse = true; });
  await button(page, 'Offer trade').click();
  await page.getByRole('alert').filter({ hasText: 'The change could not be saved.' }).waitFor();
  assert.equal((await counts(page)).refused, 1, 'The real trade transaction encountered the quota fault.');
  assert.equal((await counts(page)).commits.length, 2);
  assert.equal(bytes(await readWorld(page)), bytes(played), 'A refused transaction did not swap players or write a receipt.');
  assert.equal(await receipts(page).count(), 0);
  assert.equal(await page.getByText(/declined this offer|does not fit|Trade did not go through/).count(), 0);
  await page.evaluate(() => { window.tradeProof.refuse = false; });

  await button(page, 'Offer trade').click();
  await receipts(page).first().waitFor();
  const once = await readWorld(page);
  const first = checkSwap(played, once, choices[0]);
  if (control === 'missing-receipt') {
    assert.equal((await counts(page)).stripped, 1, 'The accepted trade actually went to the store with the receipt removed.');
    assert.equal(once.trades, undefined);
    await openRole(page, 'Player career', career);
    await page.reload({ waitUntil: 'domcontentloaded' });
    await seePlayer(page, once, clubName);
    assert.equal(await receipts(page).count(), 0);
    assert.equal(bytes(await readWorld(page)), bytes(once));
    console.log('CONTROL FIRED: the real swap committed, but removing its receipt erased it after reopening Player career.');
  }
  assert.deepEqual(once.trades, [first], 'A committed swap must keep its exact receipt in IndexedDB.');
  await seeReceipt(page, first);

  await chooseTrade(page, choices[1]);
  await button(page, 'Offer trade').click();
  await page.locator('[data-shared-trade-receipt="2"]').waitFor();
  const twice = await readWorld(page);
  const history = [first, checkSwap(once, twice, choices[1])];
  assert.deepEqual(twice.trades, history);
  assert.deepEqual((await counts(page)).commits, [
    { revision: 0, trades: 0 }, { revision: 1, trades: 0 }, { revision: 2, trades: 1 }, { revision: 3, trades: 2 },
  ]);
  await seeTradeHistory(page, history);

  await openRole(page, 'Player career', career);
  await seePlayer(page, twice, clubName);
  await seeTradeHistory(page, history);
  assert.equal(await button(page, 'Offer trade').count(), 0);
  assert.equal(bytes(await readWorld(page)), bytes(twice));
  await page.reload({ waitUntil: 'domcontentloaded' });
  await seePlayer(page, twice, clubName);
  await seeTradeHistory(page, history);
  assert.equal(bytes(await readWorld(page)), bytes(twice));
  assert.equal((await counts(page)).commits.length, 0);

  await openRole(page, 'Front office', office);
  await page.getByRole('button', { name: /^Trades/ }).click();
  const partner = page.getByLabel('Trade partner');
  await page.getByText(/^Trade deadline/).waitFor();
  assert(await partner.isEnabled());
  await button(page, 'Back to season').click();
  await button(page, 'Schedule and results').click();
  const selection = page.getByLabel('Simulated date to play through');
  const warning = page.getByText('Playing through round 27 will close trades for this season.');
  const precedingDate = await selection.locator('option').filter({ hasText: /Round 26$/ }).getAttribute('value');
  const deadlineDate = await selection.locator('option').filter({ hasText: /Round 27$/ }).getAttribute('value');
  assert.equal(deadlineDate, twice.calendar.tradeDeadline);
  await selection.selectOption(precedingDate);
  assert.equal(await warning.count(), 0);
  await selection.selectOption(deadlineDate);
  await warning.waitFor();
  if (control === 'early-stop') await selection.selectOption(precedingDate);
  await button(page, 'Sim to date').click();
  await page.locator('[data-shared-calendar-preview]').filter({ hasText: /^Play round (27|28) through/ }).waitFor();
  const deadlineSave = await readWorld(page);
  assert.equal(deadlineSave.league.round, control === 'early-stop' ? 27 : 28);
  await button(page, 'Back to season').click();
  await page.getByRole('button', { name: /^Trades/ }).click();
  const closed = await partner.isDisabled();
  if (control === 'early-stop' && !closed) console.error('CONTROL FIRED: round 27 is still open because the advance stopped after round 26.');
  assert(closed, 'The trade form must close when the deadline round is saved.');
  await page.getByText(/^The trade deadline passed/).waitFor();
  assert.deepEqual(deadlineSave.trades, history);
  assert.equal(bytes(await readWorld(page)), bytes(deadlineSave));
  await openRole(page, 'Player career', career);

  await button(page, 'Sim regular season').click();
  await button(page, 'Play next postseason round').waitFor({ timeout: 30000 });
  const regular = await readWorld(page);
  const reference = advanceNbaSharedSeason(twice, NBA_SHARED_ROUNDS);
  assert.equal(regular.results.length, twice.league.schedule.flat().length);
  assert.equal(regular.games.length, NBA_SHARED_ROUNDS * NBA_SHARED_GAMES_PER_ROUND);
  for (const field of ['league', 'results', 'games']) assert.equal(bytes(regular[field]), bytes(reference[field]));
  assert.deepEqual(regular.trades, history);

  await playNbaSharedPostseasonRounds(page);
  await button(page, 'Start next season').waitFor({ timeout: 30000 });
  const finished = await readWorld(page);
  assert(finished.champion, 'The traded season has a saved postseason winner.');
  assert.equal(finished.phase, 'complete');
  const expected = advanceNbaSharedSeason(reference);
  for (const field of ['league', 'games', 'results', 'postseason', 'champion']) {
    assert.equal(bytes(finished[field]), bytes(expected[field]), 'The complete save matches the original simulated ' + field + '.');
  }

  await button(page, 'Start next season').click();
  await page.locator('[data-shared-season-year]').filter({ hasText: /^2027 season$/ }).waitFor();
  const next = await readWorld(page);
  assert.equal(next.revision, finished.revision + 1);
  assert.equal(next.team, twice.team);
  assert.equal(next.athleteId, twice.athleteId);
  assert.equal(player(next).age, player(twice).age + 1);
  assert.equal(next.trades, undefined);
  assert.equal(await receipts(page).count(), 0);
  const archived = next.seasonArchive.at(-1);
  for (const field of ['league', 'games', 'results', 'postseason', 'champion', 'team', 'athleteId', 'matchEvents', 'trades', 'calendar']) {
    assert.equal(bytes(archived[field]), bytes(finished[field]), 'Rollover keeps the exact archived ' + field + '.');
  }

  for (const [role, route] of [['Player career', career], ['Front office', office]]) {
    await page.goto(new URL(route, site).href);
    await page.getByRole('link', { name: role, exact: true }).and(page.locator('[aria-current="page"]')).waitFor();
    await button(page, 'Season archive').click();
    await seeTradeHistory(page, history);
    assert.equal(bytes(await readWorld(page)), bytes(next));
    assert.equal((await counts(page)).commits.length, 0);
  }
  assert.deepEqual(errors, []);
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'The archived trade fits the viewport.');
  console.log(`PASS NBA Shared Season trades at ${width}px. One quota refusal, two accepted swaps, saved deadline closure, ${regular.results.length} regular scores, ${finished.results.length} total scores, exact archive in both roles.`);
} finally {
  await browser?.close();
  server?.kill();
}
