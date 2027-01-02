// Use the built site on loopback. No network, accounts or live player saves.
import assert from 'node:assert/strict';
import { chromium, webkit } from '../lib/playwrightLoader.mjs';
import { phone } from './soccerCareerGermanEntryBrowser.mjs';
import { saves, game, view, clubs, act, datedMadrid, nextCopa } from './soccerCareerSpanishFixture.mjs';

const engine = process.argv.includes('--webkit') ? webkit : chromium;
const browser = await engine.launch(engine === webkit && process.env.WEBKIT_PATH
  ? { executablePath: process.env.WEBKIT_PATH } : {});
function skip(day) {
  const fixture = view(day).copa.next.fixture;
  const review = act(day, clubs, { kind: 'copa-sim', fixture });
  return nextCopa(act(review, clubs, { kind: 'copa-continue', fixture }));
}
function opening(year, draw) {
  const random = Math.random, clock = Date.now;
  try {
    Date.now = () => 1800000000000;
    return nextCopa(datedMadrid(year, draw, 2));
  } finally { Date.now = clock; Math.random = random; }
}

try {
  for (const [year, draw, width, first, index, result, pens] of [
    [2020, 11423, 320, 'commit', 0, '5-4 on penalties', true],
    [2019, 11423, 328, 'fast', 1, '4-3 on penalties', true],
    [2025, 11420, 390, 'fast', 1, 'After extra time', false],
    [2021, 11420, 328, 'support', 0, '3-4 on penalties', true],
  ]) {
    let day = opening(year, draw);
    const label = 'copa-opening-' + year + '-' + engine.name();
    const { context, page, show, tap, read, resume, key, errors, photo } = await phone(browser, saves, day, width, label);
    const button = name => page.getByRole('button', { name, exact: true });
    const speed = async () => {
      await tap(button('Match speed 1×'));
      await tap(button('Match speed 2×'));
    };
    const restore = async state => {
      await page.evaluate(({ key, save }) => localStorage.setItem(key, save),
        { key, save: saves.serializeSoccerCareerSave(state, 1) });
      await resume();
    };
    const play = async (choice, quarter) => {
      const ready = view(day).copa.next;
      const name = quarter ? 'Play quarter-final' : 'Play round of 16';
      await show(button(name));
      const banner = page.locator('[data-copa-match="ready"]');
      assert.ok((await banner.innerText()).includes(ready.opponent));
      assert.equal(await banner.locator('[data-copa-score]').count(), 0);
      await photo(quarter ? 'quarter' : 'opening');
      await tap(button(name));
      const meta = page.locator('[data-live-playoff]');
      await meta.waitFor();
      const text = await meta.innerText();
      assert.ok(text.includes('Level after 90?') && !/aggregate|leg|away goals/i.test(text));
      const call = () => tap(choice === 'fast' ? button('Let it play') : page.locator('[data-live-call="' + choice + '"]'));
      await speed();
      await call();
      await button('Start second half').waitFor();
      await resume();
      await meta.waitFor();
      const atHalf = await read();
      assert.deepEqual(atHalf.pendingPlayedLeague.copa.active, { fixture: ready.fixture, calls: [choice] });
      await tap(button('Start second half'));
      await speed();
      await call();
      const extra = index === Number(quarter);
      if (extra) {
        await tap(button('Play extra time'));
        await speed();
        const minute = view(await read()).copa.live.match.stop.minute;
        if (minute > 105) await tap(button('Start second half'));
        await call();
        if (minute <= 105) await tap(button('Start second half'));
        if (pens) await tap(page.locator('[data-final-shootout]').getByRole('button', { name: 'Left' }));
        await button('Confirm result').waitFor();
        await resume();
      }
      await button('Confirm result').waitFor();
      const verdict = await meta.innerText();
      assert.ok(!/aggregate|away goals|level after/i.test(verdict));
      assert.ok(verdict.includes(year === 2021 ? 'You’re out' : quarter ? 'in the semi-finals' : 'in the quarter-finals'), verdict);
      await show(meta);
      await photo(quarter ? 'quarter-end' : 'opening-end');
      await tap(button('Confirm result'));
      const review = page.locator('[data-copa-match="result"]');
      await review.waitFor();
      await resume();
      await show(review.locator('[data-copa-mark]'));
      const words = await review.innerText();
      assert.ok(words.includes(extra ? '120 min' : '90 min'));
      if (extra) assert.ok(words.includes(result), words);
      const stored = await read();
      assert.equal(view(stored).copa.done.at(-1).fixture, ready.fixture);
      const sheet = stored.pendingPlayedLeague.copa.opening[Number(quarter)];
      assert.equal(sheet.player.fixture, ready.fixture);
      assert.equal(sheet.player.calls.length, extra ? 3 : 2);
      await photo(quarter ? 'review' : 'first-review');
      await tap(button('Back to La Liga'));
      await page.locator('[data-copa-trail]').waitFor({ state: 'attached' });
      day = nextCopa(await read());
    };
    try {
      await resume();
      await play(first, false);
      if (view(day).copa.due) {
        await restore(day);
        await play('fast', true);
      }
      for (let count = 0; count < 3 && view(day).copa.due; count++) day = skip(day);
      assert.equal(view(day).state, 'finished');
      await restore(day);
      await tap(button('Finish season'));
      await page.waitForFunction(key => !JSON.parse(localStorage.getItem(key)).pendingPlayedLeague, key);
      const closed = await read();
      const row = closed.seasons.at(-1);
      const path = game.readCupRun(row);
      const tie = path.stages[index];
      const score = index ? tie : path.opening;
      assert.deepEqual(path.copa.games.filter(g => g.single).map(g => g.single), day.pendingPlayedLeague.copa.opening);
      await resume();
      await tap(page.getByRole('button', { name: /Season replays/i }));
      await tap(page.locator('[data-replay-row]').first());
      await tap(page.locator('[data-centre-competition="domestic"]').first());
      const detail = page.getByRole('dialog', { name: 'Copa del Rey', exact: true });
      await tap(detail.locator('[data-centre-cup-open="' + index + '"]'));
      assert.ok((await detail.innerText()).includes('Rating '));
      await tap(detail.getByRole('button', { name: 'Replay cup tie' }));
      const replay = detail.getByRole('region', { name: 'Cup replay' });
      assert.ok((await replay.innerText()).includes('Kickoff'));
      await tap(replay.getByRole('button', { name: 'Skip to end' }));
      await replay.getByText('Replay complete', { exact: true }).waitFor();
      assert.equal(await replay.locator('strong').innerText(), tie.pensFor !== undefined
        ? tie.pensFor + '-' + tie.pensAgainst : score.for + '-' + score.against);
      await show(replay);
      await photo('replay');
      assert.deepEqual((await read()).seasons.at(-1), row);
      assert.deepEqual(errors, []);
      console.log(label, width, result, 'replayed');
    } catch (error) {
      await photo('failed');
      console.error(label, errors.slice(0, 2), (await page.locator('body').innerText()).slice(0, 870));
      throw error;
    } finally { await context.close(); }
  }
} finally { await browser.close(); }
