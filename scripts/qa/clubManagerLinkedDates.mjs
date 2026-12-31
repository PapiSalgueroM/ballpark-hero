// Run clubManagerCareerContinuity.mjs --linked-dates.
import assert from 'node:assert/strict';

export function checkLinkedDates({ game, storage, reopen, checkTable, hash }) {
  const { cm } = game;
  const initial = cm.engineRegistrations(), now = Date.now, random = Math.random;
  const stats = { moves: 0, reloads: 0, peakChars: 0, dates: 0, overlaps: 0, deadlineGames: 0 };
  const dates = s => game.entryDatesOf(s).map(game.isoDate);
  const today = s => dates(s)[s.week];
  const ledger = s => s.italianAwayCup?.scorers ?? s.domesticCupScorers;
  function read(s) {
    const stamp = t => hash([t.week, t.italianDates, t.transferWindow, t.windowWeeksLeft,
      t.pairResults, t.italianAwayCup, t.domesticCupScorers, t.books ?? game.booksOf(t)]);
    const before = stamp(s);
    const next = reopen(s, stats);
    assert.equal(stamp(next), before);
    return next;
  }
  function step(s) {
    const result = cm.playNextEntry(s, { skipHalftime: true, noCoach: true, untilWeek: s.week + 1 });
    assert.equal(result.state.week, s.week + 1);
    return read(result.state);
  }
  function move(s, club) {
    const before = hash(s), rng = Math.random;
    let offer;
    try {
      Math.random = () => { throw Error('Offer preview took a match roll'); };
      offer = game.germanOfferRecord(s, club);
      assert.ok(offer, club);
      assert.deepEqual(game.germanOfferRecord(s, club), offer);
    } finally {
      Math.random = rng;
    }
    assert.equal(hash(s), before);
    const league = club === 'Juventus' ? 'seriea2010' : 'laliga2010';
    const open = { club, league, season: 1, week: s.week, matchesLeft: 1, roll: 0, tier: 1, status: 'accepted' };
    const joined = game.joinClubNow({ ...s, jobHunt: { open, cooldowns: [], sentSeason: 1, sent: 1, summerMove: null } });
    assert.equal(hash(s), before);
    assert.equal(joined?.clubName, club);
    const next = read(joined);
    assert.equal(next.handover.played, offer.games);
    assert.equal(next.table.find(t => t.club === club).pts, offer.points);
    assert.deepEqual(ledger(next), ledger(s));
    for (const id of ['seriea2010', 'laliga2010']) {
      for (const [key, score] of Object.entries(s.pairResults[id])) assert.deepEqual(next.pairResults[id][key], score);
    }
    stats.moves++;
    return next;
  }

  try {
    game.saveFence.release(cm.SAVE_KEY);
    storage.clear();
    Date.now = () => Date.UTC(2026, 7, 1);
    Math.random = game.keyedRng('Italian appointments');
    const fresh = cm.startCareer('Cesena', 'era2010', undefined, undefined, undefined, undefined, game.CAREER_RULES);
    let start = read(game.turnOnNoSack(game.openTrainingYear(cm.beginLeagueCoachSeason(fresh))));
    while (today(start) < '2011-01-25') start = step(start);
    assert.equal(today(start), '2011-01-25');
    let madrid;
    for (const club of start.world.laliga2010.fixtureClubs) {
      let s = move(start, club);
      const calendar = dates(s);
      const draw = game.spanishManagerGames(s);
      assert.equal(draw.length, 38);
      for (const [i, e] of s.calendar.entries()) {
        if (i) assert.ok(calendar[i] > calendar[i - 1]);
        if (e.type !== 'league') continue;
        assert.equal(calendar[i], new Date(draw[e.round].date + ' 00:00:00 UTC').toISOString().slice(0, 10));
        stats.dates++;
      }
      assert.equal(s.transferWindow, 'january');
      while (today(s) <= '2011-02-06') {
        const day = today(s), type = s.calendar[s.week].type, wages = s.books.season.weeks;
        s = step(s);
        if (day === '2011-01-31') {
          assert.equal(s.transferWindow, null);
          assert.equal(s.books.season.weeks, wages + Number(type === 'league'));
          if (type === 'league') stats.deadlineGames++;
        }
      }
      const last = calendar[s.week - 1];
      if (last === '2011-02-05') stats.overlaps++;
      const back = move(s, 'Juventus');
      assert.equal(back.handover.played, 24);
      assert.equal(back.transferWindow, null);
      assert.equal(today(back), '2011-02-13');
      assert.equal(ledger(back).nights, 9);
      console.log('RETURN', club, last, back.handover.played, today(back));
      if (club === 'Real Madrid') madrid = s;
    }
    assert.deepEqual([stats.moves, stats.overlaps, stats.deadlineGames, stats.dates], [40, 14, 2, 760]);
    while (madrid.week < madrid.calendar.length) madrid = step(madrid);
    assert.equal(madrid.books.season.weeks, 56);
    assert.equal(madrid.world.seriea2010.round, 38);
    for (const id of ['seriea2010', 'laliga2010']) assert.equal(Object.keys(madrid.pairResults[id]).length, 380);
    assert.equal(ledger(madrid).nights, 13);
    const review = cm.finishSeason(madrid);
    checkTable(review);
    assert.equal(ledger(madrid).nights, 13);
    const closed = read(review.state);
    assert.equal(ledger(closed).nights, 14);
    assert.ok(closed.italianAwayCup.bracket.find(t => t.round === 'F').winner);
    assert.equal(closed.books.season.weeks, 56);
    const second = read(cm.startNextSeason(closed));
    assert.equal(second.season, 2);
    assert.equal(second.italianDates, undefined);
    console.log('LINKED DATES', JSON.stringify(stats));
  } finally {
    cm.restoreEngineRegistrations(initial);
    Date.now = now;
    Math.random = random;
  }
}
