/* Run with CM_TRANSFER_BUYBACK_CONTROL=strike to raise the strike on the same accepted bid.
 * The exact-quote assertion must fail. The control edits an in-memory bundle only. */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const control = process.env.CM_TRANSFER_BUYBACK_CONTROL;
let changed = false;
if (control) assert.equal(control, 'strike');
const controlPlugin = { name: 'buyback-strike-control', setup(builder) {
  builder.onLoad({ filter: /clubManagerBuybacks\.ts$/ }, file => {
    const source = fs.readFileSync(file.path, 'utf8');
    const anchor = 'Math.round(bid * 12.5) / 10';
    assert.equal(source.split(anchor).length, 2, 'control must change the real strike exactly once');
    changed = true;
    return { contents: source.replace(anchor, 'Math.round(bid * 15) / 10'), loader: 'ts' };
  });
} };
const out = await build({
  stdin: { contents: "import '@/lib/clubManagerTactics'; export * from '@/lib/clubManager'; export {joinClubNow} from '@/lib/clubManagerCalendar'; export {recordWorldRosterTransfer, worldRosterOwner, worldRosterView} from '@/lib/clubManagerWorldRoster';", resolveDir: root },
  bundle: true, platform: 'node', format: 'cjs', write: false, logLevel: 'silent', plugins: control ? [controlPlugin] : [],
});
if (control) { assert(changed); console.log('CONTROL FIRED: substituted the 150% strike for the 125% strike'); }
const mod = { exports: {} };
const run = new Function('module', 'exports', 'require', out.outputFiles[0].text);
Date.now = () => 1793000000000;
globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
run(mod, mod.exports, createRequire(import.meta.url));
const cm = mod.exports;

function seeded(seed, operation) {
  const prior = Math.random;
  let draws = 0;
  Math.random = () => {
    draws++;
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  try { return { result: operation(), draws }; } finally { Math.random = prior; }
}
const value = (seed, operation) => seeded(seed, operation).result;
const reload = state => cm.loadCareer(JSON.stringify(state));
const buyer = 'Manchester City', club = 'Aston Villa', name = 'Ibrahim Mbaye', playerId = 'p-ibrahim-mbaye';
const start = value(2, () => cm.beginLeagueCoachSeason(cm.startCareer(club, 'now', undefined, undefined, undefined, undefined, {
  championshipPlayoffs: true, bundesligaPlayoff: true, frenchPlayoffs: true, inSeasonRatings: true,
  worldRatingTiming: true, opening2026Loans: true, opening2026Transfers: true,
})));
const bid = start.incomingBids.find(row => row.playerId === playerId);
assert.deepEqual(bid, { playerId, playerName: name, club: buyer, offer: 12.7, status: 'open' });
assert.equal(start.budget, 73);
const quote = { grossSaleFee: 10.2, netSaleFee: 10.2, price: 15.9, availableSeason: 2 };
const original = JSON.stringify(start);
assert.deepEqual(seeded(51, () => cm.buybackSaleTerms(start, playerId)), { result: quote, draws: 0 });
assert.equal(JSON.stringify(start), original, 'reading the quote must preserve the full career');

const cash = seeded(65, () => cm.acceptBid(start, playerId));
assert.equal(cash.draws, 0);
assert.equal(cash.result.budget, 85.7);
assert.equal(cash.result.buybackOptions, undefined);
const sold = cm.acceptBid(start, playerId, 'buyback');
assert.equal(sold.budget, 83.2);
assert.deepEqual(sold.seasonSignings.at(-1), { dir: 'out', name, fee: 10.2 });
const [option] = cm.buybackOptionsOf(reload(sold));
assert.equal(option.status, 'waiting');
assert.equal(option.buyer, buyer);
assert.equal(option.club, club);
assert.equal(cm.worldRosterOwner(sold, option.worldKey), buyer);
assert.equal(cm.worldRosterOwner(cash.result, option.worldKey), buyer);
assert.equal(sold.squad.some(p => p.id === playerId), false);
assert.equal(cm.acceptBid(sold, playerId, 'buyback'), null);
assert.equal(cm.startBuybackNegotiation(sold, option.id), null);
assert.deepEqual(start.incomingBids.find(row => row.playerId === playerId), bid);
const cut = { ...start, squad: start.squad.map(p => p.id === playerId ? { ...p, sellOnOwed: { club: 'Brentford', pct: 20 } } : p) };
assert.equal(cm.buybackSaleTerms(cut, playerId).netSaleFee, 8.2);
assert.equal(cm.acceptBid(cut, playerId, 'buyback').budget, 81.2);
console.log('Matched sale: Villa receive 12.7m cash or 10.2m with a 15.9m right. A 20% sell-on leaves 8.2m.');

function toReview(sold) {
  let state = sold, matches = 0;
  for (let n = 0; state.week < state.calendar.length && n < 120; n++) {
    const next = value(33652 + Math.imul(n, 2654435761), () => cm.playNextEntry(state, { skipHalftime: true }));
    state = next.state;
    if (next.report) matches++;
  }
  assert.equal(state.week, state.calendar.length);
  assert(matches > 38);
  return { review: value(33955, () => cm.finishSeason(state)).state, matches };
}
const { review, matches } = toReview(sold);
const summer = value(1013904226, () => cm.startNextSeason(review));
assert.equal(summer.season, 2);
assert.equal(summer.transferWindow, 'summer');
assert.equal(cm.buybackOptionsOf(summer)[0].status, 'available');
assert.equal(seeded(22, () => cm.buybackOptionsOf(summer)).draws, 0);
const away = value(1013904226, () => cm.startNextSeason(review, 'Everton'));
assert.equal(away.clubName, 'Everton');
assert.deepEqual(cm.buybackOptionsOf(away), []);
assert(away.buybackOptions.some(row => row.id === option.id), 'the right remains with Villa across an appointment');
assert.equal(cm.startBuybackNegotiation(away, option.id), null);

const opened = seeded(516, () => cm.startBuybackNegotiation(summer, option.id));
assert.equal(opened.draws, 0);
const talks = opened.result;
assert.equal(talks.negotiation.buybackId, option.id);
assert.equal(talks.negotiation.agreedFee, 15.9);
assert.equal(talks.budget, summer.budget);
assert.equal(talks.negotiation.phase, 'terms');
assert.equal(cm.startBuybackNegotiation(talks, option.id), null);
const wanted = talks.negotiation.terms.want;
const refusal = cm.offerTerms(talks, { years: 1, wage: 1, bonus: 0, role: 'prospect' });
assert(refusal && refusal.negotiation.status !== 'agreed');
assert.equal(refusal.budget, summer.budget);
assert.equal(cm.worldRosterOwner(refusal, option.worldKey), buyer);
const signed = value(511, () => cm.offerTerms(reload(talks), wanted));
assert.equal(signed.budget, Math.round((summer.budget - 15.9 - wanted.bonus) * 10) / 10);
assert.deepEqual(reload(signed).seasonSignings.at(-1), { dir: 'in', name, fee: 15.9, bonus: wanted.bonus });
assert.equal(signed.squad.filter(p => p.worldRosterKey === option.worldKey).length, 1);
assert.equal(cm.worldRosterOwner(signed, option.worldKey), club);
assert.equal(cm.buybackOptionsOf(reload(signed))[0].status, 'exercised');
assert.equal(cm.startBuybackNegotiation(signed, option.id), null);
assert.equal(cm.offerTerms(signed, wanted), null);
console.log(`After ${matches} competitive matches, one signing cost 15.9m plus ${wanted.bonus}m, balance ${summer.budget}m to ${signed.budget}m.`);

for (const variant of [
  { transferWindow: null }, { incomingBids: [{ ...bid, loan: true }] },
  { incomingBids: [{ ...bid, clauseMet: true }] }, { incomingBids: [{ ...bid, offer: -1 }] },
  { worldSeed: undefined, worldRoster: undefined }, { worldRoster: { version: 2 } },
  { incomingBids: [{ ...bid, playerName: 'Wrong player' }] },
]) {
  const state = { ...start, ...variant };
  assert.equal(cm.buybackSaleTerms(state, playerId), null);
  assert.equal(cm.acceptBid(state, playerId, 'buyback'), null);
}
for (const state of [
  { ...summer, budget: 15.8 }, { ...summer, coldNames: [name] },
  { ...summer, squad: [...summer.squad, ...summer.squad].slice(0, 30) },
]) {
  const row = cm.buybackOptionsOf(state)[0];
  assert.equal(row.status, 'unavailable');
  assert(row.refusal);
  assert.equal(cm.startBuybackNegotiation(state, option.id), null);
}
for (const negotiation of [
  { ...talks.negotiation, agreedFee: 0 },
  { ...talks.negotiation, player: { ...talks.negotiation.player, worldRosterKey: 'wrong key' } },
  { ...talks.negotiation, buybackId: 'wrong right' },
]) {
  const failed = cm.offerTerms({ ...talks, negotiation }, wanted);
  assert.equal(failed.budget, talks.budget);
  assert.equal(cm.worldRosterOwner(failed, option.worldKey), buyer);
  assert.equal(failed.squad.some(p => p.worldRosterKey === option.worldKey), false);
}
const poor = { ...talks, budget: 15.9 };
const rejected = cm.offerTerms(poor, wanted);
assert.equal(rejected.budget, poor.budget);
assert.equal(cm.worldRosterOwner(rejected, option.worldKey), buyer);
const tooLate = { ...summer, transferWindow: null };
assert.equal(cm.buybackOptionsOf(tooLate)[0].status, 'expired');
assert.equal(cm.startBuybackNegotiation(tooLate, option.id), null);
const record = cm.worldRosterView(sold).records.find(row => row.key === option.worldKey);
for (const [kind, to] of [['permanent', 'Chelsea'], ['retire', null]]) {
  const moved = cm.recordWorldRosterTransfer(sold, { player: record.player, from: buyer, to, kind, key: option.worldKey });
  assert.equal(cm.worldRosterOwner(moved, option.worldKey), to, 'the ownership control must actually move the player');
  const later = { ...summer, worldRoster: moved.worldRoster };
  assert.equal(cm.buybackOptionsOf(later)[0].status, 'ended');
  assert.equal(cm.startBuybackNegotiation(later, option.id), null);
  const stale = cm.offerTerms({ ...talks, worldRoster: moved.worldRoster }, wanted);
  assert.equal(stale?.budget ?? talks.budget, talks.budget);
  assert.equal(stale?.squad.some(p => p.worldRosterKey === option.worldKey) ?? false, false);
}
const stored = sold.buybackOptions[0];
for (const broken of [{ version: 2 }, [stored, stored], [{ ...stored, price: 0 }], [{ ...stored, version: 2 }]]) {
  const corrupted = { ...summer, buybackOptions: broken };
  assert.equal(cm.startBuybackNegotiation(corrupted, option.id), null);
  assert.equal(cm.buybackSaleTerms({ ...start, buybackOptions: broken }, playerId), null);
  assert.deepEqual(cm.acceptBid({ ...start, buybackOptions: broken }, playerId).buybackOptions, broken);
}
console.log('PASS simCmTransferBuyback: ownership, eligibility, refusals, reload, expiry and single settlement');

// Start a second career from scratch, with current cash rules. Rejoin
// the seller on either side of the window using two real board decisions.
const current = value(2, () => cm.beginLeagueCoachSeason(cm.startCareer(club, 'now', undefined, undefined, undefined, undefined, {
  championshipPlayoffs: true, bundesligaPlayoff: true, frenchPlayoffs: true, inSeasonRatings: true,
  worldRatingTiming: true, opening2026Loans: true, opening2026Transfers: true,
  exactSaleBalance: 1, exactTransferCosts: 1,
})));
const newSale = reload(cm.acceptBid(current, playerId, 'buyback'));
assert.equal(newSale.budget, 83.2);
assert.equal(cm.buybackOptionsOf(newSale)[0].id, option.id);
const departure = toReview(newSale);
const newAway = reload(value(1013904226, () => cm.startNextSeason(departure.review, 'Everton')));
assert.equal(newAway.exactTransferCosts, 1);
assert.deepEqual(cm.buybackOptionsOf(newAway), []);
assert.equal(cm.startBuybackNegotiation(newAway, option.id), null);
const otherClub = JSON.stringify(newAway);
for (const [delay, seed] of [[2, 35], [5, 2132]]) {
  let submitted = value(Math.imul(seed, 2654435761), () => cm.applyForJob(reload(newAway), club));
  assert.equal(submitted.jobHunt.open.matchesLeft, delay);
  for (let i = 0; i < 10 && submitted.jobHunt.open.status === 'pending'; i++) {
    submitted = reload(value(300 + i, () => cm.playNextEntry(submitted, { skipHalftime: true })).state);
  }
  assert.equal(submitted.jobHunt.open.status, 'accepted');
  const back = reload(value(241, () => cm.joinClubNow(submitted)));
  assert.equal(back.clubName, club);
  assert.equal(back.exactTransferCosts, 1);
  assert.equal(back.exactSaleBalance, 1);
  assert.equal(cm.worldRosterOwner(back, option.worldKey), buyer);
  const [right] = cm.buybackOptionsOf(back);
  assert.equal(right.id, option.id);
  const discussion = cm.startBuybackNegotiation(back, option.id);
  if (delay === 5) {
    assert.equal(back.transferWindow, null);
    assert.equal(right.status, 'expired');
    assert.equal(discussion, null);
    console.log('Buyback expired before Villa rehired the manager', back.week, back.budget);
    continue;
  }
  assert.equal(back.transferWindow, 'summer');
  assert.equal(right.status, 'available');
  const terms = discussion.negotiation.terms.want;
  assert.equal(discussion.negotiation.agreedFee, 15.9);
  assert.equal(terms.bonus, 8.3);
  assert.equal(back.budget, 74.54);
  const accepted = reload(value(511, () => cm.offerTerms(reload(discussion), terms)));
  assert.equal(accepted.budget, 50.34);
  assert.equal(accepted.squad.filter(p => p.worldRosterKey === option.worldKey).length, 1);
  assert.equal(cm.worldRosterOwner(accepted, option.worldKey), club);
  assert.equal(cm.buybackOptionsOf(accepted)[0].status, 'exercised');
  assert.equal(cm.startBuybackNegotiation(accepted, option.id), null);
  assert.equal(cm.offerTerms(accepted, terms), null);
  assert.deepEqual(accepted.seasonSignings.at(-1), { dir: 'in', name, fee: 15.9, bonus: 8.3 });
  console.log('Villa rehired before the deadline, paid once and reloaded', back.week, back.budget, accepted.budget);
}
assert.equal(JSON.stringify(newAway) === otherClub, true);

const { checkCounter } = await import('./qa/clubManagerBuybackCounter.mjs');
checkCounter({ cm, start: current, club, name, playerId, buyer, value, reload, toReview });
