// Used by clubManagerCareerContinuity.mjs --opening-injuries and the FA Cup fixture test.
import assert from 'node:assert/strict';
import { historicalRules } from './clubManagerEraContinuity.mjs';

export function modernOpening(game, club) {
  const { cm } = game;
  const options = {
    ...historicalRules, historicalEnglishPyramid: 1, academyNameRules: 1, playerDestinations: 1,
    deadlineHistory: 1, exactSaleBalance: 1, exactTransferCosts: 1,
    opening2026Loans: true, opening2026Transfers: true,
    premierLeagueScoring: cm.PREMIER_LEAGUE_SCORING_2026_V1,
    premierLeagueAvailability: cm.PREMIER_LEAGUE_AVAILABILITY_2026_V1,
    premierLeagueRivalAvailability: cm.PREMIER_LEAGUE_RIVAL_AVAILABILITY_2026_V1,
    openingContractTerms: cm.OPENING_CONTRACT_EDITION, premierLeagueReserves: cm.PL_OPENING_RESERVES_2026,
  };
  const start = cm.startCareer(club, 'now', undefined, undefined, undefined, undefined, options);
  return game.turnOnNoSack(game.openTrainingYear(cm.beginLeagueCoachSeason({ ...start, worldRatingSeason: start.season })));
}

export function checkOpeningInjuries(game) {
  const { cm } = game;
  const clubs = cm.REAL_LEAGUES.find(l => l.id === 'premier').clubs;
  assert.equal(clubs.length, 20);
  const random = Math.random, now = Date.now;
  const peak = [];
  let injuries = 0, long = 0, extended = 0, matches = 0;
  try {
    for (let n = 0; n < 120; n++) {
      const club = clubs[n % clubs.length];
      let tick = Date.UTC(2026, 7, 1);
      Date.now = () => tick++;
      Math.random = game.keyedRng('dec25|' + n);
      let s = modernOpening(game, club), worst = 0, league = 0;
      const dated = new Map();
      for (let k = 0; k < 35 && league < 10; k++) {
        const p = cm.playNextEntry(s, { skipHalftime: true });
        s = p.state;
        if (p.kind !== 'match') continue;
        matches++;
        const unavailable = cm.withUpcomingMatchAvailability(s).squad.filter(q => q.injuryWeeks > 0);
        worst = Math.max(worst, unavailable.length);
        for (const q of s.squad) if (q.matchInjury) {
          const { injuredOn, days } = q.matchInjury;
          const key = q.id + ':' + injuredOn;
          if (dated.has(key)) {
            assert.equal(days, dated.get(key), 'existing diagnosis changed');
            continue;
          }
          dated.set(key, days);
          injuries++;
          if (days >= 90) long++;
          if (days >= 125) extended++;
        }
        if (s.resultLog.at(-1).competition === 'league') league++;
      }
      assert.equal(league, 10, club);
      peak[worst] = (peak[worst] ?? 0) + 1;
    }
    console.log(JSON.stringify({ openings: 120, peak, matches, injuries, long, extended }));
    // Before relief, 13 saves reached four, five reached five, 40 injuries
    // lasted 90+ days and 14 lasted 125+. Keep meaningful injury risk.
    assert.ok(peak.slice(4).reduce((a, b) => a + b, 0) <= 6, 'frequent early clusters');
    assert.ok(peak.length <= 6, 'six or more absences');
    assert.ok(injuries >= 300 && injuries <= 500, 'opening injury volume');
    assert.ok(long > 0 && long <= 20 && extended <= 8, 'opening long absences');
    if (process.argv.includes('--injury-history')) injuryHistory(game, 0, 360);
  } finally {
    Math.random = random;
    Date.now = now;
  }
}

// Keep the original 120-start comparisons separate. For --injury-history
// also count players hurt since opening day, today's absences and the next
// match's absences. A player hurt twice counts once in the first measure.
export function injuryHistory(game, start, end, { opening = modernOpening, extended = false, onMatch } = {}) {
  const { cm } = game;
  const clubs = cm.REAL_LEAGUES.find(l => l.id === 'premier').clubs;
  const ledger = s => s.squad.filter(p => p.injuryWeeks > 0 || p.matchInjury || p.majorInjury)
    .map(p => [p.id, p.injuryWeeks, p.matchInjury, p.majorInjury]);
  const preview = s => ledger(cm.withUpcomingMatchAvailability(s));
  const rounds = extended ? [3, 8, 10, 12, 24] : [3, 8, 10];
  const limit = rounds.at(-1);
  const periods = rounds.map(league => ({ league, ...(extended && { today: [], kickoff: [] }), hurt: [], out: [], next: [], long: 0, sixAndLong: 0 }));
  const add = (bins, n) => { while (bins.length <= n) bins.push(0); bins[n]++; };
  const random = Math.random, clock = Date.now;
  let reloads = 0;
  try {
    for (let n = start; n < end; n++) {
      let tick = Date.UTC(2026, 7, 1);
      Date.now = () => tick++;
      Math.random = game.keyedRng('dec25|' + n);
      let s = opening(game, clubs[n % clubs.length]);
      const hurt = new Set();
      let out = 0, next = 0, long = false, league = 0;
      for (let k = 0; k < (extended ? 72 : 35) && league < limit; k++) {
        const turn = cm.playNextEntry(s, { skipHalftime: true });
        assert.ok(!turn.blocked, turn.blocked);
        s = turn.state;
        if (turn.kind !== 'match') continue;
        const today = ledger(s), upcoming = preview(s);
        assert.deepEqual(ledger(s), today);
        assert.ok(upcoming.every(([id]) => today.some(p => p[0] === id)));
        for (const [id, , injury] of today) {
          hurt.add(id);
          if (injury?.days >= 125) long = true;
        }
        out = Math.max(out, today.length);
        next = Math.max(next, upcoming.length);
        onMatch?.(s, n, league, today, upcoming);
        if (s.resultLog.at(-1).competition !== 'league') continue;
        league++;
        const period = periods.find(p => p.league === league);
        if (!period) continue;
        if (extended) {
          add(period.today, today.length);
          add(period.kickoff, upcoming.length);
        }
        add(period.hurt, hurt.size);
        add(period.out, out);
        add(period.next, next);
        period.long += Number(long);
        period.sixAndLong += Number(hurt.size >= 6 && long);
        // Isolate any incidental draws during the parallel load.
        const draws = Math.random, now = tick;
        Math.random = game.keyedRng('injury-history|' + n + '|' + league);
        const saved = cm.loadCareer(JSON.stringify(s));
        Math.random = draws;
        tick = now;
        assert.ok(saved, 'Injury save refused');
        assert.deepEqual(ledger(saved), today);
        assert.deepEqual(preview(saved), upcoming);
        reloads++;
      }
      assert.equal(league, limit);
      if ((n + 1) % 60 === 0) console.log('Injury history', n + 1 - start, 'starts', JSON.stringify(periods));
    }
    assert.equal(reloads, periods.length * (end - start));
    for (const period of periods) for (const bins of [period.hurt, period.out, period.next, ...(extended ? [period.today, period.kickoff] : [])]) {
      assert.equal(bins.reduce((sum, n) => sum + n, 0), end - start);
    }
    const result = { openings: end - start, periods, reloads };
    console.log('Injury comparison', JSON.stringify(result));
    return result;
  } finally {
    Math.random = random;
    Date.now = clock;
  }
}
