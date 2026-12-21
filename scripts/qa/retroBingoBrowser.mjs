// Against a local production build. No outbound traffic, ads or report writes.
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { build } from 'esbuild';
import { chromium } from '../lib/playwrightLoader.mjs';

const origin = 'http://127.0.0.1:' + Number(process.env.PORT || 4173);
const { outputFiles } = await build({
  stdin: { contents: "export * from './src/lib/retroBingo'; export {recallQuestions} from './src/lib/playerBingoRecall';", resolveDir: process.cwd() },
  bundle: true, platform: 'node', format: 'esm', write: false, alias: { '@': './src' },
  plugins: [{ name: 'offline', setup(b) {
    b.onResolve({ filter: /integrations\/supabase\/client$/ }, () => ({ path: 'client', namespace: 'offline' }));
    b.onLoad({ filter: /.*/, namespace: 'offline' }, () => ({ contents: 'export const supabase = {};' }));
  } }],
});
const engine = await import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64'));
const { dealRetro, playRetro, recallRetro, recallQuestions, restoreRetro, encodeRetro, RETRO_KEY } = engine;
const browser = await chromium.launch({ timeout: 180000 });
try {
  for (const width of [320, 1366]) {
    const touch = width === 320;
    const context = await browser.newContext({ viewport: { width, height: touch ? 650 : 820 }, hasTouch: touch,
      serviceWorkers: 'block', reducedMotion: touch ? 'reduce' : 'no-preference',
      storageState: { cookies: [], origins: [{ origin, localStorage: [
        { name: 'cookie-consent', value: 'essential' }, { name: 'rules-gate-seen:/player-bingo', value: '1' },
      ] }] } });
    await context.route('**/*', r => new URL(r.request().url()).origin === origin && r.request().method() === 'GET'
      ? r.continue() : r.abort());
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.setDefaultTimeout(30000);
    const panel = page.getByRole('region', { name: 'Retro football bingo' });
    const click = el => touch ? el.tap() : el.click();
    const press = name => click(page.getByRole('button', { name, exact: true }));
    const raw = () => page.evaluate(key => localStorage.getItem(key), RETRO_KEY);
    const compare = async run => {
      const value = encodeRetro(run);
      await page.waitForFunction(({ key, value }) => localStorage.getItem(key) === value, { key: RETRO_KEY, value }, { timeout: 6000 });
      assert.equal(await raw(), value);
    };
    const fit = async label => {
      await page.evaluate(() => document.fonts.ready);
      if (process.env.SHOTS) await panel.screenshot({ path: join(process.env.SHOTS, 'retro-' + width + '-' + label + '.png') });
      const bad = await panel.evaluate(el => {
        const issues = [];
        if (el.scrollWidth > el.clientWidth + 1 || el.getBoundingClientRect().right > innerWidth + 1) issues.push('viewport');
        for (const item of el.querySelectorAll('button, summary, h2, p')) {
          if (!item.clientWidth) continue;
          if (item.scrollWidth > item.clientWidth + 1) issues.push('width ' + item.textContent);
          if (item.matches('button[title],summary') && item.getBoundingClientRect().height < 43.5) issues.push('target ' + item.textContent);
        }
        return issues;
      });
      assert.deepEqual(bad, [], label);
    };
    try {
      await page.goto(origin + '/player-bingo', { waitUntil: 'domcontentloaded' });
      await press('Retro football');
      await panel.waitFor();
      await fit('intro');
      await press('Start retro board');
      await press('Scout club');
      await panel.getByRole('button', { name: 'Scout profile' }).waitFor({ state: 'hidden' });
      const scout = restoreRetro(await raw());
      assert.equal(scout.report, 'club');
      assert.ok((await panel.innerText()).includes(scout.deck[0].club + ' · ' + scout.deck[0].league));
      await press('List view');
      await panel.getByText(/Row 1, column 1/).first().waitFor();
      await press('Grid view');
      await press('Formula racing');
      await page.getByRole('button', { name: 'Start racing board' }).waitFor();
      await press('Football');
      await press('Retro football');
      await compare(scout);
      await press('Skip');
      await compare(playRetro(scout, 'skip'));
      await press('Give up');
      await press('Yes, reveal it');
      await compare(playRetro(playRetro(scout, 'skip'), 'finish'));
      await press('New retro board');

      // Resume a known deck, play every decision through the actual controls.
      let run = dealRetro(24712);
      await panel.getByRole('button', { name: 'Scout club' }).waitFor();
      await page.evaluate(([key, value]) => localStorage.setItem(key, value), [RETRO_KEY, encodeRetro(run)]);
      await page.reload({ waitUntil: 'domcontentloaded' });
      await press('Retro football');
      await panel.getByRole('heading', { name: run.deck[0].name }).waitFor();
      await fit('grid');
      const assigned = new Map();
      function fill(tile, visited) {
        for (const card of run.deck) {
          if (visited.has(card.name) || !tile.test(card)) continue;
          visited.add(card.name);
          if (!assigned.has(card.name) || fill(assigned.get(card.name), visited)) {
            assigned.set(card.name, tile);
            return true;
          }
        }
        return false;
      }
      for (const tile of run.tiles) assert.ok(fill(tile, new Set()));
      while (!run.end) {
        const player = run.deck[run.history.length];
        const clue = assigned.get(player.name);
        const move = run.choice ? (touch ? 'finish' : 'extend') : clue?.id ?? 'skip';
        if (run.choice) await press(touch ? 'Bank the win' : 'Keep playing this board');
        else {
          await panel.getByRole('heading', { name: player.name, exact: true }).waitFor();
          if (clue) await click(panel.getByTitle(clue.label, { exact: true }));
          else await press('Skip');
        }
        run = playRetro(run, move);
        await compare(run);
      }
      assert.equal(run.end, touch ? 'banked' : 'blackout');
      await press('Recall your board');
      const modal = page.getByRole('dialog');
      for (const [i, q] of recallQuestions(run.tiles, run.locked).entries()) {
        await modal.getByRole('heading', { name: q.label, exact: true }).waitFor();
        await click(modal.getByRole('button', { name: q.player, exact: true }));
        run = recallRetro(run, i, q.player);
        await compare(run);
      }
      await modal.getByText('You remembered 3 of 3 placements.').waitFor();
      await page.keyboard.press('Escape');
      await modal.waitFor({ state: 'hidden' });
      await fit('result');
      await page.reload({ waitUntil: 'domcontentloaded' });
      await press('Retro football');
      await panel.getByRole('button', { name: 'Board recall 3/3' }).waitFor();
      await compare(run);
      await click(panel.locator('summary'));
      assert.ok((await panel.innerText()).includes('Matching clues'));
      await press('Replay same board for practice');
      await compare(dealRetro(run.seed, true));
      await panel.getByRole('heading', { name: run.deck[0].name }).waitFor();
      await fit('practice');
      assert.deepEqual(errors, []);
      console.log(width, run.end, run.lines, 'lines, 3/3 recall, reload, replay and layout passed');
    } catch (e) {
      console.error(width, (await page.locator('body').innerText()).slice(0, 500), errors);
      throw e;
    } finally { await context.close(); }
  }
} finally { await browser.close(); }
