import assert from 'node:assert/strict';
import { historicalRules } from './clubManagerEraContinuity.mjs';

function openWindow({ game, storage, currentRules = false }, buyer, year, seed) {
  const { cm } = game;
  const rules = { ...historicalRules, exactSaleBalance: 1, exactTransferCosts: 1,
    ...(currentRules && { playerDestinations: 1, deadlineHistory: 1, academyNameRules: 1, openingContractTerms: cm.OPENING_CONTRACT_EDITION }) };
  let tick = Date.UTC(2026, 7, 1);
  Date.now = () => tick++;
  Math.random = game.keyedRng(seed);
  game.saveFence.release(cm.SAVE_KEY);
  storage.clear();
  const start = cm.startCareer(buyer, 'era' + year, undefined, undefined, undefined, undefined, rules);
  const season = cm.beginLeagueCoachSeason({ ...start, worldRatingSeason: start.season });
  return game.turnOnNoSack(game.openTrainingYear(season));
}

function signUpToTwo(tools, buyer, year, seed, required = 2, withLoan = false) {
  const { game } = tools, { cm } = game;
  let state = openWindow(tools, buyer, year, seed);
  if (withLoan) {
    const player = [...state.squad].filter(p => !cm.loanOutRefusal(state, p.id)).sort((a, b) => b.rating - a.rating)[0];
    state = cm.loanOutPlayer(state, player.id);
    const loan = state.loanedOut.at(-1);
    assert.deepEqual([loan.player.name, loan.club, loan.optionFee], ['Amir Falahen', 'Lazio', 7.9]);
  }
  const sellers = new Set();
  for (let i = 1; i <= 2; i++) {
    const contingent = withLoan && i === 1;
    const targets = game.marketForMe(state, cm.marketForScreen(state))
      .filter(p => p.club !== buyer && p.price >= 2.5 && p.price <= (withLoan ? 19 : 17) && (withLoan || !sellers.has(p.club)) && !cm.doorRefusal(state, p, 'talk'))
      .sort((a, b) => b.price - a.price);
    for (const player of targets) {
      const open = cm.startNegotiation(state, player);
      if (!open) continue;
      const debt = Math.floor((open.negotiation.theirAsk - 0.5) * 2) / 2;
      if (debt < 2 || debt > 40) continue;
      const cash = Math.round((open.negotiation.theirAsk - debt) * 10) / 10;
      const agreed = cm.makeOffer(open, cash, contingent ? { addOn: (Math.ceil(debt / 0.8 * 10) - 5) / 10, appearanceTrigger: 5 }
        : { addOn: debt, guaranteedNextSummer: true, secondSummer: 1 });
      if (agreed?.negotiation?.phase !== 'terms') continue;
      const signed = cm.offerTerms(agreed, agreed.negotiation.terms.want);
      if (contingent ? !signed?.appearanceFees?.length : signed?.transferInstalments?.length !== (withLoan ? 2 : i * 2)) continue;
      sellers.add(player.club);
      state = signed;
      break;
    }
    if (i <= required) assert.equal(sellers.size, i);
    if (sellers.size !== i) break;
  }
  return state;
}

// One actual third-place finish. Replay the two legs from the same save,
// then let the borrowing club decide separately in each summer.
export function checkPlayoffPayments(tools) {
  const { game, reopen, seasonEnd, checkTable } = tools;
  const { cm, summerFinanceQuote, transferInstalmentReceipts } = game;
  const stats = { reloads: 0, peakChars: 0, summers: 0 };
  const reload = state => {
    const saved = reopen(state, stats);
    for (const key of ['appearanceFees', 'transferInstalments', 'bundesligaPlayoff', 'leagueOverrides'])
      assert.deepEqual(saved[key], state[key] == null ? state[key] : JSON.parse(JSON.stringify(state[key])));
    return saved;
  };
  let state = signUpToTwo(tools, 'Freiburg', 2015, 'playoff-fees|2015|Freiburg|2', 2, true);
  state = { ...state, xiIds: cm.autoPickXI(state.squad, cm.FORMATIONS[state.formationIndex]) };
  for (let i = 0; i < 80 && !state.bundesligaPlayoff; i++) {
    const entry = cm.playNextEntry(state, { skipHalftime: true });
    assert.notEqual(entry.kind, 'seasonOver');
    state = entry.state;
  }
  const before = reload(state);
  const tie = before.bundesligaPlayoff.tie;
  assert.deepEqual([tie.home, tie.away, tie.winner, tie.leg1], ['Ingolstadt', 'Freiburg', null, undefined]);
  assert.equal(summerFinanceQuote(before, 3).divisionBasis, 'playoff');
  assert.equal(cm.startNextSeason(before), before);
  const frozen = JSON.stringify(before);
  const cases = [];
  for (const [seed, winner, scores, division, alreadyPaid, grant] of [
    [1, 'Freiburg', [[0, 2], [0, 4]], 'Bundesliga', 0.71, 17],
    [7, 'Ingolstadt', [[1, 0], [1, 0]], '2. Bundesliga', 0.79, 10],
  ]) {
    Math.random = game.keyedRng('playoff|' + seed);
    const first = reload(cm.playNextEntry(before, { skipHalftime: true }).state);
    assert.ok(first.bundesligaPlayoff.tie.leg1);
    assert.equal(first.bundesligaPlayoff.tie.winner, null);
    assert.equal(first.bundesligaPlayoff.tie.leg2, undefined);
    assert.equal(cm.startNextSeason(first), first);
    assert.equal(summerFinanceQuote(first, 3).divisionBasis, 'playoff');
    const second = reload(cm.playNextEntry(first, { skipHalftime: true }).state);
    const played = second.bundesligaPlayoff.tie;
    assert.equal(played.winner, winner);
    assert.deepEqual([played.leg1, played.leg2].map(l => [l.homeGoals, l.awayGoals]), scores);
    const end = seasonEnd(second);
    checkTable(end);
    const closing = reload(end.state);
    assert.equal(end.summary.position, 3);
    const loan = closing.loanedOut[0];
    assert.equal(loan.ratingGains, 3);
    const fee = closing.appearanceFees[0];
    assert.deepEqual([fee.seller, fee.player, fee.amount, fee.paid, fee.appearances, fee.status],
      ['PSG', 'Salvatore Sirigu', 25.2, alreadyPaid, 5, 'due']);
    const snapshot = JSON.stringify(closing);
    Math.random = () => assert.fail('The forecast decided a loan option');
    const quote = summerFinanceQuote(closing, 3);
    const sold = summerFinanceQuote(closing, 3, undefined, loan.player.id);
    assert.equal(JSON.stringify(closing), snapshot);
    cases.push({ closing: structuredClone(closing), quote, sold });
    for (const [summerSeed, q, sale] of [[1, sold, 7.9], [2, quote, 0]]) {
      assert.deepEqual([q.opening, q.divisionBasis, q.division, q.allocation, q.loanOptionIncome, q.loanOptions],
        [5, 'settled', division, grant, sale, sale ? 0 : 7.9]);
      const psg = Math.min(2520 - Math.round(alreadyPaid * 100), Math.round((grant + sale) * 100));
      const sevilla = winner === 'Freiburg' && sale ? 41 : 0;
      assert.equal(q.appearancePaid, psg / 100);
      assert.equal(q.guaranteesPaid, sevilla / 100);
      assert.equal(q.guaranteesOutstanding, (700 - sevilla) / 100);
      assert.equal(q.laterGuarantees, 1);
      Math.random = game.keyedRng('payday|' + summerSeed);
      const next = reload(cm.startNextSeason(closing));
      assert.equal(cm.careerLeagueOf(next).name, division);
      assert.equal(next.budget, q.opening);
      assert.equal(next.summerBudget.loanOptionIncome ?? 0, sale);
      assert.equal(next.squad.some(p => p.name === loan.player.name), !sale);
      const seller = transferInstalmentReceipts(next, 'Sevilla');
      assert.deepEqual([seller.received, seller.thisSeason, seller.due, seller.scheduled],
        [sevilla / 100, sevilla / 100, q.guaranteesOutstanding, 1]);
      assert.equal(seller.receipts.length, Number(sevilla > 0));
      for (const [bill, row] of [[q.appearancePayments[0], next.appearanceFees[0]], [q.payments[0], next.transferInstalments[0]]]) {
        assert.equal(row.id, bill.id);
        const receipts = row.payments.filter(p => p.season === 2 && p.week === 0);
        assert.deepEqual(receipts.map(p => p.amount), bill.paid ? [bill.paid] : []);
        assert.equal(Math.round((row.amount - row.paid) * 100), Math.round(bill.outstanding * 100));
      }
      assert.equal(JSON.stringify(closing), snapshot);
      stats.summers++;
      console.log('Playoff', winner, 'sale', sale, 'PSG', q.appearancePaid, 'Sevilla', q.guaranteesPaid, 'available', next.budget);
    }
    assert.equal(JSON.stringify(before), frozen);
  }
  console.log('Both legs and loan outcomes', stats);
  return cases;
}

// Equal sale prices must still lead to different transfer records and returning squads.
function soldPlayers(closing, next) {
  const sales = next.transferLog.filter(row => row.season === next.season && row.week === 0
    && !row.loan && row.from === closing.clubName && row.to !== 'a free transfer');
  let mask = 0;
  for (const [index, loan] of closing.loanedOut.entries()) {
    const bought = sales.filter(row => row.name === loan.player.name);
    const returned = next.squad.filter(player => player.name === loan.player.name);
    assert.equal(bought.length + returned.length, 1);
    if (bought.length) {
      assert.deepEqual([bought[0].to, bought[0].fee], [loan.club, loan.optionFee]);
      mask |= 1 << index;
    } else assert.equal(returned[0].id, loan.player.id);
  }
  assert.equal(sales.length, closing.loanedOut.filter((_, i) => mask & (1 << i)).length);
  assert.equal(next.loanedOut.length, 0);
  return mask;
}

// The second instalment cannot be collected a season early, even if the
// three sales have already cleared every other bill.
function checkFollowingLoanSeason({ game, checkTable, seasonEnd }, next, reload, seed, mask) {
  const { cm, summerFinanceQuote, transferInstalmentReceipts } = game;
  Math.random = game.keyedRng('options-second|' + seed);
  const follow = seasonEnd(next);
  checkTable(follow);
  const review = reload(follow.state);
  const [first, second] = review.transferInstalments;
  assert.deepEqual([first.due.season, second.due.season, second.paid, second.payments], [2, 3, 0, []]);
  const before = transferInstalmentReceipts(review, 'Sevilla');
  assert.equal(before.scheduled, 1);
  const snapshot = JSON.stringify(review);
  const later = summerFinanceQuote(review, follow.summary.position);
  assert.deepEqual([later.loanOptionIncome, later.laterGuarantees], [0, 0]);
  const third = reload(cm.startNextSeason(review));
  assert.equal(JSON.stringify(review), snapshot);
  assert.equal(third.season, 3);
  assert.equal(third.budget, later.opening);
  assert.equal(third.summerBudget.loanOptionIncome ?? 0, 0);
  const seller = transferInstalmentReceipts(third, 'Sevilla');
  // Two second-tier finishes cannot clear both instalments at the £5m reserve.
  const due = seed === 6 && mask < 2 ? [168, 155][mask] : 0;
  const previous = Math.round(before.received * 100);
  const paid = 800 - due - previous;
  assert.deepEqual([seller.received, seller.thisSeason, seller.due, seller.scheduled],
    [(800 - due) / 100, paid / 100, due / 100, 0]);
  assert.deepEqual([later.guaranteesDue, later.guaranteesPaid, later.guaranteesOutstanding],
    [(800 - previous) / 100, paid / 100, due / 100]);
  if (due) assert.equal(third.budget, 5);
  const bonus = review.appearanceFees[0];
  assert.deepEqual([later.appearancePaid, later.appearanceOutstanding], [(2520 - Math.round(bonus.paid * 100)) / 100, 0]);
  const balances = [2520, Math.min(700, 800 - due), Math.max(0, 100 - due)];
  const rows = [third.appearanceFees[0], ...third.transferInstalments];
  for (const [i, old] of [bonus, first, second].entries()) {
    const expected = [...old.payments];
    const amount = (balances[i] - Math.round(old.paid * 100)) / 100;
    if (amount) expected.push({ season: 3, week: 0, amount });
    assert.deepEqual([rows[i].id, rows[i].paid, rows[i].payments], [old.id, balances[i] / 100, expected]);
  }
  if (due) {
    // Both Sevilla bills are late now. Track the two rows through
    // collection, including any partial payments made during the season.
    const finish = seasonEnd(third);
    checkTable(finish);
    const last = reload(finish.state);
    const forecast = summerFinanceQuote(last, finish.summary.position);
    const fourth = reload(cm.startNextSeason(last));
    assert.equal(fourth.season, 4);
    assert.equal(fourth.budget, forecast.opening);
    const final = transferInstalmentReceipts(fourth, 'Sevilla');
    assert.deepEqual([final.received, final.due, final.scheduled], [8, 0, 0]);
    // The opening cup match can bring in more cash in week zero. The
    // ledger combines receipts on that date. Count each increase once.
    let recovered = 0;
    let clearedAt;
    for (const [i, row] of fourth.transferInstalments.entries()) {
      assert.equal(row.id, third.transferInstalments[i].id);
      assert.equal(row.paid, i === 0 ? 7 : 1);
      const original = third.transferInstalments[i];
      const past = payments => payments.filter(p => p.season < 3);
      assert.deepEqual(past(row.payments), past(original.payments));
      const current = row.payments.filter(p => p.season >= 3);
      const opening = original.payments.find(p => p.season === 3)?.amount ?? 0;
      if (opening) {
        assert.deepEqual([current[0].season, current[0].week], [3, 0]);
        assert.ok(current[0].amount >= opening);
      }
      const collected = current.reduce((sum, p) => sum + Math.round(p.amount * 100), 0) - Math.round(opening * 100);
      assert.equal(collected, Math.round(row.amount * 100) - Math.round(original.paid * 100));
      recovered += collected;
      if (i === 0) clearedAt = current.at(-1);
      else assert.ok(current[0].season > clearedAt.season ||
        (current[0].season === clearedAt.season && current[0].week >= clearedAt.week));
    }
    assert.equal(recovered, due);
    assert.deepEqual(fourth.appearanceFees, third.appearanceFees);
    assert.equal(fourth.summerBudget.loanOptionIncome ?? 0, 0);
    console.log('Sevilla recovered', due / 100, 'last receipt', final.receipts[0].season, final.receipts[0].week);
  }
  return due;
}

export function checkLoanPayments(tools) {
  const { game, seasonEnd, reopen, checkTable } = tools;
  const { cm, summerFinanceQuote, transferInstalmentReceipts } = game;
  const stats = { reloads: 0, peakChars: 0, summers: 0 };
  const reload = state => {
    const saved = reopen(state, stats);
    for (const key of ['transferLog', 'appearanceFees', 'transferInstalments', 'summerBudget']) {
      assert.deepEqual(saved[key], state[key] && JSON.parse(JSON.stringify(state[key])));
    }
    return saved;
  };
  const cases = [];
  // Seeds are indexed by the exact set of loans bought, not the cash total.
  for (const [seed, names, destinations, place, closingCash, alreadyPaid, seeds] of [
    [6, ['Mats Möller Daehli'], ['Atlético Madrid'], 6, 439, 0, [1, 4, 3, 21]],
    [2, ['Florian Kath'], ['Rennes'], 2, 501, 61, [1, 4, 3, 21]],
    [4, ['Florian Kath', 'Maximilian Philipp'], ['Marseille', 'Real Madrid'], 1, 500, 25, [2, 4, 3, 52, 1, 11, 23, 21]],
  ]) {
    let state = signUpToTwo(tools, 'Freiburg', 2015, 'playoff-fees|2015|Freiburg|2', 2, true);
    Math.random = game.keyedRng('next-loan|' + seed);
    for (const name of names) {
      const player = state.squad.find(p => p.name === name);
      assert.ok(player);
      assert.ok(!cm.loanOutRefusal(state, player.id));
      state = cm.loanOutPlayer(state, player.id);
    }
    assert.deepEqual(state.loanedOut.map(l => l.club), ['Lazio', ...destinations]);
    assert.deepEqual(state.loanedOut.map(l => l.optionFee), [7.9, ...names.map(() => 4.7)]);
    state = { ...state, xiIds: cm.autoPickXI(state.squad, cm.FORMATIONS[state.formationIndex]) };
    // A promotion changes the active league lists. Each replay must use
    // the registered clubs of this save, even after another career ended.
    const play = input => {
      assert.deepEqual(cm.engineRegistrations().overrides, input.leagueOverrides ?? null);
      Math.random = game.keyedRng('options-season|' + seed);
      const result = seasonEnd(input);
      checkTable(result);
      return result;
    };
    const continuous = play(structuredClone(state));
    const season = play(reload(state));
    assert.deepEqual(season.state.table, continuous.state.table);
    assert.deepEqual(season.state.budget, continuous.state.budget);
    assert.deepEqual(season.state.loanedOut, continuous.state.loanedOut);
    const closing = reload(season.state);
    const original = JSON.stringify(closing);
    assert.equal(season.summary.position, place);
    assert.equal(closing.budget, closingCash / 100);
    assert.equal(closing.appearanceFees[0].paid, alreadyPaid / 100);
    assert.ok(closing.loanedOut.every(l => l.ratingGains >= 3));
    assert.equal(seeds.length, 2 ** closing.loanedOut.length);
    const quotes = [];
    for (const [mask, summerSeed] of seeds.entries()) {
      const loans = closing.loanedOut.filter((_, index) => mask & (1 << index));
      const ids = loans.map(l => l.player.id);
      Math.random = () => assert.fail('A what-if comparison decided an actual option');
      const quote = summerFinanceQuote(closing, place, undefined, ids.length ? ids : undefined);
      if (ids.length > 1) assert.deepEqual(summerFinanceQuote(closing, place, undefined, [...ids].reverse()), quote);
      const income = loans.reduce((n, l) => n + Math.round(l.optionFee * 100), 0);
      const board = place <= 2 ? 1700 : 1000;
      const spare = closingCash + board + income - 500;
      const psg = Math.min(2520 - alreadyPaid, spare);
      const sevilla = Math.min(700, spare - psg);
      const opening = 500 + spare - psg - sevilla;
      assert.deepEqual([quote.allocation, quote.loanOptionIncome, quote.loanOptions, quote.appearancePaid,
        quote.guaranteesPaid, quote.guaranteesOutstanding, quote.laterGuarantees, quote.opening],
      [board / 100, income / 100, (790 + 470 * names.length - income) / 100, psg / 100,
        sevilla / 100, (700 - sevilla) / 100, 1, opening / 100]);
      assert.equal(JSON.stringify(closing), original);
      cm.registerLeagueOverrides(closing.leagueOverrides ?? null);
      Math.random = game.keyedRng('options-summer|' + summerSeed);
      const next = reload(cm.startNextSeason(closing));
      assert.equal(soldPlayers(closing, next), mask, 'The transfer log must identify the actual sales');
      assert.equal(next.summerBudget.loanOptionIncome ?? 0, income / 100);
      assert.equal(next.budget, opening / 100);
      const creditor = transferInstalmentReceipts(next, 'Sevilla');
      assert.deepEqual([creditor.received, creditor.thisSeason, creditor.due, creditor.scheduled],
        [sevilla / 100, sevilla / 100, (700 - sevilla) / 100, 1]);
      for (const [bill, row, payment] of [[quote.appearancePayments[0], next.appearanceFees[0], psg],
        [quote.payments[0], next.transferInstalments[0], sevilla]]) {
        assert.equal(row.id, bill.id);
        const ledger = row.payments.filter(p => p.season === 2 && p.week === 0);
        assert.deepEqual(ledger.map(p => p.amount), payment ? [payment / 100] : []);
        assert.equal(Math.round(100 * (row.amount - row.paid)), Math.round(100 * bill.outstanding));
      }
      assert.equal(JSON.stringify(closing), original);
      const due = checkFollowingLoanSeason(tools, next, reload, seed, mask);
      if (due) console.log('Sevilla arrears after second summer', seed, mask, due / 100);
      quotes.push(quote);
      stats.summers++;
    }
    console.log('Loan options', seed, 'outcomes', quotes.length, 'funds', quotes.map(q => q.opening).join(','));
    cases.push({ closing, quote: quotes[0], sold: quotes.at(-1), quotes });
  }
  console.log('Multiple loan options', stats);
  return cases;
}

// The same real transfer window as the relegation check, with three promoted
// buyers and one club that remains in the second tier as a control.
// Apply to each option holder before the first match, then keep the summer
// appointment through promotion. The new employer may also be a creditor.
export function checkLoanJobMoves(tools) {
  const { game, reopen, seasonEnd, checkTable } = tools;
  const { cm, transferPaymentOrder, transferInstalmentReceipts, worldRosterOwner } = game;
  const stats = { reloads: 0, peakChars: 0, moves: 0, following: 0 };
  const reload = state => {
    const saved = reopen(state, stats);
    for (const key of ['transferLog', 'appearanceFees', 'transferInstalments']) {
      assert.deepEqual(saved[key], JSON.parse(JSON.stringify(state[key])));
    }
    return saved;
  };
  let start = signUpToTwo({ ...tools, currentRules: true }, 'Freiburg', 2015, 'playoff-fees|2015|Freiburg|2', 2, true);
  Math.random = game.keyedRng('next-loan|4');
  for (const name of ['Florian Kath', 'Maximilian Philipp']) {
    const p = start.squad.find(player => player.name === name);
    assert.ok(!cm.loanOutRefusal(start, p.id));
    start = cm.loanOutPlayer(start, p.id);
  }
  const initial = reload({ ...start, xiIds: cm.autoPickXI(start.squad, cm.FORMATIONS[start.formationIndex]) });
  const cases = [];
  const clubs = ['Freiburg', 'Lazio', 'Marseille', 'Real Madrid'];
  for (const [team, budget] of [['Lazio', 26], ['Marseille', 15], ['Real Madrid', 101]]) {
    cm.registerLeagueOverrides(initial.leagueOverrides ?? null);
    Math.random = game.keyedRng('apply-loan|1');
    let state = reload(cm.applyForJob(initial, team));
    assert.equal(state.jobHunt.open.status, 'pending');
    Math.random = game.keyedRng('options-season|4');
    for (let week = 0; week < 3; week++) state = cm.playNextEntry(state, { skipHalftime: true }).state;
    assert.equal(state.jobHunt.open.status, 'accepted');
    const booked = reload(cm.joinClubInSummer(state));
    const season = seasonEnd(booked);
    checkTable(season);
    const closing = reload(season.state);
    assert.deepEqual([season.summary.position, closing.jobHunt.summerMove.club], [2, team]);
    assert.equal(game.summerFinanceQuote(closing, 2), null);
    assert.deepEqual(closing.loanedOut.map(l => [l.player.name, l.club, l.optionFee, l.player.rating]), [
      ['Amir Falahen', 'Lazio', 7.9, 78], ['Florian Kath', 'Marseille', 4.7, 76], ['Maximilian Philipp', 'Real Madrid', 4.7, 75],
    ]);
    assert.deepEqual(closing.appearanceFees.map(r => [r.buyer, r.seller, r.amount, r.paid]), [['Freiburg', 'Sassuolo', 23.3, 0.57]]);
    const original = JSON.stringify(closing);
    const audit = (next, mask, year) => {
      assert.deepEqual([next.clubName, next.season, next.week, next.loanedOut.length], [team, year, 0, 0]);
      assert.deepEqual(transferPaymentOrder(next), { rows: [], due: 0, later: 0 });
      assert.deepEqual(next.appearanceFees, closing.appearanceFees);
      assert.deepEqual(next.transferInstalments, closing.transferInstalments);
      assert.deepEqual(transferInstalmentReceipts(next, 'Marseille'), {
        received: 0, thisSeason: 0, due: year === 2 ? 12.5 : 13.5, scheduled: year === 2 ? 1 : 0, receipts: [],
      });
      const sales = next.transferLog.filter(r => r.season === 2 && r.week === 0 && r.from === 'Freiburg' && !r.loan);
      assert.deepEqual(sales.map(r => [r.name, r.to, r.fee]), closing.loanedOut.filter((_, i) => mask & (1 << i))
        .map(l => [l.player.name, l.club, l.optionFee]));
      const rosters = clubs.map(club => [club, cm.worldRosterFor(next, club)]);
      for (const [i, { player, club }] of closing.loanedOut.entries()) {
        const key = player.worldRosterKey;
        assert.ok(key);
        const owner = mask & (1 << i) ? club : 'Freiburg';
        assert.equal(worldRosterOwner(next, key), owner);
        const matches = rosters.flatMap(([name, roster]) => roster.filter(p => p.worldRosterKey === key).map(p => [name, p]));
        assert.deepEqual(matches.map(([name, p]) => [name, p.n, p.a]), [[owner, player.name, player.age + year - 1]]);
        if (year === 2) assert.equal(matches[0][1].r, player.rating);
        const squad = next.squad.filter(p => p.worldRosterKey === key);
        assert.deepEqual(squad.map(p => [p.name, p.rating, p.contractYears, !!p.onLoan]),
          team === owner ? [[player.name, matches[0][1].r, 6 - year, false]] : []);
        assert.ok(!next.freeAgents?.some(p => p.name === player.name));
      }
    };
    for (const [mask, seed] of [2, 4, 3, 52, 1, 11, 23, 21].entries()) {
      cm.registerLeagueOverrides(closing.leagueOverrides ?? null);
      Math.random = game.keyedRng('options-summer|' + seed);
      const next = reload(cm.startNextSeason(closing));
      assert.equal(next.budget, budget);
      assert.equal(next.summerBudget, undefined);
      assert.equal(next.history.at(-1).club, 'Freiburg');
      audit(next, mask, 2);
      stats.moves++;
      if (mask === 7) {
        cases.push({ closing, next, appointment: true }, { closing, next, appointment: false });
        Math.random = game.keyedRng('switch-follow|' + team);
        const following = seasonEnd(next);
        checkTable(following);
        const review = reload(following.state);
        audit(reload(cm.startNextSeason(review)), mask, 3);
        stats.following++;
      }
      assert.equal(JSON.stringify(closing), original);
    }
  }
  console.log('Manager moves to loan buyers', stats);
  return cases;
}

/** Leave, manage each loan buyer and then return to the original club by application. */
export function checkFreiburgReturn({ game, reopen, seasonEnd, checkTable }, fixtures) {
  const { cm, transferInstalmentReceipts, transferPaymentOrder, worldRosterView, worldRosterOwner } = game;
  const stats = { reloads: 0, peakChars: 0, weeks: 0, returns: 0, immediate: 0, seasons: 0 };
  const cases = [];
  const reload = state => {
    const saved = reopen(state, stats);
    for (const key of ['appearanceFees', 'transferInstalments', 'transferLog']) {
      assert.deepEqual(saved[key], JSON.parse(JSON.stringify(state[key])));
    }
    return saved;
  };
  const units = amount => Math.round(amount * 100);
  function audit(state) {
    const [fee] = state.appearanceFees;
    const [first, second] = state.transferInstalments;
    assert.deepEqual([fee.seller, first.seller, second.seller], ['Sassuolo', 'Marseille', 'Marseille']);
    assert.deepEqual([fee.amount, first.amount, second.amount], [23.3, 12.5, 1]);
    for (const row of [fee, first, second]) {
      assert.equal(row.buyer, 'Freiburg');
      assert.ok(row.paid <= row.amount);
      assert.equal(row.payments.reduce((sum, p) => sum + units(p.amount), 0), units(row.paid));
    }
    if (first.paid) assert.equal(fee.status, 'paid');
    if (second.paid) assert.equal(first.paid, first.amount);
    const paid = units(first.paid) + units(second.paid);
    const receipts = transferInstalmentReceipts(state, 'Marseille');
    assert.equal(units(receipts.received), paid);
    assert.equal(units(receipts.due) + units(receipts.scheduled), 1350 - paid);
    assert.equal(units(transferPaymentOrder(state, 'Freiburg').due), units(receipts.due));
    assert.equal(units(receipts.thisSeason), [first, second].flatMap(r => r.payments)
      .reduce((sum, p) => sum + (p.season === state.season ? units(p.amount) : 0), 0));
    return [fee.paid, first.paid, second.paid];
  }
  for (const { next, closing } of fixtures.filter(x => x.appointment)) {
    const club = next.clubName;
    const start = reload(next);
    Math.random = game.keyedRng('apply-loan|1');
    let state = reload(cm.applyForJob(start, 'Freiburg'));
    assert.equal(state.jobHunt.open.status, 'pending');
    Math.random = game.keyedRng('switch-follow|' + club);
    for (let week = 0; week < 3; week++) state = cm.playNextEntry(state, { skipHalftime: true }).state;
    const accepted = reload(state);
    assert.equal(accepted.jobHunt.open.status, 'accepted');
    const season = seasonEnd(reload(cm.joinClubInSummer(accepted)));
    checkTable(season);
    const review = reload(season.state);
    assert.equal(review.jobHunt.summerMove.club, 'Freiburg');
    assert.equal(game.summerFinanceQuote(review, season.summary.position), null);
    for (const s of [accepted, review]) {
      assert.deepEqual(audit(s), [0.57, 0, 0]);
      assert.deepEqual(s.appearanceFees, next.appearanceFees);
      assert.deepEqual(s.transferInstalments, next.transferInstalments);
      assert.equal(transferPaymentOrder(s, 'Freiburg', true).due, 13.5);
    }
    if (club === 'Lazio') cases.push({ closing: accepted, returnJob: 'offer' }, { closing: review, returnJob: 'review' });
    state = reload(cm.startNextSeason(review));
    assert.deepEqual([state.clubName, state.season, state.week, state.budget], ['Freiburg', 3, 0, 5]);
    assert.deepEqual(audit(state), [6.57, 0, 0]);
    assert.deepEqual(state.transferInstalments, next.transferInstalments);
    stats.returns++;
    const summers = {
      Lazio: [[20.99, 0, 0], [23.3, 12.5, 0.07], [23.3, 12.5, 1]],
      Marseille: [[23.3, 3.17, 0], [23.3, 12.5, 1]],
      'Real Madrid': [[22.59, 0, 0], [23.3, 12.5, 1]],
    };
    for (const expected of summers[club]) {
      const roster = worldRosterView(state);
      for (const loan of closing.loanedOut) {
        const key = loan.player.worldRosterKey;
        const record = roster.records.filter(r => r.key === key);
        assert.equal(record.length, 1);
        assert.equal(worldRosterOwner(state, key), loan.club);
        assert.deepEqual([record[0].owner, record[0].player.contractYears], [loan.club, 6 - state.season]);
        assert.ok(!state.squad.some(p => p.worldRosterKey === key));
      }
      let outcome;
      for (let guard = 0; guard < 500; guard++) {
        const tick = cm.playNextEntry(state, { skipHalftime: true });
        state = tick.state;
        audit(state);
        stats.weeks++;
        if (tick.kind === 'seasonOver') {
          outcome = cm.finishSeason(state);
          break;
        }
      }
      assert.ok(outcome);
      checkTable(outcome);
      const end = reload(outcome.state);
      audit(end);
      state = reload(cm.startNextSeason(end));
      assert.deepEqual(audit(state), expected);
      stats.seasons++;
    }
    assert.equal(state.budget, { Lazio: 18.73, Marseille: 16.94, 'Real Madrid': 13.12 }[club]);
    assert.deepEqual(transferPaymentOrder(state), { rows: [], due: 0, later: 0 });
    assert.equal(transferInstalmentReceipts(state, 'Marseille').received, 13.5);
    // Take the same job straight away. Old careers still collect instalments
    // before the next matchday can pay any appearance claims.
    const transfer = { Lazio: 521, Marseille: 522, 'Real Madrid': 526 }[club];
    for (const legacy of [false, true]) {
      const application = reload(accepted);
      if (legacy) delete application.exactTransferCosts;
      if (club === 'Lazio') cases.push({ closing: application, returnJob: legacy ? 'legacy' : 'now' });
      Math.random = game.keyedRng('return_now|' + club);
      let now = reload(game.joinClubNow(application));
      assert.deepEqual([now.clubName, now.season, now.week, now.budget], ['Freiburg', 2, 3, 5]);
      assert.equal(now.exactTransferCosts, legacy ? undefined : 1);
      const balances = legacy ? [57, transfer, 0] : [57 + transfer, 0, 0];
      const payments = saved => [saved.appearanceFees[0], ...saved.transferInstalments].map(row => units(row.paid));
      assert.deepEqual(payments(now), balances);
      assert.equal(units(transferInstalmentReceipts(now, 'Marseille').received), balances[1]);
      assert.deepEqual(payments(application), [57, 0, 0]);
      for (let i = 0; i < 3; i++) now = cm.playNextEntry(now, { skipHalftime: true }).state;
      const resumed = reload(now);
      const [amount, first, second] = payments(resumed);
      assert.ok(amount > balances[0]);
      assert.deepEqual([first, second], balances.slice(1));
      for (const loan of closing.loanedOut) {
        const key = loan.player.worldRosterKey;
        assert.equal(worldRosterOwner(resumed, key), loan.club);
        assert.ok(!resumed.squad.some(p => p.worldRosterKey === key));
      }
      stats.immediate++;
    }
  }
  assert.equal(stats.returns, 3);
  assert.equal(stats.immediate, 6);
  console.log('Managers returning to Freiburg', stats);
  return cases;
}

export function checkPromotedPayments(tools) {
  const { game, reopen, seasonEnd, checkTable } = tools;
  const { cm, transferPaymentOrder } = game;
  const stats = { reloads: 0, peakChars: 0, seasons: 0, bills: 0, scenarios: 0 };
  const cases = [];
  const reopenWithFees = state => {
    const reopened = reopen(state, stats);
    assert.deepEqual(reopened.transferInstalments, state.transferInstalments);
    assert.deepEqual(reopened.leagueOverrides, state.leagueOverrides);
    return reopened;
  };
  for (const [year, club, places, divisions, openings, arrears] of [
    [2005, 'Bochum', [1, 3, 15], [1, 1, 1], [5, 8.83, 20], 8.81],
    [2010, 'Hertha BSC', [1, 7, 18], [1, 1, 2], [5.53, 36.34, 41.42], 0],
    [2015, 'Freiburg', [2, 4, 18], [1, 1, 2], [5, 9.58, 20], 15.14],
    [2020, 'Hamburg', [10, 8, 5], [2, 2, 2], [5, 11.2, 20], 7.31],
  ]) {
    let state = reopenWithFees(signUpToTwo(tools, club, year, ['promotion-fees', year, club, 1].join('|'), year === 2020 ? 1 : 2));
    assert.equal(cm.careerLeagueOf(state).id, 'zweite' + year);
    assert.equal(state.transferInstalments.length, year === 2020 ? 2 : 4);
    for (const [index, position] of places.entries()) {
      const end = seasonEnd(state);
      checkTable(end);
      assert.equal(end.summary.position, position, club + ' season ' + (index + 1));
      const closing = reopenWithFees(end.state);
      const frozen = JSON.stringify(closing);
      const quote = game.summerFinanceQuote(closing, position);
      assert.equal(JSON.stringify(closing), frozen);
      const top = divisions[index] === 1;
      assert.equal(quote.divisionBasis, 'settled');
      const random = Math.random;
      try {
        Math.random = () => { throw Error('A finish comparison used randomness'); };
        const startedTop = index > 0 && divisions[index - 1] === 1;
        const playoff = year + index >= 2008;
        for (let place = 1; place <= 18; place++) {
          const estimate = game.summerFinanceQuote(closing, place);
          const topFlight = startedTop ? place <= (playoff ? 16 : 15) : place <= (playoff ? 2 : 3);
          const tie = playoff && place === (startedTop ? 16 : 3);
          if (place === position) assert.deepEqual(estimate, quote);
          else {
            assert.equal(estimate.divisionBasis, tie ? 'playoff' : 'projected');
            assert.equal(estimate.division, topFlight ? 'Bundesliga' : '2. Bundesliga');
          }
          assert.equal(estimate.payments.reduce((sum, p) => sum + Math.round(p.paid * 100), 0),
            Math.round(estimate.guaranteesPaid * 100));
          if (year === 2015 && index === 0 && place <= 2) assert.equal(estimate.guaranteesPaid, 17.36);
          stats.scenarios++;
        }
      } finally {
        Math.random = random;
      }
      assert.equal(JSON.stringify(closing), frozen);
      assert.equal(quote.division, top ? 'Bundesliga' : '2. Bundesliga');
      assert.equal(quote.opening, openings[index]);
      assert.equal(quote.guaranteesOutstanding, index === 0 ? arrears : 0);
      assert.equal(quote.laterGuarantees, index === 0 ? (year === 2020 ? 1 : 2) : 0);
      const order = transferPaymentOrder(closing, club, true);
      assert.equal(quote.guaranteesDue, order.due);
      assert.deepEqual(quote.payments.map(p => p.id), order.rows.filter(r => r.season <= closing.season + 1).map(r => r.id));
      if (year === 2015 && index < 2 || year === 2020 && !index) {
        cases.push({ closing: structuredClone(closing), quote });
      }

      state = reopenWithFees(cm.startNextSeason(closing));
      assert.equal(cm.careerLeagueOf(state).id, (top ? 'bundesliga' : 'zweite') + year);
      assert.equal(state.budget, quote.opening);
      assert.equal(transferPaymentOrder(state).due, quote.guaranteesOutstanding);
      let total = 0;
      for (const bill of quote.payments) {
        const original = closing.transferInstalments.find(r => r.id === bill.id);
        const actual = state.transferInstalments.find(r => r.id === bill.id);
        const payment = actual.payments.find(p => p.season === state.season && p.week === 0);
        assert.equal(bill.paid, payment?.amount ?? 0);
        assert.equal(Math.round((actual.paid - original.paid) * 100), Math.round(bill.paid * 100));
        assert.equal(Math.round((actual.amount - actual.paid) * 100), Math.round(bill.outstanding * 100));
        total += Math.round(bill.paid * 100);
        stats.bills++;
      }
      assert.equal(total, Math.round(quote.guaranteesPaid * 100));
      stats.seasons++;
      console.log('Promoted buyer', year, club, position, quote.division, quote.opening, quote.guaranteesOutstanding);
    }
    assert.ok(state.transferInstalments.every(r => r.paid === r.amount));
  }
  assert.equal(cases.length, 3);
  assert.equal(stats.scenarios, 216);
  console.log('Promotion and fee receipts', stats);
  return cases;
}

// Keep the real market, asks, signing bonuses, table, summer budget and applications.
// A second appointment with no ledger is a control for the new employer's allocation.
export function checkRelegationPayments({ game, storage, reopen, seasonEnd, checkTable }) {
  const { cm, transferPaymentOrder, transferInstalmentReceipts } = game;
  const stats = { reloads: 0, peakChars: 0 };
  const buyer = 'Darmstadt';
  const paid = state => state.transferInstalments.map(r => r.paid);

  function reload(state) {
    const next = reopen(state, stats);
    assert.deepEqual(next.transferInstalments, state.transferInstalments);
    return next;
  }

  function signTwoPlayers() {
    const state = signUpToTwo({ game, storage }, buyer, 2015, 'arrears|2015|Darmstadt|1');
    assert.equal(state.transferInstalments.length, 4);
    assert.deepEqual(state.seasonSignings.map(r => [r.fee, r.bonus]), [[0.5, 4.7], [0.5, 2.3]]);
    return reload(state);
  }

  function finish(state) {
    const end = seasonEnd(state);
    checkTable(end);
    const before = JSON.stringify(end.state);
    const random = Math.random;
    let quote;
    try {
      Math.random = () => assert.fail('Forecast consumed a random draw');
      quote = game.summerFinanceQuote(end.state, end.summary.position);
    } finally {
      Math.random = random;
    }
    assert.equal(JSON.stringify(end.state), before);
    return { end, quote };
  }

  function seed(n) {
    Math.random = () => ((n = (Math.imul(n, 1664525) + 1013904223) >>> 0) / 4294967296);
  }
  function apply(state, target) {
    let submitted;
    for (let i = 1; i <= 160; i++) {
      seed(Math.imul(i, 2654435761));
      const applied = cm.applyForJob(state, target);
      if (applied?.jobHunt?.open?.roll < 0.05) { submitted = applied; break; }
    }
    assert.ok(submitted, 'Cannot apply to ' + target);
    for (let i = 0; i < 10 && submitted.jobHunt?.open?.status === 'pending'; i++) {
      seed(300 + i);
      submitted = cm.playNextEntry(submitted, { skipHalftime: true }).state;
    }
    assert.equal(submitted.jobHunt.open.status, 'accepted');
    submitted = reload(submitted);
    seed(241);
    const control = structuredClone(submitted);
    delete control.transferInstalments;
    const baseline = game.joinClubNow(control);
    seed(241);
    const hired = game.joinClubNow(submitted);
    assert.equal(hired.clubName, target);
    assert.equal(game.joinClubNow(hired), null);
    return { hired: reload(hired), submitted, baseline };
  }

  const { end, quote } = finish(signTwoPlayers());
  assert.equal(end.summary.position, 18);
  assert.deepEqual([quote.division, quote.divisionBasis], ['2. Bundesliga', 'settled']);
  // The original top-flight opening has no stored second division. Check
  // hypothetical finishes against the same review before taking another job.
  const beforeComparison = JSON.stringify(end.state);
  for (const [place, division, basis] of [
    [15, 'Bundesliga', 'projected'], [16, 'Bundesliga', 'playoff'], [17, '2. Bundesliga', 'projected'],
  ]) {
    const alternative = game.summerFinanceQuote(end.state, place);
    assert.deepEqual([alternative.division, alternative.divisionBasis], [division, basis]);
  }
  assert.equal(JSON.stringify(end.state), beforeComparison);
  assert.deepEqual([quote.guaranteesDue, quote.guaranteesPaid, quote.guaranteesOutstanding,
    quote.laterGuarantees, quote.opening], [27.5, 9.8, 17.7, 2, 5]);
  const next = reload(cm.startNextSeason(end.state));
  assert.equal(cm.careerLeagueOf(next).id, 'zweite2015');
  assert.equal(next.budget, quote.opening);
  assert.deepEqual(paid(next), [9.8, 0, 0, 0]);

  const away = apply(next, 'Bologna');
  assert.equal(away.hired.budget, away.baseline.budget);
  assert.equal(away.hired.budget, 8.73);
  assert.deepEqual(paid(away.hired), [10.33, 0, 0, 0]);
  assert.equal(transferInstalmentReceipts(away.hired).received, 10.33);
  assert.equal(transferPaymentOrder(away.hired).due, 0);
  const { submitted: offer, hired: back, baseline } = apply(away.hired, buyer);
  const now = transferPaymentOrder(offer, buyer);
  const summer = transferPaymentOrder(offer, buyer, true);
  assert.deepEqual([now.due, now.later, summer.due, summer.later], [17.17, 2, 19.17, 0]);
  assert.deepEqual(now.rows.map(r => [r.seller, r.player, r.balance, r.late]), [
    ['Bologna', 'Mattia Destro', 6.67, true], ['Barcelona', 'Claudio Bravo', 10.5, true],
    ['Bologna', 'Mattia Destro', 1, false], ['Barcelona', 'Claudio Bravo', 1, false],
  ]);
  assert.equal(cm.careerLeagueOf(back).id, 'zweite2015');
  assert.deepEqual([baseline.budget, back.budget], [9.03, 5]);
  assert.deepEqual(paid(back), [14.36, 0, 0, 0]);
  assert.equal(transferInstalmentReceipts(back, 'Bologna').received, 14.36);
  assert.equal(transferInstalmentReceipts(back, 'Barcelona').received, 0);
  const replay = structuredClone(back);
  const second = finish(back);
  const yearThree = reload(cm.startNextSeason(second.end.state));
  assert.equal(second.end.summary.position, 6);
  assert.deepEqual([second.quote.division, second.quote.guaranteesDue, second.quote.guaranteesPaid,
    second.quote.guaranteesOutstanding, second.quote.opening], ['2. Bundesliga', 11.58, 11.58, 0, 6.43]);
  assert.equal(yearThree.budget, second.quote.opening);
  assert.equal(cm.careerLeagueOf(yearThree).id, 'zweite2015');
  assert.deepEqual(paid(yearThree), [17, 1, 10.5, 1]);
  assert.equal(transferInstalmentReceipts(yearThree, 'Bologna').received, 18);
  assert.equal(transferInstalmentReceipts(yearThree, 'Barcelona').received, 11.5);
  assert.deepEqual(transferPaymentOrder(yearThree), { due: 0, later: 0, rows: [] });

  seed(241);
  const booked = reload(cm.joinClubInSummer(offer));
  const waiting = seasonEnd(booked);
  checkTable(waiting);
  const review = reload(waiting.state);
  assert.equal(review.jobHunt.summerMove.club, buyer);
  assert.deepEqual(paid(review), [10.33, 0, 0, 0]);
  assert.equal(transferPaymentOrder(review, buyer, true).due, 19.17);
  const hired = reload(cm.startNextSeason(review));
  assert.equal(hired.clubName, buyer);
  assert.equal(cm.careerLeagueOf(hired).id, 'zweite2015');
  assert.deepEqual(paid(hired), [14.33, 0, 0, 0]);
  assert.equal(hired.budget, 5);
  assert.equal(transferPaymentOrder(hired).due, 15.17);

  seed(241);
  const pending = reload(seasonEnd(offer).state);
  assert.equal(pending.jobHunt.open.status, 'accepted');
  assert.ok(pending.pendingSummary.offers.some(row => row.club === buyer));
  const accepted = reload(cm.startNextSeason(pending, buyer));
  assert.equal(accepted.clubName, buyer);
  assert.equal(cm.careerLeagueOf(accepted).id, 'zweite2015');
  assert.equal(accepted.budget, hired.budget);
  assert.deepEqual(accepted.transferInstalments, hired.transferInstalments);

  // Same accepted job, but a 17th-place season instead of sixth.
  // No fresh budget is available between the two overdue agreements.
  seed(2);
  const poor = finish(replay);
  assert.equal(poor.end.summary.position, 17);
  assert.deepEqual([poor.quote.guaranteesDue, poor.quote.guaranteesPaid,
    poor.quote.guaranteesOutstanding, poor.quote.opening], [11.74, 10, 1.74, 5]);
  const short = reload(cm.startNextSeason(poor.end.state));
  assert.equal(short.budget, poor.quote.opening);
  assert.deepEqual(paid(short), [17, 0.26, 10.5, 0]);
  assert.equal(transferPaymentOrder(short).due, 1.74);
  assert.deepEqual(transferPaymentOrder(short).rows.map(row => [row.seller, row.balance]),
    [['Bologna', 0.74], ['Barcelona', 1]]);
  const recovered = finish(short);
  assert.equal(recovered.end.summary.position, 17);
  assert.deepEqual(paid(recovered.end.state), [17, 1, 10.5, 1]);
  assert.equal(recovered.quote.guaranteesDue, 0);
  assert.equal(recovered.quote.opening, 17.59);
  const clear = reload(cm.startNextSeason(recovered.end.state));
  assert.equal(clear.budget, recovered.quote.opening);
  assert.deepEqual(clear.transferInstalments, recovered.end.state.transferInstalments);
  console.log('Relegation, seller and buyer handovers', stats);
  return { offer, review, pending };
}

async function inspectForecast({ page, press, read, capture, resume, key, state, quote, sold, quotes, width }) {
  const fmt = amount => '£' + Math.round(amount * 1e6).toLocaleString('en-GB');
  await press(page.locator('summary').filter({ hasText: 'Summer budget forecast' }));
  const forecast = page.getByRole('region', { name: 'Summer budget forecast' });
  const finish = forecast.getByLabel('First league finish');
  const value = name => forecast.locator('tr').filter({ hasText: name }).locator('td').first().textContent();
  const confirmed = quote.division + ' (confirmed)';
  assert.equal(await finish.inputValue(), String(state.pendingSummary.position));
  assert.equal(await value('Division used'), confirmed);
  assert.equal(await value('Opening budget'), fmt(quote.opening));
  await press(forecast.locator('summary').filter({ hasText: 'Who gets paid next summer?' }));
  const schedule = forecast.getByRole('region', { name: 'Projected transfer payments' });
  await schedule.waitFor();
  if (quotes) {
    const other = forecast.getByLabel('Second league finish');
    const alternate = await other.inputValue();
    const picks = forecast.getByRole('group', { name: 'Which loan deals go through?' });
    const boxes = picks.getByRole('checkbox');
    const pair = name => forecast.locator('tr').filter({ hasText: name }).locator('td').allTextContents();
    const count = state.loanedOut.length;
    assert.equal(await boxes.count(), count);
    for (const [i, l] of state.loanedOut.entries()) {
      const label = await picks.locator('label').nth(i).innerText();
      assert.ok(label.includes(l.player.name) && label.includes(l.club + ' · ' + fmt(l.optionFee)));
      assert.equal(await boxes.nth(i).isChecked(), false);
    }
    let mask = 0;
    const toggle = async index => {
      const box = boxes.nth(index);
      if (width === 320) await press(box);
      else await box.press('Space');
      mask ^= 1 << index;
      assert.equal(await box.isChecked(), !!(mask & (1 << index)));
      const expected = quotes[mask];
      const n = state.loanedOut.filter((_, i) => mask & (1 << i)).length;
      assert.equal(await other.count(), 0);
      assert.deepEqual(await pair('Division used'), [confirmed, confirmed]);
      assert.deepEqual(await pair('Loan sale income'), [fmt(0), fmt(expected.loanOptionIncome)]);
      assert.deepEqual(await pair('Opening budget'), [fmt(quote.opening), fmt(expected.opening)]);
      assert.deepEqual(await forecast.locator('thead th').allTextContents(), ['Transfer budget', 'All return', n + ' sold']);
      const message = await forecast.locator('[aria-live="polite"]').innerText();
      assert.ok(message.includes('you get ' + fmt(expected.loanOptionIncome)));
      const extra = expected.appearancePaid + expected.guaranteesPaid - quote.appearancePaid - quote.guaranteesPaid;
      assert.ok(message.includes('pay off ' + fmt(extra) + ' more'));
      assert.ok(message.includes(quote.opening === expected.opening
        ? 'budget stays at ' + fmt(quote.opening) : 'start with ' + fmt(expected.opening - quote.opening) + ' more'));
    };
    // Visit every non-empty subset, changing just one box each time.
    for (let i = 1; i < quotes.length; i++) await toggle(Math.log2(i & -i));
    await press(picks.getByRole('button', { name: 'Clear sales and compare finishes' }));
    assert.equal(await other.inputValue(), alternate);
    assert.equal(await picks.locator('input:checked').count(), 0);
    assert.deepEqual(await pair('Loan sale income'), []);
    mask = 0;
    for (let i = count - 1; i >= 0; i--) await toggle(i);
    await picks.evaluate(el => el.scrollIntoView({ block: 'start', behavior: 'instant' }));
    await capture('options-' + state.pendingSummary.position);
  } else if (sold) {
    const option = forecast.getByLabel('Loan sale comparison');
    const other = forecast.getByLabel('Second league finish');
    const loan = state.loanedOut[0];
    assert.ok((await option.innerText()).includes(loan.player.name + ' · ' + loan.club + ' · ' + fmt(loan.optionFee)));
    assert.equal(await option.inputValue(), '');
    const alternate = await other.inputValue();
    const pair = name => forecast.locator('tr').filter({ hasText: name }).locator('td').allTextContents();
    for (let round = 0; round < 2; round++) {
      await option.selectOption(loan.player.id);
      assert.equal(await other.count(), 0);
      assert.deepEqual(await pair('Division used'), [confirmed, confirmed]);
      assert.deepEqual(await pair('Loan sale income'), [fmt(0), fmt(loan.optionFee)]);
      assert.deepEqual(await pair('Opening budget'), [fmt(quote.opening), fmt(sold.opening)]);
      assert.deepEqual(await forecast.locator('thead th').allTextContents(), ['Transfer budget', 'Returns', 'Sold']);
      if (round === 0) {
        await option.selectOption('');
        assert.equal(await other.inputValue(), alternate);
        assert.deepEqual(await pair('Loan sale income'), []);
      }
    }
  } else {
    await inspectProjectedDivisions({ finish, value, state, forecast, confirmed });
  }
  const rows = schedule.locator('li');
  const bills = q => [...q.appearancePayments, ...q.payments];
  assert.equal(await rows.count(), bills(quote).length);
  for (const [index, bill] of bills(quote).entries()) {
    const row = rows.nth(index);
    assert.equal(await row.locator('p').first().textContent(), (index + 1) + '. ' + bill.seller);
    assert.ok((await row.innerText()).includes(bill.player));
    assert.ok((await row.innerText()).includes(fmt(bill.balance) + ' due'));
    for (const [side, q] of (sold ? [quote, sold] : [quote]).entries()) {
      const item = bills(q)[index];
      assert.equal(bill.id, item.id);
      assert.deepEqual(await row.locator('dd').nth(side).locator('span').allTextContents(),
        [fmt(item.paid) + ' paid', item.outstanding ? fmt(item.outstanding) + ' still owed' : 'Paid in full']);
    }
  }
  await schedule.evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
  await capture(quotes ? 'options-payments-' + state.pendingSummary.position : sold ? 'playoff-' + (quote.division === 'Bundesliga' ? 'up' : 'stay') : 'forecast-' + state.clubName + '-' + state.season);
  const unchanged = await read();
  for (const field of ['budget', 'loanedOut', 'transferInstalments', 'appearanceFees'])
    assert.deepEqual(unchanged[field], state[field]);
  const expiring = page.locator('[data-cm-deals-rest]');
  if (await expiring.count() && await expiring.isEnabled()) await press(expiring);
  await press(page.getByRole('button', { name: 'Continue to Season ' + (state.season + 1) }).first());
  await page.getByTestId('cm-show-slots').waitFor();
  await page.waitForFunction(({ k, next }) => JSON.parse(localStorage.getItem(k))?.season === next, { k: key, next: state.season + 1 });
  const saved = await read();
  const actualQuote = quotes ? quotes[soldPlayers(state, saved)] : sold && saved.summerBudget.loanOptionIncome ? sold : quote;
  assert.equal(saved.summerBudget.loanOptionIncome ?? 0, actualQuote.loanOptionIncome);
  assert.equal(saved.budget, actualQuote.opening);
  for (const bill of bills(actualQuote)) {
    const ledger = 'threshold' in bill ? saved.appearanceFees : saved.transferInstalments;
    const actual = ledger.find(r => r.id === bill.id);
    const payments = actual.payments.filter(p => p.season === saved.season && p.week === 0);
    assert.deepEqual(payments.map(p => p.amount), bill.paid ? [bill.paid] : []);
    assert.equal(Math.round((actual.amount - actual.paid) * 100), Math.round(bill.outstanding * 100));
  }
  await resume(saved);
  assert.deepEqual((await read()).appearanceFees, saved.appearanceFees);
  if (quotes) assert.deepEqual((await read()).transferLog, saved.transferLog);
  console.log('Summer receipts', state.clubName, state.season, width, quote.division, saved.budget, actualQuote.loanOptionIncome);
}

async function inspectProjectedDivisions({ finish, value, state, forecast, confirmed }) {
  await finish.selectOption('18');
  assert.doesNotMatch(await value('Division used'), /confirmed/);
  assert.equal(await value('Division used'), '2. Bundesliga (projected)');
  await finish.selectOption(state.season === 1 ? '3' : '16');
  assert.equal(await value('Division used'), (state.season === 1 ? '2. Bundesliga' : 'Bundesliga') + ' (playoff)');
  await forecast.getByText(/A playoff decides your division/).waitFor();
  await finish.selectOption('1');
  assert.equal(await value('Division used'), 'Bundesliga (projected)');
  assert.equal(await forecast.getByText(/A playoff decides your division/).count(), 0);
  await finish.selectOption(String(state.pendingSummary.position));
  assert.equal(await value('Division used'), confirmed);

}

export function inspectArrears(key, cases) {
  return inspectPayments(key, cases, false);
}

export function inspectPromotedPayments(key, cases) {
  return inspectPayments(key, cases, true);
}

async function inspectReturnJob({ page, press, resume, read, key, capture, label, width, tile }) {
  const { closing, returnJob } = label;
  const immediate = returnJob === 'now' || returnJob === 'legacy';
  const offer = returnJob === 'offer' || immediate;
  if (offer) await press(tile('Manager'));
  const region = page.getByRole('region', { name: 'Transfer payment order' });
  await region.waitFor();
  if (offer) {
    assert.deepEqual(await region.locator('dd').allTextContents(), ['£35,230,000', '£36,230,000']);
  } else {
    assert.match(await region.innerText(), /£36,230,000 due when you start next season/);
  }
  if (returnJob === 'legacy') {
    assert.match(await region.innerText(), /Join now and the club pays instalments first/);
    assert.equal(await region.locator('summary').innerText(), 'Summer payment order (3)');
  }
  if (offer) {
    const amounts = await region.locator('dd').evaluateAll(nodes => nodes.map(n => n.getBoundingClientRect().bottom));
    assert.equal(amounts[0], amounts[1]);
  }
  await press(region.locator('summary'));
  const rows = region.locator('li');
  assert.equal(await rows.count(), 3);
  for (const [index, parts] of [
    ['Sassuolo', '£22,730,000', 'Domenico Berardi', 'Appearance fee'],
    ['Marseille', '£12,500,000', 'Lucas Silva'],
    ['Marseille', '£1,000,000', 'Lucas Silva'],
  ].entries()) {
    const text = await rows.nth(index).innerText();
    for (const part of parts) assert.ok(text.includes(part), text + ' missing ' + part);
  }
  await region.evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
  await capture('freiburg-return-' + returnJob);
  assert.deepEqual((await read()).appearanceFees, closing.appearanceFees);
  const button = immediate ? /Join Freiburg now/ : offer ? /Join in the summer/ : /Start Season 3 at Freiburg/;
  await press(page.getByRole('button', { name: button }).first());
  if (immediate) {
    await page.waitForFunction(k => JSON.parse(localStorage.getItem(k))?.clubName === 'Freiburg', key);
  } else if (offer) {
    await page.waitForFunction(k => JSON.parse(localStorage.getItem(k))?.jobHunt?.summerMove?.club === 'Freiburg', key);
  } else {
    await page.waitForFunction(k => JSON.parse(localStorage.getItem(k))?.season === 3, key);
  }
  const saved = await read();
  if (!immediate) assert.deepEqual(saved.transferInstalments, closing.transferInstalments);
  if (immediate) {
    assert.deepEqual([saved.clubName, saved.season, saved.budget], ['Freiburg', 2, 5]);
    if (returnJob === 'legacy') {
      assert.deepEqual(saved.appearanceFees, closing.appearanceFees);
      assert.ok(saved.transferInstalments[0].paid > 0);
      assert.equal(saved.transferInstalments[1].paid, 0);
    } else {
      assert.ok(saved.appearanceFees[0].paid > 0.57);
      assert.deepEqual(saved.transferInstalments, closing.transferInstalments);
    }
  } else if (offer) {
    assert.deepEqual(saved.appearanceFees, closing.appearanceFees);
    assert.equal(saved.clubName, 'Lazio');
    assert.equal(saved.budget, closing.budget);
  } else {
    assert.deepEqual([saved.clubName, saved.budget, saved.appearanceFees[0].paid], ['Freiburg', 5, 6.57]);
    assert.equal(saved.appearanceFees[0].payments.length, closing.appearanceFees[0].payments.length + 1);
  }
  await resume(saved);
  assert.deepEqual((await read()).appearanceFees, saved.appearanceFees);
  console.log('Return to Freiburg', width, returnJob, saved.clubName, saved.appearanceFees[0].paid);
}

async function inspectLoanJob({ page, press, resume, read, key, capture, label, width }) {
  const { closing, next } = label;
  const team = next.clubName;
  // Use the actual summer button with a fresh roll, then open a separate
  // already-settled save so all three sale receipts are always exercised.
  if (label.appointment) {
    const start = page.getByRole('button', { name: 'Start Season 2 at ' + team, exact: true }).first();
    await press(start);
    await page.getByTestId('cm-show-slots').waitFor();
    await page.waitForFunction(k => JSON.parse(localStorage.getItem(k))?.season === 2, key);
  }
  const result = await read();
  assert.deepEqual([result.clubName, result.budget, result.season], [team, next.budget, 2]);
  assert.deepEqual(result.appearanceFees, closing.appearanceFees);
  assert.deepEqual(result.transferInstalments, closing.transferInstalments);
  const sales = result.transferLog.filter(r => r.season === 2 && r.from === 'Freiburg' && !r.loan);
  if (!label.appointment) assert.equal(sales.length, 3);
  const target = closing.loanedOut.find(l => l.club === team);
  const bought = sales.filter(r => r.to === team);
  const players = result.squad.filter(p => p.worldRosterKey === target.player.worldRosterKey);
  assert.equal(players.length, bought.length);
  assert.ok(players.length <= 1);
  if (players.length) {
    assert.deepEqual([players[0].rating, players[0].contractYears, !!players[0].onLoan], [target.player.rating, 4, false]);
    assert.deepEqual([bought[0].name, bought[0].fee], [target.player.name, target.optionFee]);
  }
  await resume(result);
  assert.deepEqual((await read()).transferLog, result.transferLog);
  const tab = name => page.locator('[data-cm-main-tabs]').getByRole('tab', { name });
  await press(tab('Squad'));
  const squad = page.locator('[data-cm-squad-row]');
  await squad.first().waitFor();
  assert.equal(await squad.count(), result.squad.length);
  assert.equal(await page.locator('[data-cm-squad-row="' + target.player.id + '"]').count(), players.length);
  await press(tab('Market'));
  const button = name => page.getByRole('button', { name, exact: true });
  await press(button('Latest'));
  await press(button('Your club'));
  assert.equal(await button('Your club').getAttribute('aria-pressed'), 'true');
  const recorded = page.getByText('· Freiburg to ' + team, { exact: true }).locator('..').locator('..')
    .filter({ hasText: target.player.name }).filter({ hasText: 'S2' });
  assert.equal(await recorded.count(), players.length);
  if (players.length) {
    const row = recorded.first();
    assert.ok((await row.innerText()).includes(target.optionFee + 'm'));
    assert.doesNotMatch(await row.innerText(), /\(loan\)/);
    await row.evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
    await capture('job-' + team.replaceAll(' ', '-') + (label.appointment ? '-fresh' : '-bought'));
  }
  console.log('Appointment', team, width, label.appointment ? 'played' : 'all sold', 'own sales', bought.length);
}

async function inspectPayments(key, cases, promoted) {
  const { chromium, webkit } = await import('../lib/playwrightLoader.mjs');
  const engine = process.argv.includes('--webkit') ? webkit : chromium;
  const origin = 'http://127.0.0.1:' + Number(process.env.PORT || 4173);
  const browser = await engine.launch({
    ...(engine === webkit && process.env.WEBKIT_PATH && { executablePath: process.env.WEBKIT_PATH }),
  });
  console.log('Transfer payment browser', engine.name(), browser.version());
  try {
    for (const [width, height] of [[320, 568], [1408, 791]]) for (const label of promoted ? cases : ['pending', 'offer', 'review']) {
      const state = promoted ? (label.appointment === false ? label.next : label.closing) : cases[label];
      const touch = width === 320;
      const context = await browser.newContext({
        viewport: { width, height }, deviceScaleFactor: 2, timezoneId: 'America/New_York', locale: 'en-US',
        isMobile: touch, hasTouch: touch, reducedMotion: 'reduce', serviceWorkers: 'block',
      });
      const page = await context.newPage();
      const errors = [];
      const press = async node => {
        await node.waitFor();
        await node.evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
        if (touch) await node.tap(); else await node.press('Enter');
      };
      try {
        page.on('pageerror', err => errors.push(err.message));
        await context.routeWebSocket('**/*', ws => ws.close());
        await context.route('**/*', r => new URL(r.request().url()).origin === origin && r.request().method() === 'GET'
          ? r.continue() : r.abort());
        await context.addInitScript(({ key, raw }) => {
          if (sessionStorage.getItem('seeded')) return;
          sessionStorage.setItem('seeded', '1');
          localStorage.setItem('cookie-consent', 'essential');
          localStorage.setItem(key, raw);
        }, { key, raw: JSON.stringify(state) });
        const read = () => page.evaluate(k => JSON.parse(localStorage.getItem(k)), key);
        const resume = async expected => {
          if (page.url() === 'about:blank') await page.goto(origin + '/club-manager', { waitUntil: 'domcontentloaded' });
          else await page.reload({ waitUntil: 'domcontentloaded' });
          await press(page.getByTestId('cm-slot-1').getByRole('button', { name: 'Resume Career' }));
          await page.getByTestId(expected.pendingSummary ? 'cm-show-slots-end' : 'cm-show-slots').waitFor();
          const saved = await read();
          assert.equal(saved.clubName, expected.clubName);
          assert.equal(saved.budget, expected.budget);
          assert.deepEqual(saved.transferInstalments, expected.transferInstalments);
        };
        const capture = async name => {
          assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
          if (process.env.SHOTS) await page.screenshot({ path: process.env.SHOTS + (promoted ? '/' : '/darmstadt-') + name + '-' + width + '.png' });
        };
        const tile = name => page.locator('[data-cm-hub-tiles] button').filter({ hasText: name });
        await resume(state);
        if (promoted && label.returnJob) {
          await inspectReturnJob({ page, press, resume, read, key, capture, label, width, tile });
          assert.deepEqual(errors, []);
          continue;
        }
        if (promoted && label.next) {
          await inspectLoanJob({ page, press, resume, read, key, capture, label, width });
          assert.deepEqual(errors, []);
          continue;
        }
        if (promoted) {
          await inspectForecast({ page, press, read, capture, resume, key, state, quote: label.quote, sold: label.sold, quotes: label.quotes, width });
          assert.deepEqual(errors, []);
          continue;
        }
        const schedule = page.getByRole('region', { name: 'Transfer payment order' });
        let join;
        if (label === 'offer') {
          await press(tile('Manager'));
          join = page.getByRole('button', { name: /Join Darmstadt now/ });
          await join.waitFor();
          assert.deepEqual(await schedule.locator('dd').allTextContents(), ['£17,170,000', '£19,170,000']);
        } else if (label === 'pending') {
          const card = page.locator('[data-cm-offer="Darmstadt"]');
          join = page.locator('[data-cm-offer-take]');
          await press(card);
          await join.waitFor();
          // No scroll helper after opening. A focused action below the fold still fails.
          const inView = async button => {
            const box = await button.boundingBox();
            assert.ok(box && box.y >= 0 && box.y + box.height <= height, JSON.stringify(box));
            assert.ok(await button.evaluate(el => {
              const r = el.getBoundingClientRect();
              return el === document.activeElement && el.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2));
            }));
            return box.y;
          };
          await page.locator('[data-cm-offer-take]:focus').waitFor();
          console.log('Visible Take the job', width, await inView(join));
          await capture('decision');
          await press(page.locator('[data-cm-offer-back]'));
          await page.locator('[data-cm-offer="Darmstadt"]:focus').waitFor();
          await inView(card);
          assert.equal((await read()).clubName, 'Bologna');
          await press(card);
        } else {
          join = page.getByRole('button', { name: /Start Season 3 at Darmstadt/ }).first();
        }
        await schedule.waitFor();
        if (label !== 'offer') assert.match(await schedule.innerText(), /£19,170,000 due when you start next season/);
        await press(schedule.locator('summary'));
        const rows = schedule.locator('li');
        assert.equal(await rows.count(), 4);
        for (const [index, name] of ['Bologna', 'Barcelona', 'Bologna', 'Barcelona'].entries()) {
          assert.match(await rows.nth(index).innerText(), new RegExp(name));
        }
        assert.match(await rows.first().innerText(), /£6,670,000/);
        assert.match(await rows.nth(1).innerText(), /£10,500,000/);
        await schedule.evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
        await capture(label);
        assert.deepEqual((await read()).transferInstalments, state.transferInstalments);
        await press(join);
        await page.waitForFunction(k => JSON.parse(localStorage.getItem(k))?.clubName === 'Darmstadt', key);
        await page.getByTestId('cm-show-slots').waitFor();
        await page.getByRole('heading', { name: 'Darmstadt', exact: true, level: 1 }).waitFor();
        // An immediate move stays on the Manager panel. Summer moves open the hub.
        if (label === 'offer') await press(page.getByRole('button', { name: 'Club home', exact: true }));
        await tile('Finances').waitFor();
        const saved = await read();
        assert.equal(saved.budget, 5);
        assert.equal(saved.season, label === 'offer' ? 2 : 3);
        const [destro, ...others] = saved.transferInstalments;
        assert.ok(destro.paid > 10.33 && destro.paid < 17);
        if (label !== 'offer') assert.equal(destro.paid, 14.33);
        assert.equal(destro.payments.length, state.transferInstalments[0].payments.length + 1);
        assert.deepEqual(others.map(r => r.paid), [0, 0, 0]);
        await resume(saved);
        await press(tile('Finances'));
        await press(page.locator('summary').filter({ hasText: 'Transfer instalments' }));
        await press(schedule.locator('summary'));
        await press(schedule.getByRole('button', { name: /2\. Barcelona/ }));
        assert.equal(await page.getByLabel('Instalment agreement').inputValue(), saved.transferInstalments[2].id);
        await schedule.evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
        await capture(label + '-payments');
        await resume(saved);
        assert.deepEqual(errors, []);
        console.log('Transfer debts', label, width, destro.paid, 'paid once, seller selected and resumed');
      } finally {
        await context.close();
      }
    }
  } finally {
    await browser.close();
  }
}
