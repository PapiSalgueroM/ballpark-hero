/** Actual later Premier League entry, earlier season replay and save recovery. */
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { setTimeout as delay } from 'node:timers/promises';
import { build } from 'esbuild';
import { chromium } from '../lib/playwrightLoader.mjs';

const width = Number(process.env.WIDTH || 390);
const port = Number(process.env.SOCCER_LATER_PREP_PORT || 45359);
const origin = `http://127.0.0.1:${port}`;
const url = origin + '/soccer-career';
const key = 'soccerCareerSave';
const control = process.env.SOCCER_LATER_PREP_CONTROL;
assert(!control || control === 'missing-preparation');
const proofText = 'The accepted later Premier League opening must retain the selected preparation policy.';
const bundle = await build({
  stdin: {
    contents: `
      import { acceptOffer, advanceCareerPlayedLeague, advanceProSeason, advanceYouthYear, FALLBACK_CLUBS, initCareer,
        playedLeagueOffer, readPendingPlayedLeague, readCareerPlayedLeagueView, repairCareer } from './src/lib/soccerCareerEngine';
      import { advancePlayedLeagueWithArchive } from './src/lib/soccerCareerPlayedLeagueEvents';
      import { PLAYED_LEAGUE_PREPARATION_V3 } from './src/lib/soccerCareerMatchPreparation';
      import { PLAYED_PREMIER_BOOK_V1, PLAYED_PREMIER_DEPTH_V2 } from './src/lib/soccerCareerPlayedLeagueBook';
      import { PLAYED_PREMIER_SCORING_2026_V2 } from './src/lib/soccerCareerPlayedLeague';
      import { parseSoccerCareerSave, serializeSoccerCareerSave } from './src/lib/soccerCareerSave';
      export const decode = parseSoccerCareerSave;
      export const encode = state => serializeSoccerCareerSave(state, 1);
      export const view = readPendingPlayedLeague;
      export const archive = readCareerPlayedLeagueView;
      export const offer = state => playedLeagueOffer(state, FALLBACK_CLUBS);
      function seeded(seed, run) {
        const oldRandom = Math.random, oldDate = Date.now;
        Math.random = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
        Date.now = () => Date.parse('2026-10-31T12:00:00Z');
        try { return run(); } finally { Math.random = oldRandom; Date.now = oldDate; }
      }
      export function matureCareer() {
        const clubs = FALLBACK_CLUBS;
        const stats = { pace: 76, shooting: 76, passing: 76, dribbling: 76, defending: 76, physical: 76, reflexes: 76 };
        const youth = seeded(2311597295, () => initCareer('Match Preparation Proof', 'England', 'LB', '2020s', stats,
          76, 2026, clubs, null, 88, null, null, 'Arsenal'));
        const offers = seeded(12309, () => advanceYouthYear(youth, clubs));
        const contract = offers.pendingOffers.find(offer => offer.club.name === 'Arsenal');
        const signed = seeded(12310, () => acceptOffer(offers, contract));
        let state = seeded(2950290756, () => advanceProSeason({ ...signed,
          playedLeaguePreparation: PLAYED_LEAGUE_PREPARATION_V3, playedLeagueBook: PLAYED_PREMIER_BOOK_V1,
          playedLeagueDepth: PLAYED_PREMIER_DEPTH_V2, playedLeagueScoring: PLAYED_PREMIER_SCORING_2026_V2,
          playedMatchArchive: { worldId: 'ab1d00d0914c4bc5b82a1891d8d877ce', events: [] },
        }, clubs, true, false, false, true));
        for (let step = 0; step < 45; step++) {
          const day = view(state);
          if (day.state === 'finished') break;
          const cue = day.preparation.current?.moment;
          const action = day.pending ? { kind: 'goal', id: day.pending.id, choice: 'fast' }
            : day.defensePending ? { kind: 'defense', id: day.defensePending.id, choice: 'fast' }
              : day.tiebreak ? { kind: 'tiebreak', id: day.tiebreak.id }
                : day.preparation.phase === 'moment' ? { kind: 'preparation-decision', id: cue.id,
                  choice: cue.situation === 'overlap' ? 'track-runner' : 'close-carrier' }
                  : day.preparation.phase === 'choose' && !day.preparation.canSkip ? { kind: 'prepare', choice: 'recover' }
                    : { kind: 'next-decision' };
          const { edition, rounds } = state.pendingPlayedLeague.ledger;
          const next = advancePlayedLeagueWithArchive(state, clubs, { edition, afterRound: rounds.length, action }, () => {
            throw new Error('The earlier season must keep its world identity.');
          });
          if (next === state) throw new Error('Fixture stopped at ' + JSON.stringify(action));
          state = next;
        }
        if (view(state).state !== 'finished') throw new Error('The archived season must finish.');
        const finished = seeded(19, () => advanceCareerPlayedLeague(state, clubs, { kind: 'finish' }));
        const chelsea = clubs.find(club => club.name === 'Chelsea');
        return repairCareer(decode(encode(acceptOffer(finished, { club: chelsea, contractYears: 3, wage: 33000, transferFee: 18 }))));
      }
    `,
    resolveDir: process.cwd(), loader: 'ts',
  },
  write: false, bundle: true, platform: 'node', format: 'esm', logLevel: 'warning',
});
const model = await import('data:text/javascript;base64,' + Buffer.from(bundle.outputFiles[0].text).toString('base64'));
const career = model.matureCareer();
const index = career.seasons.length - 1;
const earlier = model.archive(career.seasons[index]);
const oldFixture = earlier.rounds[5].matches.find(match => match.home === earlier.club || match.away === earlier.club);
assert.equal(career.currentClub, 'Chelsea');
assert.equal(earlier.club, 'Arsenal');
assert.equal(earlier.preparation.receipts.length, 38);
assert.equal(career.playedMatchArchive.events.length, 38);
assert.equal(model.offer(career).league, 'Premier League');
const raw = page => page.evaluate(name => localStorage.getItem(name), key);
const state = async page => model.decode(await raw(page));
const prepared = page => page.locator('[data-played-league-start-prepared]');
const named = (page, name) => page.getByRole('button', { name, exact: true });

async function command(page, locator) {
  const before = await raw(page);
  await locator.click();
  await page.waitForFunction(([name, previous]) => localStorage.getItem(name) !== previous, [key, before]);
  return state(page);
}

async function withCareer(browser, opening, run) {
  const context = await browser.newContext({ viewport: { width, height: 900 }, serviceWorkers: 'block' });
  try {
    await context.route('**/*', route => new URL(route.request().url()).origin === origin ? route.continue() : route.abort());
    await context.routeWebSocket('**/*', socket => socket.close());
    await context.addInitScript(({ site, key, initial }) => {
      if (location.origin !== site) return;
      localStorage.setItem('cookie-consent', 'essential');
      if (!localStorage.getItem(key)) localStorage.setItem(key, initial);
      window.seedCareerStart = () => {
        let seed = 1388345438;
        Math.random = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
        Date.now = () => Date.parse('2026-10-31T12:00:00Z');
      };
      const save = Storage.prototype.setItem;
      const proof = { blocked: false, refused: [], writes: 0 };
      window.laterPreparation = proof;
      Storage.prototype.setItem = function (name, bytes) {
        if (this !== localStorage || name !== key) return save.call(this, name, bytes);
        if (proof.blocked) {
          proof.refused.push(bytes);
          throw new DOMException('Proof quota refusal', 'QuotaExceededError');
        }
        save.call(this, name, bytes);
        proof.writes++;
      };
    }, { site: origin, key, initial: model.encode(opening) });
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.setDefaultTimeout(30000);
    await page.goto(url, { waitUntil: 'domcontentloaded' });
    await page.locator('[data-soccer-admitted]').waitFor({ state: 'attached' });
    await run(page);
    assert.deepEqual(errors, []);
  } finally {
    await context.close();
  }
}

const server = spawn(process.execPath, ['scripts/lib/hostLikeServer.mjs', 'dist', String(port)], { stdio: 'inherit', windowsHide: true });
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
  await withCareer(browser, { ...career, preferPlayedLeague: true }, async page => {
    await prepared(page).waitFor();
    await named(page, 'Play league').waitFor();
    await named(page, 'Fast season').waitFor();
    const before = await raw(page);
    await page.locator('[data-open-season-replays]').click();
    await page.locator(`[data-replay-row="${index}"]`).click();
    const archive = page.locator('[data-soccer-played-league="archive"]');
    await named(archive, 'Fixtures').click();
    await archive.locator('[data-played-league-round]').selectOption('6');
    await archive.locator(`[data-played-book-open="${oldFixture.id}"]`).click();
    await archive.locator('[data-played-league-preparation-receipt="6"]').waitFor();
    await named(archive, 'Back to career').click();
    assert.equal(await raw(page), before, 'Browsing the earlier Arsenal archive must not write.');
    await page.evaluate(() => { window.seedCareerStart(); window.laterPreparation.blocked = true; });
    await prepared(page).click();
    const retry = named(page, 'Retry save');
    await retry.waitFor();
    const refused = await page.evaluate(() => window.laterPreparation.refused);
    assert.equal(refused.length, 1);
    assert.equal(await raw(page), before, 'The refused opening must preserve the earlier bytes.');
    const writesBefore = await page.evaluate(() => {
      window.laterPreparation.blocked = false;
      return window.laterPreparation.writes;
    });
    await retry.click();
    await page.waitForFunction(([name, bytes]) => localStorage.getItem(name) === bytes, [key, refused[0]]);
    assert.equal(await page.evaluate(() => window.laterPreparation.writes), writesBefore + 1);
    const accepted = await state(page);
    assert.deepEqual(accepted.seasons, career.seasons);
    assert.deepEqual(accepted.playedMatchArchive, career.playedMatchArchive);
    if (control) {
      assert.equal(accepted.pendingPlayedLeague.ledger.preparation.eligible.length, 38);
      delete accepted.pendingPlayedLeague.ledger.preparation;
      await page.evaluate(([name, bytes]) => localStorage.setItem(name, bytes), [key, model.encode(accepted)]);
      assert.deepEqual((await state(page)).seasons, career.seasons);
      assert.equal(model.view(await state(page)), null);
      controlFired = true;
    }
    assert.equal((await state(page)).pendingPlayedLeague.ledger.preparation?.eligible.length, 38, proofText);
    const fresh = model.view(accepted);
    assert.equal(fresh.club, 'Chelsea');
    assert.equal(fresh.year, earlier.year + 1);
    assert.equal(fresh.roundsPlayed, 0);
    assert.equal(fresh.preparation.trust, 0);
    assert.equal(fresh.preparation.previousMinutes, 0);
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.locator('[data-played-league-preparation="choose"]').waitFor();
    assert.equal(await raw(page), refused[0]);
  });
  await withCareer(browser, career, async page => {
    await prepared(page).waitFor();
    await page.evaluate(() => window.seedCareerStart());
    const ordinary = await command(page, page.locator('[data-played-league-start]'));
    assert.equal(model.view(ordinary).roundsPlayed, 0);
    assert.equal(model.view(ordinary).preparation, undefined);
    assert.deepEqual(ordinary.seasons, career.seasons);
  });
  await withCareer(browser, { ...career, age: 29, overall: 74, peakOverall: 92, retirementSuggested: false }, async page => {
    await prepared(page).waitFor();
    await page.evaluate(() => window.seedCareerStart());
    const advice = await command(page, prepared(page));
    assert.equal(advice.phase, 'retirement_suggestion');
    assert.equal(advice.playedLeagueAfterRetirement, 'with-preparation');
    const paused = await raw(page);
    await page.reload({ waitUntil: 'domcontentloaded' });
    const keepPlaying = page.getByRole('button', { name: /Keep Playing/ });
    await keepPlaying.waitFor();
    assert.equal(await raw(page), paused);
    await page.evaluate(() => window.seedCareerStart());
    const resumed = await command(page, keepPlaying);
    assert.equal(resumed.age, 30);
    assert.equal(resumed.playedLeagueAfterRetirement, undefined);
    assert.equal(model.view(resumed).preparation.phase, 'choose');
    assert.equal(model.view(resumed).roundsPlayed, 0);
  });
  assert(!control, 'The removed preparation control must fail.');
  console.log(`PASS ${entry} at ${width}px. Chelsea opens with or without preparation, Arsenal's archive holds, one quota retry, retirement advice recovers.`);
} catch (error) {
  const fired = controlFired && error.message.startsWith(proofText);
  if (fired) console.error('CONTROL FIRED: the selected preparation was removed while earlier season bytes stayed exact.');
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
