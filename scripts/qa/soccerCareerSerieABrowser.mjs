import assert from 'node:assert/strict';
import { chromium, webkit } from '../lib/playwrightLoader.mjs';
import { phone } from './soccerCareerGermanEntryBrowser.mjs';
import { game, opening } from './soccerCareerSerieA.mjs';

const engine = process.argv.includes('--webkit') ? webkit : chromium;
const browser = await engine.launch(engine === webkit && process.env.WEBKIT_PATH ? { executablePath: process.env.WEBKIT_PATH } : {});
try {
  for (const [year, width] of [[2015, 320], [2019, 390], [2005, 320], [2020, 390], [2023, 320]]) {
    const career = opening(year);
    const fixture = game.readPendingPlayedLeague(career).nextOwn;
    const tag = year + '-' + engine.name() + '-' + width;
    const { context, page, resume, tap, show, errors, read } = await phone(browser, game, career, width, tag);
    const photo = name => process.env.SHOTS && page.screenshot({ path: process.env.SHOTS + '/' + tag + '-' + name + '.png' });
    try {
      await resume();
      const note = page.locator('[data-historical-league]').first();
      await show(note);
      assert.match(await note.innerText(), /real fixtures and simulated scores/i);
      if (year === 2023) assert.match(await note.innerText(), /top five/);
      await photo('rules');
      await show(page.locator('time[datetime="' + fixture.date + '"]').first());
      await photo('opening');
      await tap(page.getByRole('button', { name: 'Play 90 minutes', exact: true }));
      const live = page.locator('[data-soccer-played-league="live"]');
      await live.waitFor();
      await resume();
      await live.waitFor();
      assert.equal(game.readPendingPlayedLeague(await read()).live.fixture, fixture.id);
      const btn = name => live.getByRole('button', { name, exact: true });
      await show(btn('Next event'));
      await photo('play');
      for (let step = 0; step < 42; step++) {
        if (await btn('Confirm result').isVisible()) break;
        const fast = live.getByRole('button', { name: /skip|let it play|sim decision/i }).first();
        const choice = live.locator('[data-live-call]').first();
        const next = btn('Start second half');
        const action = await next.isVisible() ? next : await fast.isVisible() ? fast : await choice.isVisible() ? choice : btn('Next event');
        if (!await action.isVisible()) throw Error('Missing match action. ' + (await live.innerText()).slice(-255));
        await tap(action);
      }
      await tap(btn('Confirm result'));
      await live.waitFor({state:'hidden'});
      await resume();
      await note.waitFor();
      const view = game.readPendingPlayedLeague(await read());
      assert.equal(view.roundsPlayed, 1);
      assert.equal(view.table.find(t => t.club === 'Inter Milan').played, 1);
      assert.notEqual(view.nextOwn.id, fixture.id);
      await show(page.locator('time[datetime="' + view.nextOwn.date + '"]').first());
      await photo('after');
      assert.deepEqual(errors, []);
      console.log(tag, fixture.home, fixture.away, fixture.date, 'live resume, full time, next', view.nextOwn.date);
    } catch (error) {
      console.log(tag, (await page.locator('body').innerText()).slice(-700), errors);
      await photo('error');
      throw error;
    } finally { await context.close(); }
  }
} finally { await browser.close(); }
