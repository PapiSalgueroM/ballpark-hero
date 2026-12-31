// Run through clubManagerCareerContinuity.mjs --efl-summers.
// Protect the job so a relegation and the first fixture after it can both be checked.
import assert from 'node:assert/strict';
import { checkChampionshipDay } from './clubManagerEflOpenings.mjs';
import { historicalRules, latest } from './clubManagerEraContinuity.mjs';

// Keep the previous edition and earn the job through an actual application.
export function checkPromotedJob({ game, storage, reopen, seasonEnd, checkTable }) {
  const { cm } = game, log = { peakChars: 0, reloads: 0 };
  const save = s => reopen(s, log);
  const start = s => game.openTrainingYear(cm.beginLeagueCoachSeason({ ...s, worldRatingSeason: s.season }));
  const advance = s => {
    const result = seasonEnd(s);
    checkTable(result);
    return save(start(cm.startNextSeason(save(result.state))));
  };
  storage.clear();
  game.saveFence.release(cm.SAVE_KEY);
  const random = Math.random;
  Math.random = game.keyedRng('b164|oldApplications');
  let s = advance(save(game.turnOnNoSack(start(cm.startCareer('Arsenal', 'era2020',
    undefined, undefined, undefined, undefined, { ...latest, latestRosters: false, faCupClock: 1, roster2020: 2020103106 })))));
  for (let i = 0; i < 16 && s.week < 6; i++) {
    const turn = cm.playNextEntry(s, { skipHalftime: true });
    assert.ok(!turn.blocked);
    s = turn.state;
  }
  assert.equal(s.week, 6);
  s = save(cm.applyForJob(s, 'Millwall'));
  for (let i = 0; i < 10 && s.jobHunt.open.status !== 'accepted'; i++) {
    const turn = cm.playNextEntry(s, { skipHalftime: true });
    assert.ok(!turn.blocked);
    s = turn.state;
  }
  assert.equal(s.jobHunt.open.status, 'accepted');
  const j = save(game.joinClubNow(save(s)));
  assert.equal(j.clubName, 'Millwall');
  assert.deepEqual(j.eflSummer, s.eflSummer);
  assert.deepEqual(j.leagueOverrides, s.leagueOverrides);
  const next = advance(j);
  assert.equal(next.roster2020, s.roster2020);
  assert.equal(next.season, 3);
  assert.deepEqual(next.eflSummer.previous, s.eflSummer);
  Math.random = random;
  console.log('Promoted job', log);
}

export function checkEflSummers({ game, storage, reopen, hash }) {
  const { cm } = game;
  const rules = { ...historicalRules, historicalEnglishPyramid: 1, historicalEfl: 1, academyNameRules: 1,
    openingEnglishSeed: 143, playerDestinations: 1, deadlineHistory: 1, exactSaleBalance: 1, exactTransferCosts: 1 };
  const ids = ['premier2020', 'championship2020', 'leagueOne2020', 'leagueTwo2020', 'conference2020'];
  const kickOff = s => game.openTrainingYear(cm.beginLeagueCoachSeason({ ...s, worldRatingSeason: s.season }));
  const report = { peakChars: 0, reloads: 0, summers: 0, played: 0, finals: 0, rejected: 0, deductions: {} };
  const signature = s => hash([s.table, s.world, s.pairResults, s.calendar, s.eflSummer,
    s.leagueOverrides, s.eflPlayoffs, s.championshipPlayoffs, s.resultLog, s.squad.map(p => p.worldRosterKey)]);
  const saved = s => {
    const stamp = signature(s);
    const reloaded = reopen(s, report);
    assert.equal(signature(reloaded), stamp, s.clubName);
    return reloaded;
  };
  const reject = (s, damage) => {
    const copy = structuredClone(s);
    damage(copy);
    assert.ok(!cm.loadCareer(JSON.stringify(copy)), 'Accepted damaged ' + s.clubName + ' save');
    report.rejected++;
  };
  function playWeakSide(s) {
    for (let i = 0; i < 150 && s.week < s.calendar.length; i++) {
      checkChampionshipDay(game, s, report.deductions);
      const squad = cm.withUpcomingMatchAvailability(s).squad;
      s.xiIds = squad.filter(p => !p.injuryWeeks && !p.suspendedMatches)
        .sort((a, b) => a.rating - b.rating).slice(0, 11).map(p => p.id);
      const turn = cm.playNextEntry(s, { skipHalftime: true });
      assert.ok(!turn.blocked, turn.blocked);
      s = turn.state;
    }
    return s;
  }
  const snapshots = [];
  const standings = [];
  const united = [];
  const openings = [];
  const future = [];
  function playSummer(s) {
    const season = s.season;
    assert.ok(season >= 5);
    const current = ids.flatMap(id => s.leagueOverrides[id]);
    for (let day = 0; day < 150; day++) {
      const ruling = checkChampionshipDay(game, s, report.deductions);
      if (season === 5 && ruling?.penalty && !united.length) {
        const save = JSON.stringify(cm.trimCareer(s));
        assert.equal(signature(cm.loadCareer(save)), signature(s));
        united.push({ save, date: ruling.day, penalty: ruling.penalty,
          tables: { [ruling.league]: ruling.sorted.map(t => [t.club, t.pts]) } });
      }
      if (s.week === s.calendar.length) break;
      if (s.calendar[s.week]?.type === 'promotion') {
        s = saved(s);
        assert.equal(cm.historicEnglishChange(s), null);
        assert.equal(cm.startNextSeason(s), s);
      }
      const turn = cm.playNextEntry(s, { skipHalftime: true });
      assert.ok(!turn.blocked, turn.blocked);
      s = day % 8 ? turn.state : saved(turn.state);
    }
    s = saved(s);
    assert.equal(s.week, s.calendar.length);
    assert.equal(s.eflSummer.drawSeason, season);
    const next = cm.historicEnglishChange(s).fields;
    const all = ids.flatMap(id => next[id]);
    assert.equal(new Set(all).size, 116);
    const national = ids[4];
    const rows = cm.careerLeagueOf(s).id === national ? s.table : s.world[national].table;
    const order = cm.sortedWorldTable(s, national, rows).map(t => t.club);
    const bracket = s.eflPlayoffs.conference;
    assert.deepEqual(bracket.seeds, order.slice(1, 7));
    assert.equal(bracket.ties.length, 5);
    assert.ok(next.leagueTwo2020.includes(order[0]));
    assert.ok(next.leagueTwo2020.includes(bracket.ties.at(-1).winner));
    assert.deepEqual(current.filter(c => !all.includes(c)).sort(), order.slice(-4).sort());
    const promoted = all.filter(c => !current.includes(c));
    const free = c => !current.includes(c);
    if (season >= 7) {
      assert.equal(promoted.length, 4);
      assert.ok(promoted.every(c => next[national].includes(c)));
      const realigned = cm.historicEnglishChange(saved(s));
      assert.deepEqual(realigned.fields, next);
      const champ = s.championshipPlayoffs;
      const raw = cm.careerLeagueOf(s).id === ids[1] ? s.table : s.world[ids[1]].table;
      const table = cm.sortedWorldTable(s, ids[1], raw);
      assert.deepEqual(champ.seeds, table.slice(2, 8).map(t => t.club));
      assert.deepEqual(champ.ties.map(t => t.stage), ['eliminator', 'eliminator', 'semi', 'semi', 'final']);
      const [left, right] = champ.ties.slice(0, 2).map(t => t.winner)
        .sort((a, b) => champ.seeds.indexOf(b) - champ.seeds.indexOf(a));
      assert.equal(champ.ties[2].home, left);
      assert.equal(champ.ties[3].home, right);
      assert.ok(next.premier2020.includes(champ.ties.at(-1).winner));
      if (!future.length) {
        future.push({ save: JSON.stringify(cm.trimCareer(s)), date: game.isoDate(game.entryDatesOf(s).at(-1)),
          final: champ.ties.at(-1).winner, tables: { championship2020: table.map(t => [t.club, t.pts]) } });
      }
    } else assert.deepEqual(promoted.sort(), season === 6 ? ['Worthing', 'Hornchurch',
      ...['AFC Fylde', 'Kidderminster Harriers', 'South Shields', 'Macclesfield'].filter(free).slice(0, 2)].sort()
      : ['Brackley Town', 'Truro City',
      ['Scunthorpe United', 'Kidderminster Harriers', 'Chester'].find(free),
      ['Boreham Wood', 'Torquay United', 'Eastbourne Borough'].find(free)].sort());
    reject(s, bad => { delete bad.championshipPlayoffs; delete bad.eflPlayoffs; });
    reject(s, bad => { bad.eflPlayoffs.conference.seeds.pop(); });
    const review = saved(cm.finishSeason(s).state);
    const dropped = order.slice(-4).includes(s.clubName);
    assert.equal(cm.needsEnglishJob(review), dropped);
    const job = dropped ? review.pendingSummary.offers[0].club : undefined;
    if (dropped) assert.equal(cm.startNextSeason(review), review);
    s = saved(kickOff(cm.startNextSeason(review, job)));
    assert.equal(s.season, season + 1);
    for (const id of ids) assert.deepEqual(s.leagueOverrides[id], next[id]);
    for (let i = 0; i < season; i++) {
      reject(s, bad => {
        let summer = bad.eflSummer;
        for (let j = 0; j < i; j++) summer = summer.previous;
        summer.leagues[i % 4].goals[0]++;
      });
    }
    reject(s, bad => { bad.eflSummer.drawSeason = season; });
    if (season >= 7) {
      reject(s, bad => { bad.eflSummer.championship.ties[0].winner = null; });
      reject(s, bad => { bad.eflSummer.championship.ties[2].home = bad.eflSummer.championship.ties[3].home; });
      reject(s, bad => {
        const names = bad.leagueOverrides[national];
        names[names.indexOf(promoted[0])] = order.at(-1);
      });
    }
    if (season === 6) reject(s, bad => {
      if (bad.eflSummer.championship.southamptonDecision) delete bad.eflSummer.championship.southamptonDecision;
      else bad.eflSummer.championship.southamptonDecision = true;
    });
    reject(s, bad => { bad.eflSummer.playoffs.conference.ties.at(-1).winner = null; });
    checkChampionshipDay(game, s, report.deductions);
    for (let i = 0; i < 8 && !s.table.some(r => r.w + r.d + r.l); i++) {
      const turn = cm.playNextEntry(s, { skipHalftime: true });
      assert.ok(!turn.blocked, turn.blocked);
      s = turn.state;
    }
    s = saved(s);
    assert.ok(s.table.some(r => r.w + r.d + r.l));
    const opening = checkChampionshipDay(game, s, report.deductions);
    if (season === 6 && !openings.length) {
      const save = JSON.stringify(cm.trimCareer(s));
      assert.equal(signature(cm.loadCareer(save)), signature(s));
      openings.push({ save, date: opening.day, applied: opening.applied,
        tables: { championship2020: opening.sorted.map(t => [t.club, t.pts]) } });
    }
    console.log('Summer', season, s.clubName, promoted, bracket.ties.at(-1).winner);
    return s;
  }
  const random = Math.random, clock = Date.now;
  try {
    for (const [club, target, played, seed] of [
      ['Everton', 0, 0], ['Leicester City', 1, 0], ['Sheffield Wednesday', 1, 0], ['Reading', 1, 2],
      ['Derby County', 0, 3], ['Barnsley', 2, 0],
      ['Ipswich Town', 2, 2], ['Ipswich Town', 1, 3, 4], ['Accrington Stanley', 1, 0], ['AFC Wimbledon', 3, 0],
      ['Salford City', 2, 3], ['Newport County', 3, 3], ['Grimsby Town', 4, 0], ['Grimsby Town', 4, 0, 1],
    ]) {
      let tick = Date.UTC(2026, 7, 1);
      Date.now = () => tick++;
      Math.random = game.keyedRng('summer|' + club + (seed ? '|' + seed : ''));
      game.saveFence.release(cm.SAVE_KEY);
      storage.clear();
      const options = seed ? { ...rules, openingEnglishSeed: seed } : rules;
      let s = game.turnOnNoSack(kickOff(cm.startCareer(club, 'era2020', undefined, undefined, undefined, undefined, options)));
      const original = cm.careerLeagueOf(s);
      let broken = false;
      for (let i = 0; i < 180; i++) {
        const turn = cm.playNextEntry(s, { skipHalftime: true });
        assert.ok(!turn.blocked, turn.blocked);
        s = turn.state;
        if (s.championshipPlayoffs) {
          s = saved(s);
          const pending = s.calendar.slice(s.week).filter(e => e.type === 'promotion');
          if (pending.length === 1 && pending[0].round === 3 && target < ids.indexOf(original.id)) {
            const draw = original.id === 'leagueTwo2020' ? s.eflPlayoffs.two
              : original.id === 'leagueOne2020' ? s.eflPlayoffs.one : s.championshipPlayoffs;
            const final = draw.ties.at(-1);
            assert.ok(!final.winner);
            snapshots.push({ club, save: storage.get(cm.SAVE_KEY), home: final.home, away: final.away, target });
          }
          if (!broken) {
            reject(s, bad => { delete bad.eflPlayoffs.one; });
            reject(s, bad => { bad.eflPlayoffs.two.ties[0].home = 'Arsenal'; });
            reject(s, bad => { bad.eflPlayoffs.national.ties.pop(); });
            broken = true;
          }
          if (s.calendar.slice(s.week).some(e => e.type === 'promotion')) {
            assert.equal(cm.historicEnglishChange(s), null);
            assert.equal(cm.startNextSeason(s), s);
          }
        }
        if (turn.kind === 'seasonOver') break;
      }
      const logs = s.resultLog.filter(e => e.competition === 'promotion');
      assert.equal(logs.length, played, club);
      for (const log of logs) assert.ok(cm.promotionEntryLabel(s, s.calendar[log.week].round).startsWith(original.name));
      if (played === 3) {
        assert.equal(logs.at(-1).home, null);
        report.finals++;
      }
      report.played += played;
      const moves = cm.historicEnglishChange(s);
      assert.ok(moves?.fields[ids[target]].includes(club), club);
      for (const [i, draw] of [s.championshipPlayoffs, s.eflPlayoffs.one, s.eflPlayoffs.two].entries()) {
        assert.equal(draw.ties.length, 3);
        const [a, b, final] = draw.ties;
        assert.ok([a, b].every(t => t.leg1 && t.leg2 && t.winner));
        assert.deepEqual([final.home, final.away], [a.winner, b.winner]);
        assert.ok(moves.fields[ids[i]].includes(final.winner));
      }
      const expected = ids.indexOf(original.id);
      if (target !== expected) assert.equal(cm.seasonFate(s), target < expected ? 'up' : 'down');
      const review = cm.finishSeason(s);
      s = saved(review.state);
      const forecast = cm.summerForecastAssessment(s, review.summary.position, original);
      assert.ok(forecast.settled);
      assert.equal(forecast.division.id, ids[target]);
      s = saved(kickOff(cm.startNextSeason(s)));
      const dropStart = club === 'Grimsby Town' && !seed ? structuredClone(s) : null;
      assert.equal(s.season, 2);
      assert.equal(cm.careerLeagueOf(s).id, ids[target]);
      assert.ok(!s.championshipPlayoffs && !s.eflPlayoffs && s.eflSummer);
      assert.equal(new Set(ids.flatMap(id => s.leagueOverrides[id])).size, 115);
      assert.deepEqual(ids.map(id => s.leagueOverrides[id].length), [20, 24, 24, 24, 23]);
      for (const id of ids) assert.deepEqual(s.leagueOverrides[id], moves.fields[id]);
      reject(s, bad => { bad.eflSummer.leagues[3].goals[0]++; });
      reject(s, bad => { bad.eflSummer.playoffs.two.ties[2].winner = null; });
      reject(s, bad => {
        const a = bad.leagueOverrides.leagueOne2020, b = bad.leagueOverrides.leagueTwo2020;
        [a[0], b[0]] = [b[0], a[0]];
      });
      for (let i = 0; i < 8 && !s.table.some(t => t.w + t.d + t.l); i++) {
        const turn = cm.playNextEntry(s, { skipHalftime: true });
        assert.ok(!turn.blocked, turn.blocked);
        s = turn.state;
      }
      const next = saved(s);
      assert.ok(next.table.some(t => t.w + t.d + t.l));
      if (club === 'Grimsby Town' || club === 'Everton') {
        s = next;
        const id = ids[4];
        for (let day = 0; day < 120; day++) {
          if (s.eflPlayoffs) {
            s = saved(s);
            if (s.calendar[s.week]?.round === 3 && s.calendar[s.week]?.type === 'promotion') {
              const { home, away } = s.eflPlayoffs.conference.ties[4];
              snapshots.push({ club, save: storage.get(cm.SAVE_KEY), home, away, target: 3 });
            }
            if (s.calendar.slice(s.week).some(e => e.type === 'promotion')) {
              assert.equal(cm.historicEnglishChange(s), null);
              assert.equal(cm.startNextSeason(s), s);
              assert.doesNotMatch(cm.promotionEntryLabel(s, s.calendar[s.week].round), /leg/);
            }
          }
          checkChampionshipDay(game, s, report.deductions);
          const table = target === 4 ? s.table : s.world[id].table;
          const rows = cm.sortedWorldTable(s, id, table);
          const t = rows.find(r => r.club === 'Dover Athletic');
          assert.equal(t.pts, 3 * t.w + t.d - 12 - (t.financialRuling?.deduction ?? 0));
          assert.deepEqual(cm.sortedWorldTable(s, id, rows), rows);
          if (s.week === s.calendar.length) break;
          const turn = cm.playNextEntry(s, { skipHalftime: true });
          assert.ok(!turn.blocked, turn.blocked);
          s = day % 8 ? turn.state : saved(turn.state);
        }
        s = saved(s);
        assert.equal(s.week, s.calendar.length);
        const table = target === 4 ? s.table : s.world[id].table;
        assert.equal(table.length, 23);
        assert.ok(table.every(r => r.w + r.d + r.l === 44));
        const scores = Object.keys(s.pairResults[id]);
        assert.equal(scores.length, 506);
        reject(s, bad => { delete bad.pairResults[id][scores[0]]; });
        reject(s, bad => { delete bad.eflPlayoffs.conference; });
        reject(s, bad => { bad.eflPlayoffs.conference.ties[2].legs = 2; });
        const unfinished = structuredClone(s);
        unfinished.eflPlayoffs.conference.ties[4].winner = null;
        assert.equal(cm.startNextSeason(unfinished), unfinished);
        const draw = s.eflPlayoffs.conference;
        assert.equal(draw.ties.length, 5);
        assert.ok(draw.ties.every(t => t.winner && !t.leg1 && !t.leg2));
        const path = s.calendar.filter(e => e.type === 'promotion').map(e => e.round);
        const winner = draw.ties[4].winner;
        assert.deepEqual(path, seed ? [0, 2, 3] : []);
        if (seed) {
          assert.equal(winner, club);
          const logs = s.resultLog.filter(log => log.competition === 'promotion');
          assert.deepEqual(logs.map(log => log.home), [true, false, null]);
        }
        const destination = cm.historicEnglishChange(s).fields;
        assert.ok(destination.leagueTwo2020.includes(winner));
        const secondReview = saved(cm.finishSeason(s).state);
        s = saved(kickOff(cm.startNextSeason(secondReview)));
        assert.equal(s.season, 3);
        assert.equal(cm.careerLeagueOf(s).id, ids[seed ? 3 : target]);
        assert.equal(new Set(ids.flatMap(key => s.leagueOverrides[key])).size, 116);
        for (const key of ids) assert.deepEqual(s.leagueOverrides[key], destination[key]);
        reject(s, bad => { bad.eflSummer.previous.leagues[0].goals[0]++; });
        reject(s, bad => { bad.eflSummer.leagues[4].goals.pop(); });
        reject(s, bad => { bad.eflSummer.playoffs.conference.ties[4].winner = null; });
        for (let i = 0; i < 5; i++) {
          const turn = cm.playNextEntry(s, { skipHalftime: true });
          assert.ok(!turn.blocked, turn.blocked);
          s = turn.state;
        }
        s = saved(s);
        assert.ok(s.table.some(row => row.w + row.d + row.l));
        console.log('Second summer', club, winner, cm.careerLeagueOf(s).id, path);
        for (let day = 0; day < 150; day++) {
          checkChampionshipDay(game, s, report.deductions);
          if (s.week === s.calendar.length) break;
          const turn = cm.playNextEntry(s, { skipHalftime: true });
          assert.ok(!turn.blocked, turn.blocked);
          s = day % 8 ? turn.state : saved(turn.state);
        }
        s = saved(s);
        assert.equal(s.week, s.calendar.length);
        const third = cm.historicEnglishChange(s).fields;
        const national = cm.careerLeagueOf(s).id === id ? s.table : s.world[id].table;
        const leaving = cm.sortedWorldTable(s, id, national).slice(-4).map(t => t.club);
        assert.equal(Object.keys(s.pairResults[id]).length, 552);
        assert.equal(national.length, 24);
        assert.ok(national.every(r => r.w + r.d + r.l === 46));
        const clubs = ids.flatMap(k => third[k]);
        assert.equal(new Set(clubs).size, 116);
        assert.ok(leaving.every(c => !clubs.includes(c)));
        const arrivals = ['AFC Fylde', 'Ebbsfleet United', 'Kidderminster Harriers', 'Oxford City'];
        assert.ok(arrivals.every(c => third[id].includes(c)));
        const final = s.eflPlayoffs.conference.ties[4];
        assert.ok(third.leagueTwo2020.includes(final.winner));
        reject(s, bad => { delete bad.eflPlayoffs; delete bad.championshipPlayoffs; });
        const review = saved(cm.finishSeason(s).state);
        const down = leaving.includes(club);
        assert.equal(cm.needsEnglishJob(review), down);
        if (down) assert.equal(cm.startNextSeason(review), review);
        s = saved(kickOff(cm.startNextSeason(review, down ? review.pendingSummary.offers[0].club : undefined)));
        assert.equal(s.season, 4);
        for (const key of ids) assert.deepEqual(s.leagueOverrides[key], third[key]);
        reject(s, bad => { bad.eflSummer.previous.previous.leagues[3].goals[0]++; });
        reject(s, bad => { bad.eflSummer.previous.leagues[4].goals.pop(); });
        reject(s, bad => { bad.eflSummer.playoffs.conference.ties[4].winner = null; });
        reject(s, bad => { bad.leagueOverrides[id][0] = leaving[0]; });
        for (let i = 0; i < 8 && !s.table.some(r => r.w + r.d + r.l); i++) {
          const turn = cm.playNextEntry(s, { skipHalftime: true });
          assert.ok(!turn.blocked, turn.blocked);
          s = turn.state;
        }
        s = saved(s);
        assert.ok(s.table.some(r => r.w + r.d + r.l));
        console.log('Third summer', club, s.clubName, final.winner, leaving);
        for (let day = 0; day < 150; day++) {
          checkChampionshipDay(game, s, report.deductions);
          if (club === 'Grimsby Town' && !seed) {
            const date = game.isoDate(game.entryDatesOf(s)[s.week] ?? game.entryDatesOf(s).at(-1));
            const penalty = s.eflPlayoffs ? 8 : date >= '2024-02-26' ? 6 : date >= '2023-11-17' ? 10 : 0;
            if (penalty && !standings.some(entry => entry.penalty === penalty)) {
              const save = JSON.stringify(cm.trimCareer(s));
              const restored = cm.loadCareer(save);
              assert.equal(signature(restored), signature(s));
              const tables = {};
              for (const key of [ids[0], ids[2], ids[4]]) {
                const raw = cm.careerLeagueOf(s).id === key ? s.table : s.world[key].table;
                tables[key] = cm.sortedWorldTable(s, key, raw).map(t => [t.club, t.pts]);
              }
              standings.push({ save, date, penalty, tables, seeds: s.eflPlayoffs?.conference.seeds });
            }
          }
          if (s.week === s.calendar.length) break;
          if (s.calendar[s.week]?.type === 'promotion') {
            s = saved(s);
            assert.equal(cm.historicEnglishChange(s), null);
            assert.equal(cm.startNextSeason(s), s);
          }
          const turn = cm.playNextEntry(s, { skipHalftime: true });
          assert.ok(!turn.blocked, turn.blocked);
          s = day % 8 ? turn.state : saved(turn.state);
        }
        s = saved(s);
        assert.equal(s.week, s.calendar.length);
        const fourth = cm.historicEnglishChange(s).fields;
        const bracket = s.eflPlayoffs.conference;
        const ordered = cm.sortedWorldTable(s, id, cm.careerLeagueOf(s).id === id ? s.table : s.world[id].table);
        const eligible = ordered.slice(0, 7).map(t => t.club).filter(c => c !== 'Gateshead');
        assert.deepEqual(bracket.seeds, eligible.slice(1));
        assert.ok(fourth.leagueTwo2020.includes(eligible[0]));
        assert.ok(!bracket.seeds.includes('Gateshead'));
        if (bracket.seeds.length === 5) {
          assert.deepEqual(bracket.ties.map(t => t.stage), ['eliminator', 'semi', 'semi', 'final']);
          assert.equal(bracket.ties[2].away, bracket.seeds[2]);
        }
        if (club === 'Grimsby Town' && !seed) {
          assert.equal(bracket.seeds[0], club);
          assert.equal(s.calendar.filter(e => e.type === 'promotion')[0].round, 2);
        }
        assert.equal(bracket.ties.length, bracket.seeds.length - 1);
        assert.ok(fourth.leagueTwo2020.includes(bracket.ties.at(-1).winner));
        const current = ids.flatMap(k => s.leagueOverrides[k]);
        const promoted = ['Tamworth', 'Boston United', 'Braintree Town',
          current.includes('Yeovil Town') ? 'Chelmsford City' : 'Yeovil Town'];
        const all = ids.flatMap(k => fourth[k]);
        assert.equal(new Set(all).size, 116);
        assert.deepEqual(all.filter(c => !current.includes(c)).sort(), promoted.sort());
        assert.equal(current.filter(c => !all.includes(c)).length, 4);
        reject(s, bad => { delete bad.championshipPlayoffs; delete bad.eflPlayoffs; });
        reject(s, bad => { bad.eflPlayoffs.conference.seeds[0] = 'Gateshead'; });
        const fourthReview = saved(cm.finishSeason(s).state);
        const move = cm.needsEnglishJob(fourthReview) ? fourthReview.pendingSummary.offers[0].club : undefined;
        s = saved(kickOff(cm.startNextSeason(fourthReview, move)));
        assert.equal(s.season, 5);
        for (const key of ids) assert.deepEqual(s.leagueOverrides[key], fourth[key]);
        for (let depth = 0; depth < 4; depth++) {
          reject(s, bad => {
            let summer = bad.eflSummer;
            for (let j = 0; j < depth; j++) summer = summer.previous;
            summer.leagues[0].goals[0]++;
          });
        }
        reject(s, bad => { bad.eflSummer.playoffs.conference.ties.at(-1).winner = null; });
        for (let i = 0; i < 8 && !s.table.some(r => r.w + r.d + r.l); i++) {
          const turn = cm.playNextEntry(s, { skipHalftime: true });
          assert.ok(!turn.blocked, turn.blocked);
          s = turn.state;
        }
        s = saved(s);
        assert.ok(s.table.some(r => r.w + r.d + r.l));
        console.log('Fourth summer', club, s.clubName, bracket.seeds, promoted);
        const last = club === 'Everton' ? 12 : 8;
        while (s.season <= last) s = playSummer(s);
        assert.equal(s.season, last + 1);
      }
      if (dropStart) {
        Math.random = game.keyedRng('fifth|1');
        s = dropStart;
        s = playWeakSide(s);
        s = saved(s);
        assert.equal(cm.leaguePosition(s), 23);
        assert.equal(cm.seasonFate(s), 'down');
        const review = saved(cm.finishSeason(s).state);
        assert.ok(cm.needsEnglishJob(review));
        const jobs = review.pendingSummary.offers.map(o => o.club);
        assert.deepEqual(jobs, ['Gateshead', 'Maidstone United']);
        assert.equal(cm.startNextSeason(review), review);
        assert.equal(cm.startNextSeason(review, 'York City'), review);
        for (const job of jobs) {
          const taken = saved(kickOff(cm.startNextSeason(review, job)));
          assert.equal(taken.clubName, job);
          assert.equal(cm.careerLeagueOf(taken).id, ids[4]);
          assert.equal(taken.season, 3);
          assert.ok(!ids.some(id => taken.leagueOverrides[id].includes(club)));
          Math.random = game.keyedRng('drop23|0');
          s = taken;
          s = playWeakSide(s);
          assert.equal(cm.leaguePosition(s), 24);
          assert.equal(cm.seasonFate(s), 'down');
          const left = saved(cm.finishSeason(s).state);
          assert.ok(cm.needsEnglishJob(left));
          assert.equal(cm.startNextSeason(left, 'Oxford City'), left);
          const choices = left.pendingSummary.offers.map(o => o.club);
          assert.deepEqual(choices, ['AFC Fylde', 'Ebbsfleet United']);
          for (const other of choices) {
            const joined = saved(kickOff(cm.startNextSeason(left, other)));
            assert.equal(joined.season, 4);
            assert.equal(joined.clubName, other);
            assert.equal(cm.careerLeagueOf(joined).id, ids[4]);
            assert.ok(!ids.some(id => joined.leagueOverrides[id].includes(job)));
          }
        }
      }
      console.log('English summer', club, original.id, ids[target], played);
      report.summers++;
    }
    assert.equal(snapshots.filter(s => s.target < 3).length, 3);
    assert.equal(snapshots.length, 4);
    for (const stage of ['Derby County 0', 'Derby County 12', 'Derby County 21', 'Reading 0', 'Reading 6',
      '2023 Wigan Athletic 0', '2023 Wigan Athletic 3', '2023 Reading 0', '2023 Reading 6',
      '2023 Derby County 0', '2023 Gateshead 0', '2023 Gateshead 1',
      '2024 Everton 0', '2024 Everton 10', '2024 Everton 6', '2024 Everton 8',
      '2024 Reading 1', '2024 Reading 4', '2024 Reading 6', '2024 Southend United 0', '2024 Southend United 10']) {
      assert.ok(report.deductions[stage] > 0, stage);
    }
    console.log('English summers', JSON.stringify(report));
    assert.deepEqual(standings.map(s => s.penalty), [10, 6, 8]);
    assert.equal(united.length, 1);
    assert.equal(openings.length, 1);
    assert.equal(future.length, 1);
    return { key: cm.SAVE_KEY, snapshots, standings, united, openings, future };
  } finally {
    Date.now = clock;
    Math.random = random;
  }
}
