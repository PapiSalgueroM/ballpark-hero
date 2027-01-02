// TZ=UTC node scripts/qa/clubManagerCareerContinuity.mjs --cup-minutes [--browser] [--webkit]
// Add --season-minutes to follow transfers and summer resets across all five eras.
import assert from 'node:assert/strict';
import { latest } from './clubManagerEraContinuity.mjs';

export function cupMinutesRules(cm) {
  return { ...latest, roleMorale: 1, eraMatchBoard: 1, survivalReview: 1, faCupClock: 1, faCup2026: 1, competitionMinutes: 1,
    openingEnglishSeed: 143, opening2026Loans: true, opening2026Transfers: true,
    premierLeagueScoring: cm.PREMIER_LEAGUE_SCORING_2026_V1,
    premierLeagueAvailability: cm.PREMIER_LEAGUE_AVAILABILITY_2026_V1,
    premierLeagueRivalAvailability: cm.PREMIER_LEAGUE_RIVAL_AVAILABILITY_2026_V1,
    openingContractTerms: cm.OPENING_CONTRACT_EDITION, premierLeagueReserves: cm.PL_OPENING_RESERVES_2026 };
}

export function checkCupMinutes({ game, storage, reopen, hash }, starts = false) {
  const { cm } = game;
  const log = { reloads: 0, peakChars: 0, kicks: 0, minutes: 0 };
  const stamp = s => hash([s.week, s.table, s.live, s.cupBracket, s.resultLog, s.domesticCupScorers,
    s.squad.map(p => [p.id, p.apps, p.comp, p.lastTen, p.recentGrades])]);
  const open = s => {
    assert.ok(s);
    const prior = stamp(s);
    const next = reopen(s, log);
    assert.equal(next.competitionMinutes, 1);
    assert.equal(stamp(next), prior);
    return next;
  };
  const options = { ...cupMinutesRules(cm), ...(starts && { competitionStarts: 1 }) };
  const cases = [];
  const fixtures = [
    ['Norwich City', 'championship', 'Bournemouth', 3, 5, 9, 'p-anis-ben-slimane', 40, 320, 568],
    ['Coventry City', 'premier', 'Nottingham Forest', 11, 3, 7, 'p-milan-van-ewijk', 29, 1080, 758],
  ];
  for (const [club, league, opponent, seed, board, kicks, injured, minute, width, height] of fixtures) {
    let tick = Date.UTC(2026, 7, 1);
    Date.now = () => tick++;
    Math.random = game.keyedRng('cupBoard|' + club);
    game.saveFence.release(cm.SAVE_KEY);
    storage.clear();
    cm.registerCustomClub(null);
    const start = cm.startCareer(club, 'now', undefined, undefined, undefined, undefined, options);
    let s = game.openTrainingYear(cm.beginLeagueCoachSeason({ ...start, worldRatingSeason: start.season }));
    for (let i = 0; i < 22 && s.calendar[s.week]?.type !== 'cup'; i++) s = cm.playNextEntry(s, { skipHalftime: true }).state;
    assert.equal(cm.careerLeagueOf(s).id, league);
    assert.equal(cm.nextFixture(s).opponent, opponent);
    assert.equal(cm.nextFixture(s).competition, 'cup');
    assert.equal(cm.faCupTeamSheet(s).suggested.length, 9);
    assert.ok(!s.squad.some(p => p.comp?.cup?.apps));
    const raw = JSON.stringify(open(s));
    const begin = () => {
      Math.random = game.keyedRng('board|' + seed);
      return cm.loadCareer(raw);
    };
    const half = open(cm.playNextEntry(begin()).state);
    const second = open(cm.startSecondHalf(open(cm.markLiveMinute(half, 45, half.live.added?.h1))));
    assert.ok(cm.isExtraTimeDue(second));
    assert.equal(second.live.added.h2, board);
    const clock = open(cm.markLiveMinute(second, 90, board));
    assert.equal(clock.live.minutePlus, board);
    const extra = open(cm.startExtraTime(clock));
    assert.deepEqual(extra.live.et, { from: 90, to: 120 });
    assert.equal(extra.live.added.et, 3);
    const between = open(cm.markLiveMinute(extra, 105));
    const end = open(cm.markLiveMinute(between, 120, 3));
    assert.equal(end.live.minutePlus, 3);
    assert.equal(end.live.oppSubs.length, 6);
    assert.ok(end.live.oppSubs.some(r => r.minute > 90));
    const played = cm.resumeMatch(end);
    const quick = cm.playNextEntry(begin(), { skipHalftime: true, noCoach: true });
    assert.equal(played.report.decidedBy, 'pens');
    assert.equal(played.report.shootout.kicks.length, kicks);
    assert.deepEqual(quick.report.shootout, played.report.shootout);
    assert.equal(hash(quick.report.detail), hash(played.report.detail));
    for (const key of ['resultLog', 'table', 'cupBracket', 'domesticCupScorers', 'squad', 'trophies']) {
      assert.equal(hash(quick.state[key]), hash(played.state[key]), club + ' Quick Sim ' + key);
    }
    const after = open(played.state);
    assert.deepEqual(after.table, s.table);
    const players = after.squad.filter(p => p.comp?.cup?.apps);
    assert.deepEqual(players.map(p => p.id).sort(), [...half.live.startXi].sort());
    assert.deepEqual(end.live.h1Injuries.map(x => [x.id, x.minute]), [[injured, minute]]);
    assert.ok(!played.report.shootout.kicks.some(k => k.side === 'me' && k.taker === players.find(p => p.id === injured).name));
    for (const p of players) {
      assert.equal(p.comp.cup.minutes, p.id === injured ? minute : 120, p.name);
      assert.equal(p.comp.cup.apps, 1);
      assert.equal(p.comp.cup.starts, starts ? 1 : undefined);
      if (starts) assert.equal(quick.state.squad.find(row => row.id === p.id).comp.cup.starts, 1);
      assert.deepEqual(p.comp.league, s.squad.find(row => row.id === p.id).comp?.league);
      log.minutes += p.comp.cup.minutes;
    }
    log.kicks += kicks;
    const totals = after.squad.map(p => [p.id, Object.values(p.comp ?? {}).reduce((total, c) => total + c.minutes, 0)]);
    assert.ok(totals.every(([, n]) => Number.isSafeInteger(n)));
    cases.push({ width, height, club, players, totals, save: storage.get(cm.SAVE_KEY) });
    console.log('Cup minutes', club, league, opponent, '90+' + board, '120+3', kicks, 'kicks, live and Quick Sim agree');
  }
  assert.equal(log.minutes, 2469);
  console.log('Cup minutes audit', JSON.stringify(log));
  return cases;
}
// Compare full player minutes across the summer and a change of jobs.
export function checkSeasonMinutes({ game, storage, reopen, checkTable }, starts = false) {
  const { cm } = game;
  const log = { seasons: 0, moves: 0, reloads: 0, peakChars: 0, players: 0, apps: 0, minutes: 0 };
  for (const era of ['era2005', 'era2010', 'era2015', 'era2020', 'now']) {
    let tick = Date.UTC(2026, 7, 1);
    Date.now = () => tick++;
    Math.random = game.keyedRng('minutes|' + era);
    game.saveFence.release(cm.SAVE_KEY);
    storage.clear();
    const options = { ...latest, faCupClock: 1, faCup2026: 1, competitionMinutes: 1, ...(starts && { competitionStarts: 1 }) };
    const start = cm.startCareer('Arsenal', era, undefined, undefined, undefined, undefined, options);
    let s = game.turnOnNoSack(game.openTrainingYear(start));
    for (let season = 1; season <= 2; season++) {
      assert.equal(s.season, season);
      assert.equal(s.competitionMinutes, 1);
      for (let guard = 0; guard < 500; guard++) {
        const tick = cm.playNextEntry(s, { skipHalftime: true });
        s = tick.state;
        if (tick.kind === 'seasonOver') break;
        assert.ok(guard < 499);
      }
      const lines = team => team.squad.map(p => [p.id, p.apps, p.comp]);
      const before = JSON.stringify(lines(s));
      s = reopen(s, log);
      assert.equal(JSON.stringify(lines(s)), before);
      let counted = 0;
      for (const p of s.squad) {
        const stats = Object.values(p.comp ?? {});
        assert.equal(stats.reduce((n, line) => n + line.apps, 0), p.apps ?? 0, p.name);
        for (const { apps, minutes, starts: count } of stats) {
          if (starts && apps > 0) assert.ok(Number.isSafeInteger(count) && count >= 0 && count <= apps, p.name);
          if (!starts) assert.equal(count, undefined);
          assert.ok(Number.isSafeInteger(minutes) && minutes >= 0 && minutes <= 120 * apps, p.name + ' ' + JSON.stringify(p.comp));
          log.minutes += minutes;
          log.apps += apps;
        }
        if (p.apps) counted++;
      }
      assert.ok(counted >= 11);
      log.players += counted;
      const result = cm.finishSeason(s);
      checkTable(result);
      const offer = season === 1 ? result.summary.offers.find(o => o.club !== s.clubName) : null;
      const next = reopen(game.openTrainingYear(cm.startNextSeason(result.state, offer?.club)), log);
      assert.equal(next.competitionMinutes, 1);
      assert.equal(next.competitionStarts, starts ? 1 : undefined);
      assert.equal(next.clubName, offer?.club ?? s.clubName);
      assert.ok(next.squad.every(p => !p.apps && !Object.keys(p.comp ?? {}).length));
      if (offer) log.moves++;
      console.log('Summer minutes', era, season, s.clubName, 'to', next.clubName, counted, 'players');
      s = next;
      log.seasons++;
    }
  }
  assert.equal(log.seasons, 10);
  assert.equal(log.reloads, 20);
  assert.ok(log.moves > 0);
  console.log('Summer minutes audit', JSON.stringify(log));
}

export async function inspectCupMinutes(cm, cases, useWebKit) {
  const { chromium, webkit } = await import('../lib/playwrightLoader.mjs');
  const engine = useWebKit ? webkit : chromium;
  const origin = 'http://127.0.0.1:' + Number(process.env.PORT || 4173);
  const browser = await engine.launch(useWebKit && process.env.WEBKIT_PATH ? { executablePath: process.env.WEBKIT_PATH } : {});
  try {
    for (const { width, height, club, players, totals, save } of cases) {
      const ctx = await browser.newContext({ viewport: { width, height }, isMobile: true, hasTouch: true,
        reducedMotion: 'reduce', serviceWorkers: 'block', storageState: { cookies: [], origins: [{ origin,
          localStorage: [{ name: cm.SAVE_KEY, value: save }, { name: 'cookie-consent', value: 'essential' }] }] } });
      await ctx.routeWebSocket('**/*', socket => socket.close());
      await ctx.route('**/*', r => r.request().method() === 'GET' && new URL(r.request().url()).origin === origin
        ? r.continue() : r.abort());
      const page = await ctx.newPage(), errors = [];
      page.on('pageerror', e => errors.push(String(e)));
      const sort = page.getByRole('button', { name: 'Sort by minutes', exact: true });
      const rows = page.locator('[data-cm-minutes]');
      const table = async expected => {
        await rows.first().waitFor();
        const lines = await rows.evaluateAll(nodes => nodes.map(n => [
          n.dataset.cmMinutes, n.innerText.trim(), n.scrollWidth <= n.clientWidth + 1,
        ]));
        assert.equal(lines.length, expected.length);
        const lookup = new Map(expected);
        assert.deepEqual(lines.map(([id, value, fits]) => [id, value, fits]),
          lines.map(([id]) => [id, lookup.get(id) + ' min', true]));
        assert.deepEqual(lines.map(([, value]) => parseInt(value, 10)), expected.map(([, n]) => n).sort((a, b) => b - a));
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
      };
      await page.goto(origin + '/club-manager');
      await page.getByTestId('cm-slot-1').getByRole('button', { name: 'Resume Career', exact: true }).tap();
      await page.locator('[data-cm-hub-tiles]').getByText('Stats', { exact: true }).tap();
      await sort.tap();
      assert.equal(await sort.getAttribute('aria-pressed'), 'true');
      assert.ok((await sort.boundingBox()).height >= 44);
      await table(totals);
      const saved = JSON.parse(save);
      const starts = page.getByRole('button', { name: 'Sort by starts', exact: true });
      const checkStarts = async view => {
        await starts.tap();
        assert.equal(await starts.getAttribute('aria-pressed'), 'true');
        assert.equal(await sort.getAttribute('aria-pressed'), 'false');
        assert.ok((await starts.boundingBox()).height >= 44);
        const rows = await page.locator('[data-cm-starts]').evaluateAll(nodes =>
          nodes.map(n => [n.dataset.cmStarts, n.textContent.trim(), n.getBoundingClientRect().right <= innerWidth + 1]));
        const expected = new Map();
        for (const p of saved.squad) {
          const lines = view === 'all' ? Object.values(p.comp ?? {}) : [p.comp?.[view]].filter(Boolean);
          const count = lines.reduce((n, line) => n + (line.starts ?? 0), 0);
          const apps = lines.reduce((n, line) => n + line.apps, 0);
          if (apps) expected.set(p.id, { count, text: count + (count === 1 ? ' start' : ' starts') + ' · ' + (apps - count) + ' off the bench' });
        }
        assert.equal(rows.length, expected.size);
        assert.deepEqual(rows.map(([id]) => expected.get(id).count), [...expected.values()].map(r => r.count).sort((a, b) => b - a));
        for (const [id, label, fits] of rows) {
          assert.ok(fits && expected.has(id));
          assert.equal(label, expected.get(id).text);
          expected.delete(id);
        }
        assert.equal(expected.size, 0);
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
        console.log('Read starts', engine.name(), club, width, view, rows.length);
      };
      if (saved.competitionStarts) {
        await checkStarts('all');
        await page.getByRole('button', { name: 'League', exact: true }).tap();
        await checkStarts('league');
        const bench = saved.squad.reduce((total, p) => {
          const line = p.comp?.league;
          return total + (line?.apps ? line.apps - line.starts : 0);
        }, 0);
        assert.ok(bench > 0);
        console.log('League appearances off the bench', engine.name(), club, width, bench);
        await starts.evaluate(el => el.scrollIntoView({ block: 'start', behavior: 'instant' }));
        if (process.env.SHOTS) await page.screenshot({ scale: 'css',
          path: process.env.SHOTS + '/league-starts-' + engine.name() + '-' + width + '.png' });
        await sort.tap();
        await table(saved.squad.filter(p => p.comp?.league?.apps).map(p => [p.id, p.comp.league.minutes]));
      } else {
        assert.equal(await starts.count(), 0);
        assert.equal(await page.locator('[data-cm-starts]').count(), 0);
      }
      await page.getByRole('button', { name: 'FA Cup', exact: true }).tap();
      await table(players.map(p => [p.id, p.comp.cup.minutes]));
      if (saved.competitionStarts) await checkStarts('cup');
      await sort.evaluate(el => el.scrollIntoView({ block: 'start', behavior: 'instant' }));
      if (process.env.SHOTS) await page.screenshot({ scale: 'css',
        path: process.env.SHOTS + (saved.competitionStarts ? '/starts-' : '/minutes-') + engine.name() + '-' + width + '.png' });
      const read = await page.evaluate(key => JSON.parse(localStorage.getItem(key)), cm.SAVE_KEY);
      assert.deepEqual(read.squad.map(p => [p.id, p.comp]), JSON.parse(save).squad.map(p => [p.id, p.comp]));
      assert.deepEqual(errors, []);
      console.log('Read minutes', engine.name(), club, width, totals.length, 'all, 11 cup, unchanged');
      await ctx.close();
    }
  } finally {
    await browser.close();
  }
}
