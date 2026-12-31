import assert from 'node:assert/strict';
import { chromium, webkit } from '../lib/playwrightLoader.mjs';
import { phone } from './soccerCareerGermanEntryBrowser.mjs';

// These names and calls reach the four outcomes in each venue order.
// No edits to the resulting bracket, season, fixtures or scores.
const cases = [
  [2005, 0, 'attack', 'attack', 'on aggregate'],
  [2005, 2, 'attack', 'attack', 'on away goals'],
  [2005, 21, 'contain', 'balance', 'after extra time'],
  [2005, 2, 'contain', 'attack', 'on penalties'],
  [2006, 0, 'attack', 'attack', 'on aggregate'],
  [2006, 0, 'attack', 'contain', 'on away goals'],
  [2006, 15, 'balance', 'contain', 'after extra time'],
  [2006, 9, 'attack', 'attack', 'on penalties'],
];

export async function verifyQualifyingReplays(game, bremen, fullSeason) {
  const engine = process.argv.includes('--webkit') ? webkit : chromium;
  const browser = process.argv.includes('--qualifier-browser')
    ? await engine.launch(engine === webkit ? { executablePath: process.env.WEBKIT_PATH } : {}) : null;
  try {
    for (const [year, id, one, two, reason] of cases) {
      const club = year === 2005 ? 'Werder Bremen' : 'Hamburg';
      const state = fullSeason({ ...bremen, currentClub: club, playerName: 'Player ' + id,
        seasons: bremen.seasons.map(s => ({ ...s, year: s.year + year - 2005 })) }, false, [one, two]);
      const row = state.seasons.at(-1);
      const competition = game.savedSeasonCompetitions(state, row).find(c => c.id === 'qualifying');
      const tie = game.leaguePathView(row.clubCupRun.qualifying).rounds[0][0];
      const side = tie.teams.indexOf(club);
      const goals = [tie.aggregate[side], tie.aggregate[1 - side]];
      const leg = tie.legs[1];
      const home = year === 2005;
      assert.equal(leg.home === club, home);
      const verdict = (tie.winner === club ? 'Through ' : 'Out ') + reason;
      const { returnLeg, steps } = game.savedCupReplay(state, row, competition, 1);
      assert.equal(returnLeg.qualifier.decision, verdict);
      assert.equal(steps.length, 2 + Number(!!leg.extra) + Number(!!leg.shootout));
      const wrong = structuredClone(competition);
      wrong.matches[1].home = !home;
      assert.deepEqual(game.savedCupReplay(state, row, wrong, 1), { steps: [], notes: [] });
      wrong.matches[1].home = home;
      wrong.matches[1].goalsAgainst++;
      assert.deepEqual(game.savedCupReplay(state, row, wrong, 1), { steps: [], notes: [] });
      const regulation = goals.map((g, i) => g - (leg.extra?.[home ? i : 1 - i] ?? 0));
      const totals = [null, regulation, ...(leg.extra ? [goals] : []), ...(leg.shootout ? [goals] : [])];
      assert.deepEqual(steps.map((_, i) => game.runningAggregate(steps, returnLeg, i)), totals);
      console.log('QUALIFIER', year, club, home ? 'home' : 'away', verdict, JSON.stringify(totals));
      if (browser) await checkPhone(browser, game, state, steps, home, totals, verdict, id);
    }
  } finally { await browser?.close(); }
}

async function checkPhone(browser, game, state, steps, home, totals, verdict, id) {
  const row = state.seasons.at(-1);
  const width = home ? 320 : 390;
  const tag = [row.year, id, verdict.split(' ').at(-1)].join('-');
  const { context, page, errors, photo, tap, read, resume } = await phone(browser, game.saves, state, width, tag);
  try {
    await resume();
    await tap(page.getByRole('button', { name: /Season replays/i }));
    await tap(page.locator('[data-replay-row]').first());
    await tap(page.locator('[data-centre-competition="qualifying"]').first());
    const detail = page.getByRole('dialog', { name: 'Champions League qualifying', exact: true });
    await tap(detail.locator('[data-centre-cup-open="1"]'));
    await tap(detail.getByRole('button', { name: 'Replay cup tie' }));
    const replay = detail.getByRole('region', { name: 'Cup replay' });
    // After opening the replay, tap where the controls actually are.
    // Centering each target with scrollIntoView can hide the scoreboard.
    let controlsAt;
    const press = async name => {
      const target = replay.getByRole('button', { name });
      const box = await target.evaluate(async el => {
        await document.fonts.ready;
        await new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)));
        const { x, y, width, height } = el.getBoundingClientRect();
        return { x: x + width / 2, y: y + height / 2, width, height,
          clear: [y + 1, y + height / 2, y + height - 1].every(at =>
            el.contains(document.elementFromPoint(x + width / 2, at))) };
      });
      assert.ok(box.width >= 44 && box.height >= 44 && box.clear, JSON.stringify(box));
      controlsAt ??= box.y;
      assert.ok(Math.abs(controlsAt - box.y) <= 1, 'Button moved ' + JSON.stringify(box));
      await page.touchscreen.tap(box.x, box.y);
    };
    const check = async i => {
      const step = steps[i];
      await replay.getByText(step.label, { exact: true }).waitFor();
      assert.equal(await replay.locator('strong').innerText(), step.score.join('-'));
      assert.deepEqual(await replay.locator('[data-cup-aggregate]').allTextContents(),
        totals[i] ? [totals[i].join('-') + ' on aggregate'] : []);
      for (const label of await replay.locator('strong, [data-cup-aggregate]').all()) {
        assert.ok(await label.evaluate(el => {
          const { x, y, width, height } = el.getBoundingClientRect();
          return [y + 1, y + height / 2, y + height - 1].every(at =>
            el.contains(document.elementFromPoint(x + width / 2, at)));
        }), 'Score not in view');
      }
      const venue = home === (i !== 0) ? 'Home' : 'Away';
      const caption = venue + (i === steps.length - 1 ? ' · ' + verdict : '');
      assert.equal(await replay.getByText(caption, { exact: true }).count(), 1);
      assert.equal((await replay.innerText()).includes(verdict), i === steps.length - 1);
      assert.equal(await replay.locator('dd').count(), 0);
    };
    for (let i = 0; i < steps.length; i++) {
      if (i) await press('Next moment');
      await check(i);
    }
    await photo('verdict');
    await press('Previous moment');
    await check(steps.length - 2);
    const saved = await read();
    assert.deepEqual(saved.seasons.at(-1), row);
    assert.deepEqual(saved.lastUCLResult, state.lastUCLResult);
    assert.deepEqual(errors, []);
    console.log('PHONE', width, row.year, verdict, 'stepped back, result and save intact');
  } catch (error) {
    // A failed screenshot must not replace the first assertion or browser error.
    await photo('failure').catch(() => {});
    throw error;
  } finally { await context.close(); }
}
