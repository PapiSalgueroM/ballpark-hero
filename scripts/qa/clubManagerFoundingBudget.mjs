// Check a tight custom budget in each opening formation, then use the real
// transfer engine for each signing, refund and save. No external data needed.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { build } from 'esbuild';
import { rejoin } from './clubManagerFoundingJobs.mjs';
import { compareFoundingRotation } from './clubManagerFoundingRotation.mjs';

const { outputFiles } = await build({
  stdin: { resolveDir: process.cwd(), contents: `
    export * from './src/lib/clubManager';
    export { openFoundingMarket } from './src/lib/clubManagerFoundingMarket';
    export { foundingBudgetPlan } from './src/lib/clubManagerFoundingBudget';
    export { worldRosterView } from './src/lib/clubManagerWorldRoster';
    export { ensureAllEraRosters } from './src/lib/clubManagerEras';
    export { keyedRng } from './src/lib/keyedRng';
    export { openTrainingYear } from './src/lib/clubManagerTrainingHistory';
    export { postsScore, turnOnNoSack, boardMaySack } from './src/lib/clubManagerStart';
  ` },
  platform: 'node', format: 'esm', bundle: true, write: false, logLevel: 'error',
});
const cm = await import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64'));
await cm.ensureAllEraRosters();
let now = Date.UTC(2026, 7, 1);
Date.now = () => now++;
const cases = new Map();
let count = 0;
const current = process.argv.includes('--current-leagues');
const summer = process.argv.includes('--summer');
const alternate = process.argv.includes('--alternate-order');
// --summer --continuity follows English and Italian starts in each era and the modern K League.
const board = process.argv.includes('--board');
const rotation = process.argv.includes('--rotation');
const rotations = [];
assert.ok(!rotation || summer, 'Use --summer with --rotation');
const results = [];
const jobs = process.argv.includes('--jobs');
const dismissals = [];
assert.ok(!jobs || board, 'Use --summer --board with --jobs');
// Keep the original ten careers in exactly the same order. Extra summers
// consume mock clock ticks and process-local IDs even when the RNG is reset.
const fullContinuity = process.argv.includes('--full-continuity');
const extra = process.argv.includes('--extra-continuity');
const continuity = fullContinuity || extra || process.argv.includes('--continuity');
const originalSample = leagueId => /^(premier|seriea|kleague1)/.test(leagueId);
const completedClubs = new Set();
assert.ok(!board || (summer && !continuity), 'Use --summer with --board');
assert.ok(!continuity || summer, 'Use --summer with --continuity');
assert.ok([current, summer, alternate].filter(Boolean).length <= 1, 'Choose one check per run');
const styles = summer ? ['balanced'] : Object.keys(cm.CLUB_IDENTITIES);
const active = cm.startLeaguesFor().filter(l => !cm.isScopedStartLeague(l.id)).map(l => l.id);
assert.equal(active.length, 28);
for (const year of current ? [2026] : [2005, 2010, 2015, 2020, 2026]) {
  const era = year === 2026 ? 'now' : 'era' + year;
  const modern = current ? active : summer || alternate ? ['premier', 'kleague1'] : ['premier'];
  const leagues = era === 'now' ? modern : cm.eraLeaguesFor(era)
    .filter(l => !alternate || l.clubs.includes('Arsenal') || l.id === 'ligue12015').map(l => l.id);
  for (const leagueId of leagues) for (const identity of styles) {
    if (extra && originalSample(leagueId)) continue;
    const previous = cm.engineRegistrations();
    const club = {
      name: 'Rowan Borough', stadium: 'Rowan Park', leagueId, identity, budgetTier: 'mid',
      crest: { shape: 0, pattern: 0, color1: '#123456', color2: '#ffffff', initials: 'RB' },
    };
    const { replaced } = cm.customBoardPreview(club, era);
    function open(funds) {
      Math.random = cm.keyedRng('founding-market|' + year);
      const draft = cm.openFoundingMarket({ ...club, replacedClub: replaced }, era, funds, undefined, {
        latestRosters: true, inSeasonRatings: true, worldRatingTiming: true, europeanSeasonRules: true,
        championshipPlayoffs: true, bundesligaPlayoff: true, frenchPlayoffs: true, spanishPlayoffs: true,
        exactSaleBalance: 1, deadlineHistory: 1, academyNameRules: 1,
      });
      assert.ok(draft && draft.finish() === null);
      return draft;
    }
    const first = open(8);
    const plan = cm.foundingBudgetPlan(first);
    assert.ok(plan);
    assert.equal(plan.picks.length, 15);
    const funds = Math.ceil(plan.fee);
    assert.equal(plan.fits, funds <= 8);
    if (funds === 10) assert.equal(cm.foundingBudgetPlan(open(9)).fits, false);
    if (leagueId === 'kleague1') {
      assert.ok(funds > 8);
      assert.equal(plan.picks.filter(p => p.foreign).length, 5);
      assert.equal(plan.picks.filter(p => !p.foreign).length, 10);
      assert.equal(cm.foundingBudgetPlan(open(funds - 1)).fits, false);
    }
    const base = funds === 8 ? first : open(funds);
    let draft = base;
    for (let i = 0; i < 15; i++) {
      const next = cm.foundingBudgetPlan(draft);
      assert.ok(next?.fits, [year, leagueId, identity, i].join(' '));
      assert.equal(next.picks.length, 15 - i);
      assert.ok(next.fee <= draft.budget && next.wages <= draft.wageCap);
      const player = !alternate ? next.picks[0]
        : i % 2 === 0 ? next.picks.at(-1) : next.picks[Math.floor(next.picks.length / 2)];
      assert.equal(draft.refusal(player), null);
      draft = draft.sign(player);
      assert.ok(draft);
      if (i === 1) {
        const refunded = draft.remove(player);
        assert.ok(refunded);
        assert.equal(Math.round((draft.budget + player.fee) * 100), Math.round(refunded.budget * 100));
        assert.equal(refunded.wages, draft.wages - player.wage);
        assert.equal(cm.foundingBudgetPlan(refunded).fits, true);
        draft = refunded.sign(player);
        assert.ok(draft);
      }
    }
    assert.equal(draft.ready, true);
    assert.equal(cm.foundingBudgetPlan(draft), null);
    assert.deepEqual(cm.engineRegistrations(), previous);
    assert.equal(Math.round((funds - draft.budget) * 100), Math.round(plan.fee * 100));
    const team = draft.finish();
    const state = cm.openTrainingYear(cm.beginLeagueCoachSeason({ ...team, worldRatingSeason: team.season }));
    const saved = cm.loadCareer(JSON.stringify(cm.trimCareer(state)));
    assert.ok(saved);
    assert.equal(saved.budget, draft.budget);
    assert.equal(cm.wageBill(saved), draft.wages);
    assert.equal(saved.squad.length, 15);
    assert.equal(saved.squad.every(p => !p.generated), true);
    assert.equal(new Set(saved.xiIds).size, 11);
    assert.ok(saved.xiIds.every(id => saved.squad.some(p => p.id === id)));
    assert.equal(cm.postsScore(saved), false);
    if (leagueId === 'kleague1') {
      assert.deepEqual(cm.foreignRosterSlots(saved), { home: 'South Korea', used: 5, limit: 5 });
      assert.equal(saved.squad.filter(p => cm.shownNation('now', p) === 'Korea, South').length, 10);
      assert.equal(cm.foreignRegistrationRefusal(saved, { name: 'Guest', nation: 'Brazil' })?.includes('slots are full'), true);
    }
    if (rotation) rotations.push(compareFoundingRotation(cm, saved, year, leagueId));
    if (summer) checkSummer(saved, draft, year, leagueId);
    if (board && /^(premier|seriea|kleague1)/.test(leagueId)) {
      for (const budget of [funds, 650, 1000]) {
        cm.restoreEngineRegistrations(previous);
        results.push(checkBoard(open(budget), year, leagueId));
      }
    }
    cm.restoreEngineRegistrations(previous);
    count++;
    cases.set(funds, (cases.get(funds) ?? 0) + 1);
    console.log(year, leagueId, identity, funds, plan.fee.toFixed(2), 'remaining', draft.budget, 'wages', draft.wages, 'of', draft.wageCap, 'players', draft.players.length, 'ready');
  }
}
assert.equal(count, extra ? 12 : summer ? 22 : alternate ? 77 : current ? 308 : 231);
if (continuity) assert.equal(completedClubs.size, extra ? 12 : 10);
if (fullContinuity) {
  assert.ok(!extra);
  execFileSync(process.execPath, [process.argv[1], '--summer', '--extra-continuity'], { stdio: 'inherit' });
}
console.log('Opening budgets', Object.fromEntries(cases));

if (rotation) {
  assert.equal(rotations.length, 22);
  const sum = key => rotations.reduce((n, r) => n + Number(r[key]), 0);
  assert.ok(sum('changes'));
  console.log('Matched openings', JSON.stringify(Object.fromEntries(Object.keys(rotations[0]).map(k => [k, sum(k)]))));
}

if (board) {
  assert.equal(results.length, 30);
  const sum = key => results.reduce((n, result) => n + Number(result[key]), 0);
  assert.ok(sum('dismissed') && results.some(r => r.completed === 6) && sum('kept'));
  console.log('Totals', Object.fromEntries(Object.keys(results[0]).map(key => [key, sum(key)])));
  if (jobs) {
    assert.equal(dismissals.length, sum('dismissed'));
    const moves = dismissals.map(d => rejoin(cm, d));
    const total = key => moves.reduce((n, move) => n + move[key], 0);
    assert.equal(total('renewed'), sum('unfinished'));
    assert.equal(sum('deals'), sum('kept') + sum('retired') + total('kept') + total('retiredRenewals'));
    console.log('Job changes', JSON.stringify(Object.fromEntries(Object.keys(moves[0]).map(key => [key, total(key)]))));
  }
}

function checkSummer(saved, draft, year, leagueId) {
  const reopen = state => {
    const loaded = cm.loadCareer(JSON.stringify(cm.trimCareer(state)));
    assert.ok(loaded);
    assert.equal(loaded.customClub.name, draft.name);
    assert.equal(loaded.budget, state.budget);
    assert.equal(loaded.sandbox, true);
    assert.deepEqual(loaded.xiIds, state.xiIds);
    assert.deepEqual(loaded.table, state.table);
    assert.deepEqual(loaded.squad.map(p => p.name), state.squad.map(p => p.name));
    return loaded;
  };
  const owners = (state, players) => {
    const listings = cm.marketForScreen(state);
    for (const p of players) {
      assert.equal(state.squad.filter(s => s.name === p.name).length, 1, p.name);
      assert.ok(!listings.some(s => s.name === p.name), p.name);
      assert.ok(!cm.oppRosterFor(state, p.club).some(s => s.n === p.name), p.name);
    }
  };
  owners(saved, draft.players);
  // Isolate the summer roster check from the board's decision on the manager.
  let state = cm.turnOnNoSack(saved);
  for (let i = 0; i < 180 && state.week < state.calendar.length; i++) {
    state = cm.playNextEntry(state, { skipHalftime: true, noCoach: true }).state;
    if (i % 7 === 0) state = reopen(state);
  }
  assert.equal(state.week, state.calendar.length);
  const results = state.table.find(r => r.club === draft.name);
  const played = results.w + results.d + results.l;
  assert.equal(played, (state.table.length - 1) * 2);
  const review = reopen(cm.finishSeason(state).state);
  const team = cm.startNextSeason(review);
  const next = reopen(cm.openTrainingYear(cm.beginLeagueCoachSeason({ ...team, worldRatingSeason: team.season })));
  assert.equal(next.season, 2);
  assert.equal(next.customClub.foundingRoster, saved.customClub.foundingRoster);
  assert.equal(next.historicalRoster ?? next.roster2020, saved.historicalRoster ?? saved.roster2020);
  assert.equal(next.clubName, draft.name);
  assert.ok(!next.leagueClubs.includes(draft.replaced));
  const retained = draft.players.filter(p => next.squad.some(s => s.name === p.name));
  for (const p of draft.players) {
    if (p.age >= 31 && p.age < 41) {
      assert.equal(state.squad.find(s => s.name === p.name).foundingDeal, true, p.name);
      assert.ok(retained.includes(p), p.name);
    }
    if (!retained.includes(p)) {
      assert.ok(next.retiredNames.includes(p.name), p.name);
      assert.ok(next.retiredLastSummer.some(s => s.name === p.name), p.name);
      assert.ok(!next.freeAgents.some(t => t.name === p.name), p.name);
      assert.ok(!cm.marketForScreen(next).some(t => t.name === p.name), p.name);
      console.log(year, 'retired', p.name);
    }
  }
  assert.ok(next.squad.every(p => !p.foundingDeal));
  assert.ok(retained.length >= 11);
  owners(next, retained);
  if (leagueId === 'kleague1') assert.ok(cm.foreignRosterSlots(next).used <= 5);
  console.log('SUMMER', year, leagueId, played, retained.length, next.squad.length, cm.foreignRosterSlots(next));
  if (continuity && (extra || originalSample(leagueId))) {
    let career = next;
    let games = played;
    const founding = new Map(saved.squad.map(p => [p.id, p.name]));
    const exits = { retired: 0, expired: 0 };
    function track(prior, current) {
      for (const [id, name] of founding) {
        const kept = current.squad.find(p => p.id === id);
        if (kept) {
          assert.equal(kept.name, name);
          continue;
        }
        const departing = prior.squad.find(p => p.id === id);
        assert.equal(departing?.name, name);
        if (current.retiredLastSummer?.some(p => p.name === name)) exits.retired++;
        else {
          assert.ok(departing.contractYears <= 1, JSON.stringify([year, leagueId, current.season, name, departing.contractYears]));
          exits.expired++;
        }
        founding.delete(id);
      }
    }
    track(state, next);
    for (let season = 2; season <= 6; season++) {
      const label = [year, leagueId, season].join(' ');
      assert.equal(career.season, season, label);
      assert.equal(career.clubName, draft.name, label);
      assert.equal(career.customClub.foundingRoster, saved.customClub.foundingRoster, label);
      assert.equal(cm.postsScore(career), false, label);
      assert.equal(career.leagueClubs.filter(c => c === draft.name).length, 1, label);
      assert.ok(!career.leagueClubs.includes(draft.replaced), label);
      assert.equal(new Set(career.squad.map(p => p.id)).size, career.squad.length, label);
      assert.equal(new Set(career.xiIds).size, 11, label);
      assert.ok(career.xiIds.every(id => career.squad.some(p => p.id === id)), label);
      assert.ok(career.squad.every(p => !p.foundingDeal), label);
      const slots = cm.foreignRosterSlots(career);
      if (slots) assert.ok(slots.used <= slots.limit, label);
      for (let i = 0; i < 180 && career.week < career.calendar.length; i++) {
        career = cm.playNextEntry(career, { skipHalftime: true, noCoach: true }).state;
        if (i % 7 === 0) career = reopen(career);
      }
      assert.equal(career.week, career.calendar.length, label);
      const { state: closed, summary } = cm.finishSeason(career);
      const result = reopen(closed);
      const sum = stat => result.table.reduce((n, t) => n + t[stat], 0);
      assert.equal(sum('w'), sum('l'), label);
      assert.equal(sum('gf'), sum('ga'), label);
      const club = result.table.find(t => t.club === draft.name);
      assert.equal(club.w + club.d + club.l, (result.table.length - 1) * 2, label);
      assert.deepEqual([summary.club, summary.season, summary.wins, summary.draws, summary.losses, summary.points],
        [draft.name, season, club.w, club.d, club.l, club.pts], label);
      games += club.w + club.d + club.l;
      const upcoming = cm.startNextSeason(result);
      career = reopen(cm.openTrainingYear(cm.beginLeagueCoachSeason({ ...upcoming, worldRatingSeason: upcoming.season })));
      track(result, career);
    }
    assert.equal(career.season, 7);
    assert.equal(exits.retired + exits.expired + founding.size, 15);
    completedClubs.add(year + '|' + leagueId);
    console.log('CONTINUITY', year, leagueId, games, 'league games, original players left', founding.size,
      'roster', career.squad.length, 'retired', exits.retired, 'expired', exits.expired);
  }
}

// Try the starter plan, a more expensive 15, and bigger squads with rotation.
// Every signing and contract still comes through the normal club operations.
function checkBoard(draft, year, leagueId) {
  const budget = draft.funds;
  if (budget === 1000 && draft.foreignSlots) {
    // The K League pool has 15 available local players and no local keeper.
    // Book both keepers before committing the other three foreign places.
    const local = draft.offers.filter(p => !p.foreign && !draft.refusal(p));
    assert.equal(local.length, 15);
    assert.ok(!local.some(p => p.positions.includes('GK')));
    for (let i = 0; i < 2; i++) draft = draft.sign(draft.offers.find(p => p.position === 'GK' && !draft.refusal(p)));
    for (let i = 2; i < 15; i++) draft = draft.sign(cm.foundingBudgetPlan(draft).picks[0]);
    for (let i = 15; i < 20; i++) draft = draft.sign(draft.offers.find(p => !draft.refusal(p)));
    assert.equal(draft.foreignSlots.used, 5);
    assert.ok(draft.offers.every(p => draft.refusal(p)));
  } else if (budget === 1000) {
    for (let i = 0; i < 22; i++) {
      const slot = draft.formation.slots[i % 11];
      const ranked = draft.offers.filter(p => p.positions.some(pos => slot.allowed.includes(pos)))
        .sort((a, b) => b.rating - a.rating || a.age - b.age);
      const available = ranked.find(p => p.age <= 29 && p.fee <= (i < 11 ? 58 : 27)
        && p.wage <= (i < 11 ? 240 : 150) && !draft.refusal(p))
        ?? ranked.find(p => !draft.refusal(p));
      assert.ok(available, [year, leagueId, slot.label].join(' '));
      draft = draft.sign(available);
      assert.ok(draft);
    }
  } else if (budget === 650) {
    for (let i = 0; i < 15; i++) {
      const cheapest = cm.foundingBudgetPlan(draft);
      assert.ok(cheapest?.fits);
      const slot = cheapest.picks[0];
      const candidates = draft.offers.filter(p => slot.positions.every(pos => p.positions.includes(pos))
        && p.age <= 30 && p.fee <= 40 && p.wage <= 180 && (!p.foreign || slot.foreign))
        .sort((a, b) => b.rating - a.rating || a.age - b.age);
      const pick = candidates.find(p => !draft.refusal(p)) ?? slot;
      draft = draft.sign(pick);
      assert.ok(draft);
    }
  } else {
    for (let i = 0; i < 15; i++) draft = draft.sign(cm.foundingBudgetPlan(draft).picks[0]);
  }
  assert.ok(draft.ready);
  assert.equal(draft.players.length, budget === 1000 ? (draft.foreignSlots ? 20 : 22) : 15);
  const label = [year, leagueId, draft.funds].join(' ');
  const stats = { games: 0, completed: 0, deals: 0, kept: 0, retired: 0, unfinished: 0, reloads: 0 };
  function reopen(c) {
    const loaded = cm.loadCareer(JSON.stringify(cm.trimCareer(c)));
    assert.ok(loaded && cm.boardMaySack(loaded), label);
    assert.equal(loaded.sacked, c.sacked, label);
    assert.equal(loaded.boardConfidence, c.boardConfidence, label);
    assert.equal(loaded.clubName, draft.name, label);
    assert.equal(loaded.budget, c.budget, label);
    assert.deepEqual(loaded.table, c.table, label);
    const contracts = team => team.squad.map(p => [p.id, p.name, p.contractYears, p.wage]);
    assert.deepEqual(contracts(loaded), contracts(c), label);
    assert.deepEqual(loaded.xiIds, c.xiIds, label);
    assert.equal(cm.postsScore(loaded), false, label);
    stats.reloads++;
    return loaded;
  }
  const begin = team => reopen(cm.openTrainingYear(cm.beginLeagueCoachSeason({ ...team, worldRatingSeason: team.season })));
  let c = begin(draft.finish());
  const founders = new Map(c.squad.map(p => [p.id, p.name]));
  for (let season = 1; season <= 6; season++) {
    assert.equal(c.season, season, label);
    assert.equal(c.leagueClubs.filter(name => name === draft.name).length, 1, label);
    assert.ok(!c.leagueClubs.includes(draft.replaced), label);
    assert.equal(new Set(c.xiIds).size, 11, label);
    assert.ok(c.xiIds.every(id => c.squad.some(p => p.id === id)), label);
    const renewed = [];
    const priority = cm.expiringPlayers(c);
    if (season === 1 && budget === 1000) {
      const first = c.squad.filter(p => cm.renewalLengthOptions(c, p).some(years => years > p.contractYears))
        .sort((a, b) => b.rating - a.rating)[0];
      if (first && !priority.includes(first)) priority.push(first);
    }
    for (const p of priority) {
      if (founders.get(p.id) !== p.name) continue;
      const years = cm.renewalLengthOptions(c, p).find(term => term >= 3 && term > p.contractYears) ?? cm.renewalLengthOptions(c, p).at(-1);
      if (!years) continue;
      const terms = cm.renewalTerms(p, years);
      const signed = cm.renewContract(c, p.id, years);
      if (terms.fee > c.budget) {
        assert.equal(signed, null, label);
        continue;
      }
      assert.ok(signed, label);
      assert.equal(signed.budget, cm.afterTransferCost(c, terms.fee), label);
      const player = signed.squad.find(s => s.id === p.id);
      assert.equal(player.contractYears, years, label);
      assert.equal(player.wage, terms.wage, label);
      c = signed;
      renewed.push(player);
      stats.deals++;
    }
    if (renewed.length) c = reopen(c);
    for (let i = 0; i < 180 && !c.sacked && c.week < c.calendar.length; i++) {
      if (budget === 1000) {
        const fresh = cm.fitStartingSlots(c.squad, cm.FORMATIONS[c.formationIndex], true);
        if (!fresh.includes(null)) c = { ...c, xiIds: fresh };
      }
      c = cm.playNextEntry(c, { skipHalftime: true, noCoach: true }).state;
      if (i % 7 === 0) c = reopen(c);
    }
    const row = c.table.find(t => t.club === draft.name);
    const played = row.w + row.d + row.l;
    stats.games += played;
    for (const [a, b] of [['gf', 'ga'], ['w', 'l']]) {
      const sum = key => c.table.reduce((n, t) => n + t[key], 0);
      assert.equal(sum(a), sum(b), label);
    }
    if (c.sacked) {
      stats.unfinished = renewed.length;
      c = reopen(c);
      assert.equal(c.boardConfidence, 0, label);
      if (jobs) dismissals.push({ career: cm.trimCareer(c), renewed, founders: [...founders], label });
      assert.equal(cm.renewContract(c, c.squad[0].id), null, label);
      break;
    }
    assert.equal(c.week, c.calendar.length, label);
    assert.equal(played, (c.table.length - 1) * 2, label);
    const { state, summary } = cm.finishSeason(c);
    assert.deepEqual([summary.club, summary.season, summary.wins, summary.draws, summary.losses, summary.points],
      [draft.name, season, row.w, row.d, row.l, row.pts], label);
    c = begin(cm.startNextSeason(reopen(state)));
    stats.completed++;
    for (const p of renewed) {
      const kept = c.squad.find(t => t.id === p.id);
      if (kept) {
        assert.equal(kept.name, p.name, label);
        assert.equal(kept.contractYears, p.contractYears - 1, label);
        assert.ok(!c.freeAgents.some(t => t.name === p.name), p.name);
        stats.kept++;
      } else {
        assert.ok(c.retiredLastSummer?.some(t => t.name === p.name), p.name);
        stats.retired++;
      }
    }
  }
  assert.ok(c.sacked || stats.completed === 6);
  assert.equal(stats.deals, stats.kept + stats.retired + stats.unfinished, label);
  console.log('BOARD', label, JSON.stringify({ ...stats, dismissed: c.sacked }));
  return { ...stats, dismissed: c.sacked };
}
