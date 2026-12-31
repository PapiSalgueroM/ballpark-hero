import assert from 'node:assert/strict';
import { chromium, webkit } from '../lib/playwrightLoader.mjs';
import { phone } from './soccerCareerGermanEntryBrowser.mjs';

export async function verifyFinalScreens(game, samples) {
  const engine = process.argv.includes('--webkit') ? webkit : chromium;
  const browser = await engine.launch(engine === webkit && process.env.WEBKIT_PATH
    ? { executablePath: process.env.WEBKIT_PATH } : {});
  try {
    for (const { n, state, stops, calls, aim, offer, score, penalties, won, steps, index, row, restart } of samples) {
      const stage = 'final-' + n + '-' + engine.name();
      const { context, page, read, resume, show, tap, photo, key, errors } = await phone(browser, game.saves, restart ?? state, 320, stage);
      const button = name => page.getByRole('button', { name, exact: true });
      const clock = page.locator('[data-soccer-played-league="live"]');
      const speed = async () => {
        await tap(button('Match speed 1×'));
        await tap(button('Match speed 2×'));
      };
      let i = 0;
      const check = async () => {
        const stop = stops[i++];
        await page.waitForFunction(({ key, stop }) => {
          const live = JSON.parse(localStorage.getItem(key))?.pendingPlayedLeague?.europeanLive;
          return live && live.calls.length === stop.calls.length && live.extra === stop.extra && live.aim === stop.aim;
        }, { key, stop });
        assert.deepEqual((await read()).pendingPlayedLeague.europeanLive, stop);
      };
      const call = async choice => {
        await tap(choice === 'fast' ? button('Let it play') : clock.locator('[data-live-call="' + choice + '"]'));
        await check();
      };
      try {
        await resume();
        if (restart) {
          for (let round = 1; round <= 3; round++) {
            const card = page.locator('[data-august-restart="' + round + '"]');
            await show(card);
            assert.equal(await page.locator('[data-european-final-offer]').count(), 0);
            if (round === 2) await photo('lisbon');
            await tap(card.getByRole('button'));
            await page.waitForFunction(({ key, round }) =>
              JSON.parse(localStorage.getItem(key))?.pendingPlayedLeague?.augustRound === round, { key, round });
            await resume();
          }
          assert.deepEqual((await read()).pendingPlayedLeague, state.pendingPlayedLeague);
        }
        const banner = page.locator('[data-european-final-offer]');
        await show(banner);
        for (const field of [offer.venue, offer.date, offer.game.opponent]) assert.ok((await banner.innerText()).includes(field));
        await photo('offer');
        await tap(button('Play the Champions League final'));
        assert.ok((await clock.locator('[data-live-final-ground]').innerText()).includes(offer.venue));
        await speed();
        await call(calls[0]);
        const next = button('Start second half');
        await next.waitFor();
        await resume();
        assert.deepEqual((await read()).pendingPlayedLeague.europeanLive, stops[0]);
        await tap(next);
        await speed();
        await call(calls[1]);
        if (calls.length === 3) {
          await tap(button('Play extra time'));
          await check();
          await speed();
          const minute = game.simulateNeutralFinal(stops[i - 1], 'ucl').view.match.stop.minute;
          if (minute > 105) await tap(next);
          await call(calls[2]);
          if (minute <= 105) await tap(next);
        }
        if (aim) {
          const duel = page.locator('[data-final-shootout]');
          await tap(duel.getByRole('button', { name: aim.slice(0, 1).toUpperCase() + aim.slice(1) }));
          await check();
          await resume();
          await button('Confirm result').waitFor();
          assert.ok((await duel.innerText()).includes(penalties));
          assert.equal(await duel.locator('li').count(), steps.filter(s => s.shootout).length);
          await photo('kicks');
        }
        assert.equal(i, stops.length);
        await button('Confirm result').waitFor();
        const live = (await clock.locator('[data-final-attempts] strong').allTextContents()).map(Number);
        assert.equal(live.length, 6);
        const expected = [live[0], live[2], Number(score.split('-')[0]), live[4]];
        await tap(button('Confirm result'));
        await page.waitForFunction(key => !JSON.parse(localStorage.getItem(key)).pendingPlayedLeague, key);
        const career = await read();
        const saved = career.seasons.at(-1);
        assert.deepEqual(saved.playedEuropeanFinal, row.playedEuropeanFinal);
        assert.deepEqual(saved.clubCupRun, row.clubCupRun);
        for (const stat of ['apps', 'goals', 'assists', 'cleanSheets', 'championsLeague']) assert.equal(saved[stat], row[stat], stat);
        if (career.phase === 'newspaper') await tap(page.getByRole('button', { name: /Continue to Season Summary/ }));
        const review = page.locator('[data-europe-final-review]');
        await show(review);
        for (const field of [won ? 'Winners' : 'Runners-up', score, penalties ?? '']) assert.ok((await review.innerText()).includes(field));
        await photo('review');
        await resume();
        await tap(page.getByRole('button', { name: /Season replays/i }));
        await tap(page.locator('[data-replay-row]').first());
        await tap(page.locator('[data-centre-competition="club"]').first());
        const detail = page.getByRole('dialog', { name: 'Champions League', exact: true });
        const totals = detail.getByRole('region', { name: 'Club cup stats' });
        await show(totals);
        assert.ok((await totals.innerText()).includes('in the final'));
        assert.deepEqual((await totals.locator('dd').allTextContents()).map(Number), expected);
        await photo('stats');
        await tap(detail.locator('[data-centre-cup-open="' + index + '"]'));
        assert.equal(await detail.locator('[data-centre-cup-score]').innerText(), score);
        await tap(detail.getByRole('button', { name: 'Replay cup tie' }));
        const replay = detail.getByRole('region', { name: 'Cup replay' });
        await tap(replay.getByRole('button', { name: 'Skip to end' }));
        await replay.getByText('Replay complete', { exact: true }).waitFor();
        assert.equal(await replay.locator('strong').innerText(), penalties ?? score);
        await show(replay);
        await photo('replay');
        assert.deepEqual((await read()).seasons.at(-1), saved);
        assert.deepEqual(errors, []);
        console.log('Phone final', stage, score, penalties, i, 'saved stops, filed and replayed');
      } catch (error) {
        await photo('failed');
        console.error(stage, errors.slice(0, 2), 'stop', i, (await page.locator('body').innerText()).slice(0, 470));
        throw error;
      } finally { await context.close(); }
    }
  } finally { await browser.close(); }
}
