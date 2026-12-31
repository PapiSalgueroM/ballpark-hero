// TZ=UTC node scripts/qa/clubManagerBuybackHistory.mjs
// Hold a negotiated fee for two summers. Play both seasons before testing
// the seller, the buyer and a return to the original job in the same save.
import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { latest } from './clubManagerEraContinuity.mjs';
const { outputFiles } = await build({
  stdin: { resolveDir: process.cwd(), contents: `
    export * from './src/lib/clubManager';
    export { turnOnNoSack } from './src/lib/clubManagerStart';
    export { keyedRng } from './src/lib/keyedRng';
    export { joinClubNow } from './src/lib/clubManagerCalendar';
    export { worldRosterOwner } from './src/lib/clubManagerWorldRoster';
    export { ensureAllEraRosters } from './src/lib/clubManagerEras';` },
  platform: 'node', format: 'esm', bundle: true, write: false, logLevel: 'error',
});
const cm = await import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64'));
await cm.ensureAllEraRosters();
const round = fee => Math.round(fee * 1e8) / 1e8;
function begin(year, club) {
  let tick = Date.UTC(year, 7, 1);
  Date.now = () => tick++;
  Math.random = cm.keyedRng('Sochaux ' + year + ' | ' + club);
  const opts = year === 2010 ? { ...latest, latestRosters: false, historicalRoster: 20100914, historicalTransferCover: 1 } : latest;
  return cm.beginLeagueCoachSeason(cm.turnOnNoSack(cm.startCareer(club, 'era' + year, undefined, undefined, undefined, undefined, opts)));
}

// Year, roster edition, seller, player, buyer, return fee, proceeds, signing bonus (null on refusal).
const deals = [
  [2005, 20050919, 'Liverpool', 'Djibril Cissé', 'Real Madrid', 18.2, 11.9, 5.9],
  [2010, 20100914, 'Chelsea', 'Nicolas Anelka', 'AC Milan', 26.4, 17.1, 2.2],
  [2015, 20150906, 'Manchester United', 'Ander Herrera', 'Chelsea', 24.4, 15.8, 9.2],
  [2020, 2020103110, 'Everton', 'Michael Keane', 'Manchester City', 28.1, 18.3, null],
];
for (const [year, edition, club, name, buyer, price, paid, bonus] of deals) {
  const resume = state => {
    assert.ok(state);
    const s = cm.loadCareer(JSON.stringify(cm.trimCareer(state)));
    assert.ok(s);
    assert.equal(s.eraId, 'era' + year);
    assert.equal(s.historicalRoster ?? s.roster2020, edition);
    assert.equal(s.budget, state.budget);
    assert.deepEqual(s.buybackOptions, state.buybackOptions);
    return s;
  };
  const start = begin(year, club);
  const bid = start.incomingBids.find(b => b.playerName === name && b.club === buyer);
  assert.equal(bid.offer, price);
  const choice = { kind: 'buyback', buyer, originalBid: price, saleSeason: 1, summers: 2, price };
  // Sweep the actual slider including both endpoints. Quoting must not
  // alter the active save, consume a bid or disturb the replay stream.
  const untouched = JSON.stringify(start);
  const samples = [];
  const random = Math.random;
  Math.random = () => assert.fail('a transfer preview drew a random number');
  try {
    for (const summers of [1, 2]) {
      let previous = 0;
      for (let step = Math.round(price * 10); step <= Math.round(price * 15); step++) {
        const proposal = { ...choice, summers, price: step / 10 };
        const beginAt = performance.now();
        const quote = cm.buybackSaleTerms(start, bid.playerId, proposal);
        samples.push(performance.now() - beginAt);
        assert.equal(quote.price, proposal.price);
        assert.equal(quote.availableSeason, 1 + summers);
        assert.ok(quote.netSaleFee >= previous && quote.netSaleFee < price);
        previous = quote.netSaleFee;
      }
    }
  } finally {
    Math.random = random;
  }
  assert.equal(JSON.stringify(start), untouched);
  samples.sort((a, b) => a - b);
  console.log(year, samples.length, 'quotes, p95 ms', samples[Math.ceil(samples.length * 0.95) - 1].toFixed(3));
  const sale = resume(cm.acceptBid(start, bid.playerId, choice));
  assert.equal(sale.budget, round(start.budget + paid));
  const [row] = cm.buybackOptionsOf(sale);
  assert.equal(row.netSaleFee, paid);
  assert.equal(row.grossSaleFee, paid);
  assert.equal(row.price, price);
  assert.equal(row.status, 'waiting');
  assert.equal(row.club, club);
  assert.equal(row.buyer, buyer);
  assert.equal(row.availableSeason, 3);
  const current = s => {
    assert.equal(cm.worldRosterOwner(s, row.worldKey), buyer);
    assert.equal(cm.startBuybackNegotiation(s, row.id), null);
  };
  current(sale);
  const summer = before => {
    let state = resume(before), matches = 0;
    for (let step = 0; step < 130; step++) {
      const next = cm.playNextEntry(state, { skipHalftime: true });
      assert.ok(!next.blocked);
      if (next.kind === 'match') matches++;
      state = next.state;
      if (next.kind === 'seasonOver') break;
    }
    assert.ok(matches >= 38);
    const after = resume(cm.startNextSeason(resume(state)));
    assert.equal(after.season, before.season + 1);
    assert.equal(after.transferWindow, 'summer');
    assert.equal(after.clubName, before.clubName);
    console.log(year, name, matches, 'matches through season', before.season, 'summer balance', after.budget);
    return after;
  };
  const second = summer(sale);
  current(second);
  assert.equal(cm.buybackOptionsOf(second)[0].status, 'waiting');
  const third = summer(second);
  const join = (s, team) => {
    // Only the job offer is a fixture. Rebuild each actual squad and budget.
    const result = resume(cm.joinClubNow({ ...s, jobHunt: { cooldowns: [], open: { club: team, status: 'accepted' } } }));
    assert.equal(result.clubName, team);
    assert.equal(result.season, s.season);
    return result;
  };
  const withBuyer = join(third, buyer);
  current(withBuyer);
  assert.deepEqual(cm.buybackOptionsOf(withBuyer), []);
  assert.equal(withBuyer.squad.filter(p => p.worldRosterKey === row.worldKey).length, 1);
  const rehired = join(withBuyer, club);
  for (const state of [third, rehired]) {
    const [right] = cm.buybackOptionsOf(state);
    assert.equal(right.id, row.id);
    assert.equal(right.price, price);
    assert.equal(cm.worldRosterOwner(state, row.worldKey), buyer);
    console.log(year, state === third ? 'retained' : 'rehired', right.status, right.refusal, state.budget);
    if (bonus === null) {
      const before = JSON.stringify(state);
      assert.equal(right.status, 'unavailable');
      assert.match(right.refusal, /Michael Keane wants to stay at a bigger club/);
      current(state);
      assert.equal(JSON.stringify(state), before);
      continue;
    }
    assert.equal(right.status, 'available');
    const talks = resume(cm.startBuybackNegotiation(state, row.id));
    assert.equal(talks.negotiation.agreedFee, price);
    const offer = talks.negotiation.terms.want;
    assert.equal(offer.bonus, bonus);
    const done = resume(cm.offerTerms(talks, offer));
    console.log(year, done.negotiation.status, offer.bonus, done.budget);
    assert.equal(done.negotiation.status, 'agreed');
    assert.deepEqual(done.seasonSignings.at(-1), { dir: 'in', name, fee: price, bonus });
    assert.equal(done.budget, round(state.budget - price - offer.bonus));
    assert.equal(cm.worldRosterOwner(done, row.worldKey), club);
    assert.equal(done.squad.filter(p => p.worldRosterKey === row.worldKey).length, 1);
    assert.equal(cm.buybackOptionsOf(done)[0].status, 'exercised');
    assert.equal(cm.startBuybackNegotiation(done, row.id), null);
    assert.equal(cm.offerTerms(done, offer), null);
  }
  let late = resume(rehired);
  for (let n = 0; n < 25 && late.transferWindow === 'summer'; n++) {
    const step = cm.playNextEntry(late, { skipHalftime: true });
    assert.ok(!step.blocked);
    late = step.state;
  }
  late = resume(late);
  assert.equal(late.transferWindow, null);
  assert.equal(cm.buybackOptionsOf(late)[0].status, 'expired');
  current(late);
  console.log('PASS', year, name, buyer, paid, 'exercise fee', price, 'expired week', late.week);
  // The original seller answers after actual match days. The same two
  // random seeds drive the fixed-price Villa rehire in simCmTransferBuyback.
  const beforeApplication = JSON.stringify(withBuyer);
  for (const [delay, startSeed] of [[2, 35], [5, 2132]]) {
    let seed = Math.imul(startSeed, 2654435761);
    Math.random = () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    let applied = resume(cm.applyForJob(resume(withBuyer), club));
    assert.equal(applied.jobHunt.open.matchesLeft, delay);
    let games = 0;
    for (let n = 0; n < 16 && applied.jobHunt.open.status === 'pending'; n++) {
      const step = cm.playNextEntry(applied, { skipHalftime: true });
      assert.ok(!step.blocked);
      if (step.kind === 'match') games++;
      applied = resume(step.state);
      current(applied);
      assert.deepEqual(cm.buybackOptionsOf(applied), []);
    }
    assert.equal(games, delay);
    assert.equal(applied.jobHunt.open.status, 'accepted');
    const back = resume(cm.joinClubNow(applied));
    assert.equal(back.clubName, club);
    assert.equal(back.season, 3);
    const [right] = cm.buybackOptionsOf(back);
    assert.equal(right.id, row.id);
    assert.equal(right.price, price);
    assert.equal(cm.worldRosterOwner(back, right.worldKey), buyer);
    console.log('Application', year, games, 'matches, week', back.week, 'balance', back.budget, right.status, right.refusal);
    if (delay === 5) {
      assert.equal(back.transferWindow, null);
      assert.equal(right.status, 'expired');
      current(back);
      continue;
    }
    assert.equal(back.transferWindow, 'summer');
    if (bonus === null) {
      assert.equal(right.status, 'unavailable');
      assert.match(right.refusal, /Michael Keane wants to stay at a bigger club/);
      current(back);
      continue;
    }
    assert.equal(right.status, 'available');
    const talks = resume(cm.startBuybackNegotiation(back, right.id));
    assert.equal(talks.negotiation.agreedFee, price);
    const wanted = talks.negotiation.terms.want;
    const accepted = resume(cm.offerTerms(talks, wanted));
    assert.equal(accepted.negotiation.status, 'agreed');
    assert.equal(accepted.budget, round(back.budget - price - wanted.bonus));
    assert.equal(accepted.squad.filter(p => p.worldRosterKey === row.worldKey).length, 1);
    assert.equal(cm.worldRosterOwner(accepted, row.worldKey), club);
    assert.equal(cm.buybackOptionsOf(accepted)[0].status, 'exercised');
    assert.equal(cm.startBuybackNegotiation(accepted, row.id), null);
    assert.equal(cm.offerTerms(accepted, wanted), null);
    console.log('After application', year, name, price, 'plus', wanted.bonus, 'leaves', accepted.budget);
  }
  assert.equal(JSON.stringify(withBuyer), beforeApplication);
}
