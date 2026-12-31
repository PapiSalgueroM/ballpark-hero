// Offline careers only. Pass --browser and PORT for the isolated built app.
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { build } from 'esbuild';
import { chromium, webkit } from '../lib/playwrightLoader.mjs';

const { outputFiles } = await build({
  stdin: { resolveDir: process.cwd(), contents: `
    export { openTrainingYear } from './src/lib/clubManagerTrainingHistory';
    export * as cm from './src/lib/clubManager';
    export * as youth from './src/lib/clubManagerYouthTeam';
    export { planProspect } from './src/lib/clubManagerAcademyPath';
    export { joinClubNow } from './src/lib/clubManagerCalendar';
    export { turnOnNoSack } from './src/lib/clubManagerStart';
    export { ensureAllEraRosters } from './src/lib/clubManagerEras';
    export { keyedRng } from './src/lib/keyedRng';
  ` },
  platform: 'node', format: 'esm', bundle: true, write: false, logLevel: 'error',
});
const { openTrainingYear, cm, youth, ensureAllEraRosters, planProspect, turnOnNoSack, keyedRng, joinClubNow } =
  await import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64'));
await ensureAllEraRosters();
const key = cm.SAVE_KEY;
const open = state => {
  const result = cm.loadCareer(JSON.stringify(state));
  assert.ok(result);
  return result;
};
function play(c) {
  const result = cm.playNextEntry(c, { skipHalftime: true });
  assert.ok(!result.blocked && result.state.week > c.week);
  return result.state;
}
function job(state, club) {
  const move = joinClubNow({ ...state, jobHunt: {
    open: { club, league: 'premier', tier: 1, season: state.season, week: state.week,
      matchesLeft: 0, roll: 0, status: 'accepted' },
    cooldowns: [], sentSeason: state.season, sent: 1, summerMove: null,
  } });
  assert.equal(move?.clubName, club);
  return open(move);
}

const { OPENING_CONTRACT_EDITION, PL_OPENING_RESERVES_2026, PREMIER_LEAGUE_SCORING_2026_V1, PREMIER_LEAGUE_AVAILABILITY_2026_V1, PREMIER_LEAGUE_RIVAL_AVAILABILITY_2026_V1 } = cm;
// Opening rules at the time of this replay, held fixed across job offers.
const rules = {
  eraMatchBoard: 1,
  survivalReview: 1,
  europeanSeasonRules: true,
  europeanAccess: 2,
  europeanKnockoutRules: 1,
  europeanVisitorScorers: 1,
  historicalMatchdayCover: 1,
  historicalGermanTier: 1,
  historicalGermanPyramid: 1,
  historicalGermanSeasons: 1,
  historicalSpanishTable: 1,
  historicalFrenchCalendar: 1,
  historicalEnglishPyramid: 1,
  faCupClock: 1,
  latestRosters: true,
  historicalFrenchPyramid: 1,
  historicalFrenchPlayoffs: 1,
  historicalEuropeanLists: 1,
  historicalWorldScoring: 1,
  historicalAcademyIds: 1,
  historicUclField: true,
  marketFit: true,
  playerDestinations: 1,
  deadlineHistory: 1,
  exactSaleBalance: 1,
  exactTransferCosts: 1,
  academyNameRules: 1,
  championshipPlayoffs: true, bundesligaPlayoff: true, frenchPlayoffs: true, spanishPlayoffs: true, inSeasonRatings: true, worldRatingTiming: true,
  opening2026Loans: true, opening2026Transfers: true, premierLeagueScoring: PREMIER_LEAGUE_SCORING_2026_V1,
  premierLeagueAvailability: PREMIER_LEAGUE_AVAILABILITY_2026_V1,
  premierLeagueRivalAvailability: PREMIER_LEAGUE_RIVAL_AVAILABILITY_2026_V1,
  openingContractTerms: OPENING_CONTRACT_EDITION,
  premierLeagueReserves: PL_OPENING_RESERVES_2026,
};
// Sunderland's board asks for league games by distinct under-21s. Track the
// players while still in the squad, independently of the departure ledger.
function youthBoardCareer() {
  Math.random = keyedRng('Sunderland youth board');
  const start = cm.startCareer('Sunderland', 'now', undefined, undefined, undefined, null, { ...rules, openingEnglishSeed: 123 });
  let c = turnOnNoSack(openTrainingYear(cm.beginLeagueCoachSeason(start)));
  cm.ensureAcademy(c);
  const board = s => cm.objectiveStatuses(s).find(r => r.objective.id === 'youth');
  let graduate, scout, trial;
  let moves = 0, checks = 0, resumes = 0, payroll = 0, nights = 0;
  let passed = 0, failed = 0;
  for (let season = 1; season <= 10; season++) {
    const credited = new Set();
    let expenses = 0;
    function check(s) {
      const actual = board(s);
      assert.equal(actual?.objective.target, 2);
      assert.equal(actual.status === 'done', credited.size >= 2);
      assert.equal(Number(actual.why.split('/')[0]), credited.size, [s.season, s.week, actual.why, ...credited].join(' '));
      assert.equal(s.books?.season.academySpend ?? 0, expenses);
      checks++;
    }
    function reload(s) {
      check(s);
      const restored = open(s);
      check(restored);
      resumes++;
      return restored;
    }
    c = reload(c);
    if (season < 3) {
      while (c.academy.facilities < 12 && c.budget >= cm.academyUpgradeCost(c.academy.facilities)) {
        const fee = cm.academyUpgradeCost(c.academy.facilities);
        expenses += fee;
        c = reload(cm.upgradeAcademy(c, 'facilities'));
      }
    }
    if (season === 3) {
      const [first, second] = c.academy.prospects;
      graduate = first.name;
      trial = second.id;
      scout = c.academy.candidates[0];
      expenses += cm.tripCost(scout, 20);
      c = reload(cm.hireScout(c, scout.id, 'japan', 20, 'RW'));
      c = reload(youth.foundYouthTeam(c));
      c = reload(youth.enterYouthCampaign(c, first.id));
      assert.equal(c.books.season.youthProgramme, 45);
      c = reload(planProspect(c, c.academy.prospects.find(p => p.id === trial), 'trial'));
      console.log('U21 campaign', graduate, 'trial', second.name, 'scout', scout.name, 'paid', expenses);
    }
    while (c.week < c.calendar.length) {
      if (season === 3 && !moves && c.academy.youthTeam.campaign.fixtures.length === 6) {
        const kid = c.academy.prospects.find(p => p.name === graduate);
        if (kid) {
          const before = c.budget;
          const fee = cm.academyContract(c, kid).fee;
          c = reload(cm.promoteProspect(c, kid.id));
          assert.equal(Math.round((before - c.budget) * 100), Math.round(fee * 100));
          console.log('Promoted', graduate, before, 'fee', fee, 'remaining', c.budget);
        }
        const player = c.squad.find(p => p.name === graduate);
        assert.equal(player.academyPath.minutes, 540);
        if (!player.comp?.league?.apps && !c.xiIds.includes(player.id)) c.xiIds[9] = player.id;
        if (player.comp?.league?.apps && c.transferWindow === 'january') {
          const loan = reload(cm.loanOutPlayer(c, player.id, 'Arsenal', 0));
          assert.ok(!loan.squad.some(p => p.id === player.id));
          c = reload(cm.recallLoanedPlayer(loan, player.id));
          assert.equal(c.squad.find(p => p.id === player.id)?.academyPath.minutes, 540);
          const sell = club => {
            const bid = { playerId: player.id, playerName: player.name, club, offer: 12, status: 'open' };
            const rest = c.incomingBids.filter(b => b.playerId !== player.id);
            const sale = reload(cm.acceptBid({ ...c, incomingBids: [...rest, bid] }, player.id));
            const line = sale.departedLeagueLines.find(p => p.id === player.id);
            assert.equal(line.apps, player.comp.league.apps);
            assert.equal(line.academyGrad, true);
            assert.equal(cm.worldRosterFor(sale, club).filter(p => p.n === player.name).length, 1);
            assert.equal(cm.worldRosterFor(sale, 'Sunderland').filter(p => p.n === player.name).length, 0);
            console.log('Controlled sale', club, line.apps, 'appearances', board(sale).why);
            return sale;
          };
          sell('Chelsea');
          c = sell('Manchester City');
          moves++;
        }
      }
      const prior = c.week;
      const weeks = c.books?.season.weeks ?? 0;
      const result = cm.playNextEntry(c, { skipHalftime: true });
      assert.ok(!result.blocked && result.state.week > prior);
      c = result.state;
      const steps = c.calendar.slice(prior, c.week);
      assert.equal(steps.length, c.week - prior);
      let paid = 0;
      for (const [i, step] of steps.entries()) {
        if (step.night) nights++;
        else if (step.type !== 'promotion' || (i === steps.length - 1 && result.kind === 'match')) paid++;
      }
      payroll += paid;
      assert.equal(c.books.season.weeks, weeks + paid);
      for (const p of c.squad) if (p.age < 21 && p.comp?.league?.apps) credited.add(p.id);
      check(c);
      if (c.week % 8 === 0) c = reload(c);
    }
    c = reload(c);
    if (season >= 3) {
      const rows = c.academy.months.filter(m => m.scoutId === scout.id);
      assert.equal(rows.reduce((sum, m) => sum + m.rounds, 0), 20);
      assert.equal(rows[0].status, 'home');
      if (season === 3) assert.equal(c.academy.prospects.find(p => p.id === trial)?.academyPath.trial.sessions, 2);
    }
    const expected = credited.size >= 2;
    const review = cm.finishSeason(c);
    const summary = review.summary.objectives.find(o => o.label === board(c).objective.label);
    assert.equal(summary.hit, expected);
    if (expected) passed++;
    else failed++;
    const ledger = c.books.season;
    console.log('Season', season, c.week, 'dates', ledger.weeks, 'payroll', ledger.playerWages, 'wages',
      credited.size, 'under 21s', summary.hit ? 'met' : 'missed', 'academy', expenses, 'budget', c.budget);
    c = open(cm.startNextSeason(c));
    assert.equal(c.books.lastSeason.academySpend ?? 0, expenses);
    assert.equal(c.books.lastSeason.playerWages, ledger.playerWages);
    assert.equal(c.books.lastSeason.staffWages, ledger.staffWages);
    assert.equal(c.books.lastSeason.youthProgramme ?? 0, season === 3 ? 45 : 0);
    assert.ok(!c.departedLeagueLines?.length);
  }
  assert.equal(c.season, 11);
  assert.ok(passed > 0 && failed > 0);
  assert.equal(moves, 1);
  console.log('Sunderland', checks, 'board checks', resumes, 'reloads', passed, 'met', failed, 'missed', payroll, 'pay weeks', nights, 'extra nights');
}
if (process.argv.includes('--sunderland')) {
  youthBoardCareer();
  process.exit(0);
}

Math.random = keyedRng('Arsenal holds');
const start = cm.startCareer('Arsenal', 'now', undefined, undefined, undefined, null, { ...rules, openingEnglishSeed: 123 });
let original = turnOnNoSack(openTrainingYear(cm.beginLeagueCoachSeason(start)));
cm.ensureAcademy(original);
for (const scout of original.academy.candidates.slice(0, 3)) original = open(cm.hireScout(original, scout.id, 'england', 32));
while (original.week < original.calendar.length) original = play(original);
original = open(cm.startNextSeason(original));
const first = original.academy.prospects[0];
original = open(youth.foundYouthTeam(original));
original = open(youth.enterYouthCampaign(original, first.id));
while (original.academy.youthTeam.campaign.fixtures.length < 6) original = play(original);
original = open(cm.promoteProspect(original, first.id));
original = open(planProspect(original, original.academy.prospects[0], 'hold'));
for (let i = 0; i < 4; i++) original = play(original);
const graduate = s => s.squad.find(p => p.name === first.name);
assert.equal(graduate(original).academyPath.minutes, 540);
assert.equal(original.academy.prospects.length, 8);
// Keep the purchase offer fixed so buyer choice does not hide a lost league
// appearance. Every other move, payroll and intake runs through the career.
function tenSeasons() {
  let state = open(original);
  Math.random = keyedRng('Arsenal decade');
  const prospect = state.academy.prospects.find(p => !p.heldThrough && p.age < 20);
  const candidate = state.academy.candidates[0];
  const fee = cm.tripCost(candidate, 20);
  const target = () => state.academy.prospects.find(p => p.id === prospect.id);
  const board = c => cm.objectiveStatuses(c).find(r => r.objective.id === 'youth')?.why;
  state = open(cm.hireScout(state, candidate.id, 'japan', 20, 'RW'));
  state = open(planProspect(state, target(), 'trial'));
  let sold = false, loan = false, assessed = false, dates = 0, nights = 0, reloads = 0, playoffs = 0, idle = 0;
  console.log('Scout', candidate.name, 'trip', fee, 'trial', prospect.name, 'graduate', first.name);
  for (let season = 2; season <= 11; season++) {
    assert.equal(state.season, season);
    const start = state.books?.season.weeks ?? 0;
    while (state.week < state.calendar.length) {
      if (season === 2 && state.transferWindow === 'january' && !loan) {
        const id = graduate(state).id;
        const given = cm.loanOutPlayer(state, id, 'Sunderland', 0);
        if (given) {
          const prior = board(state);
          state = open(given);
          assert.equal(graduate(state), undefined);
          assert.equal(board(state), prior);
          state = open(cm.recallLoanedPlayer(state, id));
          assert.equal(graduate(state).academyPath.minutes, 540);
          assert.equal(board(state), prior);
          loan = true;
          console.log('Sunderland loan and recall', state.week, graduate(state).name, 540, 'minutes');
        }
      }
      const player = graduate(state);
      if (player && !sold) {
        if (!player.comp?.league?.apps && !state.xiIds.includes(player.id)) state.xiIds[9] = player.id;
        if (loan && player.comp?.league?.apps && state.transferWindow) {
          const prior = board(state);
          const bid = { playerId: player.id, playerName: player.name, club: 'Manchester City', offer: 12, status: 'open' };
          const other = state.incomingBids.filter(b => b.playerId !== player.id);
          const deal = cm.acceptBid({ ...state, incomingBids: [...other, bid] }, player.id);
          if (deal) {
            state = open(deal);
            sold = true;
            assert.equal(graduate(state), undefined);
            assert.equal(cm.worldRosterFor(state, bid.club).filter(p => p.n === first.name).length, 1);
            const line = state.departedLeagueLines.find(p => p.id === player.id);
            assert.equal(line.apps, player.comp.league.apps);
            assert.equal(line.academyGrad, true);
            assert.equal(board(state), prior);
            console.log('Controlled offer accepted', bid.club, bid.offer, line.apps, 'league games at', player.age,
              prior ?? 'no youth target');
          }
        }
      }
      const weeks = state.books.season.weeks;
      const index = state.week;
      const result = cm.playNextEntry(state, { skipHalftime: true });
      assert.ok(!result.blocked && result.state.week > index);
      state = result.state;
      const steps = state.calendar.slice(index, state.week);
      assert.equal(steps.length, state.week - index);
      // One call can skip a bye before resolving a playoff. An actual playoff
      // counts, but a placeholder date and an extra cup night never do.
      let paid = 0;
      for (const [i, step] of steps.entries()) {
        dates++;
        if (step.night) nights++;
        else if (step.type === 'promotion' && (result.kind !== 'match' || i !== steps.length - 1)) idle++;
        else {
          if (step.type === 'promotion') playoffs++;
          paid++;
        }
      }
      assert.equal(state.books.season.weeks, weeks + paid);
      if (season === 2 && !assessed && state.books.season.weeks >= start + 2) {
        assert.equal(target().academyPath.trial.sessions, 2);
        assessed = true;
      }
      if (state.week % 8 === 0) {
        state = open(state);
        reloads++;
      }
    }
    const prior = board(state);
    state = open(state);
    assert.equal(board(state), prior);
    assert.equal(state.books.season.academySpend ?? 0, season === 2 ? fee : 0);
    assert.equal(state.books.season.youthProgramme ?? 0, season === 2 ? 45 : 0);
    const rows = state.academy.months.filter(m => m.scoutId === candidate.id);
    assert.equal(rows.reduce((n, m) => n + m.rounds, 0), 20);
    assert.equal(rows[0].status, 'home');
    const payroll = state.books.season;
    assert.ok(payroll.playerWages > 0);
    const names = ['Arsenal', 'Manchester City'].flatMap(club => cm.worldRosterFor(state, club).filter(p => p.n === first.name));
    assert.ok(names.length <= 1);
    console.log('Season', season, 'weeks', payroll.weeks, 'wages', payroll.playerWages, 'months', rows.length,
      'trialist', target()?.age ?? 'left', 'academy', state.academy.prospects.length,
      'bytes', Buffer.byteLength(JSON.stringify(state)), prior ?? 'no youth target');
    state = open(cm.startNextSeason(state));
    assert.equal(state.books.lastSeason.playerWages, payroll.playerWages);
    assert.equal(state.books.lastSeason.staffWages, payroll.staffWages);
    assert.equal(state.books.lastSeason.academySpend ?? 0, season === 2 ? fee : 0);
  }
  assert.ok(assessed && loan && sold);
  assert.equal(state.season, 12);
  console.log('Across ten closes', dates, 'calendar entries', nights, 'extra nights', playoffs,
    'playoffs played', idle, 'playoff placeholders', reloads, 'midseason reloads');
}
if (process.argv.includes('--decade')) {
  tenSeasons();
  process.exit(0);
}
const leave = club => {
  const next = job(original, club);
  assert.ok(!next.academy?.prospects.some(p => original.academy.prospects.some(q => q.id === p.id)));
  assert.ok(!next.academy?.months?.length);
  assert.ok(!next.academy?.intakeCuts);
  assert.ok(!graduate(next));
  assert.equal(next.academyVisits.length, 1);
  assert.equal(next.academyVisits[0].youthSpend, 45);
  return next;
};
const replay = state => {
  Math.random = keyedRng('repeat');
  return job(play(play(open(state))), 'Arsenal');
};
const city = leave('Manchester City');
const back = replay(city);
// Keep the original U21-only check for a save that predates signing
// records. Compare the paid player, the programme and both together too.
const empty = replay({ ...city, academyVisits: undefined });
const visitsWith = (state, amend) => ({ ...state, academyVisits: state.academyVisits.map(v =>
  v.club === 'Arsenal' ? { ...v, ...amend } : v) });
const legacy = replay(visitsWith(city, { academySignings: undefined }));
const unfunded = replay(visitsWith(city, { youthSpend: 0 }));
assert.equal(first.fee, 6);
assert.equal(back.books.season.academySignings, 6);
assert.equal(unfunded.books.season.academySignings, 6);
assert.equal(legacy.books.season.academySignings, undefined);
assert.equal(Math.round((empty.budget - legacy.budget) * 100), 4500);
assert.equal(Math.round((empty.budget - unfunded.budget) * 100), 600);
assert.equal(Math.round((empty.budget - back.budget) * 100), 5100);
console.log('Old and current budgets', empty.budget, legacy.budget, unfunded.budget, back.budget);
assert.equal(back.books.season.youthProgramme, 45);
assert.equal(back.academyVisits, undefined);
assert.deepEqual(back.academy, original.academy);
assert.deepEqual(graduate(back).academyPath, graduate(original).academyPath);
assert.equal(Math.round((unfunded.budget - back.budget) * 100), 4500);
console.log('Arsenal', back.season, back.academy.prospects.length, 'prospects, 540 minutes,', back.budget, 'available versus', unfunded.budget);
function january(state) {
  let c = open(state);
  while (c.week < c.calendar.length && c.transferWindow !== 'january') c = play(c);
  assert.equal(c.transferWindow, 'january');
  const target = cm.marketForScreen(c).find(p => p.name === first.name);
  assert.equal(target?.club, 'Arsenal');
  return { c, target };
}
const { c, target } = january(city);
const signed = open(cm.buyPlayer(c, target));
assert.ok(graduate(signed));
const again = job(signed, 'Arsenal');
assert.equal(graduate(again), undefined);
assert.deepEqual(again.academy.prospects, original.academy.prospects);
assert.equal(cm.worldRosterFor(again, 'Manchester City').filter(p => p.n === first.name).length, 1);
assert.equal(cm.worldRosterFor(again, 'Arsenal').filter(p => p.n === first.name).length, 0);
console.log(first.name, 'sold to Manchester City, one owner after returning to Arsenal');
const rival = january(leave('Chelsea'));
assert.match(cm.transferApproach(rival.c, rival.target).refusal, /rival/);
assert.equal(cm.buyPlayer(rival.c, rival.target), null);
console.log('Chelsea refused by the same player');
// Compare a manager staying at Arsenal, one taking the summer appointment,
// one arriving later and one who spends a second full year away.
function summerReturns() {
  const held = original.academy.prospects.find(p => p.heldThrough);
  const closing = state => {
    let c = open(state);
    while (c.week < c.calendar.length) c = play(c);
    return open(c);
  };
  const inspect = (state, label) => {
    const saved = open(state);
    assert.equal(saved.clubName, 'Arsenal');
    const age = held.age + saved.season - original.season;
    const kid = saved.academy.prospects.find(p => p.id === held.id);
    assert.equal(kid?.age, age);
    assert.equal(kid.heldThrough, undefined);
    assert.equal(saved.academy.lastIntakeSeason, saved.season);
    assert.ok(saved.academy.prospects.some(p => p.season === saved.season));
    assert.equal(saved.academy.youthTeam.campaign.fixtures.length, 6);
    assert.equal(graduate(saved)?.academyPath?.minutes, 540);
    assert.equal(saved.books?.season.youthProgramme ?? 0, 0);
    const prior = saved.academy.prospects.filter(p => original.academy.prospects.some(q => q.id === p.id));
    if (saved.season === 3) assert.equal(prior.length, 8);
    console.log(label, saved.season, prior.length, 'retained,', held.name, age, '540 minutes, no prior U21 charge');
    return saved;
  };
  Math.random = keyedRng('summer away');
  inspect(cm.startNextSeason(closing(original)), 'Stayed');
  Math.random = keyedRng('summer away');
  const end = closing(city);
  const before = JSON.stringify(end);
  const elsewhere = open(cm.startNextSeason(end));
  assert.equal(JSON.stringify(end), before);
  assert.equal(elsewhere.academyVisits.find(v => v.club === 'Arsenal').season, 3);
  let later = elsewhere;
  for (let i = 0; i < 4; i++) later = play(later);
  const returned = inspect(job(later, 'Arsenal'), 'Midseason return');
  inspect(cm.startNextSeason(open(end), 'Arsenal'), 'Summer return');
  const extended = open(cm.startNextSeason(closing(elsewhere)));
  assert.equal(extended.season, 4);
  const second = extended.academyVisits.find(v => v.club === 'Arsenal');
  assert.equal(second.season, 4);
  assert.equal(second.youthSpend, 0);
  assert.ok(second.academy.prospects.every(p => p.season <= 4 && !p.heldThrough));
  assert.ok(second.academy.prospects.some(p => p.season === 4));
  const retained = second.academy.prospects.filter(p => original.academy.prospects.some(q => q.id === p.id));
  for (const p of retained) assert.equal(p.age, original.academy.prospects.find(q => q.id === p.id).age + 2);
  console.log('Two summers away', retained.length, 'prior players, each two years older');
  return returned;
}
const afterSummer = process.argv.includes('--summer') ? summerReturns() : undefined;


// The manager leaves after one trial session and one report. Check that a
// second appointment and both clubs' payroll leave the first club's bill alone.
function scoutReturn() {
  Math.random = keyedRng('Arsenal expenses');
  const start = open(original);
  const target = start.academy.prospects.find(p => !p.heldThrough && p.age < 20);
  const candidate = start.academy.candidates[0];
  const fee = cm.tripCost(candidate, 20);
  const hired = open(cm.hireScout(start, candidate.id, 'japan', 20, 'RW'));
  assert.equal(Math.round((start.budget - hired.budget) * 100), fee * 100);
  const belongs = s => s.academy.prospects.find(p => p.id === target.id);
  const sent = open(play(open(planProspect(hired, belongs(hired), 'trial'))));
  const scout = s => s.academy.scouts.find(p => p.id === candidate.id);
  const sessions = s => belongs(s).academyPath.trial.sessions;
  assert.equal(scout(sent).weeksLeft, 19);
  assert.equal(sessions(sent), 1);
  const before = JSON.stringify(sent);
  const other = job(sent, 'Manchester City');
  const then = job(play(open(other)), 'Chelsea');
  const later = open(play(play(then)));
  for (const state of [other, then, later]) {
    const stored = state.academyVisits.find(v => v.club === 'Arsenal');
    assert.equal(stored.academySpend, fee);
    assert.equal(stored.youthSpend, 45);
    assert.equal(state.books?.season.academySpend, undefined);
    assert.deepEqual(stored.academy, sent.academy);
  }
  assert.equal(JSON.stringify(sent), before);
  const rejoin = snapshot => {
    Math.random = keyedRng('Arsenal returns');
    return open(job(snapshot, 'Arsenal'));
  };
  const empty = rejoin({ ...later, academyVisits: undefined });
  const legacy = rejoin(visitsWith(later, { academySignings: undefined }));
  const control = rejoin(visitsWith(later, { academySpend: undefined, youthSpend: 0 }));
  const returned = rejoin(later);
  assert.equal(Math.round((empty.budget - legacy.budget) * 100), (45 + fee) * 100);
  assert.equal(Math.round((empty.budget - returned.budget) * 100), (51 + fee) * 100);
  assert.equal(control.books.season.academySignings, 6);
  assert.equal(returned.books.season.academySignings, 6);
  assert.equal(Math.round((control.budget - returned.budget) * 100), (45 + fee) * 100);
  assert.equal(returned.books.season.academySpend, fee);
  assert.equal(returned.books.season.youthProgramme, 45);
  assert.equal(returned.books.season.playerWages, control.books.season.playerWages);
  assert.equal(returned.books.season.staffWages, control.books.season.staffWages);
  assert.deepEqual(returned.academy, sent.academy);
  assert.equal(sessions(returned), 1);
  assert.equal(scout(returned).weeksLeft, 19);
  const resumed = open(play(returned));
  assert.equal(sessions(resumed), 2);
  assert.equal(scout(resumed).weeksLeft, 18);
  assert.equal(resumed.books.season.academySpend, fee);
  assert.equal(resumed.books.season.weeks, returned.books.season.weeks + 1);
  assert.ok(resumed.books.season.playerWages > returned.books.season.playerWages);
  assert.equal(belongs(resumed).academyPath.minutes, 0);
  assert.equal(graduate(resumed).academyPath.minutes, 540);
  const again = rejoin(job(resumed, 'Chelsea'));
  assert.equal(again.books.season.academySpend, fee);
  assert.equal(scout(again).weeksLeft, 18);
  let end = open(again);
  while (end.week < end.calendar.length) end = play(end);
  assert.equal(scout(end), undefined);
  assert.equal(end.books.season.academySpend, fee);
  const summer = open(cm.startNextSeason(end));
  assert.equal(summer.books.lastSeason.academySignings, 6);
  assert.equal(summer.books.season.academySignings, undefined);
  assert.equal(summer.books.lastSeason.academySpend, fee);
  assert.equal(summer.books.season.academySpend, undefined);
  assert.equal(summer.books.season.youthProgramme, undefined);
  let finishAway = open(later);
  while (finishAway.week < finishAway.calendar.length) finishAway = play(finishAway);
  const away = open(cm.startNextSeason(finishAway));
  const row = away.academyVisits.find(v => v.club === 'Arsenal');
  assert.equal(row.academySpend, undefined);
  assert.equal(row.academySignings, undefined);
  assert.equal(row.youthSpend, 0);
  assert.equal(sessions(row), 1);
  assert.equal(scout(row).weeksLeft, 19);
  assert.equal(belongs(row).academyPath.minutes, 0);
  console.log('Chelsea payroll closed at', finishAway.books.season.weeks, 'entries, no Arsenal charges or unplayed sessions next year');
  console.log('Arsenal to City to Chelsea to Arsenal:', fee, 'scouting, 45 programme,',
    returned.budget, 'versus', control.budget, 'after two reloads');
  console.log('Payroll', returned.books.season.weeks, 'to', resumed.books.season.weeks,
    'trial 1 to 2, trip 19 to 18, no unplayed minutes, close and new year balanced');
  return returned;
}
const spending = process.argv.includes('--spending') ? scoutReturn() : undefined;

if (!process.argv.includes('--browser')) process.exit(0);

const signing = process.argv.includes('--signing');
async function checkSigning(page, state, resumed) {
  const free = state.academy.prospects.find(p => p.fee === 0);
  const paid = state.academy.prospects.find(p => p.fee > 0);
  assert.ok(free && paid);
  const prior = state.books.season.academySignings;
  assert.equal(prior, 6);
  const total = Math.round((prior + paid.fee) * 100) / 100;
  const balance = Math.round((state.budget - paid.fee) * 100) / 100;
  const save = () => page.evaluate(k => JSON.parse(localStorage.getItem(k)), key);
  const exact = n => '£' + Math.round(n * 1000000).toLocaleString('en-GB');
  if (!resumed) {
    await page.locator('[data-cm-hub-tiles] button').filter({ hasText: /Academy/i }).tap();
    await page.getByText('The setup · ' + exact(state.budget) + ' to spend').waitFor();
    for (const p of [free, paid]) {
      const sign = page.getByRole('button', { name: 'Sign him: ' + p.name, exact: true });
      await sign.evaluate(n => n.scrollIntoView({ block: 'center', behavior: 'instant' }));
      await sign.tap();
      const message = p.name + ' has joined the first team.';
      const cue = page.locator('[data-desk-cue]').filter({ hasText: message });
      await cue.waitFor();
      const announcement = page.locator('[data-desk-cue-live="cm-academy-cue"]').filter({ hasText: message });
      await announcement.waitFor({ state: 'attached' });
      assert.equal(await announcement.textContent(), await cue.textContent());
      await page.waitForFunction(({ k, name }) => JSON.parse(localStorage.getItem(k)).squad.some(player => player.name === name),
        { k: key, name: p.name });
      const after = await save();
      assert.equal(after.budget, p.fee ? balance : state.budget);
      assert.equal(Math.round((after.books.season.academySignings - prior) * 100), Math.round(p.fee * 100));
      assert.equal(await sign.count(), 0);
      await page.getByText('The setup · ' + exact(after.budget) + ' to spend').waitFor();
    }
  } else {
    const after = await save();
    for (const p of [free, paid]) assert.equal(after.squad.filter(player => player.name === p.name).length, 1);
    assert.equal(after.budget, balance);
    assert.equal(after.books.season.academySignings, total);
    await page.locator('[data-cm-hub-tiles] button').filter({ hasText: /Finances/i }).tap();
    const row = page.locator('[data-projection-line="academySignings"]');
    await row.waitFor();
    const fee = cm.money(total, state);
    assert.deepEqual(await row.locator('td').allTextContents(), ['Academy signing fees', fee, fee]);
    await page.getByText('You have ' + exact(balance) + ' left to spend.', { exact: false }).waitFor();
    await row.evaluate(n => n.scrollIntoView({ block: 'center', behavior: 'instant' }));
    assert.ok(await row.evaluate(n => n.getBoundingClientRect().right <= innerWidth + 1
      && document.documentElement.scrollWidth <= innerWidth + 1));
    if (process.env.SHOTS) await page.screenshot({ scale: 'css',
      path: join(process.env.SHOTS, 'signings-' + engine.name() + '-320.png') });
    console.log(engine.name(), '320', free.name, 'free', paid.name, 'cost', paid.fee, 'season', fee, 'remaining', exact(balance));
  }
}

const origin = 'http://127.0.0.1:' + Number(process.env.PORT || 4173);
const engine = process.argv.includes('--webkit') ? webkit : chromium;
const browser = await engine.launch(engine === webkit && process.env.WEBKIT_PATH ? { executablePath: process.env.WEBKIT_PATH } : {});
try {
  for (const state of (signing ? [original] : spending ? [spending] : afterSummer ? [afterSummer] : [back, again])) {
    const context = await browser.newContext({ viewport: { width: 320, height: 568 }, serviceWorkers: 'block', hasTouch: true, isMobile: true });
    const page = await context.newPage();
    await context.route('**/*', request => new URL(request.request().url()).origin === origin && request.request().method() === 'GET'
      ? request.continue() : request.abort());
    const errors = [];
    page.on('pageerror', err => errors.push(err.message));
    await context.addInitScript(({ key, save, origin }) => {
      if (location.origin !== origin || window !== window.top || sessionStorage.getItem('seeded')) return;
      sessionStorage.setItem('seeded', '1');
      localStorage.setItem('cookie-consent', 'essential');
      localStorage.setItem(key, save);
    }, { key, save: JSON.stringify(state), origin });
    for (let i = 0; i < 2; i++) {
      if (i) await page.reload({ waitUntil: 'domcontentloaded' });
      else await page.goto(origin + '/club-manager', { waitUntil: 'domcontentloaded' });
      await page.getByTestId('cm-slot-1').getByRole('button', { name: 'Resume Career', exact: true }).tap();
      if (signing) {
        await checkSigning(page, state, i === 1);
        continue;
      }
      if (state === spending) {
        await page.locator('[data-cm-hub-tiles] button').filter({ hasText: /Finances/i }).tap();
        const line = page.locator('[data-projection-line="academy"]');
        await line.waitFor();
        await page.getByText(/Recorded scout trips, academy upgrades and U21 fees/).waitFor();
        assert.equal(await page.getByText(/Not counted above.*scout trips/).count(), 0);
        const amount = cm.money(state.books.season.academySpend, state);
        assert.deepEqual(await line.locator('td').allTextContents(), ['Academy upgrades and scouting', amount, amount]);
        assert.equal(await page.locator('[data-projection-line="youthProgramme"]').count(), 1);
        await line.evaluate(n => n.scrollIntoView({ block: 'center', behavior: 'instant' }));
        assert.ok(await line.evaluate(n => n.getBoundingClientRect().right <= innerWidth + 1
          && document.documentElement.scrollWidth <= innerWidth + 1));
        if (i && process.env.SHOTS) await page.screenshot({ scale: 'css',
          path: join(process.env.SHOTS, 'fees-' + engine.name() + '-320.png') });
        continue;
      }
      await page.locator('[data-cm-hub-tiles] button').filter({ hasText: /Academy/i }).tap();
      const hold = page.getByText(/Place held through/);
      if (state === afterSummer) {
        const kid = original.academy.prospects.find(p => p.heldThrough);
        await page.getByRole('region', { name: kid.name + ' development' }).waitFor({ state: 'attached' });
        assert.equal(await hold.count(), 0);
      } else await hold.waitFor();
      const graduates = page.getByRole('region', { name: 'Graduates' });
      if (state !== again) assert.ok((await graduates.innerText()).includes('540 tracked U21 minutes'));
      else assert.equal(await graduates.count(), 0);
      const el = state !== again ? graduates : hold;
      await el.evaluate(n => n.scrollIntoView({ block: 'center', behavior: 'instant' }));
      assert.ok(await el.evaluate(n => n.scrollWidth <= n.clientWidth + 1 && document.documentElement.scrollWidth <= innerWidth + 1));
      if (i && process.env.SHOTS) await page.screenshot({ scale: 'css', path: join(process.env.SHOTS,
        [state === afterSummer ? 'summer' : state === back ? 'returned' : 'sold', engine.name(), 320].join('-') + '.png') });
    }
    assert.deepEqual(errors, []);
    if (signing) assert.equal(state, original);
    else if (state === spending) console.log(engine.name(), '320 both finance rows after two resumes');
    else if (state === afterSummer) console.log(engine.name(), '320 after summer resumed twice, player retained and hold used');
    else console.log(engine.name(), '320', state === back ? 'return before sale' : 'return after sale', 'resumed twice, held place retained');
    await context.close();
  }
} finally {
  await browser.close();
}
