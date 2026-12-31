// clubManagerCareerContinuity.mjs --survival-decisions --browser [--webkit]
// Only the simulated final fixture uses the recorded sequence. The save,
// match, report and next boot all go through the application.
import assert from 'node:assert/strict';
import { chromium, webkit } from '../lib/playwrightLoader.mjs';

export async function inspectSurvival({ key, raw, draws, table }, isWebkit) {
  const engine = isWebkit ? webkit : chromium;
  const origin = 'http://127.0.0.1:' + Number(process.env.PORT || 4173);
  const browser = await engine.launch(isWebkit && process.env.WEBKIT_PATH ? { executablePath: process.env.WEBKIT_PATH } : {});
  try {
    for (const [width, height] of [[328, 554], [1300, 609]]) {
      const ctx = await browser.newContext({ viewport: { width, height }, reducedMotion: 'reduce',
        isMobile: width < 500, hasTouch: width < 500, serviceWorkers: 'block',
        storageState: { cookies: [], origins: [{ origin, localStorage: [
          { name: key, value: raw }, { name: 'cookie-consent', value: 'essential' },
        ] }] } });
      await ctx.routeWebSocket('**/*', socket => socket.close());
      await ctx.route('**/*', r => r.request().method() === 'GET' && new URL(r.request().url()).origin === origin
        ? r.continue() : r.abort());
      const page = await ctx.newPage();
      const errors = [];
      page.on('pageerror', e => errors.push(String(e)));
      const read = () => page.evaluate(k => JSON.parse(localStorage.getItem(k)), key);
      const press = button => width < 500 ? button.tap() : button.click();
      const resume = () => press(page.getByTestId('cm-slot-1').getByRole('button', { name: 'Resume Career', exact: true }));
      await page.goto(origin + '/club-manager');
      await resume();
      const quick = page.locator('[data-cm-way="quick"]').first();
      await quick.waitFor();
      const tab = name => press(page.getByRole('tab', { name, exact: true }));
      const race = page.getByRole('region', { name: 'Premier League run-in' });
      const photo = async label => {
        await race.evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
        if (process.env.SHOTS) await page.screenshot({ scale: 'css',
          path: process.env.SHOTS + '/run-in-' + label + '-' + engine.name() + '-' + width + '.png' });
      };
      await tab('Table');
      await race.waitFor();
      assert.match(await race.innerText(), /1 point ahead of Bournemouth in 18th/);
      assert.match(await race.innerText(), /Final day against Arsenal/);
      const saved = await read();
      for (const [result, points] of [['Loss', 31], ['Draw', 32], ['Win', 34]]) {
        const button = race.getByRole('button', { name: result, exact: true });
        await press(button);
        await page.waitForFunction(([name, points]) => {
          const section = document.querySelector('[aria-label="Premier League run-in"]');
          return section?.querySelector('button[aria-pressed="true"]')?.textContent === name
            && section.textContent.includes(points + ' points.');
        }, [result, points]);
        const text = await race.innerText();
        if (result === 'Win') assert.match(text, /Enough to stay up/);
        else {
          assert.match(text, /Survival depends on the scores/);
          assert.match(text, /Manchester United v Bournemouth/);
        }
        if (result === 'Draw') await photo('forecast');
      }
      assert.deepEqual(await read(), saved);
      await tab('Home');
      await quick.waitFor();
      await quick.evaluate((button, sequence) => {
        let index = 0;
        const original = Math.random;
        button.addEventListener('click', () => {
          Math.random = () => index < sequence.length ? sequence[index++] : original();
        }, { capture: true, once: true });
      }, draws);
      await press(quick);
      const event = page.getByText('You kept the club up.', { exact: false });
      await event.waitFor({ timeout: 10000 });
      await event.evaluate(e => e.scrollIntoView({ block: 'center', behavior: 'instant' }));
      const board = page.locator('[data-cm-board-word]');
      assert.match(await board.evaluate(e => e.parentElement.textContent), /1\s*\(-0\.9\)/);
      assert.equal(await page.getByText(/relieved of your duties|running out of patience/).count(), 0);
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
      const check = async () => {
        const s = await read();
        assert.equal(s.clubName, 'West Brom');
        assert.equal(s.boardConfidence, 1);
        assert.equal(s.survivalReview, 1);
        assert.ok(!s.sacked);
        assert.equal(s.resultLog.at(-1).score, '0-2');
        assert.deepEqual(s.table, table);
      };
      await check();
      if (process.env.SHOTS) await page.screenshot({ scale: 'css',
        path: process.env.SHOTS + '/survival-' + engine.name() + '-' + width + '.png' });
      await page.reload();
      await resume();
      await page.getByText('West Brom', { exact: false }).first().waitFor();
      await check();
      await tab('Table');
      await race.waitFor();
      assert.match(await race.innerText(), /Goal difference put West Brom above Norwich City \(-39 to -41\)/);
      assert.equal(await race.getByRole('button').count(), 0);
      await photo('finish');
      await check();
      console.log('Forecast and tiebreak', engine.name(), width, 'all three finishes, save unchanged');
      assert.deepEqual(errors, []);
      console.log('Survival report and reload', engine.name(), width, height, 'West Brom 17th, 31 points, confidence 1');
      await ctx.close();
    }
  } finally {
    await browser.close();
  }
}
