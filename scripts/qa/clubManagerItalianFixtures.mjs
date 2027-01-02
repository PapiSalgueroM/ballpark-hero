// Run clubManagerCareerContinuity.mjs --italian-fixtures.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// Decode the archive independently of the engine. The row is the original
// matchday, even when one of its fixtures took place two months later.
const archive = JSON.parse(readFileSync(new URL('../../src/data/italianCareerCalendar.json', import.meta.url), 'utf8'))[2010];
const name = letter => archive.clubs[letter.charCodeAt(0) - 97];
const fixtures = archive.rounds.flatMap((line, round) => line.split(' ').map(token => ({
  round, home: name(token[4]), away: name(token[5]),
  date: (token.slice(0, 2) >= '08' ? '2010-' : '2011-') + token.slice(0, 2) + '-' + token.slice(2, 4),
})));
const key = game => game.home + '|' + game.away;
const delays = new Set(['Bologna|Chievo Verona', 'Inter Milan|Cesena', 'Fiorentina|Inter Milan',
  'Sampdoria|Genoa', 'Bologna|Roma']);

export function checkItalianTable(s, day) {
  const results = s.pairResults?.seriea2010 ?? {};
  const expected = fixtures.filter(g => g.date <= day);
  assert.deepEqual(Object.keys(results).sort(), expected.map(key).sort(), s.clubName + ' ' + day);
  const table = s.historicalItalianCalendar ? s.table : s.world.seriea2010.table;
  for (const row of table) {
    const played = expected.filter(g => g.home === row.club || g.away === row.club);
    assert.equal(row.w + row.d + row.l, played.length);
    let points = 0, scored = 0, conceded = 0;
    for (const match of played) {
      const score = results[key(match)], i = Number(match.away === row.club);
      points += score[i] > score[1-i] ? 3 : Number(score[0] === score[1]);
      scored += score[i];
      conceded += score[1-i];
    }
    assert.deepEqual([row.pts, row.gf, row.ga], [points, scored, conceded]);
  }
}

export function checkItalianFixtures({ game, storage, reopen, checkTable, hash }) {
  const { cm } = game;
  const engine = cm.engineRegistrations(), now = Date.now, random = Math.random;
  const stats = { reloads: 0, peakChars: 0, seasons: 0, dates: 0, delayed: 0, matchdays: 0, offers: 0 };
  const dates = s => game.entryDatesOf(s).map(game.isoDate);
  function read(s) {
    const stamp = t => hash([t.week, t.italianDates, t.pairResults?.seriea2010, t.table, t.world?.seriea2010,
      t.cupBracket, t.italianAwayCup, t.domesticCupScorers, t.books ?? game.booksOf(t)]);
    const before = stamp(s);
    const next = reopen(s, stats);
    assert.equal(stamp(next), before);
    return next;
  }
  function play(club) {
    game.saveFence.release(cm.SAVE_KEY);
    storage.clear();
    cm.restoreEngineRegistrations(engine);
    Date.now = () => Date.UTC(2026, 7, 1);
    Math.random = game.keyedRng('Italian|' + club);
    const fresh = cm.startCareer(club, 'era2010', undefined, undefined, undefined, undefined, game.CAREER_RULES);
    let s = read(game.turnOnNoSack(game.openTrainingYear(cm.beginLeagueCoachSeason(fresh))));
    assert.equal(s.italianDates.fixtures, 1);
    const calendar = dates(s);
    assert.deepEqual(calendar, [...new Set(calendar)].sort());
    while (s.week < s.calendar.length) {
      const w = s.week, entry = s.calendar[w], day = calendar[w];
      const match = entry.type === 'league' && s.historicalItalianCalendar
        ? fixtures.find(g => g.round === entry.round && [g.home, g.away].includes(club)) : undefined;
      if (match) {
        const fx = cm.fixtureFor(s, entry);
        assert.equal(day, match.date);
        assert.equal(fx.home, match.home === club);
        assert.equal(fx.opponent, fx.home ? match.away : match.home);
        stats.dates++;
      }
      if (match && delays.has(key(match))) {
        const half = read(cm.playNextEntry(s, { noCoach: true }).state);
        assert.ok(half.live);
        assert.equal(half.week, w);
        assert.deepEqual(half.pairResults.seriea2010, s.pairResults.seriea2010);
        s = read(cm.resumeMatch(half, true).state);
        stats.delayed++;
      } else {
        s = read(cm.playNextEntry(s, { noCoach: true, skipHalftime: true, untilWeek: w + 1 }).state);
      }
      assert.equal(s.week, w + 1);
      checkItalianTable(s, day);
      stats.matchdays++;
      if (club === 'Real Madrid' && ['2011-01-30', '2011-02-02', '2011-02-06', '2011-02-19', '2011-02-26'].includes(day)) {
        const before = hash(s);
        for (const row of s.world.seriea2010.table) {
          const offer = game.germanOfferRecord(s, row.club);
          assert.equal(offer?.games, row.w + row.d + row.l, row.club + ' ' + day);
          assert.equal(offer.points, row.pts);
          stats.offers++;
        }
        assert.equal(hash(s), before);
        console.log('OFFERS', day, Object.keys(s.pairResults.seriea2010).length, 'results');
      }
    }
    assert.equal(s.books.season.weeks, 56);
    assert.equal(Object.keys(s.pairResults.seriea2010).length, 380);
    const review = cm.finishSeason(s);
    checkTable(review);
    const closed = read(review.state);
    const next = read(cm.startNextSeason(closed));
    assert.equal(next.season, 2);
    assert.equal(next.italianDates, undefined);
    stats.seasons++;
    console.log('ITALY', club, calendar.length, 'dates,', s.books.season.weeks, 'charges,', review.summary.points, 'points');
  }
  try {
    assert.equal(new Set(fixtures.map(key)).size, 380);
    play('Real Madrid');
    for (const club of archive.clubs) play(club);
    assert.equal(stats.seasons, 21);
    assert.equal(stats.dates, 760);
    assert.equal(stats.delayed, 10);
    assert.ok(stats.offers >= 60);
    console.log('ITALIAN FIXTURES', JSON.stringify(stats));
  } finally {
    cm.restoreEngineRegistrations(engine);
    Date.now = now;
    Math.random = random;
  }
}
