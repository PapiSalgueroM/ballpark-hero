// Call from historicalPremier.mjs --ligue-1 --browser or frenchSeasons.mjs --browser.
// Only local assets. Each context receives a separate disposable engine save.
import assert from 'node:assert/strict';
import { chromium } from '../lib/playwrightLoader.mjs';

export async function frenchSeasonBrowser(key, save, week, movement) {
  const origin = 'http://127.0.0.1:' + Number(process.env.PORT || 4173);
  const player = key === 'soccerCareerSave';
  const browser = await chromium.launch({ timeout: 120000 });
  try {
    for (const width of [320, 1366]) {
      const touch = width < 500;
      const context = await browser.newContext({ viewport: { width, height: touch ? 568 : 840 }, hasTouch: touch,
        serviceWorkers: 'block', reducedMotion: 'reduce', storageState: { cookies: [], origins: [{ origin, localStorage: [
          { name: 'cookie-consent', value: 'essential' }, { name: 'seasonCentre:help', value: '1' }, { name: key, value: save },
        ] }] } });
      await context.route('**/*', route => route.request().method() === 'GET' && new URL(route.request().url()).origin === origin
        ? route.continue() : route.abort());
      const page = await context.newPage();
      page.setDefaultTimeout(30000);
      const errors = [];
      page.on('pageerror', e => errors.push(String(e)));
      const press = async node => {
        await node.waitFor();
        await node.evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
        if (touch) await node.tap(); else await node.press('Enter');
      };
      const read = () => page.evaluate(k => localStorage.getItem(k), key);
      const fits = async node => {
        await node.waitFor();
        assert.ok(await node.evaluate(el => el.scrollWidth <= el.clientWidth + 1 && document.documentElement.scrollWidth <= innerWidth + 1));
      };
      try {
        if (player) {
          await page.goto(origin + '/soccer-career?view=saves', { waitUntil: 'domcontentloaded' });
          await press(page.getByRole('link', { name: 'Resume slot 1' }));
          const note = page.locator('[data-historical-league]');
          await note.waitFor();
          assert.match(await note.innerText(), /Real 2019\/20 fixtures/);
          const held = await read();
          await press(page.getByRole('button', { name: 'Table', exact: true }));
          const table = page.locator('[data-played-league-table]');
          await fits(table);
          await table.getByText('PPG', { exact: true }).waitFor();
          assert.equal(await table.locator('tbody tr').count(), 20);
          const paris = table.locator('[data-played-league-table-club="PSG"]');
          assert.equal(await paris.locator('td').nth(1).innerText(), '27');
          await press(page.getByRole('button', { name: 'Fixtures', exact: true }));
          await page.locator('[data-played-league-round]').selectOption(String(week));
          await page.getByText(/Rescheduled/).first().waitFor();
          assert.equal(await page.getByText(/Rescheduled/).count(), 3);
          assert.equal(await page.locator('time[datetime="2020-01-15"]').count(), 3);
          assert.equal(await read(), held);
        } else {
          await page.goto(origin + '/club-manager', { waitUntil: 'domcontentloaded' });
          await press(page.getByTestId('cm-slot-1').getByRole('button', { name: 'Resume Career', exact: true }));
          const tab = page.locator('[data-cm-main-tabs]').getByRole('tab', { name: 'Table', exact: true });
          await tab.waitFor();
          const before = JSON.parse(await read());
          await press(tab);
          const table = page.locator('[data-world-tables]');
          await fits(table);
          if (movement?.c) {
            const { a, b, c } = movement;
            const f = before.frenchPlayoffs;
            assert.ok(f.barrage.leg1 && !f.barrage.leg2);
            for (const [i, id] of [a,b,c].entries()) {
              if (i) {
                await press(table.getByRole('button', { name: 'Browse leagues' }));
                await press(table.locator('[data-world-league="' + id + '"]'));
              }
              const card = table.locator('[data-french-division="' + (i + 1) + '"]');
              await fits(card);
              await fits(table);
              const content = await card.innerText();
              assert.match(content, /Away goals count once/);
              assert.equal(await table.locator('[data-drop-zone]').count(), i < 2 ? 2 : 0);
              assert.equal(await table.locator('[data-playoff-zone]').count(), [1,4,1][i]);
              assert.equal(await table.locator('[data-club]').count(), i < 2 ? 18 : 17);
              if (i < 2) {
                assert.ok(content.includes(f.barrage.home + ' ' + f.barrage.leg1.homeGoals + '-' + f.barrage.leg1.awayGoals + ' ' + f.barrage.away));
                assert.ok(content.includes(f.barrage.away + ' vs ' + f.barrage.home));
              }
              if (i > 0) {
                const tie = f.national;
                assert.ok(content.includes(tie.home + ' ' + tie.homeGoals + '-' + tie.awayGoals + ' ' + tie.away));
                assert.ok(content.includes(tie.away + ' ' + tie.leg2.awayGoals + '-' + tie.leg2.homeGoals + ' ' + tie.home));
              }
              if (i === 2) assert.match(content, /32 league games/);
            }
            await press(table.getByRole('button', { name: 'My league', exact: true }));
            await fits(table.locator('[data-french-division="1"]'));
            assert.deepEqual(JSON.parse(await read()).frenchPlayoffs, before.frenchPlayoffs);
          } else if (movement) {
            const { own, year, a, b } = movement;
            assert.equal(own, year === 2022 ? a : b);
            const checkField = async id => {
              const tier = id === a ? 1 : 2;
              const size = id === a && year > 2022 ? 18 : 20;
              const note = table.locator('[data-french-division="' + tier + '"]');
              await fits(note);
              await fits(table);
              assert.match(await note.innerText(), year === 2022 ? /bottom four/i : /two up, two down/i);
              assert.equal(await table.locator('[data-drop-zone]').count(), year === 2022 ? 4 : id === a ? 2 : 0);
              assert.match(await table.innerText(), new RegExp('round [0-9]+ of ' + (size * 2 - 2), 'i'));
              const clubs = await table.locator('[data-club]').evaluateAll(nodes => nodes.map(node => node.dataset.club));
              assert.equal(clubs.length, size);
              assert.deepEqual(clubs.sort(), [...before.leagueOverrides[id]].sort());
            };
            await checkField(own);
            await press(table.getByRole('button', { name: 'Browse leagues' }));
            const other = own === a ? b : a;
            await press(table.locator('[data-world-league="' + other + '"]'));
            await checkField(other);
            await press(table.getByRole('button', { name: 'My league', exact: true }));
            await checkField(own);
          } else {
            await table.getByText('PPG', { exact: true }).waitFor();
            assert.match(await table.innerText(), /round 21 of 29/i);
            assert.equal(await table.locator('[data-club]').count(), 20);
          }
          const next = JSON.parse(await read());
          assert.equal(next.week, before.week);
          assert.deepEqual(next.table, before.table);
          if (movement) {
            assert.deepEqual(next.pairResults, before.pairResults);
            assert.deepEqual(next.leagueOverrides, before.leagueOverrides);
            assert.deepEqual(next.squad, before.squad);
          } else assert.equal(Object.keys(next.pairResults.ligue12015).length, 200);
        }
        assert.deepEqual(errors, []);
        console.log(movement?.c ? 'Dijon, both playoffs and three French tables' : movement ? 'Dijon, both French tables ' + movement.year : player ? 'PSG February finish and January makeups' : 'PSG January table', width, touch ? 'touch' : 'keyboard');
      } catch (error) {
        console.error(errors, (await page.locator('body').innerText()).slice(-480));
        throw error;
      } finally { await context.close(); }
    }
  } finally { await browser.close(); }
}
