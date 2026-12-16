/** Native prepare, defend, save retry and replay on the built Soccer Career route. */
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { setTimeout as delay } from 'node:timers/promises';
import { build } from 'esbuild';
import { chromium } from '../lib/playwrightLoader.mjs';

const width = Number(process.env.WIDTH || 390);
const port = Number(process.env.SOCCER_PREPARATION_PORT || 45314);
const origin = `http://127.0.0.1:${port}`;
const url = origin + '/soccer-career';
const saveKey = 'soccerCareerSave';
const control = process.env.SOCCER_PREPARATION_CONTROL;
assert(!control || control === 'drop-receipt');
const receiptCheck = 'The committed matchday six must retain its preparation receipt';

const bundle = await build({
  stdin: {
    contents: `
      import { acceptOffer, advanceProSeason, advanceYouthYear, FALLBACK_CLUBS, initCareer, repairCareer, readPendingPlayedLeague } from './src/lib/soccerCareerEngine';
      import { PLAYED_LEAGUE_PREPARATION_V2 } from './src/lib/soccerCareerMatchPreparation';
      import { PLAYED_PREMIER_BOOK_V1, PLAYED_PREMIER_DEPTH_V2 } from './src/lib/soccerCareerPlayedLeagueBook';
      import { PLAYED_PREMIER_SCORING_2026_V2 } from './src/lib/soccerCareerPlayedLeague';
      import { parseSoccerCareerSave, serializeSoccerCareerSave } from './src/lib/soccerCareerSave';
      export const decode = parseSoccerCareerSave;
      export const encode = state => serializeSoccerCareerSave(state, 1);
      export const view = readPendingPlayedLeague;
      function seeded(seed, run) {
        const oldRandom = Math.random, oldDate = Date.now;
        Math.random = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
        Date.now = () => Date.parse('2026-10-31T12:00:00Z');
        try { return run(); } finally { Math.random = oldRandom; Date.now = oldDate; }
      }
      export function opening() {
        const clubs = FALLBACK_CLUBS;
        const stats = { pace: 76, shooting: 76, passing: 76, dribbling: 76, defending: 76, physical: 76, reflexes: 76 };
        const youth = seeded(2311597295, () => initCareer('Match Preparation Proof', 'England', 'LB', '2020s', stats,
          76, 2026, clubs, null, 88, null, null, 'Arsenal'));
        const offers = seeded(12309, () => advanceYouthYear(youth, clubs));
        const contract = offers.pendingOffers.find(offer => offer.club.name === 'Arsenal');
        const signed = seeded(12310, () => acceptOffer(offers, contract));
        const withPolicy = repairCareer(decode(encode({
          ...signed, playedLeaguePreparation: PLAYED_LEAGUE_PREPARATION_V2,
          playedLeagueBook: PLAYED_PREMIER_BOOK_V1, playedLeagueDepth: PLAYED_PREMIER_DEPTH_V2,
          playedLeagueScoring: PLAYED_PREMIER_SCORING_2026_V2,
          playedMatchArchive: { worldId: '36aedcc209804c71abf8d49c76cb02a7', events: [] },
        })));
        return seeded(2950290756, () => advanceProSeason(withPolicy, clubs, true, false, false, true));
      }
    `,
    resolveDir: process.cwd(), loader: 'ts',
  },
  write: false, bundle: true, platform: 'node', format: 'esm', logLevel: 'warning',
});
const model = await import('data:text/javascript;base64,' + Buffer.from(bundle.outputFiles[0].text).toString('base64'));
const opening = model.opening();
const initial = model.encode(opening);
assert.equal(model.view(opening)?.club, 'Arsenal');
assert.equal(model.view(opening)?.preparation?.roundLimit, 6);
const work = page => page.locator(':is([data-soccer-played-league="playing"], [data-soccer-played-league="defense"])');
const raw = page => page.evaluate(key => localStorage.getItem(key), saveKey);
const state = async page => model.decode(await raw(page));
async function commit(page, selector) {
  const before = await raw(page);
  await work(page).locator(selector).click();
  await page.waitForFunction(([key, previous]) => localStorage.getItem(key) !== previous, [saveKey, before]);
  return state(page);
}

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
  const response = await fetch(url);
  const entry = (await response.text()).match(/\/assets\/index-[^"\s]+\.js/)?.[0];
  assert(entry, 'Expected a built JavaScript entry.');
  browser = await chromium.launch({ headless: true });
  context = await browser.newContext({ viewport: { width, height: 900 }, serviceWorkers: 'block' });
  await context.route('**/*', route => new URL(route.request().url()).origin === origin ? route.continue() : route.abort());
  await context.routeWebSocket('**/*', socket => socket.close());
  await context.addInitScript(({ site, key, initial }) => {
    if (location.origin !== site) return;
    localStorage.setItem('cookie-consent', 'essential');
    if (!localStorage.getItem(key)) localStorage.setItem(key, initial);
    const nativeSet = Storage.prototype.setItem;
    const proof = { refuse: false, refused: 0, refusedBytes: null, writes: 0 };
    window.preparationProof = proof;
    Storage.prototype.setItem = function (name, value) {
      if (this !== localStorage || name !== key) return nativeSet.call(this, name, value);
      if (proof.refuse) {
        proof.refused++;
        proof.refusedBytes = value;
        throw new DOMException('Proof quota refusal', 'QuotaExceededError');
      }
      nativeSet.call(this, name, value);
      proof.writes++;
    };
  }, { site: origin, key: saveKey, initial });

  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.setDefaultTimeout(25000);
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  await page.locator('[data-soccer-admitted]').waitFor({ state: 'attached' });
  for (let round = 1; round <= 5; round++) {
    const prepared = await commit(page, '[data-played-league-prepare="recover"]');
    const brief = prepared.pendingPlayedLeague.ledger.preparation.current;
    assert.equal(brief.round, round);
    assert.equal(brief.choice, 'recover');
    if (brief.moment) {
      const choice = brief.moment.situation === 'overlap' ? 'track-runner' : 'close-carrier';
      await commit(page, `[data-played-league-preparation-choice="${choice}"]`);
    }
    const played = await commit(page, '[data-played-league-advance]');
    assert.equal(played.pendingPlayedLeague.ledger.rounds.length, round);
    assert.equal(played.playedMatchArchive.events.length, round);
  }
  const prepared = await commit(page, '[data-played-league-prepare="recover"]');
  const ready = model.view(prepared);
  assert.deepEqual(ready.preparation.current.selection.appearance, { onAt: 1, offAt: 91 });
  assert.equal(ready.nextOwn.round, 6);
  assert.equal(ready.nextOwn.date, '2028-10-14');
  const stopped = await commit(page, '[data-played-league-advance]');
  const pending = model.view(stopped).defensePending;
  assert.equal(pending.round, 6);
  assert.equal(stopped.pendingPlayedLeague.ledger.preparation.rounds.length, 5);
  assert.equal(stopped.playedMatchArchive.events.length, 5);
  const stoppedRaw = await raw(page);
  await page.reload({ waitUntil: 'domcontentloaded' });
  const defense = work(page).locator(`[data-played-league-defense="${pending.id}"]`);
  await defense.waitFor();
  await page.locator('[data-soccer-admitted]').waitFor({ state: 'attached' });
  assert.equal(await raw(page), stoppedRaw, 'Reopening the held defensive break must keep the exact bytes.');
  const priorWrites = await page.evaluate(() => window.preparationProof.writes);
  await page.evaluate(() => { window.preparationProof.refuse = true; });
  await defense.getByRole('button', { name: 'Let it play', exact: true }).click();
  const retry = page.getByRole('button', { name: 'Retry save', exact: true });
  await retry.waitFor();
  assert.equal(await raw(page), stoppedRaw, 'A failed match save keeps the exact held bytes.');
  assert.equal(await page.evaluate(() => window.preparationProof.refused), 1);
  await page.evaluate(() => { window.preparationProof.refuse = false; });
  await retry.click();
  await page.waitForFunction(([key, previous]) => localStorage.getItem(key) !== previous, [saveKey, stoppedRaw]);
  assert.equal(await raw(page), await page.evaluate(() => window.preparationProof.refusedBytes),
    'Retry must commit the exact bytes from the refused action.');
  const accepted = await state(page);
  const ledger = accepted.pendingPlayedLeague.ledger;
  const last = ledger.preparation.rounds.at(-1);
  const event = accepted.playedMatchArchive.events.at(-1);
  assert.equal(ledger.rounds.length, 6);
  assert.equal(accepted.playedMatchArchive.events.length, 6);
  assert.equal(event.subject.id, ready.nextOwn.id);
  assert.equal(event.timestamp.date, ready.nextOwn.date);
  assert.equal(event.source.action, 'defense');
  assert.equal(ledger.defenseReceipts.at(-1).id, pending.id);
  assert.equal(await page.evaluate(() => window.preparationProof.writes), priorWrites + 1);
  if (control === 'drop-receipt') {
    assert.equal(last.round, 6, 'Effective control needs the committed receipt.');
    ledger.preparation.rounds.pop();
    const changed = model.encode(accepted);
    await page.evaluate(([key, bytes]) => localStorage.setItem(key, bytes), [saveKey, changed]);
    const broken = await state(page);
    assert.deepEqual(broken.pendingPlayedLeague.ledger.rounds, ledger.rounds);
    assert.deepEqual(broken.playedMatchArchive.events, accepted.playedMatchArchive.events);
    assert.equal(broken.pendingPlayedLeague.ledger.preparation.rounds.length, 5);
    controlFired = true;
  }
  const saved = await state(page);
  assert.equal(saved.pendingPlayedLeague.ledger.preparation.rounds.at(-1)?.round, 6, receiptCheck);
  assert.equal(last.minutes, 90);
  const replayRaw = await raw(page);
  await page.reload({ waitUntil: 'domcontentloaded' });
  await work(page).getByRole('button', { name: 'Fixtures', exact: true }).click();
  await work(page).locator('[data-played-league-round]').selectOption('6');
  await work(page).locator(`[data-played-book-open="${ready.nextOwn.id}"]`).click();
  const report = work(page).locator('[data-played-league-preparation-receipt="6"]');
  assert.match(await report.innerText(), /Recovery · 90 minutes played/);
  assert.equal(await raw(page), replayRaw);
  assert.deepEqual(errors, []);
  assert(!controlFired, 'The removed-receipt control must fail.');
  console.log(`PASS ${entry} at ${width}px. Dated matchdays 4 through 6; round 6 defense, quota refusal, one retry, one match event, and saved report.`);
} catch (error) {
  if (controlFired && error.message.includes(receiptCheck)) console.log('EXPECTED FAIL. ' + receiptCheck);
  throw error;
} finally {
  await context?.close();
  await browser?.close();
  if (server.exitCode === null && server.signalCode === null) {
    const closed = once(server, 'exit');
    server.kill();
    await closed;
  }
}
