import assert from 'node:assert/strict';
import { chromium, webkit } from '../lib/playwrightLoader.mjs';
import { phone } from './soccerCareerGermanEntryBrowser.mjs';

export async function verifyTieScreens(game, samples) {
  const engine = process.argv.includes('--webkit') ? webkit : chromium;
  const browser = await engine.launch({
    ...(engine === webkit && process.env.WEBKIT_PATH && { executablePath: process.env.WEBKIT_PATH }),
  });
  try {
    for (const { year, n, before, locked, after, state, row, matches, cup } of samples) {
      const first = matches[0], second = matches[1];
      const aggregate = second.aggFor + '-' + second.aggAgainst;
      for (const filed of [false, true]) {
        const stage = 'tie-' + year + '-' + n + '-' + engine.name() + (filed ? '-filed' : '');
        const { context, page, read, resume, show, tap, photo, key, errors } =
          await phone(browser, game.saves, filed ? state : before[0], 320, stage);
        try {
          await resume();
          for (const i of [0, 1]) {
            const match = matches[i];
            const score = match.goalsFor + '-' + match.goalsAgainst;
            const label = row.playedLeague.tiePlans[i].call === 'attack' ? 'Push up' : 'Track back';
            if (!filed) {
              const card = page.locator('[data-tie-plan="' + (i + 1) + '"]');
              const summary = card.locator(':scope > summary');
              await tap(summary);
              assert.deepEqual((await read()).pendingPlayedLeague, before[i].pendingPlayedLeague);
              assert.ok((await card.innerText()).includes(cup.matches[i + 8].round));
              assert.ok((await summary.innerText()).includes((match.home ? 'Home to ' : 'Away at ') + match.opponent));
              if (i === 1) {
                const firstLeg = card.locator('[data-first-leg]');
                const detail = await firstLeg.innerText();
                assert.ok(detail.includes('First leg · ' + first.goalsFor + '-' + first.goalsAgainst));
                assert.match(detail, n === 0 ? /A draw means extra time/ : n === 8 ? /Lose by 1 goal/ : /Win by 3 goals/);
                await show(firstLeg);
                await photo('return');
              }
              assert.equal(await card.getByRole('button').count(), 3);
              for (const b of await card.getByRole('button').all()) assert.ok((await show(b)).height >= 44);
              await tap(card.getByRole('button', { name: new RegExp('^' + label) }));
              await page.waitForFunction(({ key, i }) =>
                JSON.parse(localStorage.getItem(key)).pendingPlayedLeague?.ledger.tiePlans?.length === i + 1, { key, i });
              await resume();
              await tap(summary);
              assert.ok((await summary.innerText()).includes(label));
              assert.equal(await card.getByRole('button').count(), 0);
              assert.deepEqual((await read()).pendingPlayedLeague, locked[i].pendingPlayedLeague);
              const jump = page.locator('[data-played-league-next-decision]');
              await tap(jump);
              if (n === 8 && !i) {
                const ready = page.locator('[data-pokal-step="ready"]');
                await tap(ready.getByRole('button', { name: 'Sim match', exact: true }));
                await page.waitForFunction(k => JSON.parse(localStorage.getItem(k)).pendingPlayedLeague.pokal.step === 'result', key);
                await resume();
                const result = page.locator('[data-pokal-step="result"]');
                await tap(result.getByRole('button', { name: 'Back to the league', exact: true }));
                await summary.waitFor();
                assert.ok((await summary.innerText()).includes(label));
                await tap(jump);
              }
              const end = after[i].pendingPlayedLeague.ledger.rounds.length;
              await page.waitForFunction(({ key, end }) =>
                JSON.parse(localStorage.getItem(key)).pendingPlayedLeague.ledger.rounds.length === end, { key, end });
              await resume();
              const list = page.locator('[data-european-run]');
              await tap(list.locator(':scope > summary'));
              assert.deepEqual((await read()).pendingPlayedLeague, after[i].pendingPlayedLeague);
              const fixture = list.locator('[data-european-game="' + (i + 8) + '"]');
              assert.equal(await fixture.locator('[data-european-score]').innerText(), score);
              const detail = await fixture.innerText();
              assert.ok(detail.includes(label));
              if (i) {
                assert.ok(detail.includes((second.won ? 'Through' : 'Out') + ' · Agg ' + aggregate));
                await show(fixture);
                await photo('result');
              } else assert.ok(!detail.includes('Agg'));
              await tap(list.locator(':scope > summary'));
            } else {
              if (i) await resume();
              await tap(page.getByRole('button', { name: /Season replays/i }));
              await tap(page.locator('[data-replay-row]').first());
              await tap(page.locator('[data-centre-competition="club"]').first());
              const detail = page.getByRole('dialog', { name: 'Champions League', exact: true });
              await tap(detail.locator('[data-centre-cup-open="' + (i + 8) + '"]'));
              assert.equal(await detail.locator('[data-centre-cup-score]').innerText(), score);
              assert.ok((await detail.innerText()).includes(label));
              await tap(detail.getByRole('button', { name: 'Replay cup tie' }));
              const replay = detail.getByRole('region', { name: 'Cup replay' });
              const steps = game.savedCupSteps(state, row, cup, i + 8);
              for (const [j, step] of steps.entries()) {
                if (j) await tap(replay.getByRole('button', { name: 'Next moment' }));
                await replay.getByRole('heading', { name: step.label, exact: true }).waitFor();
                assert.equal(await replay.locator('strong').innerText(), step.score.join('-'));
                if (step.detail) assert.ok((await replay.innerText()).includes(step.detail));
                await show(replay);
                if (step.detail?.includes('on aggregate')) await photo('aggregate-' + j);
              }
              await replay.getByText('Replay complete', { exact: true }).waitFor();
              assert.deepEqual((await read()).seasons.at(-1), row);
            }
            assert.deepEqual(errors, []);
            console.log('Leg phone', stage, i + 1, label, match.opponent, score);
          }
        } catch (err) {
          await photo('failed');
          console.error(stage, errors.slice(0, 2), (await page.locator('body').innerText()).slice(0, 420));
          throw err;
        } finally { await context.close(); }
      }
    }
  } finally { await browser.close(); }
}
