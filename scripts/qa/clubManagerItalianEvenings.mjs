// Run clubManagerCareerContinuity.mjs --italian-evenings.
// Dates and home clubs checked independently against RSSSF tablesi/ital2011.html.
import assert from 'node:assert/strict';
import { compareCoppaLive } from './clubManagerItalianField.mjs';
import { foundClub } from './clubManagerFoundingCup.mjs';

const evenings = [
  ['2010-12-14', ['Parma']],
  ['2011-01-12', ['Inter Milan', 'Palermo']],
  ['2011-01-13', ['Juventus']],
  ['2011-01-18', ['Napoli']],
  ['2011-01-19', ['Roma', 'Sampdoria']],
  ['2011-01-20', ['AC Milan']],
];

export function checkItalianEvenings({ game, storage, reopen, checkTable, hash }) {
  const { cm } = game;
  const initial = cm.engineRegistrations(), now = Date.now, random = Math.random;
  const stats = { reloads: 0, peakChars: 0, live: 0, signings: 0, dates: 0, moves: 0, summers: 0, paydays: 0 };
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

  const branches = [];
  try {
    for (const club of ['Parma', 'Inter Milan', 'Roma', 'AC Milan', 'Cesena', 'Rowan Borough']) {
      reset(club);
      const start = club === 'Rowan Borough'
        ? foundClub(game, storage, game.CAREER_RULES, stats, 'era2010', 150, 'seriea').fresh
        : cm.startCareer(club, 'era2010', undefined, undefined, undefined, undefined, game.CAREER_RULES);
      if (club === 'Rowan Borough') assert.equal(start.customClub.replacedClub, 'Cesena');
      let s = read(game.openTrainingYear(cm.beginLeagueCoachSeason(game.turnOnNoSack(start))));
      assert.equal(s.italianDates.split, 1);
      const schedule = dates(s);
      let seen = 0;
      const played = [];
      while (s.week < schedule.length) {
        const week = s.week, day = schedule[week], entry = s.calendar[week];
        const prior = hash([s.books, s.table, s.windowWeeksLeft, s.transferWindow, s.resultLog, s.squad.map(p => p.fitness)]);
        if (entry.cupRound === 'R16' && s.cupRound === 'R16') {
          s = compareCoppaLive(s, { game, read, stats });
        } else {
          s = read(cm.playNextEntry(s, { skipHalftime: true, untilWeek: week + 1, noCoach: true }).state);
        }
        assert.equal(s.week, week + 1);
        if (entry.coppaDate) assert.equal(hash([s.books, s.table, s.windowWeeksLeft, s.transferWindow, s.resultLog, s.squad.map(p => p.fitness)]), prior);
        if (day === evenings[seen]?.[0]) {
          played.push(...evenings[seen++][1]);
          assert.equal(credits(s).nights, seen);
          assert.equal(cm.domesticCupScorerRace(s).status, 'racing');
          if (club === 'Cesena') branches.push(JSON.stringify(cm.trimCareer(s)));
          stats.dates++;
        }
        if (day <= '2011-01-20') {
          const finished = ties(s).filter(t => t.round === 'R16' && t.winner);
          assert.deepEqual(finished.map(t => t.home).sort(), [...played].sort(), day);
          assert.equal(ties(s).filter(t => t.round === 'QF').length, seen === 6 ? 4 : 0);
        }
        if (day === '2011-01-30') assert.equal(s.windowWeeksLeft, 1);
      }
      assert.equal(seen, 6);
      assert.equal(credits(s).nights, 10);
      assert.equal(ties(s).filter(t => t.winner).length, 15);
      assert.equal(Object.keys(s.pairResults.seriea2010).length, 380);
      assert.equal(s.books.season.weeks, 56);
      stats.paydays += s.books.season.weeks;
      const review = cm.finishSeason(s);
      checkTable(review);
      const next = reopen(cm.startNextSeason(read(review.state)), stats);
      assert.equal(next.season, 2);
      assert.equal(next.italianDates, undefined);
      assert.equal(next.calendar.some(e => e.coppaDate), false);
      stats.summers++;
      console.log('EVENINGS', club, '1 3 4 5 7 8, 380 matches, 56 payroll charges, season two');
    }
    for (const [i, raw] of branches.entries()) {
      reset('day' + i);
      const s = read(cm.loadCareer(raw));
      const first = ties(s).find(t => t.home === 'Parma');
      const loser = first.winner === first.home ? first.away : first.home;
      const won = move(s, first.winner);
      assert.equal(won.cupRound, 'QF');
      assert.equal(won.cupDraw.QF, ties(s).find(t => t.home === 'Palermo').winner ?? undefined);
      const lost = move(s, loser);
      assert.equal(lost.cupExit, 'R16');
      const foreign = move(s, 'Real Madrid');
      const back = move(foreign, 'AC Milan');
      for (const joined of [won, lost, back]) {
        // The next league game may be on the other day of the weekend.
        // The date just settled and the number of processed entries must match.
        assert.equal(joined.week, s.week);
        assert.equal(dates(joined)[joined.week - 1], evenings[i][0]);
        const otherDate = i === 2 && joined.clubName === 'Fiorentina' ? '2011-01-15'
          : i === 5 && ['Parma', 'Fiorentina'].includes(joined.clubName) ? '2011-01-22' : undefined;
        assert.equal(today(joined), otherDate ?? today(s));
        assert.equal(joined.transferWindow, s.transferWindow);
      }
      if (i < 5) assert.equal(back.cupRound, 'R16');
      console.log('APPOINTED', evenings[i][0], credits(s).nights, 'cup dates preserved, next', today(back));
    }
    assert.deepEqual([stats.dates, stats.live, stats.moves, stats.summers, stats.paydays, stats.signings], [36, 4, 24, 6, 336, 15]);
    console.log('COPPA EVENINGS', JSON.stringify(stats));
  } finally {
    cm.restoreEngineRegistrations(initial);
    Date.now = now;
    Math.random = random;
  }
}
