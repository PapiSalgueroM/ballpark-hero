import assert from 'node:assert/strict';
import { chromium } from '../lib/playwrightLoader.mjs';

export async function inspectPokal({ opener, final, saves, current, penalties, extraTime }) {
  const origin = 'http://127.0.0.1:' + Number(process.env.PORT || 4173);
  const key = 'soccerCareerSave';
  const browser = await chromium.launch({ timeout: 150000 });
  try {
    const cases = penalties ? [
      [penalties.dresden, 320, 568, 'Left', '5-4', 10],
      [penalties.dresden, 1366, 768, 'Right', '5-6', 16],
      [penalties.leverkusen, 320, 568, 'Left', '4-3', 12],
      [penalties.leverkusen, 390, 844, 'Centre', '3-4', 10],
      [penalties.berlin, 320, 568, 'Left', '4-3', 12],
      [penalties.berlin, 1366, 768, 'Right', '1-3', 9],
    ] : [];
    const added = extraTime ? [
      [extraTime.quarter, 320, 568, 'Square it', '1-0', 0, { minute: 106, pick: 'pass', pinned: true }],
      [extraTime.quarter, 1366, 768, 'Take the shot', '0-0', 12, { minute: 106, pick: 'shoot', aim: 'Left' }],
      [extraTime.augsburg, 320, 568, 'Close the angle', '3-2', 0, { minute: 108, pick: 'rush', pinned: true }],
      [extraTime.augsburg, 390, 844, 'Stay on your line', '3-3', 10, { minute: 108, pick: 'hold', aim: 'Left' }],
      [extraTime.dresden, 320, 568, 'Take the shot', '1-1', 16, { minute: 106, pick: 'shoot', aim: 'Right' }],
      [extraTime.final, 1366, 768, 'Square it', '3-2', 0, { minute: 93, pick: 'pass' }],
      [extraTime.sub, 320, 568, 'Take the shot', '1-1', 12, { minute: 111, pick: 'shoot', aim: 'Left' }],
      [extraTime.derby, 390, 844, 'Take the shot', '3-2', 0, { minute: 105, pick: 'shoot' }],
    ] : [];
    for (const [start, width, height, action, score, count, extra] of [
      [opener, 320, 568, 'Take the shot', '5-1'], [opener, 390, 844, 'Square it', '4-1'],
      [final, 320, 568, 'Take the shot', '4-3'], [final, 1366, 768, 'Square it', '2-3'],
      ...cases, ...added,
    ]) {
      const touch = width < 600;
      const year = start.pendingPlayedLeague.ledger.year;
      const pinned = extra ? extra.pinned : count && width === 320 && year === 2019;
      const ctx = await browser.newContext({
        viewport: { width, height }, isMobile: !!(count || extra) && touch, hasTouch: touch, reducedMotion: 'reduce', serviceWorkers: 'block',
        storageState: { cookies: [], origins: [{ origin, localStorage: [
          { name: 'cookie-consent', value: 'essential' }, { name: 'seasonCentre:help', value: '1' },
          { name: key, value: saves.serializeSoccerCareerSave(start, 1) },
        ] }] },
      });
      await ctx.route('**/*', r => new URL(r.request().url()).origin === origin && r.request().method() === 'GET'
        ? r.continue() : r.abort());
      const page = await ctx.newPage();
      const errors = [];
      page.on('pageerror', e => errors.push(e.message));
      page.setDefaultTimeout(50000);
      const raw = () => page.evaluate(k => localStorage.getItem(k), key);
      const state = async () => saves.parseSoccerCareerSave(await raw());
      const settle = async step => {
        await page.locator('[data-pokal-step="' + step + '"] button:enabled').first().waitFor();
        await page.evaluate(async () => {
          await document.fonts.ready;
          for (let i = 0; i < 5; i++) await new Promise(resolve => requestAnimationFrame(resolve));
        });
        assert.equal(current(await state()).step, step);
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
        if (process.env.SHOTS) await page.screenshot({ path: process.env.SHOTS + (extra ? '/extra-' + extra.minute + '-' : count ? '/kicks-' : '/cup-') + year + '-' + width + '-' + step + '.png' });
      };
      const resume = async step => {
        await page.goto(origin + '/soccer-career?view=saves', { waitUntil: 'domcontentloaded' });
        const link = page.getByRole('link', { name: 'Resume slot 1' });
        await link.waitFor();
        if (pinned) {
          // A fixed placement above the game must leave the choices
          // and the final Continue button tappable without a manual scroll.
          await page.evaluate(() => {
            const banner = document.createElement('div');
            banner.style.cssText = 'position:fixed;top:0;left:0;right:0;height:84px;background:#273341;z-index:500';
            banner.setAttribute('data-test-pinned', '');
            document.body.append(banner);
          });
        }
        await link.click();
        await settle(step);
      };
      const tap = async name => {
        const b = page.getByRole('button', { name, exact: true });
        const rect = await b.evaluate(el => {
          const { x, y, width, height, right, bottom } = el.getBoundingClientRect();
          return { x, y, width, height, right, bottom, clear: el.contains(document.elementFromPoint(x + width/2, y + height/2)) };
        });
        if (pinned) {
          assert.equal(await page.locator('[data-test-pinned]').count(), 1);
          assert.ok(rect.y >= 84);
        }
        assert.ok(rect.clear && rect.width >= 44 && rect.height >= 44 && rect.x >= 0 && rect.right <= width
          && rect.y >= 0 && rect.bottom <= height, name + ' ' + JSON.stringify(rect));
        if (touch) await page.touchscreen.tap(rect.x + rect.width/2, rect.y + rect.height/2);
        else await b.press('Enter');
      };
      try {
        if (extra) {
          const before = current(start);
          await resume('extra');
          assert.deepEqual(current(await state()), before);
          assert.equal(before.minute, extra.minute);
          assert.equal(await page.locator('[data-pokal-score]').innerText(), before.score.join('-'));
          assert.equal(await page.locator('[data-pokal-penalties]').count(), 0);
          assert.equal(await page.getByText(before.minute + '′ · Extra time', { exact: true }).count(), 1);
          if (before.previousChoice) assert.ok(await page.getByText(before.previousChoice, { exact: true }).isVisible());
          if (!touch) {
            const beforeRules = await raw();
            const summary = page.getByText('How a draw works', { exact: true });
            await summary.press('Enter');
            assert.ok(await page.getByText(/two more halves of 15 minutes each/).isVisible());
            assert.ok(await page.getByText(/Shootout kicks don’t count/).isVisible());
            await summary.press('Enter');
            assert.equal(await raw(), beforeRules);
          }
          await tap(action);
          if (extra.aim) {
            await settle('kick');
            const kick = current(await state());
            assert.equal(kick.minute, 120);
            assert.ok(kick.previousChoice.includes(action));
            await resume('kick');
            assert.deepEqual(current(await state()), kick);
            await tap(extra.aim);
          }
          await settle('result');
          const result = current(await state());
          assert.equal(result.score.join('-'), score);
          assert.equal(result.minute, 120);
          assert.equal(result.result.shootout?.kicks.length ?? 0, count);
          assert.ok(result.result.extraChoice.includes(action));
          await resume('result');
          assert.deepEqual(current(await state()), result);
          assert.equal(await page.locator('[data-pokal-score]').innerText(), score);
          assert.ok(await page.getByText(result.result.extraChoice, { exact: true }).isVisible());
          if (before.previousChoice) assert.ok(await page.getByText(before.previousChoice, { exact: true }).isVisible());
          await tap(before.round === 'Final' ? 'Back to the season' : 'Back to the league');
          await page.locator('[data-pokal-step]').waitFor({ state: 'detached' });
          const restored = await state();
          assert.equal(current(restored), null);
          assert.deepEqual(restored.pendingPlayedLeague.ledger, start.pendingPlayedLeague.ledger);
          const logged = restored.pendingPlayedLeague.pokal.calls.at(-1);
          assert.equal(logged.extra.minute, before.minute);
          assert.equal(logged.extra.pick, extra.pick);
          assert.equal(logged.kick?.aim, extra.aim?.toLowerCase());
          assert.deepEqual(errors, []);
          console.log('Resumed extra time', year, before.opponent, width, action, score, count, 'kicks');
          continue;
        }
        if (count) {
          const before = current(start);
          const kicks = page.getByRole('list', { name: 'Shootout kicks' });
          await resume('kick');
          assert.deepEqual(current(await state()), before);
          assert.equal(await page.locator('[data-pokal-penalties]').innerText(), 'Penalties ' + before.kick.before.join('-'));
          assert.equal(await kicks.count(), 0);
          await page.getByRole('heading', { name: before.kick.keeper ? 'Make the save' : 'Take your penalty' }).waitFor();
          await tap(action);
          await settle('result');
          const result = current(await state());
          assert.deepEqual(result.score, before.score);
          assert.equal(await page.locator('[data-pokal-score]').innerText(), before.score.join('-'));
          assert.equal(await page.locator('[data-pokal-penalties]').innerText(), 'Penalties ' + score);
          assert.equal(result.result.shootout.player.aim, action.toLowerCase());
          assert.equal(result.result.penalties.join('-'), score);
          assert.equal(await kicks.getByRole('listitem').count(), count);
          const log = await kicks.innerText();
          assert.ok(log.includes(before.kick.keeper ? 'Your dive' : 'Your kick'));
          await resume('result');
          assert.deepEqual(current(await state()), result);
          assert.equal(await kicks.innerText(), log);
          assert.equal(await page.getByRole('button', { name: action, exact: true }).count(), 0);
          await tap(before.round === 'Final' ? 'Back to the season' : 'Back to the league');
          await page.locator('[data-pokal-step]').waitFor({ state: 'detached' });
          const after = await state();
          assert.equal(current(after), null);
          assert.deepEqual(after.pendingPlayedLeague.ledger, start.pendingPlayedLeague.ledger);
          assert.equal(after.pendingPlayedLeague.pokal.calls.at(-1).kick.aim, action.toLowerCase());
          assert.deepEqual(errors, []);
          console.log('Resumed shootout before and after', year, width, action, score, count, 'kicks');
          continue;
        }
        await resume('ready');
        await tap('Play key moment');
        await settle('chance');
        const chance = current(await state());
        assert.equal(chance.minute, year === 2005 ? 76 : 67);
        await resume('chance');
        assert.deepEqual(current(await state()), chance);
        await tap(action);
        await settle('result');
        const result = current(await state());
        assert.equal(await page.locator('[data-pokal-score]').innerText(), score);
        assert.deepEqual(result.score.join('-'), score);
        if (year === 2005) assert.equal(result.result.nextOpponent, 'Jahn Regensburg');
        await resume('result');
        assert.deepEqual(current(await state()), result);
        await tap(year === 2005 ? 'Back to the league' : 'Back to the season');
        await page.locator('[data-pokal-step]').waitFor({ state: 'detached' });
        const c = await state();
        assert.equal(current(c), null);
        assert.equal(c.pendingPlayedLeague.ledger.rounds.length, year === 2005 ? 0 : 34);
        assert.equal(c.pendingPlayedLeague.pokal.calls.length, year === 2005 ? 1 : 6);
        assert.deepEqual(errors, []);
        console.log('Played and resumed', year, width, action, score, 'returned to league');
      } catch (err) {
        console.log('Cup failure', year, width, errors, (await page.locator('body').innerText()).slice(-940));
        if (process.env.SHOTS) await page.screenshot({ path: process.env.SHOTS + '/failure.png' });
        throw err;
      } finally { await ctx.close(); }
    }
  } finally { await browser.close(); }
}
