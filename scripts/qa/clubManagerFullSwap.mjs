// TZ=UTC node scripts/qa/clubManagerFullSwap.mjs [--browser] [--webkit] [--receipts | --competing | --resales]
// A real opening sale, then a manager move to the buyer. The accepted job
// is a fixture. Every player and fee must come through the transfer engine.
import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { latest } from './clubManagerEraContinuity.mjs';

const bundle = await build({
  stdin: { resolveDir: process.cwd(), contents: `
    import '@/lib/clubManagerTactics';
    export * as cm from './src/lib/clubManager';
    export { ensureAllEraRosters } from './src/lib/clubManagerEras';
    export { seasonSellOnIncome } from './src/lib/clubManagerSellOns';
    export { kittyChange } from './src/lib/clubManagerHubLines';
    export { turnOnNoSack } from './src/lib/clubManagerStart';
    export { joinClubNow } from './src/lib/clubManagerCalendar';
    export { closeLedger, projectFinances } from './src/lib/clubManagerFinances';
    export { worldRosterOwner, worldRosterView } from './src/lib/clubManagerWorldRoster';
    export { keyedRng } from './src/lib/keyedRng';
  ` },
  platform: 'node', format: 'esm', bundle: true, write: false, logLevel: 'error',
});
const game = await import('data:text/javascript;base64,' + Buffer.from(bundle.outputFiles[0].contents).toString('base64'));
const { cm, worldRosterOwner: owner } = game;
await game.ensureAllEraRosters();
const reload = state => cm.loadCareer(JSON.stringify(state));
const round = number => Math.round(number * 1e8) / 1e8;
let tick = Date.UTC(2026, 7, 1);
Date.now = () => tick++;
let seed = 2;
Math.random = () => {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  return seed / 4294967296;
};
const buyer = 'Manchester City';
const villa = cm.beginLeagueCoachSeason(cm.startCareer('Aston Villa', 'now', undefined, undefined, undefined, undefined, {
  championshipPlayoffs: true, bundesligaPlayoff: true, frenchPlayoffs: true, inSeasonRatings: true,
  worldRatingTiming: true, opening2026Loans: true, opening2026Transfers: true, exactSaleBalance: 1, exactTransferCosts: 1,
}));
const sold = reload(cm.acceptBid(villa, 'p-ibrahim-mbaye', 'buyback'));
const [option] = cm.buybackOptionsOf(sold);
assert.equal(option.buyer, buyer);
assert.equal(option.status, 'waiting');
const city = reload(game.joinClubNow({ ...sold, jobHunt: { cooldowns: [], open: { club: buyer, status: 'accepted' } } }));
const arrivals = state => cm.buildMarket(state).filter(p => p.club !== 'Aston Villa' && !p.isYouth)
  .sort((a, b) => a.price - b.price);
function fill(state) {
  for (const player of arrivals(state)) {
    if (cm.squadPlacesUsed(state) >= 30) break;
    state = cm.buyPlayer(state, player) ?? state;
  }
  return reload(state);
}
// A second exchange after changing clubs. The first sell-on belongs to the
// real purchase. Add an explicit 20% fixture to the departing Arsenal man.
function checkDouble(era, away, mp, terms) {
  const prior = Math.random;
  Math.random = game.keyedRng('two-sided|' + era);
  const outgoing = away.squad.filter(p => p.position !== 'GK' && cm.sellValue(p) >= 3 && !cm.exchangeRefusal(away, mp, p))
    .sort((a, b) => cm.sellValue(a) - cm.sellValue(b))[0];
  assert(outgoing);
  const swap = { ...outgoing, sellOnOwed: { club: 'Everton', pct: 20 } };
  const start = reload({ ...away, squad: away.squad.map(p => p.id === swap.id ? swap : p) });
  const chat = cm.startNegotiation(start, mp, true, true);
  const credit = Math.round(cm.sellValue(swap) * 0.85 * 10) / 10;
  const charge = Math.round(credit * 2) / 10;
  const cash = Math.max(0.1, round(chat.negotiation.theirAsk - credit));
  const gross = round(cash + credit);
  const share = Math.round(gross * terms.pct / 10) / 10;
  const fee = reload(cm.makeOffer(chat, cash, { swapId: swap.id }));
  assert.equal(fee.negotiation.phase, 'terms');
  const want = fee.negotiation.terms.want;
  const spent = round(cash + charge + want.bonus);
  const paid = reload(cm.offerTerms(fee, want));
  assert.equal(paid.negotiation.status, 'agreed', paid.negotiation.terms.note);
  assert.equal(cm.offerTerms(paid, want), null);
  assert.equal(round(start.budget - paid.budget), spent);
  assert.equal(paid.sellOnReceipts.length, start.sellOnReceipts.length + 2);
  const [arrival, departure] = paid.sellOnReceipts.slice(-2);
  assert.deepEqual([arrival.player, arrival.seller, arrival.buyer, arrival.recipient, arrival.gross,
    arrival.exchangeCredit, arrival.amount, arrival.via], [mp.name, mp.club, 'Arsenal', terms.club, gross, credit, share, 'sale']);
  assert.deepEqual([departure.player, departure.seller, departure.buyer, departure.recipient, departure.gross,
    departure.amount, departure.via], [swap.name, 'Arsenal', mp.club, 'Everton', credit, charge, 'swap']);
  assert.equal(game.seasonSellOnIncome({ ...paid, clubName: terms.club }), share);
  assert.equal(game.seasonSellOnIncome({ ...paid, clubName: 'Everton' }), charge);
  assert.equal(owner(paid, mp.worldRosterKey), 'Arsenal');
  const sent = game.worldRosterView(paid).records.find(r => r.player.name === swap.name);
  assert.equal(sent.owner, mp.club);
  assert.equal(sent.player.sellOnOwed, undefined);
  const ledger = game.closeLedger(start);
  let current = paid;
  const windows = [];
  for (let i = 0; i < 120; i++) {
    if (current.transferWindow !== windows.at(-1)) {
      windows.push(current.transferWindow);
      const after = reload(current);
      assert.equal(after.budget, current.budget);
      assert.deepEqual(after.sellOnReceipts, paid.sellOnReceipts);
      assert.equal(game.seasonSellOnIncome(after), 0);
      for (const state of [current, after]) {
        const closed = game.closeLedger(state);
        assert.equal(round(closed.transferOut - ledger.transferOut), spent);
        assert.equal(closed.transferIn, ledger.transferIn);
        assert.equal(game.projectFinances(state).spend.find(l => l.id === 'transferOut').actual, closed.transferOut);
      }
      console.log('Accounts', era, current.week, current.transferWindow, 'spend', spent, 'balance', after.budget);
      if (windows.includes('january') && !current.transferWindow) break;
      current = after;
    }
    const entry = cm.playNextEntry(current, { skipHalftime: true });
    assert(!entry.blocked && entry.kind !== 'seasonOver');
    current = entry.state;
  }
  assert.deepEqual(windows, ['summer', null, 'january', null]);
  console.log('TWO SHARES', era, swap.name, 'for', mp.name, 'cash', cash, 'credit', credit, 'bonus', want.bonus,
    'Everton', charge, terms.club, share);
  Math.random = prior;
}

function checkArrival(state, key, previous, era) {
  const copy = reload(state);
  const player = game.worldRosterView(copy).records.find(r => r.key === key).player;
  assert.equal(owner(copy, key), previous);
  assert(player.wage > 0);
  const card = cm.marketForScreen(copy).find(p => p.worldRosterKey === key);
  assert(card?.joinedThisSeason);
  assert.equal(cm.aiDealPlayer(copy, card), null);
  if (copy.transferWindow) {
    const refusal = cm.signingRefusal(copy, card, card.price);
    assert.match(refusal, /only joined/);
    assert.equal(cm.doorRefusal(copy, card, 'talk'), refusal);
    assert.equal(cm.buyPlayer(copy, card), null);
    assert.equal(cm.payClause(copy, card), null);
    assert.equal(cm.loanIn(copy, card), null);
    assert.equal(cm.startNegotiation(copy, card), null);
    assert.equal(cm.startNegotiation(copy, card, true, true), null);
    console.log('HELD', era, copy.transferWindow, !!copy.marketFit, previous, card.name);
  }
}

let buyerReceipt, sameSeason;
// The signing came from the exchange above. Change clubs before the player
// is sold again, retain the same key and compare gross and net cash.
function checkResale(era, done, arrival) {
  const key = arrival.worldRosterKey;
  const terms = arrival.sellOnOwed;
  const previous = done.clubName;
  Math.random = game.keyedRng('return to Arsenal');
  const joined = reload(game.joinClubNow({ ...done, jobHunt: { cooldowns: [], open: { club: 'Arsenal', status: 'accepted' } } }));
  assert.equal(joined.clubName, 'Arsenal');
  if (era === 'now') sameSeason = { career: joined, name: arrival.name, key };
  const read = state => game.worldRosterView(state).records.find(row => row.key === key);
  assert.deepEqual(read(joined).player.sellOnOwed, terms);
  // Replay both market rule sets in each era. The current game carries its
  // news. Older saves could lose the purchase on a job change or a log trim.
  for (const marketFit of [false, true]) {
    Math.random = game.keyedRng('return to Arsenal');
    const other = reload(game.joinClubNow({ ...done, marketFit,
      jobHunt: { cooldowns: [], open: { club: 'Arsenal', status: 'accepted' } } }));
    assert.equal(!!other.marketFit, marketFit);
    const news = other.transferLog.filter(t => t.to === previous && t.name === arrival.name);
    assert.equal(news.length, 1);
    checkArrival(other, key, previous, era);
    const trimmed = other.transferLog.filter(t => t !== news[0]);
    checkArrival({ ...other, transferLog: trimmed }, key, previous, era);
  }
  Math.random = game.keyedRng('leave City ' + era);
  let state = game.turnOnNoSack(joined), weeks = 0;
  const windows = [];
  while (weeks++ < 160) {
    if (state.transferWindow !== windows.at(-1)) {
      windows.push(state.transferWindow);
      checkArrival(state, key, previous, era);
    }
    const entry = cm.playNextEntry(state, { skipHalftime: true });
    assert(!entry.blocked);
    state = entry.state;
    if (entry.kind === 'seasonOver') break;
  }
  assert(weeks > 30 && weeks < 160);
  assert.deepEqual(windows, ['summer', null, 'january', null]);
  const away = reload(cm.startNextSeason(reload(cm.finishSeason(state).state)));
  assert.equal(owner(away, key), previous);
  assert.deepEqual(read(away).player.sellOnOwed, terms);
  const mp = cm.buildMarket(away).find(row => row.worldRosterKey === key);
  assert(mp);
  const before = JSON.stringify(away);
  // A player with a recorded wage is not released for automatic AI sales.
  assert.equal(cm.aiDealPlayer(away, mp), null);
  const held = cm.recordAiDeals(away, [{ mp, to: 'Everton', fee: mp.price }]);
  assert.equal(owner(held, key), previous);
  assert.deepEqual(held.sellOnReceipts, away.sellOnReceipts);
  assert(!cm.marketForScreen(away).find(p => p.worldRosterKey === key)?.joinedThisSeason);
  checkDouble(era, away, mp, terms);
  const signed = reload(cm.buyPlayer(away, mp));
  assert.equal(owner(signed, key), 'Arsenal');
  assert.equal(read(signed).player.sellOnOwed, undefined);
  assert.equal(signed.squad.find(p => p.worldRosterKey === key).sellOnOwed, undefined);
  const fee = signed.seasonSignings.at(-1).fee;
  const amount = Math.round(fee * terms.pct / 10) / 10;
  assert.equal(round(away.budget - signed.budget), fee);
  console.log('RESALE', era, arrival.name, previous, 'gross', fee, 'due', amount, terms.club,
    'extra receipts', signed.sellOnReceipts.length - away.sellOnReceipts.length);
  assert.equal(signed.sellOnReceipts.length, away.sellOnReceipts.length + 1);
  const row = signed.sellOnReceipts.at(-1);
  if (era === 'now') buyerReceipt = signed;
  assert.deepEqual([row.buyer, row.seller, row.recipient, row.player, row.gross, row.percent, row.amount, row.season],
    ['Arsenal', previous, terms.club, arrival.name, fee, terms.pct, amount, 2]);
  assert.equal(game.seasonSellOnIncome(signed), 0);
  assert.equal(game.seasonSellOnIncome({ ...signed, clubName: terms.club }), amount);
  assert.equal(game.seasonSellOnIncome({ ...signed, clubName: terms.club, season: 3 }), 0);
  assert.equal(cm.buyPlayer(signed, mp), null);
  assert.equal(cm.buyPlayer({ ...away, transferWindow: null }, mp), null);
  const broken = { ...away, sellOnReceipts: [...away.sellOnReceipts, away.sellOnReceipts[0]] };
  assert.match(cm.signingRefusal(broken, mp, fee), /sell-on/);
  assert.equal(cm.buyPlayer(broken, mp), null);
  assert.equal(cm.buyPlayer(away, { ...mp, worldRosterKey: 'stale' }), null);
  // Check an eligible AI registration separately. This is a copy with the
  // optional wage omitted, not a change to the market's eligibility rule.
  const ledger = structuredClone(game.worldRosterView(away));
  const entry = ledger.records.find(row => row.key === key);
  delete entry.player.wage;
  const eligible = reload({ ...away, worldRoster: ledger });
  assert(cm.aiDealPlayer(eligible, mp));
  const bid = { mp, to: 'Everton', fee: mp.price };
  const automatic = reload(cm.recordAiDeals(eligible, [bid, bid]));
  assert.equal(owner(automatic, key), 'Everton');
  assert.equal(read(automatic).player.sellOnOwed, undefined);
  assert.equal(automatic.sellOnReceipts.length, eligible.sellOnReceipts.length + 1);
  const paid = automatic.sellOnReceipts.at(-1);
  assert.deepEqual([paid.recipient, paid.buyer, paid.gross, paid.amount],
    [terms.club, 'Everton', mp.price, Math.round(mp.price * terms.pct / 10) / 10]);
  assert.equal(JSON.stringify(away), before);
}

let browserFixture;
for (const era of ['now', 'era2020', 'era2015', 'era2010', 'era2005']) {
  Math.random = game.keyedRng('exchange|' + era);
  const base = era === 'now' ? city : cm.startCareer('Barcelona', era, undefined, undefined, undefined, undefined, latest);
  const state = fill(base);
  assert.equal(state.squad.length, 30);
  const incoming = arrivals(state).find(m => m.price >= 10 && m.price < 16 && !cm.exchangeDoorRefusal(state, m));
  assert(incoming);
  const outgoing = era === 'now' ? state.squad.find(p => p.worldRosterKey === option.worldKey)
    : state.squad.find(p => p.position !== 'GK' && cm.sellValue(p) > 3 && !cm.exchangeRefusal(state, incoming, p));
  assert(outgoing);
  // Attach an outstanding sell-on and a competing offer to the same player.
  outgoing.sellOnOwed = { club: 'Aston Villa', pct: 20 };
  state.incomingBids = [{ ...villa.incomingBids.find(b => b.playerId === 'p-ibrahim-mbaye'),
    playerId: outgoing.id, playerName: outgoing.name, club: 'Everton' }];
  const full = reload(state);
  const player = full.squad.find(p => p.id === outgoing.id);
  // The cash bid must register the same player before recording any income.
  const broken = { ...full, squad: full.squad.map(p => p.id === player.id ? { ...p, worldRosterKey: 'stale' } : p) };
  const priorSave = JSON.stringify(broken);
  assert.match(cm.incomingBidRegistrationRefusal(broken, broken.incomingBids[0],
    broken.squad.find(p => p.id === player.id)), /registration/);
  assert.equal(cm.acceptBid(broken, player.id), null);
  assert.equal(JSON.stringify(broken), priorSave);
  const sale = reload(cm.acceptBid(full, player.id));
  assert.equal(sale.sellOnReceipts.length, 1);
  const registered = game.worldRosterView(sale).records.find(r => r.player.name === player.name);
  assert.equal(registered.owner, 'Everton');
  assert.equal(registered.player.sellOnOwed, undefined);
  assert.equal(sale.sellOnReceipts[0].amount, Math.round(full.incomingBids[0].offer * 2) / 10);
  assert.equal(cm.acceptBid(sale, player.id), null);
  console.log('CASH', era, player.name, 'stale registration rejected, Everton paid once');
  const credit = Math.round(cm.sellValue(player) * 8.5) / 10;
  const cut = Math.round(credit * 2) / 10;
  assert(cut > 0);
  const extras = { swapId: player.id, sellOnPct: 10 };
  assert.equal(cm.buyPlayer(full, incoming), null);
  assert.equal(cm.startNegotiation(full, incoming), null);
  assert.equal(cm.startNegotiation({ ...full, transferWindow: null }, incoming, true, true), null);
  assert.equal(cm.startNegotiation({ ...full, coldNames: [incoming.name] }, incoming, true, true), null);
  assert.equal(cm.startNegotiation({ ...full, squad: [...full.squad, player] }, incoming, true, true), null);
  const before = JSON.stringify(full);
  const talks = cm.startNegotiation(full, incoming, true, true);
  assert(talks);
  const cash = Math.max(0.1, Math.round((talks.negotiation.theirAsk - credit) * 10) / 10);
  const badBid = (state, amount, parts) => {
    const s = JSON.stringify(state);
    const prior = Math.random;
    Math.random = () => assert.fail('rejected bid consumed a random number');
    try {
      const no = cm.makeOffer(state, amount, parts);
      assert(no && no.negotiation.note);
      assert.equal(no.negotiation.stage, 0);
      assert.equal(no.negotiation.patience, state.negotiation.patience);
      assert.equal(no.budget, state.budget);
      assert.equal(JSON.stringify(state), s);
    } finally { Math.random = prior; }
  };
  badBid(talks, cash);
  badBid(talks, cash, { swapId: 'no-such-player' });
  badBid({ ...talks, budget: round(cash + cut - 0.00000001) }, cash, extras);
  const edit = (state, fields) => ({ ...state, squad: state.squad.map(p => p.id === player.id ? { ...p, ...fields } : p) });
  badBid(edit(talks, { onLoan: true }), cash, extras);
  badBid(edit(talks, { sellOnOwed: { club: 'Aston Villa', pct: -10 } }), cash, extras);
  const fee = reload(cm.makeOffer(talks, cash, extras));
  assert.equal(fee.negotiation.phase, 'terms');
  assert.equal(fee.negotiation.agreedExchange.cut, cut);
  assert.equal(fee.negotiation.agreedExchange.value, credit);
  const terms = fee.negotiation.terms.want;
  const spend = round(cash + cut + terms.bonus);
  for (const broken of [
    { ...fee, budget: round(spend - 0.00000001) },
    { ...fee, squad: fee.squad.filter(p => p.id !== player.id) },
    { ...fee, squad: [...fee.squad, player] },
    edit(fee, { onLoan: true }),
    edit(fee, { worldRosterKey: 'stale-registration' }),
    edit(fee, { sellOnOwed: { club: 'Another club', pct: 20 } }),
  ]) {
    const held = JSON.stringify(broken);
    const no = cm.offerTerms(broken, terms);
    assert.equal(no.negotiation.status, 'open');
    assert.notEqual(no.negotiation.terms.note, fee.negotiation.terms.note);
    assert.equal(no.budget, broken.budget);
    assert.deepEqual(no.seasonSignings, broken.seasonSignings);
    assert.equal(JSON.stringify(broken), held);
  }
  const legacy = structuredClone(fee);
  delete legacy.negotiation.agreedExchange;
  assert.equal(cm.offerTerms(legacy, terms).negotiation.status, 'agreed');
  const paid = cm.offerTerms({ ...fee, budget: spend }, terms);
  assert.equal(paid.negotiation.status, 'agreed', paid.negotiation.terms.note);
  assert.equal(paid.budget, 0);
  const done = reload(paid);
  assert.equal(cm.offerTerms(done, terms), null);
  assert.equal(done.squad.length, 30);
  assert(!done.squad.some(p => p.id === player.id || p.name === player.name));
  assert(!done.incomingBids.some(b => b.playerId === player.id));
  assert(!done.xiIds.includes(player.id));
  assert.equal(done.squad.filter(p => p.name === incoming.name).length, 1);
  const arrival = done.squad.find(p => p.name === incoming.name);
  assert.deepEqual(arrival.sellOnOwed, { club: incoming.club, pct: 10 });
  assert.equal(owner(done, arrival.worldRosterKey), full.clubName);
  const rows = game.worldRosterView(done).records.filter(r => r.player.name === player.name);
  assert.equal(rows.length, 1);
  assert.equal(rows[0].owner, incoming.club);
  assert.equal(rows[0].player.sellOnOwed, undefined);
  assert.equal(done.seasonSignings.at(-1).fee, 0);
  assert.equal(done.seasonSignings.at(-1).exchange.cut, cut);
  assert.equal(done.sellOnReceipts.length, 1);
  const [receipt] = done.sellOnReceipts;
  assert.deepEqual([receipt.seller, receipt.buyer, receipt.recipient, receipt.player, receipt.percent, receipt.gross, receipt.amount, receipt.via],
    [full.clubName, incoming.club, 'Aston Villa', player.name, 20, credit, cut, 'swap']);
  assert.equal(game.seasonSellOnIncome(done), 0);
  assert.equal(done.transferLog.at(-1).exchangeValue, credit);
  const closed = game.closeLedger(done);
  const prior = game.closeLedger(full);
  assert.equal(closed.transferIn, prior.transferIn);
  assert.equal(round(closed.transferOut - prior.transferOut), spend);
  const forecast = game.projectFinances(done);
  assert.equal(forecast.income.find(l => l.id === 'transferIn').actual, closed.transferIn);
  assert.equal(forecast.spend.find(l => l.id === 'transferOut').actual, closed.transferOut);
  assert.equal(JSON.stringify(full), before);
  if (era === 'now') {
    assert.equal(done.buybackOptions.find(row => row.id === option.id).outcome, 'ended');
    assert.equal(cm.startBuybackNegotiation(done, option.id), null);
    browserFixture = { full, fee, talks, player, incoming, credit, cut, done, spend };
  }
  if (process.argv.includes('--resales')) checkResale(era, done, arrival);
  console.log('PASS', era, full.clubName, player.name, 'for', incoming.name, 'credit', credit, 'sell-on', cut, 'spent', spend, 'ending balance', done.budget);
}

// An imminent registration takes a place, even if its player is still away.
for (const [era, club] of [['era2005', 'Wolfsburg'], ['era2010', 'Toulouse'], ['era2015', 'Darmstadt']]) {
  Math.random = game.keyedRng('reserved|' + era);
  const start = cm.startCareer(club, era, undefined, undefined, undefined, undefined, latest);
  const full = fill(start);
  const notice = cm.januarySpotNotice(full);
  const incoming = arrivals(full).find(player => !cm.exchangeDoorRefusal(full, player));
  const outgoing = full.squad.find(player => !cm.exchangeRefusal(full, incoming, player));
  const talks = cm.startNegotiation(full, incoming, true, true);
  const offer = cm.makeOffer(talks, talks.negotiation.theirAsk, { swapId: outgoing.id });
  const paid = cm.offerTerms(offer, offer.negotiation.terms.want);
  const signed = reload(paid);
  console.log('RESERVED', era, club, notice, signed.squad.length, signed.budget, signed.negotiation.status);
  assert(notice && cm.squadPlacesUsed(full) === 30 && full.squad.length < 30);
  assert.equal(cm.startNegotiation(full, incoming), null);
  assert.equal(signed.negotiation.status, 'agreed');
  assert.equal(signed.squad.length, full.squad.length);
  assert.equal(cm.squadPlacesUsed(signed), 30);
  assert.equal(cm.januarySpotNotice(signed), notice);
  assert.equal(cm.buyPlayer(signed, arrivals(signed)[0]), null);
}
function checkReturn(fixture) {
  const { done, fee, player, incoming, credit, cut, spend } = fixture;
  // Identical players and wages, with no prior share in the second save.
  const control = structuredClone(fee);
  const free = control.squad.find(p => p.id === player.id);
  delete free.sellOnOwed;
  control.negotiation.agreedExchange = { ...cm.exchangeQuote(free), playerId: free.id, name: free.name };
  const unpaid = reload(cm.offerTerms({ ...control, budget: spend }, control.negotiation.terms.want));
  assert.equal(unpaid.negotiation.status, 'agreed');
  assert.equal(unpaid.budget, cut);
  assert(!unpaid.sellOnReceipts);
  const join = (state, club) => {
    Math.random = game.keyedRng('return to ' + club);
    tick = Date.UTC(2026, 7, 1);
    const back = reload(game.joinClubNow({ ...state, jobHunt: { cooldowns: [], open: { club, status:'accepted' } } }));
    assert.equal(back.clubName, club);
    assert.equal(owner(back, option.worldKey), incoming.club);
    assert.equal(cm.startBuybackNegotiation(back, option.id), null);
    return back;
  };
  const owed = 'Aston Villa';
  let paidClub = join(done, owed), comparison = join(unpaid, owed);
  const check = (club, label) => {
    const change = club === owed ? cut : 0;
    const ledger = game.closeLedger(paidClub), baseline = game.closeLedger(comparison);
    const forecast = game.projectFinances(paidClub), previous = game.projectFinances(comparison);
    assert.equal(paidClub.budget, comparison.budget);
    assert.equal(game.seasonSellOnIncome(paidClub), change);
    assert.equal(round(ledger.transferIn - baseline.transferIn), change);
    for (const field of ['income', 'result']) assert.equal(round(ledger[field] - baseline[field]), change);
    for (const field of ['incomeActual', 'incomeProjected']) assert.equal(round(forecast[field] - previous[field]), change);
    assert.deepEqual(game.kittyChange(forecast), game.kittyChange(previous));
    assert.deepEqual(paidClub.sellOnReceipts, done.sellOnReceipts);
    assert.equal(paidClub.sellOnReceipts.length, 1);
    assert.equal(paidClub.sellOnReceipts[0].gross, credit);
    console.log('RETURN', label, club, 'income delta', change, 'both budgets', paidClub.budget);
  };
  check(owed, 'first');
  const browserReturn = paidClub;
  for (const club of ['Arsenal', owed]) {
    paidClub = join(paidClub, club);
    comparison = join(comparison, club);
    check(club, 'later');
  }
  let state = game.turnOnNoSack(paidClub);
  let weeks = 0;
  for (; weeks < 160; weeks++) {
    const tick = cm.playNextEntry(state, { skipHalftime: true });
    assert(!tick.blocked);
    state = tick.state;
    if (tick.kind === 'seasonOver') break;
  }
  assert(weeks > 30 && weeks < 160);
  const finished = reload(cm.finishSeason(state).state);
  assert.equal(game.seasonSellOnIncome(finished), cut);
  const next = reload(cm.startNextSeason(finished));
  assert.equal(next.season, 2);
  assert.deepEqual(next.sellOnReceipts, done.sellOnReceipts);
  assert.equal(game.seasonSellOnIncome(next), 0);
  assert.equal(next.books.lastSeason.transferIn, game.closeLedger(finished).transferIn);
  assert.equal(game.projectFinances(next).income.some(r => r.id === 'sellOnIncome'), false);
  console.log('ROLLOVER', weeks, 'entries', 'season', next.season, 'one historical payment and no second income');
  return browserReturn;
}
const receiver = process.argv.includes('--receipts') ? checkReturn(browserFixture) : null;

async function checkNewSigning(browser, origin, width, height) {
  const touch = width === 320;
  const engine = browser.browserType().name();
  const press = el => touch ? el.tap() : el.click();
  const { career, name, key } = sameSeason;
  const context = await browser.newContext({ viewport: { width, height }, hasTouch: touch,
    isMobile: touch, reducedMotion: 'reduce', serviceWorkers: 'block' });
  await context.route('**/*', route => new URL(route.request().url()).origin === origin
    && route.request().method() === 'GET' ? route.continue() : route.abort());
  await context.addInitScript(({ slot, save, origin }) => {
    if (window !== top || location.origin !== origin || localStorage.getItem(slot)) return;
    localStorage.setItem('cookie-consent', 'essential');
    localStorage.setItem(slot, save);
  }, { slot: cm.SAVE_KEY, save: JSON.stringify(career), origin });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  try {
    await page.goto(origin + '/club-manager');
    for (const visit of ['join', 'reload']) {
      if (visit === 'reload') await page.reload();
      await press(page.getByTestId('cm-slot-1').getByRole('button', { name: 'Resume Career', exact: true }));
      await press(page.getByRole('tab', { name: 'Market', exact: true }));
      await page.getByLabel('Search player or club').fill(name);
      const row = page.locator('[data-market-result]').filter({ hasText: name });
      await row.waitFor();
      await row.scrollIntoViewIfNeeded();
      const actions = row.getByRole('button').filter({ hasNotText: /^Save$/ });
      const shown = await actions.allInnerTexts();
      const active = await actions.evaluateAll(nodes => nodes.filter(el => !el.disabled).map(el => el.innerText));
      console.log('Offer', engine, width, visit, shown, 'active', active, (await row.innerText()).replaceAll('\n', ' '));
      if (process.env.SHOTS) await page.screenshot({ path: process.env.SHOTS + '/' + engine + '-' + width + '-joined-' + visit + '.png' });
      assert(shown.length > 0);
      assert(shown.includes('Talk · £10.1m'));
      assert.doesNotMatch(await row.innerText(), /Open to talks/);
      assert.deepEqual(active, []);
      assert.match(await row.innerText(), /joined Manchester City this season/);
      assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
      const saved = cm.loadCareer(await page.evaluate(slot => localStorage.getItem(slot), cm.SAVE_KEY));
      assert(saved);
      assert.equal(owner(saved, key), 'Manchester City');
      assert.equal(saved.budget, career.budget);
      assert.deepEqual(saved.sellOnReceipts, career.sellOnReceipts);
      assert(!saved.negotiation);
      assert.deepEqual(errors, []);
      console.log('PASS recent signing', engine, width, visit);
    }
  } finally { await context.close(); }
}

async function checkReceipt(browser, origin, width, height) {
  const key = cm.SAVE_KEY;
  const touch = width === 320;
  const press = el => touch ? el.tap() : el.click();
  const engine = browser.browserType().name();
  const context = await browser.newContext({ viewport: { width, height }, hasTouch: touch,
    isMobile: touch, reducedMotion: 'reduce', serviceWorkers: 'block' });
  await context.route('**/*', route => new URL(route.request().url()).origin === origin
    && route.request().method() === 'GET' ? route.continue() : route.abort());
  await context.addInitScript(({ key, save, origin }) => {
    if (window !== top || location.origin !== origin || localStorage.getItem(key)) return;
    localStorage.setItem('cookie-consent', 'essential');
    localStorage.setItem(key, save);
  }, { key, save: JSON.stringify(buyerReceipt ?? receiver), origin });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  const snap = async name => {
    if (process.env.SHOTS) await page.screenshot({ path: process.env.SHOTS + '/' + engine + '-' + width + '-' + name + '.png' });
  };
  try {
    await page.goto(origin + '/club-manager');
    for (const visit of ['return', 'reload']) {
      if (visit === 'reload') await page.reload();
      await press(page.getByTestId('cm-slot-1').getByRole('button', { name: 'Resume Career', exact: true }));
      await press(page.locator('[data-cm-hub-tiles]').getByText('Finances', { exact: true }));
      const line = page.locator('[data-projection-line="sellOnIncome"]');
      if (buyerReceipt) {
        await press(page.getByText('Sell-on payments', { exact: true }));
        const ledger = page.getByRole('region', { name: 'Sell-on payments' });
        const select = ledger.getByRole('combobox');
        const text = ledger.getByRole('article');
        assert.equal(await select.locator('option').count(), 2);
        assert.equal(await select.inputValue(), buyerReceipt.sellOnReceipts.at(-1).id);
        assert.equal(await select.evaluate(el => el.options[el.selectedIndex].text), 'S2 W1 · Evertton Araújo');
        const statement = await text.innerText();
        for (const part of ['Evertton Araújo', 'Arsenal paid £8,900,000', 'Manchester City kept £8,000,000', '£900,000 to Flamengo', '10%']) {
          assert(statement.includes(part), statement);
        }
        await ledger.evaluate(el => el.scrollIntoView({ block: 'center' }));
        assert(await ledger.evaluate(el => el.scrollWidth <= el.clientWidth + 1 && document.documentElement.scrollWidth <= innerWidth + 1));
        await snap('sale-' + visit);
        await select.selectOption({ index: 1 });
        assert((await text.innerText()).includes('Ibrahim Mbaye'));
        await select.selectOption({ index: 0 });
        assert.equal(await text.innerText(), statement);
        const loaded = cm.loadCareer(await page.evaluate(k => localStorage.getItem(k), key));
        assert.equal(loaded.budget, buyerReceipt.budget);
        assert.deepEqual(loaded.sellOnReceipts, buyerReceipt.sellOnReceipts);
        assert.equal(game.seasonSellOnIncome(loaded), 0);
        assert.equal(await line.count(), 0);
        console.log('PASS resale', engine, width, visit, 'two payments, one sale');
        continue;
      }
      await line.waitFor();
      const amounts = await line.locator('td').allInnerTexts();
      assert.equal(amounts.length, 3);
      assert.match(amounts[0], /Sell-ons received/);
      for (const amount of amounts.slice(1)) assert.match(amount, /1\.6m/i);
      const summary = page.getByText('Sell-on payments', { exact: true });
      await press(summary);
      const ledger = page.getByRole('region', { name: 'Sell-on payments' });
      await ledger.evaluate(el => el.scrollIntoView({ block: 'center' }));
      const statement = await ledger.innerText();
      for (const text of ['Ibrahim Mbaye', 'Manchester City', '1,600,000', 'Aston Villa', 'Flamengo', '8,200,000', '20%', 'budget stays the same']) {
        assert(statement.includes(text), statement);
      }
      assert(await ledger.evaluate(el => el.scrollWidth <= el.clientWidth + 1 && document.documentElement.scrollWidth <= innerWidth + 1));
      await snap(visit);
      const loaded = cm.loadCareer(await page.evaluate(k => localStorage.getItem(k), key));
      assert.equal(loaded.budget, receiver.budget);
      assert.deepEqual(loaded.sellOnReceipts, receiver.sellOnReceipts);
      assert.equal(game.seasonSellOnIncome(loaded), 1.6);
      console.log('PASS receipt', engine, width, visit, amounts.slice(1), 'budget', loaded.budget);
    }
    assert.deepEqual(errors, []);
  } catch (e) {
    await snap('error');
    console.error('finance page', (await page.locator('body').innerText()).slice(0, 800), errors);
    throw e;
  } finally { await context.close(); }
}

async function checkOtherTab(browser, origin, width, height, fixture, saleWins) {
  const { fee, talks, player, incoming } = fixture;
  const opening = saleWins ? fee : talks;
  const key = cm.SAVE_KEY;
  const touch = width === 320;
  const action = el => touch ? el.tap() : el.click();
  const context = await browser.newContext({ viewport: { width, height }, hasTouch: touch,
    isMobile: touch, reducedMotion: 'reduce', serviceWorkers: 'block' });
  await context.route('**/*', route => new URL(route.request().url()).origin === origin
    && route.request().method() === 'GET' ? route.continue() : route.abort());
  // Test the bid before the handshake, then after the handshake when an exit first needs a walk-away.
  await context.addInitScript(({ key, save, origin }) => {
    if (window !== top || location.origin !== origin || localStorage.getItem(key)) return;
    localStorage.setItem('cookie-consent', 'essential');
    localStorage.setItem(key, save);
  }, { key, save: JSON.stringify(opening), origin });
  const errors = [];
  const open = async sale => {
    const page = await context.newPage();
    page.on('pageerror', e => errors.push(String(e)));
    await page.goto(origin + '/club-manager');
    await action(page.getByTestId('cm-slot-1').getByRole('button', { name: 'Resume Career', exact: true }));
    await action(page.getByRole('tab', { name: 'Market', exact: true }));
    const card = page.getByTestId('cm-deal-card');
    const sell = page.getByRole('button', { name: /^Sell\s*1$/ });
    const accept = page.getByRole('button', { name: 'Accept', exact: true });
    if (saleWins) {
      await card.getByText(/counts for/).waitFor();
      if (sale) {
        await action(sell);
        assert(await accept.isDisabled());
        assert.match(await accept.getAttribute('title'), /promised in the deal/);
        await action(page.getByRole('button', { name: 'Buy', exact: true }));
        await action(card.getByRole('button', { name: 'Walk away' }));
      }
    } else if (!sale) {
      await card.getByLabel('Part exchange player').selectOption(player.id);
      await action(card.getByRole('button', { name: /^Meet ask/ }));
      await page.waitForFunction(k => JSON.parse(localStorage.getItem(k)).negotiation?.phase === 'terms', key);
    }
    if (sale) {
      await action(sell);
      const bid = page.locator('[data-sale-bid]');
      assert.match(await bid.innerText(), /Everton.*Ibrahim Mbaye/);
    } else {
      await action(card.getByRole('button', { name: 'Give him what he wants' }));
    }
    const button = sale ? accept
      : card.getByRole('button', { name: 'Put it to him' });
    await button.scrollIntoViewIfNeeded();
    assert(await button.isEnabled());
    return { page, button };
  };
  try {
    const stale = await open(!saleWins);
    const button = await stale.button.elementHandle();
    const current = await open(saleWins);
    const notice = stale.page.getByTestId('save-moved-notice');
    await notice.waitFor();
    assert.match(await notice.innerText(), /moved on in another tab/);
    assert(await button.evaluate(el => !!el.closest('[inert]')));
    const before = cm.loadCareer(await current.page.evaluate(k => localStorage.getItem(k), key));
    assert.equal(before.budget, opening.budget);
    assert.equal(before.squad.length, 30);
    assert.equal(before.negotiation?.phase, saleWins ? undefined : 'terms');
    await action(current.button);
    await current.page.waitForFunction(({ key, id }) => !JSON.parse(localStorage.getItem(key)).squad.some(p => p.id === id), { key, id: player.id });
    const read = async page => cm.loadCareer(await page.evaluate(k => localStorage.getItem(k), key));
    const result = await read(current.page);
    const expected = reload(saleWins ? cm.acceptBid(before, player.id) : cm.offerTerms(before, before.negotiation.terms.want));
    const verify = career => {
      assert.equal(career.budget, expected.budget);
      assert.deepEqual(career.seasonSignings, expected.seasonSignings);
      assert.deepEqual(career.sellOnReceipts, expected.sellOnReceipts);
      assert.equal(career.sellOnReceipts.length, 1);
      assert.equal(career.sellOnReceipts[0].via, saleWins ? 'sale' : 'swap');
      assert.equal(owner(career, option.worldKey), saleWins ? 'Everton' : incoming.club);
      assert(!career.incomingBids.some(b => b.playerId === player.id));
      assert.equal(career.squad.length, saleWins ? 29 : 30);
      assert.equal(career.squad.some(p => p.name === incoming.name), !saleWins);
      assert.equal(career.squad.some(p => p.name === player.name), false);
    };
    verify(result);
    await stale.page.bringToFront();
    assert(await button.evaluate(el => el.isConnected && !!el.closest('[inert]')));
    if (process.env.SHOTS) await stale.page.screenshot({ path: process.env.SHOTS + '/' + browser.browserType().name()
      + '-' + width + (saleWins ? '-sold' : '-swapped') + '.png' });
    await action(notice.getByRole('button', { name: 'Reload' }));
    await action(stale.page.getByTestId('cm-slot-1').getByRole('button', { name: 'Resume Career', exact: true }));
    await action(stale.page.getByRole('tab', { name: 'Market', exact: true }));
    verify(await read(stale.page));
    assert.deepEqual(errors, []);
    console.log('PASS two tabs', width, saleWins ? 'sold to Everton' : 'swapped to Flamengo', 'single transfer after reload');
  } finally { await context.close(); }
}

if (process.argv.includes('--browser')) {
  const { chromium, webkit } = await import('../lib/playwrightLoader.mjs');
  const engine = process.argv.includes('--webkit') ? webkit : chromium;
  const origin = 'http://127.0.0.1:' + Number(process.env.PORT || 4173);
  const { full, player, incoming, credit, cut } = browserFixture;
  const key = cm.SAVE_KEY;
  const browser = await engine.launch(engine === webkit && process.env.WEBKIT_PATH
    ? { executablePath: process.env.WEBKIT_PATH } : {});
  try {
    for (const [width, height] of [[320, 568], [1300, 609]]) {
      if (receiver || buyerReceipt) {
        if (sameSeason) await checkNewSigning(browser, origin, width, height);
        await checkReceipt(browser, origin, width, height);
        continue;
      }
      if (process.argv.includes('--competing')) {
        for (const sale of [true, false]) await checkOtherTab(browser, origin, width, height, browserFixture, sale);
        continue;
      }
      const touch = width === 320;
      const context = await browser.newContext({ viewport: { width, height }, hasTouch: touch, isMobile: touch,
        reducedMotion: touch ? 'reduce' : 'no-preference', serviceWorkers: 'block' });
      await context.route('**/*', r => new URL(r.request().url()).origin === origin && r.request().method() === 'GET'
        ? r.continue() : r.abort());
      await context.addInitScript(({ key, save, origin }) => {
        if (window !== top || location.origin !== origin || sessionStorage.getItem('seeded')) return;
        sessionStorage.setItem('seeded', 'yes');
        localStorage.setItem('cookie-consent', 'essential');
        localStorage.setItem(key, save);
      }, { key, save: JSON.stringify(full), origin });
      const page = await context.newPage();
      page.setDefaultTimeout(35000);
      const errors = [];
      page.on('pageerror', e => errors.push(String(e)));
      const press = el => touch ? el.tap() : el.click();
      const read = async () => cm.loadCareer(await page.evaluate(k => localStorage.getItem(k), key));
      const snap = async tag => {
        if (process.env.SHOTS) await page.screenshot({ path: process.env.SHOTS + '/' + engine.name() + '-' + width + '-' + tag + '.png' });
      };
      const resume = async () => {
        if (page.url() === 'about:blank') await page.goto(origin + '/club-manager');
        else await page.reload();
        await press(page.getByTestId('cm-slot-1').getByRole('button', { name: 'Resume Career', exact: true }));
        await press(page.getByRole('tab', { name: 'Market', exact: true }));
      };
      const card = page.getByTestId('cm-deal-card');
      const button = name => card.getByRole('button', { name });
      const waitForStatus = async label => {
        await page.getByTestId('cm-deal-status').filter({ hasText: label }).waitFor();
        await page.waitForFunction(() => {
          const node = document.querySelector('[data-testid="cm-deal-status"]');
          if (!node) return false;
          const b = node.getBoundingClientRect();
          return b.top >= 0 && b.bottom <= innerHeight - 50 && node.contains(document.elementFromPoint(b.left + 4, b.top + b.height / 2));
        });
        console.log(label, 'visible', height);
        assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
      };
      try {
        await resume();
        await page.getByLabel('Search player or club').fill(incoming.name);
        await press(page.getByRole('button', { name: /^Swap ·/ }));
        await waitForStatus('Negotiating');
        const meet = button(/^Meet ask/);
        assert(await meet.isDisabled());
        const picker = card.getByLabel('Part exchange player');
        await picker.selectOption(player.id);
        assert(await meet.isEnabled());
        const prompt = card.getByText(/counts for/);
        await prompt.scrollIntoViewIfNeeded();
        const line = await prompt.innerText();
        for (const text of [player.name, cm.money(credit, full), cm.money(cut, full), 'Aston Villa']) assert(line.includes(text), line);
        await snap('fee');
        await press(meet);
        await waitForStatus('Personal terms');
        await page.waitForFunction(k => JSON.parse(localStorage.getItem(k)).negotiation?.phase === 'terms', key);
        await resume();
        await waitForStatus('Personal terms');
        assert.equal(await prompt.innerText(), line);
        await press(button('Give him what he wants'));
        await press(button('Put it to him'));
        await waitForStatus('DEAL DONE');
        await page.waitForFunction(k => JSON.parse(localStorage.getItem(k)).negotiation?.status === 'agreed', key);
        const signed = await read();
        const arrival = signed.seasonSignings.at(-2);
        assert.equal(arrival.name, incoming.name);
        assert.equal(signed.budget, round(full.budget - cut - arrival.fee - (arrival.bonus ?? 0)));
        assert.equal(signed.seasonSignings.at(-1).exchange.cut, cut);
        assert.equal(signed.squad.length, 30);
        assert.equal(owner(signed, option.worldKey), incoming.club);
        assert.equal(signed.buybackOptions.find(r => r.id === option.id).outcome, 'ended');
        await card.scrollIntoViewIfNeeded();
        await snap('done');
        await resume();
        const loaded = await read();
        assert.equal(loaded.budget, signed.budget);
        assert.deepEqual(loaded.seasonSignings, signed.seasonSignings);
        assert.deepEqual(errors, []);
        console.log('PASS', engine.name(), width, 'swap after two reloads', signed.budget);
      } catch (e) {
        await snap('error');
        console.log((await page.locator('body').innerText()).slice(-1100), errors);
        throw e;
      } finally { await context.close(); }
    }
  } finally { await browser.close(); }
}
