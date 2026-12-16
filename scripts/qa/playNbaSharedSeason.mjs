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
const draftControl = process.env.NBA_SHARED_DRAFT_CONTROL;
assert(draftControl === undefined || draftControl === 'missing-manager-pick', 'Unknown NBA draft control.');
const eventControl = process.env.NBA_SHARED_EVENT_CONTROL;
assert(eventControl === undefined || eventControl === 'missing-tail', 'Unknown NBA match event control.');
const career = '/nba-my-career';
const office = '/nba-front-office';
const regularBatchRounds = 5;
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

function checkMatchEvents(before, after, action, kind) {
  const past = before.matchEvents ?? [];
  const events = after.matchEvents ?? [];
  const edition = `nba-${after.league.season}`;
  const scope = `${after.id}:${edition}`;
  const stage = action === 'play-postseason-stage' ? `:${after.stagedPostseason.stages.at(-1).stage}` : '';
  const fixtures = after.results.slice(before.results.length).filter(row => row.home === after.team || row.away === after.team);
  assert.equal(events.length, past.length + fixtures.length, 'Only newly settled featured games emit events.');
  assert.deepEqual(events.slice(0, past.length), past);
  fixtures.forEach((row, index) => {
    const round = action === 'sim-regular-season'
      ? before.league.round + regularBatchRounds * Math.floor((row.round - before.league.round) / regularBatchRounds)
      : before.league.round;
    assert.deepEqual(events[past.length + index], {
      kind: 'MatchCompleted', version: 1, id: `${scope}:match:${row.id}`, worldId: after.id,
      actor: { kind, id: `${after.id}:${kind}:${kind === 'athlete' ? after.athleteId : after.team}` },
      subject: { kind: 'match', id: row.id },
      timestamp: { season: after.league.season, round: row.round },
      source: { adapter: 'nba-shared-season', edition, rulesetVersion: 'nba-linked-2026-v1',
        commandId: `${scope}:round-${round}:${action}${stage}`, action },
      references: { homeClub: row.home, awayClub: row.away },
      payload: {
        id: row.id, stage: row.stage, round: row.round, home: row.home, away: row.away,
        homeScore: row.homePoints, awayScore: row.awayPoints, kind: 'MatchCompleted', version: 1,
        edition: { sport: 'basketball', competition: 'nba', startYear: after.league.season, worldId: after.id },
      },
    });
  });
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

async function checkAthleteProfile(page, world) {
  const athlete = world.league.teams[world.team].players.find(player => player.id === world.athleteId);
  assert(athlete, 'The saved roster contains the linked athlete.');
  const line = `${athlete.name} · ${athlete.pos} · ${athlete.ovr} OVR · Age ${athlete.age}${athlete.out > 0 ? ' · Injured' : ''}`;
  await page.getByRole('region', { name: 'Team record' }).getByText(line, { exact: true }).waitFor();
  assert.equal(JSON.stringify(await readShared(page)), JSON.stringify(world), 'Viewing the athlete profile keeps the saved bytes.');
  return athlete;
}

async function checkOptionalDraft(finished) {
  const width = 320;
  const context = await browser.newContext({ viewport: { width, height: 900 }, serviceWorkers: 'block' });
  const errors = [];
  context.on('page', page => page.on('pageerror', error => errors.push(error.message)));
  const seedUrl = origin + '/__nba-shared-draft-fixture';
  await context.route('**/*', route => new URL(route.request().url()).origin === origin ? route.continue() : route.abort());
  await context.routeWebSocket('**/*', socket => socket.close());
  await context.route(seedUrl, route => route.fulfill({ contentType: 'text/html', body: '<title>NBA draft fixture</title>' }));

  try {
    const manager = await context.newPage();
    await manager.goto(seedUrl);
    await manager.evaluate(value => new Promise((resolve, reject) => {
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
    }), finished);
    await context.addInitScript(({ control, siteOrigin }) => {
      if (window.top !== window || location.origin !== siteOrigin) return;
      localStorage.setItem('cookie-consent', 'essential');
      Object.defineProperty(window, 'BroadcastChannel', { configurable: true, value: undefined });
      window.draftWrites = { refused: 0, committed: 0, control: 0 };
      const put = IDBObjectStore.prototype.put;
      IDBObjectStore.prototype.put = function (value, key) {
        if (this.name !== 'worlds' || this.transaction.db.name !== 'dukb-nba-shared-season') return put.call(this, value, key);
        if (window.refuseDraftSave) {
          window.draftWrites.refused++;
          throw new DOMException('Proof refusal', 'QuotaExceededError');
        }
        const picks = value.seasonArchive?.at(-1)?.draft?.picks;
        if (control === 'missing-manager-pick' && picks?.some(pick => pick.selectedBy === 'manager')) {
          value = structuredClone(value);
          const draft = value.seasonArchive.at(-1).draft;
          draft.picks = draft.picks.filter(pick => pick.selectedBy !== 'manager');
          window.draftWrites.control++;
        }
        this.transaction.addEventListener('complete', () => { window.draftWrites.committed++; }, { once: true });
        return put.call(this, value, key);
      };
    }, { control: draftControl, siteOrigin: origin });

    const stale = await context.newPage();
    // Keep this tab at its original revision even when Playwright activates it.
    await stale.addInitScript(() => window.addEventListener('focus', event => event.stopImmediatePropagation(), true));
    const observer = await context.newPage();
    const finishedBytes = JSON.stringify(finished);
    await observer.goto(origin + career + '?season=shared');
    await observer.getByRole('region', { name: 'Season recap' }).waitFor();
    assert.equal(await observer.getByRole('button', { name: 'Draft a player', exact: true }).count(), 0);
    assert.equal(await observer.getByRole('button', { name: 'Draft and start next season', exact: true }).count(), 0);
    assert.equal(await observer.evaluate(() => window.draftWrites.committed), 0);

    for (const page of [stale, manager]) {
      await page.goto(origin + office + '?season=shared');
      await page.getByRole('button', { name: 'Draft a player', exact: true }).click();
      await page.getByLabel('Draft prospect').waitFor();
    }
    const prospects = await manager.getByLabel('Draft prospect').locator('option').evaluateAll(options =>
      options.filter(option => option.value && !option.disabled).map(option => ({ id: option.value, text: option.textContent })));
    assert(prospects.length >= 2, 'The draft presents a genuine choice after the prior CPU picks.');
    const [chosen, alternative] = prospects;
    await manager.getByLabel('Draft prospect').selectOption(chosen.id);
    await stale.getByLabel('Draft prospect').selectOption(alternative.id);
    assert.equal(JSON.stringify(await readShared(manager)), finishedBytes, 'Opening the draft and comparing prospects leaves the completed season untouched.');
    assert.deepEqual(await manager.evaluate(() => window.draftWrites), { refused: 0, committed: 0, control: 0 });
    await checkWidth(manager, width);

    const draft = manager.getByRole('button', { name: 'Draft and start next season', exact: true });
    await manager.evaluate(() => { window.refuseDraftSave = true; });
    await draft.click();
    await manager.getByRole('alert').filter({ hasText: 'could not be saved' }).waitFor();
    assert.deepEqual(await manager.evaluate(() => window.draftWrites), { refused: 1, committed: 0, control: 0 });
    assert.equal(JSON.stringify(await readShared(manager)), finishedBytes, 'The refused offer retains the exact completed season.');
    await manager.getByLabel('Draft prospect').selectOption(chosen.id);
    await manager.evaluate(() => { window.refuseDraftSave = false; });
    await draft.click();

    const year = finished.league.season + 1;
    const rolled = await waitForWorld(manager, world => world.league.season === year);
    const rolledBytes = JSON.stringify(rolled);
    const archived = rolled.seasonArchive.at(-1);
    const picks = archived?.draft?.picks ?? [];
    const managerPicks = picks.filter(pick => pick.selectedBy === 'manager');
    await manager.waitForFunction(() => window.draftWrites.committed === 1);
    if (draftControl === 'missing-manager-pick') {
      assert.deepEqual(await manager.evaluate(() => window.draftWrites), { refused: 1, committed: 1, control: 1 });
      assert.equal(picks.length, 59);
      console.log('CONTROL FIRED: the persisted draft receipt lost its one manager pick.');
    }
    assert.equal(managerPicks.length, 1, 'One manager draft choice is in the archived receipt.');
    assert.deepEqual(await manager.evaluate(() => window.draftWrites), { refused: 1, committed: 1, control: 0 });
    assert.equal(rolled.id, finished.id);
    assert.equal(rolled.revision, finished.revision + 1);
    assert.equal(rolled.league.round, 1);
    assert.equal(archived.draft.year, year);
    for (const field of ['league', 'games', 'results', 'postseason', 'champion', 'team', 'athleteId', 'matchEvents', 'stagedPostseason']) {
      assert.deepEqual(archived[field], finished[field], 'The draft preserves the archived ' + field + '.');
    }
    const [managerPick] = managerPicks;
    assert.equal(managerPick.playerId, chosen.id);
    assert(chosen.text.startsWith(managerPick.name + ' ('), 'The signed player matches the selected scout entry.');
    assert.equal(managerPick.team, finished.team);
    assert.equal(managerPick.round, 1);
    const staff = picks.filter(pick => pick.team === finished.team && pick.round === 2);
    assert.deepEqual(staff.map(pick => pick.selectedBy), ['staff']);
    assert(picks.filter(pick => pick.team !== finished.team).every(pick => pick.selectedBy === 'cpu'));
    const earlierCpu = picks.filter(pick => pick.overall < managerPick.overall);
    assert(new Set(earlierCpu.map(pick => pick.team)).size > 1);
    const availableIds = new Set(prospects.map(prospect => prospect.id));
    assert(earlierCpu.every(pick => pick.selectedBy === 'cpu' && !availableIds.has(pick.playerId)));
    assert.deepEqual(picks.map(pick => pick.overall), Array.from({ length: 60 }, (_, index) => index + 1));
    assert.equal(new Set(picks.map(pick => pick.playerId)).size, 60);
    assert.equal(new Set(picks.map(pick => pick.team)).size, 30);
    for (const { team, playerId, name, position, age } of picks) {
      const signed = rolled.league.teams[team]?.players.find(player => player.id === playerId);
      assert(signed, `Drafted ${name} appears on ${team}'s new roster.`);
      assert.deepEqual([signed.name, signed.pos, signed.age, signed.rookieSeason], [name, position, age, year]);
    }

    assert.equal(await stale.getByLabel('Draft prospect').inputValue(), alternative.id);
    await stale.getByRole('button', { name: 'Draft and start next season', exact: true }).evaluate(button => button.click());
    await stale.getByRole('alert').filter({ hasText: 'changed in another tab' }).waitFor();
    assert.deepEqual(await stale.evaluate(() => window.draftWrites), { refused: 0, committed: 0, control: 0 });
    assert.equal(JSON.stringify(await readShared(stale)), rolledBytes, 'The stale alternative cannot replace the committed draft.');

    async function viewDraftResults(page) {
      await page.getByRole('button', { name: 'Season archive' }).click();
      assert.equal(await page.getByLabel('Archived season').inputValue(), String(finished.league.season));
      await page.getByText('Draft results', { exact: true }).click();
      const receipt = page.getByRole('list', { name: 'Draft picks' });
      await receipt.getByRole('listitem').filter({ hasText: managerPick.name }).getByText(/Your pick/).waitFor();
      await receipt.getByText(earlierCpu[0].name, { exact: false }).waitFor();
      assert.equal(await receipt.getByRole('listitem').count(), 60);
      assert.equal(JSON.stringify(await readShared(page)), rolledBytes, 'Draft results are read-only in both roles.');
      await checkWidth(page, width);
      await page.getByRole('button', { name: 'Back to season' }).click();
    }

    await viewDraftResults(manager);
    await observer.reload();
    await viewDraftResults(observer);
    assert.equal(await observer.evaluate(() => window.draftWrites.committed), 0);

    await manager.getByRole('button', { name: 'Rotation' }).click();
    await manager.getByLabel(/^Starter 2 /).selectOption(managerPick.playerId);
    const rotation = await waitForWorld(manager, world => world.revision === rolled.revision + 1);
    assert.equal(rotation.league.teams[finished.team].rotation[1], managerPick.playerId);
    await observer.reload();
    await observer.getByRole('button', { name: 'Play next round' }).click();
    const started = await waitForWorld(observer, world => world.league.season === year && world.league.round === 2);
    assert.equal(started.revision, rolled.revision + 2);
    assert.equal(started.games.length, 2);
    assert.equal(started.results.length, 30);
    const rookieBox = started.games.find(game => game.minutes[managerPick.playerId] > 0);
    assert(rookieBox, 'The drafted rookie plays in the next season using the saved rotation.');
    assert([...rookieBox.box.home.men, ...rookieBox.box.away.men].some(player => player.id === managerPick.playerId));
    assert.deepEqual(started.seasonArchive, rolled.seasonArchive);
    checkMatchEvents(rotation, started, 'play-round', 'athlete');
    assert.deepEqual(errors, []);
    console.log(`${width}px: one committed manager pick at No. ${managerPick.overall}, 60 signed rookies, read-only draft results in both roles, exact old season retained, refused and stale offers rejected, and the selected rookie played in year two.`);
  } finally {
    await context.close();
  }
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
    const { matchEvents, ...committedState } = committed;
    assert.deepEqual(committedState, { ...expected, revision: before.revision + 1 });
    assert.equal(matchEvents.length, 2, 'An older save does not emit past events during the first new round.');
    checkMatchEvents(before, committed, 'play-round', 'front-office');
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
  let draftFixture;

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
    await checkAthleteProfile(page, opening);
    await checkWidth(page, width);

    await page.getByRole('button', { name: 'Rotation' }).click();
    await page.getByLabel(/^Starter 1 /).selectOption(opening.athleteId);
    const rotation = await waitForWorld(page, world => world.revision === 1);
    assert.equal(rotation.league.teams.BOS.rotation[0], opening.athleteId);
    await page.getByRole('button', { name: 'Back to season' }).click();

    const competing = await context.newPage();
    await competing.goto(origin + career + '?season=shared');
    await competing.getByRole('button', { name: 'Play next round' }).waitFor();
    await checkAthleteProfile(competing, rotation);
    if (eventControl === 'missing-tail') {
      await page.evaluate(() => {
        const put = IDBObjectStore.prototype.put;
        window.eventTailDrops = 0;
        IDBObjectStore.prototype.put = function(value, key) {
          if (key === 'active' && this.name === 'worlds' && this.transaction.db.name === 'dukb-nba-shared-season'
            && value.revision === 2 && value.matchEvents?.length === 2) {
            const damaged = structuredClone(value);
            damaged.matchEvents.pop();
            window.eventTailDrops++;
            return put.call(this, damaged, key);
          }
          return put.call(this, value, key);
        };
      });
    }
    await page.getByRole('button', { name: 'Play next round' }).evaluate(button => button.click());
    const played = await waitForWorld(page, world => world.revision === 2);
    assert.equal(played.games.length, 2);
    if (eventControl === 'missing-tail') {
      assert.equal(await page.evaluate(() => window.eventTailDrops), 1, 'The control must remove exactly one saved event.');
      assert.equal(played.results.length, 30);
      assert.equal(played.matchEvents.length, 1);
      const corrupt = JSON.stringify(played);
      await competing.addInitScript(() => {
        const put = IDBObjectStore.prototype.put;
        window.corruptEventWrites = 0;
        IDBObjectStore.prototype.put = function(value, key) {
          if (key === 'active' && this.name === 'worlds' && this.transaction.db.name === 'dukb-nba-shared-season') window.corruptEventWrites++;
          return put.call(this, value, key);
        };
      });
      await competing.reload();
      await competing.getByRole('alert').filter({ hasText: 'could not be opened' }).waitFor();
      assert.equal(await competing.getByRole('button', { name: 'Play next round' }).count(), 0);
      assert.equal(await competing.getByRole('button', { name: 'Start shared season' }).count(), 0);
      assert.equal(await competing.evaluate(() => window.corruptEventWrites), 0);
      assert.equal(JSON.stringify(await readShared(competing)), corrupt, 'Reload leaves the damaged record byte-identical.');
      console.log('CONTROL FIRED: reload refused the missing tail event and preserved every saved byte.');
    }
    checkMatchEvents(rotation, played, 'play-round', 'front-office');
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
    await checkAthleteProfile(page, trained);
    assert.deepEqual(trained.games, played.games);
    assert.deepEqual(trained.matchEvents, played.matchEvents);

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
    assert.equal(JSON.stringify(await readShared(page)), JSON.stringify(trained));
    await page.evaluate(() => { window.refuseSharedSave = false; });
    await page.getByRole('button', { name: 'Play next round' }).click();
    const afterRetry = await waitForWorld(page, world => world.revision === trained.revision + 1);
    checkMatchEvents(trained, afterRetry, 'play-round', 'athlete');

    await page.getByRole('button', { name: 'Sim regular season' }).click();
    const regular = await waitForWorld(page, world => world.phase === 'postseason');
    assert.equal(regular.games.length, 82);
    assert.equal(regular.results.length, 1230);
    assert.equal(regular.revision, afterRetry.revision + Math.ceil((regular.league.round - afterRetry.league.round) / regularBatchRounds));
    assert.equal(Object.values(regular.league.teams).filter(team => team.wins + team.losses === 82).length, 30);
    checkMatchEvents(afterRetry, regular, 'sim-regular-season', 'athlete');

    let finished = regular;
    for (const [index, seriesCount] of [6, 14, 18, 20, 21].entries()) {
      const prior = finished;
      await page.getByRole('button', { name: 'Play next postseason round', exact: true }).click();
      finished = await waitForWorld(page, world => world.stagedPostseason?.stages.length === index + 1);
      assert.equal(finished.revision, prior.revision + 1);
      assert.equal(finished.postseason.length, seriesCount);
      assert.equal(finished.phase, seriesCount === 21 ? 'complete' : 'postseason');
      assert.deepEqual(finished.results.slice(0, prior.results.length), prior.results);
      checkMatchEvents(prior, finished, 'play-postseason-stage', 'athlete');
    }
    assert(finished.champion);
    if (width === 320) draftFixture = finished;
    const recap = await page.getByRole('region', { name: 'Season recap' }).innerText();
    assert.match(recap, /Champions/);
    await page.getByRole('link', { name: 'Front office' }).click();
    assert.equal((await waitForWorld(page, world => world.phase === 'complete')).id, opening.id);
    assert.equal(await page.getByRole('region', { name: 'Season recap' }).innerText(), recap);
    const closingAthlete = await checkAthleteProfile(page, finished);
    await checkWidth(page, width);

    const finishedBytes = JSON.stringify(finished);
    const rollover = page.getByRole('button', { name: 'Start next season', exact: true });
    const stale = await context.newPage();
    await stale.goto(origin + career + '?season=shared');
    const staleRollover = stale.getByRole('button', { name: 'Start next season', exact: true });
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
    for (const field of ['league', 'games', 'results', 'postseason', 'champion', 'team', 'athleteId', 'matchEvents', 'stagedPostseason']) {
      assert.deepEqual(resumed.seasonArchive[0][field], finished[field]);
    }
    assert.equal(resumed.matchEvents, undefined);
    const returningAthlete = await checkAthleteProfile(page, resumed);
    assert.equal(returningAthlete.age, closingAthlete.age + 1, 'The next season shows the athlete’s saved age.');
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
    await checkAthleteProfile(page, resumed);
    await checkArchive();
    await page.getByRole('button', { name: 'Back to season' }).click();
    await page.getByRole('button', { name: 'Play next round' }).click();
    const yearTwo = await waitForWorld(page, world => world.league.season === 2027 && world.league.round === 2);
    assert.equal(yearTwo.games.length, 2);
    assert.equal(yearTwo.results.length, 30);
    assert.deepEqual(yearTwo.seasonArchive, resumed.seasonArchive);
    checkMatchEvents(resumed, yearTwo, 'play-round', 'athlete');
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
      + ', exact rollover and season-two opening round, athlete profile and archive in both roles, stale and refused writes checked, both legacy saves restored.');
    await context.close();
  }
  await checkAvailabilityDelay();
  await checkOptionalDraft(draftFixture);
} finally {
  await browser?.close();
  server.kill();
}
