import assert from 'node:assert/strict';
import { chromium, webkit } from '../lib/playwrightLoader.mjs';
import { phone } from './soccerCareerGermanEntryBrowser.mjs';

async function checkRace(card, club, table, day) {
  assert.ok((await card.innerText()).includes('League phase ' + day + ' of 8'));
  const race = card.locator('[data-phase-race]');
  const place = table.findIndex(r => r.club === club) + 1;
  assert.ok(place > 0);
  assert.ok((await race.innerText()).includes('Place ' + place + ' of 36'));
  for (const boundary of [8, 24]) {
    const line = await race.locator('[data-phase-line="' + boundary + '"]').innerText();
    const position = place <= boundary ? boundary + 1 : boundary;
    const other = table[position - 1];
    assert.ok(line.includes(other.club + ' (' + position + 'th)'));
    const gap = table[place - 1].pts - other.pts;
    const difference = Math.abs(gap) + (Math.abs(gap) === 1 ? ' point' : ' points');
    assert.ok(line.includes(!gap ? 'Level on points with' : difference + (gap > 0 ? ' ahead of' : ' behind')));
  }
}

export async function verifyPhaseScreens(game, samples) {
  const engine = process.argv.includes('--webkit') ? webkit : chromium;
  const browser = await engine.launch({
    ...(engine === webkit && process.env.WEBKIT_PATH && { executablePath: process.env.WEBKIT_PATH }),
  });
  try {
    for (const { year, n, day, tactic, newPlace, state, row, cup, tables, before, pending, after } of samples) {
      const label = tactic === 'attack' ? 'Push up' : 'Track back';
      const record = cup.matches[day - 1];
      const score = record.goalsFor + '-' + record.goalsAgainst;
      for (const filed of [false, true]) {
        const name = 'phase-' + year + '-' + n + '-' + engine.name() + (filed ? '-filed' : '');
        const { context, page, read, resume, show, tap, photo, key, errors } =
          await phone(browser, game.saves, filed ? state : before, 320, name);
        try {
          await resume();
          if (!filed) {
            const card = page.locator('[data-group-plan="' + day + '"]');
            const summary = card.locator(':scope > summary');
            await tap(summary);
            assert.ok((await summary.innerText()).includes(record.opponent));
            await checkRace(card, before.currentClub, tables[day - 1].table, day);
            await show(card.locator('[data-phase-race]'));
            await photo('race');
            assert.equal(await card.getByRole('button').count(), 3);
            for (const b of await card.getByRole('button').all()) assert.ok((await show(b)).height >= 44);
            await tap(card.getByRole('button', { name: new RegExp('^' + label) }));
            await page.waitForFunction(({ key, day }) =>
              JSON.parse(localStorage.getItem(key)).pendingPlayedLeague?.ledger.groupPlans?.length === day, { key, day });
            assert.deepEqual((await read()).pendingPlayedLeague, pending.pendingPlayedLeague);
            await resume();
            await tap(summary);
            assert.ok((await summary.innerText()).includes(label));
            assert.equal(await card.getByRole('button').count(), 0);
            await checkRace(card, before.currentClub, tables[day - 1].table, day);
            assert.equal(game.E.readPendingPlayedLeague(await read()).europeanProgress.games[day - 1].score, undefined);
            await tap(page.locator('[data-played-league-next-decision]'));
            const end = after.pendingPlayedLeague.ledger.rounds.length;
            await page.waitForFunction(({ key, end }) =>
              JSON.parse(localStorage.getItem(key)).pendingPlayedLeague.ledger.rounds.length === end, { key, end });
            await resume();
            const list = page.locator('[data-european-run]');
            await tap(list.locator(':scope > summary'));
            assert.deepEqual((await read()).pendingPlayedLeague, after.pendingPlayedLeague);
            const fixture = list.locator('[data-european-game="' + (day - 1) + '"]');
            assert.equal(await fixture.locator('[data-european-score]').innerText(), score);
            assert.ok((await fixture.innerText()).includes(label));
            assert.equal(await list.locator('[data-european-score]').count(), day);
            const rows = list.locator('[data-european-table] tbody tr');
            assert.deepEqual(await rows.evaluateAll(all => all.map(r => Array.from(r.cells, c => c.textContent))
              .map(r => [+r[0], r[1], +r[2], +r[3]])),
            tables[day].table.map((r, i) => [i + 1, r.club, r.gf - r.ga, r.pts]));
            assert.equal(await rows.locator('[scope="row"]').count(), 36);
            assert.equal(await list.locator('tr[aria-current="true"] th').innerText(), before.currentClub);
            if (day === 8) {
              assert.equal(await list.locator('[data-phase-route]').innerText(), newPlace <= 8 ?
                'Straight to the round of 16' : newPlace <= 24 ? 'Knockout play-off' : 'Out after the league phase');
              assert.equal(await page.locator('[data-group-plan]').count(), 0);
            } else {
              assert.equal(await list.locator('[data-phase-route]').count(), 0);
              assert.equal(await page.locator('[data-group-plan]').getAttribute('data-group-plan'), String(day + 1));
            }
            await show(list.locator('[data-group-points]'));
            await photo('result');
          } else {
            await tap(page.getByRole('button', { name: /Season replays/i }));
            await tap(page.locator('[data-replay-row]').first());
            await tap(page.locator('[data-centre-competition="club"]').first());
            const detail = page.getByRole('dialog', { name: 'Champions League', exact: true });
            await tap(detail.locator('[data-centre-cup-open="' + (day - 1) + '"]'));
            assert.equal(await detail.locator('[data-centre-cup-score]').innerText(), score);
            assert.ok((await detail.innerText()).includes(label));
            await tap(detail.getByRole('button', { name: 'Replay cup tie' }));
            const replay = detail.getByRole('region', { name: 'Cup replay' });
            assert.equal(await replay.locator('strong').innerText(), '0-0');
            assert.ok((await replay.innerText()).includes(label));
            await tap(replay.getByRole('button', { name: 'Next moment' }));
            await replay.getByText('Replay complete', { exact: true }).waitFor();
            assert.equal(await replay.locator('strong').innerText(), score);
            const step = game.savedCupSteps(state, row, cup, day - 1)[1];
            assert.ok((await replay.innerText()).includes(step.detail));
            await show(replay);
            await photo('replay');
            assert.deepEqual((await read()).seasons.at(-1), row);
          }
          assert.deepEqual(errors, []);
          console.log('League phase phone', name, day, label, record.opponent, score);
        } catch (err) {
          await photo('failed');
          console.error(name, errors.slice(0, 2), (await page.locator('body').innerText()).slice(0, 460));
          throw err;
        } finally { await context.close(); }
      }
    }
  } finally { await browser.close(); }
}
