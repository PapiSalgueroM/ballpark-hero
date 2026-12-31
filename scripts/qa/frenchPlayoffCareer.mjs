import assert from 'node:assert/strict';
import { opts } from './frenchMovement.mjs';

export async function barrage(cm, reload) {
  const random = Math.random;
  const jobBrowser = process.argv.includes('--switch-browser');
  const switching = jobBrowser || process.argv.includes('--appointments');
  let checks = 0;
  const german = process.argv.includes('--german');
  const focused = process.argv.includes('--fixtures');
  const browser = process.argv.includes('--playoff-browser');
  const long = process.argv.includes('--long');
  try {
    const starts = german ? [[2020, 'Bayern Munich']] : switching || focused || browser ? [[2020, 'Dijon']] : long ? [[2005, 'Nantes'], [2010, 'Bordeaux'], [2015, 'Angers']] :
      [[2020, 'Dijon'], [2020, 'PSG'], [2020, 'Real Madrid']];
    for (const [start, club] of starts) {
      Math.random = cm.keyedRng('France 2022|' + club);
      const a = 'ligue1' + start, b = 'ligue2' + start, c = 'national' + start;
      let s = cm.turnOnNoSack(cm.startCareer(club, 'era' + start, undefined, undefined, undefined, undefined,
        { ...opts, historicalFrenchPlayoffs: 1 }));
      let games = 0, dismissals = 0, firstLegs = 0, scenariosPlayed = 0;
      for (let year = start; year <= 2025; year++) {
        s = reload(cm.openTrainingYear(cm.beginLeagueCoachSeason({ ...s, worldRatingSeason: s.season })));
        assert.equal(cm.worldYear(s), year);
        assert.equal(s.historicalFrenchPlayoffs, 1);
        const own = cm.careerLeagueOf(s).id;
        const clubs = s.leagueOverrides;
        for (const p of s.squad.filter(p => p.contractYears === 1 && !p.onLoan)) s = cm.renewContract(s, p.id) ?? s;
        assert.equal(s.frenchPlayoffs, undefined);
        if (year >= 2024) {
          const stream = Math.random;
          Math.random = () => { throw new Error('Scouting a rival changed the career random stream'); };
          const seen = new Set();
          for (const team of [...clubs[a], ...clubs[b], ...clubs[c]]) {
            if (team === club) continue;
            const squad = cm.worldRosterFor(s, team);
            // The archive may only have part of a squad. Its matchday
            // cover is separate from the players available to buy.
            if (!cm.frenchOrder[start].includes(team)) assert.ok(squad.length >= 16, team + ' missing players');
            const match = cm.oppRosterFor(s, team);
            assert.ok(match.some(p => p.p === 'GK'), team + ' missing goalkeeper');
            assert.ok(new Set(match.filter(p => p.p !== 'GK').map(p => p.n)).size >= 10, team + ' missing outfield players');
            for (const p of squad) {
              assert.ok(p.worldRosterKey && !seen.has(p.worldRosterKey), team + ' repeated player ' + p.n);
              seen.add(p.worldRosterKey);
            }
          }
          Math.random = stream;
        }
        if (year >= 2024 && own === c) {
          const rest = s.calendar.filter(e => e.type === 'league' && !cm.careerRoundPairs(s, e.round).some(pair => pair.includes(club)));
          assert.equal(rest.length, 2);
          assert.equal(s.calendar.filter(e => e.type === 'league').length, 34);
        }
        while (s.week < s.calendar.length) {
          const d = cm.uclRegistrationDesk(s);
          if (d?.status === 'open' || d?.status === 'emergency') s = reload(cm.submitUclList(s, d.suggested));
          const prior = s.week;
          const entry = s.calendar[prior];
          if (switching && year === 2023 + checks && prior >= 19) {
            if (jobBrowser) {
              const { appointmentBrowser } = await import('./frenchAppointmentBrowser.mjs');
              await appointmentBrowser(cm, reload, s, random);
              return;
            }
            const { appointments } = await import('./frenchAppointments.mjs');
            appointments(cm, reload, s, year === 2023 ? [a,b] : [a,b,c]);
            if (++checks === 2) return;
          }
          if (german && year === 2023 && entry.type === 'league' && entry.round === 33) {
            let branch = ranking(cm, s, 16);
            while (branch.week < branch.calendar.length) {
              if (branch.calendar[branch.week].type === 'promotion') {
                const f = branch.frenchPlayoffs;
                assert.ok(f.barrage.winner);
                assert.match(cm.promotionEntryLabel(branch, branch.calendar[branch.week].round), /Bundesliga/);
              }
              branch = advance(cm, reload, branch);
            }
            const tie = branch.bundesligaPlayoff.tie;
            assert.equal(tie.home, club);
            const played = branch.resultLog.filter(e => e.competition === 'promotion');
            assert.deepEqual(played.map(e => e.opp), [tie.away, tie.away]);
            assert.deepEqual(played.map(e => e.home), [true, false]);
            assert.ok(branch.frenchPlayoffs.barrage.winner);
            const summer = reload(cm.startNextSeason(cm.finishSeason(branch).state));
            assert.equal(cm.careerLeagueOf(summer).id, tie.winner === club ? 'bundesliga2020' : 'zweite2020');
            assert.equal(summer.leagueOverrides[c].length, 17);
            console.log('Two German manager fixtures against', tie.away, 'and independent French winner', branch.frenchPlayoffs.barrage.winner);
            return;
          }
          if (focused && year === 2023 && entry.type === 'league' && entry.round === 37) {
            const stream = Math.random;
            try { await scenarios(cm, reload, s); } finally { Math.random = stream; }
            reload(s);
            scenariosPlayed++;
          }
          if (focused && year === 2024 && prior >= 12 && dismissals === 0) {
            const stream = Math.random;
            Math.random = cm.keyedRng('dismissal');
            try { changeJob(cm, reload, s, 'Martigues'); dismissals++; } finally { Math.random = stream; }
            reload(s);
          }
          if (s.calendar.slice(s.week).some(e => e.type === 'league')) assert.equal(s.frenchPlayoffs, undefined);
          const result = cm.playNextEntry(s, { skipHalftime: true, noCoach: true });
          s = result.state;
          assert.ok(s.week > prior, 'Stalled in ' + year + ' week ' + prior + ' ' + result.blocked);
          if (s.frenchPlayoffs || s.week === 17) s = reload(s);
          if (club === 'Dijon' && year === 2024 &&
            s.calendar.slice(prior, s.week).some(e => e.type === 'promotion' && e.round === 1)) {
            firstLegs++;
            const raw = JSON.stringify(cm.trimCareer(s));
            for (const alter of [
              t => delete t.frenchPlayoffs.barrage.leg1,
              t => t.frenchPlayoffs.barrage.leg1.homeGoals++,
              t => t.calendar.push({ type: 'promotion', round: 2 }),
              t => t.resultLog.find(r => r.competition === 'promotion').opp = 'Wrong club',
              t => t.frenchPlayoffs.first.winner = 'Wrong club',
              t => delete t.frenchPlayoffs,
              t => t.resultLog.push(t.resultLog.find(r => r.competition === 'promotion')),
            ]) {
              const changed = JSON.parse(raw);
              alter(changed);
              assert.equal(cm.loadCareer(JSON.stringify(changed)) === null, true);
            }
            if (focused) {
              const stream = Math.random;
              Math.random = cm.keyedRng('dismissal in playoff');
              try { changeJob(cm, reload, s, 'PSG'); dismissals++; } finally { Math.random = stream; }
            }
            s = reload(s);
            console.log('Dijon first leg preserved, seven invalid resumes rejected');
            if (browser) {
              Math.random = random;
              const { frenchSeasonBrowser } = await import('./frenchSeasonBrowser.mjs');
              await frenchSeasonBrowser(cm.SAVE_KEY, raw, undefined, { own, year, a, b, c });
              return;
            }
          }
        }
        s = reload(s);
        const table = id => own === id ? s.table : s.world[id].table;
        const sorted = id => cm.sortedWorldTable(s, id, table(id)).map(r => r.club);
        const rank = sorted(own).indexOf(club) + 1;
        const row = s.table.find(r => r.club === club);
        games += row.w + row.d + row.l;
        let next;
        if (year >= 2023) {
          const f = s.frenchPlayoffs;
          console.log(year, club, own, rank, f?.barrage?.winner, f?.national?.winner);
          assert.ok(f?.barrage?.winner);
          const ids = year > 2023 ? [a,b,c] : [a,b];
          for (const id of ids) {
            const n = clubs[id].length;
            assert.equal(n, id === c ? 17 : year === 2023 && id === b ? 20 : 18);
            assert.ok(table(id).every(r => r.w + r.d + r.l === 2 * (n - 1)), id + ' incomplete');
          }
          const top = sorted(a), lower = sorted(b);
          assert.deepEqual([f.first.home, f.first.away, f.second.home, f.second.away, f.barrage.home, f.topFlight],
            [lower[3], lower[4], lower[2], f.first.winner, f.second.winner, top[15]]);
          const winners = [top[15], f.barrage.home];
          const up = [...lower.slice(0,2), f.barrage.winner];
          const down = [...top.slice(16), ...winners.filter(t => !up.includes(t))];
          const nat = year > 2023 ? sorted(c) : [];
          if (nat.length) {
            assert.ok(f.national.winner);
            assert.deepEqual([f.national.home, f.national.away], [nat[2], lower[15]]);
          }
          const second = [...lower.slice(5,15), ...lower.slice(2,5).filter(t => t !== f.barrage.home), ...down,
            ...(nat.length ? [f.national.winner, ...nat.slice(0,2)] : [lower[15], 'Martigues', 'Red Star FC'])];
          next = [[...top.slice(0,15), ...up], second];
          if (nat.length) next.push([...nat.slice(3), ...lower.slice(16), ...[nat[2], lower[15]].filter(t => t !== f.national.winner)]);
        }
        const result = cm.finishSeason(s);
        const ended = reload(result.state);
        const survivors = ended.squad.filter(p => !p.onLoan && p.contractYears > 1 && p.age < 29);
        s = reload(cm.startNextSeason(ended));
        assert.equal(cm.worldYear(s), year + 1);
        if (next) {
          assert.equal(s.clubName, club);
          next.forEach((teams, i) => assert.deepEqual([...s.leagueOverrides[[a,b,c][i]]].sort(), teams.sort()));
          const field = [a,b,c].flatMap(id => s.leagueOverrides[id]);
          assert.equal(new Set(field.map(cm.clubKeyOf)).size, 53);
          if (own === a || own === b || own === c) {
            const league = cm.careerLeagueOf(s);
            assert.ok(league.clubs.includes(club));
            assert.equal(cm.summerForecastAssessment(ended, result.summary.position, cm.careerLeagueOf(ended)).division.id, league.id);
          }
          for (const p of survivors) {
            const kept = s.squad.find(q => q.id === p.id);
            assert.ok(kept, club + ' lost ' + p.name);
            assert.equal(kept.contractYears, p.contractYears - 1, p.name);
          }
        }
      }
      assert.equal(switching, false, 'Missing offers');
      assert.equal(german, false, 'Missed the German playoff checkpoint');
      assert.equal(browser, false, 'Missed the browser checkpoint');
      if (club === 'Dijon') assert.equal(firstLegs, 1);
      if (focused) {
        assert.equal(scenariosPlayed, 1);
        assert.equal(dismissals, 2);
      }
      console.log(club, 2026 - start, 'seasons', games, 'league games');
    }
  } finally { Math.random = random; }
}

function changeJob(cm, reload, original, club) {
  const fired = cm.enterWilderness({ ...original, sacked: true });
  fired.wilderness.offers = [{ club }];
  const before = JSON.stringify(fired);
  const next = cm.acceptWildernessJob(fired, club);
  assert.equal(JSON.stringify(fired) === before, true, 'Changed the dismissed save');
  assert.ok(next, 'Can’t take job at ' + club);
  const restored = reload(next);
  assert.equal(restored.clubName, club);
  assert.equal(restored.season, original.season + 1);
  assert.ok(cm.careerLeagueOf(restored).clubs.includes(club));
  assert.equal(restored.wilderness, null);
  console.log('Dismissal at week', original.week, 'resumed with', club, cm.careerLeagueOf(restored).id);
}

// Separate disposable copies force the difficult qualification cases. Rebuild
// every score and table row, then let the engine play the real final round.
function ranking(cm, original, place) {
  const s = structuredClone(original);
  const id = cm.careerLeagueOf(s).id;
  const teams = s.leagueClubs.filter(t => t !== s.clubName);
  teams.splice(place - 1, 0, s.clubName);
  const rows = teams.map(club => ({ club, w: 0, l: 0, d: 0, pts: 0, gf: 0, ga: 0 }));
  const results = {};
  for (let round = 0; round < s.calendar[s.week].round; round++) {
    for (const [home, away] of cm.careerRoundPairs(s, round)) {
      const i = teams.indexOf(home), j = teams.indexOf(away);
      const win = rows[Math.min(i,j)], lost = rows[Math.max(i,j)];
      win.w++;
      win.pts += 3;
      win.gf++;
      lost.l++;
      lost.ga++;
      results[home + '|' + away] = i < j ? [1,0] : [0,1];
    }
  }
  s.pairResults[id] = results;
  s.table = rows;
  return s;
}

function advance(cm, reload, s) {
  // A skipped cup or bye must not swallow the first playoff game.
  const next = cm.playNextEntry(s, { skipHalftime: true, noCoach: true, untilWeek: s.week + 1 });
  assert.ok(next.state.week > s.week, next.blocked);
  return reload(next.state);
}

async function scenarios(cm, reload, s) {
  assert.equal(cm.careerLeagueOf(s).id, 'ligue22020');
  for (const place of [4, 5, 18]) {
    Math.random = cm.keyedRng('last|' + place);
    const qualifiedStart = ranking(cm, s, place);
    let qualified = advance(cm, reload, qualifiedStart);
    while (qualified.week < qualified.calendar.length && qualified.calendar[qualified.week].type !== 'promotion') qualified = advance(cm, reload, qualified);
    assert.equal(cm.sortedWorldTable(qualified, 'ligue22020', qualified.table)[place - 1].club, s.clubName);
    if (place === 18) {
      let season = reload(cm.startNextSeason(cm.finishSeason(qualified).state));
      assert.equal(cm.careerLeagueOf(season).id, 'national2020');
      season = reload(cm.openTrainingYear(cm.beginLeagueCoachSeason({ ...season, worldRatingSeason: season.season })));
      let byes = 0;
      while (season.week < season.calendar.length) {
        const e = season.calendar[season.week];
        if (e.type === 'league') {
          if (!cm.careerRoundPairs(season, e.round).some(p => p.includes(s.clubName))) byes++;
          if (e.round === 33) season = ranking(cm, season, 3);
        }
        season = advance(cm, reload, season);
      }
      assert.equal(byes, 2);
      const f = season.frenchPlayoffs;
      assert.equal(f.national.home, s.clubName);
      assert.ok(f.barrage.winner && f.national.winner);
      assert.deepEqual(season.calendar.filter(e => e.type === 'promotion').map(e => e.round), [1,2]);
      const summer = reload(cm.startNextSeason(cm.finishSeason(season).state));
      assert.equal(cm.careerLeagueOf(summer).id, f.national.winner === s.clubName ? 'ligue22020' : 'national2020');
      console.log('National, two byes then two legs', f.national.winner);
      continue;
    }
    assert.equal(qualified.frenchPlayoffs.first.winner, null);
    const seen = new Set();
    for (let seed = 0; seed < 30 && seen.size < 3; seed++) {
      let branch = structuredClone(qualified);
      Math.random = cm.keyedRng('playoff|' + place + '|' + seed);
      while (branch.week < branch.calendar.length) branch = advance(cm, reload, branch);
      const f = branch.frenchPlayoffs;
      const rounds = branch.calendar.filter(e => e.type === 'promotion').map(e => e.round);
      assert.ok(f.barrage.winner);
      const win = f.first.winner === s.clubName;
      const final = f.second.winner === s.clubName;
      assert.deepEqual(rounds, final ? [4,5,1,2] : win ? [4,5] : [4]);
      if (!win) seen.add('out');
      if (final) seen.add('final');
      if (f.first.pens) {
        assert.equal(f.first.aet, undefined);
        seen.add('pens');
      }
    }
    assert.deepEqual(seen, new Set(['final', 'out', 'pens']));
    console.log('Ligue 2 place', place, [...seen]);
  }
}
