// Run clubManagerCareerContinuity.mjs --spanish-dates.
import assert from 'node:assert/strict';
import { foundClub } from './clubManagerFoundingCup.mjs';

export function checkSpanishDates({ game, storage, reopen, checkTable, hash }) {
  const { cm } = game;
  const engine = cm.engineRegistrations(), now = Date.now, random = Math.random;
  const stats = { reloads: 0, peakChars: 0, views: 0, seasons: 0, moves: 0, deadlineGames: 0, signings: 0 };
  const pairs = new Map();
  const dates = s => game.entryDatesOf(s).map(game.isoDate);
  function open(club) {
    game.saveFence.release(cm.SAVE_KEY);
    storage.clear();
    cm.restoreEngineRegistrations(engine);
    Date.now = () => Date.UTC(2026, 7, 1);
    Math.random = game.keyedRng('Spain|' + club);
    return cm.startCareer(club, 'era2010', undefined, undefined, undefined, undefined, game.CAREER_RULES);
  }
  function read(s) {
    const stamp = t => hash([t.week, t.calendar, t.italianDates, t.transferWindow, t.windowWeeksLeft,
      t.pairResults, t.italianAwayCup, t.domesticCupScorers, t.books ?? game.booksOf(t)]);
    const before = stamp(s);
    const next = reopen(s, stats);
    assert.equal(stamp(next), before);
    return next;
  }
  function move(s) {
    const club = 'Juventus', league = 'seriea2010';
    const before = hash(s);
    const offer = game.germanOfferRecord(s, club);
    assert.equal(offer?.games, 24);
    const open = { club, league, season: 1, week: s.week, matchesLeft: 1, roll: 0, tier: 1, status: 'accepted' };
    const joined = game.joinClubNow({ ...s, jobHunt: { open, cooldowns: [], sentSeason: 1, sent: 1, summerMove: null } });
    assert.equal(hash(s), before);
    assert.equal(joined?.clubName, club);
    const back = read(joined);
    assert.equal(back.handover.played, offer.games);
    assert.equal(back.table.find(t => t.club === club).pts, offer.points);
    assert.equal(back.transferWindow, null);
    assert.equal(dates(back)[back.week], '2011-02-13');
    assert.equal(cm.fixtureFor(back, back.calendar[back.week]).opponent, 'Inter Milan');
    assert.deepEqual(back.domesticCupScorers, s.italianAwayCup.scorers);
    assert.equal(back.domesticCupScorers.nights, 9);
    for (const [key, score] of Object.entries(s.pairResults[league])) assert.deepEqual(back.pairResults[league][key], score);
    stats.moves++;
  }
  function play(fresh) {
    let s = read(game.turnOnNoSack(game.openTrainingYear(cm.beginLeagueCoachSeason(fresh))));
    assert.equal(s.italianDates.linked, 1);
    assert.equal(s.italianDates.resume, undefined);
    const calendar = dates(s), draw = game.spanishManagerGames(s);
    assert.equal(draw.length, 38);
    let games = 0;
    while (s.week < s.calendar.length) {
      const w = s.week, e = s.calendar[w], day = calendar[w], weeks = s.books.season.weeks;
      if (w) assert.ok(day > calendar[w - 1]);
      if (e.type === 'league') {
        assert.equal(e.round, games++);
        const { home, away, date } = draw[e.round];
        const fixture = cm.fixtureFor(s, e);
        assert.equal(day, new Date(date + ' 00:00:00 UTC').toISOString().slice(0, 10));
        assert.deepEqual(fixture.home ? [s.clubName, fixture.opponent] : [fixture.opponent, s.clubName], [home, away]);
        if (!s.customClub) {
          const key = home + '|' + away;
          const first = pairs.get(key);
          if (!first) pairs.set(key, { club: s.clubName, day });
          else {
            assert.notEqual(first.club, s.clubName);
            assert.equal(first.day, day);
          }
          stats.views++;
        }
      }
      const close = day === '2010-08-31' || day === '2011-01-31';
      if (close) assert.equal(s.transferWindow, day === '2010-08-31' ? 'summer' : 'january');
      const result = cm.playNextEntry(s, { skipHalftime: true, noCoach: true, untilWeek: w + 1 });
      assert.equal(result.state.week, w + 1);
      s = read(result.state);
      if (close) {
        assert.equal(s.transferWindow, null);
        assert.equal(s.books.season.weeks, weeks + Number(e.type === 'league'));
        if (e.type === 'league') stats.deadlineGames++;
      }
      if (day === '2011-01-01') assert.equal(s.transferWindow, 'january');
      if (!s.customClub && e.type === 'league' && e.round === 21) move(s);
    }
    assert.equal(games, 38);
    assert.equal(s.books.season.weeks, 56);
    for (const id of ['seriea2010', 'laliga2010']) assert.equal(Object.keys(s.pairResults[id]).length, 380);
    assert.equal(s.italianAwayCup.scorers.nights, 13);
    const review = cm.finishSeason(s);
    checkTable(review);
    const closed = read(review.state);
    assert.equal(closed.italianAwayCup.scorers.nights, 14);
    assert.ok(closed.italianAwayCup.bracket.find(t => t.round === 'F').winner);
    const second = read(cm.startNextSeason(closed));
    assert.equal(second.season, 2);
    assert.equal(second.italianDates, undefined);
    assert.equal(second.italianAwayCup, undefined);
    assert.equal(second.history.length, 1);
    stats.seasons++;
    console.log('SPAIN', s.clubName, s.calendar.length, games, s.books.season.weeks, review.summary.points, second.season);
  }
  try {
    const clubs = open('Real Madrid').leagueClubs;
    assert.equal(new Set(clubs).size, 20);
    for (const club of clubs) play(open(club));
    assert.deepEqual([pairs.size, stats.views, stats.moves, stats.deadlineGames], [380, 760, 20, 2]);
    cm.restoreEngineRegistrations(engine);
    const { fresh } = foundClub(game, storage, game.CAREER_RULES, stats, 'era2010', 150, 'laliga');
    assert.equal(stats.signings, 15);
    play(fresh);
    assert.equal(stats.seasons, 21);
    console.log('SPANISH DATES', JSON.stringify(stats));
  } finally {
    cm.restoreEngineRegistrations(engine);
    Date.now = now;
    Math.random = random;
  }
}
