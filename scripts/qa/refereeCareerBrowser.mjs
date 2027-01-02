// Disposable local preview only. Retain no real accounts, network posts or saves.
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { chromium } from '../lib/playwrightLoader.mjs';

const origin = 'http://127.0.0.1:' + Number(process.env.PORT || 4173);
const game = origin + '/soccer-career?view=referee';
const key = 'dukb-match-official-v1';
const browser = await chromium.launch({ timeout: 180000 });
try {
  for (const width of [360, 1366]) {
    const phone = width < 400;
    const context = await browser.newContext({ viewport: { width, height: phone ? 760 : 900 },
      hasTouch: phone, serviceWorkers: 'block', reducedMotion: phone ? 'reduce' : 'no-preference' });
    await context.route('**/*', r => new URL(r.request().url()).origin === origin && r.request().method() === 'GET'
      ? r.continue() : r.abort());
    await context.addInitScript(site => {
      if (window !== window.top || location.origin !== site) return;
      localStorage.setItem('cookie-consent', 'essential');
    }, origin);
    const page = await context.newPage();
    context.setDefaultTimeout(90000);
    const errors = [];
    context.on('page', other => other.on('pageerror', e => errors.push(String(e))));
    page.on('pageerror', e => errors.push(String(e)));
    const read = () => page.evaluate(k => localStorage.getItem(k), key);
    const press = el => phone ? el.tap() : el.click();
    const button = name => page.getByRole('button', { name });
    const layout = async tag => {
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), true, tag);
      if (process.env.SHOTS) await page.screenshot({ path: join(process.env.SHOTS, 'referee-' + tag + '-' + width + '.png') });
    };
    try {
      await page.goto(origin + '/soccer-career', { waitUntil: 'domcontentloaded' });
      await press(page.getByRole('link', { name: /Referee Career/ }));
      await button('Start match').waitFor();
      assert.equal(page.url(), game);
      assert.equal(await read(), null);
      await layout('briefing');
      const guide = page.locator('[data-seo-content="ready"]');
      await guide.getByRole('heading', { name: 'Why did the score change between decisions?' }).waitFor();
      assert.equal(await guide.getByText('Soccer Career: From Academy to Retirement').count(), 0);
      await page.evaluate(() => {
        localStorage.setItem('soccerCareerSave-slot-3', 'protected player slot');
      });
      await press(button(/Study film/));
      await press(button('Start match'));
      await page.locator('[data-ref-choices]').waitFor();
      await layout('match');
      const title = await page.locator('main h1').boundingBox();
      assert.ok(title && title.y >= 0 && title.y < 100, 'mode title must stay visible after kickoff');
      await press(button(/Ask assistant/));
      await press(button(/Check film/));
      const choices = page.locator('[data-ref-choices] button:enabled');
      assert.equal(await page.locator('[data-ref-choices] button:disabled').count(), 1);
      await press(choices.first());
      await page.locator('[data-ref-ruling]').waitFor();
      const first = await read();
      const review = await page.locator('[data-ref-ruling]').innerText();
      await page.reload({ waitUntil: 'domcontentloaded' });
      await page.locator('[data-ref-ruling]').waitFor();
      assert.equal(await read(), first);
      assert.equal(await page.locator('[data-ref-ruling]').innerText(), review);
      await layout('ruling');
      const stale = await context.newPage();
      await stale.goto(game, { waitUntil: 'domcontentloaded' });
      await stale.locator('[data-ref-ruling]').waitFor();
      await press(button('Next incident'));
      await stale.getByRole('alert').filter({ hasText: 'another tab' }).waitFor();
      await stale.close();
      for (let n = 1; n < 5; n++) {
        await press(choices.first());
        await press(button(n === 4 ? 'Next appointment' : 'Next incident'));
      }
      await button('Start match').waitFor();
      const complete = await read();
      assert.equal(JSON.parse(complete).games[0].answers.length, 5);
      await press(page.locator('[aria-label="Referee notebook"] summary').first());
      assert.equal(await page.locator('[aria-label="Referee notebook"] li').count(), 5);
      await press(button('Start a new referee career'));
      await press(button('Keep career'));
      assert.equal(await read(), complete);
      assert.equal(await page.evaluate(() => localStorage.getItem('soccerCareerSave-slot-3')), 'protected player slot');
      await page.evaluate(() => localStorage.removeItem('soccerCareerSave-slot-3'));
      await press(page.getByRole('link', { name: 'Player careers' }));
      await page.getByRole('link', { name: /Referee Career/ }).waitFor();
      assert.equal(await read(), complete);
      assert.deepEqual(errors, []);
      console.log(width, 'entry, kickoff, assistant, film, replay, cross-tab warning, 5 calls, report, reset cancel and return passed');
    } catch (err) {
      if (process.env.SHOTS) await page.screenshot({ path: join(process.env.SHOTS, 'referee-error-' + width + '.png') });
      console.log((await page.locator('main').first().innerText({ timeout: 3000 }).catch(() => '')).slice(0, 500));
      throw err;
    } finally { await context.close(); }
  }
} finally { await browser.close(); }
