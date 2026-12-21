// Start on the last weekend of a real simulated 46-match Championship
// campaign. The page makes every decision and write from that point.
import assert from 'node:assert/strict';
import { chromium } from '../lib/playwrightLoader.mjs';
import { bundleTransferBrief } from './careerTransferBriefKit.mjs';

const origin = 'http://127.0.0.1:' + Number(process.env.PORT || 4173);
const { value: { engine, saves, world } } = await bundleTransferBrief();
const clubs = engine.FALLBACK_CLUBS;
const club = 'Middlesbrough';
function seeded(seed, run) {
  const random = Math.random, now = Date.now;
  Date.now = () => Date.parse('2026-10-31T12:00:00Z');
  Math.random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
  try { return run(); } finally { Date.now = now; Math.random = random; }
}

function opening(index) {
  const stats = { pace: 76, shooting: 76, passing: 76, dribbling: 76, defending: 76, physical: 76, reflexes: 76 };
  const youth = seeded(2311597295, () => engine.initCareer('Alex ' + index, 'England', 'CM', '2020s', stats, 76, 2026, clubs, null, 88, null, null, club));
  const offers = seeded(12309, () => engine.advanceYouthYear(youth, clubs));
  const pro = seeded(12310, () => engine.acceptOffer(offers, offers.pendingOffers.find(offer => offer.club.name === club)));
  Object.assign(pro, { championshipPromotionRules: 'championship-promotion-2026-27-v1',
    playedLeagueBook: 'premier-league-match-book-v1', playedLeagueDepth: 'premier-league-squad-depth-v2',
    playedLeagueScoring: 'played-premier-league-scoring-2026-v2', playedPremierStrength: 'played-premier-club-strength-2026-v1' });
  let c = seeded(1388345438, () => engine.advanceProSeason(pro, clubs, true, false, false, true));
  assert.equal(engine.readPendingPlayedLeague(c)?.league, 'Championship');
  for (let round = 1; round < 46; round++) {
    c = engine.advanceCareerPlayedLeague(c, clubs, { kind: 'round' });
    const shot = c.pendingPlayedLeague.ledger.pending;
    if (shot) c = engine.advanceCareerPlayedLeague(c, clubs, { kind: 'goal', id: shot.id, choice: 'fast' });
  }
  assert.equal(c.pendingPlayedLeague.ledger.rounds.length, 45);
  return saves.serializeSoccerCareerSave(c, 1);
}

const browser = await chromium.launch({ timeout: 150000 });
try {
  for (const [width, index, place, up] of [[320, 27, 4, true], [360, 11, 4, false], [1366, 6, 2, true]]) {
    const touch = width < 400;
    const context = await browser.newContext({ viewport: { width, height: 860 }, hasTouch: touch,
      serviceWorkers: 'block', reducedMotion: 'reduce' });
    await context.route('**/*', route => route.request().method() === 'GET' && new URL(route.request().url()).origin === origin
      ? route.continue() : route.abort());
    await context.addInitScript(raw => {
      if (localStorage.getItem('fixture')) return;
      localStorage.setItem('fixture', '1');
      localStorage.setItem('cookie-consent', 'essential');
      localStorage.setItem('seasonCentre:help', '1');
      localStorage.setItem('soccerCareerSave', raw);
    }, opening(index));
    const page = await context.newPage();
    page.setDefaultTimeout(90000);
    const errors = [];
    page.on('pageerror', e => errors.push(String(e)));
    const read = async () => saves.parseSoccerCareerSave(await page.evaluate(() => localStorage.getItem('soccerCareerSave')));
    const press = async el => {
      await el.waitFor();
      await el.evaluate(node => node.scrollIntoView({ block: 'center', behavior: 'instant' }));
      if (touch) await el.tap(); else await el.press('Enter');
    };
    const resume = async () => {
      await page.goto(origin + '/soccer-career?view=saves', { waitUntil: 'domcontentloaded' });
      await press(page.getByRole('link', { name: 'Resume slot 1' }));
      await page.locator('[data-soccer-admitted]').waitFor({ state: 'attached' });
    };
    const inspect = async (region, label) => {
      await region.waitFor();
      await region.evaluate(node => node.scrollIntoView({ block: 'center', behavior: 'instant' }));
      assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
      assert(await region.evaluate(node => node.scrollWidth <= node.clientWidth + 1));
      if (label === 'race' || label === 'live' || label === 'place') {
        const box = label === 'live' ? '[data-live-score]' : '[data-played-league-score] > div > span:nth-child(2)';
        // Check each name against its own score on both sides of the fixture.
        const geometry = await page.locator(box).evaluate(node => {
          const centre = el => {
            const rect = el.getBoundingClientRect();
            return rect.y + rect.height / 2;
          };
          return [node.previousElementSibling, node.nextElementSibling].map((name, i) => ({
            rows: name.getBoundingClientRect().height / parseFloat(getComputedStyle(name).lineHeight),
            offset: Math.abs(centre(name) - centre(node.children[i * 2])),
          }));
        });
        assert(geometry.every(entry => entry.rows < 1.1 && entry.offset < 5), JSON.stringify(geometry));
      }
      if (process.env.SHOTS) await page.screenshot({ path: process.env.SHOTS + '/championship-' + label + '-' + width + '.png', animations: 'disabled' });
    };
    try {
      await resume();
      await inspect(page.getByRole('region', { name: 'Promotion race' }), 'race');
      await press(page.locator('[data-live-kickoff]'));
      await inspect(page.locator('[data-live-minute]'), 'live');
      const action = page.locator('[data-live-minute]').getByRole('button', { name: /^(Let it play|Start second half|Confirm result)$/ });
      for (let call = 0; call < 5; call++) {
        await action.waitFor();
        const done = (await action.innerText()) === 'Confirm result';
        await press(action);
        if (done) break;
      }
      for (let i = 0; i < 5; i++) {
        const stop = page.locator('[data-played-league-tiebreak], [data-championship-finish]');
        await stop.waitFor();
        if (await stop.getAttribute('data-championship-finish') !== null) break;
        await press(stop);
      }
      await inspect(page.locator('[data-championship-finish]'), 'place');
      const final = engine.readPendingPlayedLeague(await read());
      assert.equal(final.ownPlace, place);
      assert.equal(final.roundsPlayed, 46);
      await press(page.getByRole('button', { name: 'Fixtures', exact: true }));
      const own = page.locator('[data-played-league-fixture]').filter({ hasText: club });
      await inspect(own, 'fixture');
      assert(await own.evaluate(row => [...row.firstElementChild.children].filter((_, i) => i !== 1).every(el =>
        el.getBoundingClientRect().height <= parseFloat(getComputedStyle(el).lineHeight) + 1)));
      await press(page.getByRole('button', { name: 'Matchday', exact: true }));
      await press(page.locator('[data-played-league-finish]'));
      await press(page.getByRole('button', { name: /Continue to Season Summary/ }));
      const outcome = page.locator('[data-championship-promotion-outcome]');
      await inspect(outcome, 'promotion');
      const status = await outcome.innerText();
      assert(status.includes(place === 2 ? 'automatic promotion' : up ? 'won promotion' : 'lost in'));
      const done = await read();
      const row = done.seasons.at(-1);
      assert.equal(row.leagueFinish, place);
      const bracket = world.readChampionshipPromotion(row);
      assert.deepEqual(bracket.automatic, final.table.slice(0, 2).map(team => team.club));
      assert.deepEqual(bracket.seeds, final.table.slice(2, 8).map(team => team.club));
      assert.equal(done.leagueWorld.leagues['Premier League'].includes(club), up);
      await resume();
      await outcome.waitFor();
      assert.equal(await outcome.innerText(), status);
      await press(page.locator('[data-championship-bracket] summary'));
      assert.equal(await page.locator('[data-championship-match]').count(), 7);
      await inspect(page.locator('[data-championship-bracket]'), 'bracket');
      const split = await page.locator('[data-championship-score]').evaluateAll(scores => scores.flatMap(score =>
        [score.previousElementSibling, score.nextElementSibling].filter(el => {
          const range = document.createRange();
          return el.innerText.split(/\s+/).some(word => {
            const start = el.textContent.indexOf(word);
            range.setStart(el.firstChild, start);
            range.setEnd(el.firstChild, start + word.length);
            return range.getClientRects().length > 1;
          });
        }).map(el => el.textContent)));
      assert.deepEqual(split, []);
      assert.deepEqual((await read()).leagueWorld, done.leagueWorld);
      assert.deepEqual(errors, []);
      console.log(width, place, status, 'all seven matches retained');
    } catch (error) {
      console.error(width, errors, (await page.locator('body').innerText()).slice(0, 960));
      if (process.env.SHOTS) await page.screenshot({ path: process.env.SHOTS + '/championship-error-' + width + '.png' });
      throw error;
    } finally { await context.close(); }
  }
} finally { await browser.close(); }
