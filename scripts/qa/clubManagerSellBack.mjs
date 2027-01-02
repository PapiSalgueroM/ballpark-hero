// TZ=UTC node scripts/qa/clubManagerSellBack.mjs [--resales] [--browser] [--webkit]
import { checkJanuary } from './clubManagerSellBackWinter.mjs';
import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { latest } from './clubManagerEraContinuity.mjs';
const { outputFiles } = await build({
  stdin: { resolveDir: process.cwd(), contents: `
    export * from './src/lib/clubManager';
    export { turnOnNoSack } from './src/lib/clubManagerStart';
    export { keyedRng } from './src/lib/keyedRng';
    export { joinClubNow } from './src/lib/clubManagerCalendar';
    export { worldRosterOwner, worldRosterView } from './src/lib/clubManagerWorldRoster';
    export { ensureAllEraRosters } from './src/lib/clubManagerEras';` },
  platform: 'node', format: 'esm', bundle: true, write: false, logLevel: 'error',
});
const cm = await import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64'));
await cm.ensureAllEraRosters();
const round = fee => Math.round(fee * 1e8) / 1e8;
function begin(year, club) {
  let tick = Date.UTC(year, 7, 1);
  Date.now = () => tick++;
  Math.random = cm.keyedRng('Sell-back ' + year + ' | ' + club);
  const opts = year === 2010 ? { ...latest, latestRosters: false, historicalRoster: 20100914, historicalTransferCover: 1 } : latest;
  return cm.beginLeagueCoachSeason(cm.turnOnNoSack(cm.startCareer(club, year === 2026 ? 'now' : 'era' + year, undefined, undefined, undefined, undefined, opts)));
}

const cases = [
  [2005, 'Real Madrid', 'Liverpool', 'Djibril Cissé'],
  [2010, 'AC Milan', 'Chelsea', 'Nicolas Anelka'],
  [2015, 'Chelsea', 'Manchester United', 'Ander Herrera'],
  [2020, 'Manchester City', 'Everton', 'Michael Keane'],
  [2026, 'Arsenal', 'Brentford', 'Keane Lewis-Potter'],
];
const save = state => {
  assert.ok(state);
  const reopened = cm.loadCareer(JSON.stringify(cm.trimCareer(state)));
  assert.equal(reopened.budget, state.budget);
  assert.deepEqual(reopened.sellBacks, state.sellBacks);
  return reopened;
};
const join = (state, club) => {
  const result = save(cm.joinClubNow({ ...state, jobHunt: { cooldowns: [], open: { club, status: 'accepted' } } }));
  assert.equal(result.clubName, club);
  return result;
};
const now = Date.now, random = Math.random;
const checks = [];
const resales = [];
const scenarios = [];
for (const [year, buyer, seller, name] of cases) {
  const start = begin(year, buyer);
  const player = cm.marketForScreen(start).find(p => p.name === name && p.club === seller);
  const negotiation = cm.startNegotiation(start, player);
  const talk = save(cm.makeOffer(negotiation, negotiation.negotiation.theirAsk));
  const terms = talk.negotiation.terms.want;
  const quote = cm.sellBackQuote(talk);
  const original = JSON.stringify(talk);
  const without = save(cm.offerTerms(talk, terms));
  const signed = save(cm.offerTermsWithSellBack(talk, terms, quote.key));
  assert.equal(JSON.stringify(talk), original);
  assert.equal(signed.budget, round(without.budget - quote.premium));
  assert.equal(cm.sellBackOptionsOf(without).length, 0);
  const [option] = cm.sellBackOptionsOf(signed);
  const { id, worldKey } = option;
  assert.equal(option.status, 'waiting');
  assert.equal(cm.exerciseSellBack(signed, id), null);
  assert.equal(cm.worldRosterOwner(signed, worldKey), buyer);
  assert.equal(cm.startBuybackNegotiation(signed, id), null);
  console.log(year, buyer, name, 'fee', quote.fee, 'bonus', terms.bonus, 'remaining', signed.budget, 'return', quote.price);
  let state = save(signed);
  let matches = 0;
  for (let i = 0; i < 150; i++) {
    const next = cm.playNextEntry(state, { skipHalftime: true });
    assert.ok(!next.blocked);
    if (next.kind === 'match') matches++;
    state = next.state;
    if (next.kind === 'seasonOver') break;
  }
  const summer = save(cm.startNextSeason(save(state)));
  assert.equal(summer.season, 2);
  assert.equal(summer.clubName, buyer);
  const [ready] = cm.sellBackOptionsOf(summer);
  console.log(year, matches, 'matches', summer.budget, ready.status, ready.reason, 'places', cm.worldRosterFor(summer, seller).length);
  const returned = cm.exerciseSellBack(summer, id);
  if ([2005, 2015, 2020].includes(year)) scenarios.push({ year, talk, signed, summer, returned });
  const expected = year === 2015 ? 'funds' : year >= 2020 ? 'refusal' : 'accepted';
  checks.push({ year, signed, summer, returned, option, expected, matches });
  const first = join(signed, seller);
  const back = join(first, buyer);
  const away = join(summer, seller);
  const home = join(away, buyer);
  const [restored] = cm.sellBackOptionsOf(home);
  console.log('appointed', year, first.budget, back.budget, away.budget, home.budget, restored.status, restored.reason);
  if (returned) {
    const sold = save(returned);
    const moved = join(sold, seller);
    const rejoined = join(moved, buyer);
    console.log('returned', year, sold.budget, moved.budget, rejoined.budget, moved.squad.filter(p => p.worldRosterKey === worldKey).length, cm.sellBackOptionsOf(rejoined)[0].status);
  }
}


// Branch from the actual agreed saves so the checks never change the next
// career's transfer stream or replace the original results.
function checkSeason({ year, signed, summer, returned, option, expected, matches }) {
  const { id, name, buyer, seller, price, worldKey, fee, bonus } = option;
  const before = JSON.stringify(summer);
  const [{ status, reason }] = cm.sellBackOptionsOf(summer);
  assert.equal(status, expected === 'accepted' ? 'available' : 'unavailable');
  assert.ok(matches >= 38);
  assert.equal(cm.worldRosterOwner(summer, worldKey), buyer);
  const refused = state => {
    const snapshot = JSON.stringify(state);
    assert.equal(cm.exerciseSellBack(state, id), null);
    assert.equal(JSON.stringify(state), snapshot);
  };
  if (expected !== 'accepted') {
    assert.equal(returned, null);
    assert.match(reason, expected === 'funds' ? /enough left in their budget/ : /won’t go back/);
    refused(summer);
  }
  // Compare like-for-like gates and friendly receipts between jobs.
  const move = (state, club) => {
    Math.random = cm.keyedRng('job | ' + year + ' | ' + club);
    return join(save(state), club);
  };
  const costs = (state, club, delta) => {
    const baseline = { ...state };
    delete baseline.sellBacks;
    const without = move(baseline, club);
    const hired = move(state, club);
    assert.equal(hired.budget, round(without.budget + delta));
    return hired;
  };
  const sellerStart = costs(signed, seller, fee);
  const backStart = costs(sellerStart, buyer, -fee - bonus);
  assert.deepEqual(cm.sellBackOptionsOf(sellerStart), []);
  assert.equal(cm.sellBackOptionsOf(backStart)[0].status, 'waiting');
  refused(sellerStart);
  refused(backStart);
  const old = move(summer, seller);
  assert.deepEqual(cm.sellBackOptionsOf(old), []);
  refused(old);
  assert.equal(cm.startBuybackNegotiation(old, id), null);
  const rehired = move(old, buyer);
  assert.equal(cm.sellBackOptionsOf(rehired)[0].id, id);
  assert.equal(cm.sellBackOptionsOf(rehired)[0].status, status);
  if (expected !== 'accepted') refused(rehired);
  else {
    const second = save(cm.exerciseSellBack(rehired, id));
    assert.equal(second.budget, round(rehired.budget + price));
    const after = save(returned);
    assert.equal(after.budget, round(summer.budget + price));
    assert.equal(cm.worldRosterOwner(after, worldKey), seller);
    assert.equal(after.squad.some(p => p.worldRosterKey === worldKey), false);
    assert.equal(after.transferLog.filter(t => t.sellBackId === id && t.to === seller).length, 1);
    assert.equal(after.transferLog.at(-1).fee, price);
    assert.equal(cm.sellBackOptionsOf(after)[0].status, 'exercised');
    refused(after);
    // Fill the entire capped feed with unrelated loans. The deal itself
    // has disappeared, but the receipt must still follow both employers.
    const filled = save({ ...after, transferLog: Array.from({ length: 80 }, (_, i) => ({
      name: 'Loan ' + (i + 1), from: 'Inter', to: 'Marseille', fee: 0.1, week: 0, season: 2, loan: true,
    })) });
    assert.equal(filled.transferLog.length, 80);
    assert.ok(!filled.transferLog.some(t => t.sellBackId));
    for (const state of [after, filled]) {
      const sold = costs(state, seller, -price);
      assert.equal(sold.squad.filter(p => p.worldRosterKey === worldKey).length, 1);
      const back = costs(sold, buyer, price);
      assert.equal(back.squad.filter(p => p.worldRosterKey === worldKey).length, 0);
      assert.equal(cm.sellBackOptionsOf(back)[0].status, 'exercised');
      refused(sold);
      refused(back);
    }
    // No double sale through an old button after a new permanent owner.
    const player = summer.squad.find(p => p.worldRosterKey === worldKey);
    const different = year === 2005 ? 'Arsenal' : 'Juventus';
    const alt = save(cm.acceptBid({ ...summer, incomingBids: [
      { playerId: player.id, playerName: name, club: different, status: 'open', offer: price },
    ] }, player.id));
    assert.equal(cm.worldRosterOwner(alt, worldKey), different);
    assert.equal(cm.sellBackOptionsOf(alt)[0].status, 'ended');
    refused(alt);
    resales.push({ year, summer, option, returned, alternative: alt });
    const limited = { ...summer, squad: [player, ...summer.squad.filter(p => p !== player).slice(0, 13)] };
    refused(limited);
    const other = summer.squad.find(p => p.id !== player.id);
    const reserved = { ...summer, incomingBids: [{ club: seller, playerId: other.id, playerName: other.name,
      status: 'open', offer: cm.buyerPool(summer).find(c => c.name === seller).budget }] };
    assert.match(cm.sellBackOptionsOf(reserved)[0].reason, /enough left in their budget/);
    refused(reserved);
    refused({ ...summer, sacked: true });
    refused({ ...summer, squad: summer.squad.map(p => p.id === player.id ? { ...p, worldRosterKey: 'other' } : p) });
    if (year === 2005) {
      let full = save(summer);
      const pool = cm.buildMarket(full).filter(m => m.club !== seller && m.club !== buyer && !m.isYouth);
      for (const mp of pool) {
        if (cm.worldRosterFor(full, seller).length >= 30) break;
        full = cm.recordAiDeals(full, [{ mp, to: seller, fee: mp.price }]);
      }
      full = save(full);
      assert.equal(cm.worldRosterFor(full, seller).length, 30);
      assert.match(cm.sellBackOptionsOf(full)[0].reason, /can’t register/);
      refused(full);
      console.log('Registration limit held at 30 after reload.');
    }
  }
  let late = save(summer);
  Math.random = cm.keyedRng('deadline | ' + year);
  for (let i = 0; i < 25 && late.transferWindow === 'summer'; i++) {
    const step = cm.playNextEntry(late, { skipHalftime: true });
    assert.ok(!step.blocked);
    late = step.state;
  }
  late = save(late);
  assert.equal(late.transferWindow, null);
  assert.equal(cm.sellBackOptionsOf(late)[0].status, 'expired');
  refused(late);
  assert.equal(JSON.stringify(summer), before);
  console.log('PASS sell-back', year, expected, 'both budgets, job changes and week', late.week, 'expiry');
}

for (const check of checks) checkSeason(check);

for (const c of cases) checkJanuary({ cm, begin, join, save, round }, c);

if (process.argv.includes('--resales')) {
  const { checkResales } = await import('./clubManagerResaleSeason.mjs');
  const fixtures = [];
  assert.equal(resales.length, 2);
  for (const scenario of resales) checkResales({ ...scenario, cm, join, save, fixtures });
  if (process.argv.includes('--browser')) {
    Date.now = now;
    Math.random = random;
    const { checkResaleBrowser } = await import('./clubManagerResaleBrowser.mjs');
    await checkResaleBrowser(cm, fixtures);
  }
} else if (process.argv.includes('--browser')) {
  const { sellBackBrowser } = await import('./clubManagerSellBackBrowser.mjs');
  await sellBackBrowser(cm.SAVE_KEY, scenarios);
}
