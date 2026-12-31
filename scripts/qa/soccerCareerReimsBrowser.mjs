// Play the cup between the playoff legs (Reims) or before both (Paris FC).
import assert from 'node:assert/strict';
import { chromium, webkit } from '../lib/playwrightLoader.mjs';
import { phone } from './soccerCareerGermanEntryBrowser.mjs';
import { game } from './soccerCareerSerieA.mjs';
import { frenchStart } from './soccerCareerCoupe.mjs';
import { liveSeason } from './soccerCareerCoppaLive.mjs';

const paris = process.argv.includes('--2025');
const lorient = process.argv.includes('--2016');
const season = lorient ? liveSeason(2016, 'Lorient', 'sim', 1300, undefined, {
  ...frenchStart('Lorient', 2016), playerName: 'Jo 1300', historicalCoupe2016: 1, frenchSurvival2016: 1,
}) : paris ? liveSeason(2025, 'Paris FC', 'sim', 721, undefined, {
  ...frenchStart('Paris FC', 2025), playerName: 'Cam Tbba', historicalCoupe2025: 1, frenchSurvival2025: 1,
}) : liveSeason(2024, 'Reims', 'sim', 11422, undefined, {
  ...frenchStart('Reims', 2024), playerName: 'Cam Wxba', historicalCoupe2024: 1, frenchSurvival2024: 1,
});
const initial = paris ? season.rounds[3].state : season.beforePlayoff;
const league = game.readPendingPlayedLeague(initial);
assert.equal(league.ownPlace, lorient ? 18 : 16);
const [club, opponent, away, finalDay, home, year] = lorient
  ? ['Lorient', 'Troyes', 24, 27, 30, 2017] : ['Reims', 'Metz', 21, 24, 29, 2025];
const finalDate = finalDay + ' May ' + year;
if (lorient) assert.equal(league.frenchPlayoffMoved, true);
const engine = process.argv.includes('--webkit') ? webkit : chromium;
const browser = await engine.launch(engine === webkit && process.env.WEBKIT_PATH ? { executablePath: process.env.WEBKIT_PATH } : {});
try {
  for (const [width, legs, cup] of [[320, true, true], [328, true, false], [390, false, true], [1080, false, false]]) {
    const tag = engine.name() + (paris ? '-paris-fc-' : lorient ? '-lorient-' : '-reims-') + width;
    const { context, page, resume, tap, show, errors, read, key } = await phone(browser, game, initial, width, tag);
    const button = name => page.getByRole('button', { name, exact: true });
    const live = page.locator('[data-live-minute]');
    const snap = async part => process.env.SHOTS && page.screenshot({ path: process.env.SHOTS + '/' + tag + '-' + part + '.png' });
    const view = async () => game.readPendingPlayedLeague(await read());
    async function submit(name) {
      const before = await page.evaluate(k => localStorage.getItem(k), key);
      await tap(button(name));
      await page.waitForFunction(([k, old]) => localStorage.getItem(k) !== old, [key, before]);
      return read();
    }
    async function reopen() {
      const state = await read();
      await resume();
      assert.deepEqual((await read()).pendingPlayedLeague, state.pendingPlayedLeague);
    }
    async function match(day, end, expected) {
      const ground = live.locator('[data-live-final-ground]');
      await ground.waitFor();
      assert.ok((await ground.innerText()).includes(day + ' May ' + (paris ? 2026 : year)));
      if (day === home) assert.ok((await live.innerText()).includes(expected));
      await tap(button('Pause'));
      await tap(button('Match speed 1×'));
      await tap(button('Match speed 2×'));
      await tap(button('Resume'));
      const prompt = live.getByRole('button', { name: /^(Start second half|Let it play|Confirm result|Play extra time|Left|Start second leg|Go to the cup final)$/ });
      for (let i = 0; i < 14; i++) {
        await prompt.waitFor();
        const label = await prompt.innerText();
        if (label === end) {
          await show(prompt);
          await snap('day-' + day);
          return submit(label);
        }
        if (label === 'Start second half') await tap(prompt);
        else {
          assert.ok(['Let it play', 'Play extra time', 'Left'].includes(label), label);
          await submit(label);
        }
      }
      throw Error('No whistle on ' + day);
    }
    try {
      await resume();
      if (paris) {
        const panel = page.locator('[data-coppa-match="offer"]');
        await show(panel);
        for (const part of ['Lens', 'Saint-Denis', '22 May 2026']) assert.ok((await panel.innerText()).includes(part));
        assert.equal((await view()).survivalOffer, undefined);
        assert.equal((await view()).coppa[3][0].result, undefined);
        assert.equal((await view()).frenchPlayoff, undefined);
        await snap('cup');
        if (cup) {
          await submit('Play the final');
          await match(22, 'Confirm result');
        } else await submit('Sim match');
        await reopen();
        const final = (await view()).coppaMatch.review;
        assert.ok(final);
        await submit('Back to season review');
        await reopen();
        const offer = page.getByRole('region', { name: 'Relegation playoff' });
        await show(offer);
        const copy = await offer.innerText();
        for (const part of ['Travel to Saint-Étienne', '26 May', '29 May']) assert.ok(copy.includes(part));
        assert.equal(await page.locator('[data-french-playoff],[data-coppa-match]').count(), 0);
        assert.deepEqual((await view()).table, league.table);
        await snap('schedule');
        let done;
        if (legs) {
          await submit('Play the first leg');
          const second = await match(26, 'Start second leg');
          await reopen();
          const first = game.survivalMatchView(second).playoff.firstLeg;
          done = await match(29, 'Confirm result', 'Paris FC ' + first.join('-') + ' Saint-Étienne');
        } else done = await submit('Finish season');
        const row = done.seasons.at(-1);
        const archive = game.playedLeagueView(game.readCareerPlayedLeague(row));
        assert.equal(!!archive.survival, legs);
        assert.equal(row.leagueApps, league.stats.apps);
        assert.deepEqual(archive.table, league.table);
        const last = game.readCupRun(row).coppa.field[3][0];
        assert.deepEqual(last.teams, ['Lens', 'Paris FC']);
        assert.deepEqual(last.legs[0].sheet, final.sheet);
        assert.deepEqual(last.total, [...final.score].reverse());
        assert.equal(done.phone.world.cups['Ligue 1'], last.winner);
        await resume();
        await tap(page.getByRole('button', { name: /Season replays/i }));
        await tap(page.locator('[data-replay-row]').first());
        const history = page.locator('[data-french-playoff]');
        await show(history);
        assert.ok((await history.innerText()).includes('26 May · Saint-Étienne ' + archive.frenchPlayoff.leg1.join('-') + ' Paris FC'));
        assert.ok((await history.innerText()).includes('29 May · Paris FC ' + archive.frenchPlayoff.leg2.join('-') + ' Saint-Étienne'));
        await snap('archive');
        assert.deepEqual(errors, []);
        console.log(tag, 'playoff', legs ? 'live' : 'sim', 'cup', cup ? 'live' : 'sim', 'champion', last.winner,
          'stayed up', archive.frenchPlayoff.winner, '22, 26 and 29 May checked');
        continue;
      }
      const offer = page.getByRole('region', { name: 'Relegation playoff' });
      await show(offer);
      const copy = await offer.innerText();
      for (const part of ['Travel to ' + opponent, away + ' May', finalDate, home + ' May', ...(lorient ? ['two full days off'] : [])]) assert.ok(copy.includes(part));
      assert.equal(await page.locator('[data-french-playoff],[data-coppa-match]').count(), 0);
      await snap('schedule');
      if (legs) {
        await submit('Play the first leg');
        await match(away, 'Go to the cup final');
      } else await submit('Sim both legs and go to the final');
      await reopen();
      const panel = page.locator('[data-coppa-match="offer"]');
      await show(panel);
      for (const part of ['PSG', 'Saint-Denis', finalDate, home + ' May']) assert.ok((await panel.innerText()).includes(part));
      const pending = await view();
      const first = pending.betweenLegs.firstLeg;
      const score = club + ' ' + first.join('-') + ' ' + opponent;
      assert.ok((await panel.innerText()).includes(score));
      assert.equal(pending.betweenLegs.simulated, !legs);
      assert.equal(pending.frenchPlayoff, undefined);
      assert.equal(pending.coppa[3][0].result, undefined);
      await snap('cup');
      if (cup) {
        await submit('Play the final');
        await match(finalDay, 'Confirm result');
      } else await submit('Sim match');
      await reopen();
      const review = page.locator('[data-coppa-match="result"]');
      await show(review);
      assert.ok((await review.innerText()).includes(score));
      assert.equal((await view()).frenchPlayoff, undefined);
      const final = (await view()).coppaMatch.review;
      assert.ok(final);
      await submit(legs ? 'Play the second leg' : 'Back to season review');
      await reopen();
      assert.deepEqual((await view()).table, league.table);
      assert.equal((await view()).survivalOffer, undefined);
      const done = legs ? await match(home, 'Confirm result', score) : await submit('Finish season');
      const row = done.seasons.at(-1);
      const archive = game.playedLeagueView(game.readCareerPlayedLeague(row));
      assert.equal(!!archive.survival, legs);
      assert.equal(row.leagueApps, league.stats.apps);
      assert.deepEqual(archive.table, league.table);
      assert.deepEqual(archive.frenchPlayoff.leg1, [...first].reverse());
      const last = game.readCupRun(row).coppa.field[3][0];
      assert.deepEqual(last.teams, lorient ? ['Lorient', 'PSG'] : ['PSG', 'Reims']);
      assert.deepEqual(last.legs[0].sheet, final.sheet);
      assert.deepEqual(last.total, lorient ? final.score : [...final.score].reverse());
      assert.equal(done.phone.world.cups['Ligue 1'], last.winner);
      await resume();
      await tap(page.getByRole('button', { name: /Season replays/i }));
      await tap(page.locator('[data-replay-row]').first());
      const history = page.locator('[data-french-playoff]');
      await show(history);
      assert.ok((await history.innerText()).includes(away + ' May · ' + opponent + ' ' + archive.frenchPlayoff.leg1.join('-') + ' ' + club));
      assert.ok((await history.innerText()).includes(home + ' May · ' + club + ' ' + archive.frenchPlayoff.leg2.join('-') + ' ' + opponent));
      await snap('archive');
      assert.deepEqual(errors, []);
      console.log(tag, 'playoff', legs ? 'live' : 'sim', 'cup', cup ? 'live' : 'sim', score, 'champion', last.winner,
        'stayed up', archive.frenchPlayoff.winner, [away, finalDay, home], 'May checked');
    } catch (err) {
      console.error(tag, errors, (await page.locator('body').innerText()).slice(-950));
      await snap('failure');
      throw err;
    } finally { await context.close(); }
  }
} finally { await browser.close(); }
