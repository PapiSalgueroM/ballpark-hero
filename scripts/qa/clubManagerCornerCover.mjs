// PORT=4173 TZ=UTC node scripts/qa/clubManagerCornerCover.mjs [--webkit]
// Real careers and isolated local storage. Reject all outbound requests.
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { build } from 'esbuild';
import { chromium, webkit } from '../lib/playwrightLoader.mjs';

const { outputFiles } = await build({
  stdin: { resolveDir: process.cwd(), contents: `
    import './src/lib/clubManagerTactics';
    export { cornerCover } from './src/lib/clubManagerCornerDelivery';
    export * as cm from './src/lib/clubManager';
    export { ensureAllEraRosters } from './src/lib/clubManagerEras';
  ` },
  platform: 'node', format: 'esm', bundle: true, write: false, logLevel: 'error',
});
const game = await import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64'));
await game.ensureAllEraRosters();
const { cm } = game;
const key = cm.SAVE_KEY;
const origin = 'http://127.0.0.1:' + Number(process.env.PORT || 4173);
const engine = process.argv.includes('--webkit') ? webkit : chromium;
function fixture(era) {
  const original = Math.random;
  let n = 7162;
  Math.random = () => ((n = (Math.imul(n, 1664525) + 1013904223) >>> 0) / 4294967296);
  try {
    const career = cm.beginLeagueCoachSeason(cm.startCareer('Everton', era, undefined, undefined, undefined, undefined,
      { latestRosters: true, historicalMatchdayCover: 1, inSeasonRatings: true }));
    cm.ensureSetPieces(career);
    return career;
  } finally { Math.random = original; }
}
const browser = await engine.launch(engine === webkit && process.env.WEBKIT_PATH ? { executablePath: process.env.WEBKIT_PATH } : {});
try {
  for (const [era, width, height] of [
    ['now', 320, 568], ['era2005', 328, 554], ['era2010', 390, 730],
    ['era2015', 1080, 758], ['era2020', 1408, 791], ['now', 1300, 609],
  ]) {
    const start = fixture(era);
    const touch = width <= 390;
    const context = await browser.newContext({
      viewport: { width, height }, hasTouch: touch, isMobile: touch, reducedMotion: 'reduce',
      serviceWorkers: 'block', storageState: { cookies: [], origins: [{ origin, localStorage: [
        { name: 'cookie-consent', value: 'essential' }, { name: key, value: JSON.stringify(cm.trimCareer(start)) },
      ] }] },
    });
    const page = await context.newPage();
    const errors = [];
    const tag = [engine.name(), era, width].join('-');
    page.on('pageerror', e => errors.push(e.message));
    const press = el => touch ? el.tap() : el.click();
    const panel = page.getByRole('region', { name: 'Corner training' });
    const read = () => page.evaluate(k => JSON.parse(localStorage.getItem(k)), key);
    const snap = async suffix => {
      if (process.env.SHOTS) await page.screenshot({ scale: 'css', path: join(process.env.SHOTS, tag + '-' + suffix + '.png') });
    };
    const open = async () => {
      await page.goto(origin + '/club-manager');
      await press(page.getByTestId('cm-slot-1').getByRole('button', { name: 'Resume Career', exact: true }));
      await press(page.getByRole('button', { name: /Training.*(?:improving|develop|balanced)/i }));
      await press(page.locator('summary').filter({ hasText: 'Corner routines' }));
      await panel.waitFor();
    };
    try {
      await context.route('**/*', route => new URL(route.request().url()).origin === origin && route.request().method() === 'GET'
        ? route.continue() : route.abort());
      await open();
      const old = await read();
      const flag = [328, 1080, 1300].includes(width) ? 'right' : 'left';
      const expectedPicks = { ...old.setPieces };
      let desk = cm.cornerTrainingDesk(old, flag);
      await panel.getByLabel('Corner flag').selectOption(flag);
      // Everton in 2015 has an automatic right-side pick on the bench.
      // Appoint a starter in Tactics and check the new pick after a reload.
      if (!desk.taker) {
        assert.equal(await panel.getByRole('button', { name: 'Book corner session' }).isDisabled(), true);
        const role = flag === 'right' ? 'cornersRight' : 'cornersLeft';
        const starter = cm.setPieceCandidates(old, role).find(p => desk.targets.some(t => t.id === p.id));
        assert.ok(starter);
        await press(panel.getByRole('button', { name: 'Choose corner taker' }));
        await press(page.locator('[data-cm-sp-row="' + role + '"]'));
        await press(page.locator('[data-cm-sp-opt="' + starter.id + '"]'));
        await page.waitForFunction(([k, r, id]) => JSON.parse(localStorage.getItem(k)).setPieces[r] === id, [key, role, starter.id]);
        await open();
        await panel.getByLabel('Corner flag').selectOption(flag);
        expectedPicks[role] = starter.id;
        const edited = await read();
        assert.deepEqual(edited.setPieces, expectedPicks);
        desk = cm.cornerTrainingDesk(edited, flag);
        assert.equal(desk.taker?.id, starter.id);
        console.log(tag, 'assigned a starting taker');
      }
      assert.ok(desk.taker, tag + ' has a taker in its starting XI');
      const radio = panel.getByRole('radio', { name: 'Near-post run' });
      await press(radio.locator('..'));
      assert.ok(await radio.isChecked());
      const runner = desk.targets.at(-1);
      await panel.getByLabel('Target player').selectOption(runner.id);
      const cover = panel.getByLabel('Cover on corners');
      await cover.selectOption('0');
      await panel.getByText(/Watch out for counters/).waitFor();
      await cover.selectOption('2');
      const order = { flag, kind: 'near-post', takerId: desk.taker.id, targetId: runner.id, keepBack: 2 };
      const backs = game.cornerCover(desk.targets, order);
      assert.equal(backs.length, 2);
      for (const player of backs) assert.ok((await panel.innerText()).includes(player.name));
      assert.ok(await panel.evaluate(el => {
        const box = e => e.getBoundingClientRect();
        const controls = [...el.querySelectorAll('select, label:has(input[type=radio])')].map(box);
        return controls.length === 6 && controls.every((c,i) => c.height >= 44 && c.x >= 0 && c.right <= innerWidth + 1 &&
          controls.every((d,j) => i===j || c.bottom <= d.top || d.bottom <= c.top || c.right <= d.left || d.right <= c.left));
      }));
      await radio.evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
      await snap('choices');
      await press(panel.getByRole('button', { name: 'Book corner session' }));
      await panel.getByRole('button', { name: 'Cancel corner session' }).waitFor();
      assert.deepEqual((await read()).cornerTraining.order, order);
      await open();
      const saved = await read();
      assert.deepEqual(saved.cornerTraining.order, order);
      assert.deepEqual(saved.setPieces, expectedPicks);
      assert.equal(saved.week, old.week);
      assert.equal(saved.budget, old.budget);
      assert.deepEqual(saved.squad.map(p => p.fitness), old.squad.map(p => p.fitness));
      const body = await panel.innerText();
      assert.ok(body.includes('Near-post run from the ' + flag) && body.includes(runner.name));
      for (const player of backs) assert.ok(body.includes(player.name));
      await panel.evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
      await snap('booked');
      await press(panel.getByRole('button', { name: 'Cancel corner session' }));
      assert.equal((await read()).cornerTraining, undefined);
      assert.deepEqual(errors, []);
      console.log(tag, flag, 'two defenders, booked, reloaded and cancelled');
    } catch (err) {
      await snap('failed');
      console.error(tag, errors, await panel.innerText({ timeout: 300 }).catch(() => 'panel closed'));
      throw err;
    } finally { await context.close(); }
  }
} finally { await browser.close(); }
