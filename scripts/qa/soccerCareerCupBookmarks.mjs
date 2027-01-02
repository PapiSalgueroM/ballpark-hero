// Local built app only. Use two independent slots with the very same recorded tie.
import assert from 'node:assert/strict';
import { chromium, webkit } from '../lib/playwrightLoader.mjs';
import { game, saves, datedMadrid, copaDriver, nextCopa, view } from './soccerCareerSpanishFixture.mjs';
import { phone } from './soccerCareerGermanEntryBrowser.mjs';

function finished(year, draw) {
  const { reload, turn, play } = copaDriver();
  const original = Date.now;
  try {
    Date.now = () => 1800000000000;
    let day = reload(datedMadrid(year, draw, true));
    for (const choice of [null, null, year === 2019 ? 'commit' : 'fast', 'fast', null]) {
      day = nextCopa(day);
      if (!view(day).copa.due) break;
      const fixture = view(day).copa.next.fixture;
      day = choice ? play(day, choice) : turn(day, { kind: 'copa-sim', fixture });
      day = turn(day, { kind: 'copa-continue', fixture });
    }
    return turn(nextCopa(day), { kind: 'finish' });
  } finally { Date.now = original; }
}

// No compensating scroll. A touch must land inside a visible control.
async function hit(page, el, expectedY) {
  await el.waitFor();
  const box = await el.evaluate(async button => {
    await document.fonts.ready;
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    const { x, y, width, height } = button.getBoundingClientRect();
    const cx = x + width / 2, cy = y + height / 2;
    return { cx, cy, width, height, fits: x >= 0 && y >= 0 && x + width <= innerWidth + 1
      && y + height <= innerHeight + 1 && button.scrollWidth <= button.clientWidth + 1
      && [y + 2, cy, y + height - 2].every(at => button.contains(document.elementFromPoint(cx, at))) };
  });
  assert.ok(box.fits && box.width >= 44 && box.height >= 44, el + ' ' + JSON.stringify(box));
  if (expectedY !== undefined) assert.ok(Math.abs(expectedY - box.cy) <= 1, 'Control moved ' + JSON.stringify(box));
  await page.touchscreen.tap(box.cx, box.cy);
  return box.cy;
}

const engine = process.argv.includes('--webkit') ? webkit : chromium;
const browser = await engine.launch(engine === webkit ? { executablePath: process.env.WEBKIT_PATH } : {});
try {
  for (const [year, draw, width] of [[2019, 11471, 320], [2024, 11443, 328], [2025, 11422, 390]]) {
    const closed = finished(year, draw);
    const row = closed.seasons.at(-1);
    const cup = game.savedSeasonCompetitions(closed, row).find(c => c.id === 'domestic');
    const steps = game.savedCupSteps(closed, row, cup, 2);
    const first = steps.findIndex(step => step.label.startsWith('Leg 1 · ') && step.label.endsWith('Half-time'));
    const second = year === 2019 ? steps.findIndex(step => step.label.startsWith('Leg 2 · ') && step.label.endsWith('Goal'))
      : steps.findLastIndex(step => step.shootout) - 1;
    assert.ok(first > 1 && second > first && second < steps.length - 1);
    if (year !== 2019) assert.ok(steps[second].shootout);
    const { page, tap, resume, photo, read, context, errors, key } = await phone(browser, saves, closed, width, 'bookmarks-' + year + '-' + engine.name());
    const get = name => page.getByRole('button', { name, exact: typeof name === 'string' });
    const list = () => tap(get(/Season replays/i));
    const replay = page.getByRole('region', { name: 'Cup replay' });
    const mark = get('Bookmark this moment');
    const next = get('Next moment');
    const current = i => replay.locator('progress[value="' + (i + 1) + '"]').waitFor();
    const saved = on => page.locator('button[aria-label="Bookmark this moment"][aria-pressed="' + on + '"]').waitFor();
    const savedGame = () => page.evaluate(k => localStorage.getItem(k), key);
    const visibleHelp = async () => {
      const result = await replay.evaluate(section => {
        const note = section.lastElementChild;
        const { x, y, height, width } = note.getBoundingClientRect();
        return { y, height, text: note.textContent, visible: note.scrollWidth <= note.clientWidth + 1 &&
          [y + 1, y + height - 1].every(at => note.contains(document.elementFromPoint(x + width / 2, at))) };
      });
      assert.ok(result.visible, JSON.stringify(result));
    };
    // Read the original legs directly. Do not use the display helper or
    // the saved final score to predict what belongs on screen now.
    const legs = row.cupRun.copa.legs.find(l => l.stage === 'SF');
    const totals = steps.map(step => {
      const current = step.shootout ? legs.second : step.label.startsWith('Leg 2 · ') ? step.score : null;
      return current ? [legs.first.map((n, side) => n + current[side]).join('-') + ' on aggregate'] : [];
    });
    const checkAggregate = async i => {
      const badge = replay.locator('[data-cup-aggregate]');
      assert.deepEqual(await badge.allTextContents(), totals[i], steps[i].label);
      if (totals[i].length) {
        assert.ok(await badge.isVisible());
        assert.equal((await replay.innerText()).split(totals[i][0]).length, 2);
      }
    };
    const check = async i => {
      await current(i);
      await checkAggregate(i);
      assert.equal(await replay.locator('h4').textContent(), steps[i].label);
      assert.equal(await replay.locator('strong').textContent(), steps[i].score.join('-'));
      assert.deepEqual(await replay.locator('dd').allTextContents(), steps[i].attempts
        ? ['shots','onTarget','blocks','saves'].map(stat => steps[i].attempts[stat].join('-')) : []);
      assert.ok(await get('Play').isVisible());
      await visibleHelp();
    };
    try {
      await resume();
      await list();
      await tap(get(new RegExp('^' + year + '/.* · ' + row.club)));
      await tap(page.locator('[data-centre-competition="domestic"]').first());
      await tap(page.locator('[data-centre-cup-open="2"]'));
      const beforeReview = await savedGame();
      const notes = page.getByRole('region', { name: 'Coach notes' });
      const review = game.savedCupReplay(closed, row, cup, 2);
      assert.deepEqual(review.steps, steps);
      assert.equal(review.notes.length, 2);
      await tap(get('Coach notes'));
      for (const [i, note] of review.notes.entries()) {
        const button = get('Leg ' + (i + 1));
        if (i) await hit(page, button);
        await notes.locator('button[aria-pressed="true"]').filter({ hasText: 'Leg ' + (i + 1) }).waitFor();
        assert.equal(await notes.locator('strong').textContent(), note.score.join('-'));
        assert.ok((await notes.innerText()).includes(note.focus.tip));
        await photo('coach-' + (i + 1));
        await hit(page, get('Watch this moment'));
        await check(note.focus.at);
        await hit(page, get('Close cup replay'));
        await notes.waitFor();
        assert.equal(await button.getAttribute('aria-pressed'), 'true');
      }
      await hit(page, get('Back to report'));
      await get('Coach notes').waitFor();
      assert.equal(await savedGame(), beforeReview);
      console.log(engine.name(), width, year, 'Coach notes and paused jumps on both legs OK');
      await tap(get('Replay cup tie'));
      await current(0);
      await checkAggregate(0);
      const before = await savedGame();
      if (width === 320) {
        // Refuse just the optional preference, never the temporary game save.
        await page.evaluate(() => {
          const write = Storage.prototype.setItem;
          Storage.prototype.setItem = function (name, value) {
            if (name.startsWith('seasonCentre:cupBookmarks:')) {
              Storage.prototype.setItem = write;
              throw new DOMException('Disabled', 'SecurityError');
            }
            return write.call(this, name, value);
          };
        });
        await hit(page, mark);
        await replay.getByRole('alert').waitFor();
        await saved(false);
        await visibleHelp();
        await photo('blocked');
        assert.equal(await savedGame(), before);
      }
      let y;
      for (let i = 1; i <= second; i++) {
        y = await hit(page, next, y);
        await current(i);
        await checkAggregate(i);
        if (steps[i].label === 'Leg 2 · Kickoff') await photo('second');
        if (i !== first && i !== second) continue;
        await check(i);
        await hit(page, mark);
        await saved(true);
        await check(i);
      }
      assert.equal(await savedGame(), before);
      console.log(engine.name(), width, year, 'checked aggregate through moment', second + 1, 'of', steps.length,
        'including', totals.slice(0, second + 1).filter(a => a.length).length, 'combined scores');
      await photo('marked');
      await hit(page, get('Close cup replay'));
      await tap(get(new RegExp('Jump to .*Moment ' + (first + 1) + '$')));
      await check(first);
      await saved(true);
      await hit(page, next, y);
      await check(first + 1);
      await saved(false);
      // A second slot has exactly the same player and match.
      await page.evaluate(k => localStorage.setItem(k + '-slot-2', localStorage.getItem(k)), key);
      await page.goto(new URL('/soccer-career?view=saves', page.url()).href);
      await tap(page.getByRole('link', { name: 'Resume slot 2' }));
      await list();
      await page.locator('[data-replay-row]').first().waitFor();
      assert.equal(await get(/Saved cup moments/).count(), 0);
      for (const [index, count] of [[second, 2], [first, 1]]) {
        await resume();
        await list();
        await tap(get('Saved cup moments (' + count + ') Last saved · ' + row.year + ' · ' + row.club + ' vs ' + cup.matches[2].opponent));
        await get(new RegExp('Moment ' + (index + 1) + '$')).waitFor();
        if (count === 2) await photo('list');
        await tap(get(new RegExp('Moment ' + (index + 1) + '$')));
        await check(index);
        await saved(true);
        assert.equal(await page.locator('[data-centre-cup-game]').getAttribute('data-centre-cup-game'), '2');
        if (count === 2) await photo('returned');
        const pre = await savedGame();
        await hit(page, mark);
        await saved(false);
        await hit(page, next, y);
        await current(index + 1);
        assert.equal(await savedGame(), pre);
        assert.deepEqual((await read()).seasons.at(-1), row);
      }
      await resume();
      await list();
      await page.locator('[data-replay-row]').first().waitFor();
      assert.equal(await get(/Saved cup moments/).count(), 0);
      assert.deepEqual(errors, []);
      console.log(engine.name(), width, year, first + 1, second + 1, steps[second].label, 'two slots, two jumps and two removals OK');
    } catch (error) {
      console.error('Screen', (await page.locator('body').innerText()).slice(-480));
      await photo('failed');
      throw error;
    } finally { await context.close(); }
  }
} finally { await browser.close(); }
