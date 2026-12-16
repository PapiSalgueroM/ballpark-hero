/** Check linked NBA competition rules through a built season and disposable native saves. */
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { setTimeout as delay } from 'node:timers/promises';
import { chromium } from '../lib/playwrightLoader.mjs';

const width = Number(process.env.WIDTH || 390);
const port = Number(process.env.NBA_RULES_PORT || 45274);
const origin = `http://127.0.0.1:${port}`;
const holder = origin + '/__nba_competition_rules_fixture';
const office = origin + '/nba-front-office?season=shared';
const career = origin + '/nba-my-career?season=shared';
const control = process.env.NBA_RULES_CONTROL;
assert(!control || control === 'healthy-roster', 'Unknown competition rules control.');
const delayCheck = 'The booked Celtics score must retain its lineup delay';
const bytes = JSON.stringify;
const button = (page, name) => page.getByRole('button', { name, exact: true });
const round = (page, number) => page.locator('[data-shared-season-phase]').filter({ hasText: new RegExp(`^Round ${number} of 41`) });
const world = (page, slot) => page.getByRole('navigation', { name: 'Shared NBA worlds' }).getByRole('link', { name: `World ${slot}`, exact: true });
const winsAndLosses = team => team.wins + team.losses;

async function savedWorld(page, { key = 'active', seed } = {}) {
  return page.evaluate(({ key, seed }) => new Promise((resolve, reject) => {
    const open = indexedDB.open('dukb-nba-shared-season', 1);
    open.onupgradeneeded = () => open.result.createObjectStore('worlds');
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const db = open.result;
      const transaction = db.transaction('worlds', seed ? 'readwrite' : 'readonly');
      const store = transaction.objectStore('worlds');
      const request = seed ? store.put(seed, key) : store.get(key);
      transaction.oncomplete = () => { db.close(); resolve(request.result); };
      transaction.onabort = () => { db.close(); reject(transaction.error); };
    };
  }), { key, seed });
}

async function withPage(browser, action) {
  const context = await browser.newContext({ viewport: { width, height: 900 }, serviceWorkers: 'block' });
  try {
    await context.route('**/*', route => new URL(route.request().url()).origin === origin ? route.continue() : route.abort());
    await context.routeWebSocket('**/*', socket => socket.close());
    await context.route(holder, route => route.fulfill({ contentType: 'text/html', body: '<title>NBA competition rules fixture</title>' }));
    await context.addInitScript(site => {
      if (location.origin !== site) return;
      localStorage.setItem('cookie-consent', 'essential');
      const random = crypto.getRandomValues.bind(crypto);
      crypto.getRandomValues = words => {
        if (words instanceof Uint32Array && words.length === 1) { words[0] = 48219; return words; }
        return random(words);
      };
      window.worldWrites = [];
      for (const method of ['add', 'put', 'delete', 'clear']) {
        const original = IDBObjectStore.prototype[method];
        IDBObjectStore.prototype[method] = function (...args) {
          if (this.name === 'worlds' && this.transaction.db.name === 'dukb-nba-shared-season') {
            window.worldWrites.push([method, args[1] ?? null]);
          }
          return original.apply(this, args);
        };
      }
    }, origin);
    const page = await context.newPage();
    page.setDefaultTimeout(16000);
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    const output = await action(page);
    assert.deepEqual(errors, []);
    return output;
  } finally {
    await context.close();
  }
}

const server = spawn(process.execPath, ['scripts/lib/hostLikeServer.mjs', 'dist', String(port)], {
  stdio: 'inherit', windowsHide: true,
});
let browser;
let controlFired = false;
try {
  for (let tries = 0; !(await fetch(origin + '/robots.txt').then(response => response.ok, () => false)); tries++) {
    if (tries === 49) throw new Error('Loopback build did not start.');
    await delay(200);
  }
  browser = await chromium.launch({ headless: true });
  const opening = await withPage(browser, async page => {
    await page.goto(office);
    await page.getByLabel('Player name').fill('Riley Mercer');
    await page.getByLabel('Team').selectOption('BOS');
    await button(page, 'Start shared season').click();
    await round(page, 1).waitFor();
    assert.equal(await world(page, 1).getAttribute('aria-current'), 'page');
    const saved = await savedWorld(page);
    assert.equal(saved.team, 'BOS');
    assert.equal(saved.revision, 0);
    assert.equal(saved.seed, 48219);
    assert.equal(saved.calendar.version, 2);
    assert.deepEqual(saved.calendar.postseason, { start: '2027-04-13', end: '2027-06-25' });
    assert.deepEqual(saved.stagedPostseason, { v: 1, stages: [] });
    assert.equal(Object.keys(saved.league.teams).length, 30);
    assert.equal(saved.league.schedule.length, 41);
    assert.equal(saved.league.schedule[0].length, 30);
    return saved;
  });
  const openingBytes = bytes(opening);
  const missingClub = opening.league.schedule[0].flatMap(fixture => fixture.split('-')).find(team => team !== 'BOS');
  const damaged = structuredClone(opening);
  assert(damaged.league.teams[missingClub]);
  delete damaged.league.teams[missingClub];
  assert.equal(Object.keys(damaged.league.teams).length, 29);
  assert.deepEqual(damaged.league.schedule, opening.league.schedule);
  await withPage(browser, async page => {
    await page.goto(holder);
    await savedWorld(page, { seed: damaged });
    const damagedBytes = bytes(await savedWorld(page));
    assert.equal(damagedBytes, bytes(damaged));
    assert.notEqual(damagedBytes, openingBytes);
    await page.goto(office);
    const refusal = page.getByRole('alert').filter({ hasText: 'The shared season could not be opened.' });
    await refusal.waitFor();
    assert.equal(await button(page, 'Start shared season').count(), 0);
    assert.equal(await button(page, 'Play next round').count(), 0);
    await world(page, 2).click();
    await page.waitForURL(office + '&slot=2');
    await button(page, 'Start shared season').waitFor();
    assert.equal(await savedWorld(page, { key: 'slot-2' }), undefined);
    await world(page, 1).click();
    await page.waitForURL(office);
    await refusal.waitFor();
    assert.equal(bytes(await savedWorld(page)), damagedBytes);
    assert.deepEqual(await page.evaluate(() => window.worldWrites), []);
    await page.goto(career);
    await refusal.waitFor();
    assert.equal(bytes(await savedWorld(page)), damagedBytes);
    assert.deepEqual(await page.evaluate(() => window.worldWrites), []);
  });
  console.log(`${width}px: both roles refused the booked ${missingClub} omission; World 1 bytes stayed exact and World 2 remained available.`);

  const legal = structuredClone(opening);
  const players = legal.league.teams.BOS.players;
  assert.equal(players.length, 14);
  assert(players.every(player => player.out === 0));
  if (!control) players.slice(4).forEach(player => { player.out = 4; });
  assert.equal(players.filter(player => player.out === 0).length, control ? 14 : 4);
  await withPage(browser, async page => {
    await page.goto(holder);
    await savedWorld(page, { seed: legal });
    await page.goto(office);
    await round(page, 1).waitFor();
    assert.equal(bytes(await savedWorld(page)), bytes(legal));
    assert.deepEqual(await page.evaluate(() => window.worldWrites), []);
    await button(page, 'Play next round').click();
    await round(page, 2).waitFor();
    const played = await savedWorld(page);
    assert.equal(played.revision, 1);
    assert.equal(played.id, opening.id);
    assert.equal(played.results.length, 30);
    assert.equal(played.games.length, 2);
    assert.equal(played.league.teams.BOS.players.length, 14);
    assert.equal(winsAndLosses(played.league.teams.BOS), 2);
    assert.deepEqual(played.results.map(({ home, away }) => `${home}-${away}`), opening.league.schedule[0]);
    assert.deepEqual(await page.evaluate(() => window.worldWrites), [['put', 'active']]);
    const delayed = played.results.find(row => row.home === 'BOS' || row.away === 'BOS');
    const box = played.games.find(game => game.id === delayed.id);
    assert.equal(box.box.home.pts, delayed.homePoints);
    assert.equal(box.box.away.pts, delayed.awayPoints);
    assert.notEqual(delayed.homePoints, delayed.awayPoints);
    if (control) {
      assert.equal(delayed.availabilityDelay, undefined);
      assert.equal(box.availabilityDelay, undefined);
      controlFired = true;
    }
    assert.deepEqual(delayed.availabilityDelay, {
      recoveryRounds: 3, required: 8, clubs: [{ team: 'BOS', available: 4 }],
    }, delayCheck);
    assert.equal(`${delayed.away} ${delayed.awayPoints}, ${delayed.home} ${delayed.homePoints}`, 'OKC 117, BOS 116');
    assert.deepEqual(box.availabilityDelay, delayed.availabilityDelay);
    const event = played.matchEvents.find(row => row.subject.id === delayed.id);
    assert.equal(event.worldId, opening.id);
    assert.equal(event.actor.kind, 'front-office');
    assert.equal(event.payload.homeScore, delayed.homePoints);
    assert.equal(event.payload.awayScore, delayed.awayPoints);

    await page.getByRole('link', { name: 'Player career', exact: true }).click();
    await page.waitForURL(career);
    await page.reload();
    await round(page, 2).waitFor();
    await button(page, 'Schedule and results').click();
    await page.getByLabel('Completed games').selectOption(delayed.id);
    const receipt = page.getByRole('region', { name: 'Availability delay' });
    await receipt.getByText('The league delayed this game by 3 recovery rounds.', { exact: true }).waitFor();
    await receipt.getByText('Boston Celtics had 4 of the 8 eligible players required.', { exact: true }).waitFor();
    const score = `${delayed.away} ${delayed.awayPoints}, ${delayed.home} ${delayed.homePoints}`;
    await page.getByText(score, { exact: true }).waitFor();
    assert.equal(bytes(await savedWorld(page)), bytes(played));
    assert.deepEqual(await page.evaluate(() => window.worldWrites), []);
    console.log(`PASS NBA competition rules at ${width}px. All 30 booked fixtures saved; ${score} and its 4-of-8 delay reopened in Player career.`);
  });
  assert.equal(bytes(opening), openingBytes);

  const completed = await withPage(browser, async page => {
    await page.goto(holder);
    await savedWorld(page, { seed: opening });
    await page.goto(office);
    await button(page, 'Sim regular season').click();
    for (const phase of ['First round', 'Conference semifinals', 'Conference finals', 'NBA Finals', 'Season complete']) {
      await button(page, 'Play next postseason round').click();
      await page.locator('[data-shared-season-phase]').filter({ hasText: phase }).waitFor();
    }
    await button(page, 'Start next season').waitFor();
    const finished = await savedWorld(page);
    assert.equal(finished.phase, 'complete');
    assert.equal(finished.postseason.at(-1).winner, finished.champion);
    assert.equal(finished.results.filter(game => game.stage === 'regular').length, 1230);
    assert(finished.results.some(game => game.stage === 'postseason'));
    assert.equal(finished.stagedPostseason.stages.length, 5);
    await page.goto(career);
    await button(page, 'Start next season').waitFor();
    assert.equal(bytes(await savedWorld(page)), bytes(finished));
    assert.deepEqual(await page.evaluate(() => window.worldWrites), []);
    return finished;
  });
  const final = completed.postseason.at(-1);
  const otherFinalist = final.home === completed.champion ? final.away : final.home;
  assert.notEqual(otherFinalist, completed.champion);
  const legacy = await withPage(browser, async page => {
    const { stagedPostseason: _staged, calendar: { version: _version, postseason: _postseason, ...regular }, ...earlierOpening } = opening;
    await page.goto(holder);
    await savedWorld(page, { seed: { ...earlierOpening, calendar: { version: 1, ...regular } } });
    await page.goto(office);
    await button(page, 'Sim regular season').click();
    await button(page, 'Play postseason').waitFor();
    const ready = await savedWorld(page);
    assert.equal(await button(page, 'Play next postseason round').count(), 0);
    await button(page, 'Play postseason').click();
    await button(page, 'Start next season').waitFor();
    const finished = await savedWorld(page);
    assert.equal(finished.revision, ready.revision + 1);
    assert.equal(finished.postseason.length, 21);
    assert.equal(finished.stagedPostseason, undefined);
    assert.equal(finished.calendar.version, 1);
    assert.deepEqual(finished.results.slice(0, ready.results.length), ready.results);
    console.log('Earlier linked NBA world retained its one-click postseason and all regular results.');
    return finished;
  });
  const { calendar: _calendar, matchEvents: _events, ...earlier } = legacy;
  await withPage(browser, async page => {
    await page.goto(holder);
    await savedWorld(page, { seed: earlier });
    await page.goto(office);
    await button(page, 'Start next season').waitFor();
    assert.equal(bytes(await savedWorld(page)), bytes(earlier));
    assert.deepEqual(await page.evaluate(() => window.worldWrites), []);
  });

  const damagedRecaps = [
    { ...completed, champion: otherFinalist },
    { ...completed, postseason: [...completed.postseason.slice(0, -1), { ...final, homeWins: final.homeWins + 1 }] },
    { ...earlier, postseason: earlier.postseason.slice(0, -1) },
  ];
  for (const damaged of damagedRecaps) {
    assert.notEqual(bytes(damaged), bytes(completed));
    await withPage(browser, async page => {
      await page.goto(holder);
      await savedWorld(page, { seed: damaged });
      for (const route of [office, career]) {
        await page.goto(route);
        const refusal = page.getByRole('alert').filter({ hasText: 'The shared season could not be opened.' });
        const rollover = button(page, 'Start next season');
        await refusal.or(rollover).first().waitFor();
        assert.equal(await refusal.count(), 1, 'Contradictory active playoff recap must be refused');
        assert.equal(await rollover.count(), 0);
        assert.equal(bytes(await savedWorld(page)), bytes(damaged));
        assert.deepEqual(await page.evaluate(() => window.worldWrites), []);
      }
    });
  }
  console.log(`${width}px: both roles reopened the completed bracket, held the earlier format and refused three contradictory active recaps byte for byte.`);
} catch (error) {
  const fired = controlFired && error.code === 'ERR_ASSERTION' && error.message.startsWith(delayCheck);
  if (fired) console.error('CONTROL FIRED: all 14 healthy contracts played without a delay, so the delayed-score assertion failed.');
  console.error(error);
  process.exitCode = control && !fired ? 2 : 1;
} finally {
  await browser?.close();
  if (server.exitCode === null && server.signalCode === null) {
    const ended = once(server, 'exit');
    server.kill();
    await ended;
  }
}
