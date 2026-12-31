// Run clubManagerCareerContinuity.mjs --foreign-fixtures.
import assert from 'node:assert/strict';
import { checkItalianTable } from './clubManagerItalianFixtures.mjs';
import { checkSpanishTable } from './clubManagerSpanishFixtures.mjs';

const leagues = ['laliga2010', 'seriea2010'];
const counts = s => leagues.map(id => Object.keys(s.pairResults?.[id] ?? {}).length);
// Explicit counts at the league openers and either side of each deadline.
// The checks below also decode both fixture lists at every calendar entry.
const moves = new Map([
  ['2010-08-14', [0, 0, 'summer']],
  ['2010-08-28', [3, 2, 'summer']],
  ['2010-09-01', [10, 10, null]],
  ['2011-01-29', [206, 210, 'january']],
  ['2011-02-02', [210, 226, null]],
  ['2011-04-23', [323, 340, null]],
  ['2011-04-30', [333, 342, null]],
]);

export function checkForeignFixtures({ game, storage, reopen, checkTable, hash }) {
  const { cm } = game;
  const initial = cm.engineRegistrations(), now = Date.now, random = Math.random;
  const stats = { reloads: 0, peakChars: 0, seasons: 0, steps: 0, offers: 0, moves: 0, closed: 0 };
  function tables(s, day, previous) {
    checkSpanishTable(game, s, day, previous?.laliga2010);
    checkItalianTable(s, day);
    const results = s.pairResults?.seriea2010 ?? {};
    for (const [pair, score] of Object.entries(previous?.seriea2010 ?? {})) assert.deepEqual(results[pair], score);
    const field = s.world.seriea2010;
    if (Object.keys(results).length) assert.ok(game.bookFits(field.recordedBook, field.table));
  }
  function move(s, club, league, window) {
    const offer = game.germanOfferRecord(s, club);
    const open = { club, league, season: 1, week: s.week, matchesLeft: 1, roll: 0, tier: 1, status: 'accepted' };
    const next = game.joinClubNow({ ...s, jobHunt: { open, sentSeason: 1, sent: 1, summerMove: null, cooldowns: [] } });
    assert.equal(next?.clubName, club);
    const saved = reopen(next, stats);
    assert.equal(saved.handover.played, offer.games);
    assert.equal(saved.table.find(r => r.club === club).pts, offer.points);
    assert.equal(saved.transferWindow, window);
    for (const id of leagues) assert.deepEqual(saved.pairResults?.[id] ?? {}, s.pairResults?.[id] ?? {});
    stats.moves++;
    return saved;
  }
  try {
    for (const club of ['Chelsea', 'Bayern Munich', 'Lyon']) {
      game.saveFence.release(cm.SAVE_KEY);
      storage.clear();
      cm.restoreEngineRegistrations(initial);
      Date.now = () => Date.UTC(2026, 7, 1);
      Math.random = game.keyedRng('Start|' + club);
      const fresh = cm.startCareer(club, 'era2010', undefined, undefined, undefined, undefined, game.CAREER_RULES);
      let s = reopen(game.turnOnNoSack(game.openTrainingYear(cm.beginLeagueCoachSeason(fresh))), stats);
      assert.equal(s.italianDates.foreignStart, 1);
      const dates = game.entryDatesOf(s).map(game.isoDate);
      while (s.week < s.calendar.length) {
        const week = s.week, day = dates[week], prior = s.pairResults;
        s = reopen(cm.playNextEntry(s, { noCoach: true, skipHalftime: true, untilWeek: week + 1 }).state, stats);
        assert.equal(s.week, week + 1);
        tables(s, day, prior);
        stats.steps++;
        if (!moves.has(day)) continue;
        const [spain, italy, window] = moves.get(day);
        assert.deepEqual(counts(s), [spain, italy]);
        const before = hash(s);
        // Bayern has already played its 34th league game on 30 April.
        // Midseason jobs end then, even with a cup date left to play.
        const played = s.calendar.slice(0, s.week).filter(e => e.type === 'league').length;
        const finished = club === 'Bayern Munich' && day === '2011-04-30';
        assert.equal(played === (club === 'Bayern Munich' ? 34 : 38), finished);
        for (const id of leagues) {
          for (const row of s.world[id].table) {
            const offer = game.germanOfferRecord(s, row.club);
            if (finished) {
              assert.equal(offer, null);
              stats.closed++;
              continue;
            }
            assert.equal(offer?.games, row.w + row.d + row.l, row.club + ' ' + day);
            assert.equal(offer.points, row.pts);
            stats.offers++;
          }
        }
        assert.equal(hash(s), before);
        if (finished) {
          console.log('CLOSED', club, day, played, 'games, 40 jobs closed');
          continue;
        }
        const juve = move(s, 'Juventus', 'seriea2010', window);
        const valencia = move(s, 'Valencia', 'laliga2010', window);
        move(juve, 'Real Madrid', 'laliga2010', window);
        move(valencia, 'Inter Milan', 'seriea2010', window);
        assert.equal(hash(s), before);
        console.log('ABROAD', club, day, spain, italy, window ?? 'closed');
      }
      const last = counts(s);
      assert.deepEqual(last, club === 'Bayern Munich' ? [340, 350] : [370, 370]);
      const review = cm.finishSeason(s);
      checkTable(review);
      const end = reopen(review.state, stats);
      tables(end, '2011-05-29', s.pairResults);
      assert.deepEqual(counts(end), [380, 380]);
      for (const [cup, nights] of [[end.italianAwayCup, 14], [end.spanishAwayCup, 4]]) {
        assert.equal(cup.scorers.nights, nights);
        assert.ok(cup.bracket.find(t => t.round === 'F')?.winner);
      }
      const next = reopen(cm.startNextSeason(end), stats);
      assert.equal(next.season, 2);
      assert.equal(next.italianDates, undefined);
      console.log('CLOSE', club, dates.at(-1), ...last, 'review', ...counts(end));
      stats.seasons++;
    }
    assert.deepEqual([stats.seasons, stats.steps, stats.offers, stats.moves, stats.closed], [3, 164, 800, 80, 40]);
    console.log('FOREIGN FIXTURES', JSON.stringify(stats));
  } finally {
    cm.restoreEngineRegistrations(initial);
    Date.now = now;
    Math.random = random;
  }
}

// The Championship's 46 league games take its calendar into July.
// The first entry after both possible Italian final dates is 1 June.
export function checkChampionshipFinal({ game, storage, reopen, checkTable }) {
  const { cm } = game;
  const initial = cm.engineRegistrations(), now = Date.now, random = Math.random;
  const stats = { reloads: 0, peakChars: 0, finals: 0 };
  const final = s => s.italianAwayCup.bracket.find(t => t.round === 'F');
  const reload = s => cm.loadCareer(JSON.stringify(cm.trimCareer(s)));
  try {
    for (const club of ['Coventry City', 'QPR']) {
      game.saveFence.release(cm.SAVE_KEY);
      storage.clear();
      cm.restoreEngineRegistrations(initial);
      Date.now = () => Date.UTC(2026, 7, 1);
      Math.random = game.keyedRng('Start|' + club);
      const fresh = cm.startCareer(club, 'era2010', undefined, undefined, undefined, undefined, game.CAREER_RULES);
      let s = reopen(game.turnOnNoSack(game.openTrainingYear(cm.beginLeagueCoachSeason(fresh))), stats);
      const days = game.entryDatesOf(s).map(game.isoDate);
      assert.equal(s.calendar.filter(e => e.type === 'league').length, 46);
      let decided;
      while (s.week < s.calendar.length) {
        const week = s.week, day = days[week], previous = s;
        s = reopen(cm.playNextEntry(s, { noCoach: true, skipHalftime: true, untilWeek: week + 1 }).state, stats);
        assert.equal(s.week, week + 1);
        checkSpanishTable(game, s, day, previous.pairResults?.laliga2010);
        checkItalianTable(s, day);
        if (day === '2011-06-01') {
          assert.equal(days[week - 1], '2011-05-28');
          assert.ok(!final(previous).winner && final(s).winner);
          assert.equal(previous.italianAwayCup.scorers.nights, 13);
          assert.equal(s.italianAwayCup.scorers.nights, 14);
          assert.equal(reload({ ...previous, italianAwayCup: s.italianAwayCup }), null);
          assert.equal(reload({ ...s, italianAwayCup: previous.italianAwayCup }), null);
          assert.deepEqual(counts(s), [380, 380]);
          decided = s.italianAwayCup;
          stats.finals++;
        }
        if (decided) assert.deepEqual(s.italianAwayCup, decided);
      }
      const review = cm.finishSeason(s);
      checkTable(review);
      const end = reopen(review.state, stats);
      assert.deepEqual(end.italianAwayCup, decided);
      const next = reopen(cm.startNextSeason(end), stats);
      assert.equal(next.season, 2);
      assert.equal(next.italianDates, undefined);
      console.log('FINAL', club, final(end).winner, 'unchanged at review');
    }
    assert.equal(stats.finals, 2);
    console.log('CHAMPIONSHIP FINALS', JSON.stringify(stats));
  } finally {
    cm.restoreEngineRegistrations(initial);
    Date.now = now;
    Math.random = random;
  }
}
