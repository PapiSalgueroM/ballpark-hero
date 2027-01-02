// Called by clubManagerSellBack.mjs. Fill the capped feed with unrelated
// loans, then change jobs twice during the actual January window.
import assert from 'node:assert/strict';

const fixtures = {
  2005: [23.2, 24.4, 16.2, 48, 'available'],
  2010: [18.9, 19.8, 13.2, 52, 'available'],
  2015: [32.7, 34.3, 22.9, 48, 'available'],
  2020: [33.1, 34.8, 23.2, 53, 'unavailable'],
  2026: [27.6, 29, 19.3, 46, 'unavailable'],
};

export function checkJanuary({ cm, begin, join, save, round }, [year, buyer, seller, name]) {
  const [base, fee, price, matches, status] = fixtures[year];
  let state = begin(year, buyer);
  let played = 0;
  const advance = () => {
    const next = cm.playNextEntry(state, { skipHalftime: true });
    assert.ok(!next.blocked);
    state = next.state;
    if (next.kind === 'match') played++;
    return next.kind;
  };
  for (let i = 0; i < 110 && state.transferWindow !== 'january'; i++) advance();
  assert.equal(state.transferWindow, 'january');
  assert.ok(played >= 14);
  state = save(state);
  const target = cm.marketForScreen(state).filter(p => p.name === name && p.club === seller);
  assert.equal(target.length, 1);
  const offer = cm.startNegotiation(state, target[0]);
  const talk = cm.makeOffer(offer, offer.negotiation.theirAsk);
  const quote = cm.sellBackQuote(talk);
  assert.deepEqual([quote.baseFee, quote.fee, quote.price], [base, fee, price]);
  const terms = talk.negotiation.terms.want;
  const signed = cm.offerTermsWithSellBack(talk, terms, quote.key);
  assert.equal(signed.negotiation.status, 'agreed');
  assert.equal(signed.budget, round(state.budget - fee - terms.bonus));
  const [option] = cm.sellBackOptionsOf(signed);
  const key = option.worldKey;
  const filled = save({ ...signed, transferLog: Array.from({ length: 80 }, (_, i) => ({
    name: 'Loan ' + (i + 1), from: 'Inter', to: 'Marseille', fee: 0.1, week: state.week, season: 1, loan: true,
  })) });
  const old = join(filled, seller);
  const again = join(old, buyer);
  for (const s of [filled, old, again]) {
    assert.equal(s.transferWindow, 'january');
    assert.equal(s.transferLog.length, 80);
    assert.ok(!s.transferLog.some(line => line.sellBackId === option.id));
    assert.equal(cm.worldRosterOwner(s, key), buyer);
    assert.equal(cm.exerciseSellBack(s, option.id), null);
  }
  const card = cm.marketForScreen(old).find(p => p.worldRosterKey === key);
  assert.equal(card.joinedThisSeason, true);
  assert.equal(cm.buyPlayer(old, card), null);
  assert.equal(cm.startNegotiation(old, card), null);
  assert.deepEqual(cm.sellBackOptionsOf(old), []);
  assert.equal(cm.sellBackOptionsOf(again)[0].status, 'waiting');
  assert.equal(again.startOptions.noSack, 1);
  state = save(again);
  for (let i = 0; i < 110; i++) if (advance() === 'seasonOver') break;
  const summer = save(cm.startNextSeason(save(state)));
  assert.equal(summer.season, 2);
  assert.equal(played, matches);
  const [ready] = cm.sellBackOptionsOf(summer);
  assert.equal(ready.id, option.id);
  assert.equal(ready.status, status);
  const before = JSON.stringify(summer);
  const returned = cm.exerciseSellBack(summer, option.id);
  if (status === 'available') {
    const sold = save(returned);
    assert.equal(sold.budget, round(summer.budget + price));
    assert.equal(cm.worldRosterOwner(sold, key), seller);
    assert.equal(cm.exerciseSellBack(sold, option.id), null);
  } else {
    assert.match(ready.reason, /won’t go back/);
    assert.equal(returned, null);
    assert.equal(cm.worldRosterOwner(summer, key), buyer);
  }
  assert.equal(JSON.stringify(summer), before);
  console.log('PASS January', year, name, played, 'matches', fee, price, 'after two moves', summer.budget,
    returned?.budget ?? 'refused', 'full feed');
}
