// PORT=4173 TZ=UTC node scripts/qa/clubManagerUnderlapBrowser.mjs [--webkit]
// Use --runs to alternate checking short and going to the far post in each era.
// Real careers and isolated local storage. Reject all outbound requests.
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { build } from 'esbuild';
import { chromium, webkit } from '../lib/playwrightLoader.mjs';

const { outputFiles } = await build({
  stdin: { resolveDir: process.cwd(), contents: `
    import './src/lib/clubManagerTactics';
    export { markingOptions } from './src/lib/clubManagerMarking';
    export { kickoffFlankPlayers } from './src/lib/clubManagerFlank';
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
    const support = process.argv.includes('--runs') ? ([320, 390, 1408].includes(width) === (engine === chromium) ? 'short' : 'farPost') : 'underlap';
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
    const panel = page.locator('details').filter({ has: page.locator('summary').filter({ hasText: 'Kickoff buildup' }) }).last();
    const read = () => page.evaluate(k => JSON.parse(localStorage.getItem(k)), key);
    const snap = async suffix => {
      if (process.env.SHOTS) await page.screenshot({ scale: 'css', path: join(process.env.SHOTS, tag + '-' + suffix + '.png') });
    };
    const resume = async () => {
      await page.goto(origin + '/club-manager', { waitUntil: 'domcontentloaded' });
      await press(page.getByTestId('cm-slot-1').getByRole('button', { name: 'Resume Career', exact: true }));
    };
    try {
      await context.route('**/*', route => new URL(route.request().url()).origin === origin && route.request().method() === 'GET'
        ? route.continue() : route.abort());
      await resume();
      await press(page.locator('button:visible').filter({ hasText: 'Match Centre: form' }).first());
      await press(panel.locator('summary').filter({ hasText: 'Kickoff buildup' }));
      const route = panel.getByLabel('Buildup route');
      const side = [328, 1080, 1300].includes(width) ? 'right' : 'left';
      const pair = game.kickoffFlankPlayers(await read(), side, support);
      assert.ok(pair);
      assert.equal(await route.inputValue(), '');
      await route.selectOption(side + '/overlap');
      const widthCall = panel.getByRole('checkbox', { name: /Hold width/ });
      await press(widthCall.locator('..'));
      await panel.getByText(/Both players want the touchline/).waitFor();
      await route.selectOption(side + '/' + support);
      assert.ok(await widthCall.isChecked());
      assert.equal(await panel.getByText(/Both players want the touchline/).count(), 0);
      const pairText = await panel.getByLabel('Starting flank pair').innerText();
      const receiver = support === 'underlap' ? pair.fullback : pair.runner;
      assert.ok(receiver && receiver.id !== pair.winger.id);
      assert.ok(pairText.includes(receiver.name) && pairText.includes(pair.winger.name));
      if (support !== 'underlap') assert.ok(pairText.includes(support === 'short' ? 'Checking short' : 'Far post'));
      assert.ok(await panel.evaluate(el => {
        const controls = [...el.querySelectorAll('select, label:has(input[type=checkbox])')].map(c => c.getBoundingClientRect());
        return el.scrollWidth <= el.clientWidth + 1 && controls.length === 2 &&
          controls.every(b => b.height >= 44 && b.x >= 0 && b.right <= innerWidth + 1);
      }));
      await widthCall.evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
      await snap('route');
      let marking;
      if (process.argv.includes('--marking')) {
        const group = page.getByRole('group', { name: 'Marking assignment' });
        const choices = game.markingOptions(await read());
        const lane = width === 390 || width === 1300 ? 'centre' : side;
        const task = support === 'short' ? 'track' : 'tight';
        const job = { v: 1, task, lane, stayForward: true };
        const { marker, outlet } = choices.preview(job);
        const slot = choices.options.find(o => o.player.id === marker.p.id).slot;
        marking = { ...job, slot };
        await press(page.locator('summary:visible').filter({ hasText: 'Defending breaks' }).first());
        const box = page.locator('details').filter({ has: group }).last();
        await page.getByRole('combobox', { name: /^Marking job/ }).selectOption(task);
        await box.getByRole('combobox', { name: /^Cover this lane/ }).selectOption(lane);
        await box.getByRole('combobox', { name: /^Marker/ }).selectOption(String(slot));
        const stay = box.getByRole('checkbox', { name: /Stay forward/ });
        await press(stay.locator('..'));
        assert.ok(await stay.isChecked());
        assert.ok((await group.innerText()).includes(marker.p.name));
        assert.ok((await box.innerText()).includes(outlet.p.name));
        assert.ok(await box.evaluate(el => {
          const controls = [...el.querySelectorAll('select, label:has(input[type=checkbox]), button')].map(c => c.getBoundingClientRect());
          return el.scrollWidth <= el.clientWidth + 1 && controls.length === 5 &&
            controls.every(b => b.height >= 44 && b.x >= 0 && b.right <= innerWidth + 1);
        }));
        await group.evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
        await snap('mark');
      }
      const before = await read();
      assert.ok(!before.live && !before.flankPlan);
      await press(page.locator('button:visible[data-cm-way="live"]').first());
      await page.locator('[data-cm-live-stage="first"]').first().waitFor({ state: 'attached' });
      const plan = { side, support, holdWidth: true };
      const gameAtStart = await read();
      assert.deepEqual(gameAtStart.live.flankPlan, plan);
      const passes = gameAtStart.live.h1Play.filter(e => e.flankMove);
      assert.ok(passes.length > 0);
      assert.equal(passes[0].who, pair.winger.name);
      assert.equal(passes[0].flankMove.receiver, receiver.name);
      assert.ok(passes.every(p => p.flankMove.side === side && p.flankMove.holdWidth && p.flankMove.support === support));
      await resume();
      const reopen = page.locator('button:visible[data-cm-way="live"]').first();
      await reopen.waitFor();
      assert.ok((await reopen.innerText()).includes('Resume match'));
      assert.deepEqual((await read()).live.flankPlan, plan);
      await press(reopen);
      await page.locator('[data-cm-live-stage="first"]').first().waitFor({ state: 'attached' });
      const loaded = await read();
      assert.deepEqual(loaded.live.flankPlan, plan);
      assert.deepEqual(loaded.live.h1Play.filter(e => e.flankMove), passes);
      assert.deepEqual(loaded.xiDuties, before.xiDuties);
      if (marking) {
        assert.ok(!before.markingPlan);
        assert.deepEqual(gameAtStart.live.markingPlan, marking);
        assert.deepEqual(loaded.live.markingPlan, marking);
        const moves = gameAtStart.live.h1Play.filter(e => e.markingMove);
        assert.ok(moves.length > 0);
        assert.deepEqual(loaded.live.h1Play.filter(e => e.markingMove), moves);
        assert.ok(moves.every(e => e.markingMove.plan.slot === marking.slot && e.markingMove.plan.task === marking.task));
        console.log(tag, marking.task, marking.lane, moves.length, 'saved marking moves');
      }
      assert.deepEqual(errors, []);
      console.log(tag, side, 'width, conflict, ' + support + ', kickoff and reload');
    } catch (error) {
      await snap('failed');
      console.error(tag, errors, (await page.locator('body').innerText()).slice(-680));
      throw error;
    } finally { await context.close(); }
  }
} finally { await browser.close(); }
