// Run against the production build on PORT. Only the starting career is seeded.
// The site's own save handler must write the clock, calls and the league result.
import assert from 'node:assert/strict';
import { chromium } from '../lib/playwrightLoader.mjs';
import { bundleTransferBrief } from './careerTransferBriefKit.mjs';

const origin = 'http://127.0.0.1:' + Number(process.env.PORT || 4173);
const { value: { engine: cm, saves } } = await bundleTransferBrief();
const clubs = cm.FALLBACK_CLUBS;
function seeded(seed, run) {
  const random = Math.random, now = Date.now;
  Date.now = () => Date.parse('2026-10-31T12:00:00Z');
  Math.random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
  try { return run(); } finally { Date.now = now; Math.random = random; }
}

function opening() {
  const stats = { pace: 76, shooting: 76, passing: 76, dribbling: 76, defending: 76, physical: 76, reflexes: 76 };
  const youth = seeded(2311597295, () => cm.initCareer('Theo Brooks', 'England', 'CM', '2020s', stats, 76, 2026, clubs, null, 88, null, null, 'Arsenal'));
  const offers = seeded(12309, () => cm.advanceYouthYear(youth, clubs));
  const signed = seeded(12310, () => cm.acceptOffer(offers, offers.pendingOffers.find(offer => offer.club.name === 'Arsenal')));
  Object.assign(signed, { playedLeagueBook: 'premier-league-match-book-v1', playedLeagueDepth: 'premier-league-squad-depth-v2',
    playedLeagueScoring: 'played-premier-league-scoring-2026-v2', playedPremierStrength: 'played-premier-club-strength-2026-v1' });
  let c = seeded(1388345438, () => cm.advanceProSeason(signed, clubs, true, false, false, true));
  for (let index = 0; index < 30; index++) {
    const fixture = cm.readPendingPlayedLeague(c)?.nextOwn?.id;
    assert.ok(fixture);
    const kicked = cm.advanceCareerPlayedLeague(c, clubs, { kind: 'kickoff', fixture });
    const match = cm.readPendingPlayedLeague(kicked)?.live;
    if (match?.appearance?.onAt === 1 && match.appearance.offAt === 91 && match.stop?.kind === 'duel') {
      const raw = saves.serializeSoccerCareerSave(c, 1);
      assert(saves.isSoccerCareerSave(saves.parseSoccerCareerSave(raw)));
      return { raw, fixture, index };
    }
    c = cm.advanceCareerPlayedLeague(c, clubs, { kind: 'round' });
  }
  throw Error('The midfielder never started');
}
const { raw, fixture, index } = opening();
console.log('Opening in round', index + 1, fixture);
const browser = await chromium.launch({ timeout: 150000 });
try {
  for (const width of [320, 360, 1366]) {
    const touch = width < 400;
    const context = await browser.newContext({ viewport: { width, height: 860 }, hasTouch: touch,
      reducedMotion: touch ? 'reduce' : 'no-preference', serviceWorkers: 'block' });
    await context.route('**/*', route => route.request().method() === 'GET' && new URL(route.request().url()).origin === origin
      ? route.continue() : route.abort());
    await context.addInitScript(save => {
      if (localStorage.getItem('fixture')) return;
      localStorage.setItem('fixture', 'yes');
      localStorage.setItem('cookie-consent', 'essential');
      localStorage.setItem('seasonCentre:help', '1');
      localStorage.setItem('soccerCareerSave', save);
    }, raw);
    const page = await context.newPage();
    page.setDefaultTimeout(90000);
    const errors = [];
    page.on('pageerror', e => errors.push(String(e)));
    const press = async el => {
      await el.waitFor();
      await el.evaluate(node => node.scrollIntoView({ block: 'center', behavior: 'instant' }));
      if (touch) await el.tap(); else await el.press('Enter');
    };
    const read = async () => saves.parseSoccerCareerSave(await page.evaluate(() => localStorage.getItem('soccerCareerSave')));
    const clock = page.locator('[data-live-minute]');
    const duel = clock.locator('[data-live-duel]');
    const button = name => page.getByRole('button', { name, exact: true });
    const resume = async () => {
      await page.goto(origin + '/soccer-career?view=saves', { waitUntil: 'domcontentloaded' });
      await press(page.getByRole('link', { name: 'Resume slot 1' }));
      await page.locator('[data-soccer-admitted]').waitFor({ state: 'attached' });
    };
    const inspect = async name => {
      await clock.evaluate(node => node.scrollIntoView({ block: 'center', behavior: 'instant' }));
      assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
      assert(await clock.evaluate(node => node.scrollWidth <= node.clientWidth + 1 &&
        [...node.querySelectorAll('button')].every(b => b.offsetWidth >= 44 && b.offsetHeight >= 44)));
      if (process.env.SHOTS) await page.screenshot({ path: process.env.SHOTS + '/live-' + name + '-' + width + '.png', animations: 'disabled' });
    };
    const waitSaved = async (calls, count = index) => {
      // Large saves compress the entire career, including the active match.
      const deadline = Date.now() + 60000;
      do {
        const ledger = (await read()).pendingPlayedLeague?.ledger;
        if (ledger?.rounds.length === count && ledger.inPlay?.calls.length === calls) return;
        await new Promise(resolve => setTimeout(resolve, 150));
      } while (Date.now() < deadline);
      throw Error('The expected matchday or decision was not saved');
    };
    try {
      await resume();
      await press(page.locator('[data-live-kickoff]'));
      await waitSaved(0);
      await press(button('Pause'));
      const at = await clock.getAttribute('data-live-minute');
      await press(button('Match speed 1×'));
      assert.equal(await clock.getAttribute('data-live-minute'), at);
      await press(button('Resume'));
      await duel.waitFor();
      const held = await read();
      const live = cm.readPendingPlayedLeague(held).live;
      assert.equal(live.fixture, fixture);
      assert.equal(await clock.getAttribute('data-live-minute'), String(live.stop.minute));
      await inspect('decision');
      if (width === 360) {
        await page.evaluate(() => {
          const writer = Storage.prototype.setItem;
          window.restoreWrites = () => { Storage.prototype.setItem = writer; };
          Storage.prototype.setItem = function(k, v) {
            if (k === 'soccerCareerSave') throw new DOMException('Storage full', 'QuotaExceededError');
            writer.call(this, k, v);
          };
        });
      }
      await press(duel.locator('[data-live-call="support"]'));
      if (width === 360) {
        const retry = button('Retry save');
        await retry.waitFor();
        assert(await retry.evaluate(node => document.activeElement === node));
        assert.deepEqual(await read(), held);
        await page.evaluate(() => window.restoreWrites());
        await press(retry);
      }
      await waitSaved(1);
      await resume();
      await clock.waitFor();
      assert((await page.getByRole('region', { name: /live match$/ }).count()) === 1);
      assert.ok(Number(await clock.getAttribute('data-live-minute')) >= live.stop.minute);
      assert.equal((await read()).pendingPlayedLeague.ledger.rounds.length, index);
      await press(button('Start second half'));
      await duel.waitFor();
      await inspect('second');
      await press(duel.locator('[data-live-call="commit"]'));
      await waitSaved(2);
      const score = cm.readPendingPlayedLeague(await read()).live;
      assert.equal(score.stop, null);
      await button('Confirm result').waitFor();
      assert.equal(await clock.getAttribute('data-live-minute'), '90');
      const rating = await clock.locator('[data-live-rating]').textContent();
      const goals = side => score.goals.filter(g => g.side === side).length;
      assert.equal(await clock.locator('[data-live-score]').textContent(), [goals('home'), goals('away')].join('–'));
      await inspect('full');
      await press(button('Confirm result'));
      await waitSaved(undefined, index + 1);
      const done = await read();
      assert(!done.pendingPlayedLeague.ledger.inPlay);
      const stored = done.pendingPlayedLeague.ledger.rounds.at(-1);
      assert.deepEqual(stored.goals, score.goals);
      assert.deepEqual(stored.liveCalls, ['support', 'commit']);
      await resume();
      const summary = page.locator('[data-matchday-rating] summary');
      await summary.waitFor();
      assert.ok((await summary.innerText()).includes(rating));
      await press(summary);
      assert.match(await page.locator('[data-matchday-rating]').innerText(), /Good read|Better option/);
      await press(button('Fixtures'));
      await press(page.locator('[data-played-book-open="' + fixture + '"]'));
      await summary.waitFor();
      assert.ok((await summary.innerText()).includes(rating));
      assert.deepEqual((await read()).pendingPlayedLeague.ledger, done.pendingPlayedLeague.ledger);
      assert.deepEqual(errors, []);
      console.log(width, 'saved twice, resumed,', goals('home'), goals('away'), 'rating', rating, 'matches both reports');
    } catch (error) {
      console.error(width, errors, (await page.locator('body').innerText()).slice(0, 1250));
      if (process.env.SHOTS) await page.screenshot({ path: process.env.SHOTS + '/live-error-' + width + '.png' });
      throw error;
    } finally { await context.close(); }
  }
} finally { await browser.close(); }
