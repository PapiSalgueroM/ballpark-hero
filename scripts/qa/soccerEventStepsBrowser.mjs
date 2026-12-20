// Local production replay using a disposable season. No application writes leave the browser.
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { chromium } from '../lib/playwrightLoader.mjs';
import { bundleTransferBrief } from './careerTransferBriefKit.mjs';

const origin = 'http://127.0.0.1:' + Number(process.env.PORT || 4173);
const { value: { engine, saves } } = await bundleTransferBrief();
const skills = { pace: 92, shooting: 92, passing: 92, dribbling: 92, defending: 92, physical: 92, reflexes: 92 };
function makeCareer() {
  const initial = engine.initCareer('Taylor River', 'Brazil', 'ST', '2020s', skills, 92, 2023, engine.FALLBACK_CLUBS, null, 95);
  const club = engine.FALLBACK_CLUBS.find(c => c.name === 'Real Madrid');
  const signed = engine.acceptOffer(initial, { club, contractYears: 5, wage: 300000, transferFee: 0 });
  const season = engine.advanceProSeason({ ...signed, age: 26, phase: 'playing', rival: null, competitiveAwards: true }, engine.FALLBACK_CLUBS);
  return { ...season, phase: 'playing', pendingBallonDor: null, pendingSummary: null, pendingEvents: [], pendingOffers: [], pendingNews: [], rival: null };
}
const random = Math.random;
let raw;
try {
  Math.random = () => 0.65;
  raw = saves.serializeSoccerCareerSave(makeCareer(), 1);
} finally { Math.random = random; }

const browser = await chromium.launch({ timeout: 180000 });
try {
  for (const width of [320, 1366]) {
    const touch = width < 400;
    const context = await browser.newContext({
      viewport: { width, height: touch ? 690 : 840 }, hasTouch: touch,
      reducedMotion: touch ? 'reduce' : 'no-preference', serviceWorkers: 'block',
      storageState: { cookies: [], origins: [{ origin, localStorage: [
        { name: 'cookie-consent', value: 'essential' }, { name: 'seasonCentre:help', value: '1' },
        { name: 'soccerCareerSave', value: raw },
      ] }] },
    });
    try {
      await context.route('**/*', r => new URL(r.request().url()).origin === origin && r.request().method() === 'GET'
        ? r.continue() : r.abort());
      const page = await context.newPage();
      page.setDefaultTimeout(90000);
      const errors = [];
      page.on('pageerror', e => errors.push(e.message));
      const click = el => touch ? el.tap() : el.click();
      const button = name => page.getByRole('button', { name, exact: typeof name === 'string' }).first();
      const step = () => click(button('Next event'));
      const clock = page.locator('[data-match-clock]').first();
      const read = () => page.evaluate(() => localStorage.getItem('soccerCareerSave'));
      const minute = async () => Number(await clock.getAttribute('data-minute'));
      const fit = async label => {
        const issues = await page.locator('[data-season-centre]').first().evaluate(el => {
          const bad = [];
          if (el.scrollWidth > el.clientWidth + 1) bad.push('centre');
          for (const child of el.querySelectorAll('[data-soccer-grade], [data-soccer-grade] dt, [data-centre-bar] button, [data-centre-bar]')) {
            if (!child.clientWidth) continue;
            if (child.scrollWidth > child.clientWidth + 1) bad.push('width ' + child.textContent);
            if (child.tagName === 'BUTTON' && child.getBoundingClientRect().height < 43.5) bad.push('target ' + child.textContent);
          }
          return bad;
        });
        if (process.env.SHOTS) await page.screenshot({ path: join(process.env.SHOTS, 'feed-' + width + '-' + label + '.png') });
        assert.deepEqual(issues, [], label);
        assert.equal(await clock.locator('[data-clock-minute]').evaluate(el => {
          const rect = el.getBoundingClientRect();
          return el.closest('[data-score-bar]') !== null && document.elementFromPoint(rect.left + 3, rect.top + 6) === el;
        }), true, 'clock stays visible with the score');
      };
      await page.goto(origin + '/soccer-career', { waitUntil: 'domcontentloaded' });
      await click(button(/Season replays/i));
      const before = await read();
      await click(page.locator('[data-replay-row]').last());
      await click(button(/Step through events/));
      for (let n = 0; n < 10; n++) {
        await page.locator('[data-matchday],[data-poster],[data-centre-calendar-cup]').first().waitFor();
        if (await page.locator('[data-matchday]').count()) break;
        await click(page.locator('[data-centre-bar] button').first());
      }
      await clock.waitFor();
      assert.equal(await minute(), 0);
      assert.equal(await clock.getAttribute('data-score'), '0-0');
      await click(clock.locator('summary'));
      const grade = clock.locator('[data-soccer-grade]');
      const history = [];
      while (await minute() < 90) {
        const last = await minute();
        await step();
        await page.waitForFunction(t => Number(document.querySelector('[data-match-clock]')?.dataset.minute) > t, last);
        const at = await minute();
        const score = await clock.getAttribute('data-score');
        history.push([at, score]);
        if (at < 90) {
          const log = await clock.locator('[data-clock-events] li').allInnerTexts();
          assert.ok(log.at(-1).startsWith(String(at)));
          assert.doesNotMatch(await grade.innerText(), /Match rating/);
          if (history.length === 1) {
            const stats = grade.locator('[data-soccer-visible-stats]');
            await stats.waitFor();
            await grade.evaluate(el => el.scrollIntoView({ block: 'center' }));
            await fit('live');
            assert.equal(await minute(), at);
            await click(button('Copa del Rey'));
            await click(button('La Liga'));
            assert.equal(await minute(), at);
            assert.equal(await grade.evaluate(el => el.open), true);
          }
        }
      }
      assert.ok(history.length > 1);
      assert.equal(history.at(-1)[1], '3-1');
      assert.match(await grade.innerText(), /Match rating\s+8\.6/);
      await grade.evaluate(el => el.scrollIntoView({ block: 'center' }));
      await fit('final');
      assert.equal(await read(), before);
      assert.deepEqual(errors, []);
      console.log(width, history, 'cup round trip, final grade and original save confirmed');
    } finally { await context.close(); }
  }
} finally { await browser.close(); }
