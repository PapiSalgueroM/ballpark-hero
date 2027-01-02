import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { chromium, webkit } from '../lib/playwrightLoader.mjs';
import { phone } from './soccerCareerGermanEntryBrowser.mjs';

const result = await build({ entryPoints: ['src/lib/soccerProvisionalSquad.ts'], bundle: true,
  platform: 'node', format: 'esm', write: false, tsconfig: 'tsconfig.app.json' });
const { readProvisional } = await import('data:text/javascript;base64,' + Buffer.from(result.outputFiles[0].contents).toString('base64'));
const changed = { kept: 0, added: 0, dropped: 0, missed: 0 };
const samples = new Map();
const reversals = new Map();
let snapshots = 0, excluded = 0;

export function selection(era, before, after) {
  const t = before.pendingTournament;
  if (!t?.qualified) {
    assert.equal(readProvisional(t), null);
    excluded++;
    return;
  }
  const board = readProvisional(t);
  assert.ok(board, 'Missing selection ' + [era, t.year, t.nation, before.position].join(' '));
  assert.equal(board.position, before.position);
  assert.equal(t.nation, before.nationality);
  assert.equal(t.year, before.pendingSummary.year);
  assert.equal(before.lastTournament?.provisional, undefined);
  assert.equal(board.players.length, 11);
  const group = board.call.called ? t.squad.called ? 'kept' : 'dropped' : t.squad.called ? 'added' : 'missed';
  changed[group]++;
  snapshots++;
  if (!['ballon_dor', 'world_cup'].includes(after.phase) || before.pendingBallonDor?.playerRank === 1) return;
  if (group === 'added' || group === 'dropped') {
    const weight = Number(before.intStats.debutYear !== t.year) * 2 + Number(before.chanceWheel?.seen !== false);
    if ((reversals.get(group)?.weight ?? -1) < weight) reversals.set(group, { before, group, weight, era });
  }
  if (before.intStats.debutYear === t.year || before.chanceWheel?.seen === false) return;
  assert.deepEqual(t.provisional, after.pendingTournament.provisional);
  const priority = (group === 'dropped' || group === 'added' ? 2 : 0) + (t.year <= 2026 ? 1 : 0);
  if ((samples.get(era)?.priority ?? -1) < priority) samples.set(era, { before, group, priority });
}

export async function finish(saves) {
  assert.equal(samples.size, 5);
  assert.ok(Object.values(changed).every(count => count > 0));
  console.log('PROVISIONAL', snapshots, 'other summaries', excluded, JSON.stringify(changed));
  assert.equal(reversals.size, 2);
  if (!process.argv.includes('--screens')) return;
  const engine = process.argv.includes('--webkit') ? webkit : chromium;
  const browser = await engine.launch(engine === webkit ? { executablePath: process.env.WEBKIT_PATH } : {});
  try {
    const widths = [320, 375, 328, 390, 412, 360, 320];
    for (const [key, { before, group, era = key }] of [...samples, ...reversals]) {
      const width = widths.shift();
      const t = before.pendingTournament;
      const { page, context, resume, tap, show, errors, read, photo } =
        await phone(browser, saves, before, width, 'squad-' + key);
      try {
        async function openSave() {
          await resume();
          if (before.chanceWheel && !before.chanceWheel.seen) {
            const dialog = page.locator('[data-career-chance-wheel]');
            await tap(dialog.locator('[data-wheel-skip]'));
            await tap(dialog.locator('[data-wheel-continue]'));
            await dialog.waitFor({ state: 'hidden' });
            assert.deepEqual((await read()).chanceWheel, { ...before.chanceWheel, seen: true });
          }
        }
        await openSave();
        const summary = page.locator('summary').filter({ hasText: 'Provisional squad' });
        await tap(summary);
        const list = page.getByRole('list', { name: 'Provisional XI', exact: true });
        await list.waitFor();
        assert.equal(await list.locator('li').count(), 11);
        for (const man of readProvisional(t).players) assert.ok((await list.innerText()).includes(man.name));
        await show(summary);
        await photo('provisional');
        assert.deepEqual((await read()).pendingTournament, t);
        await resume();
        if (before.chanceWheel && !before.chanceWheel.seen) {
          assert.deepEqual((await read()).chanceWheel, { ...before.chanceWheel, seen: true });
          assert.equal(await page.locator('[data-career-chance-wheel]').count(), 0);
        }
        await tap(summary);
        assert.equal(await list.locator('li').count(), 11);
        await tap(summary);
        const advance = page.getByRole('button', { name: 'Continue →', exact: true });
        await tap(advance);
        await summary.waitFor({ state: 'hidden' });
        if (before.pendingBallonDor) {
          await show(advance);
          await advance.tap();
        }
        await tap(page.locator('[data-intl-tile="squad"] button'));
        const verdict = page.getByText(/Rank among .* · #/);
        await show(verdict);
        assert.ok((await verdict.innerText()).includes('#' + t.provisional.selection.myRank + ' to #' + t.squad.myRank));
        const messages = { added: 'You made the cut after missing the provisional squad.', dropped: 'You missed the final cut.',
          kept: 'You kept your spot.', missed: 'You stayed outside the squad.' };
        assert.ok(await page.getByText(messages[group], { exact: true }).isVisible());
        await photo('final');
        assert.deepEqual((await read()).pendingTournament, t);
        assert.deepEqual(errors, []);
        console.log('SQUAD', era, width, t.year, t.nation, group);
      } catch (error) {
        await photo('error').catch(() => {});
        console.error((await page.locator('body').innerText()).slice(0, 1100));
        throw error;
      } finally { await context.close(); }
    }
  } finally { await browser.close(); }
}
