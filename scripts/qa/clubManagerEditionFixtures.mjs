// Run clubManagerCareerContinuity.mjs --edition-fixtures.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// Decode raw opponents separately from the game. Test partial weekends
// and rearranged matches without trusting the simulator's round counter.
const names = {
  Alaves: 'Alavés', 'Athletic Bilbao': 'Athletic Club', 'Atletico Madrid': 'Atlético Madrid',
  Deportivo: 'Deportivo La Coruña', Malaga: 'Málaga', 'Real Valladolid': 'Valladolid', 'Real Zaragoza': 'Zaragoza',
};
function archive(year, spain) {
  const path = spain ? 'spanish' : 'italian';
  const raw = JSON.parse(readFileSync(new URL('../../src/data/' + path + 'CareerCalendar.json', import.meta.url), 'utf8'))[year];
  const clubs = raw.clubs.map(c => year === 2020 && c === 'Hellas Verona' ? 'Verona' : names[c] ?? c);
  const games = raw.rounds.flatMap(line => line.split(' ').map(t => ({
    home: clubs[t.charCodeAt(4) - 97], away: clubs[t.charCodeAt(5) - 97],
    day: (Number(t.slice(0, 2)) < 8 ? year + 1 : year) + '-' + t.slice(0, 2) + '-' + t.slice(2, 4),
  })));
  assert.equal(new Set(games.map(g => g.home + '|' + g.away)).size, 380);
  return games;
}

function checkField(game, state, day, id, fixtures, prior) {
  const results = state.pairResults?.[id] ?? {};
  const own = id.startsWith('laliga') ? state.historicalSpanishCalendar : state.historicalItalianCalendar;
  const table = own ? state.table : state.world[id].table;
  const rows = new Map(table.map(row => [row.club, { w: 0, d: 0, l: 0, gf: 0, ga: 0 }]));
  assert.equal(rows.size, 20);
  let count = 0;
  for (const game of fixtures) {
    const { home, away } = game;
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
    assert.deepEqual([row.w, row.d, row.l, row.gf, row.ga, row.pts], [w, d, l, gf, ga, 3 * w + d - (row.financialRuling?.deduction ?? 0)]);
  }
  if (count) {
    const book = own ? state.leagueBook : state.world[id].recordedBook;
    assert.ok(game.bookFits(book, own ? table.filter(r => r.club !== state.clubName) : table));
  }
}

export function checkEditionFixtures({ game, storage, reopen, checkTable, hash }) {
  const { cm } = game;
  const initial = cm.engineRegistrations(), now = Date.now, random = Math.random;
  const stats = { reloads: 0, peakChars: 0, seasons: 0, steps: 0, offers: 0, moves: 0, dismissals: 0 };
  const save = state => reopen(state, stats);
  try {
    for (const year of [2005, 2015, 2020]) {
      const spain = 'laliga' + year, italy = 'seriea' + year;
      const leagues = [spain, italy];
      const fixtures = { [spain]: archive(year, true), [italy]: archive(year, false) };
      function tables(s, day, prior) {
        for (const id of leagues) checkField(game, s, day, id, fixtures[id], prior?.[id]);
      }
      function step(s) {
        const day = game.isoDate(game.entryDatesOf(s)[s.week]);
        const next = save(cm.playNextEntry(s, { noCoach: true, skipHalftime: true, untilWeek: s.week + 1 }).state);
        assert.equal(next.week, s.week + 1);
        assert.equal(next.editionDates.resume.date, Number(day.replaceAll('-', '')));
        tables(next, day, s.pairResults);
        stats.steps++;
        return next;
      }
      function move(s, club, league, window) {
        const before = hash(s);
        const offer = game.germanOfferRecord(s, club);
        const open = { club, league, season: 1, week: s.week, matchesLeft: 1, roll: 0, tier: 1, status: 'accepted' };
        const joined = game.joinClubNow({ ...s, jobHunt: { open, sentSeason: 1, sent: 1, summerMove: null, cooldowns: [] } });
        assert.equal(joined?.clubName, club);
        const next = save(joined);
        assert.equal(next.transferWindow, window);
        assert.equal(next.handover.played, offer.games);
        assert.equal(next.table.find(r => r.club === club).pts, offer.points);
        assert.equal(next.editionDates.resume.date, s.editionDates.resume.date);
        for (const id of leagues) assert.deepEqual(next.pairResults?.[id] ?? {}, s.pairResults?.[id] ?? {});
        assert.equal(hash(s), before);
        stats.moves++;
        return next;
      }
      function finish(s) {
        while (s.week < s.calendar.length) s = step(s);
        const review = cm.finishSeason(s);
        checkTable(review);
        const end = save(review.state);
        tables(end, (year + 1) + '-06-30', s.pairResults);
        for (const [cup, nights] of [
          [end.italianAwayCup ?? { bracket: end.cupBracket, scorers: end.domesticCupScorers }, year === 2005 ? 8 : 5],
          [end.spanishAwayCup ?? { bracket: end.cupBracket, scorers: end.domesticCupScorers }, 4],
        ]) {
          assert.equal(cup.scorers.nights, nights);
          assert.ok(cup.bracket.find(t => t.round === 'F')?.winner);
        }
        const second = save(cm.startNextSeason(end));
        assert.equal(second.season, 2);
        assert.equal(second.editionDates, undefined);
        stats.seasons++;
        console.log('EDITION', year, s.clubName, s.week, 'entries, 760 scores');
      }
      for (const club of ['Chelsea', 'Bayern Munich', 'Lyon', 'QPR']) {
        game.saveFence.release(cm.SAVE_KEY);
        storage.clear();
        cm.restoreEngineRegistrations(initial);
        Date.now = () => Date.UTC(2026, 7, 1);
        Math.random = game.keyedRng('Start|' + club);
        const fresh = cm.startCareer(club, 'era' + year, undefined, undefined, undefined, undefined, game.CAREER_RULES);
        let s = save(game.turnOnNoSack(game.openTrainingYear(cm.beginLeagueCoachSeason(fresh))));
        assert.deepEqual(s.editionDates, { version: 1, year });
        if (club === 'QPR') assert.equal(s.calendar.filter(e => e.type === 'league').length, 46);
        while (s.week < s.calendar.length) {
          s = step(s);
          const day = s.editionDates.resume.date;
          if (club === 'Chelsea' && s.week === 3) {
            finish(move(s, 'Juventus', italy, 'summer'));
            finish(move(s, 'Valencia', spain, 'summer'));
          }
          if (day % 10000 < 124 || day % 10000 > 130 || s.calendar[s.week]?.type === 'promotion') continue;
          if (club === 'Chelsea' && game.isoDate(game.entryDatesOf(s)[s.week]).slice(5) > '01-30') {
            for (const id of leagues) {
              for (const row of s.world[id].table) {
                const offer = game.germanOfferRecord(s, row.club);
                assert.equal(offer?.games, row.w + row.d + row.l);
                assert.equal(offer.points, row.pts);
                stats.offers++;
              }
            }
            const valencia = move(s, 'Valencia', spain, 'january');
            move(valencia, 'Inter Milan', italy, 'january');
            const juve = move(s, 'Juventus', italy, 'january');
            move(juve, 'Real Madrid', spain, 'january');
            let out = save(cm.enterWilderness({ ...s, sacked: true }));
            tables(out, game.isoDate(game.entryDatesOf(s)[s.week - 1]), s.pairResults);
            for (let i = 0; i < 12 && !out.wilderness.offers.length; i++) out = cm.wildernessWeek(out);
            out = save(out);
            const before = hash(out);
            // The simulation between jobs is transient. Check the completed
            // tables, then save and reopen the actual new appointment.
            const closed = cm.finishAfterDismissal(out);
            tables(closed, (year + 1) + '-06-30', s.pairResults);
            const target = out.wilderness.offers[0].club;
            const hired = save(cm.acceptWildernessJob(out, target));
            assert.equal(hired.clubName, target);
            assert.equal(hired.season, 2);
            assert.equal(hired.editionDates, undefined);
            assert.equal(hash(out), before);
            stats.dismissals++;
          }
        }
        finish(s);
      }
    }
    assert.equal(stats.offers, 120);
    assert.equal(stats.moves, 18);
    assert.equal(stats.dismissals, 3);
    assert.equal(stats.seasons, 18);
    console.log('EDITION FIXTURES', JSON.stringify(stats));
  } finally {
    cm.restoreEngineRegistrations(initial);
    Date.now = now;
    Math.random = random;
    game.saveFence.release(cm.SAVE_KEY);
    storage.clear();
  }
}

// Start in the archived league itself. Include every club even when a
// postponed opener is played several months after the following round.
export function checkDirectFixtures({ game, storage, reopen, checkTable, hash }) {
  const { cm } = game;
  const initial = cm.engineRegistrations(), now = Date.now, random = Math.random;
  const stats = { reloads: 0, peakChars: 0, clubs: 0, matches: 0, seasons: 0, dates: 0, custom: 0, moves: 0 };
  const save = state => reopen(state, stats);
  try {
    for (const year of [2005, 2015, 2020]) {
      const spain = 'laliga' + year, italy = 'seriea' + year;
      const original = { [spain]: archive(year, true), [italy]: archive(year, false) };
      for (const id of [spain, italy]) {
        const clubs = [...new Set(original[id].map(g => g.home))];
        assert.equal(clubs.length, 20);
        const leader = id === spain ? 'Valencia' : 'Juventus';
        const custom = {
          leagueId: id, name: 'Park Borough', stadium: 'Park', budgetTier: 'mid', identity: 'balanced',
          crest: { shape: 0, pattern: 0, color1: '#123456', color2: '#aaaaaa', initials: 'PB' },
        };
        for (const club of [leader, custom.name, ...clubs.filter(c => c !== leader)]) {
          game.saveFence.release(cm.SAVE_KEY);
          storage.clear();
          cm.restoreEngineRegistrations(initial);
          Date.now = () => Date.UTC(2026, 7, 1);
          Math.random = game.keyedRng(['direct', year, id, club].join('|'));
          const spec = club === custom.name ? { ...custom, replacedClub: cm.customBoardPreview(custom, 'era' + year).replaced } : undefined;
          const fresh = cm.startCareer(club, 'era' + year, spec, undefined, undefined, undefined, game.CAREER_RULES);
          let s = save(game.turnOnNoSack(game.openTrainingYear(cm.beginLeagueCoachSeason(fresh))));
          assert.equal(s.clubName, club);
          assert.deepEqual(s.editionDates, { version: 1, year });
          assert.match(cm.careerFixtureCoverage(s).label, /original dates/);
          const alias = name => spec && name === spec.replacedClub ? club : name;
          const fixtures = original[id].map(g => ({ ...g, home: alias(g.home), away: alias(g.away) }));
          const other = id === spain ? italy : spain;
          const days = game.entryDatesOf(s).map(game.isoDate);
          assert.deepEqual(days, [...new Set(days)].sort());
          assert.ok(days.includes(year + (year === 2020 ? '-10-05' : '-08-31')));
          assert.ok(days.includes((year + 1) + (year === 2005 ? '-01-31' : '-02-01')));
          const calendar = s.calendar;
          const rounds = new Set();
          for (const [i, e] of calendar.entries()) {
            if (e.type !== 'league') continue;
            const expected = fixtures.slice(e.round * 10, e.round * 10 + 10).find(g => g.home === club || g.away === club);
            const fx = cm.fixtureFor(s, e);
            assert.equal(days[i], expected.day, club + ' round ' + (e.round + 1));
            assert.equal(fx.home, expected.home === club);
            assert.equal(fx.opponent, fx.home ? expected.away : expected.home);
            rounds.add(e.round);
            stats.matches++;
          }
          assert.equal(rounds.size, 38);
          const first = calendar.findIndex(e => e.type === 'league');
          const full = club === leader || !!spec;
          while (s.week < (full ? calendar.length : first + 1)) {
            const week = s.week, day = days[week], prior = s.pairResults;
            s = save(cm.playNextEntry(s, { noCoach: true, skipHalftime: true, untilWeek: week + 1 }).state);
            assert.equal(s.week, week + 1);
            assert.equal(s.editionDates.resume.date, Number(day.replaceAll('-', '')));
            checkField(game, s, day, id, fixtures, prior?.[id]);
            checkField(game, s, day, other, original[other], prior?.[other]);
            stats.dates++;
            if (!full || s.week !== 13) continue;
            const before = hash(s);
            for (const league of [id, other]) {
              const target = league === spain ? 'Real Madrid' : 'AC Milan';
              const offer = game.germanOfferRecord(s, target);
              assert.ok(offer, id + ' ' + club + ' to ' + target);
              const open = { club: target, league, season: 1, week: s.week, matchesLeft: 1, roll: 0, tier: 1, status: 'accepted' };
              const joined = game.joinClubNow({ ...s, jobHunt: { open, sentSeason: 1, sent: 1, summerMove: null, cooldowns: [] } });
              assert.equal(joined?.clubName, target);
              const next = save(joined);
              assert.equal(next.customClub, undefined);
              assert.equal(next.editionDates.resume.date, s.editionDates.resume.date);
              assert.equal(next.handover.played, offer.games);
              for (const field of [id, other]) {
                const oldScores = Object.fromEntries(Object.entries(s.pairResults[field]).map(([key, score]) =>
                  [spec ? key.replace(club, spec.replacedClub) : key, score]));
                checkField(game, next, day, field, original[field], oldScores);
              }
              assert.equal(hash(s), before);
              stats.moves++;
            }
          }
          if (spec) stats.custom++;
          else stats.clubs++;
          if (!full) continue;
          const review = cm.finishSeason(s);
          checkTable(review);
          const end = save(review.state);
          checkField(game, end, (year + 1) + '-06-30', id, fixtures, s.pairResults[id]);
          checkField(game, end, (year + 1) + '-06-30', other, original[other], s.pairResults[other]);
          const awayCup = id === spain ? end.italianAwayCup : end.spanishAwayCup;
          for (const bracket of [end.cupBracket, awayCup.bracket]) assert.ok(bracket.find(t => t.round === 'F')?.winner);
          const second = save(cm.startNextSeason(end));
          assert.equal(second.season, 2);
          assert.equal(second.editionDates, undefined);
          stats.seasons++;
          console.log('HOME', id, club, days[first], days.length, 'entries, two cups, 760 matches');
        }
      }
    }
    assert.equal(stats.clubs, 120);
    assert.equal(stats.matches, 4788);
    assert.equal(stats.moves, 24);
    assert.equal(stats.seasons, 12);
    assert.equal(stats.custom, 6);
    console.log('HOME FIXTURES', JSON.stringify(stats));
  } finally {
    cm.restoreEngineRegistrations(initial);
    Date.now = now;
    Math.random = random;
    game.saveFence.release(cm.SAVE_KEY);
    storage.clear();
  }
}
