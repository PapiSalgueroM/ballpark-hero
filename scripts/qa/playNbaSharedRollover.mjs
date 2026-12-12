/** Prove linked NBA opening previews and all three accepted rollovers using native storage. */
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { setTimeout as delay } from 'node:timers/promises';
import { chromium } from '../lib/playwrightLoader.mjs';

const width = Number(process.env.WIDTH || 390);
const port = Number(process.env.NBA_ROLLOVER_PORT || 45277);
const origin = `http://127.0.0.1:${port}`;
const career = origin + '/nba-my-career?season=shared';
const office = origin + '/nba-front-office?season=shared';
const control = process.env.NBA_ROLLOVER_CONTROL;
assert(!control || control === 'drop-receipt', 'Unknown rollover proof control.');
const target = 'slot-2';
const receiptCheck = 'The accepted rollover must keep its SeasonAdvanced receipt';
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
const replaceWorld = (page, key, world) => page.evaluate(([key, world]) => new Promise((resolve, reject) => {
  const open = indexedDB.open('dukb-nba-shared-season', 1);
  open.onerror = () => reject(open.error);
  open.onsuccess = () => {
    const db = open.result;
    const transaction = db.transaction('worlds', 'readwrite');
    transaction.objectStore('worlds').put(world, key);
    transaction.oncomplete = () => { db.close(); resolve(); };
    transaction.onabort = () => { db.close(); reject(transaction.error); };
  };
}), [key, world]);
const appearances = (archive, stage) => archive.games.filter(game => game.stage === stage).flatMap(({ box }) => (
  [...box.home.men, ...box.away.men].filter(player => player.id === archive.athleteId)
));
const recordedStat = (page, label) => page.getByRole('region', { name: 'Player season line' }).getByText(label, { exact: true }).locator('..').locator('dd');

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
  await context.addInitScript(({ site, control, target }) => {
    if (location.origin !== site) return;
    localStorage.setItem('cookie-consent', 'essential');
    const random = crypto.getRandomValues.bind(crypto);
    crypto.getRandomValues = values => {
      if (values instanceof Uint32Array && values.length === 1) { values[0] = 48219; return values; }
      return random(values);
    };
    const proof = { refuse: true, refused: 0, dropped: 0, writes: [] };
    window.seasonRollProof = proof;
    const put = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function (record, key) {
      if (this.name !== 'worlds' || this.transaction.db.name !== 'dukb-nba-shared-season') return put.call(this, record, key);
      const firstRollover = key === target && record.league.season === 2027 && record.league.round === 1
        && record.seasonArchive?.at(-1)?.seasonAdvance?.payload.choice === 'ordinary';
      if (firstRollover && proof.refuse) {
        proof.refused++;
        throw new DOMException('Proof quota refusal', 'QuotaExceededError');
      }
      if (firstRollover && control === 'drop-receipt') {
        record = structuredClone(record);
        delete record.seasonArchive.at(-1).seasonAdvance;
        proof.dropped++;
      }
      const request = put.call(this, record, key);
      this.transaction.addEventListener('complete', () => proof.writes.push([key, record.revision]), { once: true });
      return request;
    };
  }, { site: origin, control, target });

  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.setDefaultTimeout(25000);
  const opening = page.locator('p').filter({ hasText: /^Next simulated opening/ });
  const recorded = page.locator('p').filter({ hasText: /^Simulated opening/ });
  async function create(name) {
    await page.getByLabel('Player name').fill(name);
    await page.getByLabel('Team').selectOption('BOS');
    await button(page, 'Start shared season').click();
    await page.locator('[data-shared-season-phase]').filter({ hasText: /^Round 1 of 41/ }).waitFor();
  }
  await page.goto(career);
  await create('Riley Mercer');
  const sibling = bytes(await read(page, 'active'));
  await page.getByRole('navigation', { name: 'Shared NBA worlds' }).getByRole('link', { name: 'World 2', exact: true }).click();
  await page.waitForURL(career + '&slot=2');
  await create('Dana Orbit');
  assert.equal(await opening.count(), 0);

  const choices = [
    { closed: 2026, choice: 'ordinary', label: 'Ordinary rollover', action: 'Start next season', role: 'athlete' },
    { closed: 2027, choice: 'staff-draft', label: 'Staff draft', action: 'Staff draft and start next season', role: 'front-office' },
    { closed: 2028, choice: 'manager-draft', label: 'Manager draft', action: 'Draft and start next season', role: 'front-office' },
  ];
  for (const { closed, choice, label, action, role } of choices) {
    if (closed === 2027) {
      await page.getByRole('link', { name: 'Front office', exact: true }).click();
      await page.waitForURL(office + '&slot=2');
      const officeRole = page.getByRole('navigation', { name: 'Season role' }).getByRole('link', { name: 'Front office', exact: true });
      await officeRole.and(page.locator('[aria-current="page"]')).waitFor();
    }
    await button(page, 'Sim regular season').click();
    await button(page, 'Play postseason').click();
    const nextOpening = `${closed + 1}-10-20`;
    await opening.locator(`time[datetime="${nextOpening}"]`).waitFor();
    const before = await read(page, target);
    let prospect;
    if (choice === 'manager-draft') {
      await button(page, 'Draft a player').click();
      await opening.locator(`time[datetime="${nextOpening}"]`).waitFor();
      [prospect] = await page.getByLabel('Draft prospect').selectOption({ index: 1 });
      assert.equal(bytes(await read(page, target)), bytes(before));
    }
    if (choice === 'ordinary') {
      await button(page, action).click();
      await page.getByRole('alert').filter({ hasText: 'The change could not be saved.' }).waitFor();
      assert.equal(await page.evaluate(() => window.seasonRollProof.refused), 1);
      assert.equal(bytes(await read(page, target)), bytes(before));
      assert.equal(bytes(await read(page, 'active')), sibling);
      await page.evaluate(() => { window.seasonRollProof.refuse = false; });
    }
    await button(page, action).click();
    await page.getByText(`${closed + 1} season`, { exact: true }).waitFor();
    const next = await read(page, target);
    const archive = next.seasonArchive.at(-1);
    const event = archive.seasonAdvance;
    assert.equal(next.revision, before.revision + 1);
    assert.equal(next.calendar.regularStart, nextOpening);
    assert.deepEqual(archive.results, before.results);
    assert.deepEqual(next.seasonArchive.slice(0, -1), before.seasonArchive ?? []);
    assert.equal((await page.evaluate(() => window.seasonRollProof.writes)).filter(([key, revision]) => key === target && revision === next.revision).length, 1);
    if (control) {
      assert.equal(await page.evaluate(() => window.seasonRollProof.dropped), 1);
      assert.equal(event, undefined);
      controlFired = true;
    }
    assert.equal(event?.kind, 'SeasonAdvanced', receiptCheck);
    assert.equal(event.worldId, before.id);
    assert.equal(event.actor.kind, role);
    assert.deepEqual(event.timestamp, { season: closed, round: 42 });
    assert.deepEqual(event.payload, { choice, nextSeason: closed + 1, nextOpening });
    const picks = archive.draft?.picks ?? [];
    assert.equal(picks.length, choice === 'ordinary' ? 0 : 60);
    if (prospect) assert.equal(picks.find(pick => pick.selectedBy === 'manager').playerId, prospect);
    await recorded.filter({ hasText: label }).locator(`time[datetime="${nextOpening}"]`).waitFor();
  }

  const finished = await read(page, target);
  const exact = bytes(finished);
  assert(finished.seasonArchive.some(archive => appearances(archive, 'postseason').some(player => player.starter)), 'The fixture needs a saved playoff start to exercise the stage boundary');
  for (const route of [career, office]) {
    await page.goto(route + '&slot=2');
    await button(page, 'Season archive').click();
    for (const { closed, label } of choices) {
      await page.getByLabel('Archived season').selectOption(String(closed));
      await recorded.filter({ hasText: label }).locator(`time[datetime="${closed + 1}-10-20"]`).waitFor();
      const archive = finished.seasonArchive.find(entry => entry.league.season === closed);
      const played = appearances(archive, 'regular');
      assert(played.every(player => typeof player.starter === 'boolean'));
      const starts = played.filter(player => player.starter).length;
      assert.equal(await recordedStat(page, 'Games').innerText(), String(played.length));
      assert.equal(await recordedStat(page, 'Starts').innerText(), String(starts), `${closed} starts follow only its stored regular-season boxes`);
      console.log(`${route.includes('front-office') ? 'Front office' : 'Player career'} ${closed}: ${starts} starts in ${played.length} regular-season appearances`);
    }
    assert.equal(bytes(await read(page, target)), exact);
    assert.equal(bytes(await read(page, 'active')), sibling);
    assert.deepEqual(await page.evaluate(() => window.seasonRollProof.writes), []);
  }
  const legacy = structuredClone(finished);
  const older = legacy.seasonArchive[0];
  const olderApps = appearances(older, 'regular');
  assert(typeof olderApps[0]?.starter === 'boolean', 'The legacy control must remove a real start flag');
  delete olderApps[0].starter;
  assert.notEqual(bytes(legacy), exact);
  await replaceWorld(page, target, legacy);
  for (const route of [career, office]) {
    await page.goto(route + '&slot=2');
    await button(page, 'Season archive').click();
    await page.getByLabel('Archived season').selectOption(String(older.league.season));
    assert.equal(await recordedStat(page, 'Games').innerText(), String(olderApps.length));
    assert.equal(await recordedStat(page, 'Starts').innerText(), 'Not recorded');
    assert.equal(bytes(await read(page, target)), bytes(legacy));
    assert.equal(bytes(await read(page, 'active')), sibling);
    assert.deepEqual(await page.evaluate(() => window.seasonRollProof.writes), []);
  }
  assert.deepEqual(errors, []);
  console.log(`PASS linked NBA offseason at ${width}px. One refused write retried once, all three openings, choices and regular-season starts reopened in both roles, the missing start flag stayed unrecorded, and World 1 stayed exact.`);
} catch (error) {
  const fired = controlFired && error.code === 'ERR_ASSERTION' && error.message.startsWith(receiptCheck);
  if (fired) console.error('CONTROL FIRED: native storage kept the new season and old results after the rollover receipt was removed.');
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
