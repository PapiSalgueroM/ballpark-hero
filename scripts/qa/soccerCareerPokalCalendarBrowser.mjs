import assert from 'node:assert/strict';
import { chromium } from '../lib/playwrightLoader.mjs';

export async function inspectCalendar(cases, { E, saves }) {
  const origin = 'http://127.0.0.1:' + Number(process.env.PORT || 4173);
  const browser = await chromium.launch({ timeout: 150000 });
  try {
    for (const { opened, ready, date, slot, opponent, moved, laterRound, browserWidth: width } of cases) {
      const phone = width < 600;
      const height = width === 320 ? 568 : phone ? 844 : 768;
      const key = 'soccerCareerSave';
      const context = await browser.newContext({
        viewport: { width, height }, reducedMotion: 'reduce', isMobile: phone, hasTouch: phone, serviceWorkers: 'block',
        storageState: { cookies: [], origins: [{ origin, localStorage: [
          { name: 'cookie-consent', value: 'essential' }, { name: 'seasonCentre:help', value: '1' },
          { name: key, value: saves.serializeSoccerCareerSave(opened, 1) },
        ] }] },
      });
      await context.routeWebSocket('**/*', ws => ws.close());
      await context.route('**/*', r => new URL(r.request().url()).origin === origin && r.request().method() === 'GET'
        ? r.continue() : r.abort());
      const page = await context.newPage();
      page.setDefaultTimeout(40000);
      const errors = [];
      page.on('pageerror', e => errors.push(e.message));
      const state = async () => saves.parseSoccerCareerSave(await page.evaluate(k => localStorage.getItem(k), key));
      const settle = async () => {
        await page.evaluate(async () => {
          await document.fonts.ready;
          for (let f = 0; f < 5; f++) await new Promise(resolve => requestAnimationFrame(resolve));
        });
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
      };
      const capture = async stage => {
        if (process.env.SHOTS) await page.screenshot({ path: process.env.SHOTS + '/calendar-' + date + '-' + width + '-' + stage + '.png' });
      };
      const pinned = moved || date === '2025-08-27' || date === '2024-semi';
      const resume = async () => {
        await page.goto(origin + '/soccer-career?view=saves', { waitUntil: 'domcontentloaded' });
        const resumeLink = page.getByRole('link', { name: 'Resume slot 1' });
        await resumeLink.waitFor();
        if (pinned) await page.evaluate(() => {
          const bar = document.createElement('div');
          bar.dataset.testBar = '';
          bar.style.cssText = 'position:fixed;inset:0 0 auto 0;height:84px;background:#273341;z-index:500';
          document.body.append(bar);
        });
        await resumeLink.click();
      };
      const tap = async name => {
        const b = page.getByRole('button', { name, exact: true });
        await b.waitFor();
        await settle();
        const rect = await b.evaluate(el => {
          const { x, y, width, height, right, bottom } = el.getBoundingClientRect();
          return { x, y, width, height, right, bottom, hit: el.contains(document.elementFromPoint(x + width/2, y + height/2)) };
        });
        assert.ok(rect.hit && rect.width >= 44 && rect.height >= 44 && rect.x >= 0 && rect.right <= width
          && rect.y >= (pinned ? 84 : 0) && rect.bottom <= height, name + ' ' + JSON.stringify(rect));
        if (phone) await page.touchscreen.tap(rect.x + rect.width/2, rect.y + rect.height/2);
        else await b.press('Enter');
      };
      const match = async step => {
        const card = page.locator('[data-pokal-step="' + step + '"]');
        await card.locator('button:enabled').first().waitFor();
        await settle();
        const held = await state();
        const shown = E.pokalMatchView(held);
        assert.equal(shown.step, step);
        assert.equal(held.pendingPlayedLeague.ledger.rounds.length, slot);
        if (laterRound) {
          assert.equal(shown.round, laterRound);
          assert.equal(await card.locator('time').count(), 0);
          assert.ok((await card.innerText()).includes(laterRound));
        } else {
          assert.equal(await card.locator('time').getAttribute('datetime'), date);
          assert.equal((await card.locator('time').innerText()).includes('Moved for the Supercup'), moved);
        }
        assert.ok((await card.innerText()).includes(opponent));
        assert.equal(await page.locator('[data-test-bar]').count(), Number(pinned));
        await capture(step);
        return shown;
      };
      try {
        await resume();
        if (slot) {
          const box = page.locator('[data-pokal-next]');
          await box.waitFor();
          await settle();
          if (laterRound) {
            assert.equal(await box.locator('time').count(), 0);
            assert.ok((await box.innerText()).includes(laterRound));
            assert.equal((await state()).pendingPlayedLeague.ledger.rounds.length, slot - 1);
          } else assert.equal(await box.locator('time').getAttribute('datetime'), date);
          assert.ok((await box.innerText()).includes(opponent));
          assert.equal(E.pokalMatchView(await state()), null);
          await capture('league');
          const jump = page.getByRole('button', { name: 'Jump to game' });
          if (await jump.count() && await page.evaluate(() => scrollY === 0)) {
            await tap('Jump to game');
            await settle();
            await capture('jump');
          }
          for (let i = 0; i < slot * 2; i++) {
            if (await page.locator('[data-pokal-step="ready"]').count()) break;
            const game = E.readPendingPlayedLeague(await state());
            assert.ok(game.roundsPlayed < slot);
            const decision = game.pending || game.defensePending;
            if (decision) {
              await capture('decision');
              await tap('Let it play');
            } else {
              const panel = page.locator('[data-game-entry-panel]').filter({ has: box });
              assert.ok((await panel.innerText()).includes('Matchday ' + game.nextOwn.round + ' · Bundesliga'));
              const announcement = game.nextOwn.round === slot ? 'Up next · DFB-Pokal' : 'DFB-Pokal after matchday ' + slot;
              assert.ok((await box.innerText()).includes(announcement));
              if (i && game.nextOwn.round === slot) await capture('last-league');
              await tap(width === 390 ? 'Play matchday' : 'Play to next decision');
            }
            await page.waitForFunction(({ previous, deciding }) => {
              if (document.querySelector('[data-pokal-step="ready"]')) return true;
              if (!deciding && document.querySelector('[data-soccer-played-league="goal"], [data-soccer-played-league="defense"]')) return true;
              const upcoming = document.querySelector('[data-pokal-next]')?.closest('[data-game-entry-panel]');
              return upcoming && !upcoming.innerText.includes('Matchday ' + previous + ' · Bundesliga');
            }, { previous: game.nextOwn.round, deciding: !!decision });
            await settle();
          }
          await page.locator('[data-pokal-step="ready"]').waitFor();
        }
        const before = await match('ready');
        assert.deepEqual(before, E.pokalMatchView(ready));
        await resume();
        assert.deepEqual(await match('ready'), before);
        await tap('Sim match');
        const result = await match('result');
        await resume();
        assert.deepEqual(await match('result'), result);
        await tap('Back to the league');
        await page.locator('[data-soccer-played-league="playing"]').waitFor();
        await settle();
        const back = await state();
        assert.equal(E.pokalMatchView(back), null);
        assert.equal(E.readPendingPlayedLeague(back).nextOwn.round, slot + 1);
        if (laterRound) {
          assert.equal(result.result.won, true);
          const final = page.locator('[data-pokal-next]');
          assert.ok((await final.innerText()).includes('DFB-Pokal after matchday 34'));
          assert.deepEqual(E.readPendingPlayedLeague(back).upcomingPokal, {
            round: 'Final', opponent: result.result.nextOpponent, afterLeague: 34,
          });
          assert.ok((await final.innerText()).includes(result.result.nextOpponent));
          await capture('back');
        } else assert.equal(await page.locator('[data-pokal-next]').count(), 0);
        assert.deepEqual(errors, []);
        console.log('Resumed dated tie', date, opponent, width, result.score.join('-'), 'next league round', slot + 1);
      } catch (e) {
        console.error('Opening failed', date, opponent, width, errors, (await page.locator('body').innerText()).slice(-610));
        await capture('failure');
        throw e;
      } finally { await context.close(); }
    }
  } finally { await browser.close(); }
}

// Exercise real saves in disposable browser storage on a local build.
// A failed write must leave the dated kickoff recoverable. A second tab
// must respect the newest score even if it was open before the result.
export async function inspectCalendarRecovery(cases, { E, saves }) {
  const { ready, date, slot } = cases.find(c => c.date === '2023-09-26');
  const origin = 'http://127.0.0.1:' + Number(process.env.PORT || 4173);
  const key = 'soccerCareerSave';
  const before = E.pokalMatchView(ready);
  assert.equal(before.opening.date, date);
  const after = E.advanceCareerPlayedLeague(ready, E.FALLBACK_CLUBS, { kind: 'pokal', step: 'sim', fixture: before.fixture });
  const expected = E.pokalMatchView(after);
  assert.equal(expected.step, 'result');
  const browser = await chromium.launch({ timeout: 150000 });
  try {
    for (const quota of [true, false]) {
      const context = await browser.newContext({
        viewport: { width: 320, height: 568 }, reducedMotion: 'reduce', isMobile: true, hasTouch: true, serviceWorkers: 'block',
        storageState: { cookies: [], origins: [{ origin, localStorage: [
          { name: 'cookie-consent', value: 'essential' }, { name: 'seasonCentre:help', value: '1' },
          { name: key, value: saves.serializeSoccerCareerSave(ready, 1) },
        ] }] },
      });
      const errors = [];
      await context.routeWebSocket('**/*', ws => ws.close());
      await context.route('**/*', r => new URL(r.request().url()).origin === origin && r.request().method() === 'GET'
        ? r.continue() : r.abort());
      const resume = async () => {
        const tab = await context.newPage();
        tab.setDefaultTimeout(45000);
        tab.on('pageerror', e => errors.push(e.message));
        await tab.goto(origin + '/soccer-career?view=saves', { waitUntil: 'domcontentloaded' });
        await tab.getByRole('link', { name: 'Resume slot 1' }).click();
        await tab.locator('[data-pokal-step="ready"] button:enabled').first().waitFor();
        return tab;
      };
      const bytes = tab => tab.evaluate(k => localStorage.getItem(k), key);
      const read = async tab => saves.parseSoccerCareerSave(await bytes(tab));
      const tap = async (tab, button) => {
        await button.waitFor();
        const { x, y, clear } = await button.evaluate(async b => {
          await document.fonts.ready;
          for (let i = 0; i < 4; i++) await new Promise(resolve => requestAnimationFrame(resolve));
          const box = b.getBoundingClientRect();
          const x = box.x + box.width / 2, y = box.y + box.height / 2;
          return { x, y, clear: box.width >= 44 && box.height >= 44 && box.y >= 0 && box.bottom <= innerHeight
            && box.x >= 0 && box.right <= innerWidth && b.contains(document.elementFromPoint(x, y)) };
        });
        assert.ok(clear, await button.innerText() + ' at ' + x + ', ' + y);
        await tab.touchscreen.tap(x, y);
      };
      const page = await resume();
      const second = quota ? null : await resume();
      const current = second || page;
      const original = await bytes(current);
      const screenshot = async (tab, name) => {
        if (process.env.SHOTS) await tab.screenshot({ path: process.env.SHOTS + '/cup-save-' + name + '.png' });
      };
      try {
        assert.deepEqual(E.pokalMatchView(await read(current)), before);
        if (quota) await current.evaluate(k => {
          const original = Storage.prototype.setItem;
          Storage.prototype.setItem = function (name, value) {
            if (name === k) throw new DOMException('Test slot is full', 'QuotaExceededError');
            return original.call(this, name, value);
          };
          window.restoreStorage = () => { Storage.prototype.setItem = original; };
        }, key);
        await tap(current, current.getByRole('button', { name: 'Sim match', exact: true }));
        const result = current.locator('[data-pokal-step="result"]');
        const back = result.getByRole('button', { name: 'Back to the league' });
        if (quota) {
          const retry = current.locator('[data-soccer-save-status="failed"]').getByRole('button', { name: 'Retry save' });
          await retry.waitFor();
          assert.equal(await bytes(current), original);
          assert.ok(await back.isDisabled());
          await screenshot(current, 'retry');
          await current.evaluate(() => window.restoreStorage());
          await tap(current, retry);
          await retry.waitFor({ state: 'hidden' });
        }
        await result.locator('button:enabled').first().waitFor();
        const complete = await read(current);
        assert.deepEqual(E.pokalMatchView(complete), expected);
        assert.equal(complete.pendingPlayedLeague.pokal.calls.length, 1);
        assert.equal(complete.pendingPlayedLeague.ledger.rounds.length, slot);
        if (second) {
          const stored = await bytes(second);
          await page.bringToFront();
          await page.getByText(/This career moved on in another tab|This slot changed/).waitFor();
          await screenshot(page, 'stale');
          assert.equal(await bytes(page), stored);
          await page.reload({ waitUntil: 'domcontentloaded' });
          await page.locator('[data-pokal-step="result"] button:enabled').first().waitFor();
          assert.deepEqual(E.pokalMatchView(await read(page)), expected);
        } else {
          await page.getByText(/Your latest progress could not be saved/).waitFor({ state: 'detached' });
          await screenshot(page, 'recovered');
        }
        await tap(page, page.getByRole('button', { name: 'Back to the league' }));
        await page.locator('[data-soccer-played-league="playing"]').waitFor();
        const resumed = await read(page);
        assert.equal(E.readPendingPlayedLeague(resumed).nextOwn.round, slot + 1);
        assert.equal(resumed.pendingPlayedLeague.pokal.calls.length, 1);
        await page.reload({ waitUntil: 'domcontentloaded' });
        await page.locator('[data-soccer-played-league="playing"]').waitFor();
        const reopened = await read(page);
        assert.deepEqual(reopened.pendingPlayedLeague.ledger, resumed.pendingPlayedLeague.ledger);
        assert.deepEqual(reopened.pendingPlayedLeague.pokal, resumed.pendingPlayedLeague.pokal);
        assert.deepEqual(errors, []);
        console.log('Cup recovery', quota ? 'quota' : 'two tabs', date, expected.score.join('-'), 'next league game', slot + 1);
      } catch (err) {
        console.error('Recovery failed', quota ? 'quota' : 'two tabs', errors, (await current.locator('body').innerText()).slice(-640));
        await screenshot(current, 'failure');
        throw err;
      } finally { await context.close(); }
    }
  } finally { await browser.close(); }
}
