import assert from 'node:assert/strict';
import { chromium, webkit } from '../lib/playwrightLoader.mjs';

export async function verifyGermanTies(examples, game) {
  const cases = examples.map(example => ({
    ...example, employer: example.signed.currentClub, expected: example.played.lastUCLResult.qualified,
  }));
  await verifyGermanEntry(cases, game.saves, game);
}

export async function phone(browser, saves, state, width, year) {
  const origin = 'http://127.0.0.1:' + Number(process.env.PORT || 4173);
  const key = 'soccerCareerSave';
  const context = await browser.newContext({
    viewport: { width, height: width === 320 ? 568 : 844 },
    isMobile: true, hasTouch: true, reducedMotion: 'reduce', serviceWorkers: 'block',
    storageState: { cookies: [], origins: [{ origin, localStorage: [
      { name: 'cookie-consent', value: 'essential' }, { name: 'seasonCentre:help', value: '1' },
      { name: key, value: saves.serializeSoccerCareerSave(state, 1) },
    ] }] },
  });
  await context.routeWebSocket('**/*', ws => ws.close());
  await context.route('**/*', route => route.request().method() === 'GET'
    && new URL(route.request().url()).origin === origin ? route.continue() : route.abort());
  const page = await context.newPage();
  page.setDefaultTimeout(45000);
  const errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  const photo = async name => {
    if (process.env.SHOTS) await page.screenshot({
      path: process.env.SHOTS + '/german-entry-' + year + '-' + name + '.png',
    });
  };
  const show = async el => {
    await el.waitFor();
    const rect = await el.evaluate(async element => {
      await document.fonts.ready;
      element.scrollIntoView({ block: 'center', behavior: 'instant' });
      for (let i = 0; i < 5; i++) await new Promise(resolve => requestAnimationFrame(resolve));
      const { x, y, width, height } = element.getBoundingClientRect();
      const cx = x + width / 2, cy = y + height / 2;
      return { x, y, width, height, cx, cy, vh: innerHeight,
        clear: element.contains(document.elementFromPoint(cx, cy)),
        fits: document.documentElement.scrollWidth <= innerWidth + 1 && element.scrollWidth <= element.clientWidth + 1 };
    });
    assert.ok(rect.fits && rect.clear && rect.x >= 0 && rect.x + rect.width <= width + 1,
      el + ' ' + JSON.stringify(rect));
    return rect;
  };
  const tap = async el => {
    const box = await show(el);
    assert.ok(box.height >= 44 && box.width >= 44 && box.y >= 0 && box.y + box.height <= box.vh,
      el + ' ' + JSON.stringify(box));
    await page.touchscreen.tap(box.cx, box.cy);
  };
  const read = async () => saves.parseSoccerCareerSave(await page.evaluate(k => localStorage.getItem(k), key));
  const resume = async () => {
    await page.goto(origin + '/soccer-career?view=saves', { waitUntil: 'domcontentloaded' });
    await tap(page.getByRole('link', { name: 'Resume slot 1' }));
  };
  return { context, page, errors, photo, show, tap, read, resume, key };
}

export async function verifyGermanEntry(cases, saves, game) {
  const browser = await chromium.launch({ timeout: 150000 });
  try {
    for (const { year, employer, offers, quick, played, expected, signed, begun, end } of cases) {
      const width = [2005, 2015, 2024].includes(year) ? 320 : 390;
      const label = end ? (expected ? 'Won tie' : 'Lost tie') : expected ? 'Qualified' : 'No place';
      const detail = expected ? 'This club qualified before your first pro season.' : 'This club missed out before your first pro season.';
      for (const [step, state] of Object.entries(end ? { offers, played } : { offers, quick, played })) {
        const { context, page, errors, photo, show, tap, read, resume, key } =
          await phone(browser, saves, state, width, year);
        const check = async el => {
          await show(el);
          const text = await el.innerText();
          if (end) {
            assert.equal(await el.getAttribute('data-club-entry'), 'qualifying');
            assert.ok(text.includes('One qualifying tie') && text.includes('Entry undecided'), text);
            return;
          }
          assert.equal(await el.getAttribute('data-club-entry'), 'opening');
          assert.ok(text.includes(label) && text.includes(detail) && text.includes('Champions League'), text);
        };
        const region = page.getByRole('region', { name: 'Champions League qualifying' });
        const verifyResult = async () => {
          const view = game.leaguePathView(end.qualifyingPath);
          const tie = view.rounds[0][0];
          await show(region);
          const text = await region.innerText();
          assert.ok(text.includes(view.through ? 'You made the group stage!' : 'Your run ends in qualifying.'), text);
          assert.ok(text.includes(tie.aggregate.join('-')) && text.includes(tie.winner + ' through'), text);
          for (const leg of [1, 2]) assert.ok(text.includes(game.germanLegDate(end.qualifyingPath, leg)));
          assert.equal(await region.getByRole('button', { name: /Play leg/ }).count(), 0);
        };
        const playTie = async () => {
          const initial = game.clubCupEntry(signed, year, game.currentCupClub(signed)).path;
          for (const [leg, choice, after] of [[1, 'Push forward', begun], [2, 'Stay compact', end]]) {
            const path = leg === 1 ? initial : begun.qualifyingPath;
            const { next } = game.leaguePathView(path);
            const fixture = next.home === employer ? 'Home to ' + next.away : 'Away at ' + next.home;
            await show(region.getByText(fixture, { exact: true }));
            assert.ok((await region.innerText()).includes(game.germanLegDate(path, leg)));
            const play = region.getByRole('button', { name: 'Play leg ' + leg, exact: true });
            assert.ok(await play.isDisabled());
            await tap(region.getByRole('button', { name: choice, exact: true }));
            await show(play);
            await photo('leg-' + leg);
            await tap(play);
            await page.waitForFunction(({ key, leg }) =>
              JSON.parse(localStorage.getItem(key))?.qualifyingPath?.calls.length === leg, { key, leg });
            await resume();
            await region.waitFor();
            const saved = await read();
            assert.deepEqual(saved.qualifyingPath, after.qualifyingPath);
            assert.deepEqual(saved.seasons, signed.seasons);
            assert.equal(saved.currentClub, employer);
          }
          await verifyResult();
          await photo('through');
        };
        try {
          await resume();
          if (step === 'offers') {
            const review = page.getByRole('button', { name: 'Review contract with ' + employer, exact: true });
            await check(review.locator('..').locator('[data-club-entry]'));
            if (end) {
              const path = game.clubCupEntry(signed, year, game.currentCupClub(signed)).path;
              const { home, away } = game.leaguePathView(path).next;
              const fixture = home === employer ? 'Home to ' + away : 'Away at ' + home;
              const note = game.germanLegDate(path, 1) + ' · ' + fixture;
              await show(review.locator('..').getByText(note, { exact: true }));
            }
            await photo('offer');
            await tap(review);
            const dialog = page.getByRole('dialog', { name: 'Review contract' });
            assert.equal(await dialog.locator('[data-offer-club]').innerText(), employer);
            await tap(dialog.getByRole('button', { name: 'Sign contract', exact: true }));
            const outlook = page.getByRole('region', { name: 'Tournament outlook' });
            await outlook.waitFor();
            await page.getByText('Signed with ' + employer + '!', { exact: true }).waitFor({ state: 'hidden' });
            await check(outlook.locator('[data-club-entry]'));
            await page.waitForFunction(({ key, employer }) => {
              const current = JSON.parse(localStorage.getItem(key));
              return current.currentClub === employer && current.phase === 'playing';
            }, { key, employer });
            await resume();
            await check(outlook.locator('[data-club-entry]'));
            assert.ok((await outlook.innerText()).includes(employer));
            assert.equal((await read()).currentClub, employer);
            await photo('outlook');
            if (end) await playTie();
          } else if (end) {
            await verifyResult();
            const current = await read();
            assert.deepEqual(current.lastUCLResult, state.lastUCLResult);
            assert.deepEqual(current.seasons.at(-1).clubCupRun, state.seasons.at(-1).clubCupRun);
            await photo('report');
          } else {
            const report = page.getByRole('region', { name: 'Continental cup result' });
            await show(report);
            const text = await report.innerText();
            assert.ok(text.includes(employer) && /Champions League/i.test(text), text);
            if (!expected) assert.ok(text.includes(detail) && !text.includes('simulated qualification'), text);
            const current = await read();
            assert.deepEqual(current.lastUCLResult, state.lastUCLResult);
            assert.deepEqual(current.seasons.at(-1).clubCupRun, state.seasons.at(-1).clubCupRun);
            await photo(step);
          }
          assert.deepEqual(errors, []);
          console.log('German entry on phone', year, employer, step, label, width);
        } catch (error) {
          await photo(step + '-failure');
          console.error('German entry failed', year, employer, step, errors.slice(0, 3));
          throw error;
        } finally {
          await context.close();
        }
      }
    }
  } finally {
    await browser.close();
  }
}

export async function verifyBundesliga(game, state, completed) {
  const browser = await chromium.launch({ timeout: 150000 });
  try {
    const { context, page, errors, photo, show, tap, read, resume, key } =
      await phone(browser, game.saves, state, 320, 'bremen');
    const panel = page.locator('[data-matchday-qualifier]');
    const league = page.locator('[data-played-league-advance]');
    const button = (inPanel, name) => inPanel.getByRole('button', { name, exact: true });
    const saved = async (round, legs) => {
      await page.waitForFunction(({ key, round, legs }) => {
        const held = JSON.parse(localStorage.getItem(key))?.pendingPlayedLeague;
        return held?.ledger.rounds.length === round && held.qualifier.path.calls.length === legs;
      }, { key, round, legs });
      const current = await read();
      assert.deepEqual(current.pendingPlayedLeague.qualifier.path.calls, ['attack', 'contain'].slice(0, legs));
      assert.deepEqual(current.seasons, state.seasons);
      return game.E.readPendingPlayedLeague(current);
    };
    const match = async (round, date, club) => {
      await league.waitFor();
      await show(page.locator('time[datetime="' + date + '"]').first());
      const view = await saved(round - 1, round - 1);
      assert.equal(view.nextOwn.date, date);
      assert.ok([view.nextOwn.home, view.nextOwn.away].includes(club));
      await show(league);
      await photo('league-' + round);
      if (round < 3) await tap(league);
    };
    const qualifier = async (leg, tactic, venue) => {
      await panel.getByText(venue, { exact: true }).waitFor();
      assert.equal(await panel.getAttribute('data-matchday-qualifier'), String(leg));
      const date = leg === 1 ? '10 Aug 2005' : '24 Aug 2005';
      assert.ok((await panel.innerText()).includes(date));
      const play = button(panel, 'Play leg ' + leg);
      assert.ok(await play.isDisabled());
      await tap(button(panel, tactic));
      await show(play);
      await photo('leg-' + leg);
      await tap(play);
      const next = button(panel, 'Continue');
      await next.waitFor();
      await saved(leg, leg);
      await resume();
      await show(next);
      const view = await saved(leg, leg);
      assert.equal(view.qualifier.review, true);
      assert.equal(await panel.getByRole('button', { name: /Play leg/ }).count(), 0);
      const note = await panel.innerText();
      assert.ok(note.includes(date), note);
      if (leg === 1) {
        assert.ok(note.includes('Full time · First leg') && !note.includes('24 Aug 2005'), note);
      } else {
        const expected = completed.lastUCLResult.qualifying;
        assert.deepEqual(view.qualifier.path, expected);
        const result = game.leaguePathView(expected);
        assert.ok(note.includes(result.rounds[0][0].aggregate.join('-')), note);
        assert.ok(note.includes(result.through ? 'You made the group stage!' : 'Your run ends in qualifying.'), note);
      }
      await photo('review-' + leg);
      await tap(next);
    };
    try {
      await resume();
      await match(1, '2005-08-06', 'Arminia Bielefeld');
      await qualifier(1, 'Push forward', 'Away at Basel');
      await match(2, '2005-08-14', 'Mainz');
      const cup = page.locator('[data-pokal-step="ready"]');
      const sim = button(cup, 'Sim match');
      await show(sim);
      const text = await cup.innerText();
      assert.ok(text.includes('20 Aug 2005') && text.includes('SG Wattenscheid 09'), text);
      await photo('cup');
      await tap(sim);
      const result = page.locator('[data-pokal-step="result"]');
      await result.waitFor();
      await saved(2, 1);
      await resume();
      await result.waitFor();
      assert.equal(await panel.count(), 0);
      assert.equal(game.E.pokalMatchView(await read()).step, 'result');
      await tap(button(result, 'Back to the league'));
      await qualifier(2, 'Stay compact', 'Home to Basel');
      await match(3, '2005-08-27', 'Stuttgart');
      assert.deepEqual(errors, []);
      console.log('Bremen 320x568 touch, both legs and cup result restored before Stuttgart');
    } catch (error) {
      console.error('Bremen phone', errors.slice(0, 3), (await page.locator('body').innerText()).slice(0, 850));
      await photo('failure');
      throw error;
    } finally {
      await context.close();
    }
    await verifyBremenReplay(browser, game, completed);
  } finally {
    await browser.close();
  }
}

async function verifyBremenReplay(browser, game, state) {
  const { context, page, errors, photo, show, tap, read, resume } =
    await phone(browser, game.saves, state, 390, 'bremen-replay');
  try {
    await resume();
    await tap(page.getByRole('button', { name: /Season replays/i }));
    await tap(page.locator('[data-replay-row]').first());
    await tap(page.locator('[data-centre-competition="qualifying"]').first());
    const detail = page.getByRole('dialog', { name: 'Champions League qualifying', exact: true });
    await detail.waitFor();
    const row = state.seasons.at(-1);
    const record = game.savedSeasonCompetitions(state, row).find(c => c.id === 'qualifying');
    assert.equal(await detail.locator('[data-centre-cup-open]').count(), 2);
    await tap(detail.locator('[data-centre-cup-open="1"]'));
    const score = detail.locator('[data-centre-cup-score]');
    await show(score);
    const leg = record.matches[1];
    assert.equal(await score.innerText(), leg.goalsFor + '-' + leg.goalsAgainst);
    assert.ok((await detail.innerText()).includes('24 Aug 2005'));
    const replay = detail.getByRole('region', { name: 'Cup replay' });
    await tap(detail.getByRole('button', { name: 'Replay cup tie' }));
    const steps = game.savedCupSteps(state, row, record, 1);
    assert.ok(steps.length >= 2);
    for (const [index, step] of steps.entries()) {
      if (index > 0) await tap(replay.getByRole('button', { name: 'Next moment' }));
      await replay.getByText(step.label, { exact: true }).waitFor();
      assert.equal(await replay.locator('strong').innerText(), step.score.join('-'));
      const first = record.matches[0];
      const goals = index === 0 ? null : step.shootout ? [leg.goalsFor, leg.goalsAgainst] : step.score;
      assert.deepEqual(await replay.locator('[data-cup-aggregate]').allTextContents(), goals
        ? [(first.goalsFor + goals[0]) + '-' + (first.goalsAgainst + goals[1]) + ' on aggregate'] : []);
    }
    await show(replay);
    await photo('result');
    const saved = await read();
    assert.deepEqual(saved.seasons.at(-1), row);
    assert.deepEqual(saved.lastUCLResult, state.lastUCLResult);
    assert.deepEqual(errors, []);
    console.log('Bremen 390x844 replay, both leg scores matched without changing the season');
  } catch (error) {
    await photo('failure');
    console.error('Bremen replay', errors.slice(0, 3), (await page.locator('body').innerText()).slice(-800));
    throw error;
  } finally {
    await context.close();
  }
}


// Start with the completed qualifying tie. A plan cannot publish a score
// before the league reaches the European date, even across a reload.
export async function verifyGroupPlanScreens(game, samples) {
  const engine = process.argv.includes('--webkit') ? webkit : chromium;
  const browser = await engine.launch({
    ...(engine === webkit && process.env.WEBKIT_PATH && { executablePath: process.env.WEBKIT_PATH }),
  });
  try {
    for (const { year, first, after, row, state, label, mode, cup } of samples) {
      for (const filed of [false, true]) {
        const stage = (filed ? 'replay-' : 'plan-') + year + '-' + engine.name();
        const { context, page, errors, read, resume, show, tap, photo, key } =
          await phone(browser, game.saves, filed ? state : first, 320, stage);
        try {
          await resume();
          const record = cup.matches[0];
          const score = record.goalsFor + '-' + record.goalsAgainst;
          if (!filed) {
            const card = page.locator('[data-group-plan="1"]');
            const summary = card.locator(':scope > summary');
            await tap(summary);
            assert.ok((await summary.innerText()).includes(record.opponent));
            assert.equal(await card.getByRole('button').count(), 3);
            for (const b of await card.getByRole('button').all()) assert.ok((await show(b)).height >= 44);
            const pick = card.getByRole('button', { name: new RegExp('^' + label) });
            await show(pick);
            await photo('choice');
            await tap(pick);
            await page.waitForFunction(k => JSON.parse(localStorage.getItem(k)).pendingPlayedLeague?.ledger.groupPlans?.length, key);
            const saved = await read();
            assert.deepEqual(saved.pendingPlayedLeague.ledger.groupPlans, [{ game: 1, call: mode }]);
            assert.equal(game.E.readPendingPlayedLeague(saved).europeanProgress.games[0].score, undefined);
            await resume();
            await tap(summary);
            assert.ok((await summary.innerText()).includes(label));
            assert.equal(await card.getByRole('button').count(), 0);
            assert.deepEqual((await read()).pendingPlayedLeague, saved.pendingPlayedLeague);
            const before = saved.pendingPlayedLeague.ledger.rounds.length;
            const end = after.pendingPlayedLeague.ledger.rounds.length;
            assert.ok(end > before);
            for (let n = before + 1; n <= end; n++) {
              await tap(page.locator('[data-played-league-advance]'));
              await page.waitForFunction(({ key, n }) =>
                JSON.parse(localStorage.getItem(key)).pendingPlayedLeague.ledger.rounds.length === n, { key, n });
            }
            await resume();
            if (year === 2006) {
              const ready = page.locator('[data-pokal-step="ready"]');
              assert.match(await ready.innerText(), /9 Sep 2006/);
              assert.equal(game.E.readPendingPlayedLeague(await read()).europeanProgress.group.through, 0);
              await tap(ready.getByRole('button', { name: 'Sim match', exact: true }));
              const result = page.locator('[data-pokal-step="result"]');
              await result.waitFor();
              await page.waitForFunction(k => JSON.parse(localStorage.getItem(k)).pendingPlayedLeague.pokal.step === 'result', key);
              await resume();
              await result.waitFor();
              assert.equal(game.E.readPendingPlayedLeague(await read()).europeanProgress.games[0].score, undefined);
              await tap(result.getByRole('button', { name: 'Back to the league', exact: true }));
            }
            const list = page.locator('[data-european-run]');
            await tap(list.locator(':scope > summary'));
            assert.deepEqual((await read()).pendingPlayedLeague, after.pendingPlayedLeague);
            const fixture = list.locator('[data-european-game="0"]');
            assert.equal(await fixture.locator('[data-european-score]').innerText(), score);
            assert.ok((await fixture.innerText()).includes(label));
            assert.equal(await list.locator('[data-european-score]').count(), 1);
            const expected = game.E.readPendingPlayedLeague(after).europeanProgress.group.table;
            const rows = await list.locator('[data-european-table] tbody tr').evaluateAll(all =>
              all.map(r => Array.from(r.cells, c => c.textContent)));
            assert.deepEqual(rows.map(r => [r[1], Number(r[3])]), expected.map(r => [r.club, r.pts]));
            await show(fixture);
            await photo('table');
          } else {
            await tap(page.getByRole('button', { name: /Season replays/i }));
            await tap(page.locator('[data-replay-row]').first());
            await tap(page.locator('[data-centre-competition="club"]').first());
            const detail = page.getByRole('dialog', { name: 'Champions League', exact: true });
            await tap(detail.locator('[data-centre-cup-open="0"]'));
            assert.equal(await detail.locator('[data-centre-cup-score]').innerText(), score);
            assert.ok((await detail.innerText()).includes(label));
            await tap(detail.getByRole('button', { name: 'Replay cup tie' }));
            const replay = detail.getByRole('region', { name: 'Cup replay' });
            await show(replay);
            assert.ok((await replay.innerText()).includes(label));
            assert.equal(await replay.locator('strong').innerText(), '0-0');
            await tap(replay.getByRole('button', { name: 'Next moment' }));
            await replay.getByText('Replay complete', { exact: true }).waitFor();
            assert.equal(await replay.locator('strong').innerText(), score);
            assert.ok((await replay.innerText()).includes(game.savedCupSteps(state, row, cup, 0)[1].detail));
            await show(replay);
            await photo('score');
            assert.deepEqual((await read()).seasons.at(-1), row);
          }
          assert.deepEqual(errors, []);
          console.log('Group plan phone', stage, label, record.opponent, score);
        } catch (err) {
          await photo('failed');
          console.error(stage, errors.slice(0, 2), (await page.locator('body').innerText()).slice(0, 460));
          throw err;
        } finally { await context.close(); }
      }
    }
  } finally { await browser.close(); }
}

export async function verifyGermanWindows(game, cases, results = {}) {
  const browser = await chromium.launch({ timeout: 150000 });
  try {
    for (const [name, state] of Object.entries(cases)) {
      const year = state.pendingPlayedLeague?.ledger.year ?? state.seasons.at(-1).year;
      const width = ['moved', 'replay', 'march', 'berlin', 'bremen', 'exit', 'afterMarch', 'leverkusen14'].includes(name) ? 390 : 320;
      const { context, page, errors, photo, show, tap, read, resume, key } =
        await phone(browser, game.saves, state, width, year + '-' + name);
      const button = name => page.getByRole('button', { name, exact: true });
      const league = page.locator('[data-soccer-played-league]');
      const round = async n => {
        await page.waitForFunction(({ key, n }) =>
          JSON.parse(localStorage.getItem(key))?.pendingPlayedLeague?.ledger.rounds.length === n, { key, n });
        return game.E.readPendingPlayedLeague(await read());
      };
      const checkDays = async (container, history) => {
        const pick = container.getByRole('combobox', { name: 'Champions League group' });
        const day = container.getByRole('combobox', { name: 'Group matchday' });
        const latest = history[0].length - 1;
        assert.equal(await pick.locator('option').count(), 8);
        assert.equal(await day.locator('option').count(), latest + 1);
        assert.equal(await day.inputValue(), String(latest));
        for (const control of [day, pick]) assert.ok(await control.evaluate(el => {
          const ctx = document.createElement('canvas').getContext('2d');
          ctx.font = getComputedStyle(el).font;
          return el.clientHeight >= 42 && Array.from(el.options).every(o => ctx.measureText(o.text).width + 28 <= el.clientWidth);
        }));
        for (const [i, days] of history.entries()) {
          await pick.selectOption(String(i));
          for (let n = 0; n <= latest; n++) {
            await day.selectOption(String(n));
            const rows = await container.locator('[data-european-group] tbody tr').evaluateAll(list =>
              list.map(row => Array.from(row.cells, c => c.textContent)));
            assert.deepEqual(rows, days[n].table.map((r, j) => [(j + 1) + '. ' + r.club, r.gf + '-' + r.ga, String(r.pts)]));
            const results = await container.locator('[data-group-results] > div').evaluateAll(list =>
              list.map(row => Array.from(row.children, el => el.textContent)));
            assert.deepEqual(results, days[n].results.map(r => [r.home, r.homeGoals + '-' + r.awayGoals, r.away]));
            assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
          }
        }
        await pick.selectOption('0');
        await show(container.locator('[data-european-group]'));
        await photo('days');
      };
      try {
        await resume();
        if (name === 'liverpoolWin' || name === 'liverpoolLoss' || name === 'qualifierWin' || name === 'qualifierLoss') {
          const series = {
            2017: { first: 'Home to Liverpool', second: 'Away at Liverpool', days: ['15 Aug 2017', '23 Aug 2017'],
              weeks: [0, 1], next: ['2017-08-19', '2017-08-26'] },
            2016: { first: 'Away at Young Boys', second: 'Home to Young Boys', days: ['16 Aug 2016', '24 Aug 2016'],
              weeks: [0, 0], next: ['2016-08-27', '2016-08-27'] },
            2005: { first: 'Away at Basel', second: 'Home to Basel', days: ['10 Aug 2005', '24 Aug 2005'],
              weeks: [1, 2], next: ['2005-08-14', '2005-08-27'] },
            2006: { first: 'Home to Osasuna', second: 'Away at Osasuna', days: ['9 Aug 2006', '22 Aug 2006'],
              weeks: [0, 2], next: ['2006-08-12', '2006-08-27'], between: '2006-08-19' },
            2007: { first: 'Home to Dinamo Zagreb', second: 'Away at Dinamo Zagreb', days: ['15 Aug 2007', '29 Aug 2007'],
              weeks: [1, 3], next: ['2007-08-18', '2007-09-01'], between: '2007-08-25' },
            2008: { first: 'Home to Atlético Madrid', second: 'Away at Atlético Madrid', days: ['13 Aug 2008', '27 Aug 2008'],
              weeks: [0, 2], next: ['2008-08-16', '2008-08-30'], between: '2008-08-23' },
            2009: { first: 'Away at Timișoara', second: 'Home to Timișoara', days: ['18 Aug 2009', '26 Aug 2009'],
              weeks: [2, 3], next: ['2009-08-22', '2009-08-29'] },
            2010: { first: 'Home to Sampdoria', second: 'Away at Sampdoria', days: ['18 Aug 2010', '24 Aug 2010'],
              weeks: [0, 1], next: ['2010-08-21', '2010-08-28'] },
            2011: { first: 'Home to FC Zürich', second: 'Away at FC Zürich', days: ['17 Aug 2011', '23 Aug 2011'],
              weeks: [2, 3], next: ['2011-08-20', '2011-08-27'] },
            2012: { first: 'Home to Dynamo Kyiv', second: 'Away at Dynamo Kyiv', days: ['21 Aug 2012', '29 Aug 2012'],
              weeks: [0, 1], next: ['2012-08-25', '2012-09-01'] },
            2013: { first: 'Home to PAOK', second: 'Away at PAOK', days: ['21 Aug 2013', '27 Aug 2013'],
              weeks: [2, 3], next: ['2013-08-24', '2013-08-31'] },
            2014: { first: 'Away at Copenhagen', second: 'Home to Copenhagen', days: ['19 Aug 2014', '27 Aug 2014'],
              weeks: [0, 1], next: ['2014-08-23', '2014-08-30'] },
            2015: { first: 'Away at Lazio', second: 'Home to Lazio', days: ['18 Aug 2015', '26 Aug 2015'],
              weeks: [1, 2], next: ['2015-08-22', '2015-08-29'] },
          }[year];
          const panel = page.locator('[data-matchday-qualifier]');
          const action = name => panel.getByRole('button', { name, exact: true });
          const path = results[name];
          for (const leg of [1, 2]) {
            const play = action('Play leg ' + leg);
            await show(play);
            assert.ok(await play.isDisabled());
            assert.ok((await panel.innerText()).includes(leg === 1 ? series.first : series.second));
            await tap(action(leg === 1 ? 'Push forward' : 'Stay compact'));
            await tap(play);
            await action('Continue').waitFor();
            await resume();
            await show(action('Continue'));
            const held = (await read()).pendingPlayedLeague;
            assert.equal(held.ledger.rounds.length, series.weeks[leg - 1]);
            assert.equal(held.qualifier.review, true);
            assert.deepEqual(held.qualifier.path, { ...path, calls: path.calls.slice(0, leg) });
            assert.equal(await panel.getByRole('button', { name: /Play leg/ }).count(), 0);
            const note = await panel.innerText();
            assert.ok(note.includes(series.days[leg - 1]), note);
            if (leg === 1) {
              assert.ok(note.includes('Full time · First leg') && !note.includes(series.days[1]), note);
              assert.equal(held.ledger.germanGroupStatus, 'qualifying');
              assert.equal(held.ledger.germanGroupDraw, undefined);
            } else {
              const win = name.endsWith('Win');
              assert.equal(held.ledger.germanGroupStatus, win ? 'groups' : 'out');
              assert.equal(held.ledger.germanGroupDraw, win ? 1 : undefined);
              assert.ok(note.includes(game.leaguePathView(path).rounds[0][0].aggregate.join('-')), note);
              assert.ok(note.includes(win ? 'You made the group stage!' : 'Your run ends in qualifying.'), note);
            }
            await photo('leg' + leg);
            await tap(action('Continue'));
            if (year === 2016 && leg === 1) {
              const cup = page.locator('[data-pokal-step="ready"]');
              await tap(cup.getByRole('button', { name: 'Sim match', exact: true }));
              const result = page.locator('[data-pokal-step="result"]');
              await result.waitFor();
              await resume();
              await result.waitFor();
              assert.equal((await read()).pendingPlayedLeague.ledger.germanGroupDraw, undefined);
              await photo('pokal');
              await tap(result.getByRole('button', { name: 'Back to the league', exact: true }));
              continue;
            }
            const playMatch = page.locator('[data-played-league-advance]');
            await show(playMatch);
            assert.equal(game.E.readPendingPlayedLeague(await read()).nextOwn.date, series.next[leg - 1]);
            if (leg === 1) {
              await tap(playMatch);
              if (series.between) {
                const middle = await round(series.weeks[0] + 1);
                assert.equal(middle.nextOwn.date, series.between);
                await resume();
                await show(playMatch);
                assert.equal((await read()).pendingPlayedLeague.ledger.germanGroupStatus, 'qualifying');
                await tap(playMatch);
              }
              await round(series.weeks[1]);
              if (year === 2005) {
                const ready = page.locator('[data-pokal-step="ready"]');
                await ready.waitFor();
                const text = await ready.innerText();
                assert.ok(text.includes('20 Aug 2005') && text.includes('SG Wattenscheid 09'), text);
                await tap(ready.getByRole('button', { name: 'Sim match', exact: true }));
                const result = page.locator('[data-pokal-step="result"]');
                await result.waitFor();
                await resume();
                await result.waitFor();
                assert.equal((await read()).pendingPlayedLeague.ledger.germanGroupDraw, undefined);
                await photo('pokal');
                await tap(result.getByRole('button', { name: 'Back to the league', exact: true }));
              }
            }
          }
          await resume();
          const view = game.E.readPendingPlayedLeague(await read());
          assert.equal(view.roundsPlayed, series.weeks[1]);
          assert.equal(view.qualifier, undefined);
          assert.equal(!!view.europeanProgress, name.endsWith('Win'));
          assert.equal(await page.locator('[data-european-draw]').count(), 0);
        } else if (name.startsWith('confirm')) {
          const expected = results[name];
          const info = page.locator('[data-live-playoff]');
          const submit = button('Confirm result');
          await show(submit);
          assert.ok((await info.innerText()).includes('Paderborn'));
          assert.deepEqual((await read()).pendingPlayedLeague, state.pendingPlayedLeague);
          await photo('aggregate');
          await tap(submit);
          await page.waitForFunction(key => !JSON.parse(localStorage.getItem(key)).pendingPlayedLeague, key);
          for (let i = 0; i < 2; i++) {
            if (i) await page.reload({ waitUntil: 'domcontentloaded' });
            const current = await read();
            const row = current.seasons.at(-1);
            assert.equal(current.seasons.filter(s => s.year === year).length, 1);
            assert.equal(row.club, expected.club);
            assert.deepEqual(game.E.readCareerPlayedLeague(row), expected.playedLeague);
            assert.deepEqual(row.cupRun, expected.cupRun);
            assert.deepEqual(row.clubCupRun, expected.clubCupRun);
            assert.deepEqual(row.pokalPlayer, expected.pokalPlayer);
            for (const k of ['apps', 'goals', 'assists', 'cleanSheets']) assert.equal(row[k], expected[k]);
          }
        } else if (name === 'liveGroups') {
          const container = league.locator('[data-european-run]');
          const expected = game.E.readPendingPlayedLeague(state).europeanProgress;
          await tap(container.locator(':scope > summary'));
          assert.equal(await container.locator('[data-european-draw]').count(), 0);
          assert.equal(expected.group.through, 3);
          await tap(container.getByText('All eight groups', { exact: true }));
          await checkDays(container, expected.groupHistory);
          assert.deepEqual((await read()).pendingPlayedLeague, state.pendingPlayedLeague);
        } else if (name.startsWith('draw')) {
          const filed = name.startsWith('drawFiled');
          let expected, container;
          let resumed = state;
          if (name === 'drawJuly') {
            const ready = page.locator('[data-pokal-step="ready"]');
            await show(ready);
            assert.deepEqual((await read()).pendingPlayedLeague, state.pendingPlayedLeague);
            const cup = game.E.pokalMatchView(state);
            assert.equal(cup.round, 'Final');
            assert.match(await ready.innerText(), /4 Jul 2020/);
            assert.equal(await page.locator('[data-european-draw]').count(), 0);
            await photo('berlin');
            await tap(button('Sim match'));
            const result = page.locator('[data-pokal-step="result"]');
            await show(result);
            const tie = game.E.pokalMatchView(await read());
            assert.equal(tie.fixture, cup.fixture);
            assert.equal(tie.step, 'result');
            await resume();
            await show(result);
            assert.deepEqual(game.E.pokalMatchView(await read()), tie);
            assert.equal(await page.locator('[data-european-draw]').count(), 0);
            await photo('berlin-result');
            await tap(button('Back to the season'));
            await league.waitFor();
            resumed = await read();
            assert.equal(game.E.pokalMatchView(resumed), null);
            assert.equal(game.E.readPendingPlayedLeague(resumed).roundsPlayed, 34);
            assert.deepEqual(game.E.readPendingPlayedLeague(resumed).europeanProgress.bracket,
              game.E.readPendingPlayedLeague(state).europeanProgress.bracket);
          }
          if (filed) {
            await tap(page.getByRole('button', { name: /Season replays/i }));
            await tap(page.locator('[data-replay-row]').first());
            await tap(page.locator('[data-centre-competition="club"]').first());
            container = page.getByRole('dialog', { name: 'Champions League', exact: true });
            expected = game.savedSeasonCompetitions(state, state.seasons.at(-1)).find(c => c.id === 'club').europeanDraw;
          } else {
            container = league.locator('[data-european-run]');
            await tap(container.locator(':scope > summary'));
            expected = game.E.readPendingPlayedLeague(resumed).europeanProgress.bracket;
          }
          const draw = container.locator('[data-european-draw]');
          await tap(draw.locator(':scope > summary'));
          const first = draw.getByRole('button', { name: 'Previous knockout round' });
          const next = draw.getByRole('button', { name: 'Next knockout round' });
          const select = draw.getByRole('combobox', { name: 'Knockout round' });
          assert.equal(await select.locator('option').count(), expected.length);
          assert.ok(await next.isDisabled());
          const check = async index => {
            const stage = expected[index];
            assert.equal(await select.inputValue(), String(index));
            const table = draw.locator('[data-draw-round="' + stage.round + '"]');
            if (year === 2019) {
              const caption = await table.locator('caption').innerText();
              if (stage.round === 'R16') assert.match(caption, /Away goals break a tie/);
              else {
                assert.match(caption, stage.round === 'Final' ? /neutral ground.*Estádio da Luz, Lisbon/ : /neutral ground.*Lisbon/);
                assert.doesNotMatch(caption, /Away goals|first leg/);
                assert.equal(await table.locator('thead th').count(), 2);
                assert.equal(await table.getByText('Agg', { exact: true }).count(), 0);
              }
            }
            if (year === 2005 || year === 2006) {
              const caption = await table.locator('caption').innerText();
              if (stage.round === 'Final') assert.match(caption, year === 2006
                ? /neutral ground.*Olympic Stadium, Athens/ : /neutral ground.*Stade de France, Saint-Denis/);
              else assert.match(caption, /Away goals break a tie, including in extra time/);
              if (stage.round === 'R16' && stage.ties.some(tie => tie.dates)) {
                assert.equal(year, 2005);
                assert.ok(stage.ties.some(tie => tie.dates[1].startsWith('14 Mar 2006')));
              } else {
                const dates = draw.locator('p[aria-live="polite"]');
                assert.ok(await dates.isVisible());
                assert.ok((await dates.innerText()).includes(stage.dates.join(' · ')));
              }
            }
            if (year === 2007 || year === 2008) {
              const caption = await table.locator('caption').innerText();
              if (stage.round === 'Final') assert.match(caption, year === 2008
                ? /neutral ground.*Stadio Olimpico, Rome/ : /neutral ground.*Luzhniki Stadium, Moscow/);
              else assert.match(caption, /Away goals break a tie, including in extra time/);
              if (stage.round === 'R16' && stage.ties.some(tie => tie.dates)) {
                assert.equal(year, 2007);
                assert.equal(stage.ties.filter(t => t.dates?.[1] === '11 Mar 2008').length, 1);
              } else if (stage.round === 'R16') {
                assert.equal(stage.dates.length, 2);
                const dates = draw.locator('p[aria-live="polite"]');
                assert.ok(await dates.isVisible());
                assert.ok((await dates.innerText()).includes(stage.dates.join(' · ')));
              }
            }
            if (year === 2009 || year === 2010) {
              const caption = await table.locator('caption').innerText();
              if (stage.round === 'Final') assert.match(caption, year === 2010
                ? /neutral ground.*Wembley Stadium, London/ : /neutral ground.*Santiago Bernabéu, Madrid/);
              else assert.match(caption, /Away goals break a tie, including in extra time/);
            }
            if (year === 2011 || year === 2012) {
              const caption = await table.locator('caption').innerText();
              if (stage.round === 'Final') assert.match(caption, year === 2012
                ? /neutral ground.*Wembley Stadium, London/ : /neutral ground.*Allianz Arena, Munich/);
              else assert.match(caption, /Away goals break a tie, including in extra time/);
            }
            if (year === 2013 || year === 2014) {
              const caption = await table.locator('caption').innerText();
              if (stage.round === 'Final') assert.match(caption, year === 2014
                ? /neutral ground.*Olympiastadion, Berlin/ : /neutral ground.*Estádio da Luz, Lisbon/);
              else assert.match(caption, /Away goals break a tie, including in extra time/);
            }
            if (year === 2016 || year === 2015) {
              const caption = await table.locator('caption').innerText();
              if (stage.round === 'Final') assert.match(caption, year === 2016
                ? /neutral ground.*National Stadium of Wales, Cardiff/ : /neutral ground.*San Siro, Milan/);
              else assert.match(caption, /Away goals break a tie, including in extra time/);
            }
            if (year === 2017) {
              const caption = await table.locator('caption').innerText();
              if (stage.round === 'Final') assert.match(caption, /neutral ground.*NSC Olimpiyskiy, Kyiv/);
              else assert.match(caption, /Away goals break a tie, including in extra time/);
            }
            if (year === 2018) {
              const caption = await table.locator('caption').innerText();
              if (stage.round === 'Final') assert.match(caption, /neutral ground.*Estadio Metropolitano, Madrid/);
              else assert.match(caption, /Away goals break a tie, including in extra time/);
            }
            if (year === 2020) {
              const caption = await table.locator('caption').innerText();
              if (stage.round === 'Final') assert.match(caption, /neutral ground.*Estádio do Dragão, Porto/);
              else assert.match(caption, /Away goals break a tie, including in extra time/);
            }
            if (year >= 2022 && year <= 2025 && stage.round === 'Final') {
              const grounds = ['Atatürk Olympic Stadium, Istanbul', 'Wembley Stadium, London', 'Allianz Arena, Munich', 'Puskás Aréna, Budapest'];
              const caption = await table.locator('caption').innerText();
              assert.ok(caption.includes('neutral ground. ' + grounds[year - 2022]), caption);
            }
            if (year === 2021 && stage.round === 'Final') {
              assert.match(await table.locator('caption').innerText(), /neutral ground.*Stade de France, Saint-Denis/);
            }
            const actual = table.locator('[data-draw-tie]');
            assert.equal(await actual.count(), stage.ties.length);
            for (const [i, tie] of stage.ties.entries()) {
              const node = actual.nth(i);
              const scores = await node.evaluate(el => Array.from(el.rows).filter(row => row.querySelector('th[scope=row]')).map(row =>
                Array.from(row.cells).slice(1).map(cell => cell.textContent)));
              for (const side of [0, 1]) {
                const values = [String(tie.scores[0]?.[side] ?? '·')];
                if (tie.suspended) values.push('N/A', 'N/A');
                else if (stage.round !== 'Final' && !(year === 2019 && index > 0)) values.push(String(tie.scores[1]?.[side] ?? '·'),
                  tie.winner ? String(tie.scores[0][side] + tie.scores[1][side]) : '·');
                assert.deepEqual(scores[side], values);
              }
              const text = await node.innerText();
              assert.ok(text.includes(tie.home) && text.includes(tie.away), text);
              if (tie.dates) assert.ok(text.includes(tie.dates.join(' · ')), text);
              const label = node.locator('[data-draw-result]');
              if (tie.suspended) assert.ok(text.includes('No return leg.') && text.includes(tie.suspended));
              if (tie.penalties) assert.ok((await label.innerText()).includes('Pens ' + tie.penalties.join('-')));
              else if (tie.byAwayGoals) {
                assert.ok((await label.innerText()).includes(tie.extraTime ? 'Away goals after extra time' : 'Away goals'));
              } else if (tie.extraTime) assert.ok((await label.innerText()).includes('After extra time'));
              if (tie.winner) assert.ok((await label.innerText()).includes(tie.winner));
              else assert.equal(await label.count(), 0);
            }
            await show(actual.first());
          };
          const current = expected.length - 1;
          await check(current);
          const box = await show(select);
          assert.ok(box.height >= 44 && box.width >= 44);
          const labels = await select.evaluate(el => {
            const font = getComputedStyle(el);
            const ctx = document.createElement('canvas').getContext('2d');
            ctx.font = [font.fontWeight, font.fontSize, font.fontFamily].join(' ');
            return Array.from(el.options, option => ({
              label: option.text, width: ctx.measureText(option.text).width + 24, available: el.clientWidth,
            }));
          });
          for (const label of labels) assert.ok(label.width <= label.available, JSON.stringify(label));
          await photo('draw');
          if (current) {
            await tap(first);
            await check(current - 1);
            await tap(next);
            await check(current);
            await select.selectOption('0');
            await check(0);
          }
          assert.ok(await first.isDisabled());
          if (name === 'drawSuspension' || name === 'drawBeforeSuspension') {
            const tie = draw.locator('[data-draw-tie]').filter({ hasText: 'Arminia Bielefeld' });
            assert.equal((await tie.innerText()).includes('suspended'), name === 'drawSuspension');
            await show(tie);
            await photo('leg');
          }
          if (name === 'drawFiledExtraAway' || name === 'drawFiledAway') {
            const extra = name === 'drawFiledExtraAway';
            const index = extra ? 1 : 0;
            await select.selectOption(String(index));
            await check(index);
            const tie = draw.locator('[data-draw-tie]').filter({ hasText: extra ? 'Bayern Munich' : 'Gladbach' });
            const result = (await tie.locator('[data-draw-result]').innerText()).trim();
            assert.equal(result, extra ? 'Bayern Munich through · Away goals after extra time' : 'Gladbach through · Away goals');
            await show(tie);
            await photo('away');
            await select.selectOption('0');
          }
          if (name === 'drawSchalke') {
            const mine = draw.locator('[data-draw-tie]').filter({ hasText: 'Schalke 04' });
            await show(mine);
            assert.match(await mine.innerText(), /19-20 Feb 2019 · 12-13 Mar 2019/);
            assert.equal(await mine.locator('[data-draw-result]').count(), 0);
            await photo('return');
          }
          if (year === 2018 && filed) {
            const run = state.seasons.at(-1).clubCupRun;
            for (const stage of [1, 2, 3]) {
              await select.selectOption(String(stage));
              await check(stage);
              if ((stage === 1 && name === 'drawFiledBayern') || (stage === 2 && name === 'drawFiledWolfsburg')) {
                const mine = draw.locator('[data-draw-tie]').filter({ hasText: run.club });
                await show(mine);
                assert.match(await mine.locator('[data-draw-result]').innerText(), stage === 1 ? /Away goals/ : /Pens /);
                await photo(stage === 1 ? 'quarter' : 'semi');
              }
              if (stage === 3 && run.matches.at(-1)?.round === 'Final') {
                const final = run.matches.at(-1);
                const label = draw.locator('[data-draw-result]');
                const winner = final.won ? run.club : final.opponent;
                assert.ok((await label.innerText()).startsWith(winner + ' win the cup'));
                await show(label);
                await photo('madrid');
              }
            }
            await select.selectOption('0');
          }
          if (year === 2019 && filed) {
            for (const stage of [1, 2, 3]) {
              await select.selectOption(String(stage));
              await check(stage);
              if ((stage === 2 && (name === 'drawFiledLisbonExtra' || name === 'drawFiledLisbonPens'))
                || (stage === 1 && name === 'drawFiledQuarterPens')) {
                const mine = draw.locator('[data-draw-tie]').filter({ hasText: state.seasons.at(-1).club });
                await show(mine);
                const text = await mine.innerText();
                assert.match(text, name.endsWith('Extra') ? /After extra time/ : /Pens /);
                assert.doesNotMatch(text, /win the cup/);
                await photo(stage === 1 ? 'quarter' : 'semi');
              }
              if (stage === 3 && (name === 'drawFiledGroups' || name === 'drawFiledLisbonFinal')) {
                const actual = await draw.locator('[data-draw-result]').innerText();
                const campaign = state.seasons.at(-1).clubCupRun;
                const decider = campaign.matches.at(-1);
                assert.equal(decider.round, 'Final');
                const team = decider.won ? campaign.club : decider.opponent;
                assert.ok(actual.startsWith(team + ' win the cup'), actual);
                await photo('final');
              }
            }
            await select.selectOption('0');
          }
          if (year === 2019 && (name === 'drawReturn' || name === 'drawJuly')) {
            const late = draw.locator('[data-draw-tie]').filter({ hasText: '7-8 Aug 2020' });
            assert.equal(await late.count(), 4);
            assert.equal(await late.locator('[data-draw-result]').count(), 0);
            await show(late.first());
            await photo('restart');
          }
          if (name === 'drawFiledPorto') {
            await select.selectOption('3');
            await check(3);
            const result = draw.locator('[data-draw-result]');
            assert.match(await result.innerText(), /Gladbach win the cup.*Pens/);
            await show(result);
            await photo('porto');
            await select.selectOption('0');
          }
          if (name === 'drawFiledPens') {
            const tie = draw.locator('[data-draw-tie]').filter({ hasText: 'Mainz' });
            assert.match(await tie.innerText(), /Pens \d+-\d+/);
            await show(tie);
            await photo('pens');
          }
          if (expected[0].groups) {
            await tap(draw.getByText('All eight groups', { exact: true }));
            const pick = draw.getByRole('combobox', { name: 'Champions League group' });
            assert.equal(await pick.locator('option').count(), 8);
            assert.ok(await pick.evaluate(el => {
              const ctx = document.createElement('canvas').getContext('2d');
              ctx.font = getComputedStyle(el).font;
              return Array.from(el.options).every(o => ctx.measureText(o.text).width + 28 <= el.clientWidth);
            }));
            for (const [i, group] of expected[0].groups.entries()) {
              await pick.selectOption(String(i));
              const rows = await draw.locator('[data-european-group] tbody tr').evaluateAll(list =>
                list.map(row => Array.from(row.cells, c => c.textContent)));
              assert.deepEqual(rows, group.map((r, n) => [(n + 1) + '. ' + r.club, r.gf + '-' + r.ga, String(r.pts)]));
              assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
            }
            await pick.selectOption('0');
            await show(pick);
            await photo('groups');
            await checkDays(draw, expected[0].groupHistory);
          }
          const saved = await read();
          if (filed) assert.deepEqual(saved.seasons.at(-1), state.seasons.at(-1));
          else assert.deepEqual(saved.pendingPlayedLeague, resumed.pendingPlayedLeague);
        } else if (name.startsWith('phase')) {
          const list = league.locator('[data-european-run]');
          const progress = game.E.readPendingPlayedLeague(state).europeanProgress;
          const { through, results } = progress.group;
          const toggle = list.locator(':scope > summary');
          await tap(toggle);
          const points = list.locator('[data-group-points]');
          await show(points);
          assert.ok((await points.innerText()).includes(progress.points + ' point'));
          const table = list.locator('[data-european-table]');
          const expected = progress.group.table.map((row, i) => {
            const gd = row.gf - row.ga;
            return [String(i + 1), row.club, gd > 0 ? '+' + gd : String(gd), String(row.pts)];
          });
          const checkTable = async () => {
            assert.equal(expected.length, 36);
            const rows = await table.locator('tbody tr').evaluateAll(rows =>
              rows.map(r => Array.from(r.cells, c => c.textContent)));
            assert.deepEqual(rows, expected);
            const mine = table.locator('[aria-current="true"]');
            assert.equal(await mine.locator('th').innerText(), state.currentClub);
            await show(mine);
            const header = table.locator('thead');
            assert.ok(await header.evaluate(el => {
              const box = el.getBoundingClientRect();
              const rect = el.closest('[role="region"]').getBoundingClientRect();
              return box.top >= rect.top && box.bottom <= rect.bottom &&
                el.contains(document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2));
            }));
          };
          const games = list.locator('[data-european-game]');
          const route = list.locator('[data-phase-route]');
          assert.equal(await list.locator('[data-european-draw]').count(), through === 8 ? 1 : 0);
          if (name === 'phaseDirect') assert.match(await toggle.innerText(), /Winner of .+ v .+/);
          if (name === 'phaseJanuary') {
            assert.equal(through, 7);
            assert.equal(await route.count(), 0);
            assert.equal(await games.count(), 8);
            assert.match(await games.nth(7).innerText(), year === 2025 ? /28 Jan 2026/ : /29 Jan 2025/);
          } else {
            const [place, label] = {
              phaseDirect: [8, 'Straight to the round of 16'],
              phasePlayoff: [24, 'Knockout play-off'],
              phaseOut: [25, 'Out after the league phase'],
            }[name];
            assert.equal(through, 8);
            assert.equal(progress.place, place);
            assert.equal(await route.innerText(), label);
          }
          assert.equal(await table.locator('caption').innerText(),
            through === 8 ? 'Final league table' : 'League phase · 7 of 8 played');
          await checkTable();
          await photo('table');
          assert.deepEqual(await list.locator('[data-european-score]').allTextContents(),
            progress.games.slice(0, through).map(g => g.score));
          assert.equal(await list.locator('[data-european-other]').count(), through * 17);
          const latest = games.nth(through - 1);
          await tap(latest.locator('summary'));
          const others = latest.locator('[data-european-other]');
          assert.deepEqual(await others.evaluateAll(items =>
            items.map(item => Array.from(item.children, c => c.textContent))),
          results.slice(-17).map(r => [r.home, r.homeGoals + '-' + r.awayGoals, r.away]));
          await show(others.nth(7));
          await photo('scores');
          await resume();
          assert.deepEqual(game.E.readPendingPlayedLeague(await read()).europeanProgress, progress);
          await tap(toggle);
          await checkTable();
        } else if (['groups', 'hamburg', 'zagreb', 'schalke', 'stuttgart'].includes(name)) {
          const list = league.locator('[data-group-dates]');
          await tap(list.locator('summary'));
          await show(list);
          const dates = game.E.readPendingPlayedLeague(state).groupWindows;
          assert.deepEqual(await list.locator('time').evaluateAll(items => items.map(t => t.dateTime)), dates.map(d => d.day));
          for (const [i, date] of dates.entries()) {
            assert.ok((await list.locator('li').nth(i).innerText()).includes('After matchday ' + date.afterLeague));
          }
          await photo('dates');
          assert.deepEqual((await read()).pendingPlayedLeague, state.pendingPlayedLeague);
        } else if (['autumn', 'rain', 'exit', 'bremen05', 'beforeMarch', 'afterMarch', 'leverkusen14', 'hoffenheim18', 'restart20'].includes(name)) {
          const list = league.locator('[data-european-run]');
          const progress = game.E.readPendingPlayedLeague(state).europeanProgress;
          const summary = list.locator('summary');
          await tap(summary);
          const points = list.locator('[data-group-points]');
          await show(points);
          assert.ok((await points.innerText()).includes(progress.points + ' point'));
          const table = list.locator('[data-european-table]');
          await show(table);
          const { through, results } = progress.group;
          assert.equal(await table.locator('caption').innerText(),
            through === 6 ? 'Final group table' : 'Group table · ' + through + ' of 6 played');
          const rows = table.locator('tbody tr');
          assert.equal(await rows.count(), 4);
          assert.equal(await table.locator('[aria-current="true"] th').innerText(), state.currentClub);
          for (const [i, row] of progress.group.table.entries()) {
            const gd = row.gf - row.ga;
            assert.deepEqual(await rows.nth(i).locator('td,th').allTextContents(),
              [String(i + 1), row.club, gd > 0 ? '+' + gd : String(gd), String(row.pts)]);
          }
          assert.deepEqual(await list.locator('[data-european-other]').allTextContents(), results.map(r =>
            'Also played · ' + r.home + ' ' + r.homeGoals + '-' + r.awayGoals + ' ' + r.away));
          await photo('table');
          const games = list.locator('[data-european-game]');
          assert.equal(await games.count(), progress.games.length);
          const scores = progress.games.filter(g => g.score).map(g => g.score);
          const due = { beforeMarch: 7, afterMarch: 8, leverkusen14: 6, hoffenheim18: 3, restart20: 7 };
          if (name in due) assert.equal(scores.length, due[name]);
          else assert.equal(scores.length, name === 'exit' ? 8 : 1);
          assert.deepEqual(await list.locator('[data-european-score]').allTextContents(), scores);
          if (name === 'beforeMarch' || name === 'afterMarch') {
            const tie = games.nth(7);
            await show(tie);
            assert.match(await tie.innerText(), /14 Mar 2006 · Moved for the league/);
            assert.equal(await tie.locator('[data-european-score]').count(), Number(name === 'afterMarch'));
            await photo('return');
          } else if (name === 'restart20') {
            assert.equal(await games.count(), 8);
            const postponed = games.nth(7);
            await show(postponed);
            assert.ok((await postponed.innerText()).includes('7-8 Aug 2020'));
            assert.equal(await postponed.locator('[data-european-score]').count(), 0);
            assert.match(await list.innerText(), /The Champions League resumes in August\. Finish the season/);
            await photo('august');
          } else if (name === 'leverkusen14') {
            assert.equal(await games.count(), progress.out ? 6 : 7);
            assert.ok((await points.innerText()).includes('Group place ' + progress.place));
          } else if (name === 'exit') {
            assert.match(await summary.innerText(), /Champions League · Out/);
            assert.doesNotMatch(await summary.innerText(), /Next up/);
            assert.equal(progress.games.length, 8);
            assert.ok((await points.innerText()).includes('Group place ' + progress.place));
          } else assert.match(await summary.innerText(), /Next up/);
          if (name === 'rain') assert.match(await games.first().innerText(), /14 Sep 2016/);
          const last = games.nth(scores.length - 1);
          await show(last);
          assert.ok((await last.innerText()).includes(scores.at(-1)));
          await photo('results');
          await resume();
          await show(summary);
          assert.deepEqual(game.E.readPendingPlayedLeague(await read()).europeanProgress, progress);
        } else if (['schweinfurt', 'duren', 'bremer', 'schalke20'].includes(name)) {
          const [n, iso, label, opponent] = {
            schalke20: [6, '2020-11-02', '2 Nov 2020 · Moved for the Champions League', '1. FC Schweinfurt 05'],
            schweinfurt: [6, '2020-11-03', '3 Nov 2020', '1. FC Schweinfurt 05'],
            duren: [3, '2020-10-15', '15 Oct 2020', '1. FC Düren'],
            bremer: [2, '2021-08-25', '25 Aug 2021', 'Bremer SV'],
          }[name];
          const panel = step => page.locator('[data-pokal-step="' + step + '"]');
          const time = panel('ready').locator('time');
          await show(time);
          assert.equal(await time.innerText(), label);
          assert.equal(await time.getAttribute('datetime'), iso);
          assert.ok((await panel('ready').innerText()).includes(opponent));
          assert.equal((await round(n)).roundsPlayed, n);
          if (name === 'schalke20') assert.equal((await round(n)).europeanProgress.group.through, 2);
          await photo('opener');
          await tap(button('Sim match'));
          await show(panel('result'));
          const result = game.E.pokalMatchView(await read());
          assert.equal(result.step, 'result');
          assert.equal(result.opponent, opponent);
          await resume();
          await show(panel('result'));
          assert.deepEqual(game.E.pokalMatchView(await read()), result);
          if (name === 'schalke20') assert.equal((await round(n)).europeanProgress.group.through, 2);
          await tap(button('Back to the league'));
          await show(league.locator('[data-played-league-advance]'));
          assert.equal((await round(n)).nextOwn.round, n + 1);
          if (name === 'schalke20') {
            const list = league.locator('[data-european-run]');
            await tap(list.locator('summary'));
            assert.equal(await list.locator('[data-european-score]').count(), 3);
            const third = list.locator('[data-european-game]').nth(2);
            await show(third);
            assert.match(await third.innerText(), /4 Nov 2020/);
            await photo('third');
            const campaign = (await round(n)).europeanProgress;
            await resume();
            await show(league.locator('[data-played-league-advance]'));
            assert.deepEqual((await round(n)).europeanProgress, campaign);
          }
        } else if (name === 'winter') {
          const panel = step => page.locator('[data-pokal-step="' + step + '"]');
          await show(panel('result'));
          assert.ok((await panel('result').innerText()).includes('20-21 Dec 2005'));
          await photo('december');
          await tap(button('Next cup tie'));
          await show(panel('ready'));
          assert.ok((await panel('ready').innerText()).includes('24-25 Jan 2006'));
          assert.equal((await round(17)).roundsPlayed, 17);
          await photo('january');
          await tap(button('Sim match'));
          await show(panel('result'));
          const result = game.E.pokalMatchView(await read());
          assert.equal(result.round, 'Quarter-final');
          assert.equal(result.step, 'result');
          await resume();
          await show(panel('result'));
          assert.deepEqual(game.E.pokalMatchView(await read()), result);
          await tap(button('Back to the league'));
          await show(league.locator('[data-played-league-advance]'));
          assert.equal((await round(17)).nextOwn.round, 18);
        } else if (['leverkusen21', 'kiel21', 'regensburg21', 'herthaSemi', 'hertha21', 'bremen21', 'mainz22'].includes(name)) {
          const [n, day, stage] = {
            leverkusen21: [15, '12 Jan 2021', 'Second round'],
            kiel21: [15, '13 Jan 2021', 'Second round'],
            bremen21: [27, '8 Apr 2021 · Moved for the Champions League', 'Quarter-final'],
            mainz22: [24, '1-2 Mar 2022', 'Quarter-final'],
            regensburg21: [27, '7 Apr 2021', 'Quarter-final'],
            herthaSemi: [28, '30 Apr-1 May 2021', 'Semi-final'],
            hertha21: [31, '13 May 2021', 'Final'],
          }[name];
          const panel = step => page.locator('[data-pokal-step="' + step + '"]');
          await show(panel('ready'));
          const expected = game.E.pokalMatchView(state);
          assert.ok((await panel('ready').innerText()).includes(day + ' · Simulated draw'));
          assert.equal(expected.window, day);
          assert.equal(expected.round, stage);
          assert.equal((await round(n)).roundsPlayed, n);
          await photo('date');
          await tap(button('Sim match'));
          await show(panel('result'));
          const result = game.E.pokalMatchView(await read());
          assert.equal(result.fixture, expected.fixture);
          assert.equal(result.step, 'result');
          if (name === 'herthaSemi') assert.equal((await read()).pendingPlayedLeague.ledger.germanCupMoves, undefined);
          if (name === 'mainz22') {
            assert.equal((await read()).pendingPlayedLeague.ledger.germanEuropeanMove, undefined);
            assert.equal((await round(n)).europeanProgress.games.filter(g => g.score).length, 7);
          }
          if (name === 'bremen21') assert.equal((await round(n)).europeanProgress.games[8].date, '6 Apr 2021');
          await resume();
          await show(panel('result'));
          assert.deepEqual(game.E.pokalMatchView(await read()), result);
          await tap(button('Back to the league'));
          await show(league.locator('[data-played-league-advance]'));
          const next = await round(n);
          assert.equal(next.nextOwn.round, n + 1);
          if (name === 'herthaSemi') {
            assert.equal((await read()).pendingPlayedLeague.ledger.germanCupMoves, 'may');
            assert.equal(next.upcomingPokal.window, '13 May 2021');
            assert.equal(next.upcomingPokal.afterLeague, 31);
          }
          if (name === 'hertha21') assert.equal(next.nextOwn.date, '2021-05-15');
          if (name === 'mainz22') {
            assert.equal((await read()).pendingPlayedLeague.ledger.germanEuropeanMove, true);
            assert.equal(next.europeanProgress.games.filter(g => g.score).length, 8);
            assert.equal(next.europeanProgress.games[8].date, '5 Apr 2022');
          }
          await resume();
          await show(league.locator('[data-played-league-advance]'));
          assert.deepEqual((await round(n)).nextOwn, next.nextOwn);
          assert.equal(game.E.pokalMatchView(await read()), null);
        } else if (name.startsWith('january') || name === 'lotte') {
          const delayed = name === 'lotte';
          const n = delayed ? 24 : 18;
          const panel = step => page.locator('[data-pokal-step="' + step + '"]');
          await show(panel('ready'));
          assert.ok((await panel('ready').innerText()).includes(delayed ? '14 Mar 2017' : '19 Jan 2011'));
          assert.equal((await round(n)).roundsPlayed, n);
          await photo('date');
          await tap(button('Sim match'));
          await show(panel('result'));
          const match = game.E.pokalMatchView(await read());
          assert.equal(match.round, delayed ? 'Quarter-final' : 'Round of 16');
          assert.equal(match.step, 'result');
          await resume();
          await show(panel('result'));
          assert.deepEqual(game.E.pokalMatchView(await read()), match);
          if (name.startsWith('january') && name !== 'january') {
            assert.equal(match.opponent, name === 'januaryNurnberg' ? 'Kickers Offenbach' : 'TuS Koblenz');
            assert.deepEqual((await round(n)).europeanProgress, game.E.readPendingPlayedLeague(state).europeanProgress);
          }
          await tap(button('Back to the league'));
          await show(league.locator('[data-played-league-advance]'));
          assert.equal((await round(n)).nextOwn.round, n + 1);
        } else if (name === 'berlin') {
          const panel = step => page.locator('[data-pokal-step="' + step + '"]');
          await show(panel('ready'));
          assert.ok((await panel('ready').innerText()).includes('19 Apr 2008'));
          assert.equal((await round(29)).roundsPlayed, 29);
          await tap(button('Sim match'));
          await show(panel('result'));
          const final = game.E.pokalMatchView(await read());
          assert.equal(final.round, 'Final');
          assert.equal(final.step, 'result');
          await resume();
          await show(panel('result'));
          assert.deepEqual(game.E.pokalMatchView(await read()), final);
          await photo('final');
          await tap(button('Back to the league'));
          await show(league.locator('[data-played-league-advance]'));
          assert.equal((await round(29)).nextOwn.round, 30);
          await resume();
          await show(league.locator('[data-played-league-advance]'));
          assert.equal((await round(29)).nextOwn.round, 30);
          assert.equal(game.E.pokalMatchView(await read()), null);
        } else if (['march', 'april', 'hannover', 'september', 'mainz', 'leipzig', 'bremen', 'april19', 'may21',
          'bayern24', 'unionJan24', 'mainz24', 'unionFeb24'].includes(name) || /^(january|march)26/.test(name)) {
          const postponed = {
            ...(name.startsWith('january26') && { [name]: [/27 Jan 2026/, 16] }),
            march26Hamburg: [/4 Mar 2026/, 17], march26Leverkusen: [/4 Mar 2026/, 17],
            bayern24: [/24 Jan 2024/, 13], unionJan24: [/24 Jan 2024/, 13],
            mainz24: [/7 Feb 2024/, 18], unionFeb24: [/7 Feb 2024/, 18],
          };
          const [date, sourceRound] = {
            ...(name.startsWith('march26') && { [name]: [/4 Mar 2026/, 16] }),
            ...postponed,
            april19: [/20 Apr 2019/, 30], may21: [/18 May 2021/, 31],
            march: [/22 Mar 2008/, 25], april: [/12 Apr 2008/, 28],
            hannover: [/19 Apr 2014/, 31], september: [/13 Sep 2008/, 4],
            mainz: [/14 Apr 2018/, 30], leipzig: [/7 Apr 2018/, 29], bremen: [/30 Apr 2016/, 32],
          }[name];
          const groups = ['september', 'bremen', 'leipzig'].includes(name) ||
            (name.startsWith('march26') && !postponed[name]);
          const label = league.getByText(postponed[name] ? /Rescheduled/ : groups ? /Moved for the Champions League/ : /Moved for the DFB-Pokal/).first();
          await show(label);
          assert.match(await label.innerText(), date);
          await photo('date');
          const n = state.pendingPlayedLeague.ledger.rounds.length;
          const expected = (await round(n)).nextOwn;
          assert.equal(expected.sourceRound, sourceRound);
          await tap(league.locator('[data-played-league-advance]'));
          // A rescheduled game can pause for a real scoring chance before
          // the matchday is complete. Save, reopen and finish that decision.
          const afterKickoff = game.E.advanceCareerPlayedLeague(state, game.E.FALLBACK_CLUBS, { kind: 'round' });
          const chance = game.E.readPendingPlayedLeague(afterKickoff)?.pending;
          if (name === 'may21') assert.ok(chance, 'Expected the late chance against Schalke');
          if (chance) {
            const control = league.locator('[data-played-league-simulate]');
            await show(control);
            assert.deepEqual((await round(n)).pending, chance);
            await resume();
            await show(control);
            assert.deepEqual((await round(n)).pending, chance);
            await photo('chance');
            await tap(control);
          }
          const played = await round(n + 1);
          const result = played.rounds[n].matches.find(m => m.id === expected.id);
          assert.equal(result.date, expected.date);
          if (postponed[name]) {
            assert.equal(result.rescheduled, true);
            assert.equal(result.sourceRound, sourceRound);
          } else assert.equal(groups ? result.movedForGroups : result.movedForPokal, true);
          const cup = name === 'april19' && game.E.pokalMatchView(await read());
          await resume();
          if (name === 'april19') {
            // Frankfurt plays its semi-final before the next league game.
            // Resume at kickoff and check that the moved game is still saved.
            const ready = page.locator('[data-pokal-step="ready"]');
            await show(ready);
            assert.equal(cup.step, 'ready');
            assert.equal(cup.round, 'Semi-final');
            assert.equal(cup.window, '23-24 Apr 2019');
            assert.ok((await ready.innerText()).includes(cup.window));
            assert.deepEqual(game.E.pokalMatchView(await read()), cup);
            assert.deepEqual((await round(n + 1)).rounds[n], played.rounds[n]);
            await photo('semi');
            await tap(button('Sim match'));
            const review = page.locator('[data-pokal-step="result"]');
            await show(review);
            const tie = game.E.pokalMatchView(await read());
            assert.equal(tie.fixture, cup.fixture);
            assert.equal(tie.step, 'result');
            await resume();
            await show(review);
            assert.deepEqual(game.E.pokalMatchView(await read()), tie);
            await tap(button('Back to the league'));
          }
          await show(league.locator('[data-played-league-advance]'));
          const saved = await round(n + 1);
          assert.deepEqual(saved.rounds[n], played.rounds[n]);
          assert.equal(saved.nextOwn.round, n + 2);
        } else if (name === 'moved') {
          const label = league.getByText(/Moved for the Champions League/).first();
          await show(label);
          assert.match(await label.innerText(), /14 Dec 2005/);
          await photo('december');
          const n = state.pendingPlayedLeague.ledger.rounds.length;
          await tap(league.locator('[data-played-league-advance]'));
          const next = await round(n + 1);
          const gamePlayed = next.rounds.flatMap(r => r.matches).filter(m => m.movedForGroups);
          assert.equal(gamePlayed.length, 1);
          assert.equal(gamePlayed[0].date, '2005-12-14');
        } else {
          await tap(page.getByRole('button', { name: /Season replays/i }));
          await tap(page.locator('[data-replay-row]').first());
          await tap(page.locator('[data-centre-competition="club"]').first());
          const dialog = page.getByRole('dialog', { name: 'Champions League', exact: true });
          const row = state.seasons.at(-1);
          const record = game.savedSeasonCompetitions(state, row).find(c => c.id === 'club');
          await dialog.waitFor();
          assert.equal(await dialog.locator('[data-centre-cup-open]').count(), 13);
          for (const [i, g] of record.matches.entries()) {
            const card = dialog.locator('[data-centre-cup-open="' + i + '"]');
            assert.ok((await card.innerText()).includes(g.germanDateLabel));
          }
          await tap(dialog.locator('[data-centre-cup-open="12"]'));
          const score = dialog.locator('[data-centre-cup-score]');
          await show(score);
          const final = record.matches.at(-1);
          assert.equal(await score.innerText(), final.goalsFor + '-' + final.goalsAgainst);
          const finalDate = { replay: '17 May 2006', may09: '27 May 2009', may10: '22 May 2010' }[name];
          assert.ok(finalDate && (await dialog.innerText()).includes(finalDate));
          assert.equal(final.result, row.championsLeague ? 'Winners' : 'Runners-up');
          assert.equal(await dialog.getByText(final.result, { exact: true }).count(), 1);
          assert.ok(!(await dialog.innerText()).includes('on aggregate'));
          await photo('final');
          assert.deepEqual((await read()).seasons.at(-1), row);
        }
        assert.deepEqual(errors, []);
        console.log(year, 'phone', name, width, 'ok');
      } catch (error) {
        await photo('failure');
        console.error(name, errors.slice(0, 2), (await page.locator('body').innerText()).slice(0, 760));
        throw error;
      } finally {
        await context.close();
      }
    }
  } finally {
    await browser.close();
  }
}
