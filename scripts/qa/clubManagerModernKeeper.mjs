// TZ=UTC node scripts/qa/clubManagerCareerContinuity.mjs --modern-keeper [--browser] [--webkit]
// Real 2026 fixtures. No changes to cards, scores or opponent lineups.
import assert from 'node:assert/strict';
import { latest } from './clubManagerEraContinuity.mjs';
import { checkFounderCup } from './clubManagerFoundingCup.mjs';

export function checkModernKeeper({ game, storage, reopen, hash }) {
  const { cm } = game;
  const log = { matches: 0, reloads: 0, peakChars: 0, grades: 0, kicks: 0 };
  const cases = [];
  const player = (s, id) => s.squad.find(p => p.id === id);
  const draw = key => { Math.random = game.keyedRng('keeperCup|' + key); };
  const saved = s => {
    assert.ok(s);
    const stamp = a => hash([a.faCup2026, a.week, a.live, a.resultLog, a.table, a.cupBracket, a.setPieces,
      a.squad.map(p => [p.id, p.apps, p.comp, p.lastTen, p.recentGrades, p.suspendedMatches])]);
    const before = stamp(s);
    const after = reopen(s, log);
    assert.equal(after.faCup2026, 1);
    assert.equal(after.competitionMinutes, 1);
    assert.equal(stamp(after), before);
    return after;
  };
  const sub = (s, idx) => {
    const outId = s.live.onPitch[idx];
    const inId = cm.benchFor(s, outId).find(p => p.position !== 'GK').id;
    return { kind: 'sub', outId, inId };
  };
  const options = { ...latest, roleMorale: 1, eraMatchBoard: 1, survivalReview: 1, faCupClock: 1, faCup2026: 1, competitionMinutes: 1,
    openingEnglishSeed: 143, opening2026Loans: true, opening2026Transfers: true,
    premierLeagueScoring: cm.PREMIER_LEAGUE_SCORING_2026_V1,
    premierLeagueAvailability: cm.PREMIER_LEAGUE_AVAILABILITY_2026_V1,
    premierLeagueRivalAvailability: cm.PREMIER_LEAGUE_RIVAL_AVAILABILITY_2026_V1,
    openingContractTerms: cm.OPENING_CONTRACT_EDITION, premierLeagueReserves: cm.PL_OPENING_RESERVES_2026 };
  const fixtures = [['Sunderland', 'Ipswich Town', 320, 568], ['Manchester City', 'Liverpool', 1080, 758]];
  for (const [club, rival, width, height] of fixtures) for (const omitKeeper of [false, true]) {
    let tick = Date.UTC(2026, 7, 1);
    Date.now = () => tick++;
    Math.random = game.keyedRng('exit|' + club + '|now');
    game.saveFence.release(cm.SAVE_KEY);
    storage.clear();
    const first = cm.startCareer(club, 'now', undefined, undefined, undefined, undefined, options);
    let s = game.openTrainingYear(cm.beginLeagueCoachSeason({ ...first, worldRatingSeason: first.season }));
    for (let n = 0; n < 20 && s.calendar[s.week].type !== 'cup'; n++) s = cm.playNextEntry(s, { skipHalftime: true }).state;
    assert.equal(s.calendar[s.week].type, 'cup');
    const sheet = cm.faCupTeamSheet(s);
    assert.equal(sheet.suggested.length, 9);
    assert.ok(sheet.available.length > 9);
    saved(s);
    const pregame = storage.get(cm.SAVE_KEY);
    draw('kick385');
    const selected = omitKeeper ? sheet.suggested.filter(id => player(s, id).position !== 'GK') : sheet.suggested;
    assert.equal(selected.length, omitKeeper ? 8 : 9);
    const kick = cm.playNextEntry(s, omitKeeper ? { faCupBench: selected } : undefined).state;
    assert.equal(kick.live.opponent, rival);
    assert.deepEqual(kick.live.faCupBench, selected);
    assert.deepEqual(cm.matchRuleOf(kick), { subs: 5, stops: 3, partial: false });
    const gk = kick.live.onPitch[0];
    assert.ok(kick.live.h1Cards.some(c => c.id === gk && c.kind === 'yellow' && c.minute === 5));
    draw('again0');
    let second = cm.startSecondHalf(kick);
    second = cm.changeLive(second, 49, sub(second, 2));
    second = cm.changeLive(second, 53, sub(second, 4));
    draw('red1556');
    const before = saved(cm.markLiveMinute(cm.changeLive(second, 57, sub(second, 6)), 88));
    assert.equal(cm.emergencyKeeperOptions(before, 88), null);
    const sent = saved(cm.markLiveMinute(before, 89));
    assert.ok(sent.live.h2Cards.some(c => c.id === gk && c.kind === 'red' && c.second && c.minute === 89));
    assert.deepEqual(cm.changeRoom(sent, sent.live, 89), { subs: 5, subsLeft: 2, stopsLeft: 0, open: false });
    const cover = cm.emergencyKeeperOptions(sent, 89).choices[0].player;
    const reserve = sheet.available.find(p => p.position === 'GK' && sheet.suggested.includes(p.id));
    assert.equal(cm.benchFor(sent).some(p => p.id === reserve.id), !omitKeeper);
    const swap = { kind: 'sub', outId: cover.id, inId: reserve.id };
    assert.equal(cm.changeLive(sent, 89, { ...swap, outId: gk }), null);
    draw('cover2');
    const after = saved(cm.changeLive(sent, 89, { kind: 'keeperCover', keeperId: gk, playerId: cover.id }));
    assert.equal(cm.changeLive(after, 89, swap), null);
    assert.equal(cm.changeLive(after, 90, swap), null);
    assert.equal(cm.matchKeeperAt(after, after.live, 89).id, gk);
    assert.equal(cm.matchKeeperAt(after, after.live, 90).id, cover.id);
    assert.ok(cm.isExtraTimeDue(after));
    const extra = saved(cm.startExtraTime(cm.markLiveMinute(after, 90)));
    assert.deepEqual(extra.live.et, { from: 90, to: 120 });
    assert.deepEqual(cm.changeRoom(extra, extra.live, 90), { subs: 6, subsLeft: 3, stopsLeft: 1, open: true });
    if (omitKeeper) {
      // Opportunities and remaining substitutions cannot add a reserve to a locked team sheet.
      for (const at of [90, 95, 105]) assert.equal(cm.changeLive(extra, at, swap), null);
      const middle = saved(cm.markLiveMinute(extra, 105));
      assert.equal(cm.changeLive(middle, 105, swap), null);
      const end = saved(cm.markLiveMinute(middle, 120));
      assert.equal(cm.matchKeeperAt(end, end.live, 120).id, cover.id);
      assert.equal(cm.subsLeftOf(end), 3);
      assert.equal(cm.stopsUsed(end.live), 3);
      end.live.callPenalties = true;
      draw('turn4');
      const run = saved(cm.startLivePenaltyCalls(end));
      const progress = cm.livePenaltyProgress(run);
      assert.equal(progress.options.length, 10);
      assert.ok(progress.options.some(p => p.id === cover.id));
      assert.ok(!progress.options.some(p => p.id === reserve.id || p.id === gk));
      assert.equal(cm.callLivePenalty(run, gk), null);
      assert.equal(cm.callLivePenalty(run, reserve.id), null);
      assert.equal(progress.full.kicks.filter(k => k.side === 'me')[9].taker, cover.name);
      const final = cm.resumeMatch(run, true);
      const next = saved(final.state);
      assert.equal(final.report.detail.myRatings.length, 14);
      const minutes = id => player(next, id).comp.cup.minutes - (player(s, id).comp?.cup?.minutes ?? 0);
      assert.equal(minutes(gk), 89);
      const ids = new Set([...end.live.startXi, ...end.live.subs.map(row => row.onId)]);
      assert.equal([...ids].reduce((total, id) => total + minutes(id), 0), 120 * 11 - 31);
      assert.deepEqual(player(next, reserve.id).comp, player(s, reserve.id).comp);
      assert.equal(player(next, reserve.id).comp?.cup?.apps ?? 0, player(s, reserve.id).comp?.cup?.apps ?? 0);
      assert.deepEqual(next.table, s.table);
      assert.deepEqual(final.report.shootout, progress.full);
      for (const row of final.report.detail.myRatings) {
        const p = next.squad.find(player => player.name === row.name);
        assert.equal(p.recentGrades.at(-1), Math.round(row.rating * 10));
        log.grades++;
      }
      console.log('Keeper omitted', club, reserve.name, cover.name, progress.full.kicks.length, progress.full.mine, progress.full.theirs);
      log.kicks += progress.full.kicks.length;
      log.matches++;
      continue;
    }
    const slot = storage.get(cm.SAVE_KEY);
    for (const at of [90, 95]) {
      draw('reserve');
      const fourth = saved(cm.changeLive(extra, at, swap));
      assert.equal(cm.stopsLeftOf(fourth), at === 90 ? 1 : 0);
      assert.equal(cm.matchKeeperAt(fourth, fourth.live, at).id, cover.id);
      assert.equal(cm.matchKeeperAt(fourth, fourth.live, at + 1).id, reserve.id);
      draw('fifth');
      const fifth = saved(cm.changeLive(fourth, 95, sub(fourth, 7)));
      assert.equal(cm.stopsUsed(fifth.live), 4);
      const last = sub(fifth, 8);
      assert.equal(cm.changeLive(fifth, 96, last), null);
      assert.equal(cm.changeRoom(fifth, fifth.live, 104).open, false);
      assert.equal(cm.changeRoom(fifth, fifth.live, 105).open, true);
      assert.equal(cm.changeLive(fifth, 106, last), null);
      if (at === 90) cases.push({ width, height, slot, swap, last, pregame, suggested: sheet.suggested, starters: sheet.starters, play: storage.get(cm.SAVE_KEY) });
      draw('six' + (club === 'Manchester City' && at === 90 ? 2 : 1));
      const sixth = saved(cm.changeLive(fifth, 105, last));
      assert.equal(cm.stopsUsed(sixth.live), 4);
      assert.equal(cm.subsLeftOf(sixth), 0);
      assert.equal(cm.changeLive(sixth, 105, sub(sixth, 9)), null);
      const end = saved(cm.markLiveMinute(sixth, 120));
      const { live } = end;
      assert.ok(live.oppSubs.length <= 6);
      assert.ok(new Set(live.oppSubs.map(r => r.minute).filter(m => m !== 90 && m !== 105)).size <= 4);
      const gone = cm.liveGoneIds(live, 120, live.added?.et ?? 0);
      const final = live.onPitch.filter(id => !gone.has(id));
      assert.equal(new Set(final).size, 10);
      assert.ok(!final.includes(gk) && !final.includes(cover.id) && final.includes(reserve.id));
      assert.ok(final.includes(cm.matchCaptainAt(end, live, 120).id));
      assert.equal(cm.matchKeeperAt(end, live, 88).id, gk);
      assert.equal(cm.matchKeeperAt(end, live, 90).id, cover.id);
      assert.equal(cm.matchKeeperAt(end, live, 120).id, reserve.id);
      live.callPenalties = true;
      draw('turn4');
      let run = saved(cm.startLivePenaltyCalls(end));
      let progress = cm.livePenaltyProgress(run);
      const { full } = progress;
      assert.deepEqual(new Set(progress.options.map(p => p.id)), new Set(final));
      assert.equal(cm.callLivePenalty(run, cover.id), null);
      assert.equal(cm.callLivePenalty(run, gk), null);
      assert.equal(full.kicks.length, 24);
      for (const side of ['me', 'opp']) {
        const names = full.kicks.filter(k => k.side === side).map(k => k.taker);
        assert.equal(new Set(names.slice(0, 10)).size, 10);
        assert.equal(names[10], names[0]);
        if (side === 'me') assert.equal(names[9], reserve.name);
      }
      assert.deepEqual(cm.resumeMatch(run, true).report.shootout, full);
      while (!progress.done) {
        run = saved(cm.callLivePenalty(run, progress.options[0].id));
        progress = cm.livePenaltyProgress(run);
        assert.deepEqual(progress.full, full);
      }
      const { report, state } = cm.resumeMatch(run, true);
      const next = saved(state);
      assert.deepEqual(report.shootout, full);
      assert.equal(report.detail.et.to, 120);
      assert.deepEqual(next.table, s.table);
      assert.deepEqual(next.setPieces, s.setPieces);
      assert.equal(next.resultLog.length, s.resultLog.length + 1);
      assert.equal(next.resultLog.at(-1).opp, rival);
      assert.equal(next.cupBracket.find(t => t.mine && t.pens).winner, full.mine > full.theirs ? club : rival);
      assert.ok(player(next, gk).suspendedMatches >= 1);
      assert.equal(player(next, last.inId).lastTen.at(-1), 0.13);
      assert.equal(player(next, reserve.id).lastTen.at(-1), at === 90 ? 0.25 : 0.22);
      const ids = new Set([...live.startXi, ...live.subs.map(row => row.onId)]);
      assert.equal(ids.size, 17);
      const minutes = id => player(next, id).comp.cup.minutes - (player(s, id).comp?.cup?.minutes ?? 0);
      assert.equal(minutes(gk), 89);
      assert.equal(minutes(last.inId), 15);
      assert.equal(minutes(reserve.id), at === 90 ? 30 : 26);
      assert.equal([...ids].reduce((total, id) => total + minutes(id), 0), 120 * 11 - 31);
      assert.equal(report.detail.myRatings.length, 17);
      for (const id of ids) {
        const p = player(next, id), prior = player(s, id).comp?.cup;
        const grades = report.detail.myRatings.filter(row => row.name === p.name);
        assert.equal(grades.length, 1);
        const grade = Math.round(grades[0].rating * 10);
        assert.equal(p.recentGrades.at(-1), grade);
        assert.equal(Math.round((p.comp.cup.ratingSum - (prior?.ratingSum ?? 0)) * 10), grade);
        assert.equal(p.comp.cup.apps, (prior?.apps ?? 0) + 1);
        log.grades++;
      }
      console.log('FA Cup', club, rival, at, reserve.name, live.oppSubs.map(r => r.minute), full.mine, full.theirs);
      log.kicks += full.kicks.length;
      log.matches++;
    }
  }
  console.log('Modern keeper', JSON.stringify(log));
  checkFounderCup({ game, storage, reopen }, options);
  return cases;
}

export async function inspectModernKeeper(cm, cases, useWebKit) {
  const { chromium, webkit } = await import('../lib/playwrightLoader.mjs');
  const engine = useWebKit ? webkit : chromium;
  const origin = 'http://127.0.0.1:' + Number(process.env.PORT || 4173);
  const key = cm.SAVE_KEY;
  const browser = await engine.launch(useWebKit && process.env.WEBKIT_PATH ? { executablePath: process.env.WEBKIT_PATH } : {});
  try {
    for (const { width, height, slot, swap, last, play, pregame, suggested, starters } of cases)
      for (const start of ['live', 'quick', 90, 95]) {
      const ctx = await browser.newContext({ viewport: { width, height }, isMobile: true, hasTouch: true,
        reducedMotion: 'reduce', serviceWorkers: 'block', storageState: { cookies: [], origins: [{ origin,
          localStorage: [{ name: key, value: start === 90 ? slot : start === 95 ? play : pregame }, { name: 'cookie-consent', value: 'essential' }] }] } });
      await ctx.routeWebSocket('**/*', socket => socket.close());
      await ctx.route('**/*', r => r.request().method() === 'GET' && new URL(r.request().url()).origin === origin
        ? r.continue() : r.abort());
      const page = await ctx.newPage(), errors = [];
      const name = 'modern-' + engine.name() + '-' + width + '-' + start;
      page.on('pageerror', e => errors.push(String(e)));
      const read = () => page.evaluate(k => JSON.parse(localStorage.getItem(k)), key);
      const button = label => page.getByRole('button', { name: label, exact: true });
      const dot = id => page.locator('[data-cm-dot="' + id + '"]');
      const resume = async () => {
        await page.getByTestId('cm-slot-1').getByRole('button', { name: 'Resume Career', exact: true }).tap();
        await button('Resume match').tap();
        await page.locator('[data-cm-live-view]').waitFor();
      };
      const snap = async label => {
        if (process.env.SHOTS) await page.screenshot({ scale: 'css', path: process.env.SHOTS + '/' + name + '-' + label + '.png' });
      };
      const inspect = async (at, count) => {
        const prompt = page.locator('[data-cm-cup-break="' + at + '"]');
        await prompt.waitFor();
        assert.ok((await prompt.innerText()).includes(count === 0 ? 'No subs left' : count + (count === 1 ? ' sub ' : ' subs ')));
        await button('Resume').waitFor();
        assert.ok(await prompt.evaluate(el => el.scrollWidth <= el.clientWidth + 1 && el.getBoundingClientRect().bottom <= innerHeight));
        assert.ok(await button('Resume').evaluate(el => el.getBoundingClientRect().bottom <= innerHeight + 1));
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
        assert.equal(await page.locator('[data-cm-dot]').count(), 10);
        await page.waitForFunction(([k, m]) => JSON.parse(localStorage.getItem(k))?.live?.minute === m, [key, at]);
        await snap(String(at));
      };
      const replace = async (change, at, stops) => {
        await dot(change.outId).tap();
        await page.locator('[data-cm-live-stops="' + stops + '"]').waitFor();
        const incoming = page.locator('[data-cm-live-bench="' + change.inId + '"]');
        await incoming.scrollIntoViewIfNeeded();
        await snap('sheet' + at);
        await incoming.tap();
        await dot(change.inId).waitFor();
        const { live } = await read();
        assert.equal(live.subs.at(-1).minute, at);
        assert.equal(live.subs.at(-1).onId, change.inId);
        assert.ok(!live.subs.at(-1).stop);
        assert.equal(cm.stopsUsed(live), 4 - stops);
      };
      try {
        await page.goto(origin + '/club-manager', { waitUntil: 'domcontentloaded' });
        if (start === 'live' || start === 'quick') {
          await page.getByTestId('cm-slot-1').getByRole('button', { name: 'Resume Career', exact: true }).tap();
          await page.locator('button:visible').filter({ hasText: 'Match Centre: form' }).first().tap();
          const card = page.locator('[data-cm-cup-bench]');
          await card.locator('summary').tap();
          const checked = card.locator('[data-cm-reserve]:checked');
          const ids = () => checked.evaluateAll(nodes => nodes.map(n => n.dataset.cmReserve).sort());
          assert.deepEqual(await ids(), [...suggested].sort());
          const remove = await checked.last().getAttribute('data-cm-reserve');
          const spare = await card.locator('[data-cm-reserve]:not(:checked)').first().getAttribute('data-cm-reserve');
          const row = id => card.locator('[data-cm-reserve="' + id + '"]');
          assert.ok(await row(spare).isDisabled());
          await row(remove).tap();
          assert.ok(await row(spare).isEnabled());
          await row(spare).tap();
          assert.equal(await checked.count(), 9);
          assert.ok(await row(remove).isDisabled());
          await button('Use coach picks').tap();
          assert.deepEqual(await ids(), [...suggested].sort());
          await row(remove).tap();
          await row(spare).tap();
          assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
          await card.locator('summary').scrollIntoViewIfNeeded();
          await snap('bench');
          if (start === 'quick') {
            for (let n = 9; n > 0; n--) await checked.first().tap();
            assert.deepEqual(await ids(), []);
          }
          const lineup = await ids();
          const prior = await read();
          await page.locator('[data-cm-way="' + start + '"]').first().tap();
          if (start === 'live') {
            await button('Pause').tap();
            const { live } = await read();
            assert.deepEqual([...live.faCupBench].sort(), lineup);
            await dot(live.startXi[4]).tap();
            await page.locator('[data-cm-live-bench="' + spare + '"]').waitFor();
            assert.equal(await page.locator('[data-cm-live-bench="' + remove + '"]').count(), 0);
            await snap('allowed');
            await page.reload({ waitUntil: 'domcontentloaded' });
            await resume();
            await button('Pause').tap();
            assert.deepEqual([...(await read()).live.faCupBench].sort(), lineup);
          } else {
            await page.waitForFunction(([k, week]) => JSON.parse(localStorage.getItem(k))?.week > week, [key, prior.week]);
            const next = await read();
            const appearances = next.squad.filter(p => (p.comp?.cup?.apps ?? 0)
              > (prior.squad.find(q => q.id === p.id)?.comp?.cup?.apps ?? 0));
            assert.deepEqual(appearances.map(p => p.id).sort(), [...starters].sort());
          }
          assert.deepEqual(errors, []);
          console.log(name, 'bench passed');
          continue;
        }
        await resume();
        if (start === 90) {
          await inspect(90, 3);
          await replace(swap, 90, 1);
          await page.reload({ waitUntil: 'domcontentloaded' });
          await resume();
          await dot(swap.inId).waitFor();
          await inspect(90, 2);
          await button('Resume').tap();
          await inspect(105, 2);
        } else {
          await inspect(105, 1);
          const atBreak = await read();
          await page.reload({ waitUntil: 'domcontentloaded' });
          await resume();
          await inspect(105, 1);
          assert.deepEqual((await read()).live, atBreak.live);
          await replace(last, 105, 0);
          await inspect(105, 0);
        }
        await button('Skip').tap();
        await button('Full report').waitFor();
        assert.ok(!(await read()).live);
        assert.deepEqual(errors, []);
        await snap('whistle');
        console.log(name, 'passed');
      } catch (error) {
        await snap('failed');
        console.log((await page.locator('body').innerText()).slice(-510), errors);
        throw error;
      } finally { await ctx.close(); }
    }
  } finally { await browser.close(); }
}
