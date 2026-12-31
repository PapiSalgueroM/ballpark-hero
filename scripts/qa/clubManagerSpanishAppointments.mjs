// Run with clubManagerCareerContinuity.mjs --spanish-appointments.
// Use accepted offers to reach specific cup stages, independent of application odds.
import assert from 'node:assert/strict';
import { foundClub } from './clubManagerFoundingCup.mjs';

export function checkSpanishAppointments({ game, storage, reopen, checkTable }) {
  const { cm } = game;
  const initial = cm.engineRegistrations(), random = Math.random, now = Date.now;
  const stats = { reloads: 0, peakChars: 0, signings: 0 };
  const read = state => reopen(state, stats);
  const play = state => cm.playNextEntry(state, { skipHalftime: true }).state;
  try {
    for (const year of [2005, 2010, 2015, 2020]) {
      for (const custom of [false, true]) {
        cm.restoreEngineRegistrations(initial);
        game.saveFence.release(cm.SAVE_KEY);
        storage.clear();
        const id = 'laliga' + year, era = 'era' + year;
        Math.random = game.keyedRng('Spanish job|' + year + '|' + custom);
        let clock = Date.UTC(2026, 7, 1);
        Date.now = () => clock++;
        const start = custom
          ? foundClub(game, storage, game.CAREER_RULES, stats, era, 150, 'laliga').fresh
          : cm.startCareer('Barcelona', era, undefined, undefined, undefined, undefined, game.CAREER_RULES);
        const club = start.clubName;
        const replace = name => custom && name === club ? start.customClub.replacedClub : name;
        let s = read(game.openTrainingYear(cm.beginLeagueCoachSeason(game.turnOnNoSack(start))));
        assert.equal(s.historicalSpanishCalendar, 1);
        const phase = custom ? 'R16' : 'QF';
        while (s.week < s.calendar.length && !s.cupBracket.some(t => t.round === phase && t.winner)) s = play(s);
        s = read(s);
        const ties = s.cupBracket.filter(t => t.round === phase && t.winner);
        assert.equal(ties.length, custom ? 8 : 4);
        const kickedOut = year === 2005 || year === 2015;
        const target = ties.map(t => kickedOut ? (t.winner === t.home ? t.away : t.home) : t.winner)
          .find(name => name !== club);
        const offered = game.germanOfferRecord(s, target);
        const row = s.table.find(t => t.club === target);
        const games = row.w + row.d + row.l;
        assert.equal(offered?.league, 'La Liga');
        assert.equal(offered.games, games);
        assert.equal(offered.points, row.pts);
        assert.equal(offered.cup.startsWith('Out in the'), kickedOut);
        const open = { club: target, league: id, tier: 1, season: 1, week: s.week,
          matchesLeft: 38 - games, roll: 0, status: 'accepted' };
        const waiting = { ...s, jobHunt: { open, cooldowns: [], sentSeason: 1, sent: 1, summerMove: null } };
        const before = JSON.stringify(waiting);
        const next = game.joinClubNow(waiting);
        assert.equal(JSON.stringify(waiting), before);
        assert.ok(next, year + ' ' + target);
        let joined = read(next);
        assert.equal(joined.clubName, target);
        assert.equal(joined.customClub, undefined);
        assert.equal(joined.historicalSpanishCalendar, 1);
        assert.equal(joined.careerStats.played, s.careerStats.played);
        assert.deepEqual(joined.table, s.table.map(t => ({ ...t, club: replace(t.club) })));
        const scores = Object.fromEntries(Object.entries(s.pairResults[id]).map(([key, goals]) =>
          [key.split('|').map(replace).join('|'), goals]));
        assert.deepEqual(joined.pairResults[id], scores);
        assert.deepEqual(joined.cupBracket, s.cupBracket.map(t => ({
          ...t, home: replace(t.home), away: replace(t.away), winner: replace(t.winner),
          mine: t.home === target || t.away === target,
        })));
        assert.equal(joined.cupRound === 'out', kickedOut);
        for (let r = 0; r < 38; r++) {
          assert.deepEqual(cm.careerRoundPairs(joined, r), cm.careerRoundPairs(s, r).map(pair => pair.map(replace)));
        }
        while (joined.week < joined.calendar.length) {
          const date = joined.week;
          joined = play(joined);
          assert.ok(joined.week > date);
          if (joined.week % 9 === 0) joined = read(joined);
        }
        const final = read(joined);
        checkTable(cm.finishSeason(final));
        assert.equal(Object.keys(final.pairResults[id]).length, 380);
        for (const [key, goals] of Object.entries(scores)) assert.deepEqual(final.pairResults[id][key], goals);
        assert.equal(final.cupBracket.filter(t => t.winner).length, 15);
        if (kickedOut) assert.equal(final.cupExit, phase);
        console.log('TAKEOVER', year, custom ? 'custom' : 'standard', target, games, row.pts, offered.cup,
          Object.keys(scores).length, 'scores retained, 380 fixtures, 15 ties');
      }
    }
    console.log('APPOINTMENTS', JSON.stringify(stats));
  } finally {
    cm.restoreEngineRegistrations(initial);
    Date.now = now;
    Math.random = random;
  }
}

// Supply the same midseason offers that exposed a second La Liga draw.
// Keep every played result and player credit, including on a return trip.
export function checkSpanishArrivals(context) {
  checkArrivals(context, false);
}

export function checkItalianArrivals(context) {
  checkArrivals(context, true);
}

function checkArrivals({ game, storage, reopen, checkTable }, italy) {
  const club = italy ? 'AC Milan' : 'Real Madrid';
  const prefix = italy ? 'seriea' : 'laliga';
  const awayCup = italy ? 'italianAwayCup' : 'spanishAwayCup';
  const active = italy ? 'historicalItalianCalendar' : 'historicalSpanishCalendar';
  const background = italy ? 'historicalItalianWorld' : 'historicalSpanishWorld';
  const { cm } = game;
  const initial = cm.engineRegistrations(), random = Math.random, now = Date.now;
  const stats = { reloads: 0, peakChars: 0, scores: 0, players: 0, returns: 0 };
  const read = state => reopen(state, stats);
  const play = state => {
    const next = cm.playNextEntry(state, { skipHalftime: true }).state;
    assert.ok(next.week > state.week);
    return next;
  };
  function take(s, club, league) {
    const open = { club, league, tier: 1, season: 1, week: s.week, matchesLeft: 0, roll: 0, status: 'accepted' };
    const waiting = { ...s, jobHunt: { open, cooldowns: [], sentSeason: 1, sent: 1, summerMove: null } };
    const before = JSON.stringify(waiting);
    const joined = game.joinClubNow(waiting);
    assert.equal(JSON.stringify(waiting), before);
    assert.equal(joined?.clubName, club, s.startYear + ' ' + s.clubName + ' to ' + club);
    assert.equal(joined.careerStats.played, s.careerStats.played);
    return read(joined);
  }
  const credits = book => game.bookRows(book)
    .filter(r => r.goals || r.assists || r.cleanSheets)
    .map(r => [r.club, r.name, r.pos, r.gen, r.goals, r.assists, r.cleanSheets]).sort();
  function arrive(s, id, name) {
    const field = s.world[id], draw = s[awayCup];
    const offered = game.germanOfferRecord(s, name);
    const row = field.table.find(r => r.club === name);
    assert.equal(offered?.points, row.pts);
    assert.equal(offered.games, field.round);
    const before = credits(field.recordedBook);
    const joined = take(s, name, id);
    assert.equal(joined[active], 1);
    if (italy) {
      const clock = s.startYear === 2005 ? undefined : 1;
      assert.equal(s.italianCupClock, clock);
      assert.equal(joined.italianCupClock, clock);
    }
    assert.equal(joined[awayCup], undefined);
    assert.equal(joined.handover.played, field.round);
    assert.deepEqual(joined.pairResults, s.pairResults);
    assert.deepEqual(joined.table, field.table);
    assert.deepEqual(joined.cupBracket, draw.bracket.map(t => ({ ...t, mine: [t.home, t.away].includes(name) })));
    assert.deepEqual(joined.domesticCupScorers, draw.scorers);
    assert.deepEqual(credits(game.leavingLeagueBook(joined, id)), before);
    for (let r = 0; r < 38; r++) {
      assert.deepEqual(cm.careerRoundPairs(joined, r), cm.careerRoundPairs(s, r, field.fixtureClubs, id));
    }
    stats.players += before.length;
    return joined;
  }
  try {
    Date.now = () => 1786302500000;
    for (const year of [2005, 2010, 2015, 2020]) {
      for (const from of ['Arsenal', 'Bayern Munich', 'Lyon', italy ? 'Real Madrid' : 'AC Milan']) {
        cm.restoreEngineRegistrations(initial);
        game.saveFence.release(cm.SAVE_KEY);
        storage.clear();
        Math.random = game.keyedRng('abroad-' + from + year);
        const id = prefix + year;
        const start = cm.startCareer(from, 'era' + year, undefined, undefined, undefined, undefined, game.CAREER_RULES);
        assert.equal(start.clubName, from);
        assert.ok(start.leagueClubs.includes(from));
        assert.equal(cm.myLeagueMatchesLeft(start), cm.leagueRounds(start.leagueClubs.length));
        let state = game.openTrainingYear(cm.beginLeagueCoachSeason(start));
        while (state.week < 8) state = play(state);
        const foreign = read(state);
        const results = foreign.pairResults[id];
        assert.equal(Object.keys(results).length, foreign.world[id].round * 10);
        let joined = game.turnOnNoSack(arrive(foreign, id, club));
        stats.scores += Object.keys(results).length;
        const points = joined.table.find(r => r.club === club).pts;
        if (from === 'Arsenal') {
          while (!joined.cupBracket.some(t => t.round === 'QF' && t.winner)) joined = play(joined);
          const ties = joined.cupBracket.map(t => ({ ...t, mine: false }));
          const back = take(read(joined), 'Arsenal', 'premier' + year);
          assert.deepEqual(back[awayCup].bracket, ties);
          if (italy) assert.equal(back.italianCupClock, joined.italianCupClock);
          assert.deepEqual(back[awayCup].scorers, joined.domesticCupScorers);
          assert.deepEqual(back.pairResults[id], joined.pairResults[id]);
          const lost = ties.find(t => t.round === 'QF' && t.winner);
          const eliminated = lost.home === lost.winner ? lost.away : lost.home;
          const abroad = read(play(back));
          joined = arrive(abroad, id, eliminated);
          assert.equal(joined.cupRound, 'out');
          assert.equal(joined.cupExit, 'QF');
          stats.returns++;
        }
        while (joined.week < joined.calendar.length) {
          joined = play(joined);
          if (joined.week % 11 === 0) joined = read(joined);
        }
        const final = read(joined);
        const review = cm.finishSeason(final);
        checkTable(review);
        const next = read(cm.startNextSeason(read(review.state)));
        assert.equal(next.season, 2, 'Opening summer at ' + final.clubName + ' ' + year);
        assert.equal(next[active], undefined);
        assert.equal(next[background], undefined);
        assert.equal(next.italianCupClock, undefined);
        if (italy && year !== 2005) {
          assert.equal(final.italianCupClock, 1);
          const single = final.cupBracket.filter(t => t.round !== 'SF');
          assert.equal(single.length, 13);
          assert.ok(single.every(t => !t.pens || t.aet));
          console.log('COPPA', year, from, single.length, 'single ties,', single.filter(t => t.aet).length,
            'extra periods,', single.filter(t => t.pens).length, 'shootouts');
        }
        assert.equal(next[awayCup], undefined);
        assert.equal(Object.keys(final.pairResults[id]).length, 380);
        for (const [key, score] of Object.entries(results)) assert.deepEqual(final.pairResults[id][key], score);
        assert.equal(final.cupBracket.filter(t => t.winner).length, 15);
        if (from === 'Arsenal') assert.equal(final.cupExit, 'QF');
        console.log('ARRIVAL', year, from, Object.keys(results).length, 'scores retained at', club, points, 'points. Finished at', final.clubName);
      }
    }
    assert.equal(stats.scores, italy ? 1010 : 1030);
    assert.equal(stats.returns, 4);
    const founders = { reloads: 0, peakChars: 0, signings: 0 };
    for (const [year, top] of [[2005, 'premier'], [2010, italy ? 'laliga' : 'seriea'], [2015, 'ligue1'], [2020, 'bundesliga']]) {
      cm.restoreEngineRegistrations(initial);
      const league = top + year, id = prefix + year;
      const { fresh } = foundClub(game, storage, game.CAREER_RULES, founders, 'era' + year, 150, top);
      const original = fresh.customClub.replacedClub;
      let team = game.openTrainingYear(cm.beginLeagueCoachSeason(game.turnOnNoSack(fresh)));
      while (team.week < 12) team = play(team);
      const s = read(team);
      assert.equal(game.germanOfferRecord(s, club)?.restoredClub, original);
      const moved = take(s, club, id);
      assert.deepEqual(moved.table, s.world[id].table);
      assert.deepEqual(moved.pairResults[id], s.pairResults[id]);
      assert.equal(moved.customClub, undefined);
      const replace = name => name === s.clubName ? original : name;
      const rows = s.table.map(r => ({ ...r, club: replace(r.club) }));
      assert.deepEqual(moved.world[league].table, rows);
      const played = moved.world[league].round;
      const scores = Object.fromEntries(Object.entries(s.pairResults[league]).map(([key, goals]) =>
        [key.split('|').map(replace).join('|'), goals]));
      assert.equal(Object.keys(scores).length, rows.length * played / 2);
      assert.deepEqual(moved.pairResults[league], scores);
      assert.deepEqual(moved[awayCup], undefined);
      assert.deepEqual(moved.domesticCupScorers, s[awayCup].scorers);
      console.log('RESTORED', year, original, Object.keys(scores).length, 'previous results');
    }
    assert.equal(founders.signings, 60);
    console.log(italy ? 'ITALIAN ARRIVALS' : 'ARRIVALS', JSON.stringify(stats), founders.signings, 'custom signings');
  } finally {
    cm.restoreEngineRegistrations(initial);
    Math.random = random;
    Date.now = now;
  }
}
