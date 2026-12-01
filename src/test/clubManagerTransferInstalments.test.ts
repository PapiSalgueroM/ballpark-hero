import { describe, expect, it } from 'vitest';
import {
  acceptBid, applyForJob, beginLeagueCoachSeason, buildMarket, dealPackageValue, finishSeason,
  generateIncomingBids, loadCareer, makeOffer, offerTerms, playNextEntry, setTransferStatus,
  startCareer, startNegotiation, startNextSeason, type CareerState, type DealExtras,
} from '@/lib/clubManager';
import { joinClubNow } from '@/lib/clubManagerCalendar';
import { closeLedger, projectFinances } from '@/lib/clubManagerFinances';
import {
  canBookTransferInstalment, seasonTransferInstalmentSpend, settleTransferInstalments,
  transferInstalmentDesk, transferInstalmentTerms,
} from '@/lib/clubManagerTransferInstalments';

const player = 'Abde Ezzalzouli';
const buyer = 'Aston Villa';
const seller = 'Real Betis';
const guarantee: DealExtras = { addOn: 5, guaranteedNextSummer: true };

function seeded<T>(seed: number, run: () => T): T {
  const original = Math.random;
  Math.random = () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  try { return run(); } finally { Math.random = original; }
}

function openNegotiation() {
  const rules = { championshipPlayoffs: true, bundesligaPlayoff: true, frenchPlayoffs: true,
    inSeasonRatings: true, worldRatingTiming: true, opening2026Loans: true, opening2026Transfers: true } as const;
  const start = seeded(1974, () => beginLeagueCoachSeason(startCareer(buyer, 'now', undefined, undefined, undefined, undefined, rules)));
  const target = buildMarket(start).find(row => row.name === player)!;
  return seeded(516, () => startNegotiation(start, target))!;
}

function agree(cash: number, extras?: DealExtras, state = openNegotiation()) {
  return seeded(7345, () => makeOffer(state, cash, extras))!;
}

function sign(agreed: CareerState) {
  return seeded(511, () => offerTerms(agreed, agreed.negotiation!.terms!.want))!;
}

function soldBeforeDue(signed: CareerState) {
  const id = signed.squad.find(p => p.name === player)!.id;
  const listed = setTransferStatus(signed, id, 'listed');
  for (let i = 1; i <= 400; i++) {
    const state = structuredClone(listed);
    seeded(Math.imul(i, 2654435761), () => generateIncomingBids(state, true));
    if (state.incomingBids?.some(bid => bid.playerId === id && !bid.loan)) {
      const sold = acceptBid(state, id);
      if (sold) return sold;
    }
  }
  throw new Error('Villa did not receive an eligible permanent bid');
}

function review(start: CareerState) {
  let state = start;
  for (let i = 0; state.week < state.calendar.length && i < 120; i++) {
    state = seeded(33652 + Math.imul(i, 2654435761), () => playNextEntry(state, { skipHalftime: true })).state;
  }
  expect(state.week).toBe(state.calendar.length);
  return seeded(33955, () => finishSeason(state)).state;
}

function successfulApplication(state: CareerState, club: string) {
  let submitted: CareerState | null = null;
  for (let i = 1; i <= 160; i++) {
    const applied = seeded(Math.imul(i, 2654435761), () => applyForJob(state, club));
    if (applied?.jobHunt?.open && applied.jobHunt.open.roll < 0.05) { submitted = applied; break; }
  }
  if (!submitted) throw new Error('No application to ' + club);
  for (let i = 0; i < 10 && submitted.jobHunt?.open?.status === 'pending'; i++) {
    const current = submitted;
    submitted = seeded(300 + i, () => playNextEntry(current, { skipHalftime: true })).state;
  }
  expect(submitted.jobHunt?.open?.status).toBe('accepted');
  return submitted;
}

describe('a guaranteed transfer instalment in an ordinary Buy negotiation', () => {
  it('agrees the same package and personal terms as cash, with no debt or cash change before the signing', () => {
    const desk = openNegotiation();
    expect(desk.negotiation!.theirAsk).toBe(28.4);
    expect(transferInstalmentTerms(5)).toEqual({ amount: 5, sellerValue: 5 });
    expect(dealPackageValue(desk, 28.4, 27.8, guarantee)).toBe(dealPackageValue(desk, 28.4, 32.8));
    const promised = agree(27.8, guarantee, desk), cash = agree(32.8);
    expect(promised.negotiation!.agreedExtras).toEqual(guarantee);
    expect(promised.budget).toBe(73);
    expect(promised.transferInstalments).toBeUndefined();
    expect(promised.negotiation!.terms!.want).toEqual(cash.negotiation!.terms!.want);
    expect(promised.negotiation!.terms!.want).toEqual({ years: 4, wage: 46, bonus: 8.3, role: 'key' });

    const financed = sign(loadCareer(JSON.stringify(promised))!), outright = sign(cash);
    expect(outright.budget).toBe(31.9);
    expect(outright.transferInstalments).toBeUndefined();
    expect(financed.budget).toBe(36.9);
    expect(financed.seasonSignings.at(-1)).toEqual({ dir: 'in', name: player, fee: 27.8, bonus: 8.3 });
    expect(financed.pendingAddOns ?? []).toHaveLength(0);
    expect(financed.appearanceFees).toBeUndefined();
    const rows = transferInstalmentDesk(financed);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ player, buyer, seller, amount: 5, paid: 0, payments: [], status: 'scheduled',
      playerId: financed.squad.find(p => p.name === player)!.id, signed: { season: 1, week: 0 }, due: { season: 2, week: 0 } });
    expect(transferInstalmentDesk(loadCareer(JSON.stringify(financed))!)).toEqual(rows);
    expect(projectFinances(financed).spend.find(line => line.id === 'transferInstalments')).toBeUndefined();
    const generic = sign(agree(27.8, { addOn: 5 }));
    expect(generic.transferInstalments).toBeUndefined();
    expect(generic.pendingAddOns).toEqual([{ name: player, to: seller, amount: 5 }]);
    const contingent = sign(agree(27.8, { addOn: 5, appearanceTrigger: 5 }));
    expect(contingent.transferInstalments).toBeUndefined();
    expect(contingent.appearanceFees?.[0]).toMatchObject({ amount: 5, threshold: 5, paid: 0 });

    const limited = { ...desk, budget: 36.2 };
    const cannotPayNow = sign(agree(32.8, undefined, limited));
    expect(cannotPayNow.squad).toEqual(limited.squad);
    expect(cannotPayNow.budget).toBe(36.2);
    const affordable = sign(agree(27.8, guarantee, limited));
    expect(affordable.budget).toBeCloseTo(0.1, 2);
    expect(transferInstalmentDesk(affordable)[0]).toMatchObject({ amount: 5, paid: 0 });
  });

  it('pays the original seller on the first day of the new season even after a permanent sale', () => {
    const sold = soldBeforeDue(sign(agree(27.8, guarantee)));
    expect(sold.squad.some(p => p.name === player)).toBe(false);
    const end = review(sold), row = transferInstalmentDesk(end)[0];
    expect(row).toMatchObject({ status: 'scheduled', paid: 0 });
    const noDebt = structuredClone(end);
    delete noDebt.transferInstalments;
    const control = seeded(1013904226, () => startNextSeason(noDebt));
    const paid = seeded(1013904226, () => startNextSeason(end));
    expect(control.budget - paid.budget).toBeCloseTo(5, 2);
    expect(transferInstalmentDesk(paid)[0]).toMatchObject({ id: row.id, buyer, seller, status: 'paid', paid: 5,
      payments: [{ season: 2, week: 0, amount: 5 }] });
    expect(paid.summerBudget!.opening).toBe(paid.budget);
    expect(paid.summerBudget!.adjustments).toBeCloseTo(control.summerBudget!.adjustments - 5, 2);
    expect(closeLedger(paid).transferOut - closeLedger(control).transferOut).toBeCloseTo(5, 2);
    expect(projectFinances(paid).spend.find(line => line.id === 'transferInstalments')).toMatchObject({ actual: 5, projected: 5 });
    const restored = loadCareer(JSON.stringify(paid))!;
    settleTransferInstalments(restored, { season: 2, week: 0 });
    expect(restored.budget).toBe(paid.budget);
    expect(transferInstalmentDesk(restored)).toEqual(transferInstalmentDesk(paid));
  }, 30000);

  it('preserves the reserve, pays only arrears from subsequent cash, and reconciles each season once', () => {
    const signed = sign(agree(27.8, guarantee));
    const due = { ...signed, season: 2, budget: 7.01 };
    settleTransferInstalments(due, { season: 1, week: 51 });
    expect(due.budget).toBe(7.01);
    settleTransferInstalments(due, { season: 2, week: 0 });
    expect(due.budget).toBe(5);
    expect(transferInstalmentDesk(due)[0]).toMatchObject({ status: 'due', paid: 2.01, payments: [{ season: 2, week: 0, amount: 2.01 }] });
    settleTransferInstalments(due, { season: 2, week: 0 });
    expect(seasonTransferInstalmentSpend(due)).toBe(2.01);
    expect(projectFinances(due).spend.find(line => line.id === 'transferInstalments')).toMatchObject({ actual: 2.01, projected: 5 });
    const noDebt = structuredClone(due);
    delete noDebt.transferInstalments;
    expect(projectFinances(due).spendActual - projectFinances(noDebt).spendActual).toBeCloseTo(2.01, 2);
    expect(closeLedger(due).transferOut - closeLedger(noDebt).transferOut).toBeCloseTo(2.01, 2);

    const again = loadCareer(JSON.stringify(due))!;
    again.season = 3;
    again.budget = 12;
    const match = seeded(849, () => playNextEntry(again, { skipHalftime: true }));
    expect(match.report).toBeDefined();
    expect(transferInstalmentDesk(match.state)[0]).toMatchObject({ status: 'paid', paid: 5, payments: [
      { season: 2, week: 0, amount: 2.01 }, { season: 3, week: again.week, amount: 2.99 },
    ] });
    expect(seasonTransferInstalmentSpend(match.state)).toBe(2.99);
  });

  it('keeps a past club obligation through an appointment and settles against the buyer after returning', () => {
    const signed = sign(agree(27.8, guarantee));
    const end = review(signed);
    const away = seeded(1013904226, () => startNextSeason(end, 'Everton'));
    expect(away.clubName).toBe('Everton');
    expect(transferInstalmentDesk(away)).toEqual([]);
    expect(projectFinances(away).spend.find(line => line.id === 'transferInstalments')).toBeUndefined();
    expect(transferInstalmentDesk(away, buyer)[0]).toMatchObject({ status: 'due', paid: 0 });
    const before = successfulApplication(away, buyer);
    expect(transferInstalmentDesk(before, buyer)[0].paid).toBe(0);
    const noDebt = structuredClone(before);
    delete noDebt.transferInstalments;
    const control = seeded(241, () => joinClubNow(noDebt))!, back = seeded(241, () => joinClubNow(before))!;
    expect(back.clubName).toBe(buyer);
    expect(control.budget - back.budget).toBeCloseTo(5, 2);
    expect(transferInstalmentDesk(back)[0]).toMatchObject({ buyer, seller, paid: 5, payments: [
      { season: back.season, week: back.week, amount: 5 },
    ] });
  }, 30000);

  it('validates cash limits at agreement and settlement and preserves incompatible saved ledgers', () => {
    const open = openNegotiation();
    for (const n of [0, -1, 40.1, 5.55, NaN, Infinity]) {
      expect(transferInstalmentTerms(n)).toBeNull();
      expect(makeOffer(open, 27.8, { ...guarantee, addOn: n })).toBeNull();
    }
    expect(transferInstalmentTerms(40)).toEqual({ amount: 40, sellerValue: 40 });
    for (const cash of [-1, NaN, Infinity]) expect(makeOffer(open, cash, guarantee)).toBeNull();
    expect(makeOffer(open, 27.8, { ...guarantee, appearanceTrigger: 5 })).toBeNull();
    const invalid = agree(27.8, guarantee);
    invalid.negotiation!.agreedExtras = { ...guarantee, addOn: 41 };
    const unchanged = sign(invalid);
    expect(unchanged.budget).toBe(open.budget);
    expect(unchanged.squad).toEqual(open.squad);
    expect(unchanged.transferInstalments).toBeUndefined();
    const row = sign(agree(27.8, guarantee)).transferInstalments![0];
    for (const unsupported of [{ version: 2 }, [row, row], [{ ...row, version: 2 }], [{ ...row, laterRule: true }]]) {
      const old = { ...open, transferInstalments: unsupported as CareerState['transferInstalments'] };
      expect(canBookTransferInstalment(old)).toBe(false);
      expect(makeOffer(old, 27.8, guarantee)).toBeNull();
      expect(sign(agree(32.8, undefined, old)).transferInstalments).toEqual(unsupported);
    }
  });
});
