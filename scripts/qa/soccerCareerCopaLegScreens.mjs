// Use the built site on loopback. No network, accounts or live player saves.
import assert from 'node:assert/strict';
import { chromium, webkit } from '../lib/playwrightLoader.mjs';
import { phone } from './soccerCareerGermanEntryBrowser.mjs';
import { checkReplayScreen } from './soccerCareerCopaReplay.mjs';
import { saves, game, view, clubs, act, datedMadrid, nextCopa } from './soccerCareerSpanishFixture.mjs';

const engine = process.argv.includes('--webkit') ? webkit : chromium;
const browser = await engine.launch(engine === webkit && process.env.WEBKIT_PATH
  ? { executablePath: process.env.WEBKIT_PATH } : {});
function skip(day) {
  const fixture = view(day).copa.next.fixture;
  const review = act(day, clubs, { kind: 'copa-sim', fixture });
  return nextCopa(act(review, clubs, { kind: 'copa-continue', fixture }));
}
function opening(year, draw, stage) {
  const random = Math.random, clock = Date.now;
  try {
    Date.now = () => 1800000000000;
    let start = nextCopa(datedMadrid(year, draw, year < 2019 ? 2 : true, year < 2010 ? 8 : year <= 2011 ? 7 : year <= 2015 ? 6 : year === 2016 ? 5 : year === 2017 ? 4 : year === 2018 ? 3 : 2));
    for (let i = 0; i < stage; i++) start = skip(start);
    return start;
  } finally { Date.now = clock; Math.random = random; }
}

try {
  for (const [year, draw, width, first, second, result, index = 2, expected, verdict, awayAfterExtra = false] of process.argv.includes('--historic-rounds') ? [
    [2007, 11450, 320, 'fast', 'fast', '3-1 on penalties', 0, 'Real Madrid 2-2 Mallorca', 'in the quarter-finals on penalties'],
    [2008, 11606, 328, 'fast', 'fast', 'Away goals', 0, 'Real Betis 1-1 Real Madrid', 'out on away goals'],
    [2009, 11420, 390, 'fast', 'fast', 'After extra time', 0, 'Racing Santander 4-3 Real Madrid', 'out on aggregate'],
  ] : process.argv.includes('--older-rounds') ? [
    [2010, 11471, 328, 'fast', 'fast', 'Away goals', 0, 'Levante 1-1 Real Madrid', 'in the quarter-finals on away goals'],
    [2011, 11606, 320, 'fast', 'fast', 'After extra time', 0, 'Malaga 2-3 Real Madrid', 'in the quarter-finals on aggregate'],
    [2010, 11470, 390, 'fast', 'fast', '3-4 on aggregate', 0, 'Levante 4-3 Real Madrid', 'out on aggregate'],
  ] : process.argv.includes('--early-rounds') ? [
    [2012, 11422, 320, 'fast', 'fast', '5-4 on aggregate', 0, 'Real Madrid 5-4 Celta Vigo', 'in the quarter-finals on aggregate'],
    [2013, 11606, 390, 'fast', 'fast', 'Away goals', 0, 'Osasuna 1-1 Real Madrid', 'in the quarter-finals on away goals', true],
    [2014, 11420, 328, 'fast', 'fast', 'Away goals', 0, 'Real Madrid 4-4 Atletico Madrid', 'out on away goals'],
  ] : process.argv.includes('--two-leg-rounds') ? [
    [2015, 11606, 320, 'fast', 'fast', 'Away goals', 0, 'Celta Vigo 4-4 Real Madrid', 'out on away goals'],
    [2016, 11593, 320, 'fast', 'fast', 'Away goals', 1, 'Real Madrid 2-2 Barcelona', 'in the semi-finals on away goals'],
    [2016, 11606, 390, 'fast', 'fast', 'Away goals', 0, 'Sevilla 1-1 Real Madrid', 'out on away goals'],
    [2016, 11420, 328, 'fast', 'fast', '6-5 on penalties', 0, 'Sevilla 2-2 Real Madrid', 'in the quarter-finals on penalties'],
    [2017, 11422, 320, 'fast', 'fast', 'Away goals', 1, 'Real Madrid 4-4 Atletico Madrid', 'in the semi-finals on away goals'],
    [2017, 11451, 328, 'fast', 'fast', '5-4 on penalties', 1, 'Real Madrid 2-2 Sevilla', 'in the semi-finals on penalties'],
    [2017, 11420, 390, 'fast', 'fast', 'After extra time', 1, 'Atletico Madrid 3-2 Real Madrid', 'out on aggregate'],
    [2018, 11422, 320, 'fast', 'fast', 'Away goals', 0, 'Leganés 2-2 Real Madrid', 'in the quarter-finals on away goals'],
    [2018, 11423, 390, 'fast', 'fast', 'After extra time', 1, 'Real Madrid 4-3 Sevilla', 'in the semi-finals on aggregate'],
    [2018, 11471, 328, 'fast', 'fast', '6-7 on penalties', 0, 'Leganés 3-3 Real Madrid', 'out on penalties'],
  ] : [
    [2019, 11471, 320, 'commit', 'fast', '3-2 on aggregate'],
    [2024, 11443, 328, 'fast', 'fast', '10-9 on penalties'],
    [2025, 11422, 390, 'fast', 'fast', '2-4 on penalties'],
  ]) {
    let day = opening(year, draw, year < 2019 ? index * 2 : 2);
    const label = 'copa-legs-' + year + '-' + (year < 2019 ? draw + '-' : '') + engine.name();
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
    const leg = async (choice, back) => {
      const ready = view(day).copa.next;
      const name = back ? 'Play second leg' : 'Play first leg';
      await show(button(name));
      const banner = page.locator('[data-copa-match="ready"]');
      assert.ok((await banner.innerText()).includes(ready.opponent));
      if (year < 2010) {
        const dates = year === 2007 ? ['2008-01-10', '2008-01-16'] :
          year === 2008 ? ['2009-01-07', '2009-01-14'] : ['2010-01-06', '2010-01-13'];
        assert.equal(ready.date, dates[Number(back)]);
        assert.equal(await banner.locator('time').first().getAttribute('datetime'), ready.date);
        const note = banner.locator('[data-copa-route]');
        if (back || year === 2007) assert.equal(await note.count(), 0);
        else {
          assert.match(await note.innerText(), year === 2008 ? /Real Unión.*away goals/ : /Alcorcón.*4-1 on aggregate/);
          assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
        }
      } else if (year <= 2011) {
        const dates = year === 2010 ? ['2010-12-22', '2011-01-06'] : ['2012-01-03', '2012-01-10'];
        assert.equal(ready.date, dates[Number(back)]);
        assert.equal(await banner.locator('time').first().getAttribute('datetime'), ready.date);
        assert.equal(await banner.locator('[data-copa-route]').count(), 0);
      }
      if (year === 2012) {
        const expectedDate = back ? '2013-01-09' : '2012-12-12';
        assert.equal(ready.date, expectedDate);
        assert.equal(await banner.locator('time').first().getAttribute('datetime'), expectedDate);
        assert.equal(await banner.locator('[data-copa-route]').count(), 0);
      }
      if (year === 2015 && index === 0) {
        assert.equal(ready.date, back ? '2016-01-13' : '2016-01-07');
        const note = banner.locator('[data-copa-route]');
        if (back) assert.equal(await note.count(), 0);
        else {
          assert.match(await note.innerText(), /suspended player and Cádiz went through.*your career, Madrid took their spot/);
          assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
        }
      }
      assert.equal(await banner.locator('[data-copa-score]').count(), 0);
      await photo(back ? 'second' : 'first');
      await tap(button(name));
      const meta = page.locator('[data-live-playoff]');
      await meta.waitFor();
      const text = await meta.innerText();
      assert.ok(text.includes(year <= 2019 ? 'Away goals count.' : 'No away goals rule.'));
      if (year < 2019) {
        const round = index ? 'Quarter-final' : 'Round of 16';
        assert.ok(text.includes(round));
        assert.ok((await page.locator('[data-live-final-ground]').innerText()).includes(ready.ground));
        assert.equal(ready.round, round + (back ? ' · Leg 2' : ' · Leg 1'));
      }
      if (back) assert.ok(text.includes('First leg · Real Madrid ' + ready.firstLeg));
      else assert.ok(text.includes(ready.ground === 'Home' ? 'You host first' : 'You’re away first'));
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
      const shootout = back && result.includes('on penalties');
      // In 2013 the return is 0-0 at 90 minutes. Both clubs score in extra time.
      const extra = shootout || (back && (result === 'After extra time' || awayAfterExtra));
      if (extra) {
        await tap(button('Play extra time'));
        await speed();
        const minute = view(await read()).copa.live.match.stop.minute;
        if (minute > 105) await tap(button('Start second half'));
        await call();
        if (minute <= 105) await tap(button('Start second half'));
        if (shootout) await tap(page.locator('[data-final-shootout]').getByRole('button', { name: 'Left' }));
        await button('Confirm result').waitFor();
        const finished = (await read()).pendingPlayedLeague.copa.active;
        await resume();
        await meta.waitFor();
        const restored = await read();
        assert.deepEqual(restored.pendingPlayedLeague.copa.active, finished);
        const live = view(restored).copa.live;
        assert.ok(live.extra && !live.match.stop);
        // The save resumes at the last call or penalty, not at the
        // presentation clock. A call before 105' still has a break ahead.
        assert.equal(live.match.startMinute, shootout ? 120 : minute);
        if (live.match.startMinute < 105) {
          await tap(button('Start second half'));
          assert.deepEqual((await read()).pendingPlayedLeague.copa.active, finished);
        }
      }
      await button('Confirm result').waitFor();
      if (back) {
        if (verdict) assert.ok((await meta.innerText()).includes(verdict), await meta.innerText());
        const score = expected ?? (year === 2019 ? 'Real Madrid 3-2 Barcelona' : year === 2024
          ? 'Real Madrid 2-2 Real Betis' : 'Barcelona 2-2 Real Madrid');
        assert.ok((await meta.innerText()).includes('Aggregate · ' + score));
        await show(meta);
        await photo('aggregate');
      }
      await tap(button('Confirm result'));
      const review = page.locator('[data-copa-match="result"]');
      await review.waitFor();
      await resume();
      await show(review.locator('[data-copa-mark]'));
      const words = await review.innerText();
      assert.ok(words.includes(extra ? '120 min' : '90 min'));
      if (back) assert.ok(words.includes(result), words);
      await photo(back ? 'review' : 'first-review');
      await tap(button('Back to La Liga'));
      await page.locator('[data-copa-trail]').waitFor({ state: 'attached' });
      day = nextCopa(await read());
    };
    try {
      await resume();
      await leg(first, false);
      await restore(day);
      await leg(second, true);
      for (let left = year < 2019 ? 5 : 1; left && view(day).copa.due; left--) day = skip(day);
      assert.equal(view(day).state, 'finished');
      await restore(day);
      await tap(button('Finish season'));
      await page.waitForFunction(key => !JSON.parse(localStorage.getItem(key)).pendingPlayedLeague, key);
      const closed = await read();
      const row = closed.seasons.at(-1);
      const path = game.readCupRun(row);
      const tie = path.stages[index];
      const line = index ? tie : path.opening;
      if (year < 2019) {
        const saved = game.copaGameFor(path.copa, row.club, tie.stage);
        assert.deepEqual(saved.sheets, day.pendingPlayedLeague.copa.opening.slice(index * 2, index * 2 + 2));
      } else assert.deepEqual(path.copa.games.find(g => g.sheets).sheets, day.pendingPlayedLeague.copa.sheets);
      await resume();
      await tap(page.getByRole('button', { name: /Season replays/i }));
      await tap(page.locator('[data-replay-row]').first());
      await tap(page.locator('[data-centre-competition="domestic"]').first());
      const detail = page.getByRole('dialog', { name: 'Copa del Rey', exact: true });
      await tap(detail.locator('[data-centre-cup-open="' + index + '"]'));
      assert.ok((await detail.innerText()).includes('Leg 2 · Rating '));
      await tap(detail.getByRole('button', { name: 'Replay cup tie' }));
      const replay = detail.getByRole('region', { name: 'Cup replay' });
      assert.ok((await replay.innerText()).includes('Leg 1 · Kickoff'));
      await checkReplayScreen({ page, replay, closed, index, photo, label });
      await tap(replay.getByRole('button', { name: 'Skip to end' }));
      await replay.getByText('Replay complete', { exact: true }).waitFor();
      assert.equal(await replay.locator('strong').innerText(), tie.pensFor !== undefined
        ? tie.pensFor + '-' + tie.pensAgainst : line.for + '-' + line.against);
      assert.equal(await replay.locator('dl').count(), 0);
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
