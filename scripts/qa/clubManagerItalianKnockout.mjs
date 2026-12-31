// Run clubManagerCareerContinuity.mjs --italian-knockout.
// 2010/11 dates from RSSSF tablesi/ital2011.html. The clubs and scores
// come from the manager's save, including the reversed order in May.
import assert from 'node:assert/strict';
import { compareCoppaLive } from './clubManagerItalianField.mjs';

const evenings = [
  ['2011-01-25', 'QF', 0, [3]], ['2011-01-26', 'QF', 0, [1, 2]], ['2011-01-27', 'QF', 0, [0]],
  ['2011-04-19', 'SF', 1, [0]], ['2011-04-20', 'SF', 1, [1]],
  ['2011-05-10', 'SF', 2, [1]], ['2011-05-11', 'SF', 2, [0]],
];

export function checkItalianKnockout({ game, storage, reopen, checkTable, hash }) {
  const { cm } = game;
  const initial = cm.engineRegistrations(), now = Date.now, random = Math.random;
  const stats = { reloads: 0, peakChars: 0, live: 0, moves: 0, dates: 0 };
  const dates = s => game.entryDatesOf(s).map(game.isoDate);
  const today = s => dates(s)[s.week];
  const ties = s => s.italianAwayCup?.bracket ?? s.cupBracket;
  const credits = s => s.italianAwayCup?.scorers ?? s.domesticCupScorers;
  // A fresh career starts without books. Loading materializes the exact zero ledger.
  const book = s => hash([s.week, s.italianDates, s.cupDraw, s.cupExit, s.cupRound, ties(s), credits(s), s.pairResults, s.books ?? game.booksOf(s), s.live]);
  const read = s => {
    const before = book(s);
    const next = reopen(s, stats);
    assert.equal(book(next), before);
    const goals = ties(next).reduce((n, t) => n + (t.homeGoals ?? t.leg1?.homeGoals ?? 0) + (t.awayGoals ?? t.leg1?.awayGoals ?? 0), 0);
    const ledger = credits(next);
    assert.equal(ledger.players.reduce((n, p) => n + p[3], ledger.unresolved + ledger.ownGoals), goals);
    return next;
  };
  function reset(seed) {
    cm.restoreEngineRegistrations(initial);
    game.saveFence.release(cm.SAVE_KEY);
    storage.clear();
    let clock = Date.UTC(2026, 7, 1);
    Date.now = () => clock++;
    Math.random = game.keyedRng('field|' + seed);
  }
  function move(s, club) {
    const league = club === 'Real Madrid' ? 'laliga2010' : 'seriea2010';
    const before = book(s);
    const offer = game.germanOfferRecord(s, club);
    assert.ok(offer, s.clubName + ' -> ' + club + ' at ' + today(s));
    const open = { club, league, season: 1, week: s.week, matchesLeft: 1, roll: 0, tier: 1, status: 'accepted' };
    const joined = game.joinClubNow({ ...s, jobHunt: { open, cooldowns: [], sentSeason: 1, sent: 1, summerMove: null } });
    assert.equal(before, book(s));
    assert.equal(joined?.clubName, club, club + ' at ' + today(s));
    const next = read(joined);
    assert.deepEqual(ties(next), ties(s).map(t => ({ ...t, mine: t.home === club || t.away === club })));
    assert.deepEqual(next.pairResults.seriea2010, s.pairResults.seriea2010);
    assert.deepEqual(credits(next), credits(s));
    stats.moves++;
    return next;
  }


  function sameEvening(s, next, date) {
    if (!s.italianDates.fixtures) {
      assert.equal(next.week, s.week);
      return;
    }
    // A club with a postponed match or two games sharing one evening
    // can be on a different calendar index at the very same cutoff.
    const schedule = dates(next);
    assert.equal(next.week, schedule.filter(day => day <= date).length);
    assert.equal(schedule[next.week - 1], date);
    assert.equal(next.handover.played, next.calendar.slice(0, next.week).filter(e => e.type === 'league').length);
    assert.equal(next.books.season.weeks, next.calendar.slice(0, next.week).filter(e => !e.marketClose && !e.coppaDate && e.cupLeg !== 1).length);
  }

  const branches = [];
  try {
    reset('knockout');
    const start = cm.startCareer('Cesena', 'era2010', undefined, undefined, undefined, undefined, game.CAREER_RULES);
    let s = read(game.openTrainingYear(cm.beginLeagueCoachSeason(game.turnOnNoSack(start))));
    assert.equal(s.italianDates.knockout, 1);
    while (s.week < s.calendar.length) {
      const week = s.week, date = today(s);
      const match = evenings.find(([when]) => when === date);
      const before = match && JSON.stringify(cm.trimCareer(s));
      s = read(cm.playNextEntry(s, { skipHalftime: true, untilWeek: week + 1, noCoach: true }).state);
      assert.equal(s.week, week + 1);
      if (!match) continue;
      const [, stage, leg, slots] = match;
      const played = ties(s).filter(t => t.round === stage && (leg === 1 ? t.leg1 : t.winner));
      const expected = evenings.filter(([when, r, l]) => when <= date && stage === r && leg === l).flatMap(row => row[3]);
      assert.deepEqual(played.map(t => t.slot).sort(), expected.sort());
      assert.equal(credits(s).nights, 7 + stats.dates++);
      assert.equal(cm.domesticCupScorerRace(s).status, 'racing');
      branches.push({ before, after: JSON.stringify(cm.trimCareer(s)), date, stage, leg, slots });
    }
    assert.equal(credits(s).nights, 14);
    assert.equal(s.books.season.weeks, 56);
    assert.equal(Object.keys(s.pairResults.seriea2010).length, 380);
    const review = cm.finishSeason(s);
    checkTable(review);
    const second = reopen(cm.startNextSeason(read(review.state)), stats);
    assert.equal(second.season, 2);
    assert.equal(second.calendar.some(e => e.coppaDate), false);

    for (const { before, after, date, stage, leg, slots } of branches) {
      const fixture = (s, slot) => ties(s).find(t => t.round === stage && t.slot === slot);
      for (const slot of slots) {
        reset(date + slot);
        const opening = read(cm.loadCareer(before));
        const tie = fixture(opening, slot);
        const host = leg === 2 ? tie.away : tie.home;
        const joined = move(opening, host);
        assert.equal(today(joined), date);
        assert.equal(joined.calendar[joined.week].cupRound, stage);
        assert.equal(joined.calendar[joined.week].cupLeg ?? 0, leg);
        const end = compareCoppaLive(joined, { game, read, stats });
        const result = fixture(end, slot);
        assert.equal(end.week, joined.week + 1);
        assert.equal(credits(end).nights, credits(opening).nights + 1);
        assert.equal(cm.domesticCupScorerRace(end).status, 'racing');
        if (leg === 1) {
          assert.ok(result.leg1);
          assert.equal(result.winner, null);
        } else if (leg === 2) {
          assert.deepEqual(result.leg1, tie.leg1);
          assert.equal(result.homeGoals, result.leg1.homeGoals + result.leg2.homeGoals);
          assert.equal(result.awayGoals, result.leg1.awayGoals + result.leg2.awayGoals);
        }
      }
      reset('after' + date);
      const saved = read(cm.loadCareer(after));
      const tie = fixture(saved, slots[0]);
      const winner = tie.winner ?? tie.home;
      const other = winner === tie.home ? tie.away : tie.home;
      const incoming = move(saved, winner);
      sameEvening(saved, incoming, date);
      assert.equal(incoming.cupRound, leg === 1 ? 'SF' : stage === 'QF' ? 'SF' : 'F');
      if (leg !== 1) {
        const paired = fixture(saved, tie.slot ^ 1);
        assert.equal(incoming.cupDraw[incoming.cupRound], paired.winner ?? undefined);
      }
      const madrid = move(saved, 'Real Madrid');
      const back = move(madrid, other);
      sameEvening(saved, back, date);
      assert.equal(dates(back)[back.week - 1], date);
      if (leg === 1) assert.deepEqual(fixture(back, tie.slot).leg1, tie.leg1);
      else assert.equal(back.cupExit, stage);
      console.log('INHERITED', date, stage, leg, other, credits(back).nights, 'nights');
    }
    assert.deepEqual([stats.dates, stats.live, stats.moves], [7, 8, 29]);
    console.log('KNOCKOUT', JSON.stringify(stats));
  } finally {
    cm.restoreEngineRegistrations(initial);
    Date.now = now;
    Math.random = random;
  }
}
