import assert from 'node:assert/strict';
import { chromium, webkit } from '../lib/playwrightLoader.mjs';
import { phone } from './soccerCareerGermanEntryBrowser.mjs';
import { game } from './soccerCareerSerieA.mjs';
import { season } from './soccerCareerCoppa.mjs';

const engine = process.argv.includes('--webkit') ? webkit : chromium;
const browser = await engine.launch(engine === webkit && process.env.WEBKIT_PATH ? { executablePath: process.env.WEBKIT_PATH } : {});
try {
  for (const [year, club, width] of [[2005, 'Inter Milan', 320], [2006, 'Roma', 390], [2007, 'Inter Milan', 328]]) {
    const { finished, row, run, steps } = season(year, 1388345438, club);
    const tag = year + '-' + engine.name() + '-' + width;
    const { context, page, resume, tap, show, errors, read, key } = await phone(browser, game, finished, width, tag);
    const snap = async name => process.env.SHOTS && page.screenshot({ path: process.env.SHOTS + '/' + tag + '-' + name + '.png' });
    try {
      await resume();
      const live = page.locator('[data-coppa-board]');
      await tap(live.locator('summary'));
      const end = live.locator('li').last();
      await show(end);
      assert.equal(await live.locator('li').count(), 15);
      assert.equal((await end.innerText()).includes(' beat '), year !== 2007);
      await snap('league');
      await tap(live.locator('summary'));
      await tap(page.getByRole('button', { name: 'Finish season', exact: true }));
      await page.waitForFunction(key => !JSON.parse(localStorage.getItem(key)).pendingPlayedLeague, key);
      const closed = await read();
      const saved = closed.seasons.at(-1);
      assert.deepEqual(saved.cupRun, run);
      assert.deepEqual(saved.playedLeague, row.playedLeague);
      assert.equal(closed.phone.world.cups['Serie A'], club);
      for (const [i, frames] of steps.entries()) {
        await resume();
        await tap(page.getByRole('button', { name: /Season replays/i }));
        await tap(page.locator('[data-replay-row]').first());
        await tap(page.locator('[data-centre-competition="domestic"]').first());
        const detail = page.getByRole('dialog', { name: 'Coppa Italia', exact: true });
        if (i === 0) {
          const panel = detail.locator('[data-coppa-board]');
          await tap(panel.locator('summary'));
          assert.equal(await panel.locator('li').count(), 15);
          const final = panel.locator('li').last();
          await show(final);
          const text = await final.innerText();
          assert.ok(text.includes(club + ' beat '), text);
          assert.equal(text.includes('on aggregate'), year < 2007);
          assert.equal(text.includes('24 May 2008'), year === 2007);
          await snap('draw');
          await tap(panel.locator('summary'));
        }
        await tap(detail.locator('[data-centre-cup-open="' + i + '"]'));
        await tap(detail.getByRole('button', { name: 'Replay cup tie' }));
        const replay = detail.getByRole('region', { name: 'Cup replay' });
        const next = replay.getByRole('button', { name: 'Next moment' });
        for (const [n, frame] of frames.entries()) {
          if (n > 0) await tap(next);
          assert.equal(await replay.locator('strong').innerText(), frame.score.join('-'));
          assert.ok((await replay.innerText()).includes(frame.label));
        }
        await replay.getByText('Replay complete', { exact: true }).waitFor();
        await show(replay);
        await snap('round-' + i);
        await tap(replay.getByRole('button', { name: 'Restart' }));
        assert.equal(await replay.locator('strong').innerText(), '0-0');
        assert.deepEqual((await read()).seasons.at(-1), saved);
      }
      assert.deepEqual(errors, []);
      console.log(tag, club, steps.length, 'ties', steps.flat().length, 'moments, replay, restart and save checked');
    } catch (error) {
      console.log(tag, (await page.locator('body').innerText()).slice(-1000), errors);
      await snap('error');
      throw error;
    } finally { await context.close(); }
  }
} finally { await browser.close(); }
