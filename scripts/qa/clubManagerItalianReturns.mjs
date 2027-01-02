// node scripts/qa/clubManagerCareerContinuity.mjs --italian-returns
// Keep the actual 16-year run intact. Separate branches exercise a manager
// reaching the last four, without replacing any of the original results.
import assert from 'node:assert/strict';
import { checkItalianCupSeasons } from './clubManagerItalianCupSeasons.mjs';

export function checkItalianReturns({ game, storage, reopen, checkTable, hash, inspect }) {
  const { cm } = game;
  const log = { peakChars: 0, reloads: 0, branches: 0, jobs: 0, advances: 0, rejected: 0, scores: 0 };
  // Independent kickoff seeds for the last 16 and quarters. Play each
  // fixture once and fail on elimination. The main career keeps its results.
  const qualifying = new Map([
    [2011, { R16: 10, QF: 3 }],
    [2019, { R16: 26, QF: 17 }],
    [2021, { R16: 4, QF: 24 }],
    [2022, { R16: 41, QF: 93 }],
    [2025, { R16: 2, QF: 207 }],
  ]);
  const playYears = new Set(qualifying.keys());
  const raw = s => JSON.stringify(cm.trimCareer(s));
  const open = s => {
    const n = cm.loadCareer(raw(s));
    assert.ok(n, 'A valid Coppa save was lost');
    return n;
  };
  function read(s) {
    const stamp = c => hash([c.week, c.cupRound, c.cupDraw, c.cupBracket, c.domesticCupScorers,
      c.resultLog, c.live, c.table, c.pairResults, c.books]);
    const before = stamp(s);
    const next = reopen(s, log);
    assert.equal(stamp(next), before);
    assert.equal(next.italianCupReturns, 1);
    return next;
  }
  function reject(s, damage) {
    const copy = JSON.parse(raw(s));
    damage(copy);
    assert.equal(cm.loadCareer(JSON.stringify(copy)), null);
    log.rejected++;
  }
  const semi = s => s.cupBracket.find(t => t.round === 'SF' && t.mine);
  function takeJob(s) {
    const club = s.cupDraw.SF;
    const league = s.leagueOverrides.seriea2010.includes(club) ? 'seriea2010' : 'serieb2010';
    const offer = game.germanOfferRecord(s, club);
    const first = semi(s).leg1;
    const reverse = first.awayGoals + '-' + first.homeGoals;
    assert.ok(offer?.cup.includes(reverse + ' after the first leg'), offer?.cup);
    const job = { season: s.season, week: s.week, club, league, status: 'accepted', tier: 2, roll: 0,
      matchesLeft: 2 * (s.leagueOverrides[league].length - 1) - offer.games };
    const app = { ...s, jobHunt: { open: job, cooldowns: [], sentSeason: s.season, sent: 1, summerMove: null } };
    const before = hash(app);
    const moved = game.joinClubNow(app);
    assert.ok(moved, 'Appointment after leg one failed for ' + club);
    assert.equal(hash(app), before);
    const next = read(moved);
    const change = value => value.replaceAll(s.clubName, s.customClub.replacedClub);
    assert.equal(next.clubName, club);
    assert.equal(next.cupDraw.SF, change(s.clubName));
    assert.equal(next.cupRound, 'SF');
    assert.deepEqual(next.cupBracket, JSON.parse(change(JSON.stringify(s.cupBracket))).map(t =>
      ({ ...t, mine: t.home === club || t.away === club })));
    // The restored club name changes. The player's original roster key must not.
    const credits = structuredClone(s.domesticCupScorers);
    for (const row of credits.players) row[2] = change(row[2]);
    assert.deepEqual(next.domesticCupScorers, credits);
    assert.equal(next.table.find(t => t.club === club).pts, offer.points);
    for (const id of ['seriea2010', 'serieb2010']) {
      for (const [key, score] of Object.entries(s.pairResults[id])) {
        assert.deepEqual(next.pairResults[id][change(key)], score);
        log.scores++;
      }
    }
    const played = next.resultLog.filter(r => r.competition === 'cup' && r.comp.includes('first leg'));
    assert.equal(played.length, 1);
    assert.equal(played[0].score, reverse);
    assert.equal(played[0].home, false);
    assert.equal(next.calendar.filter((e, i) => i >= next.week && e.cupRound === 'SF').length, 1);
    log.jobs++;
    return next;
  }
  function advance(s, stop) {
    while (s.week < stop) {
      const result = cm.playNextEntry(s, { skipHalftime: true, noCoach: true, untilWeek: s.week + 1 });
      assert.equal(result.state.week, s.week + 1);
      s = result.state;
    }
    return read(s);
  }
  function play(s, year, leg) {
    const fixture = cm.fixtureFor(s, s.calendar[s.week]);
    assert.equal(fixture.opponent, s.cupDraw.SF);
    assert.equal(fixture.home, (semi(s).home === s.clubName) === (leg === 1));
    assert.equal(!!fixture.extraTime, leg === 2 && year !== 2019);
    const begin = () => {
      Math.random = game.keyedRng('coppa legs|' + year + '|' + leg + '|' + s.clubName);
      return open(s);
    };
    const quick = cm.playNextEntry(begin(), { skipHalftime: true, noCoach: true });
    const start = cm.playNextEntry(begin());
    const half = read(cm.markLiveMinute(start.state, 45, start.state.live.added.h1));
    const full = read(cm.markLiveMinute(cm.startSecondHalf(half), 90));
    assert.deepEqual(full.cupBracket, s.cupBracket);
    assert.deepEqual(full.domesticCupScorers, s.domesticCupScorers);
    if (leg === 1) {
      assert.equal(cm.livePenaltyEligible(full), false);
      assert.equal(cm.isExtraTimeDue(full), false);
    } else {
      const info = cm.secondLegContext(full, s.week, 0, 0);
      assert.equal(info.awayGoalsRule, year < 2022);
      if (year === 2019) assert.equal(cm.isExtraTimeDue(full), false);
    }
    const last = cm.isExtraTimeDue(full) ? read(cm.markLiveMinute(cm.startExtraTime(full), 105)) : full;
    const { state, report } = cm.resumeMatch(last, true);
    const next = read(state);
    assert.equal(next.domesticCupScorers.nights, 2 + leg);
    assert.deepEqual(next.table, s.table);
    assert.equal(report.tie.leg, leg);
    for (const key of ['homeGoals', 'awayGoals', 'myScorers', 'oppScorers', 'shootout', 'decidedBy', 'tie']) {
      assert.deepEqual(report[key], quick.report[key], key);
    }
    for (const key of ['cupDraw', 'cupBracket', 'domesticCupScorers']) assert.deepEqual(next[key], quick.state[key], key);
    const t = semi(next);
    if (leg === 1) {
      assert.ok(t.leg1 && !t.winner && !t.leg2 && !t.pens && !t.aet);
      assert.equal(next.cupRound, 'SF');
      assert.equal(next.books.season.weeks, s.books.season.weeks);
    } else {
      assert.deepEqual(t.leg1, semi(s).leg1);
      assert.equal(t.homeGoals, t.leg1.homeGoals + t.leg2.homeGoals);
      assert.equal(t.awayGoals, t.leg1.awayGoals + t.leg2.awayGoals);
      assert.equal(next.cupRound, t.winner === s.clubName ? 'F' : 'out');
      assert.equal(next.cupBracket.filter(item => item.round === 'F').length, 1);
      if (year === 2019) assert.ok(!t.aet);
      if (year >= 2022) assert.ok(!t.byAwayGoals);
      log.advances++;
    }
    inspect?.(year, s, half, next);
    return next;
  }
  function branch(original, year) {
    let s = read(original);
    const entrants = s.cupBracket.flatMap(t => [t.home, t.away]);
    assert.equal(new Set(entrants).size, 16);
    for (const id of ['seriea2010', 'serieb2010']) assert.ok(entrants.some(c => s.leagueOverrides[id].includes(c)));
    assert.ok(!s.italianReserveClubs?.some(c => entrants.includes(c)));
    const dates = game.entryDatesOf(s).map(game.isoDate);
    const indices = s.calendar.flatMap((e, i) => e.cupRound === 'SF' ? [i] : []);
    assert.equal(indices.length, 2);
    assert.ok(dates[indices[0]] < dates[indices[1]]);
    for (const round of ['R16', 'QF']) {
      s = advance(s, s.calendar.findIndex(e => e.cupRound === round));
      const seed = qualifying.get(year)[round];
      Math.random = game.keyedRng('reach|' + year + '|' + round + '|' + seed);
      const n = cm.playNextEntry(open(s), { skipHalftime: true, noCoach: true }).state;
      assert.notEqual(n.cupRound, 'out', year + ' ' + round);
      s = read(n);
    }
    s = advance(s, indices[0]);
    if (year === 2019) {
      const actual = game.entryDatesOf(s).map(game.isoDate);
      assert.deepEqual(indices.map(i => actual[i]), ['2020-02-12', '2020-06-13']);
      assert.equal(actual[s.calendar.findIndex(e => e.cupRound === 'F')], '2020-06-17');
      assert.ok(actual.every((date, i) => !i || date > actual[i - 1]));
      assert.ok(!actual.some(date => date > '2020-03-09' && date < '2020-06-12'));
    }
    const first = play(s, year, 1);
    reject(first, c => { delete c.italianCupReturns; });
    reject(first, c => { delete semi(c).leg1; });
    reject(first, c => { semi(c).winner = c.clubName; });
    reject(first, c => { c.domesticCupScorers.nights++; });
    reject(first, c => { c.calendar[indices[1]].cupLeg = 1; });
    reject(first, c => { c.cupBracket.find(t => t.round === 'SF' && !t.mine).home = c.clubName; });
    const second = advance(open(first), indices[1]);
    const end = play(second, year, 2);
    reject(end, c => { semi(c).leg2.homeGoals++; });
    reject(end, c => { semi(c).winner = 'Another club'; });
    const joined = takeJob(open(first));
    const incoming = advance(joined, joined.calendar.findIndex(e => e.cupLeg === 2));
    play(incoming, year, 2);
    log.branches++;
    console.log('RETURN', year, s.clubName, s.cupDraw.SF, cm.careerLeagueOf(joined).id, end.cupRound, log.scores);
  }
  function playNextEntry(s, opts) {
    const year = s.season + 2009;
    if (opts?.noCoach && playYears.has(year) && s.calendar[s.week]?.cupRound === 'R16') {
      playYears.delete(year);
      const saved = cm.engineRegistrations(), rng = Math.random, now = Date.now, before = hash(s);
      try {
        let time = Date.UTC(year, 7, 1);
        Date.now = () => time++;
        branch(open(s), year);
        assert.equal(hash(s), before);
      } finally {
        Math.random = rng;
        Date.now = now;
        cm.restoreEngineRegistrations(saved);
      }
    }
    return cm.playNextEntry(s, opts);
  }
  checkItalianCupSeasons({ game: { ...game, cm: { ...cm, playNextEntry } }, storage, reopen, checkTable, hash });
  assert.deepEqual([log.branches, log.jobs, log.advances, log.rejected], [5, 5, 10, 40]);
  console.log('ITALIAN RETURNS', JSON.stringify(log));
}
