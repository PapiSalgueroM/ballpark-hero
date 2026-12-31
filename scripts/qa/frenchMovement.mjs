import assert from 'node:assert/strict';

export const opts = {
  historicalFrenchCalendar: 1, historicalFrenchPyramid: 1, historicalSpanishTable: 1, historicalGermanTier: 1,
  historicalGermanPyramid: 1, historicalGermanSeasons: 1, historicalMatchdayCover: 1, historicalAcademyIds: 1,
  historicalWorldScoring: 1, historicalEuropeanLists: 1, historicUclField: true, europeanSeasonRules: true,
  europeanAccess: 2, europeanKnockoutRules: 1, europeanVisitorScorers: 1, marketFit: true,
  inSeasonRatings: true, worldRatingTiming: true,
};

export async function movement(cm, reload) {
  const random = Math.random;
  try {
    const outcomes = new Set();
    const browser = process.argv.includes('--browser');
    const starts = [[2020, 'Dijon'], [2020, 'PSG'], [2020, 'Real Madrid'], [2015, 'Angers']];
    if (process.argv.includes('--long')) starts.push([2005, 'Nantes'], [2010, 'Bordeaux']);
    let clauses = 0;
    for (const [start, club] of starts) {
      Math.random = cm.keyedRng('France 2022|' + club);
      const a = 'ligue1' + start, b = 'ligue2' + start;
      const domestic = club !== 'Real Madrid';
      let s = cm.turnOnNoSack(cm.startCareer(club, 'era' + start, undefined, undefined, undefined, undefined, opts));
      let total = 0;
      for (let year = start; year <= 2024; year++) {
        s = reload(cm.openTrainingYear(cm.beginLeagueCoachSeason({ ...s, worldRatingSeason: s.season })));
        assert.equal(cm.worldYear(s), year);
        assert.equal(s.historicalFrenchPyramid, 1);
        const own = cm.careerLeagueOf(s).id;
        const clubs = s.leagueOverrides;
        let deal;
        if (year < 2022) assert.equal(clubs?.[b], undefined);
        else {
          assert.equal(clubs[a].length, year === 2022 ? 20 : 18);
          assert.equal(clubs[b].length, 20);
          assert.equal(new Set(Object.values(clubs).flat().map(cm.clubKeyOf)).size, year === 2022 ? 76 : 74);
          assert.equal(cm.applyTargets(s).some(t => t.leagueId === b), year > 2022);
          const bad = structuredClone(clubs);
          bad[b][0] = bad[a][0];
          assert.equal(cm.loadCareer(JSON.stringify({ ...s, leagueOverrides: bad })), null);
          const original = cm.frenchOpening(year === 2022 ? clubs[a] : cm.frenchOrder[start]);
          for (const c of [...clubs[a], ...clubs[b]].filter(n => !original.top.includes(n))) {
            const roster = cm.worldRosterFor(s, c);
            assert.ok(roster.length >= 16, c + ' roster ' + roster.length);
            assert.equal(new Set(roster.map(p => p.worldRosterKey)).size, roster.length, c);
            assert.ok(roster.every(p => p.g), c);
          }
          if (domestic) {
            assert.equal(s.calendar.filter(e => e.type === 'league').length, clubs[own].length * 2 - 2);
            const ask = s.boardObjectives.find(row => row.id === 'league');
            if (own === b) assert.doesNotMatch(ask.label, /relegation|playoff/i);
            if (own === a && ask.label.includes('relegation')) assert.equal(ask.target, 16);
          }
          if (own === a && year === 2022 && start === 2020 && process.argv.includes('--clauses')) {
            for (const player of s.squad.filter(p => !p.onLoan && p.age < 28)) {
              const signed = cm.renewContractWithRelegationTerms(s, player.id);
              if (!signed) continue;
              s = reload(signed);
              deal = s.squad.find(p => p.id === player.id);
              assert.ok(deal.relegationTerms);
              break;
            }
            assert.ok(deal, club + ' needs an eligible contract');
          }
        }
        for (const p of s.squad.filter(p => p.contractYears === 1 && !p.onLoan)) s = cm.renewContract(s, p.id) ?? s;
        let midway = false;
        while (s.week < s.calendar.length) {
          const d = cm.uclRegistrationDesk(s);
          if (d?.status === 'open' || d?.status === 'emergency') s = reload(cm.submitUclList(s, d.suggested));
          const prior = s.week;
          const result = cm.playNextEntry(s, { skipHalftime: true, noCoach: true });
          s = result.state;
          assert.ok(s.week > prior, 'Stalled in ' + year + ' week ' + prior + ' ' + result.blocked);
          if (year >= 2022 && !midway && s.week > s.calendar.length / 2) {
            s = reload(s);
            midway = true;
            if (browser && year < 2024) {
              // Browser startup and protocol IDs must not consume the match simulator's seeded draws.
              const stream = Math.random;
              Math.random = random;
              try {
                const { frenchSeasonBrowser } = await import('./frenchSeasonBrowser.mjs');
                await frenchSeasonBrowser(cm.SAVE_KEY, JSON.stringify(cm.trimCareer(s)), undefined, { own, year, a, b });
              } finally { Math.random = stream; }
              if (year === 2023) return;
            }
          }
        }
        s = reload(s);
        total += s.table.find(r => r.club === club).w + s.table.find(r => r.club === club).d + s.table.find(r => r.club === club).l;
        const table = id => own === id ? s.table : s.world[id].table;
        const sorted = id => cm.sortedWorldTable(s, id, table(id)).map(r => r.club);
        let next, promoted, relegated;
        if (year >= 2022) {
          for (const id of [a,b]) {
            const n = clubs[id].length;
            assert.ok(table(id).every(row => row.w + row.d + row.l === 2 * (n - 1)), id + ' incomplete');
            assert.equal(Object.keys(s.pairResults[id]).length, n * (n - 1), id);
            assert.equal(table(id).reduce((v, r) => v + r.gf - r.ga, 0), 0);
          }
          promoted = sorted(b).slice(0, 2);
          relegated = sorted(a).slice(16);
          next = [...sorted(a).slice(0, 16), ...promoted].sort();
          if (domestic) {
            const dest = next.includes(club) ? a : b;
            assert.equal(cm.seasonFate(s) === 'down', relegated.includes(club));
            assert.equal(cm.seasonFate(s) === 'up', promoted.includes(club));
            if (year === 2022) outcomes.add(dest === b ? 'down' : 'stay');
          }
          console.log(year, club, own, sorted(own).indexOf(club) + 1, 'down', relegated.join(', '), 'up', promoted.join(', '));
        }
        if (deal) assert.equal(cm.relegationRenewalLocked(s, deal), relegated.includes(club));
        const result = cm.finishSeason(s);
        const ended = reload(result.state);
        const survivors = ended.squad.filter(p => !p.onLoan && p.contractYears > 1 && p.age < 29);
        if (domestic && next) {
          assert.equal(cm.summerForecastAssessment(ended, result.summary.position, cm.careerLeagueOf(s)).division.id, next.includes(club) ? a : b);
        }
        s = reload(cm.startNextSeason(ended));
        assert.equal(cm.worldYear(s), year + 1);
        if (next) {
          assert.deepEqual([...s.leagueOverrides[a]].sort(), next);
          assert.ok(relegated.every(c => s.leagueOverrides[b].includes(c)));
          assert.equal(s.clubName, club);
          if (deal) {
            const p = s.squad.find(q => q.id === deal.id);
            const down = relegated.includes(club);
            assert.equal(p.wage, down ? deal.relegationTerms.relegatedWage : deal.wage);
            assert.equal(cm.activeRelegationExit(s, p), down ? deal.relegationTerms.exitFee : null);
            console.log(club, 'signed clause', down ? 'active' : 'inactive', 'summer wage', p.wage);
            clauses++;
          }
          assert.ok(survivors.length > 0);
          for (const p of survivors) {
            const kept = s.squad.find(q => q.id === p.id);
            assert.ok(kept, club + ' lost ' + p.name);
            assert.equal(kept.name, p.name);
            assert.equal(kept.contractYears, p.contractYears - 1, p.name);
          }
        }
      }
      console.log(club, 2025 - start, 'seasons', total, 'league games');
    }
    assert.deepEqual(outcomes, new Set(['stay', 'down']));
    if (process.argv.includes('--clauses')) assert.equal(clauses, 2);
  } finally { Math.random = random; }
}

// Play each edition under its own saved rules. No edits to the season,
// fixture list, results, budgets, transfer prices or contract counters.
export async function compare(cm, reload) {
  const random = Math.random;
  try {
    for (const [edition, count] of [['linked', 361], ['short', 369], ['original', 380]]) {
      const settings = { ...opts };
      if (edition !== 'linked') delete settings.historicalFrenchPyramid;
      if (edition === 'original') delete settings.historicalFrenchCalendar;
      Math.random = cm.keyedRng('Paris decade');
      let s = cm.turnOnNoSack(cm.startCareer('PSG', 'era2015', undefined, undefined, undefined, undefined, settings));
      const league = [];
      let signing;
      for (let year = 2015; year <= 2024; year++) {
        s = reload(cm.openTrainingYear(cm.beginLeagueCoachSeason({ ...s, worldRatingSeason: s.season })));
        assert.equal(cm.worldYear(s), year);
        assert.equal(cm.careerLeagueOf(s).id, 'ligue12015');
        const lower = s.leagueOverrides?.ligue22015;
        assert.equal(!!lower, edition === 'linked' && year >= 2022);
        if (lower && year === 2022) {
          const candidates = cm.buildMarket(s).filter(p => lower.includes(p.club) && p.generated && p.age < 25);
          assert.ok(candidates.length > 0);
          for (const player of candidates) {
            const bought = cm.buyPlayer(s, player);
            if (!bought) continue;
            s = reload(bought);
            const p = s.squad.find(q => q.name === player.name);
            assert.ok(p?.worldRosterKey);
            signing = { club: player.club, name: player.name, id: p.id, key: p.worldRosterKey, years: p.contractYears };
            break;
          }
          assert.ok(signing, 'No eligible signing from Ligue 2, squad size ' + s.squad.length);
        }
        if (signing) {
          const ours = s.squad.filter(q => q.name === signing.name);
          assert.equal(ours.length, 1);
          assert.equal(ours[0].id, signing.id);
          assert.equal(ours[0].worldRosterKey, signing.key);
          assert.equal(ours[0].contractYears, signing.years - (year - 2022));
          assert.ok(!cm.worldRosterFor(s, signing.club).some(q => q.worldRosterKey === signing.key));
          assert.ok(!cm.buildMarket(s).some(q => q.name === signing.name));
        }
        for (const p of s.squad.filter(p => p.contractYears === 1 && !p.onLoan)) s = cm.renewContract(s, p.id) ?? s;
        while (s.week < s.calendar.length) {
          const d = cm.uclRegistrationDesk(s);
          if (d?.status === 'open' || d?.status === 'emergency') s = reload(cm.submitUclList(s, d.suggested));
          const prior = s.week;
          const result = cm.playNextEntry(s, { skipHalftime: true, noCoach: true });
          s = result.state;
          assert.ok(s.week > prior, 'Stalled in ' + year + ' week ' + prior + ' ' + result.blocked);
        }
        s = reload(s);
        const { w, d, l } = s.table.find(row => row.club === 'PSG');
        league.push(w + d + l);
        assert.equal(w + d + l, year === 2019 && edition !== 'original' ? 27 : lower && year > 2022 ? 34 : 38);
        const ended = reload(cm.finishSeason(s).state);
        if (lower && year === 2022) {
          const broken = structuredClone(ended);
          delete broken.pairResults.ligue22015[Object.keys(broken.pairResults.ligue22015)[0]];
          const copy = JSON.stringify(broken);
          assert.ok(cm.startNextSeason(broken) === broken);
          assert.equal(JSON.stringify(broken), copy);
          assert.equal(cm.loadCareer(copy)?.season, ended.season);
        }
        if (lower && year === 2023) {
          // Branch the same summer to accept an available job at a modeled club.
          const stream = Math.random;
          Math.random = cm.keyedRng('Other job in France');
          const member = cm.sortedWorldTable(s, 'ligue22015', s.world.ligue22015.table).slice(2)
            .find(p => !cm.frenchOrder[2015].includes(p.club) && p.club !== signing.club).club;
          const job = reload(cm.startNextSeason(structuredClone(ended), member));
          assert.equal(job.clubName, member);
          assert.equal(cm.careerLeagueOf(job).id, 'ligue22015');
          assert.equal(job.calendar.filter(e => e.type === 'league').length, 38);
          assert.ok(job.squad.length >= 16);
          assert.equal(job.historicalFrenchPyramid, 1);
          console.log('New job after summer', member, job.squad.length, 'players');
          Math.random = stream;
        }
        s = reload(cm.startNextSeason(ended));
      }
      assert.equal(league.reduce((sum, n) => sum + n), count);
      console.log('PSG', edition, league.join(', '), count, 'matches', signing?.club ?? 'no purchase');
    }
  } finally { Math.random = random; }
}
