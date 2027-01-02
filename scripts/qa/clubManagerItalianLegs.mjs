// Run with clubManagerCareerContinuity.mjs --italian-legs.
import assert from 'node:assert/strict';

export function checkItalianLegs({ game, storage, reopen, hash }) {
  const { cm } = game;
  const old = cm.engineRegistrations(), random = Math.random, now = Date.now;
  const stats = { reloads: 0, peakChars: 0, first: 0, second: 0, moves: 0, dismissals: 0, extra: 0, pens: 0, away: 0 };
  const snapshot = s => hash([s.week, s.live, s.calendar, s.cupBracket, s.domesticCupScorers, s.italianAwayCup, s.cupRound,
    s.cupDraw, s.cupExit, s.table, s.pairResults, s.resultLog]);
  const read = s => {
    const before = snapshot(s);
    const next = reopen(s, stats);
    assert.equal(snapshot(next), before);
    assert.equal(next.italianCupLegs, 1);
    return next;
  };
  function step(s) {
    const result = cm.playNextEntry(s, { skipHalftime: true, noCoach: true });
    assert.ok(result.state.week > s.week && !result.state.sacked);
    return read(result.state);
  }
  function move(s, club, league = 'seriea' + s.startYear) {
    const offer = game.germanOfferRecord(s, club);
    const open = { club, league, tier: 1, season: 1, week: s.week, matchesLeft: 0, roll: 0, status: 'accepted' };
    const before = snapshot(s);
    const next = game.joinClubNow({ ...s, jobHunt: { open, cooldowns: [], sentSeason: 1, sent: 1, summerMove: null } });
    assert.equal(snapshot(s), before);
    assert.equal(next?.clubName, club);
    assert.equal(next.careerStats.played, s.careerStats.played);
    const bracket = state => state.italianAwayCup?.bracket ?? state.cupBracket;
    const ledger = state => state.italianAwayCup?.scorers ?? state.domesticCupScorers;
    assert.deepEqual(bracket(next).map(t => ({ ...t, mine: false })), bracket(s).map(t => ({ ...t, mine: false })));
    assert.deepEqual(ledger(next), ledger(s));
    if (!next.italianAwayCup) {
      const tie = next.cupBracket.find(t => t.mine && t.leg1 && !t.winner);
      if (tie) {
        const score = tie.home === club ? tie.leg1.homeGoals + '-' + tie.leg1.awayGoals : tie.leg1.awayGoals + '-' + tie.leg1.homeGoals;
        assert.ok(offer.cup.includes(score + ' after the first leg'));
        const logs = next.resultLog.filter(g => g.competition === 'cup' && next.calendar[g.week]?.cupRound === tie.round);
        assert.equal(logs.length, 1);
        assert.equal(logs[0].score, score);
        assert.equal(logs[0].home, club === tie.home);
        assert.equal(next.cupRound, tie.round);
        assert.equal(next.calendar.findIndex((e, i) => e.type === 'cup' && i >= next.week),
          next.calendar.findIndex(e => e.cupRound === tie.round && e.cupLeg === 2));
      }
    }
    stats.moves++;
    return read(next);
  }
  function checkCredits(s) {
    const ledger = s.domesticCupScorers;
    const scored = s.cupBracket.reduce((n, t) => {
      const line = t.winner ? t : t.leg1;
      return n + (line ? line.homeGoals + line.awayGoals : 0);
    }, 0);
    assert.equal(ledger.players.reduce((n, p) => n + p[3], ledger.ownGoals + ledger.unresolved), scored);
    assert.notEqual(cm.domesticCupScorerRace(s).status, 'unavailable');
  }
  function live(s, seed) {
    const entry = s.calendar[s.week], fx = cm.fixtureFor(s, entry);
    const tie = s.cupBracket.find(t => t.mine && t.round === entry.cupRound);
    const first = entry.cupLeg === 1;
    assert.ok(tie && !tie.winner && !!tie.leg1 !== first);
    assert.equal(fx.home, (first ? tie.home : tie.away) === s.clubName);
    assert.equal(!!fx.extraTime, !first);
    const raw = JSON.stringify(s);
    const begin = () => {
      Math.random = game.keyedRng(seed);
      return cm.loadCareer(raw);
    };
    const quick = cm.playNextEntry(begin(), { skipHalftime: true, noCoach: true });
    const half = cm.playNextEntry(begin());
    assert.equal(half.kind, 'halftime');
    const h1 = read(cm.markLiveMinute(half.state, 45, half.state.live.added.h1));
    assert.equal(cm.livePenaltyEligible(h1), !first);
    const h2 = read(cm.markLiveMinute(cm.startSecondHalf(h1), 72));
    const full = read(cm.markLiveMinute(h2, 90));
    const extra = cm.isExtraTimeDue(full);
    const final = extra ? read(cm.markLiveMinute(cm.startExtraTime(full), 105)) : full;
    assert.deepEqual(final.cupBracket, s.cupBracket);
    assert.deepEqual(final.domesticCupScorers, s.domesticCupScorers);
    const { state, report } = cm.resumeMatch(final, true);
    const end = read(state);
    for (const key of ['homeGoals', 'awayGoals', 'myScorers', 'oppScorers', 'tie', 'decidedBy', 'shootout']) {
      assert.deepEqual(report[key], quick.report[key], key);
    }
    assert.deepEqual(end.table, s.table);
    assert.deepEqual(end.cupBracket, quick.state.cupBracket);
    assert.deepEqual(end.domesticCupScorers, quick.state.domesticCupScorers);
    assert.equal(end.domesticCupScorers.nights, s.domesticCupScorers.nights + 1);
    checkCredits(end);
    const result = end.cupBracket.find(t => t.mine && t.round === entry.cupRound);
    const log = end.resultLog.at(-1);
    assert.equal(log.home, fx.home);
    assert.equal(log.score, fx.home ? report.homeGoals + '-' + report.awayGoals : report.awayGoals + '-' + report.homeGoals);
    assert.equal(report.tie.leg, entry.cupLeg);
    if (first) {
      assert.equal(extra, false);
      assert.equal(report.shootout, undefined);
      assert.equal(report.tie.through, undefined);
      assert.equal(result.winner, null);
      assert.equal(result.homeGoals, null);
      assert.equal(end.cupRound, tie.round);
      assert.equal(end.cupBracket.length, s.cupBracket.length);
      assert.ok(end.cupBracket.filter(t => t.round === tie.round).every(t => t.leg1 && !t.leg2 && !t.winner));
      stats.first++;
    } else {
      assert.deepEqual(result.leg1, tie.leg1);
      assert.equal(result.homeGoals, result.leg1.homeGoals + report.awayGoals);
      assert.equal(result.awayGoals, result.leg1.awayGoals + report.homeGoals);
      assert.equal(report.tie.through, result.winner === end.clubName);
      assert.equal(!!result.aet, extra);
      assert.equal(!!result.pens, report.decidedBy === 'pens');
      assert.equal(!!result.byAwayGoals, !!report.tie.byAwayGoals);
      if (result.pens) assert.ok(extra && report.shootout);
      if (result.byAwayGoals) assert.equal(result.homeGoals, result.awayGoals);
      stats.extra += Number(extra);
      stats.pens += Number(!!result.pens);
      stats.away += Number(!!result.byAwayGoals);
      stats.second++;
    }
    console.log('LEG', s.startYear, tie.round, entry.cupLeg, report.home, report.homeGoals, report.awayGoals,
      report.away, report.decidedBy, result.winner ?? 'open', result.byAwayGoals ? 'on away goals' : '');
    return end;
  }
  try {
    Date.now = () => 1786302500000;
    for (const year of [2010, 2015, 2020, 2005]) {
      cm.restoreEngineRegistrations(old);
      game.saveFence.release(cm.SAVE_KEY);
      storage.clear();
      Math.random = game.keyedRng('legs|' + year);
      const start = cm.startCareer('Real Madrid', 'era' + year, undefined, undefined, undefined, undefined, game.CAREER_RULES);
      let s = read(game.turnOnNoSack(game.openTrainingYear(cm.beginLeagueCoachSeason(start))));
      const stage = year === 2005 ? 'R16' : 'SF';
      while (s.week < s.calendar.length && !s.italianAwayCup.bracket.some(t => t.round === stage && t.leg1)) s = step(s);
      const first = s.italianAwayCup.bracket.find(t => t.round === stage);
      assert.ok(first.leg1 && !first.winner);
      if (year === 2010) assert.equal(first.leg1.homeGoals, first.leg1.awayGoals);
      const frozen = snapshot(s);
      const dismissed = cm.finishAfterDismissal(s);
      assert.equal(snapshot(s), frozen);
      assert.equal(dismissed.italianAwayCup.bracket.filter(t => t.winner).length, 15);
      assert.deepEqual(dismissed.italianAwayCup.bracket.find(t => t.round === stage).leg1, first.leg1);
      stats.dismissals++;
      s = move(s, first.home);
      const fired = cm.finishAfterDismissal(s);
      assert.equal(fired.cupBracket.filter(t => t.winner).length, 15);
      assert.deepEqual(fired.cupBracket.find(t => t.round === stage).leg1, first.leg1);
      checkCredits(fired);
      assert.equal(fired.resultLog.length, s.resultLog.length);
      stats.dismissals++;
      const leave = move(s, 'Real Madrid', 'laliga' + year);
      s = move(leave, first.away);
      while (s.calendar[s.week]?.cupLeg !== 2) s = step(s);
      if (year === 2010) {
        const original = snapshot(s);
        // Same 1-1 first leg. Check the three different ways a level tie can end.
        for (const [seed, decision] of [['coppa0', 'pens'], ['coppa2', 'byAwayGoals'], ['coppa7', 'aet']]) {
          const out = live(s, seed);
          const tie = out.cupBracket.find(t => t.round === stage && t.mine);
          assert.equal(tie[decision], true);
          assert.equal(!!tie.pens, decision === 'pens');
          assert.equal(!!tie.aet, decision !== 'byAwayGoals');
          if (decision === 'byAwayGoals') assert.equal(tie.winner, first.away);
          assert.equal(snapshot(s), original);
        }
      }
      s = live(s, 'return|' + year);
      while (s.week < s.calendar.length) s = step(s);
      assert.equal(s.cupBracket.filter(t => t.winner).length, 15);
      assert.equal(s.domesticCupScorers.nights, year === 2005 ? 8 : 5);
      checkCredits(s);
      console.log('HANDED OVER', year, first.home, first.away, s.cupBracket.at(-1).winner, s.domesticCupScorers.nights);
      cm.restoreEngineRegistrations(old);
      game.saveFence.release(cm.SAVE_KEY);
      storage.clear();
      Math.random = game.keyedRng('home|' + year);
      const club = cm.startCareer('Roma', 'era' + year, undefined, undefined, undefined, undefined, game.CAREER_RULES);
      s = read(game.turnOnNoSack(game.openTrainingYear(cm.beginLeagueCoachSeason(club))));
      for (const r of year === 2005 ? ['R16', 'QF', 'SF', 'F'] : ['SF']) {
        while (s.week < s.calendar.length && !s.cupBracket.some(t => t.round === r)) s = step(s);
        const match = s.cupBracket.find(t => t.round === r);
        if (![match.home, match.away].includes(s.clubName)) s = move(s, match.home);
        while (s.calendar[s.week]?.cupLeg !== 1) s = step(s);
        assert.equal(s.calendar[s.week].cupRound, r);
        const firstWeek = s.week;
        s = live(s, 'first|' + year + r);
        while (s.calendar[s.week]?.cupLeg !== 2) s = step(s);
        const dates = game.entryDatesOf(s);
        assert.ok(s.calendar.slice(firstWeek + 1, s.week).some(e => e.type === 'league'));
        assert.notDeepEqual(dates[firstWeek], dates[s.week]);
        s = live(s, 'second|' + year + r);
      }
      while (s.week < s.calendar.length) s = step(s);
      checkCredits(s);
      assert.equal(s.cupBracket.filter(t => t.winner).length, 15);
      assert.equal(s.domesticCupScorers.nights, year === 2005 ? 8 : 5);
    }
    assert.equal(stats.first, 7);
    assert.equal(stats.second, 14);
    assert.ok(stats.away >= 1 && stats.pens >= 1 && stats.extra >= 2);
    assert.equal(stats.dismissals, 8);
    console.log('ITALIAN LEGS', JSON.stringify(stats));
  } finally {
    cm.restoreEngineRegistrations(old);
    Date.now = now;
    Math.random = random;
  }
}
