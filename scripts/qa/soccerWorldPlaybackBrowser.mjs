// Serve a local Vite production build on PORT. The test profile owns all saves.
import assert from 'node:assert/strict';
import { playDomesticFinals } from './soccerDomesticFinalBrowser.mjs';
import { chromium } from '../lib/playwrightLoader.mjs';
import { bundleTransferBrief } from './careerTransferBriefKit.mjs';

const origin = 'http://127.0.0.1:' + Number(process.env.PORT || 4173);
const { value: { engine, saves } } = await bundleTransferBrief();
const clubs = engine.FALLBACK_CLUBS;
function seeded(seed, run) {
  const random = Math.random, now = Date.now;
  Date.now = () => Date.parse('2026-10-31T12:00:00Z');
  Math.random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
  try { return run(); } finally { Date.now = now; Math.random = random; }
}

function sign(club, country) {
  const stats = { pace: 76, shooting: 76, passing: 76, dribbling: 76, defending: 76, physical: 76, reflexes: 76 };
  const youth = seeded(2311597295, () => engine.initCareer('Alex', country, 'CM', '2020s', stats, 76, 2026, clubs, null, 88, null, null, club));
  const offers = seeded(12309, () => engine.advanceYouthYear(youth, clubs));
  return seeded(12310, () => engine.acceptOffer(offers, offers.pendingOffers.find(o => o.club.name === club)));
}

function liveStart(club, country) {
  const signed = sign(club, country);
  let career = seeded(1388345438, () => engine.advanceProSeason(signed, clubs, true, false, false, true));
  for (let i = 0; i < 26; i++) {
    const upcoming = engine.readPendingPlayedLeague(career);
    const fixture = upcoming.nextOwn.id;
    const opened = engine.advanceCareerPlayedLeague(career, clubs, { kind: 'kickoff', fixture });
    const { live } = engine.readPendingPlayedLeague(opened);
    if (live.appearance?.onAt === 1 && live.appearance.offAt === 91 && live.stop?.kind === 'duel') return career;
    career = engine.advanceCareerPlayedLeague(career, clubs, { kind: 'round' });
  }
  throw Error('No complete start for ' + club);
}

function recordedCupStart() {
  const signed = sign('Arsenal', 'England');
  for (let i = 0; i < 20; i++) {
    const career = seeded(1388345438 + i, () => engine.advanceProSeason(structuredClone(signed), clubs, true));
    const run = career.seasons.at(-1)?.cupRun;
    if (!run?.opening || run.moments?.ties[0]?.stage !== 'early') continue;
    // Keep the actual playing season and the engine's own draw.
    return { ...career, phase: 'playing', pendingBallonDor: null, pendingSummary: null, pendingNews: [], pendingEvents: [], pendingOffers: [] };
  }
  throw Error('No recorded Arsenal opener');
}

function cupStart() {
  const signed = sign('Arsenal', 'England');
  const career = seeded(1388345438, () => engine.advanceProSeason(signed, clubs, true));
  // Synthetic domestic final. Reuse the real complete playing year and save
  // codec, changing only the cup fixture and dismissing end-of-year prompts.
  const row = career.seasons.at(-1);
  row.domesticCup = true;
  row.cupRun = { cup: 'FA Cup', stages: [
    { stage: 'early', won: true },
    { stage: 'QF', opp: 'Chelsea', won: true, for: 2, against: 1, home: false },
    { stage: 'SF', opp: 'Liverpool', won: true, for: 1, against: 0 },
    { stage: 'F', opp: 'Newcastle', won: true },
  ], final: { for: 1, against: 1, legs: 1, decidedBy: 'penalties', pensFor: 5, pensAgainst: 4 } };
  return { ...career, phase: 'playing', pendingBallonDor: null, pendingSummary: null, pendingNews: [], pendingEvents: [], pendingOffers: [] };
}

const browser = await chromium.launch({ timeout: 150000 });
async function verify(width, career, task) {
  const touch = width < 500;
  const context = await browser.newContext({ viewport: { width, height: 840 }, hasTouch: touch,
    reducedMotion: 'reduce', serviceWorkers: 'block', storageState: { cookies: [], origins: [{ origin, localStorage: [
      { name: 'cookie-consent', value: 'essential' }, { name: 'seasonCentre:help', value: '1' },
      { name: 'soccerCareerSave', value: saves.serializeSoccerCareerSave(career, 1) },
    ] }] } });
  await context.route('**/*', route => route.request().method() === 'GET' && new URL(route.request().url()).origin === origin
    ? route.continue() : route.abort());
  const page = await context.newPage();
  page.setDefaultTimeout(30000);
  const errors = [];
  page.on('pageerror', error => errors.push(String(error)));
  const press = async node => {
    await node.waitFor();
    await node.evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
    if (touch) await node.tap(); else await node.press('Enter');
  };
  const button = name => page.getByRole('button', { name, exact: typeof name === 'string' });
  const resume = async () => {
    await page.goto(origin + '/soccer-career?view=saves', { waitUntil: 'domcontentloaded' });
    await press(page.getByRole('link', { name: 'Resume slot 1' }));
    await page.locator('[data-soccer-admitted]').waitFor({ state: 'attached' });
  };
  const raw = () => page.evaluate(() => localStorage.getItem('soccerCareerSave'));
  const read = async () => saves.parseSoccerCareerSave(await raw());
  const inspect = async (node, name) => {
    await node.waitFor();
    await node.evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'Page overflow');
    assert(await node.evaluate(el => el.scrollWidth <= el.clientWidth + 1 && [...el.querySelectorAll('button')]
      .every(b => b.offsetWidth >= 44 && b.offsetHeight >= 44)), name + ' layout');
    if (process.env.SHOTS) await page.screenshot({ path: process.env.SHOTS + '/' + name + '-' + width + '.png', animations: 'disabled' });
  };
  try {
    await resume();
    await task({ press, button, page, resume, raw, read, inspect });
    assert.deepEqual(errors, []);
  } catch (error) {
    console.error(width, errors, (await page.locator('body').innerText()).slice(-450));
    throw error;
  } finally { await context.close(); }
}

try {
  await playDomesticFinals({ engine, verify, sign, seeded, assert });
  for (const [width, club, country] of [[320, 'Bayern Munich', 'Germany'], [390, 'Real Oviedo', 'Spain'],
    [1366, 'PSG', 'France'], [360, 'Cremonese', 'Italy']]) {
    const career = liveStart(club, country);
    const initial = engine.readPendingPlayedLeague(career);
    await verify(width, career, async ({ press, button, page, resume, raw, read, inspect }) => {
      await press(page.locator('[data-live-kickoff]'));
      const clock = page.locator('[data-live-minute]');
      await press(clock.locator('[data-live-call="support"]'));
      await button('Start second half').waitFor();
      const held = await read();
      const first = engine.readPendingPlayedLeague(held);
      assert.equal(first.live.fixture, initial.nextOwn.id);
      assert.equal(held.pendingPlayedLeague.ledger.inPlay.calls.length, 1);
      await resume();
      await press(button('Start second half'));
      await press(clock.locator('[data-live-call="commit"]'));
      await press(button('Confirm result'));
      const race = page.getByRole('region', { name: 'League race' });
      await inspect(race, 'race');
      const final = engine.readPendingPlayedLeague(await read());
      assert.equal(final.roundsPlayed, initial.roundsPlayed + 1);
      assert.equal(final.league, initial.league);
      assert.ok((await race.innerText()).includes((initial.totalRounds - final.roundsPlayed) + ' matches left'));
      const saved = await raw();
      await press(button('Table'));
      const table = page.locator('[data-played-league-table]');
      await table.waitFor();
      assert.equal(await table.locator('tbody tr').count(), initial.table.length);
      assert.equal(await raw(), saved);
      console.log(width, final.league, 'resumed and settled', initial.nextOwn.id, final.roundsPlayed, 'of', final.totalRounds);
    });
  }
  for (const width of [320, 1366]) {
    const recorded = recordedCupStart();
    await verify(width, recorded, async ({ press, button, page, raw, inspect, resume }) => {
      const run = recorded.seasons.at(-1).cupRun;
      const first = run.moments.ties[0];
      const panel = page.getByRole('region', { name: 'Cup replay' });
      const start = async () => {
        await press(button(/Season replays/i));
        await press(page.locator('[data-replay-row]').first());
        await press(page.locator('[data-centre-competition="domestic"]').first());
        await press(page.locator('[data-centre-cup-open="0"]'));
        await press(button('Replay cup tie'));
        await panel.getByText('Kickoff', { exact: true }).waitFor();
      };
      await start();
      const saved = await raw();
      await press(button('Next moment'));
      assert.ok((await panel.innerText()).includes(first.shots[0][0] + '′'));
      await inspect(panel, 'opening-shot');
      await press(button('Skip to end'));
      const result = run.opening.for + '-' + run.opening.against;
      assert.ok((await panel.innerText()).includes(result));
      assert.match(await panel.innerText(), /Shots .*On target/);
      await inspect(panel, 'opening-full-time');
      assert.equal(await raw(), saved);
      await resume();
      await start();
      await press(button('Skip to end'));
      assert.ok((await panel.innerText()).includes(result));
      assert.equal(await raw(), saved);
      console.log(width, 'Arsenal', run.opening.opp, result, first.shots.length, 'recorded shots, replay and reload passed');
    });
    await verify(width, cupStart(), async ({ press, button, page, raw, inspect }) => {
      await press(button(/Season replays/i));
      await press(page.locator('[data-replay-row]').first());
      await press(page.locator('[data-centre-competition="domestic"]').first());
      await press(page.locator('[data-centre-cup-open="3"]'));
      const saved = await raw();
      await press(button('Replay cup tie'));
      const panel = page.getByRole('region', { name: 'Cup replay' });
      assert.match(await panel.innerText(), /1-1/);
      await press(button('Next moment'));
      await inspect(panel, 'cup');
      assert.match(await panel.innerText(), /5-4/);
      await press(button('Previous moment'));
      assert.match(await panel.innerText(), /1-1/);
      await press(button('Close cup replay'));
      assert.equal(await page.locator('[data-centre-cup-score]').textContent(), '1-1');
      assert.equal(await raw(), saved);
      console.log(width, 'FA Cup playback and original save passed');
    });
  }
} finally { await browser.close(); }
