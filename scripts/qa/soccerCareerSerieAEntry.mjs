import assert from 'node:assert/strict';
import { chromium, webkit } from '../lib/playwrightLoader.mjs';
import { phone } from './soccerCareerGermanEntryBrowser.mjs';
import { game, signed } from './soccerCareerSerieA.mjs';

const engine = process.argv.includes('--webkit') ? webkit : chromium;
const browser = await engine.launch(engine === webkit && process.env.WEBKIT_PATH ? { executablePath: process.env.WEBKIT_PATH } : {});
try {
  for (const [year, width, club] of [[2010, 320, 'AC Milan'], [2024, 390, 'Fiorentina']]) {
    const career = signed(year, club);
    const tag = year + '-' + engine.name() + '-' + width;
    const { context, page, resume, tap, show, errors, read, key } = await phone(browser, game, career, width, tag);
    const shot = name => process.env.SHOTS && page.screenshot({ path: process.env.SHOTS + '/' + tag + '-' + name + '.png' });
    try {
      await resume();
      const entry = page.locator('[data-played-league-start]');
      // WebKit can still be completing the navigation out of the save list.
      await page.waitForURL(url => url.pathname === '/soccer-career' && !url.searchParams.has('view'));
      await show(entry);
      await shot('offer');
      await tap(entry);
      const season = page.locator('[data-soccer-played-league="playing"]');
      await season.waitFor({ timeout: 12000 });
      await page.waitForFunction(([key, year]) => {
        const ledger = JSON.parse(localStorage.getItem(key)).pendingPlayedLeague?.ledger;
        return ledger?.year === year && ledger?.italianCalendar === 'serie-a-v1';
      }, [key, year]);
      await show(season.locator('time').first());
      await resume();
      await season.waitFor();
      const view = game.readPendingPlayedLeague(await read());
      assert.equal(view.year, year);
      assert.equal(view.league, 'Serie A');
      assert.equal(view.club, club);
      assert.equal(view.roundsPlayed, 0);
      await show(season.locator('time[datetime="' + view.nextOwn.date + '"]').first());
      await shot('first');
      assert.deepEqual(errors, []);
      console.log(tag, club, 'played league from offer, saved and resumed', view.nextOwn.date);
    } catch (error) {
      console.log(tag, (await page.locator('body').innerText()).slice(-740), errors);
      await shot('error');
      throw error;
    } finally { await context.close(); }
  }
} finally { await browser.close(); }
