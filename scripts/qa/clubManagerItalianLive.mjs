// Run with clubManagerCareerContinuity.mjs --italian-live.
import assert from 'node:assert/strict';

export function checkItalianLive({ game, storage, reopen, hash }) {
  const { cm } = game;
  const old = cm.engineRegistrations(), random = Math.random, now = Date.now;
  const record = { reloads: 0, peakChars: 0, league: 0, cup: 0, extraTime: 0, shootouts: 0, goals: 0 };
  const stamp = s => hash([s.week, s.live, s.table, s.pairResults, s.cupBracket, s.cupDraw, s.cupRound,
    s.domesticCupScorers, s.spanishAwayCup, s.resultLog]);
  const read = s => {
    const before = stamp(s);
    const saved = reopen(s, record);
    assert.equal(stamp(saved), before, 'League or cup changed across save');
    return saved;
  };
  function play(state, year, replay = false) {
    const s = read(state);
    const entry = s.calendar[s.week];
    const fixture = cm.fixtureFor(s, entry);
    const timed = year !== 2005 && entry.type === 'cup';
    assert.equal(s.italianCupClock, year === 2005 ? undefined : 1);
    assert.equal(!!fixture.extraTime, timed);
    if (timed) assert.equal(fixture.home, s.cupBracket.find(t => t.mine && t.round === 'QF').home === s.clubName);
    const raw = JSON.stringify(s);
    const begin = () => {
      Math.random = game.keyedRng(replay ? 'Rome tiebreak 0' : ['Serie A live', year, s.week, s.clubName].join('|'));
      return cm.loadCareer(raw);
    };
    const quick = cm.playNextEntry(begin(), { skipHalftime: true, noCoach: true });
    const first = cm.playNextEntry(begin());
    assert.equal(first.kind, 'halftime');
    const half = read(cm.markLiveMinute(first.state, 45, first.state.live.added.h1));
    assert.equal(half.live.opponent, fixture.opponent);
    assert.equal(half.live.home, fixture.home);
    const second = read(cm.markLiveMinute(cm.startSecondHalf(half), 63));
    assert.equal(second.live.minute, 63);
    assert.deepEqual(second.cupBracket, s.cupBracket);
    assert.deepEqual(second.resultLog, s.resultLog);
    assert.deepEqual(second.table, s.table);
    const full = read(cm.markLiveMinute(second, 90));
    const extra = cm.isExtraTimeDue(full);
    const mine90 = full.live.myGoals + full.live.h2My.length;
    const theirs90 = full.live.oppGoals + full.live.h2Opp.length;
    assert.equal(extra, timed && mine90 === theirs90);
    if (extra) {
      const asking = { ...full, live: { ...full.live, callPenalties: true } };
      assert.equal(cm.startLivePenaltyCalls(asking), null, 'No shootout at 90');
    }
    const last = extra ? read(cm.markLiveMinute(cm.startExtraTime(full), 105)) : full;
    if (extra) {
      assert.deepEqual(last.live.et, { from: 90, to: 120 });
      assert.equal(cm.isExtraTimeDue(last), false);
      assert.deepEqual(last.cupBracket, s.cupBracket);
      assert.deepEqual(last.domesticCupScorers, s.domesticCupScorers);
      assert.deepEqual(last.resultLog, s.resultLog);
    }
    const { state: next, report } = cm.resumeMatch(last, true);
    const end = read(next);
    assert.equal(end.week, s.week + 1);
    assert.equal(report.competition, entry.type);
    assert.equal(report.homeGoals, quick.report.homeGoals);
    assert.equal(report.awayGoals, quick.report.awayGoals);
    assert.deepEqual(report.shootout, quick.report.shootout);
    assert.equal(report.decidedBy, quick.report.decidedBy);
    assert.deepEqual(end.table, quick.state.table);
    assert.deepEqual(end.pairResults, quick.state.pairResults);
    assert.deepEqual(end.cupBracket, quick.state.cupBracket);
    assert.deepEqual(end.domesticCupScorers, quick.state.domesticCupScorers);
    if (report.decidedBy === 'pens') {
      record.shootouts++;
      assert.ok(report.shootout);
    }
    const row = end.resultLog.at(-1);
    assert.equal(row.week, s.week);
    assert.equal(row.opp, fixture.opponent);
    const mine = fixture.home ? report.homeGoals : report.awayGoals;
    const theirs = fixture.home ? report.awayGoals : report.homeGoals;
    assert.equal(row.score, mine + '-' + theirs);
    assert.deepEqual(report.myScorers, quick.report.myScorers);
    assert.deepEqual(report.oppScorers, quick.report.oppScorers);
    assert.equal(report.myScorers.length, mine);
    assert.equal(report.oppScorers.length, theirs);
    if (entry.type === 'cup') {
      const tie = end.cupBracket.find(t => t.mine && t.round === entry.cupRound);
      assert.equal(tie.winner, report.won ? s.clubName : fixture.opponent);
      assert.equal(!!tie.aet, extra);
      assert.equal(!!tie.pens, report.decidedBy === 'pens');
      if (year === 2010) {
        assert.equal(s.clubName, 'Roma');
        assert.equal(fixture.opponent, 'Inter Milan');
        assert.equal(extra, true);
        if (replay) {
          assert.equal(report.decidedBy, 'pens');
          assert.equal(row.score, '3-3');
          const whistle = read(cm.markLiveMinute(last, 120));
          const calls = cm.startLivePenaltyCalls({ ...whistle, live: { ...whistle.live, callPenalties: true } });
          assert.ok(calls?.live.penaltyCalls);
          assert.ok(cm.livePenaltyProgress(read(calls)));
        } else {
          assert.equal(mine90, 0);
          assert.equal(row.score, '0-1');
          assert.equal(report.decidedBy, 'aet');
          assert.equal(tie.winner, 'Inter Milan');
        }
      }
      assert.deepEqual(end.table, s.table);
      for (const [club, goals] of [[s.clubName, report.myScorers], [fixture.opponent, report.oppScorers]]) {
        for (const scorer of new Set(goals.filter(g => !g.og).map(g => g.name))) {
          const count = state => state.domesticCupScorers.players
            .filter(p => p[1] === scorer && p[2] === club).reduce((a, p) => a + p[3], 0);
          assert.equal(count(end) - count(s), goals.filter(g => !g.og && g.name === scorer).length);
        }
      }
    } else {
      assert.deepEqual(end.pairResults['seriea' + year][report.home + '|' + report.away],
        [report.homeGoals, report.awayGoals]);
    }
    if (!replay) record[entry.type]++;
    if (extra) console.log('AFTER 90', year, mine90, theirs90, 'AFTER 120', row.score, report.decidedBy);
    record.extraTime += Number(extra);
    record.goals += mine + theirs;
    console.log('LIVE', year, entry.type, s.clubName, fixture.opponent, row.score, report.decidedBy);
    return end;
  }
  try {
    Date.now = () => 1786302500000;
    for (const year of [2005, 2010, 2015, 2020]) {
      cm.restoreEngineRegistrations(old);
      game.saveFence.release(cm.SAVE_KEY);
      storage.clear();
      Math.random = game.keyedRng('abroad-Real Madrid' + year);
      // Retain the original Lazio vs Lecce single-match control. The
      // separate two-leg run covers the new 2005/06 calendar through May.
      const rules = year === 2005 ? { ...game.CAREER_RULES, italianCupLegs: undefined } : game.CAREER_RULES;
      const start = cm.startCareer('Real Madrid', 'era' + year, undefined, undefined, undefined, undefined, rules);
      let s = game.openTrainingYear(cm.beginLeagueCoachSeason(start));
      const step = () => {
        const prior = s.week;
        s = cm.playNextEntry(s, { skipHalftime: true }).state;
        assert.ok(s.week > prior && !s.sacked);
      };
      while (s.week < s.calendar.length && !s.italianAwayCup.bracket.some(t => t.round === 'QF')) step();
      const tie = s.italianAwayCup.bracket.find(t => t.round === 'QF');
      assert.ok(tie && !tie.winner);
      if (year === 2010) {
        assert.equal(s.italianCupClock, 1);
        const previous = s.italianAwayCup.bracket.filter(t => t.round === 'R16');
        assert.ok(previous.some(t => t.aet && !t.pens));
        assert.ok(previous.some(t => t.aet && t.pens));
        assert.ok(previous.every(t => !t.pens || t.aet));
      }
      const club = year % 2 ? tie.home : tie.away;
      const open = { club, league: 'seriea' + year, tier: 1, season: 1, week: s.week, matchesLeft: 0, roll: 0, status: 'accepted' };
      s = game.joinClubNow({ ...read(s), jobHunt: { open, cooldowns: [], sentSeason: 1, sent: 1, summerMove: null } });
      assert.equal(s?.clubName, club);
      assert.equal(s.cupRound, 'QF');
      while (s.calendar[s.week]?.type !== 'league') step();
      s = play(s, year);
      while (s.calendar[s.week]?.type !== 'cup') step();
      assert.equal(s.calendar[s.week].cupRound, 'QF');
      const qf = s;
      s = play(s, year);
      if (year === 2010) play(qf, year, true);
    }
    assert.equal(record.cup, 4);
    assert.equal(record.league, 4);
    assert.equal(record.extraTime, 2);
    assert.equal(record.shootouts, 2);
    console.log('LIVE RESULTS', JSON.stringify({ ...record, additionalCupReplays: 1 }));
  } finally {
    cm.restoreEngineRegistrations(old);
    Date.now = now;
    Math.random = random;
  }
}
