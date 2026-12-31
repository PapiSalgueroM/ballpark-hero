// Run clubManagerCareerContinuity.mjs --italian-cup-seasons. Exercise the
// new rules through real rollovers, independent of the older draw controls.
import assert from 'node:assert/strict';
import { foundClub } from './clubManagerFoundingCup.mjs';

export function checkItalianCupSeasons({ game, storage, reopen, checkTable, hash, inspect }) {
  const { cm } = game;
  const current = cm.engineRegistrations(), random = Math.random, now = Date.now;
  const log = { signings: 0, peakChars: 0, reloads: 0, seasons: 0, league: 0, cup: 0, rests: 0, extra: 0, kicks: 0 };
  function read(s) {
    const stamp = c => hash([c.week, c.table, c.pairResults, c.italianReserveClubs, c.live, c.cupBracket,
      c.cupDraw, c.domesticCupScorers, c.resultLog]);
    const before = stamp(s);
    const next = reopen(s, log);
    assert.equal(next.italianCupSeasons, 1);
    assert.equal(stamp(next), before);
    return next;
  }
  const scores = s => Object.keys(s.pairResults?.serieb2010 ?? {}).length;
  function play(s, entry, fixture) {
    const year = 2009 + s.season;
    const cup = entry.type === 'cup';
    if (cup && entry.cupRound !== 'SF') {
      const extra = entry.cupRound === 'F' ? year !== 2019 : year < 2024;
      assert.equal(!!fixture.extraTime, extra);
    }
    const begin = () => {
      Math.random = game.keyedRng(['Italian night', year, s.week].join('|'));
      return cm.loadCareer(JSON.stringify(cm.trimCareer(s)));
    };
    const quick = cm.playNextEntry(begin(), { skipHalftime: true, noCoach: true });
    const first = cm.playNextEntry(begin());
    assert.equal(first.kind, 'halftime');
    const half = read(cm.markLiveMinute(first.state, 45, first.state.live.added.h1));
    assert.equal(half.live.opponent, fixture.opponent);
    assert.equal(half.live.home, fixture.home);
    const second = read(cm.markLiveMinute(cm.startSecondHalf(half), 63));
    assert.deepEqual(second.table, s.table);
    assert.deepEqual(second.cupBracket, s.cupBracket);
    assert.deepEqual(second.resultLog, s.resultLog);
    const full = read(cm.markLiveMinute(second, 90));
    const extra = cm.isExtraTimeDue(full);
    if (extra) {
      assert.ok(cup && fixture.extraTime);
      assert.equal(cm.startLivePenaltyCalls({ ...full, live: { ...full.live, callPenalties: true } }), null);
      log.extra++;
    }
    const last = extra ? read(cm.markLiveMinute(cm.startExtraTime(full), 105)) : full;
    const { state, report } = cm.resumeMatch(last, true);
    const end = read(state);
    assert.equal(end.week, s.week + 1);
    for (const key of ['homeGoals', 'awayGoals', 'shootout', 'decidedBy', 'myScorers', 'oppScorers']) {
      assert.deepEqual(report[key], quick.report[key], key);
    }
    assert.equal(report.myScorers.length + report.oppScorers.length, report.homeGoals + report.awayGoals);
    for (const key of ['table', 'pairResults', 'cupBracket', 'domesticCupScorers']) {
      assert.deepEqual(end[key], quick.state[key], key);
    }
    if (cup) {
      assert.deepEqual(end.table, s.table);
      if (report.decidedBy === 'pens') {
        assert.equal(extra, !!fixture.extraTime);
        log.kicks++;
      }
      console.log('CUP', year, entry.cupRound, report.home, report.homeGoals, report.awayGoals, report.away, report.decidedBy);
      log.cup++;
    } else {
      assert.equal(scores(end), scores(s) + 9);
      assert.deepEqual(end.pairResults.serieb2010[report.home + '|' + report.away], [report.homeGoals, report.awayGoals]);
      log.league++;
    }
    inspect?.(half, last, report);
    return end;
  }

  try {
    let time = Date.UTC(2026, 7, 1);
    Date.now = () => time++;
    Math.random = game.keyedRng('italian-first|null');
    game.saveFence.release(cm.SAVE_KEY);
    storage.clear();
    cm.registerCustomClub(null);
    cm.registerLeagueOverrides(null);
    const { fresh } = foundClub(game, storage, game.CAREER_RULES, log, 'era2010', 83, 'seriea');
    const start = game.turnOnNoSack(fresh);
    let s = read(game.openTrainingYear(cm.beginLeagueCoachSeason({ ...start, worldRatingSeason: 1 })));
    for (let year = 2010; year <= 2025; year++) {
      assert.equal(s.season, year - 2009);
      for (let step = 0; step < 180 && s.week < s.calendar.length; step++) {
        const entry = s.calendar[s.week], fixture = cm.fixtureFor(s, entry);
        if (year > 2010 && fixture && (entry.type === 'cup' || year === 2018 && entry.type === 'league')) {
          s = play(s, entry, fixture);
        } else {
          const turn = cm.playNextEntry(s, { skipHalftime: true, untilWeek: s.week + 1 });
          assert.ok(turn.state.week > s.week || turn.kind === 'seasonOver');
          if (year === 2018 && entry.type === 'league') {
            assert.ok(!fixture);
            assert.equal(scores(turn.state), scores(s) + 9);
            assert.deepEqual(turn.state.table.find(t => t.club === s.clubName), s.table.find(t => t.club === s.clubName));
            log.rests++;
          }
          s = turn.state;
        }
      }
      assert.equal(s.week, s.calendar.length);
      if (year === 2018) assert.equal(scores(s), 342);
      const review = cm.finishSeason(read(s));
      checkTable(review);
      const closed = read(review.state);
      const quote = game.summerFinanceQuote(closed, closed.pendingSummary.position);
      s = read(cm.startNextSeason(closed));
      assert.equal(s.season, year - 2008);
      assert.equal(s.budget, quote.opening);
      log.seasons++;
    }
    assert.deepEqual([log.seasons, log.signings, log.league, log.rests], [16, 15, 36, 2]);
    assert.ok(log.cup >= 15);
    console.log('CUP SEASONS', JSON.stringify(log));
  } finally {
    Date.now = now;
    Math.random = random;
    cm.restoreEngineRegistrations(current);
    game.saveFence.release(cm.SAVE_KEY);
  }
}
