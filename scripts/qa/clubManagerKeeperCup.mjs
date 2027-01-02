// TZ=UTC node scripts/qa/clubManagerCareerContinuity.mjs --keeper-cup [--browser] [--webkit]
// Real bookings, stoppages and penalty draws. No card, score or pick is injected.
import assert from 'node:assert/strict';
import { latest } from './clubManagerEraContinuity.mjs';

export function checkKeeperCup({ game, storage, hash, reopen }) {
  const { cm } = game;
  const log = { matches: 0, grades: 0, reloads: 0, peakChars: 0, kicks: 0 };
  const cases = [];
  const player = (state, id) => state.squad.find(p => p.id === id);
  const draw = key => { Math.random = game.keyedRng('keeperCup|' + key); };
  const saved = state => {
    const stamp = s => hash([s.week, s.live, s.resultLog, s.table, s.cupBracket, s.setPieces,
      s.squad.map(p => [p.id, p.apps, p.comp, p.lastTen, p.recentGrades, p.suspendedMatches])]);
    const before = stamp(state);
    const next = reopen(state, log);
    assert.equal(stamp(next), before);
    return next;
  };
  for (const [used, restart, shot, width, height] of [[true, 36, 2, 320, 568], [false, 110, 1, 1080, 758]]) {
    let tick = Date.UTC(2026, 7, 1);
    Date.now = () => tick++;
    Math.random = game.keyedRng('exit|Fleetwood Town|era2020');
    game.saveFence.release(cm.SAVE_KEY);
    storage.clear();
    const options = { ...latest, faCupClock: 1, openingEnglishSeed: 143, roleMorale: 1 };
    const start = cm.startCareer('Fleetwood Town', 'era2020', undefined, undefined, undefined, undefined, options);
    let s = game.openTrainingYear(cm.beginLeagueCoachSeason({ ...start, worldRatingSeason: start.season }));
    for (let n = 0; n < 20 && s.calendar[s.week].type !== 'cup'; n++) s = cm.playNextEntry(s, { skipHalftime: true }).state;
    assert.equal(s.calendar[s.week].type, 'cup');
    draw('kick385');
    const kick = cm.playNextEntry(s).state;
    assert.equal(kick.live.opponent, 'Brighton');
    assert.equal(cm.matchRuleOf(kick).subs, 3);
    const gk = kick.live.onPitch[0];
    assert.ok(kick.live.h1Cards.some(row => row.kind === 'yellow' && row.id === gk && row.minute === 5));
    const sub = (state, minute, idx) => {
      const outId = state.live.onPitch[idx];
      const inId = cm.benchFor(state, outId).find(p => p.position !== 'GK').id;
      return cm.changeLive(state, minute, { kind: 'sub', outId, inId });
    };
    draw('again' + restart);
    let second = sub(cm.startSecondHalf(kick), 49, 2);
    if (used) second = sub(second, 53, 4);
    draw('red2071');
    const before = saved(cm.markLiveMinute(sub(second, 57, 6), 78));
    assert.equal(cm.emergencyKeeperOptions(before, 78), null);
    assert.equal(cm.matchKeeperAt(before, before.live, 78).id, gk);
    const sent = saved(cm.markLiveMinute(before, 79));
    assert.ok(sent.live.h2Cards.some(row => row.kind === 'red' && row.second && row.id === gk && row.minute === 79));
    const offer = cm.emergencyKeeperOptions(sent, 79);
    assert.equal(offer.choices.length, 10);
    assert.equal(cm.subsLeftOf(sent), used ? 0 : 1);
    const cover = offer.choices[0];
    const reserve = cm.benchFor(sent).find(p => p.position === 'GK');
    const swap = outId => ({ kind: 'sub', outId, inId: reserve.id });
    assert.equal(cm.changeLive(sent, 79, swap(gk)), null);
    draw('cover' + shot);
    let after = saved(cm.changeLive(sent, 79, { kind: 'keeperCover', keeperId: gk, playerId: cover.player.id }));
    assert.equal(cm.subsLeftOf(after), used ? 0 : 1);
    assert.equal(cm.matchKeeperAt(after, after.live, 80).id, cover.player.id);
    const replace = cm.changeLive(after, 79, swap(cover.player.id));
    if (used) assert.equal(replace, null);
    else after = saved(replace);
    const gloves = used ? cover.player : reserve;
    assert.ok(cm.isExtraTimeDue(after));
    const et = saved(cm.markLiveMinute(cm.startExtraTime(cm.markLiveMinute(after, 90)), 120));
    assert.equal(cm.subsLeftOf(et), 0);
    const gone = cm.liveGoneIds(et.live, 120, et.live.added?.et ?? 0);
    const final = et.live.onPitch.filter(id => !gone.has(id));
    assert.equal(new Set(final).size, 10);
    assert.equal(cm.matchKeeperAt(et, et.live, 120).id, gloves.id);
    assert.equal(cm.matchKeeperAt(et, et.live, 78).id, gk);
    assert.ok(final.includes(cm.matchCaptainAt(et, et.live, 120).id));
    assert.ok(!final.includes(gk));
    assert.equal(cm.oppOnPitchAt(et.live, 120).length, 11);
    assert.ok(![...et.live.h1OppCards, ...et.live.h2OppCards].some(c => c.kind === 'red'));
    const pairs = cm.livePairs(et, et.live).filter(x => final.includes(x.p.id));
    const sides = cm.shootoutSides(et, [gk], pairs, cm.oppOnPitchAt(et.live, 120), 70);
    assert.equal(sides.mine.keeperRating, used ? cover.rating : reserve.rating);
    assert.equal(sides.mine.takers.length, 10);
    assert.equal(sides.theirs.takers.length, 10);
    assert.equal(sides.theirs.takers.at(-1).name, 'Mathew Ryan');
    et.live.callPenalties = true;
    draw('turn17');
    let run = saved(cm.startLivePenaltyCalls(et));
    let progress = cm.livePenaltyProgress(run);
    const committed = progress.full;
    assert.ok(committed.kicks.length >= 22);
    assert.deepEqual(progress.reduced, { count: 10, omitted: [] });
    assert.deepEqual(new Set(progress.options.map(p => p.id)), new Set(final));
    assert.equal(cm.callLivePenalty(run, gk), null);
    const snapshot = run;
    const delegated = cm.resumeMatch(snapshot, true);
    assert.deepEqual(delegated.report.shootout, committed);
    for (const side of ['me', 'opp']) {
      const names = committed.kicks.filter(k => k.side === side).map(k => k.taker);
      assert.equal(new Set(names.slice(0, 10)).size, 10);
      assert.equal(names[10], names[0]);
      assert.equal(names[9], side === 'me' ? gloves.name : 'Mathew Ryan');
    }
    while (!progress.done) {
      const n = run.live.penaltyCalls.picks.length;
      assert.equal(progress.options.length, 10 - (n % 10));
      if (n === 9) cases.push({ width, height, slot: storage.get(cm.SAVE_KEY), gloves, final, committed });
      const next = cm.callLivePenalty(run, progress.options[0].id);
      run = saved(next);
      progress = cm.livePenaltyProgress(run);
      assert.deepEqual(progress.full, committed);
      assert.deepEqual(progress.kicks, committed.kicks.slice(0, progress.kicks.length));
    }
    const { report, state } = cm.resumeMatch(run, true);
    const end = saved(state);
    assert.deepEqual(report.shootout, committed);
    assert.equal(report.shootoutWon, committed.mine > committed.theirs);
    assert.equal(report.decidedBy, 'pens');
    assert.equal(report.detail.et.to, 120);
    assert.deepEqual(end.table, s.table);
    assert.equal(end.resultLog.length, s.resultLog.length + 1);
    assert.equal(end.resultLog.at(-1).competition, 'cup');
    assert.equal(end.resultLog.at(-1).opp, 'Brighton');
    assert.equal(end.cupBracket.find(t => t.mine && t.pens).winner, report.shootoutWon ? s.clubName : 'Brighton');
    assert.deepEqual(end.setPieces, s.setPieces);
    assert.ok(player(end, gk).suspendedMatches >= 1);
    const ids = [...et.live.startXi, ...et.live.subs.map(p => p.onId)];
    assert.equal(ids.length, 14);
    assert.equal(report.detail.myRatings.length, ids.length);
    for (const id of ids) {
      const before = player(s, id), p = player(end, id);
      const grades = report.detail.myRatings.filter(row => row.name === p.name);
      assert.equal(grades.length, 1);
      const grade = Math.round(grades[0].rating * 10);
      assert.equal(p.recentGrades.at(-1), grade);
      assert.equal(Math.round((p.comp.cup.ratingSum - (before.comp?.cup?.ratingSum ?? 0)) * 10), grade);
      assert.equal(p.comp.cup.apps, (before.comp?.cup?.apps ?? 0) + 1);
      log.grades++;
    }
    console.log('Cup keeper', used, gloves.name, 'captain', cm.matchCaptainAt(et, et.live, 120).name, committed.kicks.length, committed.mine, committed.theirs);
    log.matches++;
    log.kicks += committed.kicks.length;
  }
  assert.equal(cases.length, 2);
  console.log('Keeper cup', JSON.stringify(log));
  return cases;
}

export async function inspectKeeperCup(cm, cases, useWebKit) {
  const { chromium, webkit } = await import('../lib/playwrightLoader.mjs');
  const engine = useWebKit ? webkit : chromium;
  const origin = 'http://127.0.0.1:' + Number(process.env.PORT || 4173);
  const key = cm.SAVE_KEY;
  const browser = await engine.launch(useWebKit && process.env.WEBKIT_PATH ? { executablePath: process.env.WEBKIT_PATH } : {});
  try {
    for (const { width, height, slot, final, gloves, committed } of cases) {
      const ctx = await browser.newContext({ viewport: { width, height }, isMobile: true, hasTouch: true,
        reducedMotion: 'reduce', serviceWorkers: 'block', storageState: { cookies: [], origins: [{ origin,
          localStorage: [{ name: key, value: slot }, { name: 'cookie-consent', value: 'essential' }] }] } });
      await ctx.routeWebSocket('**/*', socket => socket.close());
      await ctx.route('**/*', r => r.request().method() === 'GET' && new URL(r.request().url()).origin === origin
        ? r.continue() : r.abort());
      const page = await ctx.newPage(), errors = [];
      const name = 'keeper-' + engine.name() + '-' + width;
      page.on('pageerror', e => errors.push(String(e)));
      const read = () => page.evaluate(k => JSON.parse(localStorage.getItem(k)), key);
      const button = label => page.getByRole('button', { name: label, exact: true });
      const resume = () => page.getByTestId('cm-slot-1').getByRole('button', { name: 'Resume Career', exact: true }).tap();
      const select = page.getByRole('combobox', { name: 'Next penalty taker' });
      const snap = async step => {
        if (process.env.SHOTS) await page.screenshot({ scale: 'css', path: process.env.SHOTS + '/' + name + '-' + step + '.png' });
      };
      const inspect = async (count, label) => {
        await select.waitFor();
        const pool = page.locator('[data-cm-penalty-pool]');
        assert.equal((await pool.innerText()).trim(), 'Each team has 10 eligible takers.');
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
        const ids = await select.locator('option').evaluateAll(nodes => nodes.map(node => node.value));
        assert.equal(ids.length, count);
        assert.deepEqual(new Set(ids), new Set(count === 1 ? [gloves.id] : final));
        const box = await select.boundingBox();
        assert.ok(box.height >= 44 && box.x >= 0 && box.x + box.width <= width + 1);
        assert.ok((await button('Take penalty').boundingBox()).height >= 44);
        await snap(label);
      };
      try {
        await page.goto(origin + '/club-manager', { waitUntil: 'domcontentloaded' });
        await resume();
        await inspect(1, 'keeper');
        await button('Take penalty').tap();
        await page.waitForFunction(k => JSON.parse(localStorage.getItem(k))?.live?.penaltyCalls?.picks.length === 10, key);
        const before = await read();
        assert.equal(before.live.penaltyCalls.picks.at(-1), gloves.id);
        await page.reload({ waitUntil: 'domcontentloaded' });
        await resume();
        await inspect(10, 'round');
        assert.deepEqual((await read()).live, before.live);
        await button('Delegate remaining kicks').tap();
        const full = button('Full report');
        const added = page.locator('[data-cm-added="et"]');
        await full.or(added).first().waitFor();
        if (await full.isVisible()) await full.tap();
        await added.waitFor();
        const kicks = page.locator('[data-cm-shootout="' + committed.mine + '-' + committed.theirs + '"] [data-cm-pen-kick]');
        await kicks.first().waitFor({ state: 'attached' });
        const rows = await kicks.evaluateAll(nodes => nodes.map(n => [n.dataset.cmPenSide,
          n.querySelector('[data-cm-pen-taker]').textContent, n.dataset.cmPenResult]));
        assert.deepEqual(rows, committed.kicks.map(k => [k.side, k.taker, k.result]));
        const end = await read();
        assert.equal(end.week, before.week + 1);
        assert.equal(end.cupBracket.find(t => t.mine && t.pens).winner, 'Brighton');
        await button('Continue').tap();
        await page.locator('[data-cm-hub]').waitFor();
        await page.locator('[data-cm-hub-tiles]').waitFor();
        await page.reload({ waitUntil: 'domcontentloaded' });
        await resume();
        await page.locator('[data-cm-hub]').waitFor();
        await page.locator('[data-cm-hub-tiles]').waitFor();
        const reopened = await read();
        for (const field of ['week', 'resultLog', 'table', 'cupBracket']) assert.deepEqual(reopened[field], end[field]);
        assert.deepEqual(errors, []);
        console.log('Keeper screen', name, '1 to 10,', rows.length, 'kicks, result saved');
      } catch (error) {
        await snap('failed');
        throw error;
      } finally { await ctx.close(); }
    }
  } finally { await browser.close(); }
}
