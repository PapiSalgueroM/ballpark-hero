// Run against a local build. Ignore real network requests and never touch player storage.
import assert from 'node:assert/strict';
import { chromium, webkit } from '../lib/playwrightLoader.mjs';
import { phone } from './soccerCareerGermanEntryBrowser.mjs';
import { game } from './soccerCareerSerieA.mjs';
import { lastDay, play } from './soccerCareerFrenchSurvival.mjs';

const reims = process.argv.includes('--2024');
const direct = process.argv.includes('--2016');
const dijon = process.argv.includes('--2018');
const nice = process.argv.includes('--2025');
const reduced = nice || reims || process.argv.includes('--2023');
const awayRule = reduced ? 'No away goals rule.' : 'Away goals count.';
const next = process.argv.includes('--2021');
const engine = process.argv.includes('--webkit') ? webkit : chromium;
const browser = await engine.launch(engine === webkit && process.env.WEBKIT_PATH ? { executablePath: process.env.WEBKIT_PATH } : {});
try {
  for (const [club, n, width, position = 'ST'] of direct ? [
    ['Lorient', 163, 320], ['Lorient', 130, 328], ['Guingamp', 114, 390], ['Dijon', 515, 1080, 'CB'],
  ] : dijon ? [
    ['Dijon', 597, 320], ['Dijon', 642, 328], ['Caen', 137, 390], ['Amiens', 67, 1080],
  ] : nice ? [
    ['Lorient', 20, 320, 'CM'], ['Paris FC', 118, 328], ['Metz', 58, 390], ['Nantes', 461, 1080, 'CB'],
  ] : reims ? [
    ['Saint-Étienne', 450, 320, 'CM'], ['Angers', 305, 328], ['Saint-Étienne', 42, 390], ['Nantes', 29, 1080],
  ] : reduced ? [
    ['Metz', 304, 320], ['Montpellier', 30, 328], ['Strasbourg', 79, 390], ['Metz', 168, 1080],
  ] : next ? [
    ['Clermont', 1695, 320], ['Troyes', 181, 328], ['Bordeaux', 17, 390], ['Clermont', 219, 1080],
  ] : [['Brest', 27, 320], ['Lorient', 299, 328], ['Nantes', 290, 1080]]) {
    const day = lastDay(club, n, true, position, direct ? 2016 : dijon ? 2018 : nice ? 2025 : reims ? 2024 : reduced ? 2023 : next ? 2021 : 2020);
    const expected = play(day).seasons.at(-1);
    const reference = game.playedLeagueView(expected.playedLeague).survival;
    const { tie } = reference;
    const tag = [engine.name(), club, width].join('-');
    const { context, page, resume, tap, show, errors, read, key } = await phone(browser, game, day, width, tag);
    const live = page.locator('[data-live-minute]');
    const button = name => page.getByRole('button', { name, exact: true });
    const photo = async part => process.env.SHOTS && page.screenshot({ path: process.env.SHOTS + '/' + tag + '-' + part + '.png' });
    async function submit(target) {
      const previous = await page.evaluate(k => localStorage.getItem(k), key);
      await tap(target);
      await page.waitForFunction(([k, old]) => localStorage.getItem(k) !== old, [key, previous]);
      return read();
    }
    async function call(side, count) {
      const next = await submit(button('Let it play'));
      assert.equal(next.pendingPlayedLeague.survivalLive[side].length, count);
      return next;
    }
    async function leg(side, date) {
      await live.waitFor();
      assert.ok((await live.locator('[data-live-final-ground]').innerText()).includes(date));
      await tap(button('Pause'));
      await tap(button('Match speed 1×'));
      await tap(button('Match speed 2×'));
      await tap(button('Resume'));
      await show(button('Let it play'));
      await photo(side);
      await call(side, 1);
      await tap(button('Start second half'));
      await call(side, 2);
    }
    try {
      await resume();
      const offer = page.getByRole('region', { name: 'Relegation playoff' });
      await show(offer);
      const text = await offer.innerText();
      const dates = direct ? ['25 May', '28 May'] : dijon ? ['21 May', '24 May', '30 May', '2 Jun'] : nice ? ['12 May', '15 May', '26 May', '29 May'] : reims ? ['14 May', '17 May', '21 May', '29 May'] : reduced ? ['21 May', '24 May', '30 May', '2 Jun'] : next ? ['17 May', '20 May', '26 May', '29 May'] : ['18 May', '21 May', '27 May', '30 May'];
      for (const part of [...dates, 'Travel to ' + tie.first, awayRule]) assert.ok(text.includes(part));
      if (direct) {
        assert.equal(tie.first, 'Troyes');
        assert.match(text, /qualified directly/);
        assert.doesNotMatch(text, /Ligue 2 playoff/);
        assert.equal(!!tie.shootout, n === 163);
        assert.equal(!!tie.extraTime, n === 163 || n === 130);
        assert.equal(!!tie.awayGoals, n === 114 || n === 515);
      } else if (dijon) {
        for (const team of ['Lens', 'Paris FC', 'Troyes']) assert.ok(text.includes(team));
        assert.equal(!!tie.shootout, n === 642);
        assert.equal(!!tie.awayGoals, n === 137 || n === 67);
        if (n === 597) assert.equal(tie.first, 'Lens');
      } else if (nice) {
        assert.ok(text.includes('Saint-Étienne') && text.includes('Red Star') && text.includes('Rodez'));
        assert.ok(!tie.awayGoals);
        assert.equal(!!tie.shootout, n === 20);
        assert.equal(!!tie.extraTime, n === 20 || n === 118);
      } else if (reims) {
        assert.ok(text.includes('Metz') && text.includes('Guingamp') && text.includes('Dunkerque'));
        assert.ok(!tie.awayGoals);
        assert.equal(!!tie.shootout, n === 450);
        assert.equal(!!tie.extraTime, n === 450 || n === 305);
      } else if (reduced) {
        assert.ok(text.includes('Rodez') && text.includes('Paris FC') && text.includes('Saint-Étienne'));
        assert.ok(!tie.awayGoals);
        assert.equal(!!tie.shootout, n === 304);
        assert.equal(!!tie.extraTime, n === 304 || n === 30);
      }
      if (next) {
        assert.ok(text.includes('Sochaux') && text.includes('Paris FC') && text.includes('Auxerre'));
        if (n === 1695) assert.ok(tie.shootout && tie.extraTime);
        if (n === 181 || n === 219) assert.ok(tie.awayGoals);
      }
      await photo('offer');
      await tap(button('Table'));
      await page.getByText(/Relegation playoff vs/).waitFor();
      if (direct || dijon) {
        await page.getByText(/17th stays up. 18th enters/).waitFor();
        const row = page.locator('[data-played-league-place="18"]');
        assert.equal(await row.getAttribute('data-played-league-table-club'), club);
        assert.ok((await row.innerText()).includes('Playoff'));
      }
      if (reduced) {
        await page.getByText(/15th stays up. 16th enters/).waitFor();
        const row = page.locator('[data-played-league-place="16"]');
        assert.equal(await row.getAttribute('data-played-league-table-club'), club);
        assert.ok((await row.innerText()).includes('Playoff'));
      }
      assert.equal(await page.locator('[data-french-playoff]').count(), 0);
      await tap(button('Matchday'));
      await submit(button('Play the first leg'));
      await leg('away', direct ? '25 May 2017' : dijon ? '30 May 2019' : nice ? '26 May 2026' : reims ? '21 May 2025' : reduced ? '30 May 2024' : next ? '26 May 2022' : '27 May 2021');
      const back = await submit(button('Start second leg'));
      assert.equal(back.pendingPlayedLeague.survivalLive.leg, 2);
      await resume();
      await live.waitFor();
      assert.deepEqual((await read()).pendingPlayedLeague, back.pendingPlayedLeague);
      const info = live.locator('[data-live-playoff]');
      assert.ok((await info.innerText()).includes(awayRule));
      assert.ok((await info.innerText()).includes('First leg · ' + club + ' ' + [...tie.leg1].reverse().join('-') + ' ' + tie.first));
      await leg('home', direct ? '28 May 2017' : dijon ? '2 Jun 2019' : nice ? '29 May 2026' : reims ? '29 May 2025' : reduced ? '2 Jun 2024' : next ? '29 May 2022' : '30 May 2021');
      if (tie.extraTime) {
        const extra = await submit(button('Play extra time'));
        const minute = game.survivalMatchView(extra).match.stop.minute;
        if (minute > 105) await tap(button('Start second half'));
        await call('home', 3);
        if (minute <= 105) await tap(button('Start second half'));
        if ((direct || reduced) && !tie.shootout) {
          assert.equal(n, direct ? 130 : nice ? 118 : reims ? 305 : 30);
          assert.equal(await button('Centre').count(), 0);
        } else {
          const kicked = await submit(button('Centre'));
          await resume();
          await live.locator('[data-final-shootout]').waitFor();
          assert.deepEqual((await read()).pendingPlayedLeague, kicked.pendingPlayedLeague);
          await photo('shootout');
        }
      }
      await button('Confirm result').waitFor();
      const result = await info.innerText();
      assert.ok(result.includes('Aggregate · ' + club + ' ' + [...tie.aggregate].reverse().join('-') + ' ' + tie.first));
      assert.ok(result.includes(tie.winner === club ? 'You stay up' : 'You go down'));
      assert.ok(result.includes(tie.awayGoals ? 'on away goals.' : tie.shootout ? 'on penalties.' : 'on aggregate.'));
      await show(info);
      await photo('result');
      const end = (await submit(button('Confirm result'))).seasons.at(-1);
      assert.deepEqual(end.playedLeague, expected.playedLeague);
      assert.deepEqual(end.cupRun, expected.cupRun);
      await resume();
      await tap(page.getByRole('button', { name: /Season replays/i }));
      await tap(page.locator('[data-replay-row]').first());
      const review = page.locator('[data-french-playoff]');
      await show(review);
      const history = await review.innerText();
      assert.ok(history.includes(awayRule));
      if (direct) {
        assert.match(history, /18th in Ligue 1 vs Troyes/);
        assert.doesNotMatch(history, /Ligue 2 playoff/);
      }
      assert.ok(history.includes((reduced ? '16th' : '18th') + ' in Ligue 1'));
      assert.ok(history.includes('First leg · ' + dates.at(-2) + ' · ' + tie.first + ' ' + tie.leg1.join('-') + ' ' + club));
      assert.ok(history.includes('Second leg · ' + dates.at(-1) + ' · ' + club + ' ' + tie.leg2.join('-') + ' ' + tie.first));
      assert.ok(history.includes('Away · 90 min') && history.includes('Home · ' + (tie.extraTime ? 120 : 90) + ' min'));
      if (tie.shootout) {
        assert.ok(history.includes('Penalties · ' + club + ' ' + tie.shootout.join('-') + ' ' + tie.first));
        await tap(review.getByText('Review the shootout'));
      }
      await photo('archive');
      assert.deepEqual(errors, []);
      console.log(tag, tie.first, tie.leg1, tie.leg2, tie.winner, tie.shootout ?? (tie.awayGoals ? 'away goals' : 'aggregate'), 'both legs, reload, verdict and archive checked');
    } catch (error) {
      console.error(tag, errors, (await page.locator('body').innerText()).slice(-1050));
      await photo('failure');
      throw error;
    } finally { await context.close(); }
  }
} finally { await browser.close(); }
