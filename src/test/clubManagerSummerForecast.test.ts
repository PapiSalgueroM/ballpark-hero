import { beforeAll, describe, expect, it } from 'vitest';
import {
  acceptBid, beginLeagueCoachSeason, buildMarket, careerLeagueOf, finishSeason, generateIncomingBids, makeOffer,
  offerTerms, playNextEntry, setTransferStatus, signSponsor, startCareer, startNegotiation,
  startNextSeason, type CareerState, type DealExtras,
} from '@/lib/clubManager';
import { addAppearanceFee, recordFeeAppearances } from '@/lib/clubManagerAppearanceFees';
import { summerFinanceQuote, summerFinanceRange } from '@/lib/clubManagerSummerForecast';
import { addTransferInstalment, transferInstalmentDesk } from '@/lib/clubManagerTransferInstalments';

function seeded<T>(value: number, run: () => T): T {
  const original = Math.random;
  Math.random = () => {
    value = (Math.imul(value, 1664525) + 1013904223) >>> 0;
    return value / 4294967296;
  };
  try { return run(); } finally { Math.random = original; }
}

function buyAndSell(cash: number, extras?: DealExtras) {
  const rules = { championshipPlayoffs: true, bundesligaPlayoff: true, frenchPlayoffs: true, inSeasonRatings: true,
    worldRatingTiming: true, opening2026Loans: true, opening2026Transfers: true } as const;
  const start = seeded(1974, () => beginLeagueCoachSeason(startCareer('Aston Villa', 'now', undefined, undefined, undefined, undefined, rules)));
  const target = buildMarket(start).find(p => p.name === 'Abde Ezzalzouli')!;
  const table = seeded(516, () => startNegotiation(start, target))!;
  const agreed = seeded(7345, () => makeOffer(table, cash, extras))!;
  const terms = agreed.negotiation!.terms!.want;
  const signed = seeded(511, () => offerTerms(agreed, terms))!;
  const sponsored = signSponsor(signed, 'long')!;
  const man = sponsored.squad.find(p => p.name === target.name)!;
  const listed = setTransferStatus(sponsored, man.id, 'listed');
  for (let n = 1; n <= 400; n++) {
    const candidate = structuredClone(listed);
    seeded(Math.imul(n, 2654435761), () => generateIncomingBids(candidate, true));
    if (candidate.incomingBids?.some(b => b.playerId === man.id && !b.loan)) {
      const sale = acceptBid(candidate, man.id);
      if (sale) return { state: sale, terms };
    }
  }
  throw Error('No permanent offer for the signed player');
}

function seasonReview(state: CareerState) {
  // Seed 33655 now finishes 18th and loses the job. The next seed takes
  // Villa to fourth with the sponsor bonus and a capped board payment.
  const seasonSeed = 33656;
  for (let n = 0; state.week < state.calendar.length && n < 120; n++) {
    const current = state;
    state = seeded(seasonSeed + Math.imul(n, 2654435761), () => playNextEntry(current, { skipHalftime: true })).state;
  }
  expect(state.week).toBe(state.calendar.length);
  expect(state.sacked).toBe(false);
  return seeded(33955, () => finishSeason(state)).state;
}

const summer = (career: CareerState, seed = 1013904226) => seeded(seed, () => startNextSeason(career));

describe('next summer finance forecast', () => {
  let cash: CareerState, financed: CareerState;
  beforeAll(() => {
    const outright = buyAndSell(32.8), deferred = buyAndSell(27.8, { addOn: 5, guaranteedNextSummer: true });
    expect(outright.terms).toEqual(deferred.terms);
    // A tier up earns the 5% concession. Round 35 * 1.3 * .95 once before pricing four years.
    expect(outright.terms).toEqual({ years: 4, wage: 43, bonus: 7.7, role: 'key' });
    cash = seasonReview(outright.state);
    financed = seasonReview(deferred.state);
    expect(cash.pendingSummary?.position).toBe(financed.pendingSummary?.position);
    expect(cash.pendingSummary?.points).toBe(financed.pendingSummary?.points);
  }, 30000);

  it('reconciles the full transfer, board cheque and signed sponsor bonus with both actual openings', () => {
    for (const [state, debt] of [[cash, 0], [financed, 5]] as const) {
      const finish = state.pendingSummary!.position;
      expect(finish).toBeLessThanOrEqual(state.table.length / 2);
      expect(state.seasonSignings.at(-1)).toMatchObject({ dir: 'out', name: 'Abde Ezzalzouli' });
      expect(state.squad.some(p => p.name === 'Abde Ezzalzouli')).toBe(false);
      const predicted = summerFinanceQuote(state, finish)!;
      const result = summer(state);
      const boardRoom = Math.max(0, 2 * predicted.usualAllocation - state.budget);
      expect(predicted.allocation).toBeCloseTo(Math.min(predicted.usualAllocation, boardRoom), 2);
      expect(predicted).toMatchObject({ closingCash: state.budget, carried: result.summerBudget!.carried,
        allocation: result.summerBudget!.allocation, usualAllocation: result.summerBudget!.usualAllocation,
        sponsorRenewal: state.sponsor!.perSeason, sponsorBonus: state.sponsor!.bonus, guaranteesDue: debt,
        guaranteesPaid: debt, guaranteesOutstanding: 0, opening: result.budget });
      expect(predicted.sponsorBonus).toBeGreaterThan(0);
      expect(predicted.beforeAdjustments + predicted.sponsorRenewal + predicted.sponsorBonus - debt).toBeCloseTo(result.budget, 2);
    }
    expect(financed.budget - cash.budget).toBeCloseTo(5, 2);
    const afterCash = summer(cash), afterFinance = summer(financed);
    expect(afterCash.summerBudget!.allocation - afterFinance.summerBudget!.allocation).toBeCloseTo(5, 2);
    expect(afterCash.budget - afterFinance.budget).toBeCloseTo(5, 2);
  });

  it('reads all finish scenarios and both affordable packages without writing a save or drawing randomness', () => {
    const bytes = JSON.stringify(cash);
    const input = JSON.parse(bytes) as CareerState;
    const original = Math.random;
    Math.random = () => { throw Error('Reading a quote drew randomness'); };
    try {
      const range = summerFinanceRange(input);
      expect(range.leagueSize).toBe(input.table.length);
      for (let finish = 1; finish <= range.leagueSize; finish++) {
        const later = summerFinanceQuote(input, finish, { cashNow: 27.8, guaranteedNextSummer: 5 })!;
        const now = summerFinanceQuote(input, finish, { cashNow: 32.8, guaranteedNextSummer: 0 })!;
        expect(later.closingCash - now.closingCash).toBeCloseTo(5, 2);
        expect(later.guaranteesDue - now.guaranteesDue).toBe(5);
        expect(later.sponsorBonus).toBe(finish <= range.leagueSize / 2 ? input.sponsor!.bonus : 0);
        expect(later.sponsorRenewal).toBe(input.sponsor!.perSeason);
      }
      expect(summerFinanceQuote(input, 1, { cashNow: input.budget + 0.1, guaranteedNextSummer: 5 })).toBeNull();
      expect(summerFinanceQuote(input, 0)).toBeNull();
      expect(summerFinanceQuote(input, range.leagueSize + 1)).toBeNull();
      expect(JSON.stringify(input)).toBe(bytes);
    } finally { Math.random = original; }
  });

  it('withholds the same-club forecast after dismissal, including for an 18th-place finish', () => {
    const dismissed = { ...cash, sacked: true };
    expect(summerFinanceQuote(cash, 18)).not.toBeNull();
    expect(summerFinanceRange(dismissed).leagueSize).toBe(0);
    expect(summerFinanceQuote(dismissed, 18)).toBeNull();
  });

  it('pays earned appearance fees first and forecasts the outstanding balance at the real cash reserve', () => {
    const closing = structuredClone(financed);
    // Construct creditor balances using the same booking and appearance hooks as a real signing.
    const actualWeek = closing.week;
    closing.week = 0;
    const [appearing, ...others] = closing.squad;
    addAppearanceFee(closing, appearing, 'Real Betis', 7.5, 5);
    for (let week = 1; week <= 5; week++) recordFeeAppearances(closing, { season: 1, week }, [closing.squad[0]]);
    closing.week = actualWeek;
    for (const p of others.slice(0, 6)) expect(addTransferInstalment(closing, p, 'Real Betis', 40)).toBe(true);
    const predicted = summerFinanceQuote(closing, closing.pendingSummary!.position)!;
    const result = summer(closing);
    const rows = transferInstalmentDesk(result);
    const paid = rows.reduce((s, r) => s + r.paid, 0);
    expect(predicted.appearancePaid).toBe(7.5);
    expect(result.appearanceFees![0].paid).toBe(7.5);
    expect(predicted.guaranteesDue).toBe(245);
    expect(predicted.guaranteesPaid).toBeCloseTo(paid, 2);
    expect(predicted.guaranteesOutstanding).toBeCloseTo(245 - paid, 2);
    expect(predicted.guaranteesOutstanding).toBeGreaterThan(0);
    expect(predicted.opening).toBe(5);
    expect(result.budget).toBe(predicted.opening);
  });

  it('keeps an earlier optional summer clause outside cash and shows outcomes from one frozen save', () => {
    const old = structuredClone(cash);
    old.pendingAddOns = [{ name: 'Abde Ezzalzouli', to: 'Real Betis', amount: 5 }];
    const position = old.pendingSummary!.position;
    const quote = summerFinanceQuote(old, position)!;
    expect(quote.legacyConditional).toBe(5);
    expect(quote.guaranteesDue).toBe(0);
    const actual = new Set([1013904226, 2654435761, 1994, 774, 8015, 295, 729, 801, 1553]
      .map(seed => Math.round(summer(old, seed).budget * 100)));
    expect(actual).toEqual(new Set([Math.round(quote.opening * 100), Math.round((quote.opening - 5) * 100)]));
  });

  it('forecasts an actual buyback option outside the opening transfer budget', () => {
    const rules = { championshipPlayoffs: true, bundesligaPlayoff: true, frenchPlayoffs: true, inSeasonRatings: true,
      worldRatingTiming: true, opening2026Loans: true, opening2026Transfers: true } as const;
    const opening = seeded(2, () => beginLeagueCoachSeason(startCareer('Aston Villa', 'now', undefined, undefined, undefined, undefined, rules)));
    const bid = opening.incomingBids?.find(row => row.playerName === 'Ibrahim Mbaye');
    expect(bid).toMatchObject({ club: 'Manchester City', offer: 12.7, status: 'open' });
    const sold = acceptBid(opening, bid!.playerId, 'buyback')!;
    expect(sold.budget).toBe(83.2);
    const withoutRight = { ...sold };
    delete withoutRight.buybackOptions;
    const saved = JSON.stringify(sold);
    const withOption = summerFinanceQuote(sold, 6)!;
    const withoutOption = summerFinanceQuote(withoutRight, 6)!;
    expect(withOption).toEqual({ ...withoutOption, nextSummerBuybacks: 15.9 });
    expect(withOption.guaranteesDue).toBe(0);
    expect(JSON.stringify(sold)).toBe(saved);
  });

  it('uses the confirmed division and its board grant when the reviewed club moves up or down', () => {
    for (const [club, promoted, division] of [
      ['Everton', false, 'EFL Championship'], ['Norwich City', true, 'Premier League'],
    ] as const) {
      const state = seeded(9, () => startCareer(club));
      delete state.championshipPlayoffRules;
      const finish = promoted ? 1 : state.table.length;
      state.table = state.table.map((row, i) => ({ ...row, pts: row.club === club ? (promoted ? 120 : 0) : 90 - i }));
      state.pendingSummary = { ...cash.pendingSummary!, club, season: state.season, position: finish };
      const bytes = JSON.stringify(state), originalRandom = Math.random, previousDivision = careerLeagueOf(state).name;
      Math.random = () => { throw Error('A confirmed division forecast drew randomness'); };
      let quote: ReturnType<typeof summerFinanceQuote>;
      try { quote = summerFinanceQuote(state, finish); } finally { Math.random = originalRandom; }
      expect(JSON.stringify(state)).toBe(bytes);
      expect(careerLeagueOf(state).name).toBe(previousDivision);
      const result = summer(state, 72);
      expect(careerLeagueOf(result).name).toBe(division);
      expect(quote).toMatchObject({ divisionBasis: 'settled', division, opening: result.budget,
        allocation: result.summerBudget!.allocation, carried: result.summerBudget!.carried });
    }
  });
});
