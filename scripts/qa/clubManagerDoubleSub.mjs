// PORT=4173 TZ=UTC node scripts/qa/clubManagerDoubleSub.mjs [--webkit]
// Add --lead for a one-goal lead at 68 minutes, through the report and a second reload.
// Only decisions made in the engine set up the save, including the two earlier stoppages.
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { build } from 'esbuild';
import { chromium, webkit } from '../lib/playwrightLoader.mjs';

const { outputFiles } = await build({
  stdin: { resolveDir: process.cwd(), contents: `
    import './src/lib/clubManagerTactics';
    export * as cm from './src/lib/clubManager';
    export { ensureAllEraRosters } from './src/lib/clubManagerEras';
  ` },
  platform: 'node', format: 'esm', bundle: true, write: false, logLevel: 'error',
});
const game = await import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64'));
await game.ensureAllEraRosters();
const { cm } = game;
const key = cm.SAVE_KEY;
const origin = 'http://127.0.0.1:' + Number(process.env.PORT || 4173);
const warmups = process.argv.includes('--warmups');
const manageClock = process.argv.includes('--clock');
const lead = process.argv.includes('--lead');
if (lead && (warmups || manageClock || process.argv.includes('--captain'))) throw new Error('Run --lead separately');
const captain = warmups || process.argv.includes('--captain');
const engine = process.argv.includes('--webkit') ? webkit : chromium;

function fixture(era) {
  let seed = 7162;
  const original = Math.random;
  Math.random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  try {
    const start = cm.beginLeagueCoachSeason(cm.startCareer('Everton', era, undefined,
      undefined, undefined, undefined, { latestRosters: true, historicalMatchdayCover: 1, inSeasonRatings: true }));
    let state = cm.playNextEntry(start, {}).state;
    if (era === 'now') for (const minute of [2, 4]) {
      const outId = state.live.onPitch[10 - state.live.subsUsed];
      const inId = cm.benchFor(state, outId).find(p => p.position !== 'GK').id;
      state = cm.changeLive(state, minute, { kind: 'sub', outId, inId });
    }
    state = cm.markLiveMinute(state, 6);
    assert.equal(cm.subsLeftOf(state), 3);
    assert.equal(cm.stopsLeftOf(state), era === 'now' ? 1 : null);
    return state;
  } finally { Math.random = original; }
}

function seeded(n, run) {
  const rng = Math.random;
  Math.random = () => ((n = (Math.imul(n, 1664525) + 1013904223) >>> 0) / 4294967296);
  try { return run(); }
  finally { Math.random = rng; }
}

const leadSeeds = { now: 18, era2005: 14, era2010: 5, era2015: 19, era2020: 18 };
function secondHalf(start, era) {
  return seeded(Math.imul(leadSeeds[era], 2654435761) >>> 0, () => cm.startSecondHalf(start));
}

// Pair each draw at 70 minutes. Only count what happens after the order.
if (process.argv.includes('--balance')) {
  for (const era of Object.keys(leadSeeds)) {
    const state = cm.markLiveMinute(secondHalf(fixture(era), era), 70);
    const before = JSON.stringify(state);
    const seen = cm.playedBy(70, 0);
    const counts = { protect: [0, 0], hurry: [0, 0] };
    for (let i = 1; i <= 256; ++i) {
      for (const [plan, goals] of Object.entries(counts)) {
        const result = seeded(Math.imul(i, 2654435761) >>> 0, () =>
          cm.changeLive(state, 70, { kind: 'manageClock', plan }));
        const live = result.live;
        assert.equal(live.clockOrders.second.plan, plan);
        assert.equal(cm.subsLeftOf(result), cm.subsLeftOf(state));
        assert.equal(cm.stopsLeftOf(result), cm.stopsLeftOf(state));
        for (const key of ['h2Play', 'h2My', 'h2Opp', 'h2Cards', 'h2Injuries']) {
          assert.deepEqual(live[key].filter(seen), state.live[key].filter(seen));
        }
        goals[0] += live.h2My.filter(line => !seen(line)).length;
        goals[1] += live.h2Opp.filter(line => !seen(line)).length;
      }
    }
    assert.equal(JSON.stringify(state), before);
    console.log(era, '256 paired finishes, goals for and against', counts);
    for (const side of [0, 1]) assert.ok(counts.hurry[side] > counts.protect[side]);
  }
  process.exit(0);
}

const browser = await engine.launch(engine === webkit && process.env.WEBKIT_PATH ? { executablePath: process.env.WEBKIT_PATH } : {});
try {
  for (const [era, width, height] of [
    ['now', 320, 568], ['era2005', 328, 554], ['era2010', 390, 730],
    ['era2015', 1080, 758], ['era2020', 1408, 791], ['now', 1300, 609],
  ]) {
    let start = fixture(era);
    if (lead) {
      // The existing 90+1 fixtures for 2005 and 2015 are level at 68.
      // Use separate first-choice one-goal leads for this earlier decision.
      const seed = { era2005: 15, era2015: 1 }[era] ?? leadSeeds[era];
      const match = seeded(Math.imul(seed, 2654435761) >>> 0, () => cm.startSecondHalf(start));
      const shown = cm.playedBy(68);
      const score = match.live.myGoals + match.live.h2My.filter(shown).length
        - match.live.oppGoals - match.live.h2Opp.filter(shown).length;
      assert.equal(score, 1, era);
      start = cm.markLiveMinute(match, 68);
    }
    if (manageClock) {
      start = cm.markLiveMinute(secondHalf(start, era), 90, 1);
      const l = start.live;
      assert.equal(l.myGoals + l.h2My.filter(cm.playedBy(90, 1)).length - l.oppGoals - l.h2Opp.filter(cm.playedBy(90, 1)).length, 1);
      assert.ok(l.added.h2 >= 5);
    }
    const touch = width <= 390;
    const context = await browser.newContext({
      viewport: { width, height }, hasTouch: touch, isMobile: touch,
      serviceWorkers: 'block', reducedMotion: 'reduce',
      storageState: { cookies: [], origins: [{ origin, localStorage: [
        { name: 'cookie-consent', value: 'essential' }, { name: key, value: JSON.stringify(cm.trimCareer(start)) },
      ] }] },
    });
    const page = await context.newPage();
    if (lead) await page.clock.install();
    const errors = [];
    const name = [engine.name(), era, width].join('-');
    page.on('pageerror', e => errors.push(e.message));
    const press = el => touch ? el.tap() : el.press('Enter');
    const button = name => page.getByRole('button', { name, exact: true });
    const snap = async label => {
      if (process.env.SHOTS) await page.screenshot({ scale: 'css', path: join(process.env.SHOTS, name + '-' + label + '.png') });
    };
    const resume = async () => {
      await press(page.getByTestId('cm-slot-1').getByRole('button', { name: 'Resume Career', exact: true }));
      // At 2x a second of renderer latency between two taps moves the
      // fixture a full minute. Hold browser time across the initial taps
      // only, then let the game's own pause carry the whole decision.
      if (lead) {
        await button('Resume match').waitFor();
        await page.clock.pauseAt(new Date(await page.evaluate(() => Date.now()) + 5000));
      }
      await press(button('Resume match'));
      await page.locator('[data-cm-live-view]').first().waitFor();
      if (lead) {
        await press(button('Pause'));
        await button('Resume').waitFor();
        await page.clock.resume();
        assert.equal(await page.locator('[data-cm-live-stage="second"]').getAttribute('data-cm-live-minute'), '68');
      }
    };
    const read = () => page.evaluate(k => JSON.parse(localStorage.getItem(k)), key);
    const sheet = page.locator('[data-cm-live-sheet]');
    const plan = page.locator('[data-cm-double-sub]');
    const selects = plan.locator('select');
    const badge = page.locator('button[data-cm-captain="1"]');
    const wearer = async () => {
      assert.equal(await badge.count(), 1);
      return badge.getAttribute('data-cm-dot');
    };
    const open = async (id) => {
      await press(id ? page.locator(`button[data-cm-dot="${id}"]`) : page.locator('button[data-cm-dot]:not([disabled])').nth(3));
      await sheet.waitFor();
    };
    try {
      await context.route('**/*', r => new URL(r.request().url()).origin === origin && r.request().method() === 'GET'
        ? r.continue() : r.abort());
      await page.goto(origin + '/club-manager');
      await resume();
      if (manageClock) {
        const tactics = page.locator('button[aria-controls="cm-live-side"]').filter({ hasText: 'Tactics' });
        await press(tactics);
        const panel = page.locator('[data-cm-live-tactics="stage"] [data-cm-manage-clock]');
        await panel.waitFor();
        const plan = width === 390 || width === 1080 ? 'hurry' : 'protect';
        const order = panel.locator(`[data-cm-clock-plan="${plan}"]`);
        await order.scrollIntoViewIfNeeded();
        const bounds = await order.boundingBox();
        assert.ok(bounds && bounds.height >= 44 && bounds.x >= 0 && bounds.x + bounds.width <= width);
        await snap('call');
        await press(order);
        await panel.locator('[role="status"]').waitFor();
        const saved = await read();
        const call = saved.live.clockOrders.second;
        assert.equal(call.plan, plan);
        assert.equal(call.minute, 90);
        assert.ok(call.plus >= 1 && call.plus < start.live.added.h2);
        for (const field of ['h2My', 'h2Opp', 'h2Play', 'h2Cards', 'h2Injuries']) {
          const seen = cm.playedBy(90, call.plus);
          assert.deepEqual(saved.live[field].filter(seen), start.live[field].filter(seen), field);
        }
        assert.deepEqual(saved.live.subs, start.live.subs);
        await page.reload();
        await resume();
        await press(tactics);
        await panel.locator('[role="status"]').waitFor();
        assert.equal(await panel.locator('button').count(), 0);
        assert.deepEqual((await read()).live.clockOrders.second, call);
        assert.ok((await panel.innerText()).includes(cm.minuteLabel(call)));
        await snap('saved');
        assert.deepEqual(errors, []);
        console.log(name, cm.minuteLabel(call), plan, 'one-goal lead, saves and reopens without a redraw');
        continue;
      }
      const pick = async () => {
        const current = await wearer();
        const ids = await page.locator('button[data-cm-dot]:not([disabled])').evaluateAll(nodes => nodes.map(n => n.dataset.cmDot));
        return ids.find(id => id && id !== current && start.squad.some(p => p.id === id && !p.onLoan && p.position !== 'GK'));
      };
      const give = async id => {
        assert.ok(id);
        const change = button('Give the armband');
        await change.scrollIntoViewIfNeeded();
        const box = await change.boundingBox();
        assert.ok(box && box.height >= 44 && box.x >= 0 && box.x + box.width <= width);
        await snap('captain');
        await press(change);
        await change.waitFor({ state: 'hidden' });
        assert.equal(await wearer(), id);
        assert.ok((await sheet.locator('[data-cm-captain-panel]').innerText()).includes(start.squad.find(p => p.id === id).name));
        const saved = await read();
        assert.equal(saved.live.captainChanges.at(-1).playerId, id);
        assert.equal(saved.setPieces?.captain, start.setPieces?.captain);
      };
      await open(captain ? await pick() : undefined);
      const before = (await read()).live;
      const firstOff = await sheet.getAttribute('data-cm-live-sheet');
      if (captain) {
        await give(firstOff);
        assert.deepEqual((await read()).live.subs, before.subs);
      }
      const benchIds = await sheet.locator('[data-cm-live-bench]').evaluateAll(els => els.map(e => e.dataset.cmLiveBench));
      const [a, b] = benchIds.filter(id => start.squad.find(p => p.id === id).position !== 'GK');
      if (warmups) {
        const warm = id => sheet.locator(`[data-cm-warmup="${id}"]`);
        for (const id of [a, b]) {
          await warm(id).scrollIntoViewIfNeeded();
          const box = await warm(id).boundingBox();
          assert.ok(box && box.x >= 0 && box.x + box.width <= width && box.height >= 44);
          await press(warm(id));
          assert.match(await warm(id).innerText(), /5 min/);
        }
        await press(warm(b));
        assert.deepEqual((await read()).live.warmups.map(row => row.playerId), [a]);
        assert.deepEqual((await read()).live.subs, before.subs);
        await snap('warming');
        await page.reload();
        await resume();
        await open(firstOff);
        assert.equal(await warm(a).getAttribute('aria-pressed'), 'true');
        assert.equal(await warm(b).getAttribute('aria-pressed'), 'false');
        await press(sheet.getByRole('button', { name: 'Close', exact: true }));
        await warm(a).waitFor({ state: 'hidden' });
        const target = (await read()).live.warmups[0].minute + 5;
        await page.waitForFunction(t => {
          const el = document.querySelector('[data-cm-live-minute]');
          return el && Number(el.dataset.cmLiveMinute) >= t;
        }, target);
        await open(firstOff);
        assert.match(await warm(a).innerText(), /Ready/);
        await snap('ready');
      }
      const out = start.live.onPitch.find((id, i) => i && id !== firstOff);
      const choose = async () => {
        await press(button('Plan double sub'));
        await plan.waitFor();
        assert.ok(await button('Confirm both').isDisabled());
        assert.equal(await sheet.locator('[data-cm-live-bench]').count(), 0);
        assert.ok((await plan.innerText()).includes(era === 'now' ? 'Uses one stop.' : 'No stoppage limit.'));
        assert.deepEqual(await selects.evaluateAll(els => els.map(el => el.value)), ['', '', '']);
        await selects.nth(0).selectOption(a);
        await selects.nth(1).selectOption(out);
        assert.ok(await button('Confirm both').isDisabled());
        assert.equal(await selects.nth(2).locator('option[value="' + a + '"]').count(), 0);
        assert.equal(await selects.nth(1).locator('option[value="' + firstOff + '"]').count(), 0);
        await selects.nth(2).selectOption(b);
        assert.ok(await button('Confirm both').isEnabled());
      };
      await choose();
      await selects.nth(0).selectOption(b);
      assert.ok(await button('Confirm both').isDisabled());
      await press(plan.getByRole('button', { name: 'Cancel', exact: true }));
      await plan.waitFor({ state: 'hidden' });
      assert.equal(await sheet.locator('[data-cm-live-bench]').count(), benchIds.length);
      assert.deepEqual((await read()).live.subs, before.subs);
      await choose();
      await press(sheet.getByRole('button', { name: 'Close', exact: true }));
      await sheet.waitFor({ state: 'hidden' });
      await open(firstOff);
      assert.equal(await sheet.getAttribute('data-cm-live-sheet'), firstOff);
      await choose();
      assert.deepEqual((await read()).live.onPitch, before.onPitch);
      const layout = await plan.evaluate(el => {
        function luminance(color) {
          const [r, g, b] = color.match(/\d+/g).map(c => {
            const channel = Number(c) / 255;
            return channel <= .04045 ? channel / 12.92 : ((channel + .055) / 1.055) ** 2.4;
          });
          return .2126 * r + .7152 * g + .0722 * b;
        }
        return {
          overflow: Math.max(el.scrollWidth - el.clientWidth, document.documentElement.scrollWidth - innerWidth),
          heights: [...el.querySelectorAll('select,button')].map(x => x.getBoundingClientRect().height),
          contrast: [...el.querySelectorAll('select')].map(x => {
            const css = getComputedStyle(x);
            const fg = luminance(css.color), bg = luminance(css.backgroundColor);
            return (Math.max(fg, bg) + .05) / (Math.min(fg, bg) + .05);
          }),
        };
      });
      assert.ok(layout.overflow <= 1 && layout.heights.every(n => n >= 44)
        && layout.contrast.every(ratio => ratio >= 4.5), JSON.stringify(layout));
      const ratings = await plan.locator('[data-cm-double-ratings]').evaluateAll(nodes => nodes.map(el => {
        const bounds = el.getBoundingClientRect();
        const row = el.parentElement.getBoundingClientRect();
        if (el.scrollWidth > el.clientWidth || bounds.right > row.right - 26 || bounds.left < row.left) {
          throw Error('Rating or fitness clipped');
        }
        return el.innerText;
      }));
      assert.deepEqual(ratings, [a, out, b].map(id => {
        const p = start.squad.find(p => p.id === id);
        return p.rating + ' OVR · ' + Math.round(p.fitness) + ' fit';
      }));
      await button('Confirm both').scrollIntoViewIfNeeded();
      await snap('draft');
      // This fixture measures two complete 68-to-90 appearances. Reproduce
      // the remainder of the match too. Forced exits have separate draws.
      if (lead) await page.evaluate(() => {
        let seed = 7162;
        Math.random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
      });
      await press(button('Confirm both'));
      await page.waitForFunction(([k, n]) => JSON.parse(localStorage.getItem(k)).live?.subsUsed === n, [key, before.subsUsed + 2]);
      const saved = await read();
      const swaps = saved.live.subs.slice(-2);
      assert.deepEqual(swaps.map(s => [s.offId, s.onId]), [[firstOff, a], [out, b]]);
      if (warmups) {
        assert.equal(swaps[0].warmedFrom.playerId, a);
        assert.ok(swaps[0].minute >= swaps[0].warmedFrom.minute + 5);
        assert.ok(!swaps[1].warmedFrom && !saved.live.warmups);
        console.log(name, 'recalled one, reopened the other and fielded a ready substitute');
      }
      if (lead) {
        assert.equal(swaps[0].minute, 68);
        for (const field of ['h2My', 'h2Opp', 'h2Play', 'h2Cards', 'h2Injuries']) {
          const shown = cm.playedBy(68);
          assert.deepEqual(saved.live[field].filter(shown), start.live[field].filter(shown), field);
        }
      }
      assert.equal(swaps[0].minute, swaps[1].minute);
      assert.equal(swaps[0].plus, swaps[1].plus);
      assert.equal(cm.subsLeftOf(saved), 1);
      assert.equal(cm.stopsLeftOf(saved), era === 'now' ? 0 : null);
      assert.deepEqual(saved.live.onPitch, before.onPitch.map(id => id === firstOff ? a : id === out ? b : id));
      assert.deepEqual(saved.xiIds, start.xiIds);
      let successor;
      if (captain) {
        const deputy = await wearer();
        assert.ok(saved.live.onPitch.includes(deputy));
        assert.notEqual(deputy, firstOff);
        successor = await pick();
        await open(successor);
        await give(successor);
      }
      await page.reload();
      await resume();
      await open(successor);
      if (captain) {
        assert.equal(await wearer(), successor);
        assert.equal(await button('Give the armband').count(), 0);
        assert.equal((await read()).setPieces?.captain, start.setPieces?.captain);
        console.log(name, 'captain', firstOff, 'replaced, then', successor, 'after reload');
      }
      assert.equal(await button('Plan double sub').count(), 0);
      const reopened = await read();
      for (const field of ['onPitch', 'subs', 'subsUsed', 'startXi', 'h1Cards', 'h1Injuries', 'h1My', 'h1Opp']) {
        assert.deepEqual(reopened.live[field], saved.live[field], field);
      }
      assert.deepEqual(errors, []);
      await snap('resumed');
      if (lead) {
        await press(sheet.getByRole('button', { name: 'Close', exact: true }));
        await press(button('Skip'));
        await press(button('Full report'));
        await page.locator('[data-cm-added="h2"]').waitFor();
        const end = await read();
        assert.equal(end.week, start.week + 1);
        assert.ok(!end.live);
        assert.equal(end.resultLog.length, start.resultLog.length + 1);
        const player = (s, id) => s.squad.find(p => p.id === id);
        for (const id of [firstOff, out, a, b]) assert.equal(player(end, id).apps, (player(start, id).apps ?? 0) + 1);
        for (const id of [a, b]) assert.equal(player(end, id).lastTen.at(-1), 0.26);
        await press(button('Continue'));
        await page.locator('[data-cm-hub]').waitFor();
        await page.locator('[data-cm-hub-tiles]').waitFor();
        await page.reload();
        await press(page.getByTestId('cm-slot-1').getByRole('button', { name: 'Resume Career', exact: true }));
        await page.locator('[data-cm-hub]').waitFor();
        await page.locator('[data-cm-hub-tiles]').waitFor();
        const again = await read();
        assert.deepEqual(again.resultLog, end.resultLog);
        assert.deepEqual(again.table, end.table);
        for (const id of [firstOff, out, a, b]) assert.deepEqual(player(again, id).lastTen, player(end, id).lastTen);
        assert.deepEqual(errors, []);
        console.log(name, '68 min, both changes held through full time and reload');
      }
      console.log(name, swaps[0].minute, Math.min(...layout.contrast).toFixed(2), 'contrast, cancel, close, confirm, reload. One sub left. Stops:', cm.stopsLeftOf(reopened));
    } catch (error) {
      console.log(name, errors, (await page.locator('body').innerText()).slice(0, 750));
      await snap('failed');
      throw error;
    } finally { await context.close(); }
  }
} finally { await browser.close(); }
