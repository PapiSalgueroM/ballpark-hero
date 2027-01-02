// Run with clubManagerCareerContinuity.mjs --italian-windows.
import assert from 'node:assert/strict';

export function checkItalianWindows({ game, storage, reopen, checkTable, hash }) {
  const { cm } = game;
  const initial = cm.engineRegistrations(), now = Date.now, random = Math.random;
  const stats = { reloads: 0, peakChars: 0, deadlines: 0, purchases: 0, agents: 0, moves: 0, charges: 0 };
  const dates = s => game.entryDatesOf(s).map(game.isoDate);
  const day = s => dates(s)[s.week];
  const stamp = s => hash([s.week, s.italianDates, dates(s), s.transferWindow, s.windowWeeksLeft, s.books,
    s.closedWindow, s.intl, s.cupBracket, s.pairResults, s.resultLog, s.domesticCupScorers, s.table]);
  function read(s) {
    const before = stamp(s);
    const next = reopen(s, stats);
    assert.equal(stamp(next), before, 'Save changed the season clock or results');
    return next;
  }
  function reset() {
    cm.restoreEngineRegistrations(initial);
    game.saveFence.release(cm.SAVE_KEY);
    storage.clear();
    Date.now = () => 1786302500000;
  }
  const branches = [];
  try {
    for (const club of ['Inter Milan', 'AC Milan', 'Roma', 'Cesena', 'Parma']) {
      reset();
      Math.random = game.keyedRng('Europe|' + club + '|' + (club === 'Inter Milan' ? 11 : 2));
      const opening = cm.startCareer(club, 'era2010', undefined, undefined, undefined, undefined, game.CAREER_RULES);
      let s = game.turnOnNoSack(game.openTrainingYear(cm.beginLeagueCoachSeason(opening)));
      const schedule = dates(s);
      const summer = schedule.indexOf('2010-08-31'), open = schedule.indexOf('2011-01-03'), winter = schedule.indexOf('2011-01-31');
      assert.equal(summer, 1);
      assert.ok(open > 0 && winter > open);
      assert.equal(schedule.length, 59);
      while (s.week < schedule.length) {
        const week = s.week, entry = s.calendar[week], paid = s.books?.season.weeks ?? 0;
        const active = week <= summer ? 'summer' : week > open && week <= winter ? 'january' : null;
        assert.equal(s.transferWindow, active);
        assert.equal(s.windowWeeksLeft, active ? (active === 'summer' ? summer : winter) - week + 1 : 0);
        if (club === 'Inter Milan' && [summer, summer + 1, open, winter, winter + 1].includes(week)) {
          branches.push(JSON.stringify(cm.trimCareer(s)));
        }
        const tick = cm.playNextEntry(s, { skipHalftime: true, noCoach: true, untilWeek: week + 1 });
        s = read(tick.state);
        assert.equal(s.week, week + 1);
        if (entry.marketClose) {
          assert.equal(tick.kind, 'window');
          assert.equal(s.transferWindow, null);
          assert.equal(s.books.season.weeks, paid);
          assert.equal(s.incomingBids.length, 0);
          stats.deadlines++;
        }
        if (week === summer) assert.deepEqual(s.intl.fired, ['2010-sep']);
      }
      assert.deepEqual(s.intl.fired, ['2010-sep', '2010-oct', '2010-nov', '2011-feb', '2011-mar']);
      assert.equal(s.books.season.weeks, 56);
      stats.charges += s.books.season.weeks;
      const review = cm.finishSeason(s);
      checkTable(review);
      const next = reopen(cm.startNextSeason(read(review.state)), stats);
      assert.equal(next.season, 2);
      assert.equal(next.italianDates, undefined);
      assert.equal(next.windowWeeksLeft, 4);
      console.log('WINDOWS', club, winter - open, 'January steps, 56 paydays, 5 breaks, season two');
    }
    function move(s, club) {
      const league = club === 'Real Madrid' ? 'laliga2010' : 'seriea2010';
      const open = { club, league, season: 1, week: s.week, matchesLeft: 1, roll: 0, tier: 1, status: 'accepted' };
      const before = hash(s);
      const joined = game.joinClubNow({ ...s, jobHunt: { open, cooldowns: [], sentSeason: 1, sent: 1, summerMove: null } });
      assert.equal(hash(s), before);
      assert.equal(joined?.clubName, club);
      const live = read(joined);
      assert.deepEqual(live.pairResults.seriea2010, s.pairResults.seriea2010);
      assert.deepEqual(live.italianAwayCup?.scorers ?? live.domesticCupScorers, s.italianAwayCup?.scorers ?? s.domesticCupScorers);
      stats.moves++;
      return live;
    }
    for (const bytes of branches) {
      reset();
      const s = read(cm.loadCareer(bytes));
      Math.random = game.keyedRng('appointment|' + day(s));
      const local = move(s, 'Parma');
      assert.equal(day(local), day(s));
      assert.equal(local.transferWindow, s.transferWindow);
      const abroad = move(s, 'Real Madrid');
      const back = move(abroad, 'Lazio');
      if (day(s) === '2010-09-11' || day(s) === '2011-02-02') {
        assert.equal(back.transferWindow, null);
        assert.equal(day(back), day(s));
      }
      console.log('HANDOVER', day(s), day(local), 'home,', day(back), 'after Madrid');
      if (!s.calendar[s.week].marketClose) continue;
      reset();
      const source = read(cm.loadCareer(bytes));
      const market = cm.buildMarket(source);
      const player = market.find(p => cm.buyPlayer(source, p));
      assert.ok(player);
      const purchased = read(cm.buyPlayer(source, player));
      assert.equal(purchased.squad.filter(p => p.name === player.name).length, 1);
      assert.ok(purchased.budget < source.budget);
      const closed = read(cm.playNextEntry(purchased, { skipHalftime: true }).state);
      assert.equal(closed.transferWindow, null);
      assert.ok(closed.squad.some(p => p.name === player.name));
      assert.equal(cm.buyPlayer(closed, market.find(p => p.name !== player.name)), null);
      stats.purchases++;
      const free = closed.freeAgents.find(p => !cm.freeAgentBlock(closed, p));
      assert.ok(free);
      const signed = read(cm.signFreeAgent(closed, free.name));
      assert.equal(signed.squad.filter(p => p.name === free.name).length, 1);
      assert.equal(cm.signFreeAgent(signed, free.name), null);
      stats.agents++;
      console.log('DEAL', day(source), player.name, 'then a free agent after closing');
    }
    assert.deepEqual([stats.deadlines, stats.purchases, stats.agents, stats.moves, stats.charges], [10, 2, 2, 15, 280]);
    console.log('ITALIAN WINDOWS', JSON.stringify(stats));
  } finally {
    cm.restoreEngineRegistrations(initial);
    Date.now = now;
    Math.random = random;
  }
}
