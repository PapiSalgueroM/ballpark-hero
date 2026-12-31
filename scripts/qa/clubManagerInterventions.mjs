// Run with clubManagerCareerContinuity.mjs --impossible. Keep the same
// opening, press answers, training policy and Fresh XI in all four runs.
import assert from 'node:assert/strict';
import { compareBoards } from './clubManagerHistoricBoard.mjs';

export function strategy({ cm, marketForMe }, key, sample) {
  const windows = new Set();
  return {
    recruit(s) {
      if (!sample.market || !s.transferWindow || windows.has(s.transferWindow)) return s;
      windows.add(s.transferWindow);
      sample.windows++;
      // One search per window. Rank affordable upgrades against the weakest
      // starter in the same position, then take the cheapest equal upgrade.
      const positions = new Map();
      for (const p of s.squad.filter(p => s.xiIds.includes(p.id))) {
        positions.set(p.position, Math.min(positions.get(p.position) ?? Infinity, p.rating));
      }
      const candidates = marketForMe(s, cm.marketForScreen(s))
        .filter(p => p.club !== s.clubName && p.rating > positions.get(p.position))
        .map(p => ({ p, fee: cm.listedTransferAsk(p), gain: p.rating - positions.get(p.position) }))
        .filter(c => c.fee <= s.budget)
        .filter(c => sample.ceiling === undefined || (Math.round(c.fee * 10) <= sample.ceiling - sample.spent
          && cm.wageBill(s) + cm.wageFor(c.p) <= cm.wageCapOf(s)))
        .sort((a, b) => b.gain - a.gain || a.fee - b.fee);
      const target = candidates.find(c => !cm.doorRefusal(s, c.p, 'buy'));
      if (!target) return s;
      const { p, fee } = target;
      const budget = s.budget;
      const signed = cm.buyPlayer(s, p);
      assert.ok(signed, key + ' refused an available signing ' + p.name);
      assert.equal(signed.budget, Math.round((budget - fee) * 10) / 10, key);
      assert.ok(signed.budget >= 0 && s.budget === budget, key);
      assert.equal(signed.squad.length, s.squad.length + 1, key);
      assert.equal(signed.squad.filter(x => x.name === p.name).length, 1, key);
      assert.equal(signed.seasonSignings.at(-1).fee, fee, key);
      if (sample.ceiling !== undefined) {
        sample.spent += Math.round(fee * 10);
        assert.ok(sample.spent <= sample.ceiling, key);
      }
      sample.signed++;
      return signed;
    },
    play(s) {
      if (!sample.interval) return cm.playNextEntry(s, { skipHalftime: true });
      const first = cm.playNextEntry(s);
      if (first.kind !== 'halftime') return first;
      assert.ok(!first.blocked && first.live && !first.live.penaltyCalls, key);
      const margin = first.live.myGoals - first.live.oppGoals;
      const mentality = margin < 0 ? 'attacking' : margin > 0 ? 'defensive' : 'balanced';
      const tone = margin < 0 ? 'rally' : 'calm';
      let second = cm.giveHalftimeTalk(first.state, tone);
      assert.equal(second.live.talk, tone, key);
      if (second.live.mentality !== mentality) {
        second = cm.setHalftimeMentality(second, mentality);
        assert.equal(second.live.mentality, mentality, key);
        sample.changes++;
      }
      sample.breaks++;
      // Hand the remaining substitutions to the same quick-sim coach.
      const turn = cm.playNextEntry(second, { skipHalftime: true });
      assert.ok(turn.report && !turn.state.live, key);
      return turn;
    },
    review(s, report, before) {
      const { confidence, confidenceDelta, home, away, homeGoals, awayGoals, won } = report;
      const clamp = n => Math.min(100, Math.max(0, n));
      const promise = before.press?.promised ? (won ? 2.5 : -4) : 0;
      const start = before.boardConfidence;
      const expected = clamp(clamp(start + confidenceDelta) + promise);
      assert.ok(Math.abs(confidence - expected) < 1e-7,
        JSON.stringify({ key, week: s.week, start, confidenceDelta, promise, expected, confidence }));
      const position = cm.sortedLeagueTable(s).findIndex(r => r.club === s.clubName) + 1;
      const target = s.boardObjectives.find(g => g.id === 'league')?.target;
      assert.ok(position > 0 && target > 0, key);
      const missed = cm.objectiveStatuses(s)
        .filter(g => ['behind', 'failed'].includes(g.status)).map(g => g.objective.id);
      assert.equal(missed.includes('league'), position > target, key);
      sample.reports++;
      if (s.sacked) {
        sample.lost.push(key);
        if (position > target) sample.outsideAtExit++;
        else if (sample.survival) {
          sample.safeExits.push({ key, week: s.week, position, target, missed, start, confidenceDelta, promise });
        }
      }
      console.log('Pressure', JSON.stringify({ key, week: s.week, home, away, homeGoals, awayGoals,
        start, confidenceDelta, promise, confidence, position, target, missed,
        overBudget: cm.wageBill(s) > cm.wageCapOf(s) }));
    },
  };
}

// Every opening has the same type of league target. Keep the three original
// survival clubs so the warning records can be compared match for match.
const relegation = [
  [2005, 'Duisburg', 'Arminia Bielefeld'],
  [2010, 'Lecce', 'Cesena'],
  [2015, 'Deportivo La Coruña', 'Las Palmas'],
  [2020, 'Dijon', 'Nîmes'],
];

export function checkSurvival(inputs) {
  for (const level of ['normal', 'hard', 'legend']) comparePlans(inputs, level, relegation);
}

export function checkInterventions(inputs) {
  comparePlans(inputs, 'legend');
}

function comparePlans(inputs, level, cohort) {
  for (const seed of ['board-check', 'second-opening', 'third-opening']) {
    const openings = new Map();
    for (const market of [false, true]) for (const interval of [false, true]) {
      const sample = { seed, active: true, market, interval, openings, reference: !market && !interval,
        warnings: 0, grades: 0, outside: 0, allOnTrack: 0, answers: 0, promises: 0, changed: 0, light: 0,
        windows: 0, signed: 0, breaks: 0, changes: 0, reports: 0, outsideAtExit: 0, lost: [] };
      sample.plan = (game, key) => strategy(game, key, sample);
      if (cohort) Object.assign(sample, { survival: true, level, safeExits: [] });
      const row = compareBoards(inputs, sample, [level], cohort)[level];
      if (cohort) assert.equal(sample.safeExits.length, row.fired - sample.outsideAtExit);
      assert.equal(openings.size, 8);
      assert.equal(sample.reports, sample.warnings + row.fired);
      assert.equal(sample.lost.length, row.fired);
      assert.ok(sample.answers && sample.changed && sample.grades >= sample.warnings, seed);
      if (market) assert.ok(sample.windows >= 8 && sample.signed > 0, seed);
      if (interval) {
        assert.equal(sample.breaks, row.matches);
        assert.ok(sample.changes, seed);
      }
      console.log(cohort ? 'Survival' : 'Decisions', JSON.stringify({ ...sample, openings: openings.size, ...row }));
    }
  }
}
