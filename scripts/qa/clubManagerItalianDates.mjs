// Run with clubManagerCareerContinuity.mjs --italian-dates.
// The legacy seeds reproduce the actual European fixtures on the wrong nights.
// New schedules play in a different order, so qualification can change.
import assert from 'node:assert/strict';

export function checkItalianDates({ game, storage, reopen, checkTable, hash }) {
  const { cm } = game;
  const initial = cm.engineRegistrations(), now = Date.now, random = Math.random;
  const stats = { reloads: 0, peakChars: 0, legacy: 0, newTies: 0, summers: 0, charges: 0 };
  const dates = s => game.entryDatesOf(s).map(game.isoDate);
  const record = s => hash([s.week, s.italianDates, s.calendar, dates(s), s.books, s.cupBracket, s.uclBracket,
    s.resultLog, s.domesticCupScorers, s.pairResults, s.table]);
  const read = s => {
    const before = record(s);
    const next = reopen(s, stats);
    assert.equal(record(next), before);
    return next;
  };
  const start = (club, seed, legacy = false) => {
    game.saveFence.release(cm.SAVE_KEY);
    storage.clear();
    cm.restoreEngineRegistrations(initial);
    Date.now = () => 1786302500000;
    Math.random = game.keyedRng('Europe|' + club + '|' + seed);
    const rules = legacy ? { ...game.CAREER_RULES, italianDates: undefined } : game.CAREER_RULES;
    const fresh = cm.startCareer(club, 'era2010', undefined, undefined, undefined, undefined, rules);
    const s = game.turnOnNoSack(game.openTrainingYear(cm.beginLeagueCoachSeason(fresh)));
    assert.equal(s.italianDates?.version, legacy ? undefined : 1);
    return s;
  };
  const step = (s, untilWeek) => {
    const next = cm.playNextEntry(s, { skipHalftime: true, noCoach: true, untilWeek }).state;
    assert.ok(next.week > s.week && !next.sacked);
    if (untilWeek !== undefined) {
      assert.equal(next.week, s.week + 1);
      const first = s.calendar[s.week].cupLeg === 1;
      assert.equal(next.books.season.weeks, (s.books?.season.weeks ?? 0) + (first ? 0 : 1));
      if (first) assert.equal(next.books.season.playerWages, s.books.season.playerWages);
      else assert.ok(next.books.season.playerWages > (s.books?.season.playerWages ?? 0));
    }
    return next;
  };
  try {
    for (const [club, seed, day, rival, score] of [
      ['Inter Milan', 1, '2011-01-12', 'Real Madrid', '2-2'],
      ['Roma', 1, '2011-01-19', 'Arsenal', '1-3'],
      ['AC Milan', 0, '2011-01-19', 'Chelsea', '2-1'],
    ]) {
      let s = start(club, seed, true);
      const index = dates(s).indexOf(day);
      while (s.week < index) s = step(s);
      assert.equal(s.week, index);
      s = read(s);
      assert.equal(cm.fixtureFor(s, s.calendar[index]).opponent, rival);
      const result = read(step(s)).resultLog.find(row => row.week === index);
      assert.equal(result.score, score);
      assert.equal(result.opp, rival);
      console.log('UNCHANGED', club, day, rival, score);
      stats.legacy++;
    }
    for (const [club, seed, opponent, tie, first, second, knockout, final] of [
      ['Inter Milan', 1, 'Genoa', '01-12', '02-23', '03-15', 'Real Madrid', '05-29'],
      ['Roma', 2, 'Lazio', '01-19', '02-16', '03-08', 'Chelsea', '05-29'],
      ['AC Milan', 2, 'Bari', '01-20', '02-15', '03-09', 'Rangers', '05-29'],
      ['Inter Milan', 11, 'Genoa', '01-12', '02-23', '03-15', 'CFR Cluj', '06-01'],
    ]) {
      let s = start(club, seed);
      const expected = new Map([[tie, opponent], [first, knockout], [second, knockout]]);
      if (final === '06-01') {
        expected.set('05-28', 'Real Madrid');
        expected.set(final, 'Fiorentina');
      }
      while (s.week < s.calendar.length) {
        const week = s.week, entry = s.calendar[week], day = dates(s)[week];
        const rival = day.startsWith('2011-') && expected.get(day.slice(5));
        if (entry.type === 'cup' || entry.type === 'uclKo') s = read(s);
        if (rival) {
          assert.equal(cm.fixtureFor(s, entry)?.opponent, rival);
          assert.equal(entry.type, day.endsWith(tie) || day.endsWith('06-01') ? 'cup' : 'uclKo');
        }
        s = step(s, week + 1);
        if (rival) {
          s = read(s);
          const row = s.resultLog.filter(r => r.week === week);
          assert.equal(row.length, 1);
          assert.equal(row[0].opp, rival);
          console.log('PLAYED', club, seed, day, rival, row[0].score);
          expected.delete(day.slice(5));
          stats.newTies++;
        }
      }
      assert.equal(expected.size, 0);
      assert.deepEqual(dates(s).slice(-2), ['2011-05-28', '2011-' + final]);
      assert.equal(s.books.season.weeks, 56);
      stats.charges += s.books.season.weeks;
      assert.equal(Object.keys(s.pairResults.seriea2010).length, 380);
      assert.equal(s.cupBracket.filter(t => t.winner).length, 15);
      assert.ok(s.uclBracket.find(t => t.round === 'F').winner);
      const review = cm.finishSeason(read(s));
      checkTable(review);
      const next = reopen(cm.startNextSeason(read(review.state)), stats);
      assert.equal(next.season, 2);
      assert.equal(next.italianDates, undefined);
      stats.summers++;
      console.log('CLOSED', club, seed, final, s.books.season.weeks, 'payroll charges', s.books.season.playerWages, 'wages');
    }
    assert.equal(stats.newTies, 14);
    console.log('ITALIAN DATES', JSON.stringify(stats));
  } finally {
    cm.restoreEngineRegistrations(initial);
    Date.now = now;
    Math.random = random;
  }
}
