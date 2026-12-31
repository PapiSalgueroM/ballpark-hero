// TZ=UTC node scripts/qa/clubManagerCareerContinuity.mjs --forced-exits [--browser] [--webkit]
// Real draws, no edited squads, red cards, injuries, match clocks or player grades.
import { join } from 'node:path';
import assert from 'node:assert/strict';
import { latest } from './clubManagerEraContinuity.mjs';

const fixtures = [
  // club, era, when to change, second half draw, injury draw and minute, red draw and minute
  ['Real Madrid', 'now', 60, 0, 78, 83, 339, 71],
  ['Borussia Dortmund', 'era2005', 60, 0, 166, 87, 236, 84],
  ['Inter Milan', 'era2010', 60, 0, 78, 83, 236, 84],
  ['Lyon', 'era2015', 60, 0, 78, 83, 236, 84],
  ['Fleetwood Town', 'era2020', 60, 0, 43, 65, 436, 87],
  ['Fleetwood Town', 'era2020', 97, 1, 221, 105, 236, 116],
];

export function checkForcedExits({ game, storage, reopen, hash }) {
  const { cm } = game;
  const cases = [];
  const log = { matches: 0, reloads: 0, peakChars: 0, injuries: 0, dismissals: 0, extra: 0, grades: 0 };
  const stamp = s => hash([s.week, s.live, s.calendar, s.table, s.cupBracket, s.setPieces, s.resultLog,
    s.squad.map(p => [p.id, p.apps, p.lastTen, p.comp, p.ratingSum, p.recentGrades, p.injuryWeeks, p.suspendedMatches])]);
  function saved(state) {
    const before = stamp(state);
    const after = reopen(state, log);
    assert.equal(stamp(after), before, 'Match, armband or player records changed on reload');
    return after;
  }
  const player = (s, id) => s.squad.find(p => p.id === id);
  const playing = (s, m) => s.live.onPitch.filter(id => !cm.liveGoneIds(s.live, m, 0).has(id));
  for (const [club, era, at, half, injury, hurt, red, sent] of fixtures) {
    const cup = club === 'Fleetwood Town';
    const type = cup ? 'cup' : 'league';
    let tick = Date.UTC(2026, 7, 1);
    Date.now = () => tick++;
    Math.random = game.keyedRng('exit|' + club + '|' + era);
    game.saveFence.release(cm.SAVE_KEY);
    storage.clear();
    const options = cup ? { ...latest, faCupClock: 1, openingEnglishSeed: 143 } : latest;
    const start = cm.startCareer(club, era, undefined, undefined, undefined, undefined, options);
    let s = game.openTrainingYear(cm.beginLeagueCoachSeason({ ...start, worldRatingSeason: start.season }));
    for (let n = 0; n < 20 && s.calendar[s.week].type !== type; n++) {
      s = cm.playNextEntry(s, { skipHalftime: true }).state;
    }
    assert.equal(s.calendar[s.week].type, type);
    const first = cm.playNextEntry(s).state;
    Math.random = game.keyedRng('exitStart|' + half);
    const second = cm.startSecondHalf(first);
    const active = saved(at === 97 ? cm.markLiveMinute(cm.startExtraTime(cm.markLiveMinute(second, 90)), at)
      : cm.markLiveMinute(second, at));
    const [a, b] = active.live.onPitch.slice(3, 5);
    const i = cm.benchFor(active, a).find(p => p.position !== 'GK').id;
    const j = cm.benchFor(active, b).find(p => p.id !== i && p.position !== 'GK').id;
    const pair = { kind: 'doubleSub', first: { outId: a, inId: i }, second: { outId: b, inId: j } };
    const before = stamp(active);
    for (const [kind, draw, minute] of [['red', red, sent], ['injury', injury, hurt]]) {
      Math.random = game.keyedRng('exitDraw|' + draw);
      const t = cm.changeLive(active, at, pair);
      assert.ok(t);
      assert.equal(stamp(active), before);
      const departures = [...t.live.h2Cards.filter(c => c.kind === 'red'), ...t.live.h2Injuries];
      assert.equal(departures.length, 1);
      const [exit] = departures;
      assert.equal(exit.kind ?? 'injury', kind);
      assert.equal(exit.minute, minute);
      assert.ok([i, j].includes(exit.id));
      const captain = cm.changeLive(t, at + 1, { kind: 'captain', playerId: exit.id });
      const live = saved(cm.markLiveMinute(captain, minute - 1));
      assert.equal(live.live.minute, minute - 1);
      assert.equal(cm.matchCaptainAt(live, live.live, minute - 1).id, exit.id);
      assert.equal(playing(live, minute - 1).length, 11);
      const ten = saved(cm.markLiveMinute(live, minute));
      assert.equal(ten.live.minute, minute);
      assert.deepEqual(playing(ten, minute), playing(live, minute - 1).filter(id => id !== exit.id));
      assert.equal(new Set(playing(ten, minute)).size, 10);
      const deputy = cm.matchCaptainAt(ten, ten.live, minute);
      assert.ok(playing(ten, minute).includes(deputy.id));
      assert.equal(cm.changeLive(ten, minute, { kind: 'captain', playerId: exit.id }), null);
      const rule = cm.matchRuleOf(ten);
      assert.equal(cm.subsLeftOf(ten), rule.subs - 2);
      assert.equal(cm.stopsLeftOf(ten), rule.stops === null ? null : rule.stops - 1);
      assert.ok(!cm.benchFor(ten).some(p => [a, b, exit.id].includes(p.id)));
      if (kind === 'red') {
        const reserve = cm.benchFor(ten)[0];
        assert.ok(reserve);
        assert.equal(cm.changeLive(ten, minute, { kind: 'sub', outId: exit.id, inId: reserve.id }), null);
        log.dismissals++;
      } else log.injuries++;
      const final = at < 90 && cm.isExtraTimeDue(ten)
        ? saved(cm.markLiveMinute(cm.startExtraTime(cm.markLiveMinute(ten, 90)), 105)) : ten;
      const { state, report } = cm.resumeMatch(final, true);
      const end = saved(state);
      const d = report.detail;
      const len = d.et?.to ?? 90;
      if (len === 120) log.extra++;
      assert.equal(len, at === 97 || (cup && kind === 'red') ? 120 : 90);
      assert.equal(report.competition, type);
      assert.equal(end.week, s.week + 1);
      assert.equal(end.resultLog.length, s.resultLog.length + 1);
      assert.deepEqual(end.setPieces, s.setPieces);
      if (cup) {
        assert.deepEqual(end.table, s.table);
        assert.ok(end.cupBracket.some(tie => tie.mine && tie.winner));
      } else {
        assert.deepEqual(end.cupBracket, s.cupBracket);
        assert.notDeepEqual(end.table, s.table);
      }
      assert.ok((kind === 'red' ? d.cards : d.injuries).some(row =>
        row.name === exit.name && row.minute === minute && (row.kind ?? 'injury') === kind));
      assert.deepEqual(d.subs.map(p => [p.off, p.on, p.minute]), [[a, i], [b, j]].map(([off, on]) =>
        [player(s, off).name, player(s, on).name, at]));
      assert.equal(d.myRatings.length, 13);
      for (const id of [...active.live.startXi, i, j]) {
        const p = player(s, id), q = player(end, id);
        const lines = d.myRatings.filter(l => l.name === p.name);
        assert.equal(lines.length, 1);
        const grade = Math.round(lines[0].rating * 10);
        assert.equal(Math.round((q.ratingSum - (p.ratingSum ?? 0)) * 10), grade);
        assert.equal(Math.round((q.comp[type].ratingSum - (p.comp?.[type]?.ratingSum ?? 0)) * 10), grade);
        assert.equal(q.recentGrades.at(-1), grade);
        assert.equal(q.apps, (p.apps ?? 0) + 1);
        assert.equal(q.comp[type].apps, (p.comp?.[type]?.apps ?? 0) + 1);
        const minutes = id === exit.id ? minute - at + 1 : [i, j].includes(id) ? len - at + 1 : len;
        assert.equal(q.lastTen.at(-1), Math.round(100 * minutes / len) / 100, p.name + ' ' + kind);
        log.grades++;
      }
      const out = player(end, exit.id);
      if (kind === 'red') {
        assert.equal(out.seasonReds, (player(s, exit.id).seasonReds ?? 0) + 1);
        assert.ok(out.suspendedMatches >= 1);
      } else {
        // These leagues use the weekly countdown. A one-week knock can
        // be over by the next fixture, even though it ended the cameo.
        assert.ok(exit.weeks >= 1);
        assert.equal(d.injuries.find(p => p.name === exit.name).weeks, exit.weeks);
        assert.equal(out.injuryWeeks, Math.max(0, exit.weeks - 1));
      }
      console.log('Armband', club, era, type, at, exit.name, kind, minute, deputy.name, len, out.lastTen.at(-1));
      if (kind === 'red' && club === 'Real Madrid') cases.push({ live, ten, exit, deputy, width: 320, height: 568 });
      if (kind === 'injury' && club === 'Lyon') cases.push({ live, ten, exit, deputy, width: 1408, height: 791 });
      if (kind === 'red' && cup && at === 97) cases.push({ live, ten, exit, deputy, width: 1080, height: 758 });
      log.matches++;
    }
  }
  assert.equal(cases.length, 3);
  console.log('Forced exits', JSON.stringify(log));
  return cases;
}

export async function inspectForcedExits(cm, cases, useWebKit) {
  const { chromium, webkit } = await import('../lib/playwrightLoader.mjs');
  const engine = useWebKit ? webkit : chromium;
  const browser = await engine.launch(useWebKit && process.env.WEBKIT_PATH ? { executablePath: process.env.WEBKIT_PATH } : {});
  const origin = 'http://127.0.0.1:' + Number(process.env.PORT || 4173);
  try {
    for (const { live, ten, exit, deputy, width, height } of cases) {
      const touch = width <= 1080;
      const name = [engine.name(), ten.eraId, width].join('-');
      for (const [step, state, captain] of [['before', live, exit], ['after', ten, deputy]]) {
        const ctx = await browser.newContext({ viewport: { width, height }, isMobile: touch, hasTouch: touch,
          serviceWorkers: 'block', reducedMotion: 'reduce',
          storageState: { cookies: [], origins: [{ origin, localStorage: [
            { name: cm.SAVE_KEY, value: JSON.stringify(cm.trimCareer(state)) }, { name: 'cookie-consent', value: 'essential' },
          ] }] } });
        await ctx.routeWebSocket('**/*', socket => socket.close());
        await ctx.route('**/*', r => r.request().method() === 'GET' && new URL(r.request().url()).origin === origin
          ? r.continue() : r.abort());
        const page = await ctx.newPage(), errors = [];
        page.on('pageerror', e => errors.push(String(e)));
        await page.clock.install();
        const press = el => touch ? el.tap() : el.press('Enter');
        const button = name => page.getByRole('button', { name, exact: true });
        const shot = async label => {
          if (process.env.SHOTS) await page.screenshot({ scale: 'css', path: join(process.env.SHOTS, name + '-' + label + '.png') });
        };
        try {
          await page.goto(origin + '/club-manager');
          await press(page.getByTestId('cm-slot-1').getByRole('button', { name: 'Resume Career', exact: true }));
          await button('Resume match').waitFor();
          await page.clock.pauseAt(new Date(await page.evaluate(() => Date.now()) + 5000));
          await press(button('Resume match'));
          await page.locator('[data-cm-live-view]').first().waitFor();
          await press(button('Pause'));
          await button('Resume').waitFor();
          await page.clock.resume();
          const clock = page.locator('[data-cm-live-stage]');
          assert.equal(await clock.getAttribute('data-cm-live-stage'), state.live.et ? 'extra' : 'second');
          assert.equal(await clock.getAttribute('data-cm-live-minute'), String(state.live.minute));
          const dots = page.locator('button[data-cm-dot]');
          const ids = await dots.evaluateAll(nodes => nodes.map(n => n.getAttribute('data-cm-dot')));
          assert.equal(ids.length, step === 'before' ? 11 : 10);
          assert.equal(ids.includes(exit.id), step === 'before');
          const badge = page.locator('button[data-cm-captain="1"]');
          assert.equal(await badge.count(), 1);
          assert.equal(await badge.getAttribute('data-cm-dot'), captain.id);
          assert.ok((await badge.getAttribute('aria-label')).includes(captain.name + ', captain'));
          const held = await page.evaluate(k => JSON.parse(localStorage.getItem(k)), cm.SAVE_KEY);
          for (const key of ['subs', 'subsUsed', 'minute', 'captainChanges', 'h2Cards', 'h2Injuries']) {
            assert.deepEqual(held.live[key], state.live[key], key);
          }
          assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
          await shot(step);
          assert.deepEqual(errors, []);
          console.log('Captain on pitch', name, step, state.live.minute, ids.length, captain.name);
        } catch (err) {
          await shot('failed-' + step);
          throw err;
        } finally { await ctx.close(); }
      }
    }
  } finally { await browser.close(); }
}
