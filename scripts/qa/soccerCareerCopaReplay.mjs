import assert from 'node:assert/strict';
import { checkLegReplay } from './soccerCareerCupAttempts.mjs';
import { game } from './soccerCareerSpanishFixture.mjs';

export async function checkReplayScreen({ page, replay, closed, index, photo, label }) {
  const row = closed.seasons.at(-1);
  const path = game.readCupRun(row);
  const tie = path.stages[index];
  const report = game.savedSeasonCompetitions(closed, row).find(c => c.id === 'domestic');
  const moments = game.savedCupSteps(closed, row, report, index);
  const sheets = game.copaGameFor(path.copa, row.club, tie.stage).sheets;
  for (const [i, sheet] of sheets.entries()) {
    checkLegReplay(moments.filter(m => m.label.startsWith('Leg ' + (i + 1) + ' · ')), sheet, i);
  }
  const last = moments.findIndex(m => m.label === 'On aggregate');
  assert.ok(last > 1);
  const next = replay.getByRole('button', { name: 'Next moment' });
  // Only tap visible controls. No automatic scrolling between moments.
  let nextTap;
  const turn = async (target, at) => {
    const box = await target.evaluate(el => {
      const { x, y, width, height } = el.getBoundingClientRect();
      const cx = x + width / 2, cy = y + height / 2;
      return { width, height, cx, cy, clear: el.contains(document.elementFromPoint(cx, cy)) };
    });
    assert.ok(box.clear && box.width >= 44 && box.height >= 44, label + ' ' + at + ' ' + JSON.stringify(box));
    if (target === next) {
      nextTap ??= { x: box.cx, y: box.cy };
      assert.ok(Math.abs(nextTap.y - box.cy) <= 1, label + ' moved Next at ' + at + ' from ' + nextTap.y + ' to ' + box.cy);
      await page.touchscreen.tap(nextTap.x, nextTap.y);
    } else await page.touchscreen.tap(box.cx, box.cy);
    await replay.locator('progress[value="' + (at + 1) + '"]').waitFor();
  };
  const check = async i => {
    const moment = moments[i];
    const actual = await replay.evaluate(panel => {
      const stats = panel.querySelector('dl');
      return {
        label: panel.querySelector('h4').textContent, score: panel.querySelector('strong').textContent,
        stats: stats ? Array.from(stats.children, cell => [
          cell.querySelector('dt').textContent, cell.querySelector('dd').textContent,
        ]) : null,
        fits: panel.scrollWidth <= panel.clientWidth + 1 && (!stats || Array.from(stats.children).every(cell => {
          const { x, y, width, height } = cell.getBoundingClientRect();
          return cell.scrollWidth <= cell.clientWidth + 1 && [1, height - 1].every(offset =>
            cell.contains(document.elementFromPoint(x + width / 2, y + offset)));
        })),
        text: panel.querySelector('[role=status]').innerText,
      };
    });
    assert.equal(actual.label, moment.label);
    assert.equal(actual.score, moment.score.join('-'));
    assert.ok(actual.fits, label + ' ' + i + ' ' + actual.text);
    const stats = moment.attempts;
    if (i < last) {
      assert.deepEqual(actual.stats, [['Shots', stats.shots.join('-')], ['On target', stats.onTarget.join('-')],
        ['Blocks', stats.blocks.join('-')], ['Saves', stats.saves.join('-')]]);
      assert.doesNotMatch(actual.text, /Shots \d+-\d+ · On target/);
    } else assert.equal(actual.stats, null);
  };
  for (let i = 0; i <= last; i++) {
    if (i) await turn(next, i);
    await check(i);
    if (moments[i].label.endsWith('Match suspended')) await photo('suspension');
    if (moments[i].label.includes('Restart in')) await photo('restart-replay');
    if (moments[i].label === 'Leg 1 · Half-time') await photo('first-half');
    if (moments[i].label === 'Leg 2 · Kickoff') {
      await turn(replay.getByRole('button', { name: 'Previous moment' }), i - 1);
      await check(i - 1);
      await turn(next, i);
      await check(i);
    }
    if (i === last - 1) await photo('return-total');
  }
  console.log(label, 'moments', last, 'shots', sheets[0].shots.length + sheets[1].shots.length, 'Next at', nextTap.y);
  // Keep the original jump-to-end test even when aggregate is the final moment.
  await turn(replay.getByRole('button', { name: 'Previous moment' }), last - 1);
  await check(last - 1);
}
