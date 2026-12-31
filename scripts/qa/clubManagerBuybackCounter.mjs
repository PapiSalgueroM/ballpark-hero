// Run through scripts/simCmTransferBuyback.mjs. Use both actual summer
// windows and the saved opening offer. No editing the exercise season.
import assert from 'node:assert/strict';

export function checkCounter({ cm, start, club, name, playerId, buyer, value, reload, toReview }) {
  const request = { kind: 'buyback', buyer, originalBid: 12.7, saleSeason: 1, summers: 2, price: 12.7 };
  const earlier = { ...request, summers: 1 };
  const richer = { ...earlier, price: 19.1 };
  const before = JSON.stringify(start);
  const read = (career, choice) => cm.buybackSaleTerms(career, playerId, choice);
  const sell = (career, choice) => cm.acceptBid(career, playerId, choice);
  assert.deepEqual(read(start, earlier), { grossSaleFee: 8.9, netSaleFee: 8.9, price: 12.7, availableSeason: 2 });
  assert.deepEqual(read(start, richer), { grossSaleFee: 11.5, netSaleFee: 11.5, price: 19.1, availableSeason: 2 });
  assert.deepEqual(read(start, request), { grossSaleFee: 8.3, netSaleFee: 8.3, price: 12.7, availableSeason: 3 });
  for (const invalid of [{ price: 12.6 }, { price: 19.2 }, { price: 13.17 }, { price: Infinity },
    { summers: 0 }, { summers: 3 }, { summers: '2' }, { saleSeason: 2 }, { buyer: 'Arsenal' },
    { originalBid: 12 }, { kind: 'sale' }]) {
    const choice = { ...request, ...invalid };
    assert.equal(read(start, choice), null);
    assert.equal(sell(start, choice), null);
  }
  const changed = { ...start, incomingBids: start.incomingBids.map(b => b.playerId === playerId ? { ...b, offer: 14.6 } : b) };
  assert.equal(sell(changed, request), null);
  assert.equal(sell({ ...start, transferWindow: null }, request), null);
  const buyerRoom = state => {
    const paid = state.transferLog.filter(t => t.season === state.season && t.to === buyer)
      .reduce((n,t) => n + Math.round(t.fee * 10), 0);
    const held = state.incomingBids.filter(b => b.club === buyer || b.rival === buyer)
      .reduce((n,b) => n + Math.round(b.offer * 10), 0);
    return Math.round(cm.buyerPool(state).find(c => c.name === buyer).budget * 10) - paid - held;
  };
  const reserved = buyerRoom(start);
  const other = start.squad.find(p => !p.onLoan && !start.incomingBids.some(b => b.playerId === p.id));
  const withOther = amount => ({ ...start, incomingBids: [...start.incomingBids, { playerId: other.id,
    playerName: other.name, club: buyer, offer: amount / 10, status: 'open' }] });
  const limit = reserved + 127 - 83;
  assert(limit > 0);
  assert.equal(read(withOther(limit + 1), request), null);
  assert.equal(sell(withOther(limit + 1), request), null);
  assert.equal(buyerRoom(sell(withOther(limit), request)), 0);
  const rights = { ...start, squad: start.squad.map(p => p.id === playerId
    ? { ...p, sellOnOwed: { club: 'Brentford', pct: 20 } } : p) };
  const sold = reload(sell(rights, request));
  const [right] = cm.buybackOptionsOf(sold);
  assert.equal(right.status, 'waiting');
  assert.equal(right.version, 2);
  assert.equal(right.club, club);
  assert.equal(right.price, 12.7);
  assert.equal(right.availableSeason, 3);
  assert.equal(right.grossSaleFee, 8.3);
  assert.equal(right.netSaleFee, 6.6);
  assert.equal(sold.budget, 79.6);
  assert.equal(buyerRoom(sold), reserved + 127 - 83);
  assert.deepEqual(sold.sellOnReceipts.map(r => [r.recipient, r.amount]), [['Brentford', 1.7]]);
  assert.equal(cm.worldRosterOwner(sold, right.worldKey), buyer);
  assert.equal(sell(sold, request), null);
  assert.equal(JSON.stringify(start), before);
  console.log('Counter: Villa net 6.6, City pay 8.3, Brentford receive 1.7. Return price 12.7 in summer 3.');
  const row = sold.buybackOptions[0];
  for (const patch of [{ availableSeason: 2 }, { saleSeason: 0 }, { originalBid: 12.8 }, { price: 12.8 },
    { netSaleFee: 8.3 }, { grossSaleFee: 8.4 }, { sellOnPct: 0 }, { version: 1 }, { buyer: club }]) {
    const bad = { ...sold, buybackOptions: [{ ...row, ...patch }] };
    assert.deepEqual(cm.buybackOptionsOf(bad), []);
    assert.equal(cm.startBuybackNegotiation(bad, row.id), null);
  }
  const nextSummer = state => {
    const { review, matches } = toReview(state);
    const next = reload(value(1013904226, () => cm.startNextSeason(reload(review))));
    assert.equal(next.season, state.season + 1);
    assert.equal(next.clubName, club);
    assert.equal(next.transferWindow, 'summer');
    console.log('Played', matches, 'matches to reach season', next.season, 'balance', next.budget);
    return next;
  };
  const second = nextSummer(sold);
  assert.equal(cm.buybackOptionsOf(second)[0].status, 'waiting');
  assert.equal(cm.startBuybackNegotiation(second, row.id), null);
  const third = nextSummer(second);
  assert.equal(cm.buybackOptionsOf(third)[0].status, 'available');
  assert.equal(cm.startBuybackNegotiation({ ...third, budget: 12.69 }, row.id), null);
  const opened = reload(cm.startBuybackNegotiation(third, row.id));
  assert.equal(opened.budget, third.budget);
  const wanted = opened.negotiation.terms.want;
  const stale = cm.offerTerms({ ...opened, negotiation: { ...opened.negotiation, agreedFee: 12.6 } }, wanted);
  assert.equal(stale.budget, third.budget);
  assert.equal(cm.worldRosterOwner(stale, row.worldKey), buyer);
  const signed = reload(value(511, () => cm.offerTerms(opened, wanted)));
  assert.equal(signed.negotiation.status, 'agreed');
  assert.deepEqual(signed.seasonSignings.at(-1), { dir: 'in', name, fee: 12.7, bonus: wanted.bonus });
  assert.equal(signed.budget, Math.round((third.budget - 12.7 - wanted.bonus) * 100) / 100);
  assert.equal(cm.worldRosterOwner(signed, row.worldKey), club);
  assert.equal(signed.squad.filter(p => p.worldRosterKey === row.worldKey).length, 1);
  assert.equal(cm.buybackOptionsOf(signed)[0].status, 'exercised');
  assert.equal(cm.startBuybackNegotiation(signed, row.id), null);
  assert.equal(cm.offerTerms(signed, wanted), null);
  const away = reload(value(241, () => cm.joinClubNow({ ...third, jobHunt: { cooldowns: [],
    open: { club: 'Everton', status: 'accepted' } } })));
  assert.equal(away.clubName, 'Everton');
  assert.equal(cm.startBuybackNegotiation(away, row.id), null);
  let late = reload(third);
  for (let i = 0; i < 25 && late.transferWindow === 'summer'; i++) {
    late = value(57 + i, () => cm.playNextEntry(late, { skipHalftime: true })).state;
  }
  late = reload(late);
  assert.equal(late.transferWindow, null);
  assert.equal(cm.buybackOptionsOf(late)[0].status, 'expired');
  assert.equal(cm.startBuybackNegotiation(late, row.id), null);
  assert.equal(cm.worldRosterOwner(late, row.worldKey), buyer);
  console.log('PASS negotiated buyback, balance', third.budget, 'to', signed.budget, 'bonus', wanted.bonus, 'expired copy week', late.week);
}
