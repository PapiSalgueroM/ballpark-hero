// Run against a local production build. The browser can only GET local assets.
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { chromium } from '../lib/playwrightLoader.mjs';
import { bundleTransferBrief } from './careerTransferBriefKit.mjs';

const origin = 'http://127.0.0.1:' + Number(process.env.PORT || 4173);
const { value: { engine, saves } } = await bundleTransferBrief();
const clubs = engine.FALLBACK_CLUBS;
const club = clubs.find(team => team.name === 'Bayern Munich');

function opening() {
  const random = Math.random;
  const clock = Date.now;
  try {
    let seed = 123;
    Math.random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
    Date.now = () => 1793000000000;
    const skills = { pace: 92, shooting: 92, passing: 92, defending: 92, physical: 92, reflexes: 92, dribbling: 92 };
    const initial = engine.initCareer('Ari Sommer', 'Germany', 'ST', '2020s', skills, 92, 2026, clubs, null, 95);
    const signed = engine.acceptOffer(initial, { club, contractYears: 5, wage: 300000, transferFee: 0 });
    // A simulated qualification with a decisive kick under the same input.
    return { ...signed, phase: 'playing', age: 23, rival: null, competitiveAwards: true,
      germanSupercupQualification: {
        version: 1, competition: 'german-supercup', status: 'ready', qualifyingYear: 2026, eventYear: 2027, seed: 12,
        leagueWinner: club.name, cupWinner: 'Dortmund',
        entrants: [{ club: club.name, via: 'league-winner' }, { club: 'Dortmund', via: 'dfb-pokal-winner' }],
        proof: { league: { kind: 'league-world-close', year: 2026 }, cup: { kind: 'phone-world', year: 2026 } },
      } };
  } finally { Math.random = random; Date.now = clock; }
}

const browser = await chromium.launch({ timeout: 180000 });
try {
  for (const width of [360, 1366]) {
    const touch = width < 400;
    const start = opening();
    const context = await browser.newContext({ viewport: { width, height: 860 }, hasTouch: touch, serviceWorkers: 'block',
      reducedMotion: 'reduce', storageState: { cookies: [], origins: [{ origin, localStorage: [
        { name: 'cookie-consent', value: 'essential' }, { name: 'seasonCentre:help', value: '1' },
        { name: 'soccerCareerSave', value: saves.serializeSoccerCareerSave(start, 1) },
      ] }] } });
    await context.route('**/*', route => new URL(route.request().url()).origin === origin && route.request().method() === 'GET'
      ? route.continue() : route.abort());
    const page = await context.newPage();
    page.setDefaultTimeout(60000);
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    const click = el => touch ? el.tap() : el.press('Enter');
    const button = name => page.getByRole('button', { name, exact: typeof name === 'string' }).first();
    const read = async () => saves.parseSoccerCareerSave(await page.evaluate(() => localStorage.getItem('soccerCareerSave')));
    const shot = async label => {
      if (process.env.SHOTS) await page.screenshot({ path: join(process.env.SHOTS, 'shootout-' + label + '-' + width + '.png') });
    };
    const fit = async region => {
      assert(await region.evaluate(node => node.clientWidth >= node.scrollWidth - 1 &&
        [...node.querySelectorAll('button')].every(b => b.clientHeight >= 41 && b.scrollWidth <= b.clientWidth + 1)));
    };
    try {
      await page.goto(origin + '/soccer-career', { waitUntil: 'domcontentloaded' });
      await click(button('Play the Supercup'));
      const decision = page.locator('[data-soccer-shield-kick="ready"]');
      await decision.waitFor();
      await decision.scrollIntoViewIfNeeded();
      const pending = await read();
      assert.equal(pending.phase, 'shield_kick');
      assert.equal(pending.seasons.length, start.seasons.length);
      await page.reload({ waitUntil: 'domcontentloaded' });
      await decision.waitFor();
      assert.deepEqual((await read()).pendingShieldKick, pending.pendingShieldKick);
      assert.equal(await button('Take the kick').isDisabled(), true);
      await click(button(touch ? 'Aim left' : 'Aim right'));
      await fit(decision);
      await shot('aim');
      await click(button('Take the kick'));
      await decision.waitFor({ state: 'detached' });
      const resolved = await read();
      assert.equal(resolved.seasons.length, start.seasons.length + 1);
      assert(!resolved.pendingShieldKick);
      const match = resolved.seasons.at(-1).germanSupercup;
      assert.equal(match.playerKick.scored, touch);
      assert.deepEqual(match.score, [1, 1]);
      assert.deepEqual(match.penalties, touch ? [5, 3] : [7, 8]);
      assert.equal(engine.getCareerTotals(resolved.seasons).germanSupercups, touch ? 1 : 0);
      console.log(width, 'saved and resumed fifth kick, settled once', match.playerKick.direction, match.penalties);
      // Reopen the recorded season from the career history. Only dismiss
      // the annual prompts in this disposable copy, retaining the exact row.
      const history = { ...resolved, phase: 'playing', pendingBallonDor: null, pendingSummary: null, pendingNews: [], pendingEvents: [], pendingOffers: [] };
      await page.evaluate(raw => localStorage.setItem('soccerCareerSave', raw), saves.serializeSoccerCareerSave(history, 1));
      await page.reload({ waitUntil: 'domcontentloaded' });
      await click(button(/Season replays/i));
      const held = await read();
      assert.deepEqual(held.seasons.at(-1), resolved.seasons.at(-1));
      await click(page.locator('[data-replay-row]').first());
      await click(page.locator('[data-centre-competition="german-supercup"]').first());
      await click(page.locator('[data-centre-cup-open="0"]'));
      await click(button('Replay shootout'));
      assert(await page.getByText('You scored 0 in 90 minutes', { exact: true }).isVisible());
      const log = page.getByRole('region', { name: 'Penalty shootout' });
      for (let n = 0; n < 9; n++) await click(button('Next kick'));
      assert((await log.innerText()).includes(touch ? 'You scored' : 'You missed'));
      await click(button('Previous kick'));
      assert(!(await log.innerText()).includes('You aimed'));
      await click(button('Show all kicks'));
      assert((await log.innerText()).includes(match.winner + ' won on penalties'));
      if (!touch) assert((await log.innerText()).includes('Sudden death'));
      await fit(log);
      await log.evaluate(el => el.scrollIntoView({ block: 'center' }));
      await shot('review');
      await click(button('Replay again'));
      await click(button('Close shootout replay'));
      assert.deepEqual(await read(), held);
      assert.deepEqual(errors, []);
      console.log(width, 'shootout replay, rewind, jump to result and restart kept the full career');
    } catch (error) {
      await shot('error');
      console.error(width, errors, (await page.locator('body').innerText()).slice(0, 350));
      throw error;
    } finally { await context.close(); }
  }
} finally { await browser.close(); }
