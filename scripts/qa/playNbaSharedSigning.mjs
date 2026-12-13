/**
 * NBA_SIGNING_QA_SCENARIO=contract-expiry starts from the naturally completed
 * 2026 fixture and uses the real draft action before the minimum signing.
 * NBA_SIGNING_CONTROL=double-age restores the prior market age on that write.
 */
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { setTimeout as delay } from 'node:timers/promises';
import { build } from 'esbuild';
import { chromium } from '../lib/playwrightLoader.mjs';

const port = Number(process.env.NBA_SIGNING_QA_PORT || 4277);
const origin = `http://127.0.0.1:${port}`;
const scenario = process.env.NBA_SIGNING_QA_SCENARIO;
assert(scenario === undefined || scenario === 'contract-expiry', 'Unknown NBA signing scenario.');
const expiry = scenario === 'contract-expiry';
const control = process.env.NBA_SIGNING_CONTROL;
assert(control === undefined || control === 'market-row-retained' || (expiry && control === 'double-age'), 'Unknown NBA signing control.');
const expiringId = 'ATL-14';
const career = '/nba-my-career';
const office = '/nba-front-office';
const shared = '?season=shared';
const careerKey = 'nba-my-career-save-v1';
const officeKey = 'nba-front-office-save-v1';
const width = Number(process.env.NBA_SIGNING_QA_WIDTH || 320);
assert(Number.isInteger(width) && width >= 320, 'Use a valid viewport width.');

async function openingFixture() {
  const bundle = await build({ stdin: { contents: `
    export { advanceNbaSharedSeason, createNbaSharedSeason, NBA_SHARED_ROUNDS, startNextNbaSharedSeason } from './src/lib/nbaSharedSeason';
    export { previewNbaSharedDraft } from './src/lib/nbaSharedDraft';
    export { nbaCapUsed, nbaMinContract, NBA_ROSTER_MAX } from './src/lib/nbaFrontOffice';
  `, resolveDir: process.cwd() }, bundle: true, write: false, format: 'esm', platform: 'node' });
  const { advanceNbaSharedSeason, createNbaSharedSeason, NBA_SHARED_ROUNDS, startNextNbaSharedSeason,
    previewNbaSharedDraft, nbaCapUsed, nbaMinContract, NBA_ROSTER_MAX,
  } = await import('data:text/javascript;base64,' + Buffer.from(bundle.outputFiles[0].text).toString('base64'));
  const first = createNbaSharedSeason({ name: 'Riley Mercer', position: 'G', team: 'OKC', seed: expiry ? 1956 : 1957 });
  const complete = advanceNbaSharedSeason(advanceNbaSharedSeason(first, NBA_SHARED_ROUNDS));
  const draft = previewNbaSharedDraft(complete);
  assert(draft?.prospects.length, 'The fixture includes a completed season with a real draft.');
  const opening = startNextNbaSharedSeason(complete, draft.prospects[0].id);
  const archive = opening.seasonArchive?.at(-1);
  assert.equal(opening.league.season, 2027);
  assert.equal(opening.league.round, 1);
  assert.equal(archive?.draft?.picks.length, 60);
  assert(archive.draft.picks.some(pick => pick.playerId === draft.prospects[0].id && pick.selectedBy === 'manager'));
  return { opening, complete, prospectId: draft.prospects[0].id, nbaCapUsed, nbaMinContract, NBA_ROSTER_MAX };
}

function readWorld(page) {
  return page.evaluate(() => new Promise((resolve, reject) => {
    const open = indexedDB.open('dukb-nba-shared-season', 1);
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const db = open.result;
      const tx = db.transaction('worlds', 'readonly');
      const read = tx.objectStore('worlds').get('active');
      read.onsuccess = () => resolve(read.result);
      read.onerror = () => reject(read.error);
      tx.oncomplete = () => db.close();
    };
  }));
}

async function waitForWorld(page, valid) {
  for (let attempt = 0; attempt < 100; attempt += 1) {
    const world = await readWorld(page);
    if (world && valid(world)) return world;
    await delay(100);
  }
  throw new Error('The shared season did not settle the requested move.');
}

const button = (page, name) => page.getByRole('button', { name, exact: true });
const field = page => page.getByLabel('Free agent');
const writes = page => page.evaluate(() => window.signingWrites);
const classicBytes = page => page.evaluate(keys => keys.map(key => localStorage.getItem(key)), [careerKey, officeKey]);
const closedMarket = async page => {
  assert.equal(await button(page, 'Free agents').count(), 0);
  assert.equal(await button(page, 'Sign for one year').count(), 0);
};

const { opening: engineOpening, complete, prospectId, nbaCapUsed, nbaMinContract, NBA_ROSTER_MAX } = await openingFixture();
const expiring = complete.league.teams.ATL.players.find(player => player.id === expiringId);
if (expiry) {
  assert.deepEqual([expiring?.age, expiring?.years, expiring?.ovr], [31, 1, 72], 'The completed fixture has the naturally expiring contract.');
}

const legacyFixture = JSON.parse(readFileSync('src/test/fixtures/nbaOldSaves1103.json', 'utf8'));
const oldCareer = legacyFixture.entries.find(entry => entry.key === 'board:mid').save;
const html = readFileSync('dist/index.html', 'utf8');
const entry = html.match(/\/assets\/index-[\w-]+\.js/)?.[0];
assert(entry, 'The build must expose its entry asset.');
const server = spawn(process.execPath, ['scripts/lib/hostLikeServer.mjs', 'dist', String(port)], { stdio: 'inherit' });
let browser;
try {
  for (let retry = 0; retry < 50; retry += 1) {
    if (await fetch(origin).then(response => response.text()).then(body => body === html, () => false)) break;
    if (retry === 49) throw new Error('The built site did not start.');
    await delay(200);
  }
  console.log('entry ' + entry);
  browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({ viewport: { width, height: 900 }, serviceWorkers: 'block' });
  const errors = [];
  context.on('page', page => page.on('pageerror', error => errors.push(error.message)));
  const seedUrl = origin + '/__nba-shared-signing-fixture';
  await context.route('**/*', route => new URL(route.request().url()).origin === origin ? route.continue() : route.abort());
  await context.routeWebSocket('**/*', socket => socket.close());
  await context.route(seedUrl, route => route.fulfill({ contentType: 'text/html', body: '<title>NBA signing fixture</title>' }));
  await context.addInitScript(({ siteOrigin, control, expiringId, age }) => {
    if (window.top !== window || location.origin !== siteOrigin) return;
    localStorage.setItem('cookie-consent', 'essential');
    Object.defineProperty(window, 'BroadcastChannel', { configurable: true, value: undefined });
    window.signingWrites = { attempts: 0, committed: 0, refused: 0, control: 0 };
    const put = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function (value, key) {
      if (this.name !== 'worlds' || this.transaction.db.name !== 'dukb-nba-shared-season') return put.call(this, value, key);
      window.signingWrites.attempts++;
      if (window.refuseSigning) {
        window.signingWrites.refused++;
        throw new DOMException('Proof refusal', 'QuotaExceededError');
      }
      if (control === 'double-age' && value.league.season === 2027 && value.league.round === 1
        && value.seasonArchive?.at(-1)?.seasonAdvance?.payload.choice === 'manager-draft' && !value.openingSigning) {
        value = structuredClone(value);
        const player = value.league.freeAgents.find(player => player.id === expiringId);
        if (!player || player.age !== age + 1) throw new Error('The age control has no changed roster-to-market row.');
        player.age += 1;
        window.signingWrites.control++;
      }
      const row = window.marketControl;
      if (control === 'market-row-retained' && row && value.openingSigning?.playerId === row.player.id
        && !value.league.freeAgents.some(player => player.id === row.player.id)) {
        value = structuredClone(value);
        value.league.freeAgents.splice(row.index, 0, row.player);
        window.signingWrites.control++;
      }
      this.transaction.addEventListener('complete', () => { window.signingWrites.committed++; }, { once: true });
      return put.call(this, value, key);
    };
  }, { siteOrigin: origin, control, expiringId, age: expiring?.age });

  const manager = await context.newPage();
  await manager.goto(seedUrl);
  await manager.evaluate(({ world, key, classic }) => new Promise((resolve, reject) => {
    localStorage.setItem(key, classic);
    const open = indexedDB.open('dukb-nba-shared-season', 1);
    open.onerror = () => reject(open.error);
    open.onupgradeneeded = () => open.result.createObjectStore('worlds');
    open.onsuccess = () => {
      const db = open.result;
      const tx = db.transaction('worlds', 'readwrite');
      tx.objectStore('worlds').put(world, 'active');
      tx.oncomplete = () => { db.close(); resolve(); };
      tx.onabort = () => { db.close(); reject(tx.error); };
    };
  }), { world: expiry ? complete : engineOpening, key: careerKey, classic: JSON.stringify({ c: oldCareer, phase: 'season', teamQuality: 70 }) });

  await manager.goto(origin + office);
  await manager.getByRole('button', { name: /Boston Celtics/i }).first().click();
  await manager.waitForFunction(key => JSON.parse(localStorage.getItem(key) ?? '{}').myTeam === 'BOS', officeKey);
  const untouchedClassic = await classicBytes(manager);
  assert(untouchedClassic.every(Boolean), 'Both classic saves exist before the shared signing.');

  let opening = engineOpening;
  if (expiry) {
    await manager.goto(origin + office + shared);
    await button(manager, 'Draft a player').click();
    await manager.getByRole('combobox', { name: 'Draft prospect' }).selectOption(prospectId);
    await button(manager, 'Draft and start next season').click();
    opening = await waitForWorld(manager, world => world.league.season === 2027 && world.revision === complete.revision + 1);
    await manager.waitForFunction(() => window.signingWrites.committed === 1);
    const archived = opening.seasonArchive.at(-1);
    assert.equal(archived.seasonAdvance.payload.choice, 'manager-draft');
    assert.equal(archived.seasonAdvance.payload.nextOpening, '2027-10-20');
    assert.deepEqual(archived.draft, engineOpening.seasonArchive.at(-1).draft);
    assert.equal(JSON.stringify(archived.league), JSON.stringify(complete.league));
    assert.equal(JSON.stringify(archived.results), JSON.stringify(complete.results));
    assert(!Object.values(opening.league.teams).some(team => team.players.some(player => player.id === expiringId)));
    const listed = opening.league.freeAgents.find(player => player.id === expiringId);
    if (control === 'double-age') {
      assert.equal((await writes(manager)).control, 1, 'The double-age control must change the stored market.');
      console.log('CONTROL FIRED: the expired contract moved to the market at age ' + listed.age + '.');
    }
    assert.equal(listed?.age, expiring.age + 1, 'An expiring linked NBA player ages once on joining the market.');
    assert.deepEqual(opening.league, engineOpening.league);
    console.log('Linked NBA expiry ' + expiringId + ': ' + expiring.age + ' to ' + listed.age
      + '; 60 draft selections and ' + archived.results.length + ' archived results retained.');
  }

  const club = opening.league.teams[opening.team];
  const minimum = nbaMinContract(opening.league.cap);
  const oldPayroll = nbaCapUsed(club);
  const oldBytes = JSON.stringify(opening);
  const archiveBytes = JSON.stringify(opening.seasonArchive);
  assert.equal(club.players.length, NBA_ROSTER_MAX - 1);
  assert(oldPayroll > opening.league.cap, 'The opening team payroll already exceeds the cap.');
  const minimumAsks = opening.league.freeAgents.filter(player => player.salary === minimum);
  assert(minimumAsks.length >= 2, 'The draft and offseason leave multiple eligible one-year asks.');
  if (expiry) assert.equal(minimumAsks[0].id, expiringId, 'The signing must use the same expired player.');

  const observer = await context.newPage();
  await observer.goto(origin + career + shared);
  await button(observer, 'Play next round').waitFor();
  await closedMarket(observer);
  assert.equal(await observer.locator('[data-shared-opening-signing]').count(), 0);

  const stale = await context.newPage();
  await stale.addInitScript(() => window.addEventListener('focus', event => event.stopImmediatePropagation(), true));
  for (const page of [stale, manager]) {
    await page.goto(origin + office + shared);
    await button(page, 'Free agents').click();
    await field(page).waitFor();
  }
  const ids = await field(manager).locator('option').evaluateAll(options => options.map(option => option.value).filter(Boolean));
  assert.deepEqual(ids, minimumAsks.map(player => player.id));
  const [agent, other] = minimumAsks;
  await field(manager).selectOption(agent.id);
  await field(stale).selectOption(other.id);
  assert.equal(JSON.stringify(await readWorld(manager)), oldBytes, 'Inspecting offers writes nothing.');
  assert.deepEqual(await writes(manager), { attempts: 0, committed: 0, refused: 0, control: 0 });

  await manager.evaluate(() => { window.refuseSigning = true; });
  await button(manager, 'Sign for one year').click();
  await manager.getByRole('alert').filter({ hasText: 'could not be saved' }).waitFor();
  assert.equal(JSON.stringify(await readWorld(manager)), oldBytes, 'The refused signing leaves the exact opening save.');
  assert.equal(await manager.locator('[data-shared-opening-signing]').count(), 0);
  assert.deepEqual(await writes(manager), { attempts: 1, committed: 0, refused: 1, control: 0 });

  await manager.evaluate(row => { window.refuseSigning = false; window.marketControl = row; },
    { player: agent, index: opening.league.freeAgents.indexOf(agent) });
  await button(manager, 'Sign for one year').click();
  const signed = await waitForWorld(manager, world => world.revision === opening.revision + 1);
  await manager.waitForFunction(() => window.signingWrites.committed === 1);
  if (control === 'market-row-retained') {
    assert.deepEqual(await writes(manager), { attempts: 2, committed: 1, refused: 1, control: 1 });
    assert.deepEqual(signed.league.freeAgents, opening.league.freeAgents);
    console.log('CONTROL FIRED: the signed player was put back on the persisted market.');
  }
  const signedBytes = JSON.stringify(signed);
  assert(signed.league.freeAgents.every(player => player.id !== agent.id), 'The signed player leaves the market exactly once.');
  assert.deepEqual(signed.league.freeAgents, opening.league.freeAgents.filter(player => player.id !== agent.id));
  assert.deepEqual(await writes(manager), { attempts: 2, committed: 1, refused: 1, control: 0 });
  assert.deepEqual(signed.openingSigning, {
    season: opening.league.season, team: opening.team, playerId: agent.id, name: agent.name,
    position: agent.pos, salary: minimum, years: 1,
  });
  const signedClub = signed.league.teams[opening.team];
  assert.deepEqual(signedClub.players, [...club.players, { ...agent, years: 1 }]);
  assert.equal(signedClub.players.length, NBA_ROSTER_MAX);
  const newPayroll = nbaCapUsed(signedClub);
  assert(Math.abs(newPayroll - oldPayroll - minimum) < 1e-8);
  for (const key of ['id', 'team', 'athleteId', 'phase', 'games', 'results']) assert.deepEqual(signed[key], opening[key]);
  for (const key of ['season', 'cap', 'round', 'stats', 'schedule']) assert.deepEqual(signed.league[key], opening.league[key]);
  assert.equal(JSON.stringify(signed.seasonArchive), archiveBytes);

  const receipt = manager.locator('[data-shared-opening-signing]');
  await receipt.waitFor({ state: 'visible' });
  assert.equal(await receipt.getAttribute('data-shared-opening-signing'), agent.id);
  assert.equal(await receipt.innerText(), `Signed ${agent.name} · ${agent.pos} · 1 year · $${minimum.toFixed(1)}M`);
  assert.equal(await button(manager, 'Sign for one year').count(), 0);
  assert.equal(await field(stale).inputValue(), other.id);
  await button(stale, 'Sign for one year').evaluate(element => element.click());
  await stale.getByRole('alert').filter({ hasText: 'changed in another tab' }).waitFor();
  assert.deepEqual(await writes(stale), { attempts: 0, committed: 0, refused: 0, control: 0 });
  assert.equal(JSON.stringify(await readWorld(stale)), signedBytes, 'The stale offer cannot replace the committed signing.');

  await observer.reload();
  const readOnlyReceipt = observer.locator('[data-shared-opening-signing]');
  await readOnlyReceipt.waitFor({ state: 'visible' });
  assert.equal(await readOnlyReceipt.innerText(), await receipt.innerText());
  await closedMarket(observer);
  assert.equal(await writes(observer).then(value => value.attempts), 0);
  assert.equal(JSON.stringify(await readWorld(observer)), signedBytes);
  for (const page of [manager, observer]) {
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'The signing receipt fits at 320px.');
  }

  await button(manager, 'Back to season').click();
  await button(manager, 'Rotation').click();
  await manager.getByLabel(/^Starter 2 /).selectOption(agent.id);
  const rotation = await waitForWorld(manager, world => world.revision === signed.revision + 1);
  assert.equal(rotation.league.teams[opening.team].rotation[1], agent.id);
  await observer.reload();
  await button(observer, 'Play next round').click();
  let played = await waitForWorld(observer, world => world.league.round === 2);
  assert.equal(played.revision, signed.revision + 2);
  assert.equal(played.games.length, 2);
  assert.equal(played.results.length, 30);
  if (expiry) {
    // This seed injures Kingman before round one. Keep the actual recovery and
    // verify his contract in the rotation when he returns.
    for (const round of [2, 3, 4]) {
      assert.equal(played.league.teams[opening.team].players.find(player => player.id === agent.id).out, 5 - round);
      assert(played.games.every(game => !game.minutes[agent.id]));
      await button(observer, 'Play next round').click();
      played = await waitForWorld(observer, world => world.league.round === round + 1);
      assert.equal(played.revision, signed.revision + round + 1);
    }
    assert.equal(played.games.length, 8);
    assert.equal(played.results.length, 120);
  }
  assert(played.games.slice(-2).some(game => game.minutes[agent.id] > 0
    && [...game.box.home.men, ...game.box.away.men].some(player => player.id === agent.id)));
  const box = observer.getByRole('region', { name: 'Latest game' });
  await box.getByText('Full box score', { exact: true }).click();
  await box.getByRole('rowheader', { name: agent.name, exact: true }).waitFor();
  assert.deepEqual(played.openingSigning, signed.openingSigning);
  assert.equal(JSON.stringify(played.seasonArchive), archiveBytes);
  await manager.reload();
  await button(manager, 'Play next round').waitFor();
  await closedMarket(manager);
  assert.deepEqual(await classicBytes(manager), untouchedClassic);
  assert.deepEqual(errors, []);
  console.log(`${width}px: ${opening.team} signed ${agent.name} for $${minimum.toFixed(1)}M while over the $${opening.league.cap.toFixed(1)}M cap (${oldPayroll.toFixed(1)}M to ${newPayroll.toFixed(1)}M). One committed write, exact prior draft and classic saves, read-only Player career receipt, refused and stale offers, market removal and ${expiry ? 'round-four return minutes' : 'first-round minutes'} verified.`);
  await context.close();
} finally {
  await browser?.close();
  server.kill();
}
