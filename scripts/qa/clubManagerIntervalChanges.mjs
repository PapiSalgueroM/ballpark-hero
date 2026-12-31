// TZ=UTC node scripts/qa/clubManagerCareerContinuity.mjs --interval-changes [--browser] [--webkit]
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { latest } from './clubManagerEraContinuity.mjs';

const player = (state, id) => state.squad.find(p => p.id === id);
const leagues = [
  ['Real Madrid', 'La Liga'], ['Inter Milan', 'Serie A'],
  ['Borussia Dortmund', 'Bundesliga'], ['Lyon', 'Ligue 1'],
];
const eras = ['era2005', 'era2010', 'era2015', 'era2020', 'now'];

function checkEnd(start, end, ids, competition, minutes, exitMinute) {
  assert.equal(end.week, start.week + 1);
  assert.equal(end.resultLog.length, start.resultLog.length + 1);
  assert.ok(!end.live);
  if (competition === 'cup') {
    assert.deepEqual(end.table, start.table);
    assert.ok(end.cupBracket.some(tie => tie.mine && tie.winner));
  } else {
    assert.deepEqual(end.cupBracket, start.cupBracket);
    assert.notDeepEqual(end.table, start.table);
  }
  const [starter, first, second] = ids;
  const shares = [1, Math.round(22 / minutes * 100) / 100, Math.round((minutes - 45) / minutes * 100) / 100];
  if (exitMinute !== undefined) shares[2] = Math.round((exitMinute - 45) / minutes * 100) / 100;
  for (const [index, id] of [starter, first, second].entries()) {
    const before = player(start, id), after = player(end, id);
    assert.equal(after.apps, (before.apps ?? 0) + 1, before.name);
    assert.equal(after.comp[competition].apps, (before.comp?.[competition]?.apps ?? 0) + 1, before.name);
    assert.equal(after.lastTen.at(-1), shares[index], before.name);
  }
}

export function checkIntervalChanges({ game, storage, reopen, hash }, raw) {
  const { cm } = game;
  const log = { matches: 0, reloads: 0, peakChars: 0, three: 0, five: 0 };
  const cases = [];
  const exits = [];
  const saved = state => {
    const stamp = s => hash([s.week, s.live, s.calendar, s.cupBracket, s.table, s.resultLog,
      s.squad.map(p => [p.id, p.apps, p.lastTen, p.comp])]);
    const before = stamp(state);
    const after = reopen(state, log);
    assert.equal(stamp(after), before, 'The match or player record changed on reload');
    return after;
  };
  function play(start, competition, size) {
    let s = start;
    for (let i = 0; i < 10 && s.calendar[s.week].type !== competition; i++) {
      const step = cm.playNextEntry(s, { skipHalftime: true });
      assert.ok(!step.blocked && step.state.week > s.week);
      s = step.state;
    }
    assert.equal(s.calendar[s.week].type, competition);
    const kickoff = cm.playNextEntry(s).state;
    assert.equal(kickoff.live.week, s.week);
    assert.equal(kickoff.calendar[kickoff.live.week].type, competition);
    if (competition === 'cup') assert.equal(kickoff.live.opponent, 'Coventry City');
    const rule = cm.matchRuleOf(kickoff);
    assert.ok([3, 5].includes(rule.subs));
    log[rule.subs === 3 ? 'three' : 'five']++;
    const starter = kickoff.live.onPitch[10];
    const first = cm.benchFor(kickoff, starter).find(p => p.position !== 'GK').id;
    const changed = cm.changeLive(kickoff, 24, { kind: 'sub', outId: starter, inId: first });
    assert.ok(changed, start.clubName);
    const half = saved(cm.markLiveMinute(changed, 45, changed.live.added.h1));
    const second = cm.benchFor(half, first).find(p => p.position !== 'GK').id;
    const ids = [starter, first, second];
    assert.equal(new Set(ids).size, 3);
    const before = hash(half);
    assert.equal(cm.makeHalftimeSub(half, first, starter), null);
    const atBreak = cm.makeHalftimeSub(half, first, second);
    assert.ok(atBreak, start.clubName);
    assert.equal(hash(half), before);
    const restart = saved(atBreak);
    const live = restart.live;
    assert.equal(cm.subsLeftOf(restart), rule.subs - 2);
    assert.equal(cm.stopsUsed(live), rule.stops === null ? 0 : 1);
    assert.deepEqual(live.subs.map(sub => [sub.minute, sub.offId, sub.onId, !!sub.stop]),
      [[24, starter, first, rule.stops !== null], [46, first, second, false]]);
    assert.deepEqual(live.startXi, kickoff.live.startXi);
    assert.deepEqual(live.onPitch, kickoff.live.onPitch.map(id => id === starter ? second : id));
    assert.ok(!cm.benchFor(restart).some(p => ids.includes(p.id)));
    assert.equal(cm.makeHalftimeSub(restart, second, first), null);
    const playing = saved(cm.markLiveMinute(cm.startSecondHalf(restart), 63));
    assert.equal(playing.live.minute, 63);
    assert.deepEqual(playing.live.subs, live.subs);
    assert.deepEqual(playing.live.onPitch, live.onPitch);
    assert.deepEqual(playing.table, s.table);
    assert.deepEqual(playing.resultLog, s.resultLog);
    const { state, report } = cm.resumeMatch(playing, true);
    assert.equal(report.competition, competition);
    assert.deepEqual(report.detail.oppXi, live.oppXi);
    assert.deepEqual(report.detail.subs, [
      { off: player(s, starter).name, on: player(s, first).name, minute: 24 },
      { off: player(s, first).name, on: player(s, second).name, minute: 46 },
    ]);
    const end = saved(state);
    for (const id of ids) assert.equal(report.detail.myRatings.filter(r => r.name === player(s, id).name).length, 1);
    const injury = report.detail.injuries.find(line => line.id === second);
    checkEnd(half, end, ids, competition, report.detail.et?.to ?? 90, injury?.minute);
    if (injury) {
      exits.push([s.eraId, s.clubName, injury.name, injury.minute, injury.weeks]);
      // Keep the original full-half comparison too. Play on from exactly
      // the same saved restart, with an uninterrupted second appearance.
      const rng = Math.random;
      try {
        Math.random = game.keyedRng('interval|uninterrupted');
        const full = cm.resumeMatch(cm.startSecondHalf(restart), true);
        assert.ok(!full.report.detail.injuries.some(line => line.id === second));
        assert.ok(!full.report.detail.cards.some(line => line.id === second && line.kind === 'red'));
        checkEnd(half, full.state, ids, competition, full.report.detail.et?.to ?? 90);
      } finally { Math.random = rng; }
    }
    if (size) cases.push({ half, ids, competition, size });
    log.matches++;
  }
  function reset(seed) {
    let tick = Date.UTC(2026, 7, 1);
    Date.now = () => tick++;
    Math.random = game.keyedRng('interval|' + seed);
    game.saveFence.release(cm.SAVE_KEY);
    storage.clear();
  }
  reset('cup');
  storage.set(cm.SAVE_KEY, raw);
  play(cm.loadCareer(), 'cup', [320, 568]);
  const screens = [[328, 554], [390, 730], [1080, 758], [1408, 791], [1300, 609]];
  for (const [i, era] of eras.entries()) {
    for (const [j, [club, league]] of leagues.entries()) {
      reset(era + '|' + club);
      const start = cm.startCareer(club, era, undefined, undefined, undefined, undefined, latest);
      assert.equal(cm.careerLeagueOf(start).name, league);
      assert.equal(start.clubName, club);
      const s = game.openTrainingYear(cm.beginLeagueCoachSeason({ ...start, worldRatingSeason: start.season }));
      play(s, 'league', i % leagues.length === j ? screens[i] : null);
    }
  }
  assert.deepEqual(exits, [
    ['era2005', 'Inter Milan', 'Giuseppe Favalli', 85, 3],
    ['era2010', 'Lyon', 'Jimmy Briand', 83, 1],
  ]);
  console.log('Interval injuries and full halves', JSON.stringify(exits));
  assert.equal(log.matches, 21);
  assert.ok(log.three && log.five);
  console.log('Interval changes', JSON.stringify(log));
  return cases;
}

export async function inspectIntervalChanges(cm, cases, useWebKit) {
  const { chromium, webkit } = await import('../lib/playwrightLoader.mjs');
  const engine = useWebKit ? webkit : chromium;
  const browser = await engine.launch(useWebKit && process.env.WEBKIT_PATH ? { executablePath: process.env.WEBKIT_PATH } : {});
  const key = cm.SAVE_KEY;
  const origin = 'http://127.0.0.1:' + Number(process.env.PORT || 4173);
  try {
    for (const { half, ids, competition, size: [width, height] } of cases) {
      const touch = width <= 1080;
      const name = [engine.name(), half.eraId, width].join('-');
      const [starter, first, second] = ids;
      const ctx = await browser.newContext({ viewport: { width, height }, isMobile: touch, hasTouch: touch,
        serviceWorkers: 'block', reducedMotion: 'reduce',
        storageState: { cookies: [], origins: [{ origin, localStorage: [
          { name: key, value: JSON.stringify(cm.trimCareer(half)) }, { name: 'cookie-consent', value: 'essential' },
        ] }] } });
      await ctx.routeWebSocket('**/*', socket => socket.close());
      await ctx.route('**/*', r => r.request().method() === 'GET' && new URL(r.request().url()).origin === origin
        ? r.continue() : r.abort());
      const page = await ctx.newPage(), errors = [];
      page.on('pageerror', e => errors.push(String(e)));
      const read = () => page.evaluate(k => JSON.parse(localStorage.getItem(k)), key);
      const press = el => touch ? el.tap() : el.press('Enter');
      const button = name => page.getByRole('button', { name, exact: true });
      const resume = () => press(page.getByTestId('cm-slot-1').getByRole('button', { name: 'Resume Career', exact: true }));
      const interval = async () => {
        await resume();
        await press(button('Resume match'));
        await page.locator('[data-cm-live-stage="interval"]').waitFor();
      };
      const shot = async label => {
        if (process.env.SHOTS) await page.screenshot({ scale: 'css', path: join(process.env.SHOTS, name + '-' + label + '.png') });
      };
      const outgoing = id => page.locator(`[data-cm-interval-out="${id}"]`);
      const incoming = id => page.locator(`[data-cm-interval-in="${id}"]`);
      const inspect = async (el, label) => {
        await el.evaluate(node => node.scrollIntoView({ block: 'center', behavior: 'instant' }));
        const box = await el.boundingBox();
        assert.ok(box.height >= 44 && box.x >= 0 && box.x + box.width <= width + 1, JSON.stringify(box));
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
        if (label !== 'bench') {
          const ratio = await el.getByText(label === 'saved' ? 'On at the break' : "On at 24'", { exact: true }).evaluate(node => {
            const luma = value => {
              const [r, g, b] = value.match(/\d+/g).slice(0, 3).map(n => Number(n) / 255)
                .map(c => c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
              return 0.2126 * r + 0.7152 * g + 0.0722 * b;
            };
            const fg = luma(getComputedStyle(node).color);
            for (let parent = node; parent; parent = parent.parentElement) {
              const css = getComputedStyle(parent);
              if (Number(css.opacity) !== 1) return 0;
              if (!css.backgroundColor.startsWith('rgb(')) continue;
              const bg = luma(css.backgroundColor);
              return (Math.max(fg, bg) + .05) / (Math.min(fg, bg) + .05);
            }
            return 0;
          });
          assert.ok(ratio >= 4.5, name + ' ' + label + ' contrast ' + ratio);
          console.log('Entry time', name, label, ratio.toFixed(2), box.height);
        }
        await shot(label);
      };
      try {
        await page.goto(origin + '/club-manager');
        await interval();
        assert.equal(await outgoing(first).isEnabled(), true);
        assert.ok((await outgoing(first).textContent()).includes("On at 24'"));
        await inspect(outgoing(first), 'first');
        await press(outgoing(first));
        await incoming(second).waitFor();
        assert.equal(await incoming(starter).count(), 0);
        await inspect(incoming(second), 'bench');
        await press(incoming(second));
        await page.waitForFunction(k => JSON.parse(localStorage.getItem(k))?.live?.subsUsed === 2, key);
        const changed = await read();
        assert.deepEqual(changed.live.subs.map(s => [s.offId, s.onId, s.minute]), [[starter, first, 24], [first, second, 46]]);
        assert.equal(cm.stopsUsed(changed.live), cm.stopsUsed(half.live));
        await page.reload({ waitUntil: 'domcontentloaded' });
        await interval();
        assert.deepEqual((await read()).live, changed.live);
        assert.ok(await outgoing(second).isDisabled());
        assert.ok((await outgoing(second).textContent()).includes('On at the break'));
        await inspect(outgoing(second), 'saved');
        await press(button('Starting XIs'));
        const rows = page.locator('[data-cm-halftime-name]');
        assert.deepEqual(await rows.allTextContents(), [...half.live.startXi, first].map(id => player(half, id).name));
        await press(button('Back'));
        // Keep the uninterrupted half reproducible in both engines.
        // The seeded league fixtures above also cover two forced exits.
        await page.evaluate(() => {
          let seed = 7162;
          Math.random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
        });
        await press(button('Second half'));
        await page.locator('[data-cm-live-stage="second"]').waitFor({ state: 'attached' });
        await press(button('Skip'));
        await press(button('Full report'));
        await page.locator('[data-cm-added="h2"]').waitFor();
        await page.waitForFunction(({ k, week }) => JSON.parse(localStorage.getItem(k))?.week === week + 1, { k: key, week: half.week });
        const end = await read();
        checkEnd(half, end, ids, competition, await page.locator('[data-cm-added="et"]').count() ? 120 : 90);
        await press(button('Continue'));
        await page.locator('[data-cm-hub]').waitFor();
        await page.locator('[data-cm-hub-tiles]').waitFor();
        await page.reload({ waitUntil: 'domcontentloaded' });
        await resume();
        await page.locator('[data-cm-hub]').waitFor();
        await page.locator('[data-cm-hub-tiles]').waitFor();
        const reopened = await read();
        for (const field of ['week', 'table', 'resultLog', 'cupBracket', 'domesticCupScorers']) {
          assert.deepEqual(reopened[field], end[field], field);
        }
        for (const id of ids) assert.deepEqual(player(reopened, id).lastTen, player(end, id).lastTen);
        assert.deepEqual(errors, []);
        console.log('Saved changes', name, half.clubName, half.live.opponent, competition);
      } catch (error) {
        console.error(name, errors, (await page.locator('body').innerText()).slice(-380));
        await shot('failed');
        throw error;
      } finally { await ctx.close(); }
    }
  } finally { await browser.close(); }
}
