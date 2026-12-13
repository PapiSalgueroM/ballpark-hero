/** Actual matchday 34 preparation, shot, save retry and the optional controls. */
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { setTimeout as delay } from 'node:timers/promises';
import { build } from 'esbuild';
import { chromium } from '../lib/playwrightLoader.mjs';

const width = Number(process.env.WIDTH || 390);
const port = Number(process.env.SOCCER_SEASON_PREP_PORT || 45342);
const origin = `http://127.0.0.1:${port}`;
const url = origin + '/soccer-career';
const key = 'soccerCareerSave';
const control = process.env.SOCCER_SEASON_PREP_CONTROL;
assert(!control || control === 'missing-preparation');
const proofText = 'The accepted shot must retain its match preparation receipt.';
const bundle = await build({
  stdin: {
    contents: `
      import { acceptOffer, advanceProSeason, advanceYouthYear, FALLBACK_CLUBS, initCareer, repairCareer,
        readPendingPlayedLeague, readCareerPlayedLeague } from './src/lib/soccerCareerEngine';
      import { advancePlayedLeagueWithArchive } from './src/lib/soccerCareerPlayedLeagueEvents';
      import { PLAYED_LEAGUE_PREPARATION_V3 } from './src/lib/soccerCareerMatchPreparation';
      import { PLAYED_PREMIER_BOOK_V1, PLAYED_PREMIER_DEPTH_V2 } from './src/lib/soccerCareerPlayedLeagueBook';
      import { PLAYED_PREMIER_SCORING_2026_V2 } from './src/lib/soccerCareerPlayedLeague';
      import { parseSoccerCareerSave, serializeSoccerCareerSave } from './src/lib/soccerCareerSave';
      export const decode = parseSoccerCareerSave;
      export const encode = state => serializeSoccerCareerSave(state, 1);
      export const view = readPendingPlayedLeague;
      export const archive = readCareerPlayedLeague;
      function seeded(seed, run) {
        const oldRandom = Math.random, oldDate = Date.now;
        Math.random = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
        Date.now = () => Date.parse('2026-10-31T12:00:00Z');
        try { return run(); } finally { Math.random = oldRandom; Date.now = oldDate; }
      }
      export function checkpoint(seed) {
        const clubs = FALLBACK_CLUBS;
        const stats = { pace: 76, shooting: 76, passing: 76, dribbling: 76, defending: 76, physical: 76, reflexes: 76 };
        const youth = seeded(2311597295, () => initCareer('Match Preparation Proof', 'England', 'LB', '2020s', stats,
          76, 2026, clubs, null, 88, null, null, 'Arsenal'));
        const offers = seeded(12309, () => advanceYouthYear(youth, clubs));
        const contract = offers.pendingOffers.find(offer => offer.club.name === 'Arsenal');
        const signed = seeded(12310, () => acceptOffer(offers, contract));
        const start = repairCareer(decode(encode({ ...signed, playedLeaguePreparation: PLAYED_LEAGUE_PREPARATION_V3,
          playedLeagueBook: PLAYED_PREMIER_BOOK_V1, playedLeagueDepth: PLAYED_PREMIER_DEPTH_V2,
          playedLeagueScoring: PLAYED_PREMIER_SCORING_2026_V2,
          playedMatchArchive: { worldId: 'ab1d00d0914c4bc5b82a1891d8d877ce', events: [] },
        })));
        let state = seeded(seed, () => advanceProSeason(start, clubs, true, false, false, true));
        const submit = action => {
          const { edition, rounds } = state.pendingPlayedLeague.ledger;
          const next = advancePlayedLeagueWithArchive(state, clubs, { edition, afterRound: rounds.length, action }, () => {
            throw new Error('Checkpoint must retain the seeded career world');
          });
          if (next === state) throw new Error('Checkpoint action did not advance: ' + JSON.stringify(action));
          state = next;
        };
        for (let round = 1; round <= 33; round++) {
          if (round <= 6) {
            submit({ kind: 'prepare', choice: 'recover' });
            const cue = view(state).preparation.current.moment;
            if (cue) submit({ kind: 'preparation-decision', id: cue.id,
              choice: cue.situation === 'overlap' ? 'track-runner' : 'close-carrier' });
          }
          submit({ kind: 'round' });
          const attack = view(state).defensePending;
          if (attack) submit({ kind: 'defense', id: attack.id, choice: 'fast' });
        }
        return state;
      }
    `,
    resolveDir: process.cwd(), loader: 'ts',
  },
  write: false, bundle: true, platform: 'node', format: 'esm', logLevel: 'warning',
});
const model = await import('data:text/javascript;base64,' + Buffer.from(bundle.outputFiles[0].text).toString('base64'));
const opening = model.checkpoint(1161832600);
const optionalShot = model.checkpoint(2950290756);
const raw = page => page.evaluate(key => localStorage.getItem(key), key);
const state = async page => model.decode(await raw(page));
const board = page => page.locator('[data-soccer-played-league]:not([data-soccer-played-league="unavailable"])');
const fixture = model.view(opening).nextOwn;
assert.equal(fixture.date, '2029-04-28');
assert.equal(fixture.round, 34);
assert.equal(opening.playedMatchArchive.events.length, 33);
assert.equal(optionalShot.playedMatchArchive.events.length, 33);

async function commit(page, selector) {
  const previous = await raw(page);
  await board(page).locator(selector).click();
  await page.waitForFunction(([name, saved]) => localStorage.getItem(name) !== saved, [key, previous]);
  return state(page);
}

async function withCareer(browser, career, action) {
  const context = await browser.newContext({ viewport: { width, height: 900 }, serviceWorkers: 'block' });
  try {
    await context.route('**/*', route => new URL(route.request().url()).origin === origin ? route.continue() : route.abort());
    await context.routeWebSocket('**/*', socket => socket.close());
    await context.addInitScript(({ site, key, initial }) => {
      if (location.origin !== site) return;
      localStorage.setItem('cookie-consent', 'essential');
      if (!localStorage.getItem(key)) localStorage.setItem(key, initial);
      const set = Storage.prototype.setItem;
      const writes = { refuse: false, attempted: [], accepted: 0 };
      window.seasonPreparationWrites = writes;
      Storage.prototype.setItem = function (keyName, value) {
        if (this !== localStorage || keyName !== key) return set.call(this, keyName, value);
        if (writes.refuse) {
          writes.attempted.push(value);
          throw new DOMException('Proof quota refusal', 'QuotaExceededError');
        }
        set.call(this, keyName, value);
        writes.accepted++;
      };
    }, { site: origin, key, initial: model.encode(career) });
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.setDefaultTimeout(30000);
    await page.goto(url, { waitUntil: 'domcontentloaded' });
    await page.locator('[data-soccer-admitted]').waitFor({ state: 'attached' });
    await action(page);
    assert.deepEqual(errors, []);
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
  const entry = (await (await fetch(url)).text()).match(/\/assets\/index-[^"\s]+\.js/)?.[0];
  assert(entry, 'Expected a served build entry.');
  browser = await chromium.launch({ headless: true });
  await withCareer(browser, opening, async page => {
    const selected = await commit(page, '[data-played-league-prepare="train"]');
    assert.deepEqual(model.view(selected).preparation.current.selection.appearance, { onAt: 1, offAt: 91 });
    const kickoff = await commit(page, '[data-played-league-advance]');
    const moment = model.view(kickoff).pending;
    assert.deepEqual(moment.score, [2, 2]);
    assert.equal(moment.minute, 82);
    assert.equal(kickoff.playedMatchArchive.events.length, 33);
    assert.equal(kickoff.pendingPlayedLeague.ledger.preparation.rounds.length, 33);
    const held = await raw(page);
    await page.reload({ waitUntil: 'domcontentloaded' });
    await board(page).locator(`[data-played-league-decision="${moment.id}"]`).waitFor();
    assert.equal(await raw(page), held);
    await page.evaluate(() => { window.seasonPreparationWrites.refuse = true; });
    await board(page).locator('[data-played-league-aim="left"]').click();
    await board(page).locator('[data-played-league-take]').click();
    const retry = page.getByRole('button', { name: 'Retry save', exact: true });
    await retry.waitFor();
    const attempts = await page.evaluate(() => window.seasonPreparationWrites.attempted);
    assert.equal(attempts.length, 1);
    assert.equal(await raw(page), held);
    const beforeRetry = await page.evaluate(() => {
      window.seasonPreparationWrites.refuse = false;
      return window.seasonPreparationWrites.accepted;
    });
    await retry.click();
    await page.waitForFunction(([name, bytes]) => localStorage.getItem(name) === bytes, [key, attempts[0]]);
    assert.equal(await page.evaluate(() => window.seasonPreparationWrites.accepted), beforeRetry + 1);
    const accepted = await state(page);
    const ledger = accepted.pendingPlayedLeague.ledger;
    const event = accepted.playedMatchArchive.events.at(-1);
    assert.equal(accepted.playedMatchArchive.events.length, 34);
    assert.equal(event.subject.id, fixture.id);
    assert.equal(event.timestamp.date, fixture.date);
    assert.equal(event.source.action, 'goal');
    assert.equal(ledger.receipt.outcome, 'goal');
    assert.deepEqual(ledger.receipt.finalScore, [3, 2]);
    if (control) {
      assert.equal(ledger.preparation.rounds.pop().round, 34);
      await page.evaluate(([name, bytes]) => localStorage.setItem(name, bytes), [key, model.encode(accepted)]);
      const altered = await state(page);
      assert.deepEqual(altered.pendingPlayedLeague.ledger.rounds, ledger.rounds);
      assert.deepEqual(altered.playedMatchArchive, accepted.playedMatchArchive);
      assert.equal(altered.pendingPlayedLeague.ledger.preparation.rounds.length, 33);
      assert.equal(model.view(altered), null, 'The missing preparation must invalidate the played ledger.');
      controlFired = true;
    }
    const result = (await state(page)).pendingPlayedLeague.ledger.preparation.rounds.at(-1);
    assert.equal(result?.round, 34, proofText);
    assert.equal(result.minutes, 90);
    await board(page).getByRole('button', { name: 'Fixtures', exact: true }).click();
    await board(page).locator('[data-played-league-round]').selectOption('34');
    await board(page).locator(`[data-played-book-open="${fixture.id}"]`).click();
    const report = board(page).locator('[data-played-league-preparation-receipt="34"]');
    assert.match(await report.innerText(), /Role training · 90 minutes played/);
    await board(page).getByRole('button', { name: 'Matchday', exact: true }).click();
    let final = await commit(page, '[data-played-league-next-decision]');
    while (model.view(final).tiebreak) final = await commit(page, '[data-played-league-tiebreak]');
    assert.equal(model.view(final).state, 'finished');
    assert.equal(final.playedMatchArchive.events.length, 38);
    const archive = await commit(page, '[data-played-league-finish]');
    const completed = model.archive(archive.seasons.at(-1));
    assert.equal(completed.preparation.rounds.length, 38);
    assert.deepEqual(completed.receipt, ledger.receipt);
  });
  await withCareer(browser, opening, async page => {
    const unprepared = await commit(page, '[data-played-league-advance]');
    const skipped = model.view(unprepared);
    assert.equal(skipped.pending, null);
    assert.equal(skipped.roundsPlayed, 34);
    assert.equal(skipped.preparation.last.choice, 'skip');
    assert.equal(skipped.preparation.last.minutes, 0);
  });
  await withCareer(browser, optionalShot, async page => {
    const waiting = await commit(page, '[data-played-league-next-decision]');
    const next = model.view(waiting);
    assert.equal(next.pending.round, 34);
    assert.deepEqual(next.pending.score, [1, 1]);
    assert.equal(next.preparation.current.choice, 'skip');
    assert.equal(waiting.playedMatchArchive.events.length, 33);
    const done = await commit(page, '[data-played-league-simulate]');
    assert.equal(model.view(done).preparation.last.minutes, 25);
    assert.equal(done.playedMatchArchive.events.length, 34);
  });
  assert(!control, 'The preparation control must fail.');
  console.log(`PASS ${entry} at ${width}px. Matchday 34 preparation and winning goal, exact quota retry, two optional paths and 38 archived matchdays.`);
} catch (error) {
  const fired = controlFired && error.message.startsWith(proofText);
  if (fired) console.error('CONTROL FIRED: saved goal and score remained after the actual preparation receipt was removed.');
  console.error(error);
  process.exitCode = control && !fired ? 2 : 1;
} finally {
  await browser?.close();
  if (server.exitCode === null && server.signalCode === null) {
    const closed = once(server, 'exit');
    server.kill();
    await closed;
  }
}
