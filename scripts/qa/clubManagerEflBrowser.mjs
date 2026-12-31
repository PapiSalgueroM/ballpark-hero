import assert from 'node:assert/strict';
import { join } from 'node:path';
import { chromium, webkit } from '../lib/playwrightLoader.mjs';

// --efl-summers --browser [--webkit] on an isolated local build.
// The test resumes the actual save before each 2020-21 final and the 2021-22 National League final.
export async function inspectEflFinals({ key, snapshots, standings, united, openings, future }) {
  const origin = 'http://127.0.0.1:' + Number(process.env.PORT || 4173);
  const engine = process.argv.includes('--webkit') ? webkit : chromium;
  const browser = await engine.launch(engine === webkit && process.env.WEBKIT_PATH
    ? { executablePath: process.env.WEBKIT_PATH } : {});
  try {
    assert.deepEqual(snapshots.map(s => s.target).sort(), [0, 1, 2, 3]);
    assert.deepEqual(standings.map(s => s.penalty), [10, 6, 8]);
    assert.deepEqual(united.map(s => s.penalty), [2]);
    assert.equal(openings.length, 1);
    assert.equal(future.length, 1);
    for (const { club, save, home, away, target, date, penalty, tables, seeds, applied, final: promoted } of
      [...snapshots, ...standings, ...united, ...openings, ...future]) {
      const destination = ['the Premier League', 'the Championship', 'League One', 'League Two'][target];
      for (const [width, height] of [[320, 568], [1300, 609]]) {
        const touch = width === 320;
        const context = await browser.newContext({ viewport: { width, height }, serviceWorkers: 'block',
          isMobile: touch, hasTouch: touch, reducedMotion: 'reduce' });
        try {
          await context.route('**/*', r => new URL(r.request().url()).origin === origin && r.request().method() === 'GET'
            ? r.continue() : r.abort());
          await context.addInitScript(({ origin, key, save }) => {
            if (window !== window.top || location.origin !== origin || sessionStorage.getItem('seeded')) return;
            localStorage.setItem(key, save);
            localStorage.setItem('cookie-consent', 'essential');
            sessionStorage.setItem('seeded', 'yes');
          }, { origin, key, save });
          const page = await context.newPage();
          const errors = [];
          page.on('pageerror', err => errors.push(String(err)));
          const press = el => touch ? el.tap() : el.click();
          await page.goto(origin + '/club-manager', { waitUntil: 'domcontentloaded' });
          await press(page.getByTestId('cm-slot-1').getByRole('button', { name: 'Resume Career', exact: true }));
          await page.getByTestId('cm-show-slots').waitFor();
          await press(page.getByRole('tab', { name: 'Table', exact: true }));
          if (tables) {
            const box = page.locator('[data-world-tables]');
            for (const [id, table] of Object.entries(tables)) {
              await press(box.getByRole('button', { name: 'Browse leagues', exact: true }));
              await press(box.locator('[data-world-league="' + id + '"]'));
              const rows = box.locator('[data-club]');
              await rows.first().waitFor();
              assert.deepEqual(await rows.evaluateAll(els => els.map(row =>
                [row.getAttribute('data-club'), Number(row.lastElementChild.textContent)])), table);
              const drop = id === 'leagueTwo2020' ? 2 : id === 'premier2020' || id === 'championship2020' ? 3 : 4;
              assert.equal(await box.locator('[data-drop-zone=true]').count(), drop);
              if (promoted) {
                const race = box.getByRole('region', { name: 'English promotion race' });
                const ties = race.getByRole('listitem');
                assert.equal(await ties.count(), 5);
                assert.ok((await ties.last().innerText()).includes(promoted + ' go up'));
                assert.equal(await box.locator('[data-playoff-zone=true]').count(), 6);
              }
              if (applied) {
                assert.equal(id, 'championship2020');
                const text = await box.getByRole('region', { name: 'English promotion race' }).innerText();
                assert.ok(text.includes('Fifth to eighth play eliminators'));
                const marked = await box.locator('[data-playoff-zone=true]').evaluateAll(els =>
                  els.map(e => e.getAttribute('data-club')));
                assert.deepEqual(marked, table.slice(2, 8).map(t => t[0]));
                assert.equal(await box.getByText(/^Southampton lost 4 points/).count(), applied.length);
                assert.equal(await box.getByText(/^(Sheffield Wednesday|Leicester City|West Brom) lost/).count(), 0);
              }
              if (penalty === 2) {
                assert.deepEqual(await box.getByText(/^Sheffield United lost/).allTextContents(),
                  ['Sheffield United lost 2 points for late payments to other clubs.']);
              }
              if (id === 'premier2020') {
                const lines = await box.getByText(/^Everton lost/).allTextContents();
                assert.equal(lines.reduce((n, line) => n + Number(line.match(/lost (\d+) points/)[1]), 0), penalty);
                assert.equal(lines.some(line => line.includes('appeal')), penalty !== 10);
              }
              if (id === 'conference2020') {
                const summary = box.getByRole('region', { name: 'English promotion race' });
                const text = await summary.innerText();
                assert.equal(text.includes('stadium lease'), !!seeds);
                if (seeds) {
                  assert.equal(seeds.length, 5);
                  assert.ok(text.includes(seeds[2]));
                  const marked = await box.locator('[data-playoff-zone=true]').evaluateAll(els =>
                    els.map(e => e.getAttribute('data-club')));
                  assert.deepEqual(marked, seeds);
                }
              }
              assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
            }
            assert.deepEqual(errors, []);
            console.log('English tables', engine.name(), width, date, penalty ?? applied ?? promoted);
            continue;
          }
          const race = page.getByRole('region', { name: 'English promotion race' });
          await race.waitFor();
          assert.ok((await race.innerText()).includes('Road to ' + destination));
          const ties = race.getByRole('listitem');
          const single = target === 3;
          assert.equal(await ties.count(), single ? 5 : 3);
          if (single) {
            assert.doesNotMatch(await race.innerText(), /First leg|Return at|Aggregate/);
            for (const index of [0, 1, 2, 3]) assert.match(await ties.nth(index).innerText(), /go through/);
          } else for (const index of [0, 1]) {
            const semi = await ties.nth(index).innerText();
            assert.match(semi, /First leg at .+ · \d+-\d+/);
            assert.match(semi, /Return at .+ · \d+-\d+/);
          }
          const final = (await ties.nth(single ? 4 : 2).innerText()).replace(/\s+/g, ' ').trim();
          assert.equal(final, 'Final ' + home + ' v ' + away);
          assert.ok(await race.evaluate(el => el.scrollWidth <= el.clientWidth + 1));
          assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
          if (process.env.SHOTS) await race.screenshot({ path: join(process.env.SHOTS, 'efl-' + target + '-' + width + '.png') });
          assert.deepEqual(errors, []);
          console.log('EFL final', engine.name(), club, width, final, destination);
        } finally {
          await context.close();
        }
      }
    }
  } finally {
    await browser.close();
  }
}
