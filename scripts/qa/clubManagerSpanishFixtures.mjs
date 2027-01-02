// Run clubManagerCareerContinuity.mjs --spanish-fixtures.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// Read the archive directly. A round can straddle a calendar entry, so
// counting the completed rounds cannot establish which scores are due.
const archive = JSON.parse(readFileSync(new URL('../../src/data/spanishCareerCalendar.json', import.meta.url), 'utf8'))[2010];
const aliases = {
  'Athletic Bilbao': 'Athletic Club', 'Atletico Madrid': 'Atlético Madrid',
  Deportivo: 'Deportivo La Coruña', Hercules: 'Hércules', Malaga: 'Málaga', 'Real Zaragoza': 'Zaragoza',
};
const clubs = archive.clubs.map(club => aliases[club] ?? club);
const fixtures = archive.rounds.flatMap(line => line.split(' ').map(token => ({
  home: clubs[token.charCodeAt(4) - 97], away: clubs[token.charCodeAt(5) - 97],
  day: (token.slice(0, 2) >= '08' ? '2010-' : '2011-') + token.slice(0, 2) + '-' + token.slice(2, 4),
})));

export function checkSpanishTable(game, state, day, prior) {
  const results = state.pairResults?.laliga2010 ?? {};
  const own = state.historicalSpanishCalendar;
  const rename = name => own && state.customClub?.replacedClub === name ? state.clubName : name;
  const table = own ? state.table : state.world.laliga2010.table;
  const rows = new Map(table.map(row => [row.club, { w: 0, d: 0, l: 0, gf: 0, ga: 0 }]));
  assert.equal(rows.size, 20);
  let count = 0;
  for (const game of fixtures) {
    const home = rename(game.home), away = rename(game.away);
    const key = home + '|' + away;
    if (game.day > day) {
      assert.equal(results[key], undefined, day + ' early score for ' + key);
      continue;
    }
    count++;
    assert.ok(results[key], day + ' missing ' + key);
    const [hg, ag] = results[key];
    for (const [club, scored, conceded] of [[home, hg, ag], [away, ag, hg]]) {
      const row = rows.get(club);
      row[scored > conceded ? 'w' : scored === conceded ? 'd' : 'l']++;
      row.gf += scored;
      row.ga += conceded;
    }
  }
  assert.equal(Object.keys(results).length, count);
  for (const [pair, score] of Object.entries(prior ?? {})) assert.deepEqual(results[pair], score);
  for (const row of table) {
    const { w, d, l, gf, ga } = rows.get(row.club);
    assert.deepEqual([row.w, row.d, row.l, row.gf, row.ga, row.pts], [w, d, l, gf, ga, 3 * w + d]);
  }
  if (count) {
    const book = own ? state.leagueBook : state.world.laliga2010.recordedBook;
    assert.ok(game.bookFits(book, own ? table.filter(r => r.club !== state.clubName) : table));
  }
}

export function checkSpanishFixtures({ game, storage, reopen, checkTable, hash }) {
  const { cm } = game;
  const initial = cm.engineRegistrations(), now = Date.now, random = Math.random;
  const stats = { reloads: 0, peakChars: 0, seasons: 0, steps: 0, deadlines: 0, offers: 0 };
  try {
    assert.equal(new Set(fixtures.map(g => g.home + '|' + g.away)).size, 380);
    for (const club of [...clubs, 'Juventus', 'Cesena']) {
      game.saveFence.release(cm.SAVE_KEY);
      storage.clear();
      cm.restoreEngineRegistrations(initial);
      Date.now = () => Date.UTC(2026, 7, 1);
      Math.random = game.keyedRng('Spain|' + club);
      const start = cm.startCareer(club, 'era2010', undefined, undefined, undefined, undefined, game.CAREER_RULES);
      let s = reopen(game.turnOnNoSack(game.openTrainingYear(cm.beginLeagueCoachSeason(start))), stats);
      assert.equal(s.italianDates.spanishFixtures, 1);
      const days = game.entryDatesOf(s).map(game.isoDate);
      while (s.week < s.calendar.length) {
        const week = s.week, day = days[week], previous = s.pairResults?.laliga2010;
        const wages = s.books.season.weeks, league = s.calendar[week].type === 'league';
        if (day === '2011-01-31') assert.equal(s.transferWindow, 'january');
        if (day === '2011-01-31' && league) {
          const half = reopen(cm.playNextEntry(s, { noCoach: true }).state, stats);
          assert.equal(half.week, week);
          assert.ok(half.live);
          assert.equal(half.transferWindow, 'january');
          assert.deepEqual(half.pairResults.laliga2010, previous);
          s = reopen(cm.resumeMatch(half, true).state, stats);
          stats.deadlines++;
        } else {
          s = reopen(cm.playNextEntry(s, { skipHalftime: true, noCoach: true, untilWeek: week + 1 }).state, stats);
        }
        assert.equal(s.week, week + 1);
        checkSpanishTable(game, s, day, previous);
        stats.steps++;
        if (day === '2011-01-31') {
          assert.equal(s.transferWindow, null);
          assert.equal(s.books.season.weeks, wages + Number(league));
        }
        if (!s.historicalSpanishCalendar && ['2011-01-30', '2011-01-31', '2011-05-10'].includes(day)) {
          const before = hash(s);
          for (const row of s.world.laliga2010.table) {
            const offer = game.germanOfferRecord(s, row.club);
            assert.equal(offer?.games, row.w + row.d + row.l, day + ' ' + row.club);
            assert.equal(offer.points, row.pts);
            stats.offers++;
          }
          assert.equal(hash(s), before);
        }
      }
      assert.equal(Object.keys(s.pairResults.laliga2010).length, 380);
      assert.equal(s.books.season.weeks, 56);
      const review = cm.finishSeason(s);
      checkTable(review);
      const closed = reopen(review.state, stats);
      assert.deepEqual(closed.pairResults.laliga2010, s.pairResults.laliga2010);
      const next = reopen(cm.startNextSeason(closed), stats);
      assert.equal(next.season, 2);
      assert.equal(next.italianDates, undefined);
      console.log('SPANISH TABLE', club, days.length, 'entries', review.summary.points, 'points');
      stats.seasons++;
    }
    assert.deepEqual([stats.seasons, stats.steps, stats.deadlines, stats.offers], [22, 1293, 2, 120]);
    console.log('SPANISH FIXTURES', JSON.stringify(stats));
  } finally {
    cm.restoreEngineRegistrations(initial);
    Date.now = now;
    Math.random = random;
  }
}
