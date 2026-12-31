// Run from the project root. Exercise ordinary purchases, loans, fixed fees
// and the untouched opening list before the custom manager has made a signing.
import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { latest } from './clubManagerEraContinuity.mjs';
const { outputFiles } = await build({
  stdin: { resolveDir: process.cwd(), contents: `
    export * from './src/lib/clubManager';
    export { marketForMe } from './src/lib/clubManagerDifficulty';
    export { optionsAtLevel } from './src/lib/clubManagerStart';
    export { openFoundingMarket } from './src/lib/clubManagerFoundingMarket';
    export { worldRosterOwner, worldRosterView } from './src/lib/clubManagerWorldRoster';
    export { keyedRng } from './src/lib/keyedRng';
    export { turnOnNoSack } from './src/lib/clubManagerStart';` },
  platform: 'node', format: 'esm', bundle: true, write: false, logLevel: 'error',
});
const cm = await import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64'));
await cm.ensureAllEraRosters();
let tick = Date.UTC(2010, 7, 1);
Date.now = () => tick++;
const open = (club, historicalRoster) => {
  Math.random = cm.keyedRng('Sochaux 2010 | ' + club);
  return cm.turnOnNoSack(cm.startCareer(club, 'era2010', undefined, undefined, undefined, undefined,
    { ...latest, latestRosters: false, historicalRoster, historicalTransferCover: 1 }));
};
const current = open('Arsenal', 20100914);
const prior = open('Arsenal', 20100913);
const from = cm.buildMarket(current).filter(p => p.club === 'Sochaux');

assert.equal(from.length, 26);
let rejected = 0;
for (const level of ['veryeasy', 'easy', 'normal', 'hard', 'legend']) {
  const s = { ...current, startOptions: cm.optionsAtLevel(current, level) };
  const snapshot = JSON.stringify(s);
  const [p] = cm.marketForMe(s, from.filter(r => r.name === 'Loïc Poujol'));
  const fee = cm.releaseClauseOf(p, s.season);
  assert.ok(fee);
  for (const [action, cost] of [[cm.buyPlayer, p.price], [cm.loanIn, cm.loanFeeOf(p)], [cm.payClause, fee]]) {
    for (const invalid of [{ ...p, price: 0 }, { ...p, club: 'PSG' }, { ...p, rating: 77 }]) {
      assert.equal(action(s, invalid), null);
      rejected++;
    }
    const next = action(s, p);
    assert.ok(next, level + ' ' + action.name);
    const saved = cm.loadCareer(JSON.stringify(cm.trimCareer(next)));
    assert.ok(saved);
    assert.equal(saved.budget, Math.round((s.budget - cost) * 1e8) / 1e8);
    assert.equal(saved.squad.filter(r => r.name === p.name).length, 1);
    assert.deepEqual(cm.heldPositions(saved.squad.find(r => r.name === p.name)), ['CDM', 'LM']);
    assert.equal(action(saved, p), null);
  }
  assert.ok(cm.startNegotiation(s, p));
  assert.equal(JSON.stringify(s), snapshot);
  console.log(level, 'purchase, loan, clause and talks checked', p.price, cm.loanFeeOf(p), fee);
}
assert.equal(rejected, 45);
const previous = cm.buildMarket(prior).filter(p => p.club === 'Sochaux');
const added = from.filter(p => !previous.some(q => q.name === p.name));
assert.equal(added.length, 10);
for (const player of added) {
  for (const p of [player, { ...player, club: 'PSG' }]) {
    assert.equal(cm.buyPlayer(prior, p), null);
    assert.equal(cm.loanIn(prior, p), null);
    assert.equal(cm.startNegotiation(prior, p), null);
    assert.equal(cm.payClause(prior, p), null);
  }
}
console.log('45 altered offers rejected and 10 missing registrations blocked with both seller names');

const resume = s => {
  const held = cm.loadCareer(JSON.stringify(cm.trimCareer(s)));
  assert.ok(held);
  assert.equal(held.historicalRoster, 20100914);
  assert.equal(held.budget, s.budget);
  return held;
};
const start = cm.beginLeagueCoachSeason(open('Chelsea', 20100914));
const bid = start.incomingBids.find(p => p.playerName === 'Nicolas Anelka');
assert.equal(bid.club, 'AC Milan');
const quote = cm.buybackSaleTerms(start, bid.playerId);
assert.deepEqual(quote, { grossSaleFee: 21.1, netSaleFee: 21.1, price: 33, availableSeason: 2 });
let state = resume(cm.acceptBid(start, bid.playerId, 'buyback'));
assert.equal(state.budget, start.budget + 21.1);
const [option] = cm.buybackOptionsOf(state);
assert.equal(option.status, 'waiting');
assert.equal(cm.worldRosterOwner(state, option.worldKey), bid.club);
let games = 0;
for (let n = 0; n < 110; n++) {
  const step = cm.playNextEntry(state, { skipHalftime: true });
  assert.ok(!step.blocked);
  if (step.kind === 'match') games++;
  state = resume(step.state);
  if (step.kind === 'seasonOver') break;
}
assert.ok(games >= 38);
const summer = resume(cm.startNextSeason(state));
assert.equal(summer.season, 2);
assert.equal(cm.buybackOptionsOf(summer)[0].status, 'available');
const hard = { ...summer, startOptions: cm.optionsAtLevel(summer, 'hard') };
const talks = resume(cm.startBuybackNegotiation(hard, option.id));
assert.equal(talks.negotiation.agreedFee, 33);
const wanted = talks.negotiation.terms.want;
const bad = { ...talks, negotiation: { ...talks.negotiation, agreedFee: 1 } };
const refused = cm.offerTerms(bad, wanted);
assert.equal(refused.budget, summer.budget);
assert.equal(cm.worldRosterOwner(refused, option.worldKey), bid.club);
const signed = resume(cm.offerTerms(talks, wanted));
assert.equal(signed.budget, Math.round((summer.budget - 33 - wanted.bonus) * 1e8) / 1e8);
assert.equal(signed.squad.filter(p => p.worldRosterKey === option.worldKey).length, 1);
assert.equal(cm.worldRosterOwner(signed, option.worldKey), 'Chelsea');
assert.equal(cm.buybackOptionsOf(signed)[0].status, 'exercised');
assert.equal(cm.startBuybackNegotiation(signed, option.id), null);
console.log('Anelka sold,', games, 'matches, agreed buyback on hard, one registration, no second charge');

function checkDeclinedBuyback() {
  const start = cm.beginLeagueCoachSeason(open('Sochaux', 20100914));
  const bid = start.incomingBids.find(p => p.playerName === 'Jérémie Bréchet');
  assert.equal(bid.club, 'Real Madrid');
  const quote = cm.buybackSaleTerms(start, bid.playerId);
  assert.deepEqual(quote, { grossSaleFee: 1.3, netSaleFee: 1.3, price: 2, availableSeason: 2 });
  let state = resume(cm.acceptBid(start, bid.playerId, 'buyback'));
  assert.equal(state.budget, start.budget + 1.3);
  const [option] = cm.buybackOptionsOf(state);
  assert.equal(option.status, 'waiting');
  assert.equal(cm.worldRosterOwner(state, option.worldKey), bid.club);
  let games = 0;
  for (let n = 0; n < 110; n++) {
    const step = cm.playNextEntry(state, { skipHalftime: true });
    assert.ok(!step.blocked);
    if (step.kind === 'match') games++;
    state = resume(step.state);
    if (step.kind === 'seasonOver') break;
  }
  assert.ok(games >= 38);
  const summer = resume(cm.startNextSeason(state));
  assert.equal(summer.season, 2);
  const reply = cm.buybackOptionsOf(summer)[0];
  assert.equal(reply.status, 'unavailable');
  assert.match(reply.refusal, /wants to stay at a bigger club/);
  assert.equal(cm.startBuybackNegotiation(summer, option.id), null);
  assert.equal(cm.worldRosterOwner(summer, option.worldKey), bid.club);
  console.log('Bréchet sold,', games, 'matches, Madrid still own the player after his refusal');
}
checkDeclinedBuyback();

// Seed 50 used to sell Touré from City to Chelsea before the opening search.
const spec = {
  name: 'Rowan Borough', stadium: 'Rowan Park', leagueId: 'premier2010', identity: 'balanced', budgetTier: 'big',
  crest: { shape: 0, pattern: 0, color1: '#123456', color2: '#ffffff', initials: 'RB' },
};
spec.replacedClub = cm.customBoardPreview(spec, 'era2010').replaced;
const before = cm.engineRegistrations();
let reference;
for (let i = 0; i < 70; i++) {
  Math.random = cm.keyedRng('founding issue ' + i);
  const draft = cm.openFoundingMarket(spec, 'era2010', 150, undefined, latest);
  assert.ok(draft);
  const identities = draft.offers.map(p => [p.club, p.name, p.age, p.position, p.fee].join('|')).sort();
  if (!i) reference = identities;
  assert.deepEqual(identities, reference, 'Opening market changed on draft ' + i);
  const target = draft.offers.filter(p => p.name === 'Yaya Touré');
  assert.deepEqual(target.map(p => p.club), ['Manchester City']);
  assert.match(draft.refusal(target[0]), /wants to stay at a bigger club/);
  assert.equal(draft.finish(), null);
  assert.deepEqual(cm.engineRegistrations(), before);
}
console.log('Same', reference.length, 'opening offers in 70 drafts, Touré at Manchester City, refusal intact');
